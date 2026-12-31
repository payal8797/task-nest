import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button, Form, Modal, Result, Space, Spin, message } from 'antd';
import { DeleteOutlined, LinkOutlined } from '@ant-design/icons';
import { deleteTask, fetchTask, updateTask } from '../api/taskAPI';
import { fetchTeam } from '../api/teamAPI';
import { useApp } from '../context/AppContext';
import { useTeamData } from '../context/TeamData';
import TaskFields, { toFormValues, toTaskData } from '../components/TaskFields';
import { formatDate, withStatus } from '../components/taskOptions';

const TaskDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { teams } = useApp();
    const { refreshOverdue } = useTeamData();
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
            refreshOverdue();
            message.success('Changes saved');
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
            content: 'This cannot be undone.',
            okText: 'Delete task',
            okButtonProps: { danger: true },
            onOk: async () => {
                try {
                    await deleteTask(task._id);
                    refreshOverdue();
                    navigate(`/project/${task.project._id}`);
                } catch (err) {
                    message.error(err.message);
                }
            },
        });

    if (error) return <Result status="warning" title={error} />;
    if (!task) return <Spin style={{ display: 'block', marginTop: 48 }} />;

    const { statuses } = teams.find((t) => t._id === task.project.team);
    return (
        <div className="task-page">
            <div className="task-page-bar">
                <span className="where">
                    {task.key} in <Link to={`/project/${task.project._id}`}>{task.project.name}</Link>
                </span>
                <Space>
                    <Button icon={<LinkOutlined />} onClick={copyLink}>Copy link</Button>
                    <Button type="text" danger icon={<DeleteOutlined />} onClick={confirmDelete}>Delete</Button>
                </Space>
            </div>
            <Form
                key={task._id}
                layout="vertical"
                requiredMark={false}
                initialValues={toFormValues(withStatus(task, statuses))}
                onFinish={handleSave}
                onValuesChange={() => setDirty(true)}
            >
                <TaskFields members={members} statuses={statuses} />
                <div className="task-page-footer">
                    <Button type="primary" htmlType="submit" disabled={!dirty} loading={saving}>Save changes</Button>
                    <span>Created {task.createdBy && `by ${task.createdBy.name} `}on {formatDate(task.createdAt)}</span>
                </div>
            </Form>
        </div>
    );
};

export default TaskDetails;
