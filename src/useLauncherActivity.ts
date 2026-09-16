import { useCallback, useEffect, useReducer } from 'react'
import {
  ERROR_NOTICE_DURATION_MS, initialLauncherActivity, launcherActivityReducer
} from './launcher-activity'
import type { ActivityTone, LauncherProgress, ProgressInfo } from './launcher-activity'

export function useLauncherActivity() {
  const [activity, dispatch] = useReducer(launcherActivityReducer, initialLauncherActivity)

  useEffect(() => {
    if (activity.tone !== 'error') return
    const revision = activity.revision
    const timer = window.setTimeout(() => dispatch({ type: 'expire', revision }), ERROR_NOTICE_DURATION_MS)
    return () => window.clearTimeout(timer)
  }, [activity.tone, activity.revision])

  const setStatus = useCallback((message: string, tone?: ActivityTone) => dispatch({ type: 'status', message, tone }), [])
  const setIsBusy = useCallback((value: boolean) => dispatch({ type: 'busy', value }), [])
  const setProgressInfo = useCallback((info: ProgressInfo | null) => dispatch({ type: 'progress', info }), [])
  const reportProgress = useCallback((data: LauncherProgress) => dispatch({ type: 'event', data }), [])

  return { ...activity, setStatus, setIsBusy, setProgressInfo, reportProgress }
}
