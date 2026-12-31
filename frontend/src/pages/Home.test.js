import React from 'react';
import { screen, within } from '@testing-library/react';
import { fetchTaskView } from '../api/taskAPI';
import { daysFromNow, makeTask, renderAt, teamData, user } from '../testData';
import Home from './Home';

let mockTeamData;
jest.mock('../api/taskAPI');
jest.mock('../components/ProjectModal', () => () => null);
jest.mock('../context/AppContext', () => ({ useApp: () => require('../testData').app }));
jest.mock('../context/TeamData', () => ({ useTeamData: () => mockTeamData }));

test('shows what needs you, a summary and how projects are going', async () => {
    mockTeamData = teamData;
    const mine = { assignee: user };
    fetchTaskView.mockResolvedValue([
        makeTask('Fix login', { ...mine, dueDate: daysFromNow(-2) }),
        makeTask('Call client', { ...mine, dueDate: daysFromNow(0) }),
        makeTask('Shipped', { ...mine, status: 'done' }),
        makeTask("Someone else's", { dueDate: daysFromNow(0) }),
    ]);
    renderAt('/', <Home />);
    expect(await screen.findByText('1 task is late and 1 due today. You finished 1 task in the last 7 days.')).toBeInTheDocument();
    const section = (name) => within(screen.getByRole('region', { name }));
    expect(section('Late').getByText('Fix login')).toBeInTheDocument();
    expect(section('Due today').getByText('Call client')).toBeInTheDocument();
    expect(screen.queryByText("Someone else's")).not.toBeInTheDocument();
    expect(section('Projects').getByRole('link', { name: /^Website/ })).toHaveTextContent('1 of 4 done · 1 late');
});

test('a new team is invited to create its first project', async () => {
    mockTeamData = { ...teamData, projects: [] };
    fetchTaskView.mockResolvedValue([]);
    renderAt('/', <Home />);
    expect(await screen.findByText('Create a project')).toBeInTheDocument();
});
