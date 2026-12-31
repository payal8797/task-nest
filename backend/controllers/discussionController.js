const Comment = require('../models/Comment');
const Activity = require('../models/Activity');
const Attachment = require('../models/Attachment');
const Notification = require('../models/Notification');
const Project = require('../models/Project');
const Task = require('../models/Task');
const { recordForAll } = require('../utils/activity');
const handleError = require('../utils/handleError');
const { notify } = require('../utils/notify');
const { readRichText } = require('../utils/richText');
const { findProject, findTeam, isAdmin } = require('../utils/access');

// Comments, history, images and files of a task. Everything is reached through its task,
// which must be in one of the user's teams.

const MAX_IMAGES_PER_TASK = 100;
const MAX_FILES_PER_TASK = 20;
const MAX_TEAM_FILE_BYTES = 100 * 1024 * 1024; // The free database holds 512 MB for everyone

// Sets req.task and req.team, or answers 404
const loadTask = async (req, res, taskId) => {
    const task = await Task.findById(taskId);
    const project = task?.project && (await findProject(req, task.project));
    if (!project) {
        res.status(404).json({ message: 'Task not found' });
        return false;
    }
    req.task = task;
    req.team = findTeam(req, project.team);
    return true;
};

const withTask = (handler) => async (req, res) => {
    try {
        if (await loadTask(req, res, req.params.id)) await handler(req, res);
    } catch (err) {
        handleError(res, err);
    }
};

const withComment = (handler) => async (req, res) => {
    try {
        req.comment = await Comment.findById(req.params.id);
        if (!req.comment) return res.status(404).json({ message: 'Comment not found' });
        if (await loadTask(req, res, req.comment.task)) await handler(req, res);
    } catch (err) {
        handleError(res, err);
    }
};

// Reads a comment from the request, or answers 400 and returns null
const readBody = (req, res) => {
    const content = readRichText(req.body.body);
    if (!content || content.isEmpty) {
        res.status(400).json({ message: content ? 'Write something first' : 'This comment is not valid or is too long' });
        return null;
    }
    const mentions = content.mentions.filter((id) => /^[0-9a-f]{24}$/i.test(id) && req.team.roleOf(id));
    return { body: req.body.body, mentions };
};

// @route   GET /api/tasks/:id/timeline
const getTimeline = withTask(async (req, res) => {
    const [comments, activity] = await Promise.all([
        Comment.find({ task: req.task._id }).sort({ createdAt: 1 }).populate('author', 'name'),
        Activity.find({ task: req.task._id }).sort({ createdAt: 1 }).populate('actor', 'name'),
    ]);
    res.json({ comments, activity });
});

// @route   POST /api/tasks/:id/comments
const addComment = withTask(async (req, res) => {
    const content = readBody(req, res);
    if (!content) return;
    const comment = await Comment.create({ ...content, task: req.task._id, author: req.user._id });

    const about = { actor: req.user._id, team: req.team, task: req.task, comment };
    const mentioned = await notify({ ...about, type: 'mentioned', to: comment.mentions });
    // Everyone involved in the task, unless the mention already told them
    const involved = [req.task.assignee, req.task.createdBy, ...(await Comment.distinct('author', { task: req.task._id }))];
    await notify({ ...about, type: 'commented', to: involved.filter((id) => !mentioned.includes(String(id))) });

    res.status(201).json(await comment.populate('author', 'name'));
});

// @route   PUT /api/comments/:id
const editComment = withComment(async (req, res) => {
    if (!req.comment.author.equals(req.user._id)) {
        return res.status(403).json({ message: 'You can only edit your own comments' });
    }
    const content = readBody(req, res);
    if (!content) return;
    const alreadyTold = req.comment.mentions.map(String);
    req.comment.set({ ...content, editedAt: new Date() });
    await req.comment.save();
    await notify({
        type: 'mentioned',
        actor: req.user._id,
        team: req.team,
        task: req.task,
        comment: req.comment,
        to: content.mentions.filter((id) => !alreadyTold.includes(id)),
    });
    res.json(await req.comment.populate('author', 'name'));
});

// @route   DELETE /api/comments/:id
const deleteComment = withComment(async (req, res) => {
    if (!req.comment.author.equals(req.user._id) && !isAdmin(req, req.team)) {
        return res.status(403).json({ message: 'You can only delete your own comments' });
    }
    await Notification.deleteMany({ comment: req.comment._id });
    await req.comment.deleteOne();
    res.json({ message: 'Comment deleted' });
});

// The real type of an image, from its first bytes. SVG is left out because it can hold scripts.
const imageType = (data) => {
    if (data.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'image/png';
    if (data.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))) return 'image/jpeg';
    if (/^GIF8[79]a/.test(data.toString('latin1', 0, 6))) return 'image/gif';
    if (data.toString('latin1', 0, 4) === 'RIFF' && data.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
    return null;
};

// The request body is the image file itself
// @route   POST /api/tasks/:id/images
const addImage = withTask(async (req, res) => {
    const contentType = Buffer.isBuffer(req.body) ? imageType(req.body) : null;
    if (!contentType) return res.status(400).json({ message: 'Images must be PNG, JPEG, GIF or WebP' });
    if ((await Attachment.countDocuments({ task: req.task._id, name: null })) >= MAX_IMAGES_PER_TASK) {
        return res.status(400).json({ message: `A task can have up to ${MAX_IMAGES_PER_TASK} images` });
    }
    const image = await Attachment.create({
        task: req.task._id,
        uploadedBy: req.user._id,
        contentType,
        data: req.body,
    });
    res.status(201).json({ _id: image._id });
});

// @route   GET /api/images/:id
const getImage = async (req, res) => {
    try {
        const image = await Attachment.findOne({ _id: req.params.id, name: null });
        if (!image) return res.status(404).json({ message: 'Image not found' });
        if (!(await loadTask(req, res, image.task))) return;
        res.set({
            'Content-Type': image.contentType,
            'X-Content-Type-Options': 'nosniff',
            'Cache-Control': 'private, no-store',
        });
        res.send(image.data);
    } catch (err) {
        handleError(res, err);
    }
};

// The total size of the files on a team's tasks
const teamFileBytes = async (team) => {
    const projects = await Project.distinct('_id', { team: team._id });
    const [total] = await Attachment.aggregate([
        { $match: { name: { $ne: null }, task: { $in: await Task.distinct('_id', { project: { $in: projects } }) } } },
        { $group: { _id: null, bytes: { $sum: '$size' } } },
    ]);
    return total?.bytes ?? 0;
};

// The request body is the file itself, always sent as application/octet-stream
// @route   POST /api/tasks/:id/files?name=
const addFile = withTask(async (req, res) => {
    const name = typeof req.query.name === 'string' ? req.query.name.trim() : '';
    if (!name) return res.status(400).json({ message: 'The file needs a name' });
    if (!Buffer.isBuffer(req.body) || !req.body.length) return res.status(400).json({ message: 'This file is empty' });
    if ((await Attachment.countDocuments({ task: req.task._id, name: { $ne: null } })) >= MAX_FILES_PER_TASK) {
        return res.status(400).json({ message: `A task can have up to ${MAX_FILES_PER_TASK} files` });
    }
    if ((await teamFileBytes(req.team)) + req.body.length > MAX_TEAM_FILE_BYTES) {
        return res.status(400).json({ message: 'Your team has used its 100 MB for files. Delete some you no longer need, then try again.' });
    }
    const file = await Attachment.create({
        task: req.task._id,
        uploadedBy: req.user._id,
        contentType: 'application/octet-stream',
        name,
        size: req.body.length,
        data: req.body,
    });
    await recordForAll([req.task._id], req.user._id, 'file', null, name);
    res.status(201).json({ _id: file._id, name, size: file.size });
});

const withFile = (handler) => async (req, res) => {
    try {
        req.file = await Attachment.findOne({ _id: req.params.id, name: { $ne: null } });
        if (!req.file) return res.status(404).json({ message: 'File not found' });
        if (await loadTask(req, res, req.file.task)) await handler(req, res);
    } catch (err) {
        handleError(res, err);
    }
};

// Always a download, never shown by the browser, so a file can't run as a page of this site
// @route   GET /api/files/:id
const getFile = withFile(async (req, res) => {
    res.set({
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': 'attachment',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, no-store',
    });
    res.send(req.file.data);
});

// @route   DELETE /api/files/:id
const deleteFile = withFile(async (req, res) => {
    if (!req.file.uploadedBy.equals(req.user._id) && !isAdmin(req, req.team)) {
        return res.status(403).json({ message: 'You can only delete files you added' });
    }
    await req.file.deleteOne();
    await recordForAll([req.task._id], req.user._id, 'file', req.file.name, null);
    res.json({ message: 'File deleted' });
});

module.exports = { getTimeline, addComment, editComment, deleteComment, addImage, getImage, addFile, getFile, deleteFile };
