import dayjs from 'dayjs';
import client from './client';

// The server can't know when your day ends, so it is told
export const fetchNotifications = () =>
    client.get('/notifications', { params: { endOfDay: dayjs().endOf('day').toISOString() } });

// which: { id }, { task: taskId }, { all: true }, or { id, unread: true } to undo it
export const markNotificationsRead = (which) => client.post('/notifications/read', which);

// which: { id } or { read: true }. Resolves to { ids }, for restoreNotifications
export const clearNotifications = (which) => client.post('/notifications/clear', which);
export const restoreNotifications = (ids) => client.post('/notifications/restore', { ids });
