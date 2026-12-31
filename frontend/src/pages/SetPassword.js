import React, { useState } from 'react';
import { Button, Form, Input, message } from 'antd';
import AuthPage from '../components/AuthPage';
import { supabase } from '../supabase';

// Shown after opening a password reset link
const SetPassword = ({ onDone }) => {
    const [loading, setLoading] = useState(false);

    const handleSubmit = async ({ password }) => {
        setLoading(true);
        const { error } = await supabase.auth.updateUser({ password });
        setLoading(false);
        if (error) return message.error(error.message);
        message.success('Password updated');
        onDone();
    };

    return (
        <AuthPage title="Choose a new password">
            <Form layout="vertical" onFinish={handleSubmit} requiredMark={false}>
                <Form.Item name="password" label="New password" rules={[{ required: true, min: 8, message: 'Use at least 8 characters' }]}>
                    <Input.Password autoComplete="new-password" />
                </Form.Item>
                <Button type="primary" htmlType="submit" block loading={loading}>Save password</Button>
            </Form>
        </AuthPage>
    );
};

export default SetPassword;
