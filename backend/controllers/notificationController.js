const Notification = require('../models/Notification');
const handleError = require('../utils/handleError');
const { syncDueReminders } = require('../utils/notify');
const { readRichText } = require('../utils/richText');

const LIMIT = 50;
const EXCERPT_LENGTH = 160;
const DAY = 24 * 60 * 60 * 1000;

// Only from teams the person is still in, and not cleared
const visibleTo = (req) => ({ user: req.user._id, clearedAt: null, team: { $in: req.teams.map((t) => t._id) } });

// When the person's day ends, as told by their browser, which knows their time zone
const parseEndOfDay = (value) => {
    const date = new Date(String(value));
    return Math.abs(date - Date.now()) <= 2 * DAY ? date : new Date();
};

// The start of a comment, as plain text
const withExcerpt = (notification) => {
    const { comment, ...rest } = notification.toObject();
    if (!comment) return rest;
    const text = (readRichText(comment.body)?.text ?? '').replace(/\s+/g, ' ');
    const excerpt = text.length > EXCERPT_LENGTH ? `${text.slice(0, EXCERPT_LENGTH).trimEnd()}…` : text;
    return { ...rest, comment: comment._id, excerpt };
};

// @route   GET /api/notifications?endOfDay=
const getNotifications = async (req, res) => {
    try {
        await syncDueReminders(req.user, req.teams, parseEndOfDay(req.query.endOfDay));
        const [items, unread] = await Promise.all([
            Notification.find(visibleTo(req))
                .sort({ createdAt: -1, _id: -1 })
                .limit(LIMIT)
                .select('-dueKey')
                .populate('actor', 'name')
                .populate('comment', 'body')
                .populate({ path: 'task', select: 'name key project', populate: { path: 'project', select: 'name team' } }),
            Notification.countDocuments({ ...visibleTo(req), readAt: null }),
        ]);
        // A task may since have moved to a project in another team
        const canSee = (n) => n.task?.project && n.task.project.team.equals(n.team);
        res.json({ items: items.filter(canSee).map(withExcerpt), unread });
    } catch (err) {
        handleError(res, err);
    }
};

// Marks notifications as read: one ({ id }), those about a task ({ task }), or all ({ all: true }).
// { id, unread: true } marks one as unread again.
// @route   POST /api/notifications/read
const markRead = async (req, res) => {
    try {
        const { id, task, all, unread } = req.body;
        if (!id && !task && all !== true) return res.status(400).json({ message: 'Say which notifications to mark' });
        if (unread === true) {
            if (!id) return res.status(400).json({ message: 'Say which notification to mark' });
            await Notification.updateOne({ user: req.user._id, _id: String(id) }, { readAt: null });
            return res.json({ message: 'Marked as unread' });
        }
        await Notification.updateMany(
            {
                user: req.user._id,
                readAt: null,
                ...(id && { _id: String(id) }),
                ...(task && { task: String(task) }),
            },
            { readAt: new Date() }
        );
        res.json({ message: 'Marked as read' });
    } catch (err) {
        handleError(res, err);
    }
};

// Clears one notification ({ id }) or all that have been read ({ read: true }).
// Answers with the IDs, so it can be undone.
// @route   POST /api/notifications/clear
const clear = async (req, res) => {
    try {
        const { id, read } = req.body;
        if (!id && read !== true) return res.status(400).json({ message: 'Say which notifications to clear' });
        const ids = await Notification.distinct('_id', {
            ...visibleTo(req),
            ...(id ? { _id: String(id) } : { readAt: { $ne: null } }),
        });
        await Notification.updateMany({ _id: { $in: ids } }, { clearedAt: new Date() });
        res.json({ ids });
    } catch (err) {
        handleError(res, err);
    }
};

// Brings cleared notifications back ({ ids })
// @route   POST /api/notifications/restore
const restore = async (req, res) => {
    try {
        const { ids } = req.body;
        if (!Array.isArray(ids)) return res.status(400).json({ message: 'Say which notifications to bring back' });
        await Notification.updateMany({ user: req.user._id, _id: { $in: ids.map(String) } }, { clearedAt: null });
        res.json({ message: 'Restored' });
    } catch (err) {
        handleError(res, err);
    }
};

module.exports = { getNotifications, markRead, clear, restore };
