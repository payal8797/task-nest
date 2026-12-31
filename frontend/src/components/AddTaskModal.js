import React, { useState } from 'react';
import { Form, Modal, Select, message } from 'antd';
import { createTask } from '../api/taskAPI';
import { initialStatus } from './taskOptions';
import TaskFields, { toTaskData } from './TaskFields';

// projectId: the project to add to; without it the person picks one from projects
const AddTaskModal = ({ open, projectId, projects, members, team, defaultAssignee, defaultStatus, onClose, onCreated }) => {
    const [form] = Form.useForm();
    const [saving, setSaving] = useState(false);

    const handleSubmit = async (values) => {
        setSaving(true);
        try {
            const task = await createTask({ project: projectId, ...toTaskData(values) });
            message.success(`${task.key} created`);
            onCreated(task);
        } catch (error) {
            message.error(error.message);
        } finally {
            setSaving(false);
        }
    };

    return (
        <Modal
            title="Add task"
            open={open}
            onCancel={onClose}
            okText="Create task"
            onOk={form.submit}
            confirmLoading={saving}
            destroyOnClose
        >
            <Form
                form={form}
                name="new-task"
                layout="vertical"
                requiredMark={false}
                preserve={false}
                initialValues={{
                    status: defaultStatus ?? initialStatus(team.statuses),
                    priority: 'low',
                    assignee: defaultAssignee,
                    ...(!projectId && projects.length === 1 && { project: projects[0]._id }),
                }}
                onFinish={handleSubmit}
            >
                {!projectId && (
                    <Form.Item name="project" label="Project" rules={[{ required: true, message: 'Choose a project' }]}>
                        <Select
                            showSearch
                            optionFilterProp="label"
                            placeholder="Choose a project"
                            options={projects.map((p) => ({ value: p._id, label: p.name }))}
                        />
                    </Form.Item>
                )}
                <TaskFields members={members} team={team} />
            </Form>
        </Modal>
    );
};

export default AddTaskModal;
