import React from 'react';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createTaskWithImages } from '../api/createTaskWithImages';
import { makeTask, project, renderAt, team, user } from '../testData';
import AddTaskModal from './AddTaskModal';

jest.mock('../api/createTaskWithImages');
jest.mock('../api/discussionAPI');
jest.mock('../api/teamAPI');
jest.mock('./RichText', () => ({ RichEditor: () => null })); // Needs a real browser
jest.mock('../context/AppContext', () => ({ useApp: () => require('../testData').app }));

const showDialog = (onCreated) =>
    renderAt('/', <AddTaskModal open projects={[project]} members={[user]} team={team} defaultAssignee={user._id}
        defaultStatus="doing" onClose={() => {}} onCreated={onCreated} />);

test('needs a name', async () => {
    showDialog();
    userEvent.click(screen.getByText('Create task'));
    expect(await screen.findByText('Give the task a name')).toBeInTheDocument();
    expect(createTaskWithImages).not.toHaveBeenCalled();
});

test('sends what was filled in, and says which files could not be added', async () => {
    const task = makeTask('Send report');
    createTaskWithImages.mockResolvedValue({ task, failed: 0, failedFiles: ['notes.pdf'] });
    const onCreated = jest.fn();
    showDialog(onCreated);
    userEvent.type(screen.getByLabelText('Name'), 'Send report');
    userEvent.upload(screen.getByLabelText('Files to add'), new File(['x'], 'notes.pdf'));
    userEvent.click(screen.getByLabelText('Repeats'));
    userEvent.click(await screen.findByTitle('Every week'));
    userEvent.click(screen.getByText('Create task'));

    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(task));
    const [{ files, ...sent }] = createTaskWithImages.mock.calls[0];
    expect(files.map((file) => file.name)).toEqual(['notes.pdf']);
    expect(sent).toMatchObject({
        name: 'Send report', project: project._id, status: 'doing', priority: 'low', assignee: user._id, dueDate: null, repeat: 'weekly',
    });
    expect(await screen.findByText(/created, but notes.pdf could not be added/)).toBeInTheDocument();
});
