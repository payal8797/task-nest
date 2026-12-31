import React, { useState } from 'react';
import { Form, Input, Modal, Radio, Switch, message } from 'antd';
import * as Icons from '@ant-design/icons';
import { addProject, updateProject } from '../api/projectAPI';

const ICONS = [
    'FolderOutlined', 'HomeOutlined', 'BookOutlined', 'FlagOutlined', 'CheckCircleOutlined',
    'ClockCircleOutlined', 'FireOutlined', 'ThunderboltOutlined', 'ToolOutlined', 'SettingOutlined',
    'BugOutlined', 'CodeOutlined', 'TrophyOutlined', 'TeamOutlined', 'WalletOutlined',
    'GiftOutlined', 'CameraOutlined', 'StarOutlined', 'HeartOutlined', 'SmileOutlined',
];

// project: the project to edit, or null to add one
const ProjectModal = ({ open, project, teamId, onClose, onSaved }) => {
    const [form] = Form.useForm();
    const [saving, setSaving] = useState(false);

    const handleSubmit = async (values) => {
        setSaving(true);
        try {
            const saved = project
                ? await updateProject(project._id, values)
                : await addProject({ ...values, team: teamId });
            onSaved(saved);
        } catch (error) {
            message.error(error.message);
        } finally {
            setSaving(false);
        }
    };

    return (
        <Modal
            title={project ? 'Edit project' : 'New project'}
            open={open}
            onOk={form.submit}
            onCancel={onClose}
            okText={project ? 'Save changes' : 'Create project'}
            confirmLoading={saving}
            destroyOnClose
        >
            <Form
                form={form}
                name={project ? `project-${project._id}` : 'new-project'} // Prefixes field IDs, which must be unique on the page
                layout="vertical"
                preserve={false}
                requiredMark={false}
                initialValues={project || { icon: ICONS[0], fav: false }}
                onFinish={handleSubmit}
            >
                <Form.Item name="name" label="Name" extra={project && `Task IDs keep the ${project.key} prefix.`} rules={[{ required: true, whitespace: true, message: 'Give the project a name' }]}>
                    <Input />
                </Form.Item>
                <Form.Item name="description" label="Description">
                    <Input.TextArea autoSize={{ minRows: 2 }} />
                </Form.Item>
                <Form.Item name="icon" label="Icon">
                    <Radio.Group className="icon-picker">
                        {ICONS.map((name) => (
                            <Radio.Button key={name} value={name} aria-label={name.replace('Outlined', '')}>
                                {React.createElement(Icons[name])}
                            </Radio.Button>
                        ))}
                    </Radio.Group>
                </Form.Item>
                <Form.Item name="fav" label="Favourite" valuePropName="checked" extra="Favourites are listed first.">
                    <Switch />
                </Form.Item>
            </Form>
        </Modal>
    );
};

export default ProjectModal;
