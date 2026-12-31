import React, { useState } from 'react';
import { Button, Popover } from 'antd';
import { BellOutlined, ClockCircleOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import dayjs from 'dayjs';
import { useNotifications } from '../context/Notifications';
import Ago from './Ago';
import { Person } from './bits';
import { formatDate } from './taskOptions';

const describe = ({ type, actor, task, dueDate }) => {
    const who = <strong>{actor?.name ?? 'Someone'}</strong>;
    const what = <strong>{task.name}</strong>;
    switch (type) {
        case 'assigned': return <>{who} assigned you {what}</>;
        case 'mentioned': return <>{who} mentioned you in {what}</>;
        case 'commented': return <>{who} commented on {what}</>;
        default:
            return dayjs(dueDate).isBefore(dayjs(), 'day')
                ? <>{what} was due {formatDate(dueDate)}</>
                : <>{what} is due today</>;
    }
};

const NotificationBell = ({ placement }) => {
    const { items, unread, markRead } = useNotifications();
    const [open, setOpen] = useState(false);

    const list = (
        <section className="notifications" aria-label="Notifications">
            <header>
                <h2>Notifications</h2>
                {unread > 0 && <Button type="link" size="small" onClick={() => markRead({ all: true })}>Mark all as read</Button>}
            </header>
            {items.length ? (
                <ol>
                    {items.map((n) => (
                        <li key={n._id}>
                            <Link
                                to={`/task/${n.task.key}${n.comment ? `#comment-${n.comment}` : ''}`}
                                className={n.readAt ? '' : 'unread'}
                                onClick={() => {
                                    setOpen(false);
                                    if (!n.readAt) markRead({ id: n._id });
                                }}
                            >
                                {n.type === 'due' ? <ClockCircleOutlined className="due-icon" aria-hidden="true" /> : <Person person={n.actor} />}
                                <span className="notification-text">
                                    <span>{describe(n)}</span>
                                    <small>{n.task.key} in {n.task.project.name}{n.type !== 'due' && <>, <Ago date={n.createdAt} /></>}</small>
                                </span>
                                {!n.readAt && <span className="unread-dot"><span className="sr-only">Unread</span></span>}
                            </Link>
                        </li>
                    ))}
                </ol>
            ) : (
                <p>You're all caught up. Assignments, mentions, comments and due dates show up here.</p>
            )}
        </section>
    );

    return (
        <Popover
            content={list}
            trigger="click"
            placement={placement}
            open={open}
            onOpenChange={setOpen}
            arrow={false}
            overlayInnerStyle={{ padding: 0 }}
        >
            <Button
                type="text"
                className="bell"
                icon={<BellOutlined />}
                aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
                aria-expanded={open}
            >
                {unread > 0 && <span className="bell-count" aria-hidden="true">{unread > 99 ? '99+' : unread}</span>}
            </Button>
        </Popover>
    );
};

export default NotificationBell;
