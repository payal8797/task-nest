import dayjs from 'dayjs';

export const isMac = /Mac|iPhone|iPad/.test(navigator.platform);

// What a status means to the app; teams choose the names. Same list as the server's.
export const CATEGORIES = [
    { value: 'backlog', label: 'Not planned' },
    { value: 'todo', label: 'Not started', hint: 'New tasks begin here' },
    { value: 'active', label: 'In progress' },
    { value: 'done', label: 'Finished', hint: 'Never counted as late' },
];

// Where new tasks start
export const initialStatus = (statuses) => (statuses.find((s) => s.category === 'todo') || statuses[0]).key;

// Adds task.done, worked out from the team's statuses. A status that was removed while this
// page was open falls back to the starting one, so the task never disappears from the board.
export const withStatus = (task, statuses) => {
    const status = statuses.find((s) => s.key === task.status) || statuses.find((s) => s.key === initialStatus(statuses));
    return { ...task, status: status.key, done: status.category === 'done' };
};

export const PRIORITIES = [
    { value: 'low', label: 'Low' },
    { value: 'medium', label: 'Medium' },
    { value: 'high', label: 'High' },
];

export const deleteWarning = (subtaskCount) => {
    const subtasks = subtaskCount ? `${subtaskCount} ${subtaskCount === 1 ? 'subtask' : 'subtasks'}, ` : '';
    return `Its ${subtasks}comments, images and files will be deleted too. This cannot be undone.`;
};

export const memberOptions = (members) => members.map((m) => ({ value: m._id, label: m.name, person: m }));

export const formatDate = (date) =>
    dayjs(date).format(dayjs(date).isSame(dayjs(), 'year') ? 'D MMM' : 'D MMM YYYY');

// How to show a due date on a card (for a task from withStatus): { text, tone } where tone is '', 'today' or 'late'
export const describeDue = (task) => {
    const days = dayjs(task.dueDate).startOf('day').diff(dayjs().startOf('day'), 'day');
    if (task.done) return { text: formatDate(task.dueDate), tone: '' };
    if (days < 0) return { text: days === -1 ? '1 day late' : `${-days} days late`, tone: 'late' };
    if (days === 0) return { text: 'Today', tone: 'today' };
    if (days === 1) return { text: 'Tomorrow', tone: '' };
    if (days < 7) return { text: dayjs(task.dueDate).format('dddd'), tone: '' };
    return { text: formatDate(task.dueDate), tone: '' };
};
