const Notification = require('../models/Notification');
const handleError = require('../utils/handleError');
const { syncDueReminders } = require('../utils/notify');

const LIMIT = 50;
const DAY = 24 * 60 * 60 * 1000;

// Only from teams the person is still in
const visibleTo = (req) => ({ user: req.user._id, team: { $in: req.teams.map((t) => t._id) } });

// When the person's day ends, as told by their browser, which knows their time zone
const parseEndOfDay = (value) => {
    const date = new Date(String(value));
    return Math.abs(date - Date.now()) <= 2 * DAY ? date : new Date();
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
                .populate({ path: 'task', select: 'name key project', populate: { path: 'project', select: 'name team' } }),
            Notification.countDocuments({ ...visibleTo(req), readAt: null }),
        ]);
        // A task may since have moved to a project in another team
        const canSee = (n) => n.task?.project && n.task.project.team.equals(n.team);
        res.json({ items: items.filter(canSee), unread });
    } catch (err) {
        handleError(res, err);
    }
};

// Marks notifications as read: one ({ id }), those about a task ({ task }), or all ({ all: true })
// @route   POST /api/notifications/read
const markRead = async (req, res) => {
    try {
        const { id, task, all } = req.body;
        if (!id && !task && all !== true) return res.status(400).json({ message: 'Say which notifications to mark' });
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

module.exports = { getNotifications, markRead };
