const Project = require('../models/Project');
const Task = require('../models/Task');
const handleError = require('../utils/handleError');
const { findTeam, teamIdsInScope } = require('../utils/access');

const MAX_LENGTH = 100;
const MAX_WORDS = 8;
const CANDIDATES = 100; // How many matches to rank; more than that is too vague to be useful
const MAX_TASKS = 12;
const MAX_PROJECTS = 5;
const EXCERPT_LENGTH = 120;

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// The part of a description around a match
const excerptAround = (text, pattern) => {
    const flat = text.replace(/\s+/g, ' ');
    const near = flat.search(pattern) - 40;
    const from = near > 0 ? flat.indexOf(' ', near) + 1 : 0; // At the start of a word
    return `${from ? '…' : ''}${flat.slice(from, from + EXCERPT_LENGTH).trim()}${from + EXCERPT_LENGTH < flat.length ? '…' : ''}`;
};

// Finds tasks and projects that contain every word, in all of the user's teams.
// Tasks match by short ID, name or description, with the closest matches first.
// @route   GET /api/search?q=
const search = async (req, res) => {
    try {
        const query = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, MAX_LENGTH) : '';
        if (!query) return res.json({ tasks: [], projects: [] });
        const words = query.split(/\s+/).slice(0, MAX_WORDS).map((word) => new RegExp(escape(word), 'i'));
        const hasAll = (...fields) => ({ $and: words.map((word) => ({ $or: fields.map((field) => ({ [field]: word })) })) });

        const projects = await Project.find({ team: { $in: teamIdsInScope(req) } }).select('name key icon team').sort({ name: 1 }).lean();
        const inProjects = { project: { $in: projects.map((p) => p._id) } };
        const find = (filter, skip = []) =>
            Task.find({ ...inProjects, ...filter, _id: { $nin: skip } })
                .select('key oldKeys name description status project').sort({ createdAt: -1 }).limit(CANDIDATES).lean();
        const byName = await find(hasAll('key', 'oldKeys', 'name'));
        const byText = byName.length < MAX_TASKS
            ? await find(hasAll('key', 'name', 'description'), byName.map((t) => t._id))
            : [];

        const projectOf = new Map(projects.map((p) => [String(p._id), p]));
        const isDone = (task) => findTeam(req, projectOf.get(String(task.project)).team)
            .statuses.some((s) => s.key === task.status && s.category === 'done');
        const key = query.toUpperCase();
        const rank = (task) => {
            if (task.key === key || task.oldKeys?.includes(key)) return 0;
            return (task.name.toLowerCase().startsWith(query.toLowerCase()) ? 1 : 2) + (isDone(task) ? 2 : 0);
        };
        const ranked = [...byName.sort((a, b) => rank(a) - rank(b)), ...byText.sort((a, b) => isDone(a) - isDone(b))];

        res.json({
            projects: projects.filter((p) => words.every((word) => word.test(p.name) || word.test(p.key))).slice(0, MAX_PROJECTS),
            tasks: ranked.slice(0, MAX_TASKS).map((task) => ({
                _id: task._id,
                key: task.key,
                name: task.name,
                status: task.status,
                project: projectOf.get(String(task.project)),
                ...(byText.includes(task) && {
                    excerpt: excerptAround(task.description || '', words.find((w) => !w.test(task.name) && !w.test(task.key))),
                }),
            })),
        });
    } catch (err) {
        handleError(res, err);
    }
};

module.exports = { search };
