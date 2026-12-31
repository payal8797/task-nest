import React, { useEffect, useState } from 'react';
import { Button, Drawer } from 'antd';
import { MenuOutlined } from '@ant-design/icons';
import { Link, useLocation } from 'react-router-dom';
import { Logo } from './Brand';
import NotificationBell from './NotificationBell';
import Sidebar from './Sidebar';
import useIsDesktop from './useIsDesktop';

const MainLayout = ({ children }) => {
    const isDesktop = useIsDesktop();
    const { pathname } = useLocation();
    const [menuOpen, setMenuOpen] = useState(false);

    useEffect(() => setMenuOpen(false), [pathname]);

    return (
        <div className="app">
            {isDesktop && <aside className="app-side"><Sidebar /></aside>}
            <div className="app-main">
                {!isDesktop && (
                    <header className="topbar">
                        <Button type="text" icon={<MenuOutlined />} aria-label="Open menu" onClick={() => setMenuOpen(true)} />
                        <Link to="/my-tasks" className="brand"><Logo size={24} />TaskNest</Link>
                        <NotificationBell placement="bottomRight" />
                        <Drawer placement="left" width={280} open={menuOpen} onClose={() => setMenuOpen(false)} closable={false} styles={{ body: { padding: 0 } }}>
                            <Sidebar />
                        </Drawer>
                    </header>
                )}
                <main className="app-content">{children}</main>
            </div>
        </div>
    );
};

export default MainLayout;
