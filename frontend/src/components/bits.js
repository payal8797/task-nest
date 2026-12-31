import React from 'react';
import { PRIORITIES } from './taskOptions';

const PERSON_COLORS = [
    ['#cfe8e6', '#0b4f4f'], ['#f6d9cf', '#7d2c1a'], ['#f3e3bd', '#694205'],
    ['#dcdff3', '#343f7a'], ['#dbe9c9', '#3a5518'], ['#f0d7e4', '#742a50'],
    ['#d3e2f2', '#1f4a75'], ['#e6dbcf', '#5b3d21'],
];

// Egg-shaped initial. Each person keeps the same colour everywhere.
export const Person = ({ person }) => {
    if (!person) return <span className="person person-empty" role="img" aria-label="Unassigned" title="Unassigned" />;
    // Small text hash (FNV-1a), so people with similar IDs still get different colours
    const hash = [...`${person.name}${person._id}`].reduce((h, char) => Math.imul(h ^ char.charCodeAt(0), 16777619), 2166136261) >>> 0;
    const [background, color] = PERSON_COLORS[(hash >>> 8) % PERSON_COLORS.length];
    return (
        <span className="person" role="img" aria-label={person.name} title={person.name} style={{ background, color }}>
            {person.name[0].toUpperCase()}
        </span>
    );
};

// A ring that fills as the work moves along
export const StatusIcon = ({ status }) => (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" style={{ flex: 'none' }}>
        {status === 'done' ? (
            <>
                <circle cx="8" cy="8" r="7" fill="#0f6b6b" />
                <path d="m5 8.2 2.2 2.2L11.2 6" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            </>
        ) : (
            <>
                <circle cx="8" cy="8" r="6" fill="none" strokeWidth="1.8" stroke={status === 'inprogress' ? '#b87514' : '#7f9394'} />
                {status === 'inprogress' && <path d="M8 4.5a3.5 3.5 0 0 1 0 7Z" fill="#b87514" />}
            </>
        )}
    </svg>
);

// Signal bars. Only high priority is coloured, so it stands out.
export const Priority = ({ value, showLabel = value === 'high' }) => {
    const level = PRIORITIES.findIndex((p) => p.value === value);
    if (level < 0) return null;
    const { label } = PRIORITIES[level];
    return (
        <span className={`priority priority-${value}`} title={`${label} priority`}>
            <svg width="14" height="12" viewBox="0 0 14 12" role="img" aria-label={`${label} priority`}>
                {[0, 1, 2].map((bar) => (
                    <rect key={bar} x={bar * 5} y={8 - bar * 4} width="3.5" height={4 + bar * 4} rx="1"
                        fill="currentColor" opacity={bar <= level ? 1 : 0.25} />
                ))}
            </svg>
            {showLabel && <span aria-hidden="true">{label}</span>}
        </span>
    );
};
