const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const projectRoutes = require('./routes/projectRoutes');
const taskRoutes = require('./routes/taskRoutes');
const teamRoutes = require('./routes/teamRoutes');
const discussionRoutes = require('./routes/discussionRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const searchRoutes = require('./routes/searchRoutes');
const requireAuth = require('./middleware/auth');
const errorHandler = require('./middleware/errorHandler');

const app = express();

// The website(s) allowed to use this API from a browser, separated by commas. Any, if not set.
const allowedSites = (process.env.FRONTEND_URL || '').split(',').map((url) => url.trim().replace(/\/+$/, '')).filter(Boolean);

app.use(helmet());
app.use(cors({ origin: allowedSites.length ? allowedSites : '*', maxAge: 600 }));

app.use('/api', requireAuth); // Everything requires a logged-in user
app.use(express.json({ limit: '500kb' })); // Room for long descriptions
app.use('/api', teamRoutes);
app.use('/api', discussionRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/tasks', taskRoutes);

// Error middleware
app.use(errorHandler);

module.exports = app;
