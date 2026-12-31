import React, { useCallback, useEffect, useState } from 'react';
import { Avatar, Button, Card, Dropdown, Empty, Input, Modal, Select, Space, Spin, Tag, Tooltip, Typography, message } from 'antd';
import { CalendarOutlined, ExclamationCircleOutlined, MoreOutlined, SearchOutlined } from '@ant-design/icons';
import { Link, useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import { deleteTask, updateTask } from '../api/taskAPI';
import { fetchTeam } from '../api/teamAPI';
import { PRIORITIES, STATUSES, memberOptions } from './taskOptions';

const UNASSIGNED = 'unassigned';
const NO_FILTERS = { text: '', status: undefined, priority: undefined, assignee: undefined };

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

const TaskCard = ({ task, onMove, onDelete, onDragStart, onDragEnd }) => {
    const navigate = useNavigate();
    const priority = PRIORITIES.find((p) => p.value === task.priority);
    const overdue = task.dueDate && task.status !== 'done' && dayjs(task.dueDate).isBefore(dayjs(), 'day');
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
        <Card
            draggable
            onDragStart={(e) => {
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', task._id);
                onDragStart(task);
            }}
            onDragEnd={onDragEnd}
            style={{ marginBottom: 8, cursor: 'grab' }}
        >
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography.Text type="secondary">{task.key}</Typography.Text>
                <Dropdown menu={menu} trigger={['click']}>
                    <Button type="text" size="small" icon={<MoreOutlined />} aria-label={`Actions for ${task.name}`} />
                </Dropdown>
            </div>
            <Link to={url} draggable={false} style={{ color: 'inherit', fontWeight: 500, overflowWrap: 'anywhere' }}>
                {task.name}
            </Link>
            {task.description && (
                <Typography.Paragraph type="secondary" ellipsis={{ rows: 2 }} style={{ margin: '4px 0 0' }}>
                    {task.description}
                </Typography.Paragraph>
            )}
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                {priority && <Tag color={priority.color} style={{ margin: 0 }}>{priority.label}</Tag>}
                {task.dueDate && (
                    <Typography.Text type={overdue ? 'danger' : undefined}>
                        <CalendarOutlined /> {dayjs(task.dueDate).format('DD-MM-YYYY')}
                    </Typography.Text>
                )}
                {task.assignee && (
                    <Tooltip title={task.assignee.name}>
                        <Avatar size="small" style={{ marginLeft: 'auto', background: '#1890ff' }}>
                            {task.assignee.name[0].toUpperCase()}
                        </Avatar>
                    </Tooltip>
                )}
            </div>
        </Card>
    );
};

// Task board with search, filters, sorting and drag and drop.
// load: memoized function returning the tasks; teamId: whose members to offer as assignees
const ViewTasks = ({ heading, description, load, teamId, extra }) => {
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
            icon: <ExclamationCircleOutlined />,
            content: 'This action cannot be undone.',
            okText: 'Delete',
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
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 16 }}>
                <Typography.Title level={2} style={{ marginTop: 0 }}>{heading}</Typography.Title>
                {extra}
            </div>
            {description && <Typography.Paragraph type="secondary">{description}</Typography.Paragraph>}

            <Space wrap style={{ marginBottom: 16 }}>
                <Input
                    allowClear
                    prefix={<SearchOutlined />}
                    placeholder="Search tasks"
                    aria-label="Search tasks"
                    value={filters.text}
                    onChange={(e) => setFilter('text')(e.target.value)}
                    style={{ width: 220 }}
                />
                <Select allowClear placeholder="Status" aria-label="Filter by status" style={{ width: 130 }}
                    options={STATUSES} value={filters.status} onChange={setFilter('status')} />
                <Select allowClear placeholder="Priority" aria-label="Filter by priority" style={{ width: 120 }}
                    options={PRIORITIES} value={filters.priority} onChange={setFilter('priority')} />
                <Select allowClear placeholder="Assignee" aria-label="Filter by assignee" style={{ width: 160 }}
                    options={[{ value: UNASSIGNED, label: 'Unassigned' }, ...memberOptions(members)]}
                    value={filters.assignee} onChange={setFilter('assignee')} />
                <Select aria-label="Sort by" style={{ width: 170 }} value={sort} onChange={setSort}
                    options={Object.entries(SORTS).map(([value, s]) => ({ value, label: `Sort: ${s.label}` }))} />
                {filtering && <Button type="link" onClick={() => setFilters(NO_FILTERS)}>Clear filters</Button>}
            </Space>

            {!tasks ? (
                <Spin style={{ display: 'block', marginTop: 48 }} />
            ) : (
                <div style={{ display: 'flex', gap: 16, overflowX: 'auto' }}>
                    {columns.map((status) => {
                        const group = visible.filter((t) => t.status === status.value);
                        return (
                            <section
                                key={status.value}
                                aria-label={status.label}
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
                                style={{
                                    flex: 1,
                                    minWidth: 240,
                                    minHeight: 240,
                                    padding: 8,
                                    borderRadius: 8,
                                    background: dropTarget === status.value ? '#d6e9ff' : '#e6e9ed',
                                }}
                            >
                                <Typography.Text strong style={{ display: 'block', margin: '4px 4px 12px' }}>
                                    <span style={{ color: status.color }}>●</span> {status.label} ({group.length})
                                </Typography.Text>
                                {group.map((task) => (
                                    <TaskCard
                                        key={task._id}
                                        task={task}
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
                                    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={filtering ? 'No matching tasks' : 'No tasks'} />
                                )}
                            </section>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default ViewTasks;
