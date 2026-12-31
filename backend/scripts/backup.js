// Saves a copy of the live database to backend/backups.
//
//   npm run backup              now
//   npm run backup:auto         every day from now on, on a Mac (see scheduleBackup.js)
//
// Needs LIVE_MONGODB_URI in backend/.env. It only reads from the live database.
// The copies hold everyone's names, emails and tasks, so keep them private.
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { FOLDER, listBackups, inspect, total, run } = require('./mongoTools');

const HOUR = 60 * 60 * 1000;
const AUTO = '-auto.archive.gz'; // Ending of automatic backups; the others are never deleted
const KEEP_AUTO = 30;

const ageOf = (file) => Date.now() - fs.statSync(file).mtimeMs;

const backUp = async (ending) => {
    const uri = process.env.LIVE_MONGODB_URI;
    if (!uri) throw new Error('LIVE_MONGODB_URI is not set. Add it to backend/.env (see .env.example).');

    const { name, counts } = await inspect(uri);
    if (!total(counts)) throw new Error(`The database "${name}" is empty. Check the end of LIVE_MONGODB_URI.`);

    fs.mkdirSync(FOLDER, { recursive: true, mode: 0o700 });
    const now = new Date();
    const local = new Date(now - now.getTimezoneOffset() * 60 * 1000).toISOString();
    const file = path.join(FOLDER, `tasknest-${local.slice(0, 19).replace('T', '-').replace(/:/g, '')}${ending}`);

    // Only a finished backup gets its real name
    const unfinished = `${file}.part`;
    try {
        fs.writeFileSync(unfinished, '', { mode: 0o600 });
        run('mongodump', uri, [`--db=${name}`, '--gzip', `--archive=${unfinished}`]);
        fs.renameSync(unfinished, file);
    } finally {
        fs.rmSync(unfinished, { force: true });
    }

    for (const [collection, count] of Object.entries(counts).sort()) console.log(`${String(count).padStart(7)} ${collection}`);
    console.log(`Saved ${file} (${Math.ceil(fs.statSync(file).size / 1024)} KB)`);
};

// Shows a message on the Mac's screen, at most once a day
const warn = (text) => {
    const marker = path.join(FOLDER, '.last-warning');
    if (fs.existsSync(marker) && ageOf(marker) < 23 * HOUR) return;
    fs.mkdirSync(FOLDER, { recursive: true, mode: 0o700 });
    fs.writeFileSync(marker, '');
    spawnSync('osascript', ['-e', `display notification ${JSON.stringify(text)} with title "TaskNest backup"`]);
};

// Runs every hour, but only does something when the newest backup is about a day old.
// Trying again each hour covers a Mac that was asleep, switched off or offline.
const backUpDaily = async () => {
    const newest = listBackups().at(-1);
    const age = newest ? ageOf(path.join(FOLDER, newest)) : Infinity;
    if (age < 22 * HOUR) return;

    console.log(new Date().toString());
    try {
        await backUp(AUTO);
    } catch (err) {
        // A day without internet is nothing to worry about; two days without a backup is
        if (age > 48 * HOUR) warn('No backup for two days or more. Run "npm run backup" in the backend folder to see why.');
        throw err;
    }
    for (const file of listBackups().filter((f) => f.endsWith(AUTO)).slice(0, -KEEP_AUTO)) {
        fs.rmSync(path.join(FOLDER, file));
        console.log(`Deleted old backup ${file}`);
    }
};

(process.argv[2] === '--daily' ? backUpDaily() : backUp('.archive.gz')).catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
});
