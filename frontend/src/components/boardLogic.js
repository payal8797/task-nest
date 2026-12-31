import dayjs from 'dayjs';
import { PRIORITIES } from './taskOptions';

export const UNASSIGNED = 'unassigned';

// Tasks here come from withStatus(), which adds task.done
const daysUntilDue = (task) => dayjs(task.dueDate).startOf('day').diff(dayjs().startOf('day'), 'day');

export const isOverdue = (task) => Boolean(task.dueDate) && !task.done && daysUntilDue(task) < 0;

export const DUE_FILTERS = [
    { value: 'overdue', label: 'Overdue', test: isOverdue },
    { value: 'today', label: 'Today', test: (task) => Boolean(task.dueDate) && daysUntilDue(task) === 0 },
    {
        value: 'week',
        label: 'Next 7 days',
        test: (task) => Boolean(task.dueDate) && daysUntilDue(task) >= 0 && daysUntilDue(task) < 7,
    },
    { value: 'none', label: 'No date', test: (task) => !task.dueDate },
];

export const matches = (task, { text = '', due, status, priority, assignee, label }) => {
    const query = text.trim().toLowerCase();
    return (
        (!query || [task.key, task.name, task.description].some((v) => v?.toLowerCase().includes(query))) &&
        (!due || DUE_FILTERS.find((f) => f.value === due).test(task)) &&
        (!status || task.status === status) &&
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
