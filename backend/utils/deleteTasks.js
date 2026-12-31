const Task = require('../models/Task');
const Comment = require('../models/Comment');
const Activity = require('../models/Activity');
const Attachment = require('../models/Attachment');
const Notification = require('../models/Notification');
const { readRichText } = require('./richText');

// Repeats of a task show the same images. Before one is deleted, its images go to another that uses them.
const handOverImages = async (task) => {
    const series = await Task.distinct('series', { _id: task, series: { $ne: null } });
    if (!series.length || !(await Attachment.exists({ task, name: null }))) return;
    const others = await Task.find({ series: { $in: series }, _id: { $nin: task.$in } }).select('descriptionDoc');
    for (const other of others) {
        const images = (readRichText(other.descriptionDoc)?.images ?? []).filter((id) => /^[0-9a-f]{24}$/i.test(id));
        if (images.length) await Attachment.updateMany({ _id: { $in: images }, task }, { task: other._id });
    }
};

// Deletes the matching tasks, their subtasks, and everything that belongs to them.
// Tasks go last: if this fails midway, they are still there to retry.
const deleteTasks = async (filter) => {
    const ids = await Task.distinct('_id', filter);
    const task = { $in: [...ids, ...(await Task.distinct('_id', { parent: { $in: ids } }))] };
    await handOverImages(task);
    await Promise.all([Comment, Activity, Attachment, Notification].map((model) => model.deleteMany({ task })));
    await Task.updateMany({ blockedBy: task }, { $pull: { blockedBy: task } });
    await Task.deleteMany({ _id: task });
};

module.exports = deleteTasks;
