const crypto = require('crypto');
const Team = require('../models/Team');
const Project = require('../models/Project');
const Task = require('../models/Task');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { recordForAll } = require('../utils/activity');
const deleteTasks = require('../utils/deleteTasks');
const handleError = require('../utils/handleError');
const { findTeam, isAdmin } = require('../utils/access');
const { parseLabel } = require('../utils/labels');
const { parseStatuses } = require('../utils/statuses');

const INVITE_DAYS = 7;

const summary = (team, userId) => ({
    _id: team._id,
    name: team.name,
    role: team.roleOf(userId),
    statuses: team.statuses,
    labels: team.labels,
});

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

// Changes your own name, for everyone who sees it
// @route   PUT /api/me
const updateMe = async (req, res) => {
    try {
        const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
        if (!name || name.length > 60) {
            return res.status(400).json({ message: 'Your name needs 1 to 60 characters' });
        }
        req.user.name = name;
        await req.user.save();
        getMe(req, res);
    } catch (err) {
        handleError(res, err);
    }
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

// Replaces the team's list of statuses. When one is removed, "moves" says where its tasks
// go: { removedKey: remainingKey }
// @route   PUT /api/teams/:id/statuses
const updateStatuses = async (req, res) => {
    try {
        const { team } = req;
        const { statuses, problem } = parseStatuses(req.body.statuses, team.statuses);
        if (problem) return res.status(400).json({ message: problem });

        const moves = req.body.moves || {};
        const kept = team.statuses.map((s) => s.key).filter((key) => statuses.some((s) => s.key === key));
        const removed = team.statuses.filter((s) => !kept.includes(s.key));
        const projectIds = await Project.distinct('_id', { team: team._id });
        const tasksIn = (key) => ({ project: { $in: projectIds }, status: key });

        for (const { key, name } of removed) {
            if (!kept.includes(moves[key]) && (await Task.exists(tasksIn(key)))) {
                return res.status(400).json({ message: `Choose where the tasks in "${name}" should go` });
            }
        }
        // Tasks move first, so a failure can't leave them in a status that no longer exists
        for (const { key, name, category } of removed) {
            if (!kept.includes(moves[key])) continue;
            const taskIds = await Task.distinct('_id', tasksIn(key));
            const target = statuses.find((s) => s.key === moves[key]);
            // Between two finished statuses, say, they were finished when they were
            const isSameKind = target.category === category;
            await Task.updateMany({ _id: { $in: taskIds } }, { status: moves[key], ...(!isSameKind && { statusChangedAt: new Date() }) });
            await recordForAll(taskIds, req.user._id, 'status', name, target.name);
        }

        team.statuses = statuses;
        await team.save();
        res.json(summary(team, req.user._id));
    } catch (err) {
        handleError(res, err);
    }
};

// Any member can add a label, so they can do it while tagging a task
// @route   POST /api/teams/:id/labels
const addLabel = async (req, res) => {
    try {
        const { label, problem } = parseLabel(req.body, req.team.labels);
        if (problem) return res.status(400).json({ message: problem });
        req.team.labels.push(label);
        await req.team.save();
        res.status(201).json(label);
    } catch (err) {
        handleError(res, err);
    }
};

// @route   PUT /api/teams/:id/labels/:key
const updateLabel = async (req, res) => {
    try {
        const { labels } = req.team;
        const current = labels.find((l) => l.key === req.params.key);
        if (!current) return res.status(404).json({ message: 'Label not found' });
        const { name = current.name, color = current.color } = req.body;
        const others = labels.filter((l) => l !== current);
        const { label, problem } = parseLabel({ name, color }, others, current.key);
        if (problem) return res.status(400).json({ message: problem });
        current.set(label);
        await req.team.save();
        res.json(label);
    } catch (err) {
        handleError(res, err);
    }
};

// Deletes a label and takes it off every task
// @route   DELETE /api/teams/:id/labels/:key
const deleteLabel = async (req, res) => {
    try {
        const { team } = req;
        const label = team.labels.find((l) => l.key === req.params.key);
        if (!label) return res.status(404).json({ message: 'Label not found' });

        const projectIds = await Project.distinct('_id', { team: team._id });
        const taskIds = await Task.distinct('_id', { project: { $in: projectIds }, labels: label.key });
        await Task.updateMany({ _id: { $in: taskIds } }, { $pull: { labels: label.key } });
        await recordForAll(taskIds, req.user._id, 'labels', label.name, null);

        team.labels = team.labels.filter((l) => l !== label);
        await team.save();
        res.json({ message: 'Label deleted' });
    } catch (err) {
        handleError(res, err);
    }
};

// Deletes the team with all of its projects and tasks
// @route   DELETE /api/teams/:id
const deleteTeam = async (req, res) => {
    try {
        // The team goes last: if this fails midway, it is still there to retry
        const projectIds = await Project.distinct('_id', { team: req.team._id });
        await deleteTasks({ project: { $in: projectIds } });
        await Project.deleteMany({ team: req.team._id });
        await Team.deleteOne({ _id: req.team._id });
        res.json({ message: 'Team deleted' });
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
        const taskIds = await Task.distinct('_id', { project: { $in: projectIds }, assignee: userId });
        await Task.updateMany({ _id: { $in: taskIds } }, { assignee: null });
        const member = await User.findById(userId).select('name');
        await recordForAll(taskIds, req.user._id, 'assignee', member?.name ?? null, null);
        await Notification.deleteMany({ user: userId, team: team._id });
        res.json({ message: 'Member removed' });
    } catch (err) {
        handleError(res, err);
    }
};

module.exports = {
    loadTeam, requireAdmin, getMe, updateMe, createTeam, getTeam, renameTeam, updateStatuses, deleteTeam,
    addLabel, updateLabel, deleteLabel,
    createInvite, getInvite, acceptInvite, updateMemberRole, removeMember,
};
