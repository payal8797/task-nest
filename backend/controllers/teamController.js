const crypto = require('crypto');
const Team = require('../models/Team');
const Project = require('../models/Project');
const Task = require('../models/Task');
const handleError = require('../utils/handleError');
const { findTeam, isAdmin } = require('../utils/access');

const INVITE_DAYS = 7;

const summary = (team, userId) => ({ _id: team._id, name: team.name, role: team.roleOf(userId) });

// Loads req.team from :id for members of that team
const loadTeam = (req, res, next) => {
    req.team = findTeam(req, req.params.id);
    if (!req.team) return res.status(404).json({ message: 'Team not found' });
    next();
};

const requireAdmin = (req, res, next) => {
    if (!isAdmin(req, req.team)) {
        return res.status(403).json({ message: 'Only team admins can do this' });
    }
    next();
};

// @route   GET /api/me
const getMe = (req, res) => {
    const { _id, name, email } = req.user;
    res.json({ user: { _id, name, email }, teams: req.teams.map((t) => summary(t, _id)) });
};

// @route   POST /api/teams
const createTeam = async (req, res) => {
    try {
        const team = await Team.create({
            name: req.body.name,
            members: [{ user: req.user._id, role: 'admin' }],
        });
        res.status(201).json(summary(team, req.user._id));
    } catch (err) {
        handleError(res, err);
    }
};

// @route   GET /api/teams/:id
const getTeam = async (req, res) => {
    try {
        const role = req.team.roleOf(req.user._id);
        await req.team.populate('members.user', 'name email');
        const members = req.team.members
            .filter((m) => m.user)
            .map((m) => ({ _id: m.user._id, name: m.user.name, email: m.user.email, role: m.role }));
        res.json({ _id: req.team._id, name: req.team.name, role, members });
    } catch (err) {
        handleError(res, err);
    }
};

// @route   PUT /api/teams/:id
const renameTeam = async (req, res) => {
    try {
        req.team.name = req.body.name;
        await req.team.save();
        res.json(summary(req.team, req.user._id));
    } catch (err) {
        handleError(res, err);
    }
};

// @route   POST /api/teams/:id/invite
const createInvite = async (req, res) => {
    try {
        const token = crypto.randomBytes(24).toString('base64url');
        const expiresAt = new Date(Date.now() + INVITE_DAYS * 24 * 60 * 60 * 1000);
        await Team.updateOne({ _id: req.team._id }, { inviteToken: token, inviteExpiresAt: expiresAt });
        res.status(201).json({ token, expiresAt });
    } catch (err) {
        handleError(res, err);
    }
};

const validInvite = (req) => ({
    inviteToken: String(req.params.token),
    inviteExpiresAt: { $gt: new Date() },
});

// @route   GET /api/invites/:token
const getInvite = async (req, res) => {
    try {
        const team = await Team.findOne(validInvite(req));
        if (!team) return res.status(404).json({ message: 'This invite link is invalid or has expired' });
        res.json({ team: { _id: team._id, name: team.name } });
    } catch (err) {
        handleError(res, err);
    }
};

// @route   POST /api/invites/:token/accept
const acceptInvite = async (req, res) => {
    try {
        // No-op for someone who is already a member, so their role is kept
        await Team.updateOne(
            { ...validInvite(req), 'members.user': { $ne: req.user._id } },
            { $push: { members: { user: req.user._id, role: 'member' } } }
        );
        const team = await Team.findOne({ ...validInvite(req), 'members.user': req.user._id });
        if (!team) return res.status(404).json({ message: 'This invite link is invalid or has expired' });
        res.json(summary(team, req.user._id));
    } catch (err) {
        handleError(res, err);
    }
};

const isLastAdmin = (team, userId) =>
    team.roleOf(userId) === 'admin' && team.members.filter((m) => m.role === 'admin').length === 1;

// @route   PUT /api/teams/:id/members/:userId
const updateMemberRole = async (req, res) => {
    try {
        const { team } = req;
        const { userId } = req.params;
        const member = team.members.find((m) => m.user.equals(userId));
        if (!member) return res.status(404).json({ message: 'Member not found' });
        if (req.body.role !== 'admin' && isLastAdmin(team, userId)) {
            return res.status(400).json({ message: 'A team needs at least one admin' });
        }
        member.role = req.body.role;
        await team.save();
        res.json({ message: 'Role updated' });
    } catch (err) {
        handleError(res, err);
    }
};

// Admins can remove anyone; members can only remove themselves (leave)
// @route   DELETE /api/teams/:id/members/:userId
const removeMember = async (req, res) => {
    try {
        const { team } = req;
        const { userId } = req.params;
        if (!isAdmin(req, team) && !req.user._id.equals(userId)) {
            return res.status(403).json({ message: 'Only team admins can do this' });
        }
        if (!team.roleOf(userId)) return res.status(404).json({ message: 'Member not found' });
        if (isLastAdmin(team, userId)) {
            return res.status(400).json({ message: 'A team needs at least one admin' });
        }
        team.members = team.members.filter((m) => !m.user.equals(userId));
        await team.save();

        // Their tasks stay in the team, unassigned
        const projectIds = await Project.distinct('_id', { team: team._id });
        await Task.updateMany({ project: { $in: projectIds }, assignee: userId }, { assignee: null });
        res.json({ message: 'Member removed' });
    } catch (err) {
        handleError(res, err);
    }
};

module.exports = {
    loadTeam, requireAdmin, getMe, createTeam, getTeam, renameTeam,
    createInvite, getInvite, acceptInvite, updateMemberRole, removeMember,
};
