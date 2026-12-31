import React, { useState } from 'react';
import { Button, Divider, Dropdown, Input, Modal, Select, message } from 'antd';
import * as Icons from '@ant-design/icons';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { deleteProject } from '../api/projectAPI';
import { createTeam, updateMe } from '../api/teamAPI';
import { useApp } from '../context/AppContext';
import { useTeamData } from '../context/TeamData';
import { Logo } from './Brand';
import NotificationBell from './NotificationBell';
import { Person } from './bits';
import { isMac } from './taskOptions';
import useIsDesktop from './useIsDesktop';
import ProjectModal from './ProjectModal';

const PAGES = [
    { to: '/my-tasks', label: 'My tasks', icon: <Icons.UserOutlined /> },
    { to: '/all-tasks', label: 'All tasks', icon: <Icons.UnorderedListOutlined /> },
];

// onSearch: opens the search; left out where there is another button for it
const Sidebar = ({ onSearch }) => {
    const { user, teams, team, selectTeam, refresh, logout } = useApp();
    const { projects, refreshProjects, overdueCount, refreshOverdue } = useTeamData();
    const teamId = team?._id;
    const isDesktop = useIsDesktop();
    const [teamMenuOpen, setTeamMenuOpen] = useState(false);
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const [projectModal, setProjectModal] = useState({ open: false, project: null });
    const [newTeamName, setNewTeamName] = useState(null); // null: dialog closed

    const [myName, setMyName] = useState(null); // null: dialog closed

    const closeProjectModal = () => setProjectModal((prev) => ({ ...prev, open: false }));

    const handleProjectSaved = (saved) => {
        const isNew = !projectModal.project;
        closeProjectModal();
        refreshProjects();
        if (isNew) navigate(`/project/${saved._id}`);
    };

    const handleDelete = (project) =>
        Modal.confirm({
            title: `Delete ${project.name}?`,
            content: 'All of its tasks will be deleted too. This cannot be undone.',
            okText: 'Delete project',
            okButtonProps: { danger: true },
            onOk: async () => {
                try {
                    await deleteProject(project._id);
                    message.success('Project deleted');
                    refreshProjects();
                    refreshOverdue();
                    // Whatever is open may be showing tasks that no longer exist
                    navigate(pathname === '/my-tasks' ? '/all-tasks' : '/my-tasks');
                } catch (error) {
                    message.error(error.message);
                }
            },
        });

    const projectMenu = (project) => ({
        items: [
            { key: 'edit', label: 'Edit', onClick: () => setProjectModal({ open: true, project }) },
            ...(team.role === 'admin'
                ? [{ key: 'delete', label: 'Delete', danger: true, onClick: () => handleDelete(project) }]
                : []),
        ],
    });

    const handleTeamChange = (id) => {
        selectTeam(id);
        // The open project or task belongs to the previous team
        if (/^\/(project|task)\//.test(pathname)) navigate('/my-tasks');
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

    const handleRename = async () => {
        if (!myName.trim()) return;
        try {
            await updateMe({ name: myName });
            await refresh();
            setMyName(null);
            message.success('Name changed');
        } catch (error) {
            message.error(error.message);
        }
    };

    return (
        <div className="sidebar">
            <div className="sidebar-top">
                <div className="sidebar-brand">
                    <Link to="/my-tasks" className="brand"><Logo />TaskNest</Link>
                    {/* On small screens the bell is in the top bar, always in view */}
                    {isDesktop && <NotificationBell placement="bottomLeft" />}
                </div>
                <Select
                    aria-label="Team"
                    placeholder="No team"
                    value={teamId}
                    onChange={handleTeamChange}
                    open={teamMenuOpen}
                    onDropdownVisibleChange={setTeamMenuOpen}
                    options={teams.map((t) => ({ value: t._id, label: t.name }))}
                    dropdownRender={(menu) => (
                        <>
                            {menu}
                            <Divider style={{ margin: '4px 0' }} />
                            {team && (
                                <Button className="team-menu-item" type="text" block icon={<Icons.SettingOutlined />}
                                    onClick={() => { setTeamMenuOpen(false); navigate('/team'); }}>
                                    Team settings
                                </Button>
                            )}
                            <Button className="team-menu-item" type="text" block icon={<Icons.PlusOutlined />}
                                onClick={() => { setTeamMenuOpen(false); setNewTeamName(''); }}>
                                New team
                            </Button>
                        </>
                    )}
                />
                {onSearch && (
                    <button type="button" className="search-button" aria-label="Search" onClick={onSearch}>
                        <Icons.SearchOutlined aria-hidden="true" /> Search <kbd aria-hidden="true">{isMac ? '⌘K' : 'Ctrl K'}</kbd>
                    </button>
                )}
            </div>

            <nav className="sidebar-scroll" aria-label="Main">
                {PAGES.map(({ to, label, icon }) => (
                    <div className="nav-row" key={to}>
                        <NavLink to={to} className="nav-link">
                            <span className="nav-icon" aria-hidden="true">{icon}</span><span className="nav-name">{label}</span>
                            {to === '/my-tasks' && overdueCount > 0 && (
                                <span className="nav-count" title={`${overdueCount} overdue`}>
                                    {overdueCount}<span className="sr-only"> overdue</span>
                                </span>
                            )}
                        </NavLink>
                    </div>
                ))}

                <div className="sidebar-heading">
                    Projects
                    <Button type="text" size="small" icon={<Icons.PlusOutlined />} aria-label="New project" title="New project"
                        disabled={!team} onClick={() => setProjectModal({ open: true, project: null })} />
                </div>
                {projects.map((project) => (
                    <div className="nav-row" key={project._id}>
                        <NavLink to={`/project/${project._id}`} className="nav-link">
                            <span className="nav-icon" aria-hidden="true">{React.createElement(Icons[project.icon] || Icons.FolderOutlined)}</span>
                            <span className="nav-name">{project.name}</span>
                            {project.fav && <Icons.StarFilled className="nav-fav" aria-label="Favourite" />}
                        </NavLink>
                        <Dropdown menu={projectMenu(project)} trigger={['click']} placement="bottomRight">
                            <Button className="nav-menu" type="text" size="small" icon={<Icons.MoreOutlined />} aria-label={`Actions for ${project.name}`} />
                        </Dropdown>
                    </div>
                ))}
            </nav>

            <div className="sidebar-user">
                <button type="button" className="account" title="Change your name" onClick={() => setMyName(user.name)}>
                    <Person person={user} />
                    <span>{user.name}</span>
                </button>
                <Button size="small" type="text" onClick={logout}>Log out</Button>
            </div>

            <Modal
                title="New team"
                open={newTeamName !== null}
                onOk={handleCreateTeam}
                okText="Create team"
                okButtonProps={{ disabled: !newTeamName?.trim() }}
                onCancel={() => setNewTeamName(null)}
            >
                <Input placeholder="Team name" aria-label="Team name" value={newTeamName ?? ''} onChange={(e) => setNewTeamName(e.target.value)} />
            </Modal>
            <Modal
                title="Your name"
                open={myName !== null}
                onOk={handleRename}
                okText="Save name"
                okButtonProps={{ disabled: !myName?.trim() }}
                onCancel={() => setMyName(null)}
            >
                <Input aria-label="Your name" maxLength={60} value={myName ?? ''} onChange={(e) => setMyName(e.target.value)} onPressEnter={handleRename} />
                <p className="hint">This is how your teams see you. You log in with {user.email}.</p>
            </Modal>
            <ProjectModal {...projectModal} teamId={teamId} onClose={closeProjectModal} onSaved={handleProjectSaved} />
        </div>
    );
};

export default Sidebar;
