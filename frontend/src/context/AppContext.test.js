import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fetchMe } from '../api/teamAPI';
import { supabase } from '../supabase';
import { team, user } from '../testData';
import { AppProvider, useApp } from './AppContext';

jest.mock('../api/teamAPI');
jest.mock('../supabase', () => ({ supabase: { auth: { onAuthStateChange: jest.fn(), signOut: jest.fn() } } }));
jest.mock('../pages/Login', () => () => 'Login page');
jest.mock('../pages/SetPassword', () => () => null);

test('logging out shows the login page at a clean address', async () => {
    let tell;
    supabase.auth.onAuthStateChange.mockImplementation((listener) => {
        tell = listener;
        setTimeout(() => listener('INITIAL_SESSION', { user: { id: 'a1' } }));
        return { data: { subscription: { unsubscribe() {} } } };
    });
    supabase.auth.signOut.mockImplementation(async () => tell('SIGNED_OUT', null));
    fetchMe.mockResolvedValue({ user, teams: [team] });
    window.history.replaceState(null, '', '/my-tasks?due=today');

    const Page = () => <button onClick={useApp().logout}>Log out {useApp().user.name}</button>;
    render(<AppProvider><Page /></AppProvider>);
    userEvent.click(await screen.findByText('Log out Ann Lee'));
    expect(await screen.findByText('Login page')).toBeInTheDocument();
    await waitFor(() => expect(window.location.pathname + window.location.search).toBe('/'));
});
