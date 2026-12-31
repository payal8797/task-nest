const Task = require('../models/Task');
const Project = require('../models/Project');
const Notification = require('../models/Notification');

// Tells people about something on a task. Skips the person who did it, and anyone outside
// the team. to: user IDs, empty values allowed. Returns the IDs that were notified.
const notify = async ({ type, to, actor, team, task, comment }) => {
    const people = [...new Set(to.filter(Boolean).map(String))]
        .filter((id) => id !== String(actor) && team.roleOf(id));
    try {
        await Notification.insertMany(
            people.map((user) => ({ user, type, actor, team: team._id, task: task._id, comment: comment?._id }))
        );
    } catch (err) {
        // The change itself is already saved, so don't report it as failed
        console.error('Could not send notifications:', err);
    }
    return people;
};

// Brings a person's due date reminders up to date: one for each unfinished task of theirs that
// is due by the end of their day, and none for tasks since finished, moved or handed over.
// Done when they check their notifications, so no background job is needed.
const syncDueReminders = async (user, teams, endOfDay) => {
    const due = [];
    for (const team of teams) {
        const finished = team.statuses.filter((s) => s.category === 'done').map((s) => s.key);
        const tasks = await Task.find({
            project: { $in: await Project.distinct('_id', { team: team._id }) },
            assignee: user._id,
            status: { $nin: finished },
            dueDate: { $ne: null, $lte: endOfDay },
        }).select('dueDate');
        for (const task of tasks) {
            due.push({
                dueKey: `${user._id}:${task._id}:${task.dueDate.toISOString()}`,
                user: user._id,
                type: 'due',
                team: team._id,
                task: task._id,
                dueDate: task.dueDate,
            });
        }
    }

    await Notification.deleteMany({ user: user._id, type: 'due', dueKey: { $nin: due.map((d) => d.dueKey) } });
    if (!due.length) return;
    try {
        await Notification.bulkWrite(
            due.map(({ dueKey, ...rest }) => ({
                updateOne: {
                    filter: { dueKey },
                    update: { $setOnInsert: { ...rest, readAt: null, createdAt: new Date() } },
                    upsert: true,
                },
            })),
            { ordered: false }
        );
    } catch (err) {
        if (err.code !== 11000) throw err; // Another tab added the same reminder first
    }
};

module.exports = { notify, syncDueReminders };
