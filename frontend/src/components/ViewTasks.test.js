import React from 'react';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { updateTask } from '../api/taskAPI';
import { fetchTeam } from '../api/teamAPI';
import { daysFromNow, makeTask, renderAt, user } from '../testData';
import ViewTasks from './ViewTasks';

jest.mock('../api/taskAPI');
jest.mock('../api/teamAPI');
jest.mock('./AddTaskModal', () => () => null);
jest.mock('../context/AppContext', () => ({ useApp: () => require('../testData').app }));
jest.mock('../context/TeamData', () => ({ useTeamData: () => require('../testData').teamData }));

beforeEach(() => fetchTeam.mockResolvedValue({ members: [user] }));

const showBoard = async (...tasks) => {
    const load = async () => tasks;
    renderAt('/all-tasks', <ViewTasks heading="All tasks" load={load} teamId="t1" />);
    await screen.findByText(tasks[0].name);
};
const column = (name) => within(screen.getByRole('region', { name }));

test('cards are in the column of their status, and long finished ones are tucked away', async () => {
    await showBoard(
        makeTask('Write copy'),
        makeTask('Launched', { status: 'done' }),
        makeTask('Ancient', { status: 'done', statusChangedAt: daysFromNow(-20) })
    );
    expect(column('To do').getByText('Write copy')).toBeInTheDocument();
    expect(column('Done').getByText('Launched')).toBeInTheDocument();
    expect(screen.queryByText('Ancient')).not.toBeInTheDocument();

    userEvent.click(screen.getByText('Show 1 older'));
    expect(column('Done').getByText('Ancient')).toBeInTheDocument();
});

test('the blocked filter shows a tag, which turns it off again', async () => {
    await showBoard(makeTask('Free'), makeTask('Stuck', { blocked: true }));
    userEvent.click(screen.getByRole('button', { name: 'Filter' }));
    userEvent.click(await screen.findByText('Only blocked tasks'));
    await waitFor(() => expect(screen.queryByText('Free')).not.toBeInTheDocument());
    expect(screen.getByText('Stuck')).toBeInTheDocument();

    userEvent.click(screen.getByLabelText('Remove filter Blocked'));
    expect(await screen.findByText('Free')).toBeInTheDocument();
});

test('a card goes back when the move could not be saved', async () => {
    let refuse;
    updateTask.mockReturnValue(new Promise((resolve, reject) => { refuse = reject; }));
    const task = makeTask('Write copy');
    await showBoard(task);
    userEvent.click(screen.getByLabelText('Actions for Write copy'));
    userEvent.click(await screen.findByText('Move to Done'));
    expect(column('Done').getByText('Write copy')).toBeInTheDocument(); // Right away
    expect(updateTask).toHaveBeenCalledWith(task._id, { status: 'done' });

    refuse(new Error('No connection'));
    expect(await screen.findByText('No connection')).toBeInTheDocument();
    expect(column('To do').getByText('Write copy')).toBeInTheDocument();
});
