import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button, Card, Form, Modal, Result, Space, Spin, Typography, message } from 'antd';
import { DeleteOutlined, LinkOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { deleteTask, fetchTask, updateTask } from '../api/taskAPI';
import { fetchTeam } from '../api/teamAPI';
import TaskFields, { toFormValues, toTaskData } from '../components/TaskFields';

const TaskDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [task, setTask] = useState(null);
    const [members, setMembers] = useState([]);
    const [error, setError] = useState(null);
    const [dirty, setDirty] = useState(false);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        let current = true;
        setTask(null);
        setError(null);
        setDirty(false);
        (async () => {
            try {
                const details = await fetchTask(id);
                const team = await fetchTeam(details.project.team);
                if (!current) return;
                setMembers(team.members);
                setTask(details);
            } catch (err) {
                if (current) setError(err.message);
            }
        })();
        return () => { current = false; };
    }, [id]);

    const handleSave = async (values) => {
        setSaving(true);
        try {
            setTask(await updateTask(task._id, toTaskData(values)));
            setDirty(false);
            message.success('Task updated successfully!');
        } catch (err) {
            message.error(err.message);
        } finally {
            setSaving(false);
        }
    };

    const copyLink = async () => {
        try {
            await navigator.clipboard.writeText(`${window.location.origin}/task/${task.key}`);
            message.success('Link copied');
        } catch {
            message.error('Could not copy. You can copy the address from your browser instead.');
        }
    };

    const confirmDelete = () =>
        Modal.confirm({
            title: `Delete "${task.name}"?`,
            content: 'This action cannot be undone.',
            okText: 'Delete',
            okButtonProps: { danger: true },
            onOk: async () => {
                try {
                    await deleteTask(task._id);
                    navigate(`/project/${task.project._id}`);
                } catch (err) {
                    message.error(err.message);
                }
            },
        });

    if (error) return <Result status="warning" title={error} />;
    if (!task) return <Spin style={{ display: 'block', marginTop: 48 }} />;

    return (
        <Card style={{ maxWidth: 720 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
                <Typography.Text>
                    <Link to={`/project/${task.project._id}`}>{task.project.name}</Link> / <strong>{task.key}</strong>
                </Typography.Text>
                <Space>
                    <Button icon={<LinkOutlined />} onClick={copyLink}>Copy link</Button>
                    <Button danger icon={<DeleteOutlined />} onClick={confirmDelete}>Delete</Button>
                </Space>
            </div>
            <Form key={task._id} layout="vertical" initialValues={toFormValues(task)} onFinish={handleSave} onValuesChange={() => setDirty(true)}>
                <TaskFields members={members} />
                <Button type="primary" htmlType="submit" disabled={!dirty} loading={saving}>Save changes</Button>
            </Form>
            <Typography.Paragraph type="secondary" style={{ margin: '16px 0 0' }}>
                Created {task.createdBy && `by ${task.createdBy.name} `}on {dayjs(task.createdAt).format('DD-MM-YYYY')}
            </Typography.Paragraph>
        </Card>
    );
};

export default TaskDetails;
