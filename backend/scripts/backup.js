// Saves a copy of the live database to backend/backups.
//
//   npm run backup
//
// Needs LIVE_MONGODB_URI in backend/.env. It only reads from the live database.
// The copies hold everyone's names, emails and tasks, so keep them private.
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const { inspect, total, run } = require('./mongoTools');

dotenv.config({ path: ['.env.local', '.env'].map((f) => path.join(__dirname, '..', f)) });

const FOLDER = path.join(__dirname, '..', 'backups');

const main = async () => {
    const uri = process.env.LIVE_MONGODB_URI;
    if (!uri) throw new Error('LIVE_MONGODB_URI is not set. Add it to backend/.env (see .env.example).');

    const { name, counts } = await inspect(uri);
    if (!total(counts)) throw new Error(`The database "${name}" is empty. Check the end of LIVE_MONGODB_URI.`);

    fs.mkdirSync(FOLDER, { recursive: true, mode: 0o700 });
    const now = new Date();
    const local = new Date(now - now.getTimezoneOffset() * 60 * 1000).toISOString();
    const file = path.join(FOLDER, `tasknest-${local.slice(0, 19).replace('T', '-').replace(/:/g, '')}.archive.gz`);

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

main().catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
});
