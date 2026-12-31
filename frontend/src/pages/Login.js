import React, { useState } from 'react';
import { Alert, Button, Card, Form, Input, Typography } from 'antd';
import { supabase } from '../supabase';

const TEXT = {
    login: { title: 'Log in', button: 'Log in' },
    signup: { title: 'Create your account', button: 'Sign up' },
    forgot: { title: 'Reset your password', button: 'Send reset link' },
};

const Login = () => {
    const [mode, setMode] = useState('login');
    const [notice, setNotice] = useState(null);
    const [loading, setLoading] = useState(false);

    const switchTo = (next) => {
        setMode(next);
        setNotice(null);
    };

    const handleSubmit = async ({ name, email, password }) => {
        setLoading(true);
        setNotice(null);
        // Email links come back to the page the person was trying to open
        const returnTo = window.location.origin + window.location.pathname;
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

    return (
        <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#f0f2f5', padding: 16 }}>
            <Card style={{ width: '100%', maxWidth: 380 }}>
                <Typography.Text type="secondary">TaskNest</Typography.Text>
                <Typography.Title level={3} style={{ marginTop: 0 }}>{TEXT[mode].title}</Typography.Title>
                {notice && <Alert {...notice} showIcon style={{ marginBottom: 16 }} />}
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
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12 }}>
                    {mode === 'login' ? (
                        <>
                            <Button type="link" style={{ padding: 0 }} onClick={() => switchTo('signup')}>Create an account</Button>
                            <Button type="link" style={{ padding: 0 }} onClick={() => switchTo('forgot')}>Forgot password?</Button>
                        </>
                    ) : (
                        <Button type="link" style={{ padding: 0 }} onClick={() => switchTo('login')}>Back to log in</Button>
                    )}
                </div>
            </Card>
        </div>
    );
};

export default Login;
