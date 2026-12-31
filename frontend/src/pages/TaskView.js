import React, { useCallback } from 'react';
import { fetchTaskView } from '../api/taskAPI';
import ViewTasks from '../components/ViewTasks';
import { useApp } from '../context/AppContext';

// A board across all of the current team's projects.
// view: 'mine' (assigned to you) or 'all-tasks'
const TaskView = ({ view, ...boardProps }) => {
    const { team } = useApp();
    const load = useCallback(() => fetchTaskView(view, team._id), [view, team._id]);
    return <ViewTasks key={view} load={load} teamId={team._id} onlyMine={view === 'mine'} {...boardProps} />;
};

export default TaskView;
