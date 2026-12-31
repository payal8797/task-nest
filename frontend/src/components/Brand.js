import React from 'react';

// An egg in a nest. public/favicon.svg is the same drawing.
export const Logo = ({ size = 28 }) => (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true">
        <path d="M14 3c4 0 6.8 5 6.8 9.4a6.8 6.8 0 0 1-13.6 0C7.2 8 10 3 14 3Z" fill="#5fb5b0" />
        <circle cx="12" cy="9" r="1" fill="#0f6b6b" /><circle cx="16" cy="12" r="1.2" fill="#0f6b6b" />
        <path d="M3 14c1.5 6 5.5 9 11 9s9.5-3 11-9" fill="none" stroke="#16292b" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M7 20.5c4 3 10 3 14 0" fill="none" stroke="#b5432a" strokeWidth="2" strokeLinecap="round" />
    </svg>
);

const Egg = ({ x, y, rotate, fill }) => (
    <g transform={`translate(${x} ${y}) rotate(${rotate})`}>
        <path d="M0-62c30 0 50 38 50 70a50 50 0 0 1-100 0c0-32 20-70 50-70Z" fill={fill} />
        {[[-18, -14, 4], [12, -30, 3], [22, 6, 5], [-6, 14, 3], [-28, 18, 4], [6, -4, 2.5]].map(([cx, cy, r]) => (
            <circle key={`${cx}${cy}`} cx={cx} cy={cy} r={r} fill="#0f6b6b" opacity="0.55" />
        ))}
    </g>
);

// Three eggs in a nest, for the login and home pages and empty lists
export const NestPicture = () => (
    <svg className="eggs" viewBox="0 0 420 250" aria-hidden="true">
        <Egg x={128} y={108} rotate={-16} fill="#5fb5b0" />
        <Egg x={296} y={110} rotate={18} fill="#77c4bf" />
        <Egg x={212} y={92} rotate={3} fill="#e9f7f5" />
        <path d="M30 128c60 26 300 26 360 0-6 66-72 112-180 112S36 194 30 128Z" fill="#16292b" />
        <g fill="none" strokeLinecap="round" strokeWidth="9">
            <path d="M52 158c74 28 206 34 268 14" stroke="#0f6b6b" />
            <path d="M118 194c60 18 156 14 226-22" stroke="#b5432a" />
            <path d="M150 218c40 6 84 5 118-3" stroke="#0f6b6b" />
            <path d="M14 116l42 26M406 114l-44 28" stroke="#16292b" />
        </g>
    </svg>
);
