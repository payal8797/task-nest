import client from './client';

// Looks in all of your teams. Resolves to { tasks, projects }, closest matches first.
export const search = (q) => client.get('/search', { params: { q } });
