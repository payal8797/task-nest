import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Button, Input, Modal, Result, Space, Spin, message } from 'antd';
import { DeleteOutlined, EditOutlined, LinkOutlined } from '@ant-design/icons';
import { fetchTimeline } from '../api/discussionAPI';
import { deleteTask, fetchTask, updateTask } from '../api/taskAPI';
import { fetchTeam } from '../api/teamAPI';
import { RichEditor, RichView, textToDoc } from '../components/RichText';
import TaskFiles from '../components/TaskFiles';
import TaskLinks from '../components/TaskLinks';
import TaskProperties from '../components/TaskProperties';
import Timeline from '../components/Timeline';
import { announceNext } from '../components/repeat';
import { deleteWarning, withStatus } from '../components/taskOptions';
import { useApp } from '../context/AppContext';
import { useNotifications } from '../context/Notifications';
import { useTeamData } from '../context/TeamData';

// The task's name, edited in place. Saves on Enter or when you click away; Escape undoes.
const TaskName = ({ name, onSave }) => {
    const [value, setValue] = useState(name);
    useEffect(() => setValue(name), [name]);

    return (
        <Input.TextArea
            className="task-title"
            aria-label="Name"
            variant="borderless"
            autoSize
            value={value}
            onChange={(e) => setValue(e.target.value.replace(/\n/g, ' '))}
            onKeyDown={(e) => {
                if (e.key === 'Escape') setValue(name);
                if (e.key === 'Enter') {
                    e.preventDefault();
                    e.target.blur();
                }
            }}
            onBlur={() => {
                const trimmed = value.trim();
                if (!trimmed) setValue(name);
                else if (trimmed !== name) onSave(trimmed);
            }}
        />
    );
};

const Description = ({ task, members, onSave }) => {
    const [editing, setEditing] = useState(false);
    const hasDescription = Boolean(task.description || task.descriptionDoc?.content?.some((node) => node.type === 'image'));
    const [plainDoc, setPlainDoc] = useState(() => textToDoc(task.description));
    useEffect(() => setPlainDoc(textToDoc(task.description)), [task.description]);
    const doc = task.descriptionDoc || plainDoc;

    if (editing) {
        return (
            <RichEditor
                label="Description"
                placeholder="Describe the task. Paste or drop images here, and type @ to mention someone."
                doc={doc}
                members={members}
                taskId={task._id}
                submitLabel="Save"
                autoFocus
                onCancel={() => setEditing(false)}
                onSubmit={async (descriptionDoc) => {
                    await onSave(descriptionDoc);
                    setEditing(false);
                }}
            />
        );
    }
    if (!hasDescription) {
        return (
            <button type="button" className="add-description" onClick={() => setEditing(true)}>
                Add a description or images
            </button>
        );
    }
    return (
        <div className="description">
            <RichView doc={doc} />
            <Button size="small" icon={<EditOutlined />} onClick={() => setEditing(true)}>Edit description</Button>
        </div>
    );
};

const TaskDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user, teams } = useApp();
    const { projects, refreshOverdue } = useTeamData();
    const { items: notifications, markRead } = useNotifications();
    const linkedId = useLocation().hash.slice(1);
    const [task, setTask] = useState(null);
    const [timeline, setTimeline] = useState({ comments: [], activity: [] });
    const [members, setMembers] = useState([]);
    const [error, setError] = useState(null);
    const lastSave = useRef(0);
    const taskId = task?._id;

    useEffect(() => {
        let current = true;
        setTask(null);
        setError(null);
        (async () => {
            try {
                const details = await fetchTask(id);
                const [team, history] = await Promise.all([fetchTeam(details.project.team), fetchTimeline(details._id)]);
                if (!current) return;
                setMembers(team.members);
                setTimeline(history);
                setTask(details);
            } catch (err) {
                if (current) setError(err.message);
            }
        })();
        return () => { current = false; };
    }, [id]);

    const reloadTimeline = useCallback(async () => {
        const history = await fetchTimeline(taskId);
        setTimeline(history);
    }, [taskId]);

    // After a change to its subtasks or files
    const reloadTask = async () => {
        const saveNumber = lastSave.current;
        const details = await fetchTask(taskId);
        if (saveNumber === lastSave.current) setTask(details); // Otherwise a save answers with newer details
        refreshOverdue();
        reloadTimeline().catch(() => {});
    };

    // Pick up teammates' comments when coming back to this tab
    useEffect(() => {
        if (!taskId) return undefined;
        const refresh = () => reloadTimeline().catch(() => {}); // Tried again next time
        window.addEventListener('focus', refresh);
        return () => window.removeEventListener('focus', refresh);
    }, [taskId, reloadTimeline]);

    // Seeing the task counts as reading its notifications. New ones that arrive while it is
    // open also bring in the comment they are about.
    const hasUnread = notifications.some((n) => !n.readAt && n.task._id === taskId);
    useEffect(() => {
        if (!hasUnread) return;
        markRead({ task: taskId });
        reloadTimeline().catch(() => {});
    }, [hasUnread, taskId, markRead, reloadTimeline]);

    // Coming from a notification about a comment: go to that comment
    useEffect(() => {
        if (taskId && linkedId) document.getElementById(linkedId)?.scrollIntoView({ block: 'center' });
    }, [taskId, linkedId]);

    // Throws if the server refuses, so an editor can stay open
    const save = async (changes) => {
        const saveNumber = ++lastSave.current;
        const saved = await updateTask(taskId, changes);
        if (saveNumber === lastSave.current) setTask(saved); // Otherwise a newer change is on its way
        refreshOverdue();
        announceNext(saved.next);
        if (saved.key !== task.key) return navigate(`/task/${saved.key}`, { replace: true }); // Moved to another project
        reloadTimeline().catch(() => {}); // The change itself is saved
    };

    // Shows the change right away, and puts it back if the server refuses.
    // shown: how the change looks on the task, where that differs from what is sent
    const saveNow = async (changes, shown = changes) => {
        const previous = Object.fromEntries(Object.keys(shown).map((field) => [field, task[field]]));
        setTask((prev) => ({ ...prev, ...shown }));
        try {
            await save(changes);
        } catch (err) {
            setTask((prev) => ({ ...prev, ...previous }));
            message.error(err.message);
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
            content: deleteWarning(task.subtasks.length),
            okText: 'Delete task',
            okButtonProps: { danger: true },
            onOk: async () => {
                try {
                    await deleteTask(task._id);
                    refreshOverdue();
                    navigate(task.parent ? `/task/${task.parent.key}` : `/project/${task.project._id}`);
                } catch (err) {
                    message.error(err.message);
                }
            },
        });

    if (error) return <Result status="warning" title={error} />;
    if (!task) return <Spin style={{ display: 'block', marginTop: 48 }} />;

    const team = teams.find((t) => t._id === task.project.team);
    // Subtasks and their parent stay together, so they can't move
    const canMove = !task.parent && !task.subtasks.length && projects.some((p) => p._id === task.project._id);
    return (
        <div className="task-page" key={task._id}>
            <div className="task-page-bar">
                <span className="where">
                    <Link to={`/project/${task.project._id}`}>{task.project.name}</Link> / {task.parent && <><Link to={`/task/${task.parent.key}`} title={task.parent.name}>{task.parent.key} {task.parent.name}</Link> / </>}{task.key}
                </span>
                <Space>
                    <Button type="text" icon={<LinkOutlined />} onClick={copyLink}>Copy link</Button>
                    <Button type="text" danger icon={<DeleteOutlined />} onClick={confirmDelete}>Delete</Button>
                </Space>
            </div>
            <div className="task-page-body">
                <div className="task-page-head">
                    <TaskName name={task.name} onSave={(name) => saveNow({ name })} />
                    <Description task={task} members={members} onSave={(descriptionDoc) => save({ descriptionDoc })} />
                    <TaskLinks task={task} team={team} onReload={reloadTask} onChange={saveNow} />
                    <TaskFiles task={task} user={user} isAdmin={team.role === 'admin'} onReload={reloadTask} />
                </div>
                <TaskProperties task={withStatus(task, team.statuses)} team={team} projects={canMove ? projects : []} members={members} onChange={saveNow} />
                <Timeline task={task} timeline={timeline} linkedId={linkedId} user={user} isAdmin={team.role === 'admin'} members={members} onChange={reloadTimeline} />
            </div>
        </div>
    );
};

export default TaskDetails;
