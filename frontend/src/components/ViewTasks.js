import React, { useEffect, useRef, useState } from 'react';
import { Button, Dropdown, Input, Modal, Select, Spin, message } from 'antd';
import { CheckSquareOutlined, CommentOutlined, EditOutlined, MoreOutlined, PaperClipOutlined, PlusOutlined, RetweetOutlined, FilterOutlined, StopOutlined } from '@ant-design/icons';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import dayjs from 'dayjs';
import { deleteTask, updateTask } from '../api/taskAPI';
import { fetchTeam } from '../api/teamAPI';
import { useApp } from '../context/AppContext';
import { useTeamData } from '../context/TeamData';
import AddTaskModal from './AddTaskModal';
import { Label, Person, Priority, StatusIcon } from './bits';
import { DUE_FILTERS, SORTS, UNASSIGNED, matches, positionBetween } from './boardLogic';
import { announceNext, describeRepeat } from './repeat';
import { PRIORITIES, deleteWarning, describeDue, memberOptions, withStatus } from './taskOptions';

const SORT_STORAGE_KEY = 'tasknest.sort';
const NO_FILTERS = { text: '', status: undefined, priority: undefined, assignee: undefined, label: undefined };

const EMPTY_TEXT = {
    backlog: 'Ideas and unplanned work go here',
    todo: 'Nothing waiting to start',
    active: 'Drag a task here when you start it',
    done: 'Finished tasks go here',
};

const TaskCard = ({ task, statuses, labels, showProject, dragging, dropHere, onMove, onMoveUp, onMoveDown, onDelete, onDragStart, onDragEnd }) => {
    const navigate = useNavigate();
    const due = task.dueDate && describeDue(task);
    const ownLabels = labels.filter((l) => task.labels?.includes(l.key));
    const url = `/task/${task.key || task._id}`;

    const menu = {
        items: [
            { key: 'open', label: 'Open', onClick: () => navigate(url) },
            ...statuses.filter((s) => s.key !== task.status).map((s) => ({
                key: s.key,
                label: `Move to ${s.name}`,
                onClick: () => onMove(task, s.key),
            })),
            ...(onMoveUp ? [{ key: 'up', label: 'Move up', onClick: onMoveUp }] : []),
            ...(onMoveDown ? [{ key: 'down', label: 'Move down', onClick: onMoveDown }] : []),
            { key: 'delete', label: 'Delete', danger: true, onClick: () => onDelete(task) },
        ],
    };

    return (
        <article
            className={`task-card${task.done ? ' task-done' : ''}${dragging ? ' dragging' : ''}${dropHere ? ' drop-before' : ''}`}
            data-id={task._id}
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
            {task.parent && <p className="part-of">Part of {task.parent.name}</p>}
            {task.description && <p className="excerpt">{task.description}</p>}
            {ownLabels.length > 0 && <div className="labels">{ownLabels.map((l) => <Label key={l.key} label={l} />)}</div>}
            <div className="task-card-meta">
                <Priority value={task.priority} />
                {due && (
                    <time className={`due due-${due.tone}`} dateTime={task.dueDate} title={dayjs(task.dueDate).format('dddd D MMMM YYYY')}>
                        {due.text}
                    </time>
                )}
                {task.repeat && (
                    <span className="card-count" title={describeRepeat(task.repeat, task.dueDate)}>
                        <RetweetOutlined aria-hidden="true" /><span className="sr-only">Repeats: {describeRepeat(task.repeat, task.dueDate)}</span>
                    </span>
                )}
                {task.blocked && !task.done && (
                    <span className="blocked" title="Waiting for another task to be finished"><StopOutlined aria-hidden="true" /> Blocked</span>
                )}
                {task.subtaskCount > 0 && (
                    <span className="card-count" title={`${task.subtasksDone} of ${task.subtaskCount} subtasks done`}>
                        <CheckSquareOutlined aria-hidden="true" /> {task.subtasksDone}/{task.subtaskCount}<span className="sr-only"> subtasks done</span>
                    </span>
                )}
                {task.commentCount > 0 && (
                    <span className="card-count" title={`${task.commentCount} ${task.commentCount === 1 ? 'comment' : 'comments'}`}>
                        <CommentOutlined aria-hidden="true" /> {task.commentCount}<span className="sr-only"> comments</span>
                    </span>
                )}
                {task.fileCount > 0 && (
                    <span className="card-count" title={`${task.fileCount} ${task.fileCount === 1 ? 'file' : 'files'}`}>
                        <PaperClipOutlined aria-hidden="true" /> {task.fileCount}<span className="sr-only"> files</span>
                    </span>
                )}
                <Person person={task.assignee} />
            </div>
        </article>
    );
};

// Task board with search, filters, sorting and drag and drop.
// load: memoized function returning the tasks; teamId: whose members to offer as assignees;
// projectId: set when the board shows a single project; onEdit: opens its settings
const ViewTasks = ({ heading, description, load, teamId, projectId, onEdit, onlyMine = false }) => {
    const [tasks, setTasks] = useState(null);
    const [members, setMembers] = useState([]);
    const [filters, setFilters] = useState(NO_FILTERS);
    const [sort, setSort] = useState(() => {
        const saved = localStorage.getItem(SORT_STORAGE_KEY);
        return SORTS[saved] ? saved : 'due';
    });
    const [adding, setAdding] = useState({ open: false }); // status: the column it was opened from, if any
    const { user, teams } = useApp();
    const team = teams.find((t) => t._id === teamId);
    const { statuses, labels } = team;
    const { projects, refreshOverdue } = useTeamData();
    // The due filter lives in the address, so "overdue" can be linked to and bookmarked
    const [searchParams, setSearchParams] = useSearchParams();
    const due = DUE_FILTERS.find((f) => f.value === searchParams.get('due'))?.value;
    const setDue = (value) => setSearchParams(value ? { due: value } : {}, { replace: true });
    const activeFilters = { ...filters, due };
    const manual = sort === 'manual';
    const [dragged, setDragged] = useState(null);
    const [dropTarget, setDropTarget] = useState(null);
    const lastMove = useRef(0);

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

    const patchTask = (id, changes) =>
        setTasks((prev) => prev && prev.map((t) => (t._id === id ? { ...t, ...changes } : t)));

    const clearFilters = () => {
        setFilters(NO_FILTERS);
        setDue(undefined);
    };

    const handleSortChange = (value) => {
        localStorage.setItem(SORT_STORAGE_KEY, value);
        setSort(value);
    };

    // Move the card right away, and put it back if the server refuses
    const moveTask = async (task, status, position) => {
        const changes = { status, ...(position !== undefined && { position }) };
        if (task.status === status && position === undefined) return;
        patchTask(task._id, changes);
        const moveNumber = ++lastMove.current;
        try {
            const { next } = await updateTask(task._id, changes);
            announceNext(next);
            refreshOverdue();
            // Finishing a task can create its next repeat, unblock others, or count towards its parent
            if (next || task.parent || tasks.some((t) => t.blockedBy?.includes(task._id))) {
                load().then((result) => moveNumber === lastMove.current && setTasks(result)).catch(() => {});
            }
            if (!matches(withStatus({ ...task, ...changes }, statuses), activeFilters)) {
                message.success(`Moved to ${statuses.find((s) => s.key === status).name}, hidden by your filters`);
            }
        } catch (error) {
            patchTask(task._id, { status: task.status, position: task.position });
            message.error(error.message);
        }
    };

    // The ID of the first card whose middle is below the pointer, or null for the end of the column
    const cardBelow = (event) => {
        const cards = [...event.currentTarget.querySelectorAll('.task-card')].filter((c) => c.dataset.id !== dragged._id);
        const card = cards.find((c) => {
            const { top, height } = c.getBoundingClientRect();
            return event.clientY < top + height / 2;
        });
        return card?.dataset.id ?? null;
    };

    const dropTask = (status, group, beforeId) => {
        if (!manual) return moveTask(dragged, status);
        const others = group.filter((t) => t._id !== dragged._id);
        const index = beforeId ? others.findIndex((t) => t._id === beforeId) : others.length;
        moveTask(dragged, status, positionBetween(others[index - 1], others[index]));
    };

    const closeAdding = () => setAdding((prev) => ({ ...prev, open: false }));

    const handleCreated = async () => {
        closeAdding();
        refreshOverdue();
        try {
            setTasks(await load());
        } catch (error) {
            message.error(error.message);
        }
    };

    const confirmDelete = (task) =>
        Modal.confirm({
            title: `Delete "${task.name}"?`,
            content: deleteWarning(task.subtaskCount),
            okText: 'Delete task',
            okButtonProps: { danger: true },
            onOk: async () => {
                try {
                    await deleteTask(task._id);
                    setTasks((prev) => prev && prev.filter((t) => t._id !== task._id && t.parent?._id !== task._id));
                    refreshOverdue();
                    setTasks(await load()); // Others may no longer be blocked by it
                } catch (error) {
                    message.error(error.message);
                }
            },
        });

    const visible = (tasks || [])
        .map((t) => withStatus(t, statuses))
        .filter((t) => matches(t, activeFilters))
        .sort(SORTS[sort].compare);
    const canAdd = Boolean(projectId || projects.length);
    const filtering = Object.values(activeFilters).some(Boolean);
    const columns = statuses.filter((s) => !filters.status || s.key === filters.status);

    return (
        <div className="board-page">
            <header className="page-header">
                <div>
                    <div className="page-title">
                        <h1>{heading}</h1>
                        {onEdit && <Button type="text" size="small" icon={<EditOutlined />} aria-label="Edit project" title="Edit project" onClick={onEdit} />}
                    </div>
                    {description && <p>{description}</p>}
                </div>
                <Button type="primary" icon={<PlusOutlined />} disabled={!canAdd}
                    title={canAdd ? undefined : 'Create a project first'} onClick={() => setAdding({ open: true })}>
                    Add task
                </Button>
            </header>

            <div className="filters">
                <Input
                    allowClear
                    prefix={<FilterOutlined />}
                    placeholder="Filter tasks"
                    aria-label="Filter tasks"
                    value={filters.text}
                    onChange={(e) => setFilter('text')(e.target.value)}
                    style={{ width: 200 }}
                />
                <Select allowClear placeholder="Any due date" aria-label="Filter by due date" style={{ width: 140 }}
                    options={DUE_FILTERS.map(({ value, label }) => ({ value, label }))} value={due} onChange={setDue} />
                <Select allowClear placeholder="Any status" aria-label="Filter by status" style={{ width: 130 }}
                    options={statuses.map((s) => ({ value: s.key, label: s.name }))} value={filters.status} onChange={setFilter('status')} />
                <Select allowClear placeholder="Any priority" aria-label="Filter by priority" style={{ width: 130 }}
                    options={PRIORITIES} value={filters.priority} onChange={setFilter('priority')} />
                {labels.length > 0 && (
                    <Select allowClear showSearch optionFilterProp="label" placeholder="Any label" aria-label="Filter by label" style={{ width: 120 }}
                        options={labels.map((l) => ({ value: l.key, label: l.name }))} value={filters.label} onChange={setFilter('label')} />
                )}
                {!onlyMine && (
                    <Select allowClear placeholder="Anyone" aria-label="Filter by assignee" style={{ width: 140 }}
                        options={[{ value: UNASSIGNED, label: 'Unassigned' }, ...memberOptions(members)]}
                        value={filters.assignee} onChange={setFilter('assignee')} />
                )}
                <Select aria-label="Sort by" style={{ width: 160 }} value={sort} onChange={handleSortChange}
                    options={Object.entries(SORTS).map(([value, s]) => ({ value, label: `Sort: ${s.label}` }))} />
                {filtering && <Button type="link" onClick={clearFilters}>Clear filters</Button>}
            </div>

            {!tasks ? (
                <Spin style={{ display: 'block', marginTop: 48 }} />
            ) : (
                <div className="board">
                    {columns.map((status) => {
                        const group = visible.filter((t) => t.status === status.key);
                        return (
                            <section
                                key={status.key}
                                aria-label={status.name}
                                className={`column${dropTarget?.status === status.key ? ' column-over' : ''}`}
                                onDragOver={(e) => {
                                    if (!dragged) return;
                                    e.preventDefault(); // Allows dropping here
                                    const beforeId = manual ? cardBelow(e) : null;
                                    if (dropTarget?.status !== status.key || dropTarget.beforeId !== beforeId) {
                                        setDropTarget({ status: status.key, beforeId });
                                    }
                                }}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    if (dragged) dropTask(status.key, group, manual ? cardBelow(e) : null);
                                    setDragged(null);
                                    setDropTarget(null);
                                }}
                            >
                                <div className="column-top">
                                    <h2 className="column-heading">
                                        <StatusIcon status={status} statuses={statuses} />
                                        {status.name} <span>{group.length}</span>
                                    </h2>
                                    <Button type="text" size="small" icon={<PlusOutlined />} disabled={!canAdd}
                                        aria-label={`Add task to ${status.name}`}
                                        title={canAdd ? `Add task to ${status.name}` : 'Create a project first'}
                                        onClick={() => setAdding({ open: true, status: status.key })} />
                                </div>
                                <div className="column-cards">
                                    {group.map((task, index) => (
                                        <TaskCard
                                            key={task._id}
                                            task={task}
                                            statuses={statuses}
                                            labels={labels}
                                            showProject={!projectId}
                                            dragging={dragged?._id === task._id}
                                            dropHere={dropTarget?.beforeId === task._id}
                                            onMoveUp={manual && index > 0
                                                ? () => moveTask(task, task.status, positionBetween(group[index - 2], group[index - 1]))
                                                : undefined}
                                            onMoveDown={manual && index < group.length - 1
                                                ? () => moveTask(task, task.status, positionBetween(group[index + 1], group[index + 2]))
                                                : undefined}
                                            onMove={moveTask}
                                            onDelete={confirmDelete}
                                            onDragStart={setDragged}
                                            onDragEnd={() => {
                                                setDragged(null);
                                                setDropTarget(null);
                                            }}
                                        />
                                    ))}
                                    {manual && dropTarget?.status === status.key && !dropTarget.beforeId && group.length > 0 && (
                                        <div className="drop-end" />
                                    )}
                                    {!group.length && (
                                        <p className="column-empty">
                                            {filtering ? 'No tasks match these filters' : EMPTY_TEXT[status.category]}
                                        </p>
                                    )}
                                </div>
                            </section>
                        );
                    })}
                </div>
            )}
            <AddTaskModal
                open={adding.open}
                defaultStatus={adding.status}
                projectId={projectId}
                projects={projects}
                members={members}
                team={team}
                defaultAssignee={onlyMine ? user._id : undefined}
                onClose={closeAdding}
                onCreated={handleCreated}
            />
        </div>
    );
};

export default ViewTasks;
