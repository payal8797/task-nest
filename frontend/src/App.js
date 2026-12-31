import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { ConfigProvider, Result } from 'antd';
import { theme } from './theme';
import { AppProvider, useApp } from './context/AppContext';
import MainLayout from './components/Layout';
import Today from './pages/Today';
import Upcoming from './pages/Upcoming';
import ProjectDetails from './pages/ProjectDetails';
import Backlog from './pages/Backlog';
import TaskView from './pages/TaskView';
import TaskDetails from './pages/TaskDetails';
import TeamSettings from './pages/TeamSettings';
import AcceptInvite from './pages/AcceptInvite';

// Makes Modal.confirm() and message use the theme too
ConfigProvider.config({
    holderRender: (children) => <ConfigProvider theme={theme}>{children}</ConfigProvider>,
});

const Pages = () => {
    const { team } = useApp();
    return (
        <Routes>
            <Route path="/invite/:token" element={<AcceptInvite />} />
            {team ? (
                <>
                    <Route path="/" element={<Today />} />
                    <Route path="/today" element={<Today />} />
                    <Route path="/upcoming" element={<Upcoming />} />
                    <Route path="/backlog" element={<Backlog />} />
                    <Route path="/my-tasks" element={<TaskView view="mine" heading="My tasks" description="Assigned to you in this team." />} />
                    <Route path="/all-tasks" element={<TaskView view="all-tasks" heading="All tasks" description="Every task in this team." />} />
                    <Route path="/project/:id" element={<ProjectDetails />} />
                    <Route path="/task/:id" element={<TaskDetails />} />
                    <Route path="/team" element={<TeamSettings />} />
                    <Route path="*" element={<Result status="404" title="Page not found" />} />
                </>
            ) : (
                <Route path="*" element={<Result title="You're not in a team yet" subTitle="Create one from the sidebar, or ask for an invite link." />} />
            )}
        </Routes>
    );
};

function App() {
    return (
        <ConfigProvider theme={theme}>
            <AppProvider>
                <Router>
                    <MainLayout>
                        <Pages />
                    </MainLayout>
                </Router>
            </AppProvider>
        </ConfigProvider>
    );
}

export default App;
