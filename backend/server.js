const dotenv = require('dotenv');
const connectDB = require('./config/db');
const app = require('./app');
const { backfillKeys } = require('./utils/keys');
const backfillStatusDates = require('./utils/backfillStatusDates');

// Load environment variables. .env.local is not in git, so secrets belong there
dotenv.config({ path: ['.env.local', '.env'] });

if (!process.env.SUPABASE_URL || process.env.SUPABASE_URL.includes('YOUR-PROJECT')) {
    console.error('SUPABASE_URL is not set. Add it to backend/.env.local (see README).');
    process.exit(1);
}

if (process.env.NODE_ENV === 'production' && !process.env.FRONTEND_URL) {
    console.warn('FRONTEND_URL is not set, so any website may call this API. Set it to the address of the frontend.');
}

const PORT = process.env.PORT || 5001;

const start = async () => {
    await connectDB();
    await backfillKeys();
    await backfillStatusDates();
    app.listen(PORT, () => {
        console.log(`Server running on http://localhost:${PORT}`);
    });
};

start().catch((err) => {
    console.error('Failed to start:', err);
    process.exit(1);
});
