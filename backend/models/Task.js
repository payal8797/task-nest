const mongoose = require('mongoose');

const TaskSchema = new mongoose.Schema({
    // Short ID such as "WEBS-42"
    key: {
        type: String,
        unique: true,
        sparse: true,
    },
    // IDs it had in earlier projects, so links to them keep working
    oldKeys: {
        type: [String],
        index: true,
    },
    name: {
        type: String,
        required: true,
        trim: true,
    },
    description: {
        type: String,
        trim: true,
    },
    // The description with its formatting and images. "description" is the same in plain text,
    // for cards and search. Unset on tasks that only ever had plain text.
    descriptionDoc: {
        type: mongoose.Schema.Types.Mixed,
    },
    dueDate: {
        type: Date,
    },
    priority: {
        type: String,
        enum: ['low', 'medium', 'high'],
        default: 'low',
    },
    status: {
        type: String, // The key of one of the team's statuses
    },
    statusChangedAt: {
        type: Date,
        default: Date.now,
    },
    project: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Project',
        default: null,
    },
    // Place in the "Manual" sort order. Unset until someone moves the task by hand.
    position: {
        type: Number,
    },
    // Keys of the team's labels
    labels: {
        type: [String],
    },
    // Set on subtasks. A subtask is in the same project, and has no subtasks of its own.
    parent: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Task',
        default: null,
        index: true,
    },
    // Tasks in the same team that have to be finished first
    blockedBy: {
        type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Task' }],
        index: true,
    },
    assignee: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
    },
    // Finishing the task creates the next one (see utils/repeat.js)
    repeat: {
        type: String,
        enum: [null, 'daily', 'weekdays', 'weekly', 'biweekly', 'monthly', 'yearly'],
        default: null,
    },
    repeatDay: {
        type: Number, // Day of the month a monthly or yearly repeat aims for
    },
    series: {
        type: mongoose.Schema.Types.ObjectId, // The first of the tasks that repeats created
        index: true,
        sparse: true,
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
    },
    createdAt: {
        type: Date,
        default: Date.now,
    },
});

module.exports = mongoose.model('Task', TaskSchema);
