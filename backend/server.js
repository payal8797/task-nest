const express = require('express');
const dotenv = require('dotenv');
const connectDB = require('./config/db');
const cors = require('cors');
const projectRoutes = require('./routes/projectRoutes');
const taskRoutes = require('./routes/taskRoutes');
const teamRoutes = require('./routes/teamRoutes');
const requireAuth = require('./middleware/auth');
const { backfillKeys } = require('./utils/keys');
const errorHandler = require('./middleware/errorHandler');

// Load environment variables. .env.local is not in git, so secrets belong there
dotenv.config({ path: ['.env.local', '.env'] });

if (!process.env.SUPABASE_URL || process.env.SUPABASE_URL.includes('YOUR-PROJECT')) {
    console.error('SUPABASE_URL is not set. Add it to backend/.env.local (see README).');
    process.exit(1);
}

const app = express();

app.use(express.json()); // Parse JSON data
app.use(cors()); // Enable CORS for all requests

app.use('/api', requireAuth); // Everything requires a logged-in user
app.use('/api', teamRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/tasks', taskRoutes);

// Error middleware
app.use(errorHandler);

const PORT = process.env.PORT || 5001;

const start = async () => {
    await connectDB();
    await backfillKeys();
    app.listen(PORT, () => {
        console.log(`Server running on http://localhost:${PORT}`);
    });
};

start().catch((err) => {
    console.error('Failed to start:', err);
    process.exit(1);
});
