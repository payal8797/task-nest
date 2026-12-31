import { createClient } from '@supabase/supabase-js';

// Set in frontend/.env.local (see README)
export const supabase = createClient(
    process.env.REACT_APP_SUPABASE_URL,
    process.env.REACT_APP_SUPABASE_PUBLISHABLE_KEY
);
