const Task = require('../models/Task');
const Project = require('../models/Project');
const Comment = require('../models/Comment');
const deleteTasks = require('../utils/deleteTasks');
const handleError = require('../utils/handleError');
const { snapshot, recordChanges, recordForAll, titleOf } = require('../utils/activity');
const { notify } = require('../utils/notify');
const { readRichText } = require('../utils/richText');
const { nextTaskKey } = require('../utils/keys');
const { initialStatus } = require('../utils/statuses');
const { findTeam, teamIdsInScope, findProject } = require('../utils/access');

const RELATIONS = [
    { path: 'project', select: 'name key team' },
    { path: 'assignee', select: 'name email' },
    { path: 'createdBy', select: 'name email' },
    { path: 'parent', select: 'key name' },
];
const MAX_BLOCKERS = 50;

const EDITABLE_FIELDS = ['name', 'description', 'dueDate', 'priority', 'status', 'project', 'assignee', 'position', 'labels', 'blockedBy'];

// Only the fields that were actually sent, so partial updates leave the rest alone
const pickFields = (body) =>
    Object.fromEntries(
        EDITABLE_FIELDS.filter((field) => body[field] !== undefined).map((field) => [field, body[field]])
    );

// Applies the fields in a request to a task. Returns an error message, or null if all is well.
const applyFields = (task, body) => {
    const fields = pickFields(body);
    if (body.descriptionDoc !== undefined) {
        const content = readRichText(body.descriptionDoc);
        if (!content) return 'This description is not valid or is too long';
        fields.descriptionDoc = body.descriptionDoc;
        fields.description = content.text;
    } else if (fields.description !== undefined) {
        fields.descriptionDoc = undefined; // Replaced by plain text
    }
    task.set(fields);
    return null;
};

// Whether anything the task waits for is, in turn, waiting for the task
const isLoop = async (task) => {
    const seen = new Set();
    let next = task.blockedBy.map(String);
    while (next.length) {
        if (next.includes(String(task._id))) return true;
        next.forEach((id) => seen.add(id));
        next = (await Task.distinct('blockedBy', { _id: { $in: next } })).map(String).filter((id) => !seen.has(id));
    }
    return false;
};

// Checks that the project is one the user can reach, and that everything the task refers to
// belongs to its team. Fills in the status if there is none. Labels and blockers that are
// not in the team are dropped: someone may have deleted them while this page was open.
// Returns an error message, or null if all is well.
const checkAgainstTeam = async (req, task) => {
    const project = task.project && (await findProject(req, task.project));
    if (!project) return 'A valid project is required';
    const team = findTeam(req, project.team);
    if (task.assignee && !team.roleOf(task.assignee)) {
        return "The assignee must be in the project's team";
    }
    if (!task.status) task.status = initialStatus(team.statuses);
    if (!team.statuses.some((s) => s.key === task.status)) return 'This team has no such status';

    task.labels = team.labels.map((l) => l.key).filter((key) => task.labels.includes(key));
    if (task.blockedBy.length > MAX_BLOCKERS) return `A task can be blocked by up to ${MAX_BLOCKERS} others`;
    if (task.blockedBy.length) {
        const projectIds = await Project.distinct('_id', { team: team._id });
        const found = (await Task.distinct('_id', { _id: { $in: task.blockedBy }, project: { $in: projectIds } })).map(String);
        task.blockedBy = [...new Set(task.blockedBy.map(String))].filter((id) => found.includes(id));
        if (await isLoop(task)) return 'These tasks would be waiting for each other';
    }
    return null;
};

const teamOf = async (req, projectId) => findTeam(req, (await findProject(req, projectId)).team);

// Tells people they were given a task or mentioned in its description.
// before: the task's snapshot, or {} for a new task
const notifyAbout = async (req, before, task, team) => {
    const about = { actor: req.user._id, team, task };
    const isNewAssignee = task.assignee && String(task.assignee) !== String(before.assignee);
    const assigned = await notify({ ...about, type: 'assigned', to: isNewAssignee ? [task.assignee] : [] });

    const mentionsIn = (doc) => readRichText(doc)?.mentions ?? [];
    const alreadyTold = [...mentionsIn(before.descriptionDoc), ...assigned];
    const mentioned = mentionsIn(task.descriptionDoc).filter((id) => !alreadyTold.includes(id));
    await notify({ ...about, type: 'mentioned', to: mentioned });
};

// Finds a task in the user's teams, or null
const findTask = async (req, filter) => {
    const task = await Task.findOne(filter);
    return task && task.project && (await findProject(req, task.project)) ? task : null;
};

const isDone = (req, teamId, status) =>
    findTeam(req, teamId).statuses.some((s) => s.key === status && s.category === 'done');

// A task as its own page shows it, with the tasks it is connected to
const withLinks = async (task) => {
    const linked = (filter) => Task.find(filter).sort({ createdAt: 1 }).select('key name status assignee').populate('assignee', 'name');
    const [subtasks, blockedBy, blocking] = await Promise.all([
        linked({ parent: task._id }),
        linked({ _id: { $in: task.blockedBy } }),
        linked({ blockedBy: task._id }),
        task.populate(RELATIONS),
    ]);
    return { ...task.toObject(), subtasks, blockedBy, blocking };
};

// Sends the matching tasks from the user's teams, or from one team (?team=)
const sendTasks = async (req, res, filter, sort = { createdAt: 1 }) => {
    try {
        const projectIds = await Project.distinct('_id', { team: { $in: teamIdsInScope(req) } });
        const tasks = await Task.find({ $and: [{ project: { $in: projectIds } }, filter] })
            .sort(sort)
            .select('-descriptionDoc')
            .populate(RELATIONS)
            .lean();
        const counts = await Comment.aggregate([
            { $match: { task: { $in: tasks.map((t) => t._id) } } },
            { $group: { _id: '$task', count: { $sum: 1 } } },
        ]);
        const countOf = new Map(counts.map((c) => [String(c._id), c.count]));

        const subtasks = await Task.find({ parent: { $in: tasks.map((t) => t._id) } }).select('parent status').lean();
        const subtasksOf = new Map();
        for (const { parent, status } of subtasks) {
            subtasksOf.set(String(parent), [...(subtasksOf.get(String(parent)) || []), status]);
        }
        const blockers = await Task.find({ _id: { $in: tasks.flatMap((t) => t.blockedBy || []) } }).select('status').lean();
        const statusOf = new Map(blockers.map((b) => [String(b._id), b.status]));

        res.json(tasks.map((t) => {
            const statuses = subtasksOf.get(String(t._id)) || [];
            const done = (status) => isDone(req, t.project.team, status);
            return {
                ...t,
                commentCount: countOf.get(String(t._id)) || 0,
                subtaskCount: statuses.length,
                subtasksDone: statuses.filter(done).length,
                // Waiting for something that isn't finished yet
                blocked: (t.blockedBy || []).some((id) => statusOf.has(String(id)) && !done(statusOf.get(String(id)))),
            };
        }));
    } catch (err) {
        handleError(res, err);
    }
};

// Create a new task. With a parent, it becomes a subtask in the parent's project.
const createTask = async (req, res) => {
    try {
        const task = new Task({ createdBy: req.user._id });
        const invalid = applyFields(task, req.body);
        if (invalid) return res.status(400).json({ message: invalid });
        const { parent: parentId } = req.body;
        if (parentId) {
            const parent = await findTask(req, { _id: String(parentId) });
            if (!parent) return res.status(400).json({ message: 'The parent task was not found' });
            if (parent.parent) return res.status(400).json({ message: "A subtask can't have subtasks of its own" });
            task.set({ parent: parent._id, project: parent.project });
        }
        await task.validate(); // Before reserving an ID, so bad input doesn't use one up

        const problem = await checkAgainstTeam(req, task);
        if (problem) return res.status(400).json({ message: problem });

        task.key = await nextTaskKey(task.project);
        await task.save();
        if (task.parent) await recordForAll([task.parent], req.user._id, 'subtask', null, titleOf(task));
        await notifyAbout(req, {}, task, await teamOf(req, task.project));
        res.status(201).json(await withLinks(task));
    } catch (err) {
        handleError(res, err);
    }
};

// Fetch all tasks
const getAllTasks = (req, res) => sendTasks(req, res, {});

// Tasks assigned to the logged-in user
const getMyTasks = (req, res) => sendTasks(req, res, { assignee: req.user._id }, { dueDate: 1 });

// Fetch a task by its short ID ("WEBS-42"), one it had before moving, or its database ID
const getTaskById = async (req, res) => {
    try {
        const { id } = req.params;
        const key = id.toUpperCase();
        const task = await findTask(
            req,
            /^[0-9a-f]{24}$/i.test(id) ? { _id: id } : { $or: [{ key }, { oldKeys: key }] }
        );
        if (!task) return res.status(404).json({ message: 'Task not found' });
        res.json(await withLinks(task));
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

        const before = snapshot(task);
        const teamBefore = await teamOf(req, task.project);
        const invalid = applyFields(task, req.body);
        if (invalid) return res.status(400).json({ message: invalid });
        await task.validate();

        if (['project', 'assignee', 'status', 'labels', 'blockedBy'].some((field) => task.isModified(field))) {
            const problem = await checkAgainstTeam(req, task);
            if (problem) return res.status(400).json({ message: problem });
        }
        if (task.isModified('project') && (task.parent || (await Task.exists({ parent: task._id })))) {
            return res.status(400).json({ message: 'Subtasks stay in the same project as their parent' });
        }
        // Moving to another project gives the task an ID from that project
        if (task.isModified('project')) {
            task.oldKeys.push(task.key);
            task.key = await nextTaskKey(task.project);
        }

        await task.save();
        const team = await teamOf(req, task.project);
        if (!team._id.equals(teamBefore._id)) {
            await Task.updateMany({ blockedBy: task._id }, { $pull: { blockedBy: task._id } });
        }
        // Images can only be uploaded once a task exists, so the page adds them right after
        // creating it. That is not an edit worth mentioning in the history.
        const isFinishing = req.body.finishesCreation === true && req.user._id.equals(task.createdBy)
            && Date.now() - task.createdAt < 10 * 60 * 1000;
        const { description, descriptionDoc } = task;
        await recordChanges(
            isFinishing ? { ...before, description, descriptionDoc } : before,
            task, req.user._id, teamBefore, team
        );
        await notifyAbout(req, before, task, team);
        res.json(await withLinks(task));
    } catch (err) {
        handleError(res, err);
    }
};

// Delete a task
const deleteTask = async (req, res) => {
    try {
        const task = await findTask(req, { _id: req.params.id });
        if (!task) return res.status(404).json({ message: 'Task not found' });
        await deleteTasks({ _id: task._id });
        if (task.parent) await recordForAll([task.parent], req.user._id, 'subtask', titleOf(task), null);
        res.json({ message: 'Task removed successfully' });
    } catch (err) {
        handleError(res, err);
    }
};

module.exports = {
    createTask,
    getAllTasks,
    getMyTasks,
    getTaskById,
    getTasksByProject,
    updateTask,
    deleteTask,
};
