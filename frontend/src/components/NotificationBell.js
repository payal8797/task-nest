import React, { useRef, useState } from 'react';
import { Button, Popover } from 'antd';
import { BellOutlined, CheckOutlined, ClockCircleFilled, CloseOutlined, CommentOutlined, UndoOutlined, UserAddOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import dayjs from 'dayjs';
import { useNotifications } from '../context/Notifications';
import Ago from './Ago';
import { NestPicture } from './Brand';
import { Person } from './bits';
import { formatDate } from './taskOptions';

const isLate = ({ dueDate }) => dayjs(dueDate).isBefore(dayjs(), 'day');

const describe = (notification) => {
    const { type, actor, task, dueDate } = notification;
    const who = <strong>{actor?.name ?? 'Someone'}</strong>;
    const what = <strong>{task.name}</strong>;
    switch (type) {
        case 'assigned': return <>{who} assigned you {what}</>;
        case 'mentioned': return <>{who} mentioned you in {what}</>;
        case 'commented': return <>{who} commented on {what}</>;
        default: return isLate(notification) ? <>{what} was due {formatDate(dueDate)}</> : <>{what} is due today</>;
    }
};

const BADGES = { assigned: <UserAddOutlined />, mentioned: '@', commented: <CommentOutlined /> };

const Picture = ({ notification }) =>
    notification.type === 'due' ? (
        <span className={`due-egg${isLate(notification) ? ' late' : ''}`} aria-hidden="true"><ClockCircleFilled /></span>
    ) : (
        <span className="notification-person">
            <Person person={notification.actor} />
            <span className={`type-badge type-${notification.type}`} aria-hidden="true">{BADGES[notification.type]}</span>
        </span>
    );

const groupOf = ({ createdAt }) => {
    const days = dayjs().startOf('day').diff(dayjs(createdAt).startOf('day'), 'day');
    if (days <= 0) return 'Today';
    return days === 1 ? 'Yesterday' : 'Earlier';
};

const Item = ({ notification: n, onOpen, onToggleRead, onClear }) => (
    <li className={n.readAt ? '' : 'unread'}>
        <Link to={`/task/${n.task.key}${n.comment ? `#comment-${n.comment}` : ''}`} onClick={onOpen}>
            <Picture notification={n} />
            <span className="notification-text">
                {!n.readAt && <span className="sr-only">Unread: </span>}
                <span>{describe(n)}</span>
                {n.excerpt && <q>{n.excerpt}</q>}
                <small>{n.task.key} in {n.task.project.name}{n.type !== 'due' && <> · <Ago date={n.createdAt} /></>}</small>
            </span>
        </Link>
        <span className="notification-actions">
            <Button type="text" size="small" icon={n.readAt ? <span className="read-dot" /> : <CheckOutlined />} onClick={onToggleRead}
                title={n.readAt ? 'Mark as unread' : 'Mark as read'}
                aria-label={`Mark as ${n.readAt ? 'unread' : 'read'}: ${n.task.name}`} />
            <Button type="text" size="small" icon={<CloseOutlined />} title="Clear" aria-label={`Clear: ${n.task.name}`} onClick={onClear} />
        </span>
    </li>
);

const NotificationBell = ({ placement }) => {
    const { items, unread, markRead, markUnread, clear, restore } = useNotifications();
    const [open, setOpen] = useState(false);
    const [onlyUnread, setOnlyUnread] = useState(false);
    const [cleared, setCleared] = useState([]); // IDs from the last time something was cleared, for undoing it
    const panel = useRef(null);

    const shown = onlyUnread ? items.filter((n) => !n.readAt) : items;
    const hasRead = items.some((n) => n.readAt);

    const changeOpen = (next) => {
        setOpen(next);
        if (!next) setCleared([]);
    };

    const handleClear = async (which) => {
        panel.current?.focus(); // The button that was pressed is about to disappear
        const result = await clear(which);
        setCleared(result?.ids ?? []);
    };

    const list = (
        <section className="notifications" aria-label="Notifications" ref={panel} tabIndex={-1}>
            <header>
                <h2>Notifications</h2>
                <div className="notification-tabs" role="group" aria-label="Show">
                    <button type="button" aria-pressed={!onlyUnread} onClick={() => setOnlyUnread(false)}>All</button>
                    <button type="button" aria-pressed={onlyUnread} onClick={() => setOnlyUnread(true)}>Unread{unread > 0 && ` ${unread}`}</button>
                </div>
            </header>
            {shown.length ? (
                <ol>
                    {shown.map((n, index) => {
                        const group = groupOf(n);
                        return (
                            <React.Fragment key={n._id}>
                                {(index === 0 || groupOf(shown[index - 1]) !== group) && <li className="notification-group">{group}</li>}
                                <Item
                                    notification={n}
                                    onOpen={() => {
                                        changeOpen(false);
                                        if (!n.readAt) markRead({ id: n._id });
                                    }}
                                    onToggleRead={() => (n.readAt ? markUnread(n._id) : markRead({ id: n._id }))}
                                    onClear={() => handleClear({ id: n._id })}
                                />
                            </React.Fragment>
                        );
                    })}
                </ol>
            ) : (
                <div className="notifications-empty">
                    <NestPicture />
                    <strong>You're all caught up</strong>
                    <p>{hasRead ? 'You have read everything.' : 'Assignments, mentions, comments and due dates show up here.'}</p>
                </div>
            )}
            {(unread > 0 || hasRead || cleared.length > 0) && (
                <footer>
                    {cleared.length > 0 ? (
                        <span role="status">
                            {cleared.length === 1 ? 'Notification cleared' : `${cleared.length} notifications cleared`}
                            <Button type="link" size="small" icon={<UndoOutlined />} onClick={() => { restore(cleared); setCleared([]); }}>Undo</Button>
                        </span>
                    ) : (
                        <Button type="link" size="small" disabled={!unread} onClick={() => markRead({ all: true })}>Mark all as read</Button>
                    )}
                    <Button type="text" size="small" disabled={!hasRead} onClick={() => handleClear({ read: true })}>Clear read</Button>
                </footer>
            )}
        </section>
    );

    return (
        <Popover
            content={list}
            trigger="click"
            placement={placement}
            open={open}
            onOpenChange={changeOpen}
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
