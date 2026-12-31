const mongoose = require('mongoose');

// Login and passwords live in Supabase. This is our copy of who the person is,
// so tasks and teams can refer to them.
const UserSchema = new mongoose.Schema(
    {
        supabaseId: { type: String, required: true, unique: true },
        name: { type: String, required: true, trim: true },
        email: { type: String, default: '' },
    },
    { timestamps: true }
);

module.exports = mongoose.model('User', UserSchema);
