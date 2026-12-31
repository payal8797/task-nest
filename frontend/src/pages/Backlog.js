import React from 'react';
import TaskView from './TaskView';

const Backlog = () => (
    <TaskView view="backlog" heading="Overdue" description="Past the due date and not done yet." />
);

export default Backlog;
