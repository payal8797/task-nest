import React, { useCallback } from 'react';
import { fetchTaskView } from '../api/taskAPI';
import ViewTasks from '../components/ViewTasks';
import { useApp } from '../context/AppContext';

// A board showing one of the server's task views for the current team
const TaskView = ({ view, heading, description }) => {
    const { team } = useApp();
    const load = useCallback(() => fetchTaskView(view, team._id), [view, team._id]);
    return <ViewTasks heading={heading} description={description} load={load} teamId={team._id} />;
};

export default TaskView;
