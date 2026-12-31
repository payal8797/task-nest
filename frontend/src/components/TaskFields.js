import React from 'react';
import { DatePicker, Form, Input, Select } from 'antd';
import LabelSelect from './LabelSelect';
import { assigneeProps, priorityOptions, statusOptions } from './TaskProperties';

// Form fields of the "Add task" dialog
const TaskFields = ({ members, team }) => (
    <>
        <Form.Item name="name" label="Name" rules={[{ required: true, whitespace: true, message: 'Give the task a name' }]}>
            <Input />
        </Form.Item>
        <Form.Item name="description" label="Description" extra="You can add images once the task is created.">
            <Input.TextArea autoSize={{ minRows: 4 }} />
        </Form.Item>
        <div className="task-properties">
            <Form.Item name="status" label="Status">
                <Select options={statusOptions(team.statuses)} />
            </Form.Item>
            <Form.Item name="priority" label="Priority">
                <Select options={priorityOptions} />
            </Form.Item>
            <Form.Item name="assignee" label="Assignee">
                <Select {...assigneeProps(members)} />
            </Form.Item>
            <Form.Item name="dueDate" label="Due date">
                <DatePicker format="D MMM YYYY" placeholder="No date" style={{ width: '100%' }} />
            </Form.Item>
        </div>
        <Form.Item name="labels" label="Labels">
            <LabelSelect team={team} />
        </Form.Item>
    </>
);

// A cleared field is undefined, which JSON drops; null tells the server to clear it
export const toTaskData = (values) => ({
    ...values,
    assignee: values.assignee ?? null,
    dueDate: values.dueDate ?? null,
});

export default TaskFields;
