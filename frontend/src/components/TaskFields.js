import React from 'react';
import { DatePicker, Form, Input, Select } from 'antd';
import dayjs from 'dayjs';
import { PRIORITIES, STATUSES, memberOptions } from './taskOptions';

// Form fields shared by the "Add Task" dialog and the task page
const TaskFields = ({ members }) => (
    <>
        <Form.Item name="name" label="Name" rules={[{ required: true, whitespace: true, message: 'Please enter task name' }]}>
            <Input />
        </Form.Item>
        <Form.Item name="description" label="Description">
            <Input.TextArea autoSize={{ minRows: 3 }} />
        </Form.Item>
        <Form.Item name="status" label="Status">
            <Select options={STATUSES} />
        </Form.Item>
        <Form.Item name="priority" label="Priority">
            <Select options={PRIORITIES} />
        </Form.Item>
        <Form.Item name="assignee" label="Assignee">
            <Select allowClear showSearch optionFilterProp="label" placeholder="Unassigned" options={memberOptions(members)} />
        </Form.Item>
        <Form.Item name="dueDate" label="Due date">
            <DatePicker format="DD-MM-YYYY" style={{ width: '100%' }} />
        </Form.Item>
    </>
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
