const Task = require('../models/Task');
const deleteTasks = require('./deleteTasks');
const { titleOf, recordForAll } = require('./activity');
const { nextTaskKey } = require('./keys');
const { notify } = require('./notify');
const { initialStatus } = require('./statuses');

// Finishing a repeating task creates the next one, and the repeat moves on to it. The finished
// task keeps its comments, files and history, and finishing it again doesn't create another.

const DAY = 24 * 3600e3;

// Dates are counted in whole days as the person sees them, so a time zone is needed.
// A calendar day is handled here as midnight UTC of that day.
const readClock = (date, timeZone) => {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
    }).formatToParts(date);
    const get = (type) => Number(parts.find((p) => p.type === type).value);
    return Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'));
};
const dayOf = (date, timeZone) => new Date(Math.floor(readClock(date, timeZone) / DAY) * DAY);
// Noon, so the date reads the same in neighbouring time zones
const noonOf = (day, timeZone) => {
    const noon = day.getTime() + DAY / 2;
    return new Date(noon - (readClock(new Date(noon), timeZone) - noon));
};

const addDays = (day, count) => new Date(day.getTime() + count * DAY);
// dayOfMonth: the one wanted; shorter months use their last day
const addMonths = (day, count, dayOfMonth) => {
    const [year, month] = [day.getUTCFullYear(), day.getUTCMonth() + count];
    const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    return new Date(Date.UTC(year, month, Math.min(dayOfMonth, lastDay)));
};
const isWeekday = (day) => ![0, 6].includes(day.getUTCDay());

// The due date that comes `count` repeats after day
const STEPS = {
    daily: addDays,
    weekdays: addDays,
    weekly: (day, count) => addDays(day, 7 * count),
    biweekly: (day, count) => addDays(day, 14 * count),
    monthly: addMonths,
    yearly: (day, count, dayOfMonth) => addMonths(day, 12 * count, dayOfMonth),
};

const safeTimeZone = (timeZone) => {
    try {
        return new Intl.DateTimeFormat('en-US', { timeZone: String(timeZone) }).resolvedOptions().timeZone;
    } catch {
        return 'UTC';
    }
};

// When the next one is due: the first repeat after dueDate that isn't already in the past.
// Without a due date, it counts from today. Returns { dueDate, repeatDay }; repeatDay is the day
// of the month to aim for, so a task due on the 31st returns to it after a shorter month.
const nextDue = ({ repeat, dueDate, repeatDay }, timeZone, now = new Date()) => {
    const today = dayOf(now, timeZone);
    const start = dueDate ? dayOf(dueDate, timeZone) : today;
    const dayOfMonth = repeatDay ?? start.getUTCDate();
    let count = 1;
    let day = STEPS[repeat](start, count, dayOfMonth);
    while (day < today || (repeat === 'weekdays' && !isWeekday(day))) {
        day = STEPS[repeat](start, ++count, dayOfMonth);
    }
    return { dueDate: noonOf(day, timeZone), repeatDay: dayOfMonth };
};

// Creates the task that follows a finished one, with fresh copies of its subtasks.
// Returns the new task, or null if someone else's request just did.
const createNext = async (task, team, actor, zone) => {
    const timeZone = safeTimeZone(zone);
    const claimed = await Task.findOneAndUpdate(
        { _id: task._id, repeat: { $ne: null } },
        { repeat: null, series: task.series ?? task._id }
    );
    if (!claimed) return null;

    let next;
    try {
        const status = initialStatus(team.statuses);
        const copy = async (source, fields) => Task.create({
            name: source.name,
            description: source.description,
            descriptionDoc: source.descriptionDoc,
            priority: source.priority,
            assignee: source.assignee,
            labels: source.labels,
            createdBy: source.createdBy,
            project: task.project,
            series: source.series ?? source._id,
            status,
            key: await nextTaskKey(task.project),
            ...fields,
        });
        const due = nextDue(task, timeZone);
        next = await copy(task, { ...due, repeat: task.repeat });

        for (const subtask of await Task.find({ parent: task._id }).sort({ createdAt: 1 })) {
            // As many days before or after the parent as last time
            const days = subtask.dueDate && task.dueDate && (dayOf(subtask.dueDate, timeZone) - dayOf(task.dueDate, timeZone)) / DAY;
            await copy(subtask, {
                parent: next._id,
                ...(typeof days === 'number' && { dueDate: noonOf(addDays(dayOf(due.dueDate, timeZone), days), timeZone) }),
            });
            if (!subtask.series) await Task.updateOne({ _id: subtask._id }, { series: subtask._id });
        }
    } catch (err) {
        if (next) await deleteTasks({ _id: next._id });
        await Task.updateOne({ _id: task._id }, { repeat: task.repeat });
        throw err;
    }

    await recordForAll([task._id], actor, 'next', null, titleOf(next));
    await recordForAll([next._id], actor, 'previous', titleOf(task), null);
    await notify({ type: 'assigned', to: [next.assignee], actor, team, task: next });
    return next;
};

module.exports = { nextDue, createNext };
