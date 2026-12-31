const Project = require('../models/Project');
const Task = require('../models/Task');

// "Website redesign" -> "WEBS", or "WEBS2" if that is taken
const generateProjectKey = async (name) => {
    const letters = String(name || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
    const base = letters.length >= 2 ? letters : 'PRJ';
    let key = base;
    for (let n = 2; await Project.exists({ key }); n++) {
        key = `${base}${n}`;
    }
    return key;
};

// Atomically reserves the next task ID in a project, e.g. "WEBS-42".
// Returns null if the project does not exist.
const nextTaskKey = async (projectId) => {
    const project = await Project.findByIdAndUpdate(
        projectId,
        { $inc: { taskCounter: 1 } },
        { returnDocument: 'after' }
    );
    return project ? `${project.key}-${project.taskCounter}` : null;
};

// Gives IDs to projects and tasks created before IDs existed. Safe to run on every start.
const backfillKeys = async () => {
    for (const project of await Project.find({ key: { $exists: false } })) {
        const key = await generateProjectKey(project.name);
        await Project.updateOne({ _id: project._id }, { key });
    }

    const projectIds = await Project.distinct('_id');
    const tasks = await Task.find({ key: { $exists: false }, project: { $in: projectIds } })
        .sort({ createdAt: 1 });
    for (const task of tasks) {
        const key = await nextTaskKey(task.project);
        await Task.updateOne({ _id: task._id }, { key });
    }
};

module.exports = { generateProjectKey, nextTaskKey, backfillKeys };
