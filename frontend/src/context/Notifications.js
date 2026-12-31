import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { fetchNotifications, markNotificationsRead } from '../api/notificationAPI';

const POLL_MS = 30 * 1000;

const NotificationsContext = createContext(null);

// { items, unread, markRead(which) }, for all of your teams
export const useNotifications = () => useContext(NotificationsContext);

export const NotificationsProvider = ({ children }) => {
    const [state, setState] = useState({ items: [], unread: 0 });
    const lastRequest = useRef(0);

    const refresh = useCallback(async () => {
        const request = ++lastRequest.current;
        try {
            const result = await fetchNotifications();
            // Skip an answer that was overtaken, or it could bring back what was just read
            if (request === lastRequest.current) setState(result);
        } catch {
            // Tried again shortly; the pages themselves report connection problems
        }
    }, []);

    // Check now and then while the tab is in view, and right away when coming back to it
    useEffect(() => {
        const refreshIfVisible = () => document.visibilityState === 'visible' && refresh();
        refresh();
        const timer = setInterval(refreshIfVisible, POLL_MS);
        document.addEventListener('visibilitychange', refreshIfVisible);
        return () => {
            clearInterval(timer);
            document.removeEventListener('visibilitychange', refreshIfVisible);
        };
    }, [refresh]);

    useEffect(() => {
        document.title = state.unread ? `(${state.unread}) TaskNest` : 'TaskNest';
        return () => { document.title = 'TaskNest'; };
    }, [state.unread]);

    const markRead = useCallback(async (which) => {
        lastRequest.current++; // Any answer on its way is now out of date
        const isIncluded = (n) => !n.readAt && (which.all || n._id === which.id || n.task._id === which.task);
        setState(({ items, unread }) => ({
            items: items.map((n) => (isIncluded(n) ? { ...n, readAt: new Date().toISOString() } : n)),
            unread: which.all ? 0 : Math.max(0, unread - items.filter(isIncluded).length),
        }));
        try {
            await markNotificationsRead(which);
        } catch {
            // The refresh below shows them as unread again
        }
        refresh();
    }, [refresh]);

    return <NotificationsContext.Provider value={{ ...state, markRead }}>{children}</NotificationsContext.Provider>;
};
