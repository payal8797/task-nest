import React, { useEffect, useState } from 'react';
import { Button, Dropdown, Input, Select, message } from 'antd';
import { CloseOutlined, PlusOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import { createTask, fetchTaskView, updateTask } from '../api/taskAPI';
import { Person, StatusIcon } from './bits';
import { withStatus } from './taskOptions';

const LinkedTask = ({ task, statuses, onStatus, onRemove }) => {
    const status = statuses.find((s) => s.key === task.status);
    const icon = <StatusIcon status={status} statuses={statuses} />;
    return (
        <li className={task.done ? 'linked-done' : ''}>
            {onStatus ? (
                <Dropdown
                    trigger={['click']}
                    menu={{
                        selectedKeys: [task.status],
                        onClick: ({ key }) => key !== task.status && onStatus(key),
                        items: statuses.map((s) => ({ key: s.key, label: s.name, icon: <StatusIcon status={s} statuses={statuses} /> })),
                    }}
                >
                    <Button type="text" size="small" icon={icon} aria-label={`Status of ${task.name}: ${status.name}`} />
                </Dropdown>
            ) : (
                <span className="linked-icon" title={status.name}>{icon}<span className="sr-only">{status.name}</span></span>
            )}
            <Link to={`/task/${task.key}`}><small>{task.key}</small> {task.name}</Link>
            <Person person={task.assignee} />
            {onRemove && <Button type="text" size="small" icon={<CloseOutlined />} aria-label={`Remove blocker ${task.name}`} onClick={onRemove} />}
        </li>
    );
};

const AddSubtask = ({ parentId, onAdded, onClose }) => {
    const [name, setName] = useState('');
    const [saving, setSaving] = useState(false);

    const add = async () => {
        if (!name.trim() || saving) return;
        setSaving(true);
        try {
            await createTask({ parent: parentId, name });
            setName(''); // Ready for the next one
            await onAdded();
        } catch (error) {
            message.error(error.message);
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="linked-add">
            <Input autoFocus aria-label="Name of the subtask" placeholder="What needs doing?" value={name}
                onChange={(e) => setName(e.target.value)} onPressEnter={add} onKeyDown={(e) => e.key === 'Escape' && onClose()} />
            <Button type="primary" disabled={!name.trim()} loading={saving} onClick={add}>Add</Button>
            <Button type="text" onClick={onClose}>Close</Button>
        </div>
    );
};

const AddBlocker = ({ task, team, onPick, onClose }) => {
    const [tasks, setTasks] = useState(null);
    useEffect(() => {
        let current = true;
        fetchTaskView('all-tasks', team._id)
            .then((result) => current && setTasks(result))
            .catch((error) => {
                if (!current) return;
                setTasks([]);
                message.error(error.message);
            });
        return () => { current = false; };
    }, [team._id]);

    const taken = [task._id, ...task.blockedBy.map((t) => t._id)];
    const choices = (tasks || []).filter((t) => !taken.includes(t._id) && !withStatus(t, team.statuses).done);

    return (
        <div className="linked-add">
            <Select
                autoFocus
                defaultOpen
                showSearch
                aria-label="Task that has to be finished first"
                placeholder="Search for the task that has to be finished first"
                optionFilterProp="label"
                loading={!tasks}
                notFoundContent={tasks ? 'No unfinished tasks found' : 'Loading tasks'}
                options={choices.map((t) => ({ value: t._id, label: `${t.key} ${t.name}` }))}
                onChange={(id) => onPick(choices.find((t) => t._id === id))}
            />
            <Button type="text" onClick={onClose}>Close</Button>
        </div>
    );
};

// The tasks a task is connected to: its subtasks, what it waits for, and what waits for it.
// onReload: fetches the task again; onChange(fields, shown): saves a change to the task
const TaskLinks = ({ task, team, onReload, onChange }) => {
    const [adding, setAdding] = useState(null); // 'subtask' or 'blocker'
    const { statuses } = team;
    const [subtasks, blockedBy, blocking] = [task.subtasks, task.blockedBy, task.blocking]
        .map((list) => list.map((t) => withStatus(t, statuses)));
    const close = () => setAdding(null);

    const setBlockers = (tasks) => onChange({ blockedBy: tasks.map((t) => t._id) }, { blockedBy: tasks });

    const setSubtaskStatus = async (subtask, status) => {
        try {
            await updateTask(subtask._id, { status });
            await onReload();
        } catch (error) {
            message.error(error.message);
        }
    };

    return (
        <div className="task-links">
            {(subtasks.length > 0 || adding === 'subtask') && (
                <section aria-label="Subtasks">
                    <h2>Subtasks {subtasks.length > 0 && <span>{subtasks.filter((t) => t.done).length} of {subtasks.length} done</span>}</h2>
                    <ul>
                        {subtasks.map((t) => (
                            <LinkedTask key={t._id} task={t} statuses={statuses} onStatus={(status) => setSubtaskStatus(t, status)} />
                        ))}
                    </ul>
                    {adding === 'subtask' && <AddSubtask parentId={task._id} onAdded={onReload} onClose={close} />}
                </section>
            )}
            {(blockedBy.length > 0 || adding === 'blocker') && (
                <section aria-label="Blocked by">
                    <h2>Blocked by</h2>
                    <ul>
                        {blockedBy.map((t) => (
                            <LinkedTask key={t._id} task={t} statuses={statuses}
                                onRemove={() => setBlockers(task.blockedBy.filter((other) => other._id !== t._id))} />
                        ))}
                    </ul>
                    {adding === 'blocker' && (
                        <AddBlocker task={task} team={team} onClose={close}
                            onPick={(picked) => {
                                close();
                                setBlockers([...task.blockedBy, picked]);
                            }} />
                    )}
                </section>
            )}
            {blocking.length > 0 && (
                <section aria-label="Blocking">
                    <h2>Blocking</h2>
                    <ul>{blocking.map((t) => <LinkedTask key={t._id} task={t} statuses={statuses} />)}</ul>
                </section>
            )}
            <div className="task-links-actions">
                {!task.parent && adding !== 'subtask' && (
                    <Button size="small" icon={<PlusOutlined />} onClick={() => setAdding('subtask')}>Add subtask</Button>
                )}
                {adding !== 'blocker' && (
                    <Button size="small" icon={<PlusOutlined />} onClick={() => setAdding('blocker')}>Add blocker</Button>
                )}
            </div>
        </div>
    );
};

export default TaskLinks;
