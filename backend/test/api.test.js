// API tests. They need MongoDB running, and use their own database, which is erased each time.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const jose = require('jose');

const TEST_DB = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/tasknest_test';

let privateKey;
let authServer;
let apiServer;

const listen = (server) => new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const urlOf = (server) => `http://127.0.0.1:${server.address().port}`;

const tokenFor = (name, { issuer = `${urlOf(authServer)}/auth/v1`, expires = '1h' } = {}) =>
    new jose.SignJWT({ email: `${name}@example.com`, user_metadata: { name } })
        .setProtectedHeader({ alg: 'ES256', kid: 'test' })
        .setSubject(name)
        .setIssuer(issuer)
        .setAudience('authenticated')
        .setExpirationTime(expires)
        .sign(privateKey);

const request = async (token, method, path, body) => {
    const response = await fetch(`${urlOf(apiServer)}/api${path}`, {
        method,
        headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
        body: body && JSON.stringify(body),
    });
    return { status: response.status, body: await response.json() };
};

// Logs a new person in: { call, id, team }
const person = async (name) => {
    const token = await tokenFor(name);
    const call = (...args) => request(token, ...args);
    const { body } = await call('GET', '/me');
    return { call, id: body.user._id, team: body.teams[0]._id };
};

const addProject = async (who, name) => (await who.call('POST', '/projects', { name, team: who.team })).body;
const addTask = async (who, project, fields) => (await who.call('POST', '/tasks', { project: project._id, ...fields })).body;
const join = async (admin, guest) => {
    const { body } = await admin.call('POST', `/teams/${admin.team}/invite`);
    return guest.call('POST', `/invites/${body.token}/accept`);
};

before(async () => {
    const databaseName = new URL(TEST_DB).pathname.slice(1);
    assert.match(databaseName, /test/, 'Refusing to erase a database without "test" in its name');
    await mongoose.connect(TEST_DB, { serverSelectionTimeoutMS: 3000 });
    await mongoose.connection.dropDatabase();

    // Stands in for Supabase, which publishes the keys that tokens are checked against
    const keys = await jose.generateKeyPair('ES256');
    privateKey = keys.privateKey;
    const publicKey = { ...(await jose.exportJWK(keys.publicKey)), kid: 'test', alg: 'ES256' };
    authServer = http.createServer((req, res) => {
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify({ keys: [publicKey] }));
    });
    await listen(authServer);
    process.env.SUPABASE_URL = urlOf(authServer);
    process.env.FRONTEND_URL = 'https://app.example/, https://other.example';

    apiServer = http.createServer(require('../app'));
    await Promise.all(Object.values(mongoose.models).map((model) => model.init())); // Unique indexes
    await listen(apiServer);
});

after(async () => {
    apiServer?.close();
    authServer?.close();
    if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
});

test('rejects missing, invalid, expired and foreign tokens', async () => {
    const tokens = [null, 'x.y.z', await tokenFor('eve', { expires: 1 }), await tokenFor('eve', { issuer: 'http://evil' })];
    for (const token of tokens) assert.equal((await request(token, 'GET', '/me')).status, 401);
});

test('sends security headers and lets only the frontend call it from a browser', async () => {
    const allowedFor = async (origin) => {
        const response = await fetch(`${urlOf(apiServer)}/api/me`, { headers: { origin } });
        assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
        assert.equal(response.headers.get('x-powered-by'), null);
        return response.headers.get('access-control-allow-origin');
    };
    assert.equal(await allowedFor('https://app.example'), 'https://app.example');
    assert.equal(await allowedFor('https://evil.example'), null);
});

test('slows down one account that sends too much, without affecting others', async () => {
    const [busy, calm] = [await person('busy'), await person('calm')];
    const statuses = [];
    for (let i = 0; i < 13; i++) {
        statuses.push(...(await Promise.all(Array.from({ length: 50 }, () => busy.call('GET', '/me')))).map((r) => r.status));
    }
    assert.equal(statuses.filter((s) => s === 200).length, 599); // One was used to log in
    assert.equal(statuses.filter((s) => s === 429).length, 51);
    assert.match((await busy.call('GET', '/me')).body.message, /Too many requests/);
    assert.equal((await calm.call('GET', '/me')).status, 200);
});

test('creates one team for a new user, even with parallel first requests', async () => {
    const token = await tokenFor('parallel');
    await Promise.all([1, 2, 3].map(() => request(token, 'GET', '/me')));
    const { body } = await request(token, 'GET', '/me');
    assert.equal(body.teams.length, 1);
    assert.equal(body.teams[0].role, 'admin');
});

test('numbers tasks within a project and finds them by short ID', async () => {
    const ann = await person('numbers');
    const project = await addProject(ann, 'Website');
    await addTask(ann, project, { name: 'One' });
    const second = await addTask(ann, project, { name: 'Two', status: 'inprogress' });
    assert.equal(second.key, `${project.key}-2`);
    assert.equal(second.status, 'inprogress');
    assert.equal((await ann.call('GET', `/tasks/${second.key.toLowerCase()}`)).body.name, 'Two');
});

test('projects created at the same moment get different IDs', async () => {
    const ann = await person('racer');
    const made = await Promise.all(Array.from({ length: 6 }, () => ann.call('POST', '/projects', { name: 'Racing', team: ann.team })));
    assert.deepEqual(made.map((r) => r.status), Array(6).fill(201));
    assert.equal(new Set(made.map((r) => r.body.key)).size, 6);
});

test('a task moved to another project gets a new ID, and the old one still finds it', async () => {
    const ann = await person('mover');
    const [from, to] = [await addProject(ann, 'From'), await addProject(ann, 'Target')];
    const task = await addTask(ann, from, { name: 'Wanderer' });
    const moved = (await ann.call('PUT', `/tasks/${task._id}`, { project: to._id })).body;
    assert.deepEqual([moved.key, moved.project.name], [`${to.key}-1`, 'Target']);
    for (const key of [task.key, moved.key]) assert.equal((await ann.call('GET', `/tasks/${key}`)).body._id, task._id);
    assert.equal((await addTask(ann, from, { name: 'Next' })).key, `${from.key}-2`); // Never reused
});

test('people can change their own name', async () => {
    const ann = await person('before');
    for (const name of ['', '  ', 'x'.repeat(61), { a: 1 }]) assert.equal((await ann.call('PUT', '/me', { name })).status, 400);
    assert.equal((await ann.call('PUT', '/me', { name: ' After ' })).body.user.name, 'After');
    assert.equal((await ann.call('GET', `/teams/${ann.team}`)).body.members[0].name, 'After');
});

test('partial updates leave other fields alone and reject bad values', async () => {
    const ann = await person('partial');
    const task = await addTask(ann, await addProject(ann, 'Partial'), { name: 'Keep me', priority: 'high' });
    const updated = (await ann.call('PUT', `/tasks/${task._id}`, { position: 1.5 })).body;
    assert.deepEqual([updated.name, updated.priority, updated.position], ['Keep me', 'high', 1.5]);
    assert.equal((await ann.call('PUT', `/tasks/${task._id}`, { status: 'nope' })).status, 400);
    assert.equal((await ann.call('PUT', `/tasks/${task._id}`, { position: 'first' })).status, 400);
});

test('statuses can be renamed, reordered, added and removed without losing tasks', async () => {
    const ann = await person('statuses');
    const { statuses } = (await ann.call('GET', '/me')).body.teams[0];
    assert.deepEqual(statuses.map((s) => s.name), ['Backlog', 'To do', 'In progress', 'In review', 'Done']);

    const project = await addProject(ann, 'Flow');
    const task = await addTask(ann, project, { name: 'Default status' });
    const inReview = await addTask(ann, project, { name: 'Review me', status: 'review' });
    assert.equal(task.status, 'todo');

    const save = (list, moves) => ann.call('PUT', `/teams/${ann.team}/statuses`, { statuses: list, moves });
    const [backlog, todo, active, review, done] = statuses;
    const changed = [{ ...todo, name: 'Next' }, backlog, active, { name: 'Testing', category: 'active' }, done];

    // "In review" is gone but still has a task
    assert.equal((await save(changed)).status, 400);
    assert.equal((await save(changed, { review: 'nowhere' })).status, 400);
    const saved = await save(changed, { review: 'inprogress' });
    assert.equal(saved.status, 200);
    assert.deepEqual(saved.body.statuses.map((s) => s.name), ['Next', 'Backlog', 'In progress', 'Testing', 'Done']);
    assert.equal(saved.body.statuses[0].key, 'todo');
    assert.equal((await ann.call('GET', `/tasks/${inReview._id}`)).body.status, 'inprogress');

    const { activity } = (await ann.call('GET', `/tasks/${inReview._id}/timeline`)).body;
    assert.deepEqual(activity.map((a) => [a.field, a.from, a.to]), [['status', 'In review', 'In progress']]);

    const testing = saved.body.statuses[3].key;
    assert.equal((await ann.call('PUT', `/tasks/${task._id}`, { status: testing })).body.status, testing);
    assert.equal((await ann.call('PUT', `/tasks/${task._id}`, { status: 'review' })).status, 400);

    const invalid = [
        [], [todo], [done], [todo, { ...active, name: 'to DO' }, done], [{ ...todo, name: ' ' }, done],
        [{ ...todo, category: 'x' }, done], 'text', Array.from({ length: 13 }, (_, i) => ({ name: `S${i}`, category: i ? 'todo' : 'done' })),
    ];
    for (const list of invalid) assert.equal((await save(list)).status, 400, JSON.stringify(list));
});

test('hides everything in a team from people outside it', async () => {
    const ann = await person('owner');
    const eve = await person('outsider');
    const project = await addProject(ann, 'Private');
    const task = await addTask(ann, project, { name: 'Secret' });

    const attempts = [
        ['GET', `/projects/${project._id}`], ['PUT', `/projects/${project._id}`, { name: 'x' }], ['DELETE', `/projects/${project._id}`],
        ['GET', `/tasks/${task.key}`], ['GET', `/tasks/${task._id}`], ['PUT', `/tasks/${task._id}`, { name: 'x' }], ['DELETE', `/tasks/${task._id}`],
        ['GET', `/teams/${ann.team}`], ['PUT', `/teams/${ann.team}`, { name: 'x' }], ['DELETE', `/teams/${ann.team}`],
        ['PUT', `/teams/${ann.team}/statuses`, { statuses: [] }], ['POST', `/teams/${ann.team}/invite`], ['DELETE', `/teams/${ann.team}/members/${ann.id}`],
    ];
    for (const attempt of attempts) assert.equal((await eve.call(...attempt)).status, 404, attempt.slice(0, 2).join(' '));

    for (const path of ['/tasks/all-tasks', `/tasks/all-tasks?team=${ann.team}`, `/tasks/project/${project._id}`, '/projects', '/projects?team[$ne]=x']) {
        assert.deepEqual((await eve.call('GET', path)).body, [], path);
    }

    const own = await addTask(eve, await addProject(eve, 'Own'), { name: 'Mine' });
    assert.equal((await eve.call('POST', '/tasks', { name: 'x', project: project._id })).status, 400);
    assert.equal((await eve.call('POST', '/projects', { name: 'x', team: ann.team })).status, 400);
    assert.equal((await eve.call('PUT', `/tasks/${own._id}`, { project: project._id })).status, 400);
    assert.equal((await ann.call('PUT', `/tasks/${task._id}`, { assignee: eve.id })).status, 400);
});

test('invited members can work but not administer', async () => {
    const ann = await person('admin');
    const bob = await person('member');
    const project = await addProject(ann, 'Shared');

    assert.equal((await bob.call('POST', '/invites/wrong/accept')).status, 404);
    assert.equal((await join(ann, bob)).body.role, 'member');
    await join(ann, bob); // Joining twice changes nothing
    assert.equal((await ann.call('GET', `/teams/${ann.team}`)).body.members.length, 2);

    assert.equal((await bob.call('PUT', `/projects/${project._id}`, { name: 'Renamed' })).body.name, 'Renamed');
    const forbidden = [
        ['DELETE', `/projects/${project._id}`], ['DELETE', `/teams/${ann.team}`], ['PUT', `/teams/${ann.team}`, { name: 'x' }],
        ['POST', `/teams/${ann.team}/invite`], ['PUT', `/teams/${ann.team}/members/${bob.id}`, { role: 'admin' }],
        ['DELETE', `/teams/${ann.team}/members/${ann.id}`], ['PUT', `/teams/${ann.team}/statuses`, { statuses: [] }],
    ];
    for (const attempt of forbidden) assert.equal((await bob.call(...attempt)).status, 403, attempt.slice(0, 2).join(' '));
});

test('removing a member unassigns their tasks, and the last admin must stay', async () => {
    const ann = await person('remover');
    const bob = await person('removed');
    await join(ann, bob);
    const task = await addTask(ann, await addProject(ann, 'Handover'), { name: 'Job', assignee: bob.id });
    assert.equal((await bob.call('GET', `/tasks/mine?team=${ann.team}`)).body.length, 1);

    assert.equal((await ann.call('DELETE', `/teams/${ann.team}/members/${ann.id}`)).status, 400);
    assert.equal((await ann.call('PUT', `/teams/${ann.team}/members/${ann.id}`, { role: 'member' })).status, 400);
    assert.equal((await ann.call('DELETE', `/teams/${ann.team}/members/${bob.id}`)).status, 200);
    assert.equal((await ann.call('GET', `/tasks/${task._id}`)).body.assignee, null);
    assert.equal((await bob.call('GET', `/tasks/${task._id}`)).status, 404);
});

const doc = (...content) => ({ type: 'doc', content: [{ type: 'paragraph', content }] });
const text = (value) => ({ type: 'text', text: value });
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

const upload = async (name, taskId, data, contentType = 'image/png') => {
    const response = await fetch(`${urlOf(apiServer)}/api/tasks/${taskId}/images`, {
        method: 'POST',
        headers: { 'content-type': contentType, authorization: `Bearer ${await tokenFor(name)}` },
        body: data,
    });
    return { status: response.status, body: await response.json() };
};
const download = async (name, imageId) =>
    fetch(`${urlOf(apiServer)}/api/images/${imageId}`, { headers: { authorization: `Bearer ${await tokenFor(name)}` } });

test('rich descriptions keep a plain text copy for search', async () => {
    const ann = await person('writer');
    const task = await addTask(ann, await addProject(ann, 'Rich'), { name: 'Doc', description: 'plain' });
    const descriptionDoc = doc(text('Hello '), { type: 'mention', attrs: { id: ann.id, label: 'Ann' } });
    const update = (body) => ann.call('PUT', `/tasks/${task._id}`, body);

    const updated = (await update({ descriptionDoc })).body;
    assert.equal(updated.description, 'Hello @Ann');
    assert.deepEqual(updated.descriptionDoc, descriptionDoc);
    assert.equal((await update({ priority: 'high' })).body.description, 'Hello @Ann');

    let deep = text('x');
    for (let i = 0; i < 60; i++) deep = { type: 'blockquote', content: [deep] };
    for (const bad of ['text', { type: 'x' }, doc(deep), doc(text('x'.repeat(200001)))]) {
        assert.equal((await update({ descriptionDoc: bad })).status, 400);
    }
    assert.equal((await update({ description: 'plain again' })).body.descriptionDoc, undefined);
});

test('records who changed what, in words', async () => {
    const ann = await person('historian');
    const task = await addTask(ann, await addProject(ann, 'History'), { name: 'Old' });
    const update = (body) => ann.call('PUT', `/tasks/${task._id}`, body);
    await update({ status: 'review', assignee: ann.id });
    await update({ status: 'review', position: 5 }); // Nothing worth recording
    await update({ name: 'New', assignee: null, descriptionDoc: doc(text('Hi')) });

    const { activity } = (await ann.call('GET', `/tasks/${task._id}/timeline`)).body;
    const changes = activity.map((a) => [a.actor.name, a.field, a.from, a.to].join('|')).sort();
    assert.deepEqual(changes, [
        'historian|assignee|historian|', 'historian|assignee||historian', 'historian|description||',
        'historian|name|Old|New', 'historian|status|To do|In review',
    ]);
});

test('adding images right after creating a task is not an edit in its history', async () => {
    const [ann, bob] = [await person('f-ann'), await person('f-bob')];
    await join(ann, bob);
    const task = await addTask(ann, await addProject(ann, 'Finish'), { name: 'T', descriptionDoc: doc(text('Look')) });
    const finish = (who, words) => who.call('PUT', `/tasks/${task._id}`, { descriptionDoc: doc(text(words)), finishesCreation: true });
    const history = async () => (await ann.call('GET', `/tasks/${task._id}/timeline`)).body.activity.map((a) => a.field);
    assert.equal((await finish(ann, 'Look here')).body.description, 'Look here');
    assert.deepEqual(await history(), []);
    await finish(bob, 'Changed by someone else');
    assert.deepEqual(await history(), ['description']);
});

test('comments: authors edit, authors and admins delete, outsiders see nothing', async () => {
    const [ann, bob, eve] = [await person('c-admin'), await person('c-member'), await person('c-outsider')];
    await join(ann, bob);
    const task = await addTask(ann, await addProject(ann, 'Talk'), { name: 'Talk' });
    const path = `/tasks/${task._id}/comments`;

    const mention = (who) => ({ type: 'mention', attrs: { id: who.id, label: 'x' } });
    const first = (await ann.call('POST', path, { body: doc(text('Hi '), mention(bob), mention(eve)) })).body;
    assert.deepEqual(first.mentions, [bob.id]); // Eve isn't in the team
    const second = (await bob.call('POST', path, { body: doc(text('Hello')) })).body;
    assert.equal((await ann.call('POST', path, { body: doc(text('  ')) })).status, 400);
    assert.equal((await ann.call('POST', path, {})).status, 400);

    assert.equal((await ann.call('GET', `/tasks/all-tasks?team=${ann.team}`)).body[0].commentCount, 2);
    assert.equal((await ann.call('PUT', `/comments/${second._id}`, { body: doc(text('x')) })).status, 403);
    assert.equal((await bob.call('DELETE', `/comments/${first._id}`)).status, 403);
    assert.ok((await bob.call('PUT', `/comments/${second._id}`, { body: doc(text('Edited')) })).body.editedAt);

    for (const attempt of [
        ['GET', `/tasks/${task._id}/timeline`], ['POST', path, { body: doc(text('x')) }],
        ['PUT', `/comments/${first._id}`, { body: doc(text('x')) }], ['DELETE', `/comments/${first._id}`],
    ]) assert.equal((await eve.call(...attempt)).status, 404, attempt[0]);

    assert.equal((await ann.call('DELETE', `/comments/${second._id}`)).status, 200);
    assert.equal((await ann.call('GET', `/tasks/${task._id}/timeline`)).body.comments.length, 1);
});

test('images: real images only, private to the team, deleted with the task', async () => {
    const ann = await person('i-owner');
    await person('i-outsider');
    const task = await addTask(ann, await addProject(ann, 'Pictures'), { name: 'Pic' });

    const image = await upload('i-owner', task._id, PNG);
    assert.equal(image.status, 201);
    const response = await download('i-owner', image.body._id);
    assert.equal(response.headers.get('content-type'), 'image/png');
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), PNG);

    assert.equal((await upload('i-owner', task._id, Buffer.from('<svg onload="x()"/>'), 'image/svg+xml')).status, 400);
    assert.equal((await upload('i-owner', task._id, Buffer.from('<script>'))).status, 400);
    assert.equal((await upload('i-owner', task._id, Buffer.concat([PNG, Buffer.alloc(5.1 * 1024 * 1024)]))).status, 413);
    assert.equal((await upload('i-outsider', task._id, PNG)).status, 404);
    assert.equal((await download('i-outsider', image.body._id)).status, 404);

    await ann.call('POST', `/tasks/${task._id}/comments`, { body: doc(text('x')) });
    await ann.call('PUT', `/tasks/${task._id}`, { name: 'Renamed' });
    await ann.call('DELETE', `/tasks/${task._id}`);
    for (const name of ['Attachment', 'Comment', 'Activity', 'Notification']) {
        assert.equal(await mongoose.model(name).countDocuments({ task: task._id }), 0, name);
    }
});

const inbox = async (who, endOfDay = new Date(Date.now() + 3600e3)) => {
    const { body } = await who.call('GET', `/notifications?endOfDay=${endOfDay.toISOString()}`);
    return { ...body, summary: body.items.map((n) => [n.type, n.actor?.name ?? null, n.task.name].join('|')).reverse() };
};

test('notifies the right people once, and never about their own actions', async () => {
    const [ann, bob, cat, eve] = [await person('n-ann'), await person('n-bob'), await person('n-cat'), await person('n-eve')];
    await join(ann, bob);
    await join(ann, cat);
    const project = await addProject(ann, 'Notify');
    const mention = (who) => ({ type: 'mention', attrs: { id: who.id, label: 'x' } });

    const task = await addTask(ann, project, { name: 'T', assignee: bob.id });
    await ann.call('PUT', `/tasks/${task._id}`, { priority: 'high', assignee: bob.id }); // Same assignee
    await ann.call('PUT', `/tasks/${task._id}`, { descriptionDoc: doc(mention(cat), mention(ann), mention(eve)) });
    await ann.call('PUT', `/tasks/${task._id}`, { descriptionDoc: doc(mention(cat), text(' again')) });
    const path = `/tasks/${task._id}/comments`;
    const comment = (await cat.call('POST', path, { body: doc(text('Hi '), mention(bob)) })).body;
    await cat.call('PUT', `/comments/${comment._id}`, { body: doc(text('Hey '), mention(bob)) });
    await bob.call('POST', path, { body: doc(text('Ok')) });

    assert.deepEqual((await inbox(bob)).summary, ['assigned|n-ann|T', 'mentioned|n-cat|T']);
    assert.deepEqual((await inbox(cat)).summary, ['mentioned|n-ann|T', 'commented|n-bob|T']);
    assert.deepEqual((await inbox(ann)).summary, ['commented|n-cat|T', 'commented|n-bob|T']);
    assert.deepEqual((await inbox(eve)).summary, []);

    // Reading: one, by task, all, and never someone else's
    const [newest] = (await inbox(bob)).items;
    await ann.call('POST', '/notifications/read', { id: newest._id });
    assert.equal((await inbox(bob)).unread, 2);
    await bob.call('POST', '/notifications/read', { id: newest._id });
    assert.equal((await inbox(bob)).unread, 1);
    await bob.call('POST', '/notifications/read', { task: task._id });
    assert.equal((await inbox(bob)).unread, 0);
    assert.equal((await bob.call('POST', '/notifications/read', {})).status, 400);
    assert.equal((await inbox(ann)).unread, 2);
    await ann.call('POST', '/notifications/read', { all: true });
    assert.equal((await inbox(ann)).unread, 0);

    // Deleted comments and former members
    await cat.call('DELETE', `/comments/${comment._id}`);
    assert.deepEqual((await inbox(bob)).summary, ['assigned|n-ann|T']);
    await ann.call('DELETE', `/teams/${ann.team}/members/${bob.id}`);
    assert.deepEqual((await inbox(bob)).summary, []);
    const { activity } = (await ann.call('GET', `/tasks/${task._id}/timeline`)).body;
    assert.deepEqual([activity.at(-1).field, activity.at(-1).from, activity.at(-1).to], ['assignee', 'n-bob', null]);
});

test('labels: anyone adds, admins change, and deleting takes them off tasks', async () => {
    const [ann, bob, eve] = [await person('l-ann'), await person('l-bob'), await person('l-eve')];
    await join(ann, bob);
    const path = `/teams/${ann.team}/labels`;
    const bug = (await bob.call('POST', path, { name: ' Bug ' })).body;
    const idea = (await ann.call('POST', path, { name: 'Idea' })).body;
    assert.equal(bug.name, 'Bug');
    assert.notEqual(bug.color, idea.color);
    for (const name of ['bug', '', 'x'.repeat(31), { a: 1 }]) assert.equal((await ann.call('POST', path, { name })).status, 400);
    assert.equal((await eve.call('POST', path, { name: 'Mine' })).status, 404);
    assert.equal((await bob.call('PUT', `${path}/${bug.key}`, { name: 'No' })).status, 403);
    assert.equal((await bob.call('DELETE', `${path}/${bug.key}`)).status, 403);
    assert.equal((await ann.call('PUT', `${path}/${bug.key}`, { color: 'plaid' })).status, 400);
    assert.equal((await ann.call('PUT', `${path}/${bug.key}`, { name: 'idea' })).status, 400);
    assert.deepEqual((await ann.call('PUT', `${path}/${bug.key}`, { name: 'Defect', color: 'pink' })).body, { key: bug.key, name: 'Defect', color: 'pink' });

    const task = await addTask(ann, await addProject(ann, 'Labels'), { name: 'T', labels: [bug.key, 'gone', bug.key] });
    assert.deepEqual(task.labels, [bug.key]);
    await ann.call('PUT', `/tasks/${task._id}`, { labels: [idea.key] });
    await ann.call('PUT', `/tasks/${task._id}`, { priority: 'high' });
    assert.equal((await ann.call('DELETE', `${path}/${idea.key}`)).status, 200);
    assert.deepEqual((await ann.call('GET', `/tasks/${task._id}`)).body.labels, []);
    assert.deepEqual((await ann.call('GET', '/me')).body.teams[0].labels.map((l) => l.name), ['Defect']);
    const { activity } = (await ann.call('GET', `/tasks/${task._id}/timeline`)).body;
    assert.deepEqual(activity.filter((a) => a.field === 'labels').map((a) => [a.from, a.to]), [['Defect', 'Idea'], ['Idea', null]]);
});

test('subtasks: one level, same project, counted and deleted with the parent', async () => {
    const [ann, eve] = [await person('s-ann'), await person('s-eve')];
    const project = await addProject(ann, 'Subtasks');
    const other = await addProject(ann, 'Elsewhere');
    const parent = await addTask(ann, project, { name: 'Parent' });
    const one = await addTask(ann, other, { name: 'One', parent: parent._id, status: 'done' }); // The parent decides the project
    await addTask(ann, project, { name: 'Two', parent: parent._id });
    assert.equal(one.project._id, project._id);
    assert.equal(one.parent.key, parent.key);
    assert.equal((await ann.call('POST', '/tasks', { name: 'Deep', parent: one._id })).status, 400);
    const evesProject = await addProject(eve, 'Eve');
    assert.equal((await eve.call('POST', '/tasks', { name: 'Sneaky', project: evesProject._id, parent: parent._id })).status, 400);
    for (const task of [parent, one]) assert.equal((await ann.call('PUT', `/tasks/${task._id}`, { project: other._id })).status, 400);

    const list = (await ann.call('GET', `/tasks/project/${project._id}`)).body;
    const card = list.find((t) => t._id === parent._id);
    assert.deepEqual([list.length, card.subtaskCount, card.subtasksDone], [3, 2, 1]);
    assert.deepEqual((await ann.call('GET', `/tasks/${parent.key}`)).body.subtasks.map((t) => t.name), ['One', 'Two']);

    await ann.call('DELETE', `/tasks/${one._id}`);
    const { activity } = (await ann.call('GET', `/tasks/${parent._id}/timeline`)).body;
    assert.deepEqual(activity.map((a) => [a.field, a.from, a.to]), [
        ['subtask', null, `${one.key} One`], ['subtask', null, `${project.key}-3 Two`], ['subtask', `${one.key} One`, null],
    ]);
    await ann.call('DELETE', `/tasks/${parent._id}`);
    assert.deepEqual((await ann.call('GET', `/tasks/project/${project._id}`)).body, []);
});

test('blockers: within the team, never in a loop, and lifted when finished or deleted', async () => {
    const [ann, eve] = [await person('b-ann'), await person('b-eve')];
    const project = await addProject(ann, 'Blockers');
    const [a, b, c] = [await addTask(ann, project, { name: 'A' }), await addTask(ann, await addProject(ann, 'Other'), { name: 'B' }), await addTask(ann, project, { name: 'C' })];
    const secret = await addTask(eve, await addProject(eve, 'Secret'), { name: 'Secret' });
    const block = (task, ...by) => ann.call('PUT', `/tasks/${task._id}`, { blockedBy: by.map((t) => t._id) });
    const isBlocked = async (task) => (await ann.call('GET', '/tasks/all-tasks')).body.find((t) => t._id === task._id).blocked;

    assert.deepEqual((await block(a, b, secret)).body.blockedBy.map((t) => t.name), ['B']); // Nothing leaks from other teams
    assert.equal((await block(b, c)).status, 200);
    assert.equal((await block(c, a)).status, 400);
    assert.equal((await block(a, a)).status, 400);
    assert.equal((await ann.call('PUT', `/tasks/${a._id}`, { blockedBy: ['nope'] })).status, 400);
    assert.deepEqual((await ann.call('GET', `/tasks/${b._id}`)).body.blocking.map((t) => t.name), ['A']);

    assert.equal(await isBlocked(a), true);
    await ann.call('PUT', `/tasks/${b._id}`, { status: 'done' });
    assert.equal(await isBlocked(a), false);
    assert.equal(await isBlocked(b), true);
    await ann.call('DELETE', `/tasks/${c._id}`);
    assert.equal(await isBlocked(b), false);
    const { activity } = (await ann.call('GET', `/tasks/${a._id}/timeline`)).body;
    assert.deepEqual(activity.map((x) => [x.field, x.from, x.to]), [['blockedBy', null, `${b.key} B`]]);
});

test('notifications can be marked unread, cleared and brought back, one at a time', async () => {
    const [ann, bob] = [await person('c-ann'), await person('c-bob')];
    await join(ann, bob);
    const project = await addProject(ann, 'Clear');
    const yesterday = new Date(Date.now() - 24 * 3600e3).toISOString();
    const task = await addTask(ann, project, { name: 'T', assignee: bob.id, dueDate: yesterday });
    await ann.call('POST', `/tasks/${task._id}/comments`, { body: doc(text('word '.repeat(60))) });
    const post = (who, path, body) => who.call('POST', `/notifications/${path}`, body);
    const find = async (type) => (await inbox(bob)).items.find((n) => n.type === type);
    const types = async () => (await inbox(bob)).items.map((n) => n.type).sort();

    const comment = await find('commented');
    assert.ok(comment.excerpt.startsWith('word word') && comment.excerpt.endsWith('…') && comment.excerpt.length <= 161);
    assert.equal(typeof comment.comment, 'string'); // Only the ID, not the whole comment

    await post(bob, 'read', { id: comment._id });
    assert.equal((await inbox(bob)).unread, 2);
    await post(ann, 'read', { id: comment._id, unread: true }); // Not hers
    assert.equal((await inbox(bob)).unread, 2);
    await post(bob, 'read', { id: comment._id, unread: true });
    assert.equal((await inbox(bob)).unread, 3);

    // A cleared reminder doesn't come back by itself, and an unread one stops counting
    const due = await find('due');
    assert.deepEqual((await post(ann, 'clear', { id: due._id })).body.ids, []);
    assert.deepEqual((await post(bob, 'clear', { id: due._id })).body.ids, [due._id]);
    assert.deepEqual(await types(), ['assigned', 'commented']);
    assert.equal((await inbox(bob)).unread, 2);

    await post(bob, 'read', { id: comment._id });
    const { ids } = (await post(bob, 'clear', { read: true })).body;
    assert.deepEqual(ids, [comment._id]);
    assert.deepEqual(await types(), ['assigned']);
    await post(ann, 'restore', { ids });
    assert.deepEqual(await types(), ['assigned']);
    await post(bob, 'restore', { ids: [...ids, due._id] });
    assert.deepEqual(await types(), ['assigned', 'commented', 'due']);
    for (const [path, body] of [['clear', {}], ['restore', {}], ['read', { all: true, unread: true }]]) {
        assert.equal((await post(bob, path, body)).status, 400);
    }
});

test('due reminders appear once, and go away when no longer true', async () => {
    const ann = await person('due');
    const project = await addProject(ann, 'Due');
    const yesterday = new Date(Date.now() - 24 * 3600e3).toISOString();
    const nextWeek = new Date(Date.now() + 7 * 24 * 3600e3).toISOString();
    const late = await addTask(ann, project, { name: 'Late', assignee: ann.id, dueDate: yesterday });
    await addTask(ann, project, { name: 'Later', assignee: ann.id, dueDate: nextWeek });
    await addTask(ann, project, { name: 'Finished', assignee: ann.id, dueDate: yesterday, status: 'done' });
    await addTask(ann, project, { name: 'Nobody', dueDate: yesterday });

    await Promise.all([inbox(ann), inbox(ann), inbox(ann)]);
    assert.deepEqual((await inbox(ann)).summary, ['due||Late']);
    await ann.call('POST', '/notifications/read', { all: true });
    assert.equal((await inbox(ann)).unread, 0); // Not raised again
    assert.deepEqual((await inbox(ann, new Date(Date.now() + 30 * 24 * 3600e3))).summary, ['due||Late']); // Unlikely clock ignored

    await ann.call('PUT', `/tasks/${late._id}`, { status: 'done' });
    assert.deepEqual((await inbox(ann)).summary, []);
});

test('deleting a project or team deletes what is inside it, and nothing else', async () => {
    const Task = mongoose.model('Task');
    const Project = mongoose.model('Project');
    const ann = await person('deleter');
    const kept = await person('bystander');
    const keptTask = await addTask(kept, await addProject(kept, 'Kept'), { name: 'Kept' });

    const first = await addProject(ann, 'First');
    const second = await addProject(ann, 'Second');
    await addTask(ann, first, { name: 'a' });
    await addTask(ann, second, { name: 'b' });

    assert.equal((await ann.call('DELETE', `/projects/${first._id}`)).status, 200);
    assert.equal(await Task.countDocuments({ project: first._id }), 0);
    assert.equal(await Task.countDocuments({ project: second._id }), 1);

    assert.equal((await ann.call('DELETE', `/teams/${ann.team}`)).status, 200);
    assert.equal(await Task.countDocuments({ project: second._id }), 0);
    assert.equal(await Project.countDocuments({ team: ann.team }), 0);
    assert.deepEqual((await ann.call('GET', '/me')).body.teams, []);
    assert.equal((await kept.call('GET', `/tasks/${keptTask._id}`)).status, 200);
});
