const mongoose = require('mongoose');

// An image in a task's description or comments
const AttachmentSchema = new mongoose.Schema(
    {
        task: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', required: true, index: true },
        uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        contentType: { type: String, required: true },
        data: { type: Buffer, required: true },
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

module.exports = mongoose.model('Attachment', AttachmentSchema);
