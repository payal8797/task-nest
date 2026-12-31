const { createRemoteJWKSet, jwtVerify, errors } = require('jose');
const User = require('../models/User');
const Team = require('../models/Team');
const Project = require('../models/Project');
const handleError = require('../utils/handleError');
const { requestLimit } = require('./limits');

let verifyOptions;
let keySet;

// Checks the token's signature against the public keys Supabase publishes for the project
const verifyToken = async (token) => {
    if (!keySet) {
        const issuer = `${process.env.SUPABASE_URL.replace(/\/+$/, '')}/auth/v1`;
        keySet = createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`));
        verifyOptions = { issuer, audience: 'authenticated', algorithms: ['ES256', 'RS256'] };
    }
    const { payload } = await jwtVerify(token, keySet, verifyOptions);
    return payload;
};

// First request from a new account: save the user and give them their own team
const createUser = async (claims) => {
    const email = claims.email || '';
    const metadataName = claims.user_metadata && claims.user_metadata.name;
    const name = String(metadataName || '').trim() || email.split('@')[0] || 'New user';

    let user;
    try {
        user = await User.create({ supabaseId: claims.sub, name, email });
    } catch (err) {
        // A parallel request got there first
        if (err.code === 11000) return User.findOne({ supabaseId: claims.sub });
        throw err;
    }

    const team = await Team.create({
        name: `${name}'s team`,
        members: [{ user: user._id, role: 'admin' }],
    });
    // Projects from before teams existed go to the very first team
    if ((await Team.countDocuments()) === 1) {
        await Project.updateMany({ team: { $exists: false } }, { team: team._id });
    }
    return user;
};

// Requires a valid "Authorization: Bearer <token>" header. Sets req.claims.
const checkToken = async (req, res, next) => {
    const [scheme, token] = (req.headers.authorization || '').split(' ');
    if (scheme !== 'Bearer' || !token) {
        return res.status(401).json({ message: 'Please log in' });
    }

    try {
        req.claims = await verifyToken(token);
    } catch (err) {
        // Can't reach Supabase: our problem, not a bad token, so don't log the user out
        if (!(err instanceof errors.JOSEError) || err instanceof errors.JWKSTimeout || err.code === 'ERR_JOSE_GENERIC') {
            console.error('Could not verify token:', err.message);
            return res.status(503).json({ message: 'Login service is unavailable, please try again' });
        }
        return res.status(401).json({ message: 'Session expired, please log in again' });
    }
    next();
};

// Sets req.user and req.teams
const loadUser = async (req, res, next) => {
    try {
        const { claims } = req;
        req.user = (await User.findOne({ supabaseId: claims.sub })) || (await createUser(claims));
        req.teams = await Team.find({ 'members.user': req.user._id }).sort({ createdAt: 1 });
    } catch (err) {
        return handleError(res, err);
    }
    next();
};

// The limit comes before anything that uses the database
module.exports = [checkToken, requestLimit, loadUser];
