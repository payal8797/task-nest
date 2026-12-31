// Made-up data shared by the component tests
import React from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import dayjs from 'dayjs';

export const user = { _id: 'u1', name: 'Ann Lee', email: 'ann@example.com' };
export const project = { _id: 'p1', name: 'Website', key: 'WEBS', team: 't1', icon: 'HomeOutlined' };
export const team = {
    _id: 't1', name: 'Design', role: 'admin', labels: [],
    statuses: [
        { key: 'todo', name: 'To do', category: 'todo' },
        { key: 'doing', name: 'Doing', category: 'active' },
        { key: 'done', name: 'Done', category: 'done' },
    ],
};
export const app = { user, team, teams: [team], refresh: async () => {}, selectTeam: () => {} };
export const teamData = { projects: [project], refreshProjects: async () => {}, refreshOverdue: async () => {}, overdueCount: 0 };

export const daysFromNow = (days) => dayjs().add(days, 'day').hour(12).toISOString();

let count = 0;
export const makeTask = (name, fields) => ({
    _id: `task-${++count}`, key: `WEBS-${count}`, name, status: 'todo', priority: 'low', project, assignee: null,
    createdAt: daysFromNow(-1), statusChangedAt: daysFromNow(0), ...fields,
});

export const renderAt = (address, element) => render(<MemoryRouter initialEntries={[address]}>{element}</MemoryRouter>);
