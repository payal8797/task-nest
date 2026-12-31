import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Button, Result, Spin } from 'antd';
import { supabase } from '../supabase';
import { fetchMe } from '../api/teamAPI';
import Login from '../pages/Login';
import SetPassword from '../pages/SetPassword';

const TEAM_STORAGE_KEY = 'tasknest.team';

const AppContext = createContext(null);

// { user, teams, team, selectTeam(id), refresh(), logout() }
export const useApp = () => useContext(AppContext);

// Shows the login page until there is a session, then loads the user and their teams.
// The URL is left alone, so task and invite links still work after logging in.
export const AppProvider = ({ children }) => {
    const [authUserId, setAuthUserId] = useState(undefined); // undefined: not checked yet
    const [recovering, setRecovering] = useState(false);
    const [me, setMe] = useState(null);
    const [loadError, setLoadError] = useState(null);
    const [teamId, setTeamId] = useState(() => localStorage.getItem(TEAM_STORAGE_KEY));

    useEffect(() => {
        const { data } = supabase.auth.onAuthStateChange((event, session) => {
            if (event === 'PASSWORD_RECOVERY') setRecovering(true);
            setAuthUserId(session?.user.id ?? null);
        });
        return () => data.subscription.unsubscribe();
    }, []);

    const refresh = useCallback(async () => {
        try {
            setMe(await fetchMe());
            setLoadError(null);
        } catch (error) {
            setLoadError(error.message);
        }
    }, []);

    useEffect(() => {
        setMe(null);
        setLoadError(null);
        if (authUserId) refresh();
    }, [authUserId, refresh]);

    const selectTeam = (id) => {
        localStorage.setItem(TEAM_STORAGE_KEY, id);
        setTeamId(id);
    };

    if (authUserId === null) return <Login />;
    if (authUserId && recovering) return <SetPassword onDone={() => setRecovering(false)} />;
    if (loadError && !me) {
        return (
            <Result
                status="warning"
                title={loadError}
                extra={<Button type="primary" onClick={refresh}>Try again</Button>}
            />
        );
    }
    if (!me) return <Spin size="large" style={{ display: 'block', marginTop: '30vh' }} />;

    const team = me.teams.find((t) => t._id === teamId) || me.teams[0] || null;
    // The login page starts from a clean address, so the next person doesn't land on this page
    const logout = async () => {
        await supabase.auth.signOut({ scope: 'local' });
        window.history.replaceState(null, '', '/');
    };

    return (
        <AppContext.Provider value={{ user: me.user, teams: me.teams, team, selectTeam, refresh, logout }}>
            {children}
        </AppContext.Provider>
    );
};
