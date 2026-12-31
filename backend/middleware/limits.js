const { rateLimit } = require('express-rate-limit');

const MINUTE = 60 * 1000;

// Counts requests per logged-in account, so people sharing an office network don't use up
// each other's allowance. The counts are in memory, which suits a single server.
const limit = (windowMs, max, message) =>
    rateLimit({
        windowMs,
        limit: max,
        keyGenerator: (req) => req.claims.sub,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        message: { message },
    });

// Far more than normal use, which is a few requests per click
const requestLimit = limit(MINUTE, 600, 'Too many requests. Please wait a minute and try again.');

// Images and files fill the database fastest
const uploadLimit = limit(60 * MINUTE, 100, 'You have added a lot of images and files. Please try again in an hour.');

module.exports = { requestLimit, uploadLimit };
