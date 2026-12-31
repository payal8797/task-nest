import client from './client';

export const fetchMe = () => client.get('/me');
export const createTeam = (name) => client.post('/teams', { name });
export const fetchTeam = (teamId) => client.get(`/teams/${teamId}`);
export const renameTeam = (teamId, name) => client.put(`/teams/${teamId}`, { name });
export const createInvite = (teamId) => client.post(`/teams/${teamId}/invite`);
export const updateMemberRole = (teamId, userId, role) => client.put(`/teams/${teamId}/members/${userId}`, { role });
export const removeMember = (teamId, userId) => client.delete(`/teams/${teamId}/members/${userId}`);
export const fetchInvite = (token) => client.get(`/invites/${encodeURIComponent(token)}`);
export const acceptInvite = (token) => client.post(`/invites/${encodeURIComponent(token)}/accept`);
