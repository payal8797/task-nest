const mongoose = require('mongoose');

const NotificationSchema = new mongoose.Schema(
    {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, // Who it is for
        type: { type: String, enum: ['assigned', 'mentioned', 'commented', 'due'], required: true },
        actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // Who caused it; none for "due"
        team: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
        task: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', required: true, index: true },
        comment: { type: mongoose.Schema.Types.ObjectId, ref: 'Comment' },
        dueDate: { type: Date },
        // Set on "due" ones, so that each date reminds a person only once
        dueKey: { type: String, unique: true, sparse: true },
        readAt: { type: Date, default: null },
        // Cleared ones are hidden, not deleted: a due date reminder would come straight back
        clearedAt: { type: Date, default: null },
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

NotificationSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', NotificationSchema);
