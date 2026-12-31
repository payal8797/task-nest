import client from './client';

export const fetchMe = () => client.get('/me');
export const updateMe = (changes) => client.put('/me', changes);
export const createTeam = (name) => client.post('/teams', { name });
export const fetchTeam = (teamId) => client.get(`/teams/${teamId}`);
export const renameTeam = (teamId, name) => client.put(`/teams/${teamId}`, { name });
// data: { statuses, moves: { removedKey: keyItsTasksGoTo } }
export const updateStatuses = (teamId, data) => client.put(`/teams/${teamId}/statuses`, data);
export const addLabel = (teamId, name) => client.post(`/teams/${teamId}/labels`, { name });
export const updateLabel = (teamId, key, changes) => client.put(`/teams/${teamId}/labels/${key}`, changes);
export const deleteLabel = (teamId, key) => client.delete(`/teams/${teamId}/labels/${key}`);
export const deleteTeam = (teamId) => client.delete(`/teams/${teamId}`);
export const createInvite = (teamId) => client.post(`/teams/${teamId}/invite`);
export const updateMemberRole = (teamId, userId, role) => client.put(`/teams/${teamId}/members/${userId}`, { role });
export const removeMember = (teamId, userId) => client.delete(`/teams/${teamId}/members/${userId}`);
export const fetchInvite = (token) => client.get(`/invites/${encodeURIComponent(token)}`);
export const acceptInvite = (token) => client.post(`/invites/${encodeURIComponent(token)}/accept`);
