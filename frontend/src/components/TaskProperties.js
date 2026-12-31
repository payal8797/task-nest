import React from 'react';
import { DatePicker, Select } from 'antd';
import dayjs from 'dayjs';
import { Person, Priority, StatusIcon } from './bits';
import { PRIORITIES, memberOptions } from './taskOptions';

export const statusOptions = (statuses) =>
    statuses.map((status) => ({
        value: status.key,
        label: <span className="icon-label"><StatusIcon status={status} statuses={statuses} />{status.name}</span>,
    }));

export const priorityOptions = PRIORITIES.map(({ value }) => ({ value, label: <Priority value={value} showLabel /> }));

export const assigneeProps = (members) => ({
    allowClear: true,
    showSearch: true,
    optionFilterProp: 'label',
    placeholder: 'Unassigned',
    options: memberOptions(members),
    optionRender: ({ data }) => <span className="icon-label"><Person person={data.person} />{data.label}</span>,
    labelRender: ({ label, value }) => (
        <span className="icon-label"><Person person={members.find((m) => m._id === value)} />{label}</span>
    ),
});

// The side panel of the task page. Each change is saved right away through onChange(fields).
const TaskProperties = ({ task, statuses, members, onChange }) => (
    <aside className="task-properties-panel" aria-label="Properties">
        <label htmlFor="task-status">Status</label>
        <Select id="task-status" options={statusOptions(statuses)} value={task.status} onChange={(status) => onChange({ status })} />

        <label htmlFor="task-priority">Priority</label>
        <Select id="task-priority" options={priorityOptions} value={task.priority} onChange={(priority) => onChange({ priority })} />

        <label htmlFor="task-assignee">Assignee</label>
        <Select
            id="task-assignee"
            {...assigneeProps(members)}
            value={task.assignee?._id}
            onChange={(id) => onChange({ assignee: id ?? null }, { assignee: members.find((m) => m._id === id) ?? null })}
        />

        <label htmlFor="task-due">Due date</label>
        <DatePicker
            id="task-due"
            format="D MMM YYYY"
            placeholder="No date"
            value={task.dueDate ? dayjs(task.dueDate) : null}
            onChange={(date) => onChange({ dueDate: date ? date.toISOString() : null })}
        />
    </aside>
);

export default TaskProperties;
