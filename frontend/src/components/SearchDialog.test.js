import React from 'react';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { search } from '../api/searchAPI';
import { makeTask, project, renderAt } from '../testData';
import SearchDialog from './SearchDialog';

jest.mock('../api/searchAPI');
jest.mock('../context/AppContext', () => ({ useApp: () => require('../testData').app }));

const type = (text) => userEvent.type(screen.getByLabelText('Search tasks and projects'), text);

test('arrow keys choose a result and Enter opens it', async () => {
    const [first, second] = [makeTask('Order laptops'), makeTask('Pay for laptops')];
    search.mockResolvedValue({ projects: [project], tasks: [first, second] });
    const onClose = jest.fn();
    renderAt('/', (
        <>
            <SearchDialog open onClose={onClose} />
            <Routes>
                <Route path={`/task/${first.key}`} element="The first task" />
                <Route path="*" element="Somewhere else" />
            </Routes>
        </>
    ));
    type('laptops');
    expect(await screen.findAllByRole('option')).toHaveLength(3);
    expect(search).toHaveBeenLastCalledWith('laptops');
    type('{arrowdown}{enter}'); // From the project to the first task
    expect(await screen.findByText('The first task')).toBeInTheDocument();
    expect(onClose).toHaveBeenCalled();
});

test('says so when nothing is found', async () => {
    search.mockResolvedValue({ projects: [], tasks: [] });
    renderAt('/', <SearchDialog open onClose={() => {}} />);
    type('zzz');
    expect(await screen.findByText('Nothing found for “zzz”')).toBeInTheDocument();
});
