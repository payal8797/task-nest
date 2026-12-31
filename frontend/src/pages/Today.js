import React from 'react';
import TaskView from './TaskView';

const Today = () => (
    <TaskView
        view="due-today"
        heading="Today's Tasks: Stay Focused, Stay Productive"
        description="Here’s a list of all the tasks that need your attention today. Let’s tackle them one at a time and make the most of your day. Stay organized and check them off as you go!"
    />
);

export default Today;
