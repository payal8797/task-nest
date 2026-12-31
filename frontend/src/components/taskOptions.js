export const STATUSES = [
    { value: 'todo', label: 'To Do', color: '#1890ff' },
    { value: 'inprogress', label: 'In Progress', color: '#fa8c16' },
    { value: 'done', label: 'Done', color: '#52c41a' },
];

export const PRIORITIES = [
    { value: 'low', label: 'Low', color: 'green' },
    { value: 'medium', label: 'Medium', color: 'blue' },
    { value: 'high', label: 'High', color: 'red' },
];

export const memberOptions = (members) => members.map((m) => ({ value: m._id, label: m.name }));
