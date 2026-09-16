import { useCallback, useEffect, useReducer } from 'react';
import { ERROR_NOTICE_DURATION_MS, initialLauncherActivity, launcherActivityReducer } from './launcher-activity';
export function useLauncherActivity() {
    const [activity, dispatch] = useReducer(launcherActivityReducer, initialLauncherActivity);
    useEffect(() => {
        if (activity.tone !== 'error')
            return;
        const revision = activity.revision;
        const timer = window.setTimeout(() => dispatch({ type: 'expire', revision }), ERROR_NOTICE_DURATION_MS);
        return () => window.clearTimeout(timer);
    }, [activity.tone, activity.revision]);
    const setStatus = useCallback((message, tone) => dispatch({ type: 'status', message, tone }), []);
    const setIsBusy = useCallback((value) => dispatch({ type: 'busy', value }), []);
    const setProgressInfo = useCallback((info) => dispatch({ type: 'progress', info }), []);
    const reportProgress = useCallback((data) => dispatch({ type: 'event', data }), []);
    return { ...activity, setStatus, setIsBusy, setProgressInfo, reportProgress };
}
