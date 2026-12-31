import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { clearNotifications, fetchNotifications, markNotificationsRead, restoreNotifications } from '../api/notificationAPI';

const POLL_MS = 30 * 1000;

const NotificationsContext = createContext(null);

// { items, unread, markRead(which), markUnread(id), clear(which), restore(ids) }, for all of your teams
export const useNotifications = () => useContext(NotificationsContext);

export const NotificationsProvider = ({ children }) => {
    const [state, setState] = useState({ items: [], unread: 0 });
    const lastRequest = useRef(0);
    const saving = useRef(0); // How many changes are on their way to the server

    const refresh = useCallback(async () => {
        if (saving.current) return; // The last one to finish refreshes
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

    // Shows a change right away with update(items), then saves it. Resolves to the server's
    // answer, or null if it failed, in which case the refresh shows how things really are.
    const change = useCallback(async (update, save) => {
        lastRequest.current++; // Any answer on its way is now out of date
        saving.current++;
        setState(({ items, unread }) => {
            const next = update(items);
            const count = (list) => list.filter((n) => !n.readAt).length;
            // unread can include some that are too old to be in the list
            return { items: next, unread: Math.max(0, unread + count(next) - count(items)) };
        });
        try {
            return await save();
        } catch {
            return null;
        } finally {
            saving.current--;
            refresh();
        }
    }, [refresh]);

    const markRead = useCallback((which) => {
        const isIncluded = (n) => !n.readAt && (which.all || n._id === which.id || n.task._id === which.task);
        const readAt = new Date().toISOString();
        return change((items) => items.map((n) => (isIncluded(n) ? { ...n, readAt } : n)), () => markNotificationsRead(which));
    }, [change]);

    const markUnread = useCallback((id) => change(
        (items) => items.map((n) => (n._id === id ? { ...n, readAt: null } : n)),
        () => markNotificationsRead({ id, unread: true })
    ), [change]);

    const clear = useCallback((which) => change(
        (items) => items.filter((n) => (which.id ? n._id !== which.id : !n.readAt)),
        () => clearNotifications(which)
    ), [change]);

    const restore = useCallback((ids) => change((items) => items, () => restoreNotifications(ids)), [change]);

    return <NotificationsContext.Provider value={{ ...state, markRead, markUnread, clear, restore }}>{children}</NotificationsContext.Provider>;
};
