const crypto = require('crypto');

// Names of the colours; the frontend decides how they look
const LABEL_COLORS = ['teal', 'coral', 'yellow', 'indigo', 'green', 'pink', 'blue', 'sand'];
const MAX_LABELS = 50;

// Checks a label from a request against the team's other labels.
// Returns { label } or { problem }.
const parseLabel = (input, others, key = crypto.randomBytes(6).toString('hex')) => {
    const name = typeof input.name === 'string' ? input.name.trim() : '';
    if (!name || name.length > 30) return { problem: 'A label needs a name of up to 30 characters' };
    if (others.some((l) => l.name.toLowerCase() === name.toLowerCase())) {
        return { problem: `There is already a label called "${name}"` };
    }
    if (others.length >= MAX_LABELS) return { problem: `A team can have up to ${MAX_LABELS} labels` };

    // Without a choice, take the colour used least so far
    const uses = (color) => others.filter((l) => l.color === color).length;
    const color = input.color ?? [...LABEL_COLORS].sort((a, b) => uses(a) - uses(b))[0];
    if (!LABEL_COLORS.includes(color)) return { problem: 'Choose one of the label colours' };
    return { label: { key, name, color } };
};

module.exports = { LABEL_COLORS, parseLabel };
