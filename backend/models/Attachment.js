const mongoose = require('mongoose');

// An image in a task's description or comments, or a file added to the task.
// Files have a name and size; images don't.
const AttachmentSchema = new mongoose.Schema(
    {
        task: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', required: true, index: true },
        uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        contentType: { type: String, required: true },
        name: { type: String, trim: true, maxlength: [255, 'This file name is too long'] },
        size: { type: Number },
        data: { type: Buffer, required: true },
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

module.exports = mongoose.model('Attachment', AttachmentSchema);
