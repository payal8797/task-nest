import React from 'react';
import { Button, Layout, Space, Typography } from 'antd';
import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext';

const { Header } = Layout;
const { Title } = Typography;

const Navbar = () => {
    const { user, logout } = useApp();
    return (
        <Header style={{ background: '#001529', padding: '0 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Title level={3} style={{ color: '#fff', margin: 0 }}>
                <Link to="/today" style={{ color: '#fff', textDecoration: 'none' }}>
                    TaskNest
                </Link>
            </Title>
            <Space>
                <Typography.Text style={{ color: '#fff' }}>{user.name}</Typography.Text>
                <Button size="small" onClick={logout}>Log out</Button>
            </Space>
        </Header>
    );
};

export default Navbar;
