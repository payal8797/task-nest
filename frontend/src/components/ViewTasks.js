import React, { useCallback, useEffect, useState } from 'react';
import { Button, Dropdown, Input, Modal, Select, Spin, message } from 'antd';
import { MoreOutlined, SearchOutlined } from '@ant-design/icons';
import { Link, useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import { deleteTask, updateTask } from '../api/taskAPI';
import { fetchTeam } from '../api/teamAPI';
import { Person, Priority, StatusIcon } from './bits';
import { PRIORITIES, STATUSES, describeDue, memberOptions } from './taskOptions';

const UNASSIGNED = 'unassigned';
const NO_FILTERS = { text: '', status: undefined, priority: undefined, assignee: undefined };

const EMPTY_TEXT = {
    todo: 'Nothing waiting to start',
    inprogress: 'Drag a task here when you start it',
    done: 'Finished tasks go here',
};

const time = (date, fallback) => (date ? new Date(date).getTime() : fallback);
const priorityRank = (task) => PRIORITIES.findIndex((p) => p.value === task.priority);

const SORTS = {
    due: { label: 'Due date', compare: (a, b) => time(a.dueDate, Number.MAX_VALUE) - time(b.dueDate, Number.MAX_VALUE) },
    priority: { label: 'Priority', compare: (a, b) => priorityRank(b) - priorityRank(a) },
    newest: { label: 'Newest', compare: (a, b) => time(b.createdAt, 0) - time(a.createdAt, 0) },
    name: { label: 'Name', compare: (a, b) => a.name.localeCompare(b.name) },
};

const matches = (task, { text, status, priority, assignee }) => {
    const query = text.trim().toLowerCase();
    return (
        (!query || [task.key, task.name, task.description].some((v) => v?.toLowerCase().includes(query))) &&
        (!status || task.status === status) &&
        (!priority || task.priority === priority) &&
        (!assignee || (task.assignee?._id ?? UNASSIGNED) === assignee)
    );
};

const TaskCard = ({ task, showProject, dragging, onMove, onDelete, onDragStart, onDragEnd }) => {
    const navigate = useNavigate();
    const due = task.dueDate && describeDue(task);
    const url = `/task/${task.key || task._id}`;

    const menu = {
        items: [
            { key: 'open', label: 'Open', onClick: () => navigate(url) },
            ...STATUSES.filter((s) => s.value !== task.status).map((s) => ({
                key: s.value,
                label: `Move to ${s.label}`,
                onClick: () => onMove(task, s.value),
            })),
            { key: 'delete', label: 'Delete', danger: true, onClick: () => onDelete(task) },
        ],
    };

    return (
        <article
            className={`task-card task-${task.status}${dragging ? ' dragging' : ''}`}
            draggable
            onDragStart={(e) => {
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', task._id);
                onDragStart(task);
            }}
            onDragEnd={onDragEnd}
        >
            <div className="task-card-top">
                <span className="where">
                    {task.key}{showProject && task.project && ` in ${task.project.name}`}
                </span>
                <Dropdown menu={menu} trigger={['click']} placement="bottomRight">
                    <Button type="text" size="small" icon={<MoreOutlined />} aria-label={`Actions for ${task.name}`} />
                </Dropdown>
            </div>
            <h3><Link to={url} draggable={false}>{task.name}</Link></h3>
            {task.description && <p className="excerpt">{task.description}</p>}
            <div className="task-card-meta">
                <Priority value={task.priority} />
                {due && (
                    <time className={`due due-${due.tone}`} dateTime={task.dueDate} title={dayjs(task.dueDate).format('dddd D MMMM YYYY')}>
                        {due.text}
                    </time>
                )}
                <Person person={task.assignee} />
            </div>
        </article>
    );
};

// Task board with search, filters, sorting and drag and drop.
// load: memoized function returning the tasks; teamId: whose members to offer as assignees
const ViewTasks = ({ heading, description, load, teamId, extra, showProject = true }) => {
    const [tasks, setTasks] = useState(null);
    const [members, setMembers] = useState([]);
    const [filters, setFilters] = useState(NO_FILTERS);
    const [sort, setSort] = useState('due');
    const [dragged, setDragged] = useState(null);
    const [dropTarget, setDropTarget] = useState(null);

    useEffect(() => {
        let current = true; // Ignore a slow response for a page we already left
        setTasks(null);
        load()
            .then((result) => current && setTasks(result))
            .catch((error) => {
                if (!current) return;
                setTasks([]);
                message.error(error.message);
            });
        return () => { current = false; };
    }, [load]);

    useEffect(() => {
        let current = true;
        setMembers([]);
        setFilters(NO_FILTERS);
        if (teamId) {
            fetchTeam(teamId)
                .then((team) => current && setMembers(team.members))
                .catch((error) => current && message.error(error.message));
        }
        return () => { current = false; };
    }, [teamId]);

    const setFilter = (name) => (value) => setFilters((prev) => ({ ...prev, [name]: value }));

    const setStatus = useCallback((id, status) => {
        setTasks((prev) => prev && prev.map((t) => (t._id === id ? { ...t, status } : t)));
    }, []);

    // Move the card right away, and put it back if the server refuses
    const moveTask = async (task, status) => {
        if (task.status === status) return;
        setStatus(task._id, status);
        try {
            await updateTask(task._id, { status });
        } catch (error) {
            setStatus(task._id, task.status);
            message.error(error.message);
        }
    };

    const confirmDelete = (task) =>
        Modal.confirm({
            title: `Delete "${task.name}"?`,
            content: 'This cannot be undone.',
            okText: 'Delete task',
            okButtonProps: { danger: true },
            onOk: async () => {
                try {
                    await deleteTask(task._id);
                    setTasks((prev) => prev && prev.filter((t) => t._id !== task._id));
                } catch (error) {
                    message.error(error.message);
                }
            },
        });

    const visible = (tasks || []).filter((t) => matches(t, filters)).sort(SORTS[sort].compare);
    const filtering = Object.values(filters).some(Boolean);
    const columns = STATUSES.filter((s) => !filters.status || s.value === filters.status);

    return (
        <div className="board-page">
            <header className="page-header">
                <div>
                    <h1 className="page-title">{heading}</h1>
                    {description && <p>{description}</p>}
                </div>
                {extra}
            </header>

            <div className="filters">
                <Input
                    allowClear
                    prefix={<SearchOutlined />}
                    placeholder="Search tasks"
                    aria-label="Search tasks"
                    value={filters.text}
                    onChange={(e) => setFilter('text')(e.target.value)}
                    style={{ width: 220 }}
                />
                <Select allowClear placeholder="Any status" aria-label="Filter by status" style={{ width: 130 }}
                    options={STATUSES} value={filters.status} onChange={setFilter('status')} />
                <Select allowClear placeholder="Any priority" aria-label="Filter by priority" style={{ width: 130 }}
                    options={PRIORITIES} value={filters.priority} onChange={setFilter('priority')} />
                <Select allowClear placeholder="Anyone" aria-label="Filter by assignee" style={{ width: 150 }}
                    options={[{ value: UNASSIGNED, label: 'Unassigned' }, ...memberOptions(members)]}
                    value={filters.assignee} onChange={setFilter('assignee')} />
                <Select aria-label="Sort by" style={{ width: 160 }} value={sort} onChange={setSort}
                    options={Object.entries(SORTS).map(([value, s]) => ({ value, label: `Sort: ${s.label}` }))} />
                {filtering && <Button type="link" onClick={() => setFilters(NO_FILTERS)}>Clear filters</Button>}
            </div>

            {!tasks ? (
                <Spin style={{ display: 'block', marginTop: 48 }} />
            ) : (
                <div className="board">
                    {columns.map((status) => {
                        const group = visible.filter((t) => t.status === status.value);
                        return (
                            <section
                                key={status.value}
                                aria-label={status.label}
                                className={`column${dropTarget === status.value ? ' column-over' : ''}`}
                                onDragOver={(e) => {
                                    if (!dragged) return;
                                    e.preventDefault(); // Allows dropping here
                                    setDropTarget(status.value);
                                }}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    if (dragged) moveTask(dragged, status.value);
                                    setDragged(null);
                                    setDropTarget(null);
                                }}
                            >
                                <h2 className="column-heading">
                                    <StatusIcon status={status.value} />
                                    {status.label} <span>{group.length}</span>
                                </h2>
                                <div className="column-cards">
                                    {group.map((task) => (
                                        <TaskCard
                                            key={task._id}
                                            task={task}
                                            showProject={showProject}
                                            dragging={dragged?._id === task._id}
                                            onMove={moveTask}
                                            onDelete={confirmDelete}
                                            onDragStart={setDragged}
                                            onDragEnd={() => {
                                                setDragged(null);
                                                setDropTarget(null);
                                            }}
                                        />
                                    ))}
                                    {!group.length && (
                                        <p className="column-empty">
                                            {filtering ? 'No tasks match these filters' : EMPTY_TEXT[status.value]}
                                        </p>
                                    )}
                                </div>
                            </section>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default ViewTasks;
