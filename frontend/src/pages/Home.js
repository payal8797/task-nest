import React, { useEffect, useState } from 'react';
import { Button, Spin, message } from 'antd';
import * as Icons from '@ant-design/icons';
import { Link, useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import { fetchTaskView } from '../api/taskAPI';
import { NestPicture } from '../components/Brand';
import ProjectModal from '../components/ProjectModal';
import { Priority, StatusIcon } from '../components/bits';
import { groupForHome, isOverdue, matches } from '../components/boardLogic';
import { describeDue, withStatus } from '../components/taskOptions';
import { useApp } from '../context/AppContext';
import { useTeamData } from '../context/TeamData';

const SHOWN = 5; // Per group; the rest are on the board it links to

const greeting = () => {
    const hour = dayjs().hour();
    if (hour < 12) return 'Good morning';
    return hour < 18 ? 'Good afternoon' : 'Good evening';
};

const count = (number, one, many) => `${number} ${number === 1 ? one : many}`;

// The day in a sentence or two. tasks: the person's own
const summarize = (tasks) => {
    const late = tasks.filter(isOverdue).length;
    const today = tasks.filter((t) => !t.done && matches(t, { due: 'today' })).length;
    const finished = tasks.filter((t) => t.done && dayjs(t.statusChangedAt).isAfter(dayjs().subtract(7, 'day'))).length;
    const parts = [
        ...(late ? [count(late, 'task is late', 'tasks are late')] : []),
        ...(today ? [late ? `${today} due today` : count(today, 'task is due today', 'tasks are due today')] : []),
    ];
    return `${parts.join(' and ') || 'Nothing is due today'}.${finished ? ` You finished ${count(finished, 'task', 'tasks')} in the last 7 days.` : ''}`;
};

// A project's icon in a ring that fills up as its tasks get done. done: 0 to 1
const ProgressRing = ({ done, children }) => {
    const length = 2 * Math.PI * 19;
    return (
        <span className="home-ring" aria-hidden="true">
            <svg width="44" height="44" viewBox="0 0 44 44">
                <circle cx="22" cy="22" r="19" className="ring-track" />
                {done > 0 && <circle cx="22" cy="22" r="19" className="ring-done" strokeDasharray={`${done * length} ${length}`} transform="rotate(-90 22 22)" />}
            </svg>
            {children}
        </span>
    );
};

const TaskRow = ({ task, statuses }) => {
    const due = task.dueDate && describeDue(task);
    const status = statuses.find((s) => s.key === task.status);
    return (
        <li>
            <Link to={`/task/${task.key}`}>
                <span title={status.name}><StatusIcon status={status} statuses={statuses} /><span className="sr-only">{status.name}</span></span>
                <span className="home-task">
                    <strong>{task.name}</strong>
                    <small>{task.key} in {task.project.name}</small>
                </span>
                {task.blocked && <span className="blocked">Blocked</span>}
                {task.priority === 'high' && <Priority value="high" showLabel={false} />}
                {due && <time className={`due due-${due.tone}`} dateTime={task.dueDate}>{due.text}</time>}
            </Link>
        </li>
    );
};

const ProjectRow = ({ project, tasks }) => {
    const done = tasks.filter((t) => t.done).length;
    const late = tasks.filter(isOverdue).length;
    return (
        <li>
            <Link to={`/project/${project._id}`}>
                <ProgressRing done={tasks.length ? done / tasks.length : 0}>{React.createElement(Icons[project.icon] || Icons.FolderOutlined)}</ProgressRing>
                <span className="home-task">
                    <strong>{project.name}</strong>
                    <small>
                        {tasks.length ? `${done} of ${tasks.length} done` : 'No tasks yet'}
                        {late > 0 && <span className="due-late"> · {late} late</span>}
                    </small>
                </span>
            </Link>
        </li>
    );
};

// Where you start: what needs you now, and how the team's projects are going
const Home = () => {
    const { user, team } = useApp();
    const { projects, refreshProjects } = useTeamData();
    const navigate = useNavigate();
    const teamId = team._id;
    const [loaded, setLoaded] = useState({ teamId: null, tasks: [] }); // Kept with its team, as in TeamData
    const [creating, setCreating] = useState(false);

    // projects: loads again after one is deleted
    useEffect(() => {
        let current = true;
        const load = () => fetchTaskView('all-tasks', teamId)
            .then((tasks) => current && setLoaded({ teamId, tasks }))
            .catch((error) => {
                if (!current) return;
                message.error(error.message);
                setLoaded((prev) => (prev.teamId === teamId ? prev : { teamId, tasks: [] }));
            });
        load();
        window.addEventListener('focus', load);
        return () => {
            current = false;
            window.removeEventListener('focus', load);
        };
    }, [teamId, projects]);

    const tasks = loaded.tasks.map((t) => withStatus(t, team.statuses));
    const isActive = (task) => team.statuses.find((s) => s.key === task.status).category === 'active';
    const mine = tasks.filter((t) => t.assignee?._id === user._id);
    const groups = groupForHome(mine, isActive);
    const isLoaded = loaded.teamId === teamId;

    let content;
    if (!isLoaded) {
        content = <Spin style={{ display: 'block', marginTop: 48 }} />;
    } else if (!projects.length) {
        content = (
            <div className="home-empty">
                <h2>Start with a project</h2>
                <p>Projects hold your team's tasks. You can invite people once it's set up.</p>
                <Button type="primary" onClick={() => setCreating(true)}>Create a project</Button>
            </div>
        );
    } else {
        content = (
            <div className="home-body">
                <div>
                    {groups.map(({ title, link, tasks: list, tone, icon }) => (
                        <section key={title} aria-label={title} className={`home-card home-${tone}`}>
                            <h2>{React.createElement(Icons[icon], { 'aria-hidden': true })} {title} <span>{list.length}</span></h2>
                            <ul>{list.slice(0, SHOWN).map((t) => <TaskRow key={t._id} task={t} statuses={team.statuses} />)}</ul>
                            {list.length > SHOWN && <Link className="home-more" to={link}>Show all {list.length}</Link>}
                        </section>
                    ))}
                    {!groups.length && (
                        <div className="home-empty">
                            <h2>Nothing needs you right now</h2>
                            <p>Tasks assigned to you show up here when you start them or they're due within a week.</p>
                            <Link to="/my-tasks">See all your tasks</Link>
                        </div>
                    )}
                </div>
                <section aria-label="Projects" className="home-card">
                    <h2>Projects</h2>
                    <ul>{projects.map((p) => <ProjectRow key={p._id} project={p} tasks={tasks.filter((t) => t.project._id === p._id)} />)}</ul>
                </section>
            </div>
        );
    }

    return (
        <div className="home">
            <header className="home-banner">
                <div>
                    <p>{dayjs().format('dddd, D MMMM')}</p>
                    <h1>{greeting()}, {user.name.split(' ')[0]}</h1>
                    {isLoaded && projects.length > 0 && <p>{summarize(mine)}</p>}
                </div>
                <NestPicture />
            </header>
            {content}
            <ProjectModal open={creating} project={null} teamId={teamId} onClose={() => setCreating(false)}
                onSaved={(saved) => {
                    setCreating(false);
                    refreshProjects();
                    navigate(`/project/${saved._id}`);
                }} />
        </div>
    );
};

export default Home;
