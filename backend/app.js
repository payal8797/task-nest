const express = require('express');
const cors = require('cors');
const projectRoutes = require('./routes/projectRoutes');
const taskRoutes = require('./routes/taskRoutes');
const teamRoutes = require('./routes/teamRoutes');
const discussionRoutes = require('./routes/discussionRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const requireAuth = require('./middleware/auth');
const errorHandler = require('./middleware/errorHandler');

const app = express();

app.use(express.json({ limit: '500kb' })); // Room for long descriptions
app.use(cors()); // Enable CORS for all requests

app.use('/api', requireAuth); // Everything requires a logged-in user
app.use('/api', teamRoutes);
app.use('/api', discussionRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/tasks', taskRoutes);

// Error middleware
app.use(errorHandler);

module.exports = app;
