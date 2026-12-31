const User = require('../models/User');
const Project = require('../models/Project');
const Task = require('../models/Task');
const Activity = require('../models/Activity');

const TRACKED = ['name', 'description', 'status', 'priority', 'assignee', 'dueDate', 'repeat', 'project'];

const nameOf = async (model, id) => (id ? (await model.findById(id).select('name'))?.name ?? null : null);

// The value as people would read it. A description is too long to repeat, so only the fact
// that it changed is kept.
const display = async (field, value, statuses) => {
    if (value === undefined || value === null || field === 'description') return null;
    if (field === 'status') return statuses.find((s) => s.key === value)?.name ?? value;
    if (field === 'assignee') return nameOf(User, value);
    if (field === 'project') return nameOf(Project, value);
    if (field === 'dueDate') return value.toISOString();
    return String(value);
};

// Fields holding a list. History says what was taken out (from) and put in (to).
const TRACKED_LISTS = ['labels', 'blockedBy'];

const displayList = async (field, values, labels) => {
    if (!values.length) return null;
    const names = field === 'labels'
        ? labels.filter((l) => values.includes(l.key)).map((l) => l.name)
        : (await Task.find({ _id: { $in: values } }).select('key name')).map(titleOf);
    return names.join(', ') || null;
};

// How history refers to another task
const titleOf = (task) => `${task.key} ${task.name}`;

const snapshot = (task) => ({
    ...Object.fromEntries([...TRACKED, 'descriptionDoc'].map((field) => [field, task[field]])),
    ...Object.fromEntries(TRACKED_LISTS.map((field) => [field, task[field].map(String)])),
});

// Records what changed on a task since the snapshot. Status and label names come from
// the team it was in before and the one it is in now.
const recordChanges = async (before, task, actor, teamBefore, teamAfter) => {
    const same = (field) => JSON.stringify(before[field] ?? null) === JSON.stringify(task[field] ?? null);
    const changed = TRACKED.filter((field) =>
        field === 'description' ? !same('description') || !same('descriptionDoc') : !same(field)
    );
    await Activity.insertMany(
        await Promise.all(
            changed.map(async (field) => ({
                task: task._id,
                actor,
                field,
                from: await display(field, before[field], teamBefore.statuses),
                to: await display(field, task[field], teamAfter.statuses),
            }))
        )
    );

    for (const field of TRACKED_LISTS) {
        const now = task[field].map(String);
        const from = await displayList(field, before[field].filter((v) => !now.includes(v)), teamBefore.labels);
        const to = await displayList(field, now.filter((v) => !before[field].includes(v)), teamAfter.labels);
        if (from || to) await Activity.create({ task: task._id, actor, field, from, to });
    }
};

// Records the same change on many tasks, for changes made to a whole team at once
const recordForAll = (taskIds, actor, field, from, to) =>
    Activity.insertMany(taskIds.map((task) => ({ task, actor, field, from, to })));

module.exports = { titleOf, snapshot, recordChanges, recordForAll };
