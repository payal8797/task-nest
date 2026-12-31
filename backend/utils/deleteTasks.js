const Task = require('../models/Task');
const Comment = require('../models/Comment');
const Activity = require('../models/Activity');
const Attachment = require('../models/Attachment');
const Notification = require('../models/Notification');

// Deletes the matching tasks, their subtasks, and everything that belongs to them.
// Tasks go last: if this fails midway, they are still there to retry.
const deleteTasks = async (filter) => {
    const ids = await Task.distinct('_id', filter);
    const task = { $in: [...ids, ...(await Task.distinct('_id', { parent: { $in: ids } }))] };
    await Promise.all([Comment, Activity, Attachment, Notification].map((model) => model.deleteMany({ task })));
    await Task.updateMany({ blockedBy: task }, { $pull: { blockedBy: task } });
    await Task.deleteMany({ _id: task });
};

module.exports = deleteTasks;
