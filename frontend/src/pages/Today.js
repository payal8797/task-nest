import React from 'react';
import dayjs from 'dayjs';
import TaskView from './TaskView';

const Today = () => (
    <TaskView view="due-today" heading="Today" description={dayjs().format('dddd D MMMM')} />
);

export default Today;
