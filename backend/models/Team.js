const mongoose = require('mongoose');
const { LABEL_COLORS } = require('../utils/labels');
const { CATEGORIES, DEFAULT_STATUSES } = require('../utils/statuses');

const MemberSchema = new mongoose.Schema(
    {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        role: { type: String, enum: ['admin', 'member'], default: 'member', required: true },
    },
    { _id: false }
);

const StatusSchema = new mongoose.Schema(
    {
        key: { type: String, required: true }, // Stored on tasks; never changes
        name: { type: String, required: true },
        category: { type: String, enum: CATEGORIES, required: true },
    },
    { _id: false }
);

const LabelSchema = new mongoose.Schema(
    {
        key: { type: String, required: true }, // Stored on tasks; never changes
        name: { type: String, required: true },
        color: { type: String, enum: LABEL_COLORS, required: true },
    },
    { _id: false }
);

const TeamSchema = new mongoose.Schema(
    {
        name: { type: String, required: [true, 'Team name is required'], trim: true },
        members: [MemberSchema],
        // Board columns, in order
        statuses: { type: [StatusSchema], default: () => DEFAULT_STATUSES },
        labels: [LabelSchema],
        // One active invite link per team; creating a new one replaces the old one
        inviteToken: { type: String, unique: true, sparse: true, select: false },
        inviteExpiresAt: { type: Date, select: false },
    },
    // optimisticConcurrency stops two simultaneous edits from removing the last admin
    { timestamps: true, optimisticConcurrency: true }
);

TeamSchema.index({ 'members.user': 1 });

TeamSchema.methods.roleOf = function (userId) {
    const member = this.members.find((m) => m.user.equals(userId));
    return member ? member.role : null;
};

module.exports = mongoose.model('Team', TeamSchema);
