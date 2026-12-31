const Project = require('../models/Project');
const deleteTasks = require('../utils/deleteTasks');
const handleError = require('../utils/handleError');
const { generateProjectKey } = require('../utils/keys');
const { findTeam, isAdmin, teamIdsInScope, findProject } = require('../utils/access');

// All routes require login and only reach projects in the user's own teams

// Someone else can take the same key between choosing and saving it. Then choose again.
const createWithKey = async (fields, attempts = 10) => {
    try {
        return await Project.create({ ...fields, key: await generateProjectKey(fields.name) });
    } catch (err) {
        if (err.code !== 11000 || attempts <= 1) throw err;
        return createWithKey(fields, attempts - 1);
    }
};

// @desc    Create a new project
// @route   POST /api/projects
const createProject = async (req, res) => {
    try {
        const { name, description, icon, fav } = req.body;
        const team = findTeam(req, req.body.team);
        if (!team) return res.status(400).json({ message: 'A valid team is required' });

        const project = await createWithKey({ name, description, icon, fav, team: team._id });
        res.status(201).json(project);
    } catch (error) {
        handleError(res, error);
    }
};

// @desc    Get projects, optionally for one team (?team=)
// @route   GET /api/projects
const getProjects = async (req, res) => {
    try {
        res.json(await Project.find({ team: { $in: teamIdsInScope(req) } }));
    } catch (error) {
        handleError(res, error);
    }
};

// @desc    Get a single project by ID
// @route   GET /api/projects/:id
const getProjectById = async (req, res) => {
    try {
        const project = await findProject(req, req.params.id);
        if (!project) return res.status(404).json({ message: 'Project not found' });
        res.json(project);
    } catch (error) {
        handleError(res, error);
    }
};

// @desc    Update a project
// @route   PUT /api/projects/:id
const updateProject = async (req, res) => {
    try {
        const project = await findProject(req, req.params.id);
        if (!project) return res.status(404).json({ message: 'Project not found' });

        for (const field of ['name', 'description', 'icon', 'fav']) {
            if (req.body[field] !== undefined) project[field] = req.body[field];
        }
        await project.save();
        res.json(project);
    } catch (error) {
        handleError(res, error);
    }
};

// @desc    Delete a project and all of its tasks (team admins only)
// @route   DELETE /api/projects/:id
const deleteProject = async (req, res) => {
    try {
        const project = await findProject(req, req.params.id);
        if (!project) return res.status(404).json({ message: 'Project not found' });
        if (!isAdmin(req, findTeam(req, project.team))) {
            return res.status(403).json({ message: 'Only team admins can delete projects' });
        }

        // Tasks go first: if this fails midway, the project is still there to retry
        await deleteTasks({ project: project._id });
        await project.deleteOne();
        res.json({ message: 'Project deleted successfully' });
    } catch (error) {
        handleError(res, error);
    }
};

module.exports = {
    createProject,
    getProjects,
    getProjectById,
    updateProject,
    deleteProject,
};
