// Fills the app with demo data for local testing.
//
//   npm run seed                    add demo data (replaces any earlier demo data)
//   npm run seed -- you@email.com   choose the account, if there is more than one
//   npm run seed:clean              remove the demo data
//
// Demo teammates exist only in MongoDB, so nobody can log in as them.
const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const User = require('../models/User');
const Team = require('../models/Team');
const Project = require('../models/Project');
const Task = require('../models/Task');
const Comment = require('../models/Comment');
const { recordForAll } = require('../utils/activity');
const { notify } = require('../utils/notify');
const deleteTasks = require('../utils/deleteTasks');
const { generateProjectKey, nextTaskKey } = require('../utils/keys');
const { DEFAULT_STATUSES } = require('../utils/statuses');

dotenv.config({ path: ['.env.local', '.env'].map((f) => path.join(__dirname, '..', f)) });

const DEMO_ID = /^demo-/;
// Demo labels are found again by their keys: [key, name, colour, tasks that have it]
const LABELS = [
    ['demo-design', 'Design', 'indigo', ['Pick typefaces and colours', 'Design the pricing page', 'Check colour contrast']],
    ['demo-content', 'Content', 'yellow', ['Write homepage copy', 'Write the app store description', 'Collect ideas for the blog']],
    ['demo-customer', 'Customer request', 'pink', ['Export fails for files over 10 MB', 'Search ignores accented letters', 'Add offline mode']],
    ['demo-performance', 'Performance', 'green', ['Compress hero images', 'Fix slow start on older phones']],
];
// Task: [[subtask, status, assignee]]
const SUBTASKS = {
    'Fix slow start on older phones': [
        ['Measure what takes longest', 'done', 'me'],
        ['Load the task list later', 'inprogress', 'omar'],
        ['Shrink the start-up images', 'todo', null],
    ],
};
// Task: tasks it waits for
const BLOCKERS = {
    'Submit for app review': ['Fix slow start on older phones', 'Write the app store description'],
    'Plan launch announcement': ['Write homepage copy'],
};
const PEOPLE = { maya: 'Maya Chen', omar: 'Omar Haddad', lena: 'Lena Fischer', ravi: 'Ravi Patel' };

// Tasks: [name, status, priority, due in days (null: no date), assignee ('me', a teammate or null), description]
const MY_PROJECTS = [
    {
        name: 'Website Redesign', icon: 'HomeOutlined', fav: true,
        description: 'New marketing site, launching this quarter.',
        tasks: [
            ['Agree on the sitemap', 'done', 'high', -20, 'me', 'Final version signed off by marketing.'],
            ['Pick typefaces and colours', 'done', 'medium', -14, 'lena', ''],
            ['Write homepage copy', 'inprogress', 'high', 0, 'me', 'Headline, three benefits and a customer quote. Keep it under 150 words.'],
            ['Design the pricing page', 'review', 'medium', 2, 'lena', 'Show monthly and yearly prices with a toggle.'],
            ['Build the responsive navigation', 'todo', 'high', 4, 'omar', 'Collapses to a menu button below 768px.'],
            ['Compress hero images', 'todo', 'low', 9, null, ''],
            ['Set up redirects from old URLs', 'todo', 'high', -3, 'ravi', 'Export the top 200 pages from analytics first.'],
            ['Check colour contrast', 'todo', 'medium', 12, 'maya', 'All text should meet WCAG AA.'],
            ['Plan launch announcement', 'backlog', 'low', 30, 'me', ''],
            ['Collect ideas for the blog', 'backlog', 'low', null, null, 'No deadline. Add ideas as they come up.'],
        ],
    },
    {
        name: 'Mobile App', icon: 'ThunderboltOutlined', fav: true,
        description: 'First release for iOS and Android.',
        tasks: [
            ['Set up the project and CI', 'done', 'high', -25, 'omar', ''],
            ['Build the login screen', 'done', 'high', -10, 'me', 'Email and password only for now.'],
            ['Add offline mode', 'inprogress', 'high', 6, 'omar', 'Queue changes locally and sync when the connection returns.'],
            ['Send push notifications', 'todo', 'medium', 14, 'ravi', 'Due today and newly assigned tasks.'],
            ['Test on small screens', 'todo', 'medium', 0, 'maya', ''],
            ['Write the app store description', 'backlog', 'low', 21, 'lena', ''],
            ['Fix slow start on older phones', 'inprogress', 'high', -2, 'me', 'Takes about 6 seconds on a 2019 device. Aim for under 2.'],
            ['Submit for app review', 'todo', 'high', 45, 'me', ''],
        ],
    },
    {
        name: 'Bug Fixes', icon: 'BugOutlined', fav: false,
        description: 'Problems reported by customers.',
        tasks: [
            ['Export fails for files over 10 MB', 'review', 'high', -1, 'ravi', 'Works at 9 MB and times out at 11 MB.'],
            ['Wrong date shown in some time zones', 'todo', 'high', 0, 'me', 'Reported by users west of UTC.'],
            ['Typo on the billing page', 'done', 'low', -5, 'maya', ''],
            ['Search ignores accented letters', 'todo', 'medium', 3, 'omar', 'Searching "cafe" should also find "café".'],
            ['Password reset email arrives twice', 'todo', 'medium', -7, null, ''],
            ['A task with a deliberately long name, to check that cards and the task page wrap text properly instead of overflowing', 'todo', 'low', 8, 'me', 'Long description to test the two-line limit on cards. '.repeat(6).trim()],
        ],
    },
    {
        name: 'Team Offsite', icon: 'GiftOutlined', fav: false,
        description: 'Two days together in the spring.',
        tasks: [
            ['Send a date poll', 'done', 'medium', -8, 'maya', ''],
            ['Book the venue', 'todo', 'high', 1, 'me', 'Needs space for 12 and good wifi.'],
            ['Collect dietary needs', 'todo', 'medium', 10, 'maya', ''],
            ['Plan the agenda', 'backlog', 'low', 60, 'lena', ''],
        ],
    },
    { name: 'Empty Project', icon: 'FolderOutlined', fav: false, description: 'Nothing here yet, to test empty boards.', tasks: [] },
];

// A second team where you are a member, not an admin
const OTHER_PROJECTS = [
    {
        name: 'Client Branding', icon: 'TrophyOutlined', fav: false,
        description: 'Logo and brand guide for a new client.',
        tasks: [
            ['Sketch logo ideas', 'done', 'high', -6, 'lena', ''],
            ['Review the shortlist', 'inprogress', 'medium', 0, 'me', 'Pick two directions to show the client.'],
            ['Prepare the client presentation', 'todo', 'high', 5, 'lena', ''],
            ['Write the brand guide', 'todo', 'medium', 18, 'me', ''],
        ],
    },
];

const daysFromNow = (days) => {
    const date = new Date();
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() + days);
    return date;
};

// Projects and teams made here carry a "demo" flag, which is how they are found again.
// It isn't in the schemas, so it is read and written directly.
const flagAsDemo = (doc) => doc.collection.updateOne({ _id: doc._id }, { $set: { demo: true } });
const demoIds = async (Model) =>
    (await Model.collection.find({ demo: true }, { projection: { _id: 1 } }).toArray()).map((d) => d._id);

const clean = async () => {
    const projects = await demoIds(Project);
    const teams = await demoIds(Team);
    const people = await User.distinct('_id', { supabaseId: DEMO_ID });

    await deleteTasks({ project: { $in: projects } });
    await Project.deleteMany({ _id: { $in: projects } });
    // Your own projects and tasks stay, but can't refer to demo people any more
    await Task.updateMany({ assignee: { $in: people } }, { assignee: null });
    await Team.updateMany({}, { $pull: { members: { user: { $in: people } } } });
    await Team.collection.updateMany({}, { $pull: { labels: { key: DEMO_ID } } });
    await Task.collection.updateMany({ labels: DEMO_ID }, { $pull: { labels: DEMO_ID } });
    // Keep the demo team if you added your own projects to it
    const inUse = await Project.distinct('team', { team: { $in: teams } });
    await Team.deleteMany({ _id: { $in: teams, $nin: inUse } });
    await User.deleteMany({ _id: { $in: people } });
};

const findMe = async (email) => {
    const users = await User.find({
        supabaseId: { $not: DEMO_ID },
        ...(email && { email: email.toLowerCase() }),
    });
    if (users.length === 1) return users[0];
    throw new Error(
        users.length
            ? 'There are several accounts. Choose one: npm run seed -- you@email.com'
            : 'No matching account. Sign up in the app first, then run this again.'
    );
};

// Uses the status with this default key, or the closest one if the team changed its statuses
const statusFor = (team, key) => {
    const { category } = DEFAULT_STATUSES.find((s) => s.key === key);
    const { statuses } = team;
    return (statuses.find((s) => s.key === key) || statuses.find((s) => s.category === category) || statuses[0]).key;
};

const addProjects = async (projects, team, people) => {
    let count = 0;
    for (const { tasks, ...fields } of projects) {
        const project = await Project.create({
            ...fields,
            team: team._id,
            key: await generateProjectKey(fields.name),
        });
        await flagAsDemo(project);
        for (const [name, status, priority, due, assignee, description] of tasks) {
            await Task.create({
                name, priority, description,
                status: statusFor(team, status),
                dueDate: due === null ? undefined : daysFromNow(due),
                assignee: assignee ? people[assignee] : null,
                createdBy: count % 3 ? people.me : people.maya,
                createdAt: daysFromNow(-40 + count),
                project: project._id,
                key: await nextTaskKey(project._id),
            });
            count++;
        }
    }
    return count;
};

// Conversations on your tasks: [task name, who, what they say, mention you?]
const COMMENTS = [
    ['Write homepage copy', 'maya', 'The headline is strong. Could we lead with the customer quote instead?', true],
    ['Write homepage copy', 'lena', 'I have room for about 20 words above the fold.', false],
    ['Wrong date shown in some time zones', 'omar', 'I can reproduce this with my laptop set to Los Angeles.', false],
    ['Export fails for files over 10 MB', 'ravi', 'Ready for review. The upload limit was set in two places.', true],
];

const addConversations = async (team, people, me) => {
    const projectIds = await Project.distinct('_id', { team: team._id });
    const taskCalled = (name) => Task.findOne({ project: { $in: projectIds }, name });

    const handedOver = await taskCalled('Book the venue');
    await recordForAll([handedOver._id], people.maya, 'assignee', PEOPLE.maya, me.name);
    await notify({ type: 'assigned', to: [me._id], actor: people.maya, team, task: handedOver });

    for (const [taskName, who, text, mentionsMe] of COMMENTS) {
        const task = await taskCalled(taskName);
        const mention = { type: 'mention', attrs: { id: String(me._id), label: me.name } };
        const content = [...(mentionsMe ? [mention] : []), { type: 'text', text: mentionsMe ? ` ${text}` : text }];
        const comment = await Comment.create({
            task: task._id,
            author: people[who],
            body: { type: 'doc', content: [{ type: 'paragraph', content }] },
            mentions: mentionsMe ? [me._id] : [],
        });
        await notify({ type: mentionsMe ? 'mentioned' : 'commented', to: [me._id], actor: people[who], team, task, comment });
    }
};

const addLabelsAndLinks = async (team, people) => {
    const projectIds = await demoIds(Project);
    const inDemo = { project: { $in: projectIds } };
    const taskCalled = (name) => Task.findOne({ ...inDemo, name });

    for (const [key, name, color, taskNames] of LABELS) {
        // Use your own label if you already have one by this name
        const own = team.labels.find((l) => l.name.toLowerCase() === name.toLowerCase());
        if (!own) team.labels.push({ key, name, color });
        await Task.updateMany({ ...inDemo, name: { $in: taskNames } }, { $push: { labels: own?.key ?? key } });
    }
    await team.save();

    for (const [parentName, subtasks] of Object.entries(SUBTASKS)) {
        const parent = await taskCalled(parentName);
        for (const [name, status, assignee] of subtasks) {
            await Task.create({
                name,
                status: statusFor(team, status),
                assignee: assignee ? people[assignee] : null,
                createdBy: people.me,
                parent: parent._id,
                project: parent.project,
                key: await nextTaskKey(parent.project),
            });
        }
    }
    for (const [name, blockers] of Object.entries(BLOCKERS)) {
        const blockedBy = await Task.distinct('_id', { ...inDemo, name: { $in: blockers } });
        await Task.updateOne({ ...inDemo, name }, { blockedBy });
    }
};

const seed = async (email) => {
    const me = await findMe(email);
    await clean();

    const myTeam = await Team.findOne({ members: { $elemMatch: { user: me._id, role: 'admin' } } }).sort({ createdAt: 1 });
    if (!myTeam) throw new Error("You aren't an admin of any team. Create a team in the app first.");

    const people = { me: me._id };
    for (const [id, name] of Object.entries(PEOPLE)) {
        const user = await User.create({ supabaseId: `demo-${id}`, name, email: `${id}@example.com` });
        people[id] = user._id;
    }

    for (const id of Object.keys(PEOPLE)) myTeam.members.push({ user: people[id], role: 'member' });
    await myTeam.save();

    const otherTeam = await Team.create({
        name: 'Design Studio (demo)',
        members: [
            { user: people.lena, role: 'admin' },
            { user: people.maya, role: 'member' },
            { user: me._id, role: 'member' },
        ],
    });
    await flagAsDemo(otherTeam);

    const mine = await addProjects(MY_PROJECTS, myTeam, people);
    const other = await addProjects(OTHER_PROJECTS, otherTeam, people);
    await addLabelsAndLinks(myTeam, people);
    await addConversations(myTeam, people, me);
    console.log(`"${myTeam.name}": ${MY_PROJECTS.length} projects, ${mine} tasks`);
    console.log(`"${otherTeam.name}": ${OTHER_PROJECTS.length} project, ${other} tasks`);
};

const main = async () => {
    if (process.env.NODE_ENV === 'production') throw new Error('Refusing to run in production.');
    const [arg] = process.argv.slice(2);
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    if (arg === '--clean') {
        await clean();
        console.log('Demo data removed.');
    } else {
        await seed(arg);
    }
};

main()
    .catch((err) => {
        console.error(err.message);
        process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
