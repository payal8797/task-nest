import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { updateStatuses } from '../api/teamAPI';
import { team } from '../testData';
import StatusEditor from './StatusEditor';

jest.mock('../api/teamAPI');

test('a new status belongs to the group it was added to, and needs a name', async () => {
    updateStatuses.mockResolvedValue({});
    const onSaved = jest.fn();
    render(<StatusEditor teamId="t1" statuses={team.statuses} onSaved={onSaved} />);
    expect(screen.queryByText('Save statuses')).not.toBeInTheDocument(); // Nothing to save yet

    userEvent.click(screen.getByLabelText('Add status to In progress'));
    const group = within(screen.getByRole('group', { name: 'In progress' }));
    const [, added] = group.getAllByPlaceholderText('Status name');
    expect(screen.getByRole('button', { name: 'Save statuses' })).toBeDisabled();

    userEvent.type(added, 'Testing');
    userEvent.click(screen.getByText('Save statuses'));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    const [, { statuses }] = updateStatuses.mock.calls[0];
    expect(statuses.map((s) => [s.name, s.category])).toEqual([
        ['To do', 'todo'], ['Doing', 'active'], ['Testing', 'active'], ['Done', 'done'],
    ]);
});

test('removing a status asks where its tasks should go', () => {
    render(<StatusEditor teamId="t1" statuses={team.statuses} onSaved={() => {}} />);
    userEvent.click(screen.getByLabelText('Remove Doing'));
    expect(screen.getByText(/^Move tasks from/)).toHaveTextContent('Move tasks from Doing to');
});
