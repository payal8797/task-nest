import React from 'react';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { clearNotifications, fetchNotifications, markNotificationsRead, restoreNotifications } from '../api/notificationAPI';
import { NotificationsProvider } from '../context/Notifications';
import { daysFromNow, makeTask, renderAt } from '../testData';
import NotificationBell from './NotificationBell';

jest.mock('../api/notificationAPI');

// Stands in for the server, so what was read or cleared stays that way
let inbox;
const visible = () => inbox.filter((n) => !n.cleared);
beforeEach(() => {
    inbox = ['Logo', 'Menu'].map((name, i) => ({
        _id: `n${i}`, type: 'assigned', actor: { _id: 'u2', name: 'Bob' }, task: makeTask(name), readAt: null, createdAt: daysFromNow(0),
    }));
    const set = (id, changes) => { inbox = inbox.map((n) => (n._id === id ? { ...n, ...changes } : n)); };
    fetchNotifications.mockImplementation(async () => ({ items: visible(), unread: visible().filter((n) => !n.readAt).length }));
    markNotificationsRead.mockImplementation(async ({ id }) => set(id, { readAt: daysFromNow(0) }));
    clearNotifications.mockImplementation(async ({ id }) => {
        set(id, { cleared: true });
        return { ids: [id] };
    });
    restoreNotifications.mockImplementation(async (ids) => ids.forEach((id) => set(id, { cleared: false })));
});

const openBell = async (label) => {
    renderAt('/', <NotificationsProvider><NotificationBell /></NotificationsProvider>);
    userEvent.click(await screen.findByLabelText(label));
};

test('one notification can be read without the others', async () => {
    await openBell('Notifications, 2 unread');
    userEvent.click(await screen.findByLabelText('Mark as read: Logo'));
    expect(screen.getByLabelText('Mark as read: Menu')).toBeInTheDocument(); // Right away, before the server answers
    expect(await screen.findByLabelText('Notifications, 1 unread')).toBeInTheDocument();
    expect(markNotificationsRead).toHaveBeenCalledWith({ id: 'n0' });
    expect(screen.getByLabelText('Mark as unread: Logo')).toBeInTheDocument();
    expect(screen.getByLabelText('Mark as read: Menu')).toBeInTheDocument();
});

test('one notification can be cleared, and brought back', async () => {
    await openBell('Notifications, 2 unread');
    userEvent.click(await screen.findByLabelText('Clear: Logo'));
    await screen.findByText('Notification cleared');
    expect(screen.queryByText('Logo')).not.toBeInTheDocument();
    expect(screen.getByText('Menu')).toBeInTheDocument();

    userEvent.click(screen.getByText('Undo'));
    expect(await screen.findByText('Logo')).toBeInTheDocument();
});

test('says so when there is nothing to read', async () => {
    inbox = [];
    await openBell('Notifications');
    expect(await screen.findByText("You're all caught up")).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe('TaskNest'));
});
