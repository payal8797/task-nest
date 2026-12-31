import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { message } from 'antd';
import { fetchProjects } from '../api/projectAPI';
import { fetchTaskView } from '../api/taskAPI';
import { isOverdue } from '../components/boardLogic';
import { withStatus } from '../components/taskOptions';
import { useApp } from './AppContext';

const TeamDataContext = createContext(null);

// What the sidebar and pages share about the current team:
// { projects, refreshProjects(), overdueCount (your own tasks), refreshOverdue() }
export const useTeamData = () => useContext(TeamDataContext);

export const TeamDataProvider = ({ children }) => {
    const { team } = useApp();
    const teamId = team?._id;
    // Kept with its team, so a slow answer for the previous team is never shown
    const [projects, setProjects] = useState({ teamId: null, list: [] });
    const [mine, setMine] = useState({ teamId: null, tasks: [] });

    const refreshProjects = useCallback(async () => {
        if (!teamId) return;
        try {
            const list = await fetchProjects(teamId);
            setProjects({ teamId, list: list.sort((a, b) => Number(b.fav) - Number(a.fav)) });
        } catch (error) {
            message.error(error.message);
        }
    }, [teamId]);

    const refreshOverdue = useCallback(async () => {
        if (!teamId) return;
        try {
            setMine({ teamId, tasks: await fetchTaskView('mine', teamId) });
        } catch {
            // Only a hint in the sidebar; the page itself reports connection problems
        }
    }, [teamId]);

    useEffect(() => {
        refreshProjects();
        refreshOverdue();
    }, [refreshProjects, refreshOverdue]);

    const value = {
        projects: projects.teamId === teamId ? projects.list : [],
        refreshProjects,
        overdueCount: team && mine.teamId === teamId
            ? mine.tasks.filter((task) => isOverdue(withStatus(task, team.statuses))).length
            : 0,
        refreshOverdue,
    };
    return <TeamDataContext.Provider value={value}>{children}</TeamDataContext.Provider>;
};
