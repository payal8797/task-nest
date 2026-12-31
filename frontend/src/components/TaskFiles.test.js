import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { uploadFile } from '../api/discussionAPI';
import { makeTask, user } from '../testData';
import TaskFiles from './TaskFiles';

jest.mock('../api/discussionAPI');

test('refuses files that are empty or too large, and adds the rest', async () => {
    uploadFile.mockResolvedValue({});
    const onReload = jest.fn().mockResolvedValue();
    const task = makeTask('T', { files: [] });
    render(<TaskFiles task={task} user={user} onReload={onReload} />);

    const good = new File(['hello'], 'good.pdf');
    const huge = new File(['x'], 'huge.zip');
    Object.defineProperty(huge, 'size', { value: 11 * 1024 * 1024 });
    userEvent.upload(screen.getByLabelText('Files to add'), [good, huge, new File([], 'empty.txt')]);

    expect(await screen.findByText('huge.zip is larger than 10 MB')).toBeInTheDocument();
    expect(await screen.findByText('empty.txt is empty')).toBeInTheDocument();
    await waitFor(() => expect(onReload).toHaveBeenCalled());
    // Names, because a failed comparison of whole files is too much to print
    expect(uploadFile.mock.calls.map(([taskId, file]) => [taskId, file.name])).toEqual([[task._id, 'good.pdf']]);
});

test("only offers to delete files that are yours, unless you're an admin", () => {
    const files = [{ _id: 'f1', name: 'mine.pdf', size: 10, uploadedBy: user._id }, { _id: 'f2', name: 'theirs.pdf', size: 10, uploadedBy: 'u2' }];
    const task = makeTask('T', { files });
    const { rerender } = render(<TaskFiles task={task} user={user} isAdmin={false} />);
    expect(screen.getByLabelText('Remove mine.pdf')).toBeInTheDocument();
    expect(screen.queryByLabelText('Remove theirs.pdf')).not.toBeInTheDocument();
    rerender(<TaskFiles task={task} user={user} isAdmin />);
    expect(screen.getByLabelText('Remove theirs.pdf')).toBeInTheDocument();
});
