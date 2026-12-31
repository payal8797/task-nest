import React from 'react';
import { DatePicker, Select } from 'antd';
import dayjs from 'dayjs';
import { Person, Priority, StatusIcon } from './bits';
import LabelSelect from './LabelSelect';
import { repeatProps } from './repeat';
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
// projects: where the task can be moved to
const TaskProperties = ({ task, team, projects, members, onChange }) => (
    <aside className="task-properties-panel" aria-label="Properties">
        <label htmlFor="task-status">Status</label>
        <Select id="task-status" options={statusOptions(team.statuses)} value={task.status} onChange={(status) => onChange({ status })} />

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

        {!task.parent && (
            <>
                <label htmlFor="task-repeat">Repeats</label>
                <Select id="task-repeat" {...repeatProps(task.dueDate)} value={task.repeat ?? undefined} onChange={(repeat) => onChange({ repeat: repeat ?? null })} />
                {task.repeat && <p className="hint">Finishing this task creates the next one.</p>}
            </>
        )}

        <label htmlFor="task-labels">Labels</label>
        <LabelSelect id="task-labels" team={team} value={task.labels} onChange={(labels) => onChange({ labels })} />

        {projects.length > 1 && (
            <>
                <label htmlFor="task-project">Project</label>
                <Select
                    id="task-project"
                    showSearch
                    optionFilterProp="label"
                    options={projects.map((p) => ({ value: p._id, label: p.name }))}
                    value={task.project._id}
                    onChange={(id) => onChange({ project: id }, { project: projects.find((p) => p._id === id) })}
                />
            </>
        )}
    </aside>
);

export default TaskProperties;
