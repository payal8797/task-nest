import React from 'react';
import { DatePicker, Form, Input, Select } from 'antd';
import dayjs from 'dayjs';
import { Person, Priority, StatusIcon } from './bits';
import { PRIORITIES, memberOptions } from './taskOptions';

const priorityOptions = PRIORITIES.map(({ value }) => ({ value, label: <Priority value={value} showLabel /> }));

// Form fields shared by the "Add task" dialog and the task page
const TaskFields = ({ members, statuses }) => (
    <div className="task-fields">
        <div>
            <Form.Item name="name" label="Name" className="task-name" rules={[{ required: true, whitespace: true, message: 'Give the task a name' }]}>
                {/* A text area so long names wrap, but a name is still one line of text */}
                <Input.TextArea autoSize onPressEnter={(e) => { e.preventDefault(); e.target.form?.requestSubmit(); }} />
            </Form.Item>
            <Form.Item name="description" label="Description">
                <Input.TextArea autoSize={{ minRows: 4 }} />
            </Form.Item>
        </div>
        <div className="task-properties">
            <Form.Item name="status" label="Status">
                <Select
                    options={statuses.map((status) => ({
                        value: status.key,
                        label: <span className="icon-label"><StatusIcon status={status} statuses={statuses} />{status.name}</span>,
                    }))}
                />
            </Form.Item>
            <Form.Item name="priority" label="Priority">
                <Select options={priorityOptions} />
            </Form.Item>
            <Form.Item name="assignee" label="Assignee">
                <Select
                    allowClear
                    showSearch
                    optionFilterProp="label"
                    placeholder="Unassigned"
                    options={memberOptions(members)}
                    optionRender={({ data }) => <span className="icon-label"><Person person={data.person} />{data.label}</span>}
                />
            </Form.Item>
            <Form.Item name="dueDate" label="Due date">
                <DatePicker format="D MMM YYYY" placeholder="No date" style={{ width: '100%' }} />
            </Form.Item>
        </div>
    </div>
);

export const toFormValues = (task) => ({
    name: task.name,
    description: task.description,
    status: task.status,
    priority: task.priority,
    assignee: task.assignee?._id,
    dueDate: task.dueDate ? dayjs(task.dueDate) : null,
});

// A cleared field is undefined, which JSON drops; null tells the server to clear it
export const toTaskData = (values) => ({
    ...values,
    assignee: values.assignee ?? null,
    dueDate: values.dueDate ?? null,
});

export default TaskFields;
