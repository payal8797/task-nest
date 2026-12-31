import client from './client';

export const fetchTasksByProject = (projectId) => client.get(`/tasks/project/${projectId}`);

// view: 'due-today', 'upcoming', 'backlog', 'mine' or 'all-tasks'
export const fetchTaskView = (view, teamId) => client.get(`/tasks/${view}`, { params: { team: teamId } });

// Accepts a short ID ("WEBS-42") or a database ID
export const fetchTask = (taskId) => client.get(`/tasks/${encodeURIComponent(taskId)}`);
export const createTask = (taskData) => client.post('/tasks', taskData);
export const updateTask = (taskId, taskData) => client.put(`/tasks/${taskId}`, taskData);
export const deleteTask = (taskId) => client.delete(`/tasks/${taskId}`);
