import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { isGoogleEnabled, supabase } from '../supabase';
import Login from './Login';

jest.mock('../supabase', () => ({
    returnError: null,
    isGoogleEnabled: jest.fn(),
    supabase: { auth: { signInWithPassword: jest.fn() } },
}));

test('says why logging in did not work', async () => {
    isGoogleEnabled.mockResolvedValue(false);
    supabase.auth.signInWithPassword.mockResolvedValue({ error: new Error('Invalid login credentials') });
    render(<Login />);
    userEvent.type(screen.getByLabelText('Email'), 'ann@example.com');
    userEvent.type(screen.getByLabelText('Password'), 'wrong-one');
    userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByText('Invalid login credentials')).toBeInTheDocument();
    expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({ email: 'ann@example.com', password: 'wrong-one' });
    expect(screen.queryByText('Continue with Google')).not.toBeInTheDocument();
});

test('offers Google once it is switched on', async () => {
    isGoogleEnabled.mockResolvedValue(true);
    render(<Login />);
    expect(await screen.findByText('Continue with Google')).toBeInTheDocument();
});
