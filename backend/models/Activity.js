const mongoose = require('mongoose');

// One change to a task. Values are stored as they read at the time ("In review", "Maya Chen"),
// so history stays true when a status is renamed or a person leaves.
const ActivitySchema = new mongoose.Schema(
    {
        task: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', required: true, index: true },
        actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        field: { type: String, required: true },
        from: { type: String, default: null },
        to: { type: String, default: null },
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

module.exports = mongoose.model('Activity', ActivitySchema);
