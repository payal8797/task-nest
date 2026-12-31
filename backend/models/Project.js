const mongoose = require('mongoose');

const ProjectSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, 'Project name is required'],
            trim: true,
        },
        team: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Team',
            index: true,
        },
        // Prefix for task IDs, e.g. "WEBS" in "WEBS-42"
        key: {
            type: String,
            unique: true,
            sparse: true,
        },
        // Number of the last task ID handed out in this project
        taskCounter: {
            type: Number,
            default: 0,
        },
        description: {
            type: String,
            trim: true,
        },
        icon: {
            type: String,
            default: '',
        },
        fav: {
            type: Boolean,
            default: false,
        }
    },
    { timestamps: true } // Adds createdAt and updatedAt fields
);

const Project = mongoose.model('Project', ProjectSchema);

module.exports = Project;
