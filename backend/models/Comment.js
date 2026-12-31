const mongoose = require('mongoose');

const CommentSchema = new mongoose.Schema(
    {
        task: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', required: true, index: true },
        author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        body: { type: mongoose.Schema.Types.Mixed, required: true }, // Rich text, see utils/richText.js
        mentions: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
        editedAt: { type: Date },
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

module.exports = mongoose.model('Comment', CommentSchema);
