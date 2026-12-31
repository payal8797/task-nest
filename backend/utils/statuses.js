const crypto = require('crypto');

// What a status means to the app, whatever the team calls it.
// Tasks in a "done" status are finished, so they are never overdue.
const CATEGORIES = ['backlog', 'todo', 'active', 'done'];
const MAX_STATUSES = 12;

const DEFAULT_STATUSES = [
    { key: 'backlog', name: 'Backlog', category: 'backlog' },
    { key: 'todo', name: 'To do', category: 'todo' },
    { key: 'inprogress', name: 'In progress', category: 'active' },
    { key: 'review', name: 'In review', category: 'active' },
    { key: 'done', name: 'Done', category: 'done' },
];

// Where new tasks start unless told otherwise
const initialStatus = (statuses) => (statuses.find((s) => s.category === 'todo') || statuses[0]).key;

// Checks a new list of statuses from a request. Known statuses keep their key, so their
// tasks stay put after a rename; new ones are given a key.
// Returns { statuses } or { problem }.
const parseStatuses = (input, existing) => {
    if (!Array.isArray(input) || input.length > MAX_STATUSES) {
        return { problem: `A team can have up to ${MAX_STATUSES} statuses` };
    }
    const known = new Set(existing.map((s) => s.key));
    const names = new Set();
    const statuses = [];

    for (const item of input) {
        const name = typeof item?.name === 'string' ? item.name.trim() : '';
        if (!name || name.length > 30) return { problem: 'Each status needs a name of up to 30 characters' };
        if (names.has(name.toLowerCase())) return { problem: `There are two statuses called "${name}"` };
        if (!CATEGORIES.includes(item.category)) return { problem: `Choose a type for "${name}"` };
        names.add(name.toLowerCase());

        const isKnown = known.delete(item.key); // Deleting means a repeated key counts as new
        statuses.push({
            key: isKnown ? item.key : crypto.randomBytes(6).toString('hex'),
            name,
            category: item.category,
        });
    }

    if (!statuses.some((s) => s.category === 'done') || statuses.every((s) => s.category === 'done')) {
        return { problem: 'You need at least one finished status and one unfinished status' };
    }
    return { statuses };
};

module.exports = { CATEGORIES, DEFAULT_STATUSES, initialStatus, parseStatuses };
