const Activity = require('../models/Activity');
const Task = require('../models/Task');

// Says when tasks from before statusChangedAt existed got their status: their last status
// change in the history, or else when they were created. Safe to run on every start.
const backfillStatusDates = async () => {
    const tasks = await Task.find({ statusChangedAt: { $exists: false } }).select('createdAt').lean();
    if (!tasks.length) return;
    const changes = await Activity.aggregate([
        { $match: { field: 'status', task: { $in: tasks.map((t) => t._id) } } },
        { $group: { _id: '$task', at: { $max: '$createdAt' } } },
    ]);
    const changedAt = new Map(changes.map((c) => [String(c._id), c.at]));
    await Task.bulkWrite(tasks.map(({ _id, createdAt }) => ({
        updateOne: { filter: { _id }, update: { statusChangedAt: changedAt.get(String(_id)) ?? createdAt ?? new Date() } },
    })));
};

module.exports = backfillStatusDates;
