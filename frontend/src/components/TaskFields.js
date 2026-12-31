import React from 'react';
import { DatePicker, Form, Input, Select } from 'antd';
import { holdImage } from '../api/discussionAPI';
import LabelSelect from './LabelSelect';
import { RichEditor } from './RichText';
import { FilesField } from './TaskFiles';
import { repeatProps } from './repeat';
import { assigneeProps, priorityOptions, statusOptions } from './TaskProperties';

// Escape inside the editor closes its list of people, so it shouldn't also close the dialog
const DescriptionField = ({ value, onChange, members, onSubmit }) => (
    <div onKeyDown={(e) => e.key === 'Escape' && e.stopPropagation()}>
        <RichEditor
            label="Description"
            placeholder="Paste or drop images here, and type @ to mention someone."
            doc={value}
            members={members}
            addImage={holdImage}
            onChange={onChange}
            onSubmit={onSubmit}
        />
    </div>
);

// In words that go with the due date chosen above it
const RepeatField = (props) => <Select {...repeatProps(Form.useWatch('dueDate'))} {...props} />;

// Form fields of the "Add task" dialog. onSubmit: for Cmd/Ctrl + Enter in the description
const TaskFields = ({ members, team, onSubmit }) => (
    <>
        <Form.Item name="name" label="Name" rules={[{ required: true, whitespace: true, message: 'Give the task a name' }]}>
            <Input />
        </Form.Item>
        <Form.Item name="descriptionDoc" label="Description">
            <DescriptionField members={members} onSubmit={onSubmit} />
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
            <Form.Item name="repeat" label="Repeats">
                <RepeatField />
            </Form.Item>
            <Form.Item name="labels" label="Labels">
                <LabelSelect team={team} />
            </Form.Item>
        </div>
        <Form.Item name="files" label="Files">
            <FilesField />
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
