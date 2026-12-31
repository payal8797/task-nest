import client from './client';

export const fetchProjects = (teamId) => client.get('/projects', { params: { team: teamId } });
export const fetchProjectDetails = (projectId) => client.get(`/projects/${projectId}`);
export const addProject = (projectData) => client.post('/projects', projectData);
export const updateProject = (projectId, projectData) => client.put(`/projects/${projectId}`, projectData);
export const deleteProject = (projectId) => client.delete(`/projects/${projectId}`);
