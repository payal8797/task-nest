import React, { useEffect, useState } from 'react';
import { Alert, Button, Divider, Form, Input } from 'antd';
import AuthPage from '../components/AuthPage';
import { isGoogleEnabled, returnError, supabase } from '../supabase';

const TEXT = {
    login: { title: 'Log in', button: 'Log in' },
    signup: { title: 'Create your account', button: 'Sign up' },
    forgot: { title: 'Reset your password', button: 'Send reset link' },
};

// Google's own logo and colours, as they ask for
const GoogleLogo = () => (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
);

const Login = () => {
    const [mode, setMode] = useState('login');
    const [notice, setNotice] = useState(returnError && { type: 'error', message: returnError });
    const [loading, setLoading] = useState(false);
    const [google, setGoogle] = useState(false);
    const [leaving, setLeaving] = useState(false);

    useEffect(() => {
        let current = true;
        isGoogleEnabled().then((enabled) => current && setGoogle(enabled));
        return () => { current = false; };
    }, []);

    // Links and Google come back to the page the person was trying to open
    const returnTo = window.location.origin + window.location.pathname;

    const switchTo = (next) => {
        setMode(next);
        setNotice(null);
    };

    const handleSubmit = async ({ name, email, password }) => {
        setLoading(true);
        setNotice(null);
        try {
            if (mode === 'login') {
                const { error } = await supabase.auth.signInWithPassword({ email, password });
                if (error) throw error;
            } else if (mode === 'signup') {
                const { data, error } = await supabase.auth.signUp({
                    email,
                    password,
                    options: { data: { name }, emailRedirectTo: returnTo },
                });
                if (error) throw error;
                if (!data.session) {
                    setNotice({ type: 'success', message: 'Check your email and open the link to confirm your account.' });
                }
            } else {
                const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: returnTo });
                if (error) throw error;
                setNotice({ type: 'success', message: 'If that account exists, a reset link is on its way.' });
            }
        } catch (error) {
            setNotice({ type: 'error', message: error.message });
        } finally {
            setLoading(false);
        }
    };

    const continueWithGoogle = async () => {
        setLeaving(true);
        setNotice(null);
        const { error } = await supabase.auth.signInWithOAuth({
            provider: 'google',
            // Let people choose, in case the browser is signed in to another account
            options: { redirectTo: returnTo, queryParams: { prompt: 'select_account' } },
        });
        if (error) {
            setLeaving(false);
            setNotice({ type: 'error', message: error.message });
        }
    };

    return (
        <AuthPage title={TEXT[mode].title}>
            {notice && <Alert {...notice} showIcon style={{ marginBottom: 16 }} />}
            {google && mode !== 'forgot' && (
                <>
                    <Button block icon={<GoogleLogo />} loading={leaving} onClick={continueWithGoogle}>Continue with Google</Button>
                    <Divider plain>or</Divider>
                </>
            )}
            <Form layout="vertical" onFinish={handleSubmit} requiredMark={false}>
                {mode === 'signup' && (
                    <Form.Item name="name" label="Name" rules={[{ required: true, whitespace: true, message: 'Please enter your name' }]}>
                        <Input autoComplete="name" />
                    </Form.Item>
                )}
                <Form.Item name="email" label="Email" rules={[{ required: true, type: 'email', message: 'Please enter a valid email' }]}>
                    <Input autoComplete="email" />
                </Form.Item>
                {mode !== 'forgot' && (
                    <Form.Item
                        name="password"
                        label="Password"
                        rules={[
                            { required: true, message: 'Please enter your password' },
                            ...(mode === 'signup' ? [{ min: 8, message: 'Use at least 8 characters' }] : []),
                        ]}
                    >
                        <Input.Password autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} />
                    </Form.Item>
                )}
                <Button type="primary" htmlType="submit" block loading={loading}>{TEXT[mode].button}</Button>
            </Form>
            <div className="auth-links">
                {mode === 'login' ? (
                    <>
                        <Button type="link" style={{ padding: 0 }} onClick={() => switchTo('signup')}>Create an account</Button>
                        <Button type="link" style={{ padding: 0 }} onClick={() => switchTo('forgot')}>Forgot password?</Button>
                    </>
                ) : (
                    <Button type="link" style={{ padding: 0 }} onClick={() => switchTo('login')}>Back to log in</Button>
                )}
            </div>
        </AuthPage>
    );
};

export default Login;
