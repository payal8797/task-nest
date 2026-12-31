const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const mongoose = require('mongoose');

// Describes the database at an address: { uri, name, counts: { collection: documents } }.
// The name can be left out of an address, so it is asked for.
const inspect = async (uri) => {
    const connection = await mongoose
        .createConnection(uri, { serverSelectionTimeoutMS: 15000, autoIndex: false })
        .asPromise();
    try {
        const counts = {};
        for (const { name } of await connection.db.listCollections({ type: 'collection' }).toArray()) {
            if (!name.startsWith('system.')) counts[name] = await connection.db.collection(name).countDocuments();
        }
        return { uri, name: connection.db.databaseName, counts };
    } finally {
        await connection.close();
    }
};

const total = (counts) => Object.values(counts).reduce((sum, n) => sum + n, 0);

// Runs mongodump or mongorestore. The address holds a password, so it goes in a private
// temporary file: anything on the command line can be seen by other programs.
const run = (tool, uri, args) => {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'tasknest-'));
    try {
        const config = path.join(folder, 'config.yaml');
        fs.writeFileSync(config, `uri: ${JSON.stringify(uri)}\n`, { mode: 0o600 });
        const result = spawnSync(tool, [`--config=${config}`, ...args], { encoding: 'utf8' });
        if (result.error?.code === 'ENOENT') {
            throw new Error(`${tool} is not installed. On a Mac: brew install mongodb/brew/mongodb-database-tools`);
        }
        if (result.error) throw result.error;
        if (result.status !== 0) throw new Error(`${tool} failed:\n${result.stderr}`);
    } finally {
        fs.rmSync(folder, { recursive: true, force: true });
    }
};

module.exports = { inspect, total, run };
