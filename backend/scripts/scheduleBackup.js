// Turns daily backups on or off, on a Mac.
//
//   npm run backup:auto         on
//   npm run backup:auto:off     off (the saved backups stay)
//
// Run it again after moving this folder or changing the Node.js version: the schedule
// remembers where both are.
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { FOLDER } = require('./mongoTools');

const NAME = 'com.tasknest.backup';
const plist = path.join(os.homedir(), 'Library', 'LaunchAgents', `${NAME}.plist`);
const session = `gui/${os.userInfo().uid}`;

const launchctl = (...args) => spawnSync('launchctl', args, { encoding: 'utf8' });
const string = (text) => `<string>${text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</string>`;

const turnOff = () => {
    launchctl('bootout', `${session}/${NAME}`); // Fails harmlessly if it was not on
    fs.rmSync(plist, { force: true });
};

const turnOn = () => {
    if (!process.env.LIVE_MONGODB_URI) throw new Error('LIVE_MONGODB_URI is not set. Add it to backend/.env (see .env.example).');
    turnOff();
    fs.mkdirSync(FOLDER, { recursive: true, mode: 0o700 });
    fs.mkdirSync(path.dirname(plist), { recursive: true });
    const log = path.join(FOLDER, 'auto-backup.log');
    // The database address stays in .env; it is not copied here
    fs.writeFileSync(plist, `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>${string(NAME)}
    <key>ProgramArguments</key>
    <array>${string(process.execPath)}${string(path.join(__dirname, 'backup.js'))}${string('--daily')}</array>
    <key>EnvironmentVariables</key>
    <dict><key>PATH</key>${string('/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin')}</dict>
    <key>RunAtLoad</key><true/>
    <key>StartInterval</key><integer>3600</integer>
    <key>StandardOutPath</key>${string(log)}
    <key>StandardErrorPath</key>${string(log)}
</dict>
</plist>
`);
    const result = launchctl('bootstrap', session, plist);
    if (result.status !== 0) {
        fs.rmSync(plist, { force: true });
        throw new Error(`Could not turn on daily backups:\n${result.stderr}`);
    }
};

try {
    if (process.platform !== 'darwin') throw new Error('Daily backups are only set up for Macs.');
    if (process.argv[2] === '--off') {
        turnOff();
        console.log('Daily backups are off.');
    } else {
        turnOn();
        console.log(`Daily backups are on. They are saved in ${FOLDER}`);
    }
} catch (err) {
    console.error(err.message);
    process.exitCode = 1;
}
