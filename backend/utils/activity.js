const User = require('../models/User');
const Project = require('../models/Project');
const Activity = require('../models/Activity');

const TRACKED = ['name', 'description', 'status', 'priority', 'assignee', 'dueDate', 'project'];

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

const snapshot = (task) =>
    Object.fromEntries([...TRACKED, 'descriptionDoc'].map((field) => [field, task[field]]));

// Records what changed on a task since the snapshot. Status names come from each team.
const recordChanges = async (before, task, actor, statusesBefore, statusesAfter) => {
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
                from: await display(field, before[field], statusesBefore),
                to: await display(field, task[field], statusesAfter),
            }))
        )
    );
};

// Records the same change on many tasks, for changes made to a whole team at once
const recordForAll = (taskIds, actor, field, from, to) =>
    Activity.insertMany(taskIds.map((task) => ({ task, actor, field, from, to })));

module.exports = { snapshot, recordChanges, recordForAll };
