import React from 'react';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';

dayjs.extend(relativeTime);

// "5 minutes ago", with the exact time on hover
const Ago = ({ date }) => (
    <time dateTime={date} title={dayjs(date).format('D MMMM YYYY, HH:mm')}>{dayjs(date).fromNow()}</time>
);

export default Ago;
