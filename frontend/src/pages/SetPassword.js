import React, { useState } from 'react';
import { Button, Card, Form, Input, Typography, message } from 'antd';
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
        <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#f0f2f5', padding: 16 }}>
            <Card style={{ width: '100%', maxWidth: 380 }}>
                <Typography.Title level={3} style={{ marginTop: 0 }}>Choose a new password</Typography.Title>
                <Form layout="vertical" onFinish={handleSubmit} requiredMark={false}>
                    <Form.Item name="password" label="New password" rules={[{ required: true, min: 8, message: 'Use at least 8 characters' }]}>
                        <Input.Password autoComplete="new-password" />
                    </Form.Item>
                    <Button type="primary" htmlType="submit" block loading={loading}>Save password</Button>
                </Form>
            </Card>
        </div>
    );
};

export default SetPassword;
