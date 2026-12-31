const Task = require('../models/Task');
const Comment = require('../models/Comment');
const Activity = require('../models/Activity');
const Attachment = require('../models/Attachment');
const Notification = require('../models/Notification');

// Deletes the matching tasks and everything that belongs to them.
// Tasks go last: if this fails midway, they are still there to retry.
const deleteTasks = async (filter) => {
    const task = { $in: await Task.distinct('_id', filter) };
    await Promise.all([Comment, Activity, Attachment, Notification].map((model) => model.deleteMany({ task })));
    await Task.deleteMany({ _id: task });
};

module.exports = deleteTasks;
