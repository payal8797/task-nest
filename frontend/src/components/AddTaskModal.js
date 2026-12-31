import React, { useState } from 'react';
import { Form, Modal, Select, message } from 'antd';
import { createTaskWithImages } from '../api/createTaskWithImages';
import { announceNext } from './repeat';
import { initialStatus } from './taskOptions';
import TaskFields, { toTaskData } from './TaskFields';

// projectId: the project to add to; without it the person picks one from projects
const AddTaskModal = ({ open, projectId, projects, members, team, defaultAssignee, defaultStatus, onClose, onCreated }) => {
    const [form] = Form.useForm();
    const [saving, setSaving] = useState(false);

    const handleSubmit = async (values) => {
        setSaving(true);
        try {
            const { task, failed, failedFiles } = await createTaskWithImages({ project: projectId, ...toTaskData(values) });
            const missing = [...(failed ? [failed === 1 ? 'an image' : `${failed} images`] : []), ...failedFiles];
            if (missing.length) {
                message.warning(`${task.key} created, but ${missing.join(', ')} could not be added. Open the task to try again.`, 8);
            } else {
                message.success(`${task.key} created`);
            }
            announceNext(task.next);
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
            onCancel={() => !saving && onClose()}
            maskClosable={false} // A stray click shouldn't throw away what was written
            width={600}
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
                <TaskFields members={members} team={team} onSubmit={() => !saving && form.submit()} />
            </Form>
        </Modal>
    );
};

export default AddTaskModal;
