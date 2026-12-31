import dayjs from 'dayjs';

export const STATUSES = [
    { value: 'todo', label: 'To do' },
    { value: 'inprogress', label: 'In progress' },
    { value: 'done', label: 'Done' },
];

export const PRIORITIES = [
    { value: 'low', label: 'Low' },
    { value: 'medium', label: 'Medium' },
    { value: 'high', label: 'High' },
];

export const memberOptions = (members) => members.map((m) => ({ value: m._id, label: m.name, person: m }));

export const formatDate = (date) =>
    dayjs(date).format(dayjs(date).isSame(dayjs(), 'year') ? 'D MMM' : 'D MMM YYYY');

// How to show a due date on a card: { text, tone } where tone is '', 'today' or 'late'
export const describeDue = (task) => {
    const days = dayjs(task.dueDate).startOf('day').diff(dayjs().startOf('day'), 'day');
    if (task.status === 'done') return { text: formatDate(task.dueDate), tone: '' };
    if (days < 0) return { text: days === -1 ? '1 day late' : `${-days} days late`, tone: 'late' };
    if (days === 0) return { text: 'Today', tone: 'today' };
    if (days === 1) return { text: 'Tomorrow', tone: '' };
    if (days < 7) return { text: dayjs(task.dueDate).format('dddd'), tone: '' };
    return { text: formatDate(task.dueDate), tone: '' };
};
