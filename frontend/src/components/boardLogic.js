import dayjs from 'dayjs';
import { PRIORITIES } from './taskOptions';

export const UNASSIGNED = 'unassigned';

// Tasks here come from withStatus(), which adds task.done
const daysUntilDue = (task) => dayjs(task.dueDate).startOf('day').diff(dayjs().startOf('day'), 'day');

export const isOverdue = (task) => Boolean(task.dueDate) && !task.done && daysUntilDue(task) < 0;

export const DUE_FILTERS = [
    { value: 'overdue', label: 'Late', test: isOverdue },
    { value: 'today', label: 'Due today', test: (task) => Boolean(task.dueDate) && daysUntilDue(task) === 0 },
    {
        value: 'week',
        label: 'Due in 7 days',
        test: (task) => Boolean(task.dueDate) && daysUntilDue(task) >= 0 && daysUntilDue(task) < 7,
    },
    { value: 'none', label: 'No date', test: (task) => !task.dueDate },
];

export const matches = (task, { text = '', due, status, priority, assignee, label, blocked }) => {
    const query = text.trim().toLowerCase();
    return (
        (!query || [task.key, task.name, task.description].some((v) => v?.toLowerCase().includes(query))) &&
        (!due || DUE_FILTERS.find((f) => f.value === due).test(task)) &&
        (!status || task.status === status) &&
        (!blocked || Boolean(task.blocked && !task.done)) &&
        (!priority || task.priority === priority) &&
        (!label || Boolean(task.labels?.includes(label))) &&
        (!assignee || (task.assignee?._id ?? UNASSIGNED) === assignee)
    );
};

// Tasks nobody has moved by hand sit in the order they were created. Counting from a recent
// date keeps the numbers small, which leaves more room for fractions between two tasks.
const POSITION_START = Date.UTC(2026, 0, 1);
const STEP = 60 * 1000;
export const positionOf = (task) => task.position ?? new Date(task.createdAt).getTime() - POSITION_START;

// A position between two tasks; either can be missing at the ends of a column
export const positionBetween = (before, after) => {
    if (before && after) return (positionOf(before) + positionOf(after)) / 2;
    if (before) return positionOf(before) + STEP;
    if (after) return positionOf(after) - STEP;
    return undefined; // Empty column: any position will do
};

const time = (date, fallback) => (date ? new Date(date).getTime() : fallback);
const priorityRank = (task) => PRIORITIES.findIndex((p) => p.value === task.priority);

export const SORTS = {
    due: { label: 'Due date', compare: (a, b) => time(a.dueDate, Number.MAX_VALUE) - time(b.dueDate, Number.MAX_VALUE) },
    manual: { label: 'Manual', compare: (a, b) => positionOf(a) - positionOf(b) },
    priority: { label: 'Priority', compare: (a, b) => priorityRank(b) - priorityRank(a) },
    newest: { label: 'Newest', compare: (a, b) => time(b.createdAt, 0) - time(a.createdAt, 0) },
    name: { label: 'Name', compare: (a, b) => a.name.localeCompare(b.name) },
};

// Finished tasks leave the board after a while, so its last column doesn't grow forever
const DAYS_ON_BOARD = 14;
export const isOldNews = (task) =>
    task.done && dayjs(task.statusChangedAt).isBefore(dayjs().subtract(DAYS_ON_BOARD, 'day'));

// What the home page shows of a person's own tasks, most pressing first. Each task is in one
// group, and empty groups are left out. icon: a name from @ant-design/icons. isActive(task): whether it has been started
export const groupForHome = (tasks, isActive) => {
    const open = tasks.filter((t) => !t.done).sort(SORTS.due.compare);
    const tests = [
        { title: 'Late', tone: 'late', icon: 'ExclamationCircleFilled', link: '/my-tasks?due=overdue', test: isOverdue },
        { title: 'Due today', tone: 'today', icon: 'ClockCircleFilled', link: '/my-tasks?due=today', test: (t) => matches(t, { due: 'today' }) },
        { title: 'In progress', tone: 'active', icon: 'PlayCircleFilled', link: '/my-tasks', test: isActive },
        { title: 'Coming up', tone: 'soon', icon: 'CalendarFilled', link: '/my-tasks?due=week', test: (t) => matches(t, { due: 'week' }) },
    ];
    return tests
        .map((group, i) => ({ ...group, tasks: open.filter((t) => group.test(t) && !tests.slice(0, i).some((g) => g.test(t))) }))
        .filter((group) => group.tasks.length);
};
