import React, { useState } from 'react';
import { Button, Dropdown, Modal, message } from 'antd';
import { MoreOutlined } from '@ant-design/icons';
import { addComment, deleteComment, editComment } from '../api/discussionAPI';
import Ago from './Ago';
import { Person } from './bits';
import { RichEditor, RichView } from './RichText';
import { Link } from 'react-router-dom';
import { describeRepeat } from './repeat';
import { PRIORITIES, formatDate } from './taskOptions';

const priorityName = (value) => PRIORITIES.find((p) => p.value === value)?.label ?? value;

// title: how history refers to a task, "WEBS-42 Its name"
const TaskTitle = ({ title }) => <Link to={`/task/${title.split(' ')[0]}`}>{title}</Link>;

// What a change says after the person's name
export const describeChange = ({ field, from, to }) => {
    switch (field) {
        case 'status': return <>moved this from {from} to <strong>{to}</strong></>;
        case 'assignee': return to ? <>assigned this to <strong>{to}</strong></> : <>unassigned {from || 'this'}</>;
        case 'priority': return <>set the priority to <strong>{priorityName(to)}</strong></>;
        case 'dueDate': return to ? <>set the due date to <strong>{formatDate(to)}</strong></> : 'removed the due date';
        case 'name': return <>renamed this from “{from}”</>;
        case 'project': return <>moved this to <strong>{to}</strong></>;
        case 'description': return 'edited the description';
        case 'labels': return <>{to && <>added {to.includes(', ') ? 'labels' : 'the label'} <strong>{to}</strong></>}{to && from && ' and '}{from && <>removed {from.includes(', ') ? 'labels' : 'the label'} <strong>{from}</strong></>}</>;
        case 'blockedBy': return to ? <>marked this as blocked by <strong>{to}</strong></> : <>removed the blocker <strong>{from}</strong></>;
        case 'subtask': return to ? <>added the subtask <strong>{to}</strong></> : <>deleted the subtask <strong>{from}</strong></>;
        case 'repeat': return to ? <>made this repeat <strong>{describeRepeat(to).toLowerCase()}</strong></> : 'stopped this from repeating';
        case 'next': return <>finished this, which created <TaskTitle title={to} /></>;
        case 'previous': return <>finished <TaskTitle title={from} />, which created this</>;
        case 'file': return to ? <>added the file <strong>{to}</strong></> : <>deleted the file <strong>{from}</strong></>;
        default: return 'changed this task';
    }
};

const Comment = ({ comment, isLinked, user, isAdmin, members, taskId, onChange }) => {
    const [editing, setEditing] = useState(false);
    const isOwn = comment.author?._id === user._id;

    const confirmDelete = () =>
        Modal.confirm({
            title: 'Delete this comment?',
            content: 'This cannot be undone.',
            okText: 'Delete comment',
            okButtonProps: { danger: true },
            onOk: async () => {
                try {
                    await deleteComment(comment._id);
                    await onChange();
                } catch (error) {
                    message.error(error.message);
                }
            },
        });

    const items = [
        ...(isOwn ? [{ key: 'edit', label: 'Edit', onClick: () => setEditing(true) }] : []),
        ...(isOwn || isAdmin ? [{ key: 'delete', label: 'Delete', danger: true, onClick: confirmDelete }] : []),
    ];

    return (
        <li id={`comment-${comment._id}`} className={`comment${isLinked ? ' linked' : ''}`}>
            <Person person={comment.author} />
            <div className="comment-main">
                <div className="comment-top">
                    <strong>{comment.author?.name ?? 'Former user'}</strong>
                    <span><Ago date={comment.createdAt} />{comment.editedAt && ', edited'}</span>
                    {items.length > 0 && !editing && (
                        <Dropdown menu={{ items }} trigger={['click']} placement="bottomRight">
                            <Button type="text" size="small" icon={<MoreOutlined />} aria-label="Comment actions" />
                        </Dropdown>
                    )}
                </div>
                {editing ? (
                    <RichEditor
                        label="Edit comment"
                        doc={comment.body}
                        members={members}
                        taskId={taskId}
                        submitLabel="Save"
                        autoFocus
                        onCancel={() => setEditing(false)}
                        onSubmit={async (body) => {
                            await editComment(comment._id, body);
                            await onChange();
                            setEditing(false);
                        }}
                    />
                ) : (
                    <RichView doc={comment.body} />
                )}
            </div>
        </li>
    );
};

// Comments and changes to a task in one list, oldest first.
// timeline: { comments, activity }; onChange: reloads it;
// linkedId: element ID of a comment to point out, from the address
const Timeline = ({ task, timeline, linkedId, user, isAdmin, members, onChange }) => {
    const entries = [
        ...timeline.comments.map((comment) => ({ at: comment.createdAt, comment })),
        ...timeline.activity.map((change) => ({ at: change.createdAt, change })),
    ].sort((a, b) => new Date(a.at) - new Date(b.at));

    return (
        <section className="timeline" aria-label="Activity">
            <h2>Activity</h2>
            <ol>
                <li className="change">
                    <Person person={task.createdBy} />
                    <span>
                        <strong>{task.createdBy?.name ?? 'Someone'}</strong> created this <Ago date={task.createdAt} />
                    </span>
                </li>
                {entries.map(({ comment, change }) =>
                    comment ? (
                        <Comment key={comment._id} comment={comment} isLinked={linkedId === `comment-${comment._id}`} user={user} isAdmin={isAdmin} members={members} taskId={task._id} onChange={onChange} />
                    ) : (
                        <li key={change._id} className="change">
                            <Person person={change.actor} />
                            <span>
                                <strong>{change.actor?.name ?? 'Former user'}</strong> {describeChange(change)} <Ago date={change.createdAt} />
                            </span>
                        </li>
                    )
                )}
            </ol>
            <div className="comment">
                <Person person={user} />
                <div className="comment-main">
                    <RichEditor
                        label="Add a comment"
                        placeholder="Add a comment. Type @ to mention someone."
                        members={members}
                        taskId={task._id}
                        submitLabel="Comment"
                        clearOnSubmit
                        onSubmit={async (body) => {
                            await addComment(task._id, body);
                            await onChange();
                        }}
                    />
                </div>
            </div>
        </section>
    );
};

export default Timeline;
