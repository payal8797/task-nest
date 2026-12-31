// Puts a backup into an empty database. It never changes a database that has something in it.
//
//   npm run restore                      the newest backup
//   npm run restore -- backups/FILE      another one
//
// It goes to "tasknest_restored" on your computer, unless RESTORE_MONGODB_URI says otherwise.
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const { inspect, total, run } = require('./mongoTools');

dotenv.config({ path: ['.env.local', '.env'].map((f) => path.join(__dirname, '..', f)) });

const FOLDER = path.join(__dirname, '..', 'backups');

const newestBackup = () => {
    const files = fs.existsSync(FOLDER) ? fs.readdirSync(FOLDER).filter((f) => f.endsWith('.archive.gz')).sort() : [];
    if (!files.length) throw new Error('There are no backups yet. Run: npm run backup');
    return path.join(FOLDER, files.at(-1));
};

const main = async () => {
    const file = process.argv[2] ? path.resolve(process.argv[2]) : newestBackup();
    if (!fs.existsSync(file)) throw new Error(`There is no file ${file}`);

    const uri = process.env.RESTORE_MONGODB_URI || 'mongodb://127.0.0.1:27017/tasknest_restored';
    const target = await inspect(uri);
    if (total(target.counts)) {
        throw new Error(`The database "${target.name}" already has data in it. Restore into an empty one instead.`);
    }

    // The backup may come from a database with another name. Without nsInclude, only
    // collections from a database with the target's own name would be restored.
    run('mongorestore', uri, ['--gzip', `--archive=${file}`, '--nsInclude=*', '--nsFrom=$db$.$collection$', `--nsTo=${target.name}.$collection$`]);

    const { counts } = await inspect(uri);
    if (!total(counts)) throw new Error('Nothing was restored. The backup may be empty or damaged.');
    for (const [collection, count] of Object.entries(counts).sort()) console.log(`${String(count).padStart(7)} ${collection}`);
    console.log(`Restored ${path.basename(file)} into "${target.name}"`);
};

main().catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
});
