import React, { useCallback, useEffect, useState } from 'react';
import { Layout, Menu, Button, Modal, Input, Select, Switch, List, Typography, message, Dropdown, Form, Divider } from 'antd';
import { PlusOutlined, StarFilled, ExclamationCircleOutlined, MoreOutlined } from '@ant-design/icons';
import * as Icons from '@ant-design/icons';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { fetchProjects as fetchTeamProjects, addProject, updateProject, deleteProject } from '../api/projectAPI';
import { createTeam } from '../api/teamAPI';
import { useApp } from '../context/AppContext';


const { Sider } = Layout;
const { Option } = Select;
const { Text } = Typography;
const { confirm } = Modal;

const Sidebar = () => {
    const [isModalVisible, setIsModalVisible] = useState(false);
    const [isEditingProject, setIsEditingProject] = useState(false);
    const [projects, setProjects] = useState([]);
    const [loading, setLoading] = useState(false);  
    const [currentProject, setCurrentProject] = useState(null);
    const [newTeamName, setNewTeamName] = useState(null); // null: dialog closed

    const { teams, team, selectTeam, refresh } = useApp();
    const teamId = team?._id;
    const navigate = useNavigate();
    // "/project/<id>" -> the ID, "/upcoming" -> "upcoming"
    const [page, pageId] = useLocation().pathname.split('/').filter(Boolean);
    const selectedKey = page === 'project' ? pageId : page || 'today';
    const [form] = Form.useForm();

    const iconOptions = [
        'SmileOutlined',
        'HeartOutlined',
        'HomeOutlined',
        'SettingOutlined',
        'BookOutlined',
        'ClockCircleOutlined',
        'FlagOutlined',
        'CheckCircleOutlined',
        'FolderOutlined',
        'FireOutlined',
        'ThunderboltOutlined',
        'ToolOutlined',
        'TrophyOutlined',
        'TeamOutlined',
        'WalletOutlined',
        'StarOutlined',
        'BugOutlined',
        'CodeOutlined',
        'GiftOutlined',
        'CameraOutlined',
    ];

    const handleEdit = (project) => {
        setCurrentProject(project);
        setIsModalVisible(true);
        setIsEditingProject(true);

        form.setFieldsValue({
            name: project.name,
            description: project.description,
            icon: project.icon,
            fav: project.fav,
        });
    };

    const handleDelete = (projectId) => {
        confirm({
            title: 'Are you sure you want to delete this project?',
            icon: <ExclamationCircleOutlined />,
            content: 'All of its tasks will be deleted too. This action cannot be undone.',
            onOk: async () => {
                try {
                    await deleteProject(projectId);
                    message.success('Project deleted successfully');
                    fetchProjects();
                    // Whatever is open may be showing tasks that no longer exist
                    navigate(selectedKey === 'today' ? '/all-tasks' : '/today');
                } catch (error) {
                    message.error(error.message);
                }
            },
        });
    };

    const handleEditSubmit = async () => {
        try {
            const values = await form.validateFields();

            await updateProject(currentProject._id, values);
            message.success('Project updated successfully');
            setIsModalVisible(false);
            fetchProjects();
            resetForm();
        } catch (error) {
            console.error("Edit error:", error);
            message.error('Failed to update project');
        }
    };

    const getActionMenu = (project) => (
        <Menu>
            <Menu.Item key="edit" onClick={() => handleEdit(project)}>
                Edit
            </Menu.Item>
            {team.role === 'admin' && (
                <Menu.Item key="delete" onClick={() => handleDelete(project._id)}>
                    Delete
                </Menu.Item>
            )}
        </Menu>
    );
    const handleProjectClick = (item) => {
        navigate(`/project/${item._id}`);
    };
    // Fetch the current team's projects
    const fetchProjects = useCallback(async () => {
        if (!teamId) return setProjects([]);
        try {
            setProjects(await fetchTeamProjects(teamId));
        } catch (error) {
            message.error(error.message);
        }
    }, [teamId]);

    useEffect(() => {
        fetchProjects();
    }, [fetchProjects]);

    const handleTeamChange = (id) => {
        selectTeam(id);
        // The open project or task belongs to the previous team
        if (page === 'project' || page === 'task') navigate('/today');
    };

    const handleCreateTeam = async () => {
        try {
            const created = await createTeam(newTeamName);
            await refresh();
            selectTeam(created._id);
            setNewTeamName(null);
            navigate('/team');
        } catch (error) {
            message.error(error.message);
        }
    };

    // Show modal
    const showModal = () => {
        setIsEditingProject(false);
        setIsModalVisible(true);
    };
    // Hide modal
    const handleCancel = () => {
        setIsModalVisible(false);
        setIsEditingProject(false);
        resetForm();
    };

    // Reset form
    const resetForm = () => {
        form.resetFields();
    };

    // Submit project
    const handleSubmit = async () => {
        try {
            const values = await form.validateFields();

            setLoading(true);
            const response = await addProject({ ...values, team: teamId });
            setProjects([...projects, response]);
            message.success('Project added successfully!');
            setIsModalVisible(false);
            resetForm();
        } catch (error) {
            console.error(error);
            message.error('Failed to add project.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Sider width={300} style={{ background: '#fff', padding: '10px' }}>
            <Select
                aria-label="Team"
                placeholder="No team"
                value={teamId}
                onChange={handleTeamChange}
                options={teams.map((t) => ({ value: t._id, label: t.name }))}
                dropdownRender={(menu) => (
                    <>
                        {menu}
                        <Divider style={{ margin: '4px 0' }} />
                        <Button type="text" block icon={<PlusOutlined />} onClick={() => setNewTeamName('')}>New team</Button>
                    </>
                )}
                style={{ width: '100%', marginBottom: '10px' }}
            />
            <Menu mode="inline" selectedKeys={[selectedKey]} style={{ borderRight: 0 }}>
                <Menu.Item key="today" icon={<Icons.ScheduleOutlined />}>
                    <Link to="/today">Today</Link>
                </Menu.Item>
                <Menu.Item key="upcoming" icon={<Icons.ClockCircleOutlined />}>
                    <Link to="/upcoming">Upcoming</Link>
                </Menu.Item>
                <Menu.Item key="backlog" icon={<Icons.FileTextOutlined />}>
                    <Link to="/backlog">Backlog</Link>
                </Menu.Item>
                <Menu.Item key="my-tasks" icon={<Icons.UserOutlined />}>
                    <Link to="/my-tasks">My Tasks</Link>
                </Menu.Item>
                <Menu.Item key="all-tasks" icon={<Icons.SearchOutlined />}>
                    <Link to="/all-tasks">All Tasks</Link>
                </Menu.Item>
                <Menu.Item key="team" icon={<Icons.TeamOutlined />}>
                    <Link to="/team">Team</Link>
                </Menu.Item>
            </Menu>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <Text strong style={{ fontSize: '16px' }}>Projects</Text>
                <Button type="primary" shape="circle" icon={<PlusOutlined />} onClick={showModal} disabled={!team} aria-label="Add project" />
            </div>

            {/* Project List */}
            {projects && (
                <List
                    itemLayout="horizontal"
                    dataSource={projects}
                    renderItem={(item) => {
                        const IconComponent = Icons[item.icon];
                        return (
                            <List.Item
                                style={{
                                    cursor: 'pointer',
                                    background: selectedKey === item._id ? '#e6f7ff' : 'transparent',
                                    borderRadius: '4px',
                                    padding: '8px',
                                }}
                                onClick={() => handleProjectClick(item)}
                                actions={[
                                    // Keep menu clicks from also opening the project
                                    <span key="menu" onClick={(e) => e.stopPropagation()}>
                                        <Dropdown overlay={getActionMenu(item)} trigger={['hover']}>
                                            <MoreOutlined style={{ fontSize: '18px', cursor: 'pointer' }} />
                                        </Dropdown>
                                    </span>,
                                ]}
                            >
                                <List.Item.Meta
                                    avatar={
                                        IconComponent ? (
                                            <IconComponent style={{ fontSize: '20px', color: '#1890ff' }} />
                                        ) : null
                                    }
                                    title={
                                        <Text>
                                            {item.name}
                                            {item.fav ? (
                                                <StarFilled style={{ color: '#fadb14', marginLeft: '8px' }} />
                                            ) : null}
                                        </Text>
                                    }
                                />
                            </List.Item>
                        );
                    }}
                />
            )}


            <Modal
                title="New team"
                open={newTeamName !== null}
                onOk={handleCreateTeam}
                okText="Create"
                okButtonProps={{ disabled: !newTeamName?.trim() }}
                onCancel={() => setNewTeamName(null)}
            >
                <Input placeholder="Team name" value={newTeamName ?? ''} onChange={(e) => setNewTeamName(e.target.value)} />
            </Modal>

            {/* Add/Edit Project Modal */}
            <Modal
                title={isEditingProject ? "Edit Project" : "Add New Project"}
                open={isModalVisible}
                onOk={isEditingProject ? handleEditSubmit : handleSubmit}
                onCancel={handleCancel}
                okText={isEditingProject ? "Save" : "Add"}
                confirmLoading={loading}
            >
                <Form form={form} layout="horizontal">
                    <Form.Item
                        name="name"
                        rules={[{ required: true, message: 'Please enter the project name' }]}
                    >
                        <Input placeholder="Project Name" disabled={isEditingProject}/>
                    </Form.Item>
                    <Form.Item
                        name="description"
                    >
                        <Input.TextArea placeholder="Project Description" />
                    </Form.Item>
                    <Form.Item
                        name="icon"
                        rules={[{ required: true, message: 'Please select an icon' }]}
                    >
                        <Select placeholder="Select an Icon">
                            {iconOptions.map((icon) => (
                                <Option key={icon} value={icon}>
                                    {React.createElement(Icons[icon])} {icon}
                                </Option>
                            ))}
                        </Select>
                    </Form.Item>
                    <Form.Item name="fav" label="Favorite" valuePropName="checked">
                        <Switch />
                    </Form.Item>
                </Form>
            </Modal>
        </Sider>
    );
};

export default Sidebar;
