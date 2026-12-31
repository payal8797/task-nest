const Project = require('../models/Project');

// Every lookup here is limited to req.teams, the teams the logged-in user belongs to
// (set by middleware/auth.js). Anything outside them is treated as not found.

const findTeam = (req, teamId) => req.teams.find((team) => team._id.equals(String(teamId))) || null;

const isAdmin = (req, team) => team.roleOf(req.user._id) === 'admin';

// All of the user's teams, or only the one in ?team=
const teamIdsInScope = (req) => {
    const { team } = req.query;
    if (team === undefined) return req.teams.map((t) => t._id);
    const match = findTeam(req, team);
    return match ? [match._id] : [];
};

const findProject = (req, projectId) =>
    Project.findOne({ _id: String(projectId), team: { $in: req.teams.map((t) => t._id) } });

module.exports = { findTeam, isAdmin, teamIdsInScope, findProject };
