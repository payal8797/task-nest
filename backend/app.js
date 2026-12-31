const express = require('express');
const cors = require('cors');
const projectRoutes = require('./routes/projectRoutes');
const taskRoutes = require('./routes/taskRoutes');
const teamRoutes = require('./routes/teamRoutes');
const requireAuth = require('./middleware/auth');
const errorHandler = require('./middleware/errorHandler');

const app = express();

app.use(express.json()); // Parse JSON data
app.use(cors()); // Enable CORS for all requests

app.use('/api', requireAuth); // Everything requires a logged-in user
app.use('/api', teamRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/tasks', taskRoutes);

// Error middleware
app.use(errorHandler);

module.exports = app;
