import React, { useEffect, useState } from 'react';
import { Button, Drawer } from 'antd';
import { MenuOutlined, SearchOutlined } from '@ant-design/icons';
import { Link, useLocation } from 'react-router-dom';
import { Logo } from './Brand';
import NotificationBell from './NotificationBell';
import SearchDialog from './SearchDialog';
import Sidebar from './Sidebar';
import useIsDesktop from './useIsDesktop';
import { isMac } from './taskOptions';

const MainLayout = ({ children }) => {
    const isDesktop = useIsDesktop();
    const { pathname } = useLocation();
    const [menuOpen, setMenuOpen] = useState(false);

    const [searching, setSearching] = useState(false);
    const openSearch = () => setSearching(true);

    useEffect(() => setMenuOpen(false), [pathname]);

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key?.toLowerCase() !== 'k' || !(isMac ? e.metaKey : e.ctrlKey) || e.shiftKey || e.altKey) return;
            e.preventDefault();
            // Going to another page would throw away what's in an open dialog
            const inDialog = [...document.querySelectorAll('.ant-modal-wrap')].some((el) => el.style.display !== 'none');
            if (!inDialog) setSearching(true);
        };
        // A file dropped beside the place for it would otherwise replace the whole page
        const keepPage = (e) => e.dataTransfer?.types.includes('Files') && e.preventDefault();
        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('dragover', keepPage);
        window.addEventListener('drop', keepPage);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('dragover', keepPage);
            window.removeEventListener('drop', keepPage);
        };
    }, []);

    return (
        <div className="app">
            {isDesktop && <aside className="app-side"><Sidebar onSearch={openSearch} /></aside>}
            <div className="app-main">
                {!isDesktop && (
                    <header className="topbar">
                        <Button type="text" icon={<MenuOutlined />} aria-label="Open menu" onClick={() => setMenuOpen(true)} />
                        <Link to="/" className="brand" title="Go to your dashboard"><Logo size={24} />TaskNest</Link>
                        <Button className="topbar-search" type="text" icon={<SearchOutlined />} aria-label="Search" onClick={openSearch} />
                        <NotificationBell placement="bottomRight" />
                        <Drawer placement="left" width={280} open={menuOpen} onClose={() => setMenuOpen(false)} closable={false} styles={{ body: { padding: 0 } }}>
                            <Sidebar />
                        </Drawer>
                    </header>
                )}
                <main className="app-content">{children}</main>
            </div>
            <SearchDialog open={searching} onClose={() => setSearching(false)} />
        </div>
    );
};

export default MainLayout;
