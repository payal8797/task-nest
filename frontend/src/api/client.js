import axios from 'axios';
import { supabase } from '../supabase';

const client = axios.create({ baseURL: process.env.REACT_APP_API_URL });

client.interceptors.request.use(async (config) => {
    const { data } = await supabase.auth.getSession();
    if (data.session) {
        config.headers.Authorization = `Bearer ${data.session.access_token}`;
    }
    return config;
});

// Resolve to the response body, and reject with the server's own message
client.interceptors.response.use(
    (response) => response.data,
    (error) => {
        if (error.response?.status === 401) supabase.auth.signOut({ scope: 'local' });
        const failure = new Error(error.response?.data?.message || 'Could not reach the server');
        failure.status = error.response?.status;
        throw failure;
    }
);

export default client;
