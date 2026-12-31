const mongoose = require('mongoose');

const TaskSchema = new mongoose.Schema({
    // Short ID such as "WEBS-42"
    key: {
        type: String,
        unique: true,
        sparse: true,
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
    project: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Project',
        default: null,
    },
    // Place in the "Manual" sort order. Unset until someone moves the task by hand.
    position: {
        type: Number,
    },
    assignee: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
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
