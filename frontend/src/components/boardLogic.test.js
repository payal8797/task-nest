import dayjs from 'dayjs';
import { SORTS, groupForHome, isOldNews, isOverdue, matches, positionBetween } from './boardLogic';
import { describeDue, withStatus } from './taskOptions';

const dueIn = (days, fields) => ({
    name: 'Task', priority: 'low',
    dueDate: dayjs().add(days, 'day').hour(12).toISOString(),
    ...fields,
});

test('due filters', () => {
    const found = (due) => [-1, 0, 6, 7].filter((days) => matches(dueIn(days), { due }));
    expect(found('overdue')).toEqual([-1]);
    expect(found('today')).toEqual([0]);
    expect(found('week')).toEqual([0, 6]);
    expect(found('none')).toEqual([]);
    expect(matches({ name: 'No date' }, { due: 'none' })).toBe(true);
});

test('finished tasks are never overdue', () => {
    expect(isOverdue(dueIn(-3))).toBe(true);
    expect(isOverdue(dueIn(-3, { done: true }))).toBe(false);
});

test('search, label and assignee filters', () => {
    const task = { key: 'WEBS-3', name: 'Write copy', description: 'Headline', assignee: { _id: 'a' } };
    expect(matches(task, { text: ' webs-3 ' })).toBe(true);
    expect(matches(task, { text: 'headline' })).toBe(true);
    expect(matches(task, { text: 'nope' })).toBe(false);
    expect(matches(task, { assignee: 'unassigned' })).toBe(false);
    expect(matches({ ...task, labels: ['x', 'y'] }, { label: 'y' })).toBe(true);
    expect(matches(task, { label: 'y' })).toBe(false);
    expect(matches({ ...task, assignee: null }, { assignee: 'unassigned' })).toBe(true);
});

test('a moved task lands between its new neighbours, or at either end', () => {
    const [a, b] = [
        { name: 'a', createdAt: '2026-05-01T10:00:00Z' },
        { name: 'b', createdAt: '2026-05-01T10:00:01Z' },
    ];
    const order = (position) => [a, b, { name: 'x', position }].sort(SORTS.manual.compare).map((t) => t.name).join('');
    expect(order(positionBetween(a, b))).toBe('axb');
    expect(order(positionBetween(undefined, a))).toBe('xab');
    expect(order(positionBetween(b, undefined))).toBe('abx');
});

test('due dates read naturally', () => {
    const text = (days, fields) => describeDue(dueIn(days, fields)).text;
    expect([text(-2), text(-1), text(0), text(1)]).toEqual(['2 days late', '1 day late', 'Today', 'Tomorrow']);
    expect(text(-2, { done: true })).not.toMatch(/late/);
});

test('a status is finished by its type, not its name', () => {
    const statuses = [
        { key: 'a', name: 'Ideas', category: 'backlog' },
        { key: 'b', name: 'Next', category: 'todo' },
        { key: 'c', name: 'Shipped', category: 'done' },
    ];
    expect(withStatus({ status: 'c' }, statuses).done).toBe(true);
    expect(withStatus({ status: 'a' }, statuses).done).toBe(false);
    expect(withStatus({ status: 'removed' }, statuses)).toMatchObject({ status: 'b', done: false });
});

test('blocked filter leaves out finished tasks', () => {
    expect(matches({ name: 'a', blocked: true }, { blocked: 'yes' })).toBe(true);
    expect(matches({ name: 'a', blocked: true, done: true }, { blocked: 'yes' })).toBe(false);
    expect(matches({ name: 'a', blocked: false }, { blocked: 'yes' })).toBe(false);
});

test('only tasks finished a while ago leave the board', () => {
    const changed = (days, done) => ({ done, statusChangedAt: dayjs().subtract(days, 'day').toISOString() });
    expect([changed(13, true), changed(15, true), changed(15, false)].map(isOldNews)).toEqual([false, true, false]);
});

test('home groups: each task once, most pressing first, nothing finished', () => {
    const task = (name, days, fields) => ({ ...(days === null ? {} : dueIn(days)), name, ...fields });
    const tasks = [
        task('week', 3), task('started', null, { active: true }), task('late', -1, { active: true }), task('today', 0),
        task('done', -1, { done: true }), task('far', 30), task('someday', null),
    ];
    const groups = groupForHome(tasks, (t) => Boolean(t.active));
    expect(groups.map((g) => [g.title, ...g.tasks.map((t) => t.name)])).toEqual([
        ['Late', 'late'], ['Due today', 'today'], ['In progress', 'started'], ['Coming up', 'week'],
    ]);
});
