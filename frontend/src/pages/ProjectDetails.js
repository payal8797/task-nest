import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Button, Form, Modal, Result, Spin, message } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { fetchProjectDetails } from '../api/projectAPI';
import { createTask, fetchTasksByProject } from '../api/taskAPI';
import { fetchTeam } from '../api/teamAPI';
import TaskFields, { toTaskData } from '../components/TaskFields';
import ViewTasks from '../components/ViewTasks';

const ProjectDetails = () => {
    const { id } = useParams();
    const [project, setProject] = useState(null);
    const [members, setMembers] = useState([]);
    const [error, setError] = useState(null);
    const [version, setVersion] = useState(0); // Bumped to reload the board
    const [isModalVisible, setIsModalVisible] = useState(false);
    const [saving, setSaving] = useState(false);
    const [form] = Form.useForm();

    useEffect(() => {
        let current = true;
        setProject(null);
        setError(null);
        (async () => {
            try {
                const details = await fetchProjectDetails(id);
                const team = await fetchTeam(details.team);
                if (!current) return;
                setProject(details);
                setMembers(team.members);
            } catch (err) {
                if (current) setError(err.message);
            }
        })();
        return () => { current = false; };
    }, [id]);

    // eslint-disable-next-line react-hooks/exhaustive-deps -- version is only there to trigger a reload
    const load = useCallback(() => fetchTasksByProject(id), [id, version]);

    const handleSubmit = async (values) => {
        setSaving(true);
        try {
            await createTask({ ...toTaskData(values), project: id });
            message.success('Task created');
            setIsModalVisible(false);
            setVersion((v) => v + 1);
        } catch (err) {
            message.error(err.message);
        } finally {
            setSaving(false);
        }
    };

    if (error) return <Result status="warning" title={error} />;
    if (!project) return <Spin style={{ display: 'block', marginTop: 48 }} />;

    return (
        <>
            <ViewTasks
                heading={project.name}
                description={project.description}
                load={load}
                teamId={project.team}
                showProject={false}
                extra={
                    <Button type="primary" icon={<PlusOutlined />} onClick={() => setIsModalVisible(true)}>
                        Add task
                    </Button>
                }
            />
            <Modal
                title="Add task"
                open={isModalVisible}
                onCancel={() => setIsModalVisible(false)}
                okText="Create task"
                onOk={form.submit}
                confirmLoading={saving}
                afterClose={() => form.resetFields()}
            >
                <Form form={form} name="new-task" layout="vertical" requiredMark={false} onFinish={handleSubmit} initialValues={{ status: 'todo', priority: 'low' }}>
                    <TaskFields members={members} />
                </Form>
            </Modal>
        </>
    );
};

export default ProjectDetails;
