import { createClient } from '@supabase/supabase-js';

// Set in frontend/.env.local (see README)
const url = process.env.REACT_APP_SUPABASE_URL;
const key = process.env.REACT_APP_SUPABASE_PUBLISHABLE_KEY;

// Google and email links report problems in the address they return to. This is read before
// the client starts, because the client may tidy the address.
const readReturnError = () => {
    const { search, hash, pathname } = window.location;
    const params = [search, hash].map((part) => new URLSearchParams(part.slice(1))).find((p) => p.has('error'));
    if (!params) return null;
    window.history.replaceState(window.history.state, '', pathname);
    if (params.get('error') === 'access_denied' && !params.get('error_code')) return 'Login was cancelled.';
    return params.get('error_description') || 'Login did not work. Please try again.';
};
export const returnError = readReturnError();

export const supabase = createClient(url, key);

// Whether "Continue with Google" is switched on in Supabase
export const isGoogleEnabled = async () => {
    try {
        const response = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } });
        return (await response.json()).external?.google === true;
    } catch {
        return false; // Email login is still there
    }
};
