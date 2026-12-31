import { message } from 'antd';
import dayjs from 'dayjs';
import { formatDate } from './taskOptions';

const on = (dueDate, format) => (dueDate ? ` on ${dayjs(dueDate).format(format)}` : '');

// Same list as the server's. The words say more once there is a due date to go by.
const REPEATS = [
    { value: 'daily', describe: () => 'Every day' },
    { value: 'weekdays', describe: () => 'Every weekday' },
    { value: 'weekly', describe: (due) => `Every week${on(due, 'dddd')}` },
    { value: 'biweekly', describe: (due) => `Every 2 weeks${on(due, 'dddd')}` },
    { value: 'monthly', describe: (due) => `Every month${on(due, '[day] D')}` },
    { value: 'yearly', describe: (due) => `Every year${on(due, 'D MMM')}` },
];

export const describeRepeat = (repeat, dueDate) => REPEATS.find((r) => r.value === repeat)?.describe(dueDate) ?? '';

// Settings of the "Repeats" select
export const repeatProps = (dueDate) => ({
    allowClear: true,
    placeholder: 'Never',
    options: REPEATS.map(({ value, describe }) => ({ value, label: describe(dueDate) })),
});

// next: from the answer of createTask or updateTask, if finishing the task created another
export const announceNext = (next) => {
    if (next) message.success(`Next one created: ${next.key}, due ${formatDate(next.dueDate)}`, 5);
};
