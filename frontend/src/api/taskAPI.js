import client from './client';

export const fetchTasksByProject = (projectId) => client.get(`/tasks/project/${projectId}`);

// view: 'mine' or 'all-tasks'
export const fetchTaskView = (view, teamId) => client.get(`/tasks/${view}`, { params: { team: teamId } });

// Accepts a short ID ("WEBS-42") or a database ID
export const fetchTask = (taskId) => client.get(`/tasks/${encodeURIComponent(taskId)}`);

// Finishing a repeating task creates the next one, whose due date depends on where you are.
// Both of these answer with the task, and next: { key, name, dueDate } if that happened.
const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
export const createTask = (taskData) => client.post('/tasks', { ...taskData, timeZone });
export const updateTask = (taskId, taskData) => client.put(`/tasks/${taskId}`, { ...taskData, timeZone });
export const deleteTask = (taskId) => client.delete(`/tasks/${taskId}`);
