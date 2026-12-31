import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { Result } from 'antd';
import './App.css';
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
                    <Route path="/my-tasks" element={<TaskView view="mine" heading="My Tasks" description="Everything assigned to you in this team." />} />
                    <Route path="/all-tasks" element={<TaskView view="all-tasks" heading="All Tasks" description="Search every task in this team." />} />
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
        <AppProvider>
            <Router>
                <MainLayout>
                    <Pages />
                </MainLayout>
            </Router>
        </AppProvider>
    );
}

export default App;
