const Task = require('../models/Task');
const Project = require('../models/Project');
const handleError = require('../utils/handleError');
const { nextTaskKey } = require('../utils/keys');
const { findTeam, teamIdsInScope, findProject } = require('../utils/access');

const RELATIONS = [
    { path: 'project', select: 'name key team' },
    { path: 'assignee', select: 'name email' },
    { path: 'createdBy', select: 'name email' },
];

const EDITABLE_FIELDS = ['name', 'description', 'dueDate', 'priority', 'status', 'project', 'assignee'];

// Only the fields that were actually sent, so partial updates leave the rest alone
const pickFields = (body) =>
    Object.fromEntries(
        EDITABLE_FIELDS.filter((field) => body[field] !== undefined).map((field) => [field, body[field]])
    );

// Checks that the project is one the user can reach and the assignee is in its team.
// Returns an error message, or null if all is well.
const checkProjectAndAssignee = async (req, task) => {
    const project = task.project && (await findProject(req, task.project));
    if (!project) return 'A valid project is required';
    if (task.assignee && !findTeam(req, project.team).roleOf(task.assignee)) {
        return "The assignee must be in the project's team";
    }
    return null;
};

// Finds a task in the user's teams, or null
const findTask = async (req, filter) => {
    const task = await Task.findOne(filter);
    return task && task.project && (await findProject(req, task.project)) ? task : null;
};

const startOfToday = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return today;
};

// Sends the matching tasks from the user's teams, or from one team (?team=)
const sendTasks = async (req, res, filter, sort = { createdAt: 1 }) => {
    try {
        const projectIds = await Project.distinct('_id', { team: { $in: teamIdsInScope(req) } });
        const tasks = await Task.find({ $and: [{ project: { $in: projectIds } }, filter] })
            .sort(sort)
            .populate(RELATIONS);
        res.json(tasks);
    } catch (err) {
        handleError(res, err);
    }
};

// Create a new task
const createTask = async (req, res) => {
    try {
        const task = new Task({ ...pickFields(req.body), createdBy: req.user._id });
        await task.validate(); // Before reserving an ID, so bad input doesn't use one up

        const problem = await checkProjectAndAssignee(req, task);
        if (problem) return res.status(400).json({ message: problem });

        task.key = await nextTaskKey(task.project);
        await task.save();
        res.status(201).json(await task.populate(RELATIONS));
    } catch (err) {
        handleError(res, err);
    }
};

// Fetch all tasks
const getAllTasks = (req, res) => sendTasks(req, res, {});

// Tasks assigned to the logged-in user
const getMyTasks = (req, res) => sendTasks(req, res, { assignee: req.user._id }, { dueDate: 1 });

// Fetch a task by its short ID ("WEBS-42") or its database ID
const getTaskById = async (req, res) => {
    try {
        const { id } = req.params;
        const task = await findTask(
            req,
            /^[0-9a-f]{24}$/i.test(id) ? { _id: id } : { key: id.toUpperCase() }
        );
        if (!task) return res.status(404).json({ message: 'Task not found' });
        res.json(await task.populate(RELATIONS));
    } catch (err) {
        handleError(res, err);
    }
};

// Fetch tasks for a specific project
const getTasksByProject = (req, res) => sendTasks(req, res, { project: req.params.projectId });

// Update a task
const updateTask = async (req, res) => {
    try {
        const task = await findTask(req, { _id: req.params.id });
        if (!task) return res.status(404).json({ message: 'Task not found' });

        task.set(pickFields(req.body));
        await task.validate();

        if (task.isModified('project') || task.isModified('assignee')) {
            const problem = await checkProjectAndAssignee(req, task);
            if (problem) return res.status(400).json({ message: problem });
        }
        // Moving to another project gives the task an ID from that project
        if (task.isModified('project')) task.key = await nextTaskKey(task.project);

        await task.save();
        res.json(await task.populate(RELATIONS));
    } catch (err) {
        handleError(res, err);
    }
};

// Delete a task
const deleteTask = async (req, res) => {
    try {
        const task = await findTask(req, { _id: req.params.id });
        if (!task) return res.status(404).json({ message: 'Task not found' });
        await task.deleteOne();
        res.json({ message: 'Task removed successfully' });
    } catch (err) {
        handleError(res, err);
    }
};

// Tasks due today
const getTasksDueToday = (req, res) => {
    const today = startOfToday();
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    return sendTasks(req, res, { dueDate: { $gte: today, $lt: tomorrow } }, { dueDate: 1 });
};

// Tasks upcoming in the next 3 months
const getUpcomingTasks = (req, res) => {
    const today = startOfToday();
    const threeMonthsLater = new Date();
    threeMonthsLater.setMonth(today.getMonth() + 3);
    return sendTasks(req, res, { dueDate: { $gte: today, $lte: threeMonthsLater } }, { dueDate: 1 });
};

// Tasks in the past whose status is not 'done'
const getBacklogTasks = (req, res) =>
    sendTasks(
        req,
        res,
        { status: { $in: ['todo', 'inprogress'] }, dueDate: { $lt: startOfToday() } },
        { dueDate: 1 }
    );

module.exports = {
    createTask,
    getAllTasks,
    getMyTasks,
    getTaskById,
    getTasksByProject,
    updateTask,
    deleteTask,
    getTasksDueToday,
    getUpcomingTasks,
    getBacklogTasks,
};
