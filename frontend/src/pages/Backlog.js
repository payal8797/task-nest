import React from 'react';
import TaskView from './TaskView';

const Backlog = () => (
    <TaskView
        view="backlog"
        heading="Backlog Tasks: Catch Up and Clear the Deck"
        description="Here are the tasks that have slipped through the cracks. Let’s take charge, revisit, and complete these tasks to keep your projects on track and stress-free!"
    />
);

export default Backlog;
