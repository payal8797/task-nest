import dayjs from 'dayjs';
import client from './client';

// The server can't know when your day ends, so it is told
export const fetchNotifications = () =>
    client.get('/notifications', { params: { endOfDay: dayjs().endOf('day').toISOString() } });

// which: { id }, { task: taskId } or { all: true }
export const markNotificationsRead = (which) => client.post('/notifications/read', which);
