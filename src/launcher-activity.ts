export const ERROR_NOTICE_DURATION_MS = 15_000

export type ActivityTone = 'info' | 'success' | 'warning' | 'error'
export type ProgressInfo = { label: string; current?: number; total?: number; tone?: ActivityTone }
export type LauncherProgress = {
  message: string
  progress?: { current: number; total: number }
  tone?: ActivityTone
  phase?: string
  stream?: string
  gameStarted?: boolean
  gameExited?: boolean
  exitCode?: number | null
}

export type LauncherActivity = {
  status: string
  tone: ActivityTone
  isBusy: boolean
  progressInfo: ProgressInfo | null
  revision: number
}

export type ActivityAction =
  | { type: 'status'; message: string; tone?: ActivityTone }
  | { type: 'busy'; value: boolean }
  | { type: 'progress'; info: ProgressInfo | null }
  | { type: 'event'; data: LauncherProgress }
  | { type: 'expire'; revision: number }

export const initialLauncherActivity: LauncherActivity = {
  status: 'Готово', tone: 'info', isBusy: false, progressInfo: null, revision: 0
}

export function inferActivityTone(message: string): ActivityTone {
  if (/^(?:Ошибка|Не удалось|Не смог)/i.test(message)) return 'error'
  const exitCode = message.match(/^(?:Игра|Minecraft) заверш(?:ена|ился).*?с кодом\s+(-?\d+)/i)
  if (exitCode) return Number(exitCode[1]) === 0 ? 'success' : 'error'
  return 'info'
}

export function launcherActivityReducer(state: LauncherActivity, action: ActivityAction): LauncherActivity {
  if (action.type === 'expire') {
    // An old timeout must never clear a newer operation or notification.
    return state.revision === action.revision && state.tone === 'error'
      ? { ...initialLauncherActivity, revision: state.revision + 1 }
      : state
  }

  if (action.type === 'busy') {
    if (action.value && state.tone === 'error') {
      return { ...initialLauncherActivity, isBusy: true, revision: state.revision + 1 }
    }
    return { ...state, isBusy: action.value, progressInfo: action.value || state.tone === 'error' ? state.progressInfo : null }
  }

  if (action.type === 'progress') {
    // Existing finally/catch cleanup must not immediately discard the error notice.
    if (!action.info) return state.tone === 'error' ? state : { ...state, progressInfo: null }
    const tone = action.info.tone || inferActivityTone(action.info.label)
    return {
      ...state, status: action.info.label, tone,
      progressInfo: { ...action.info, tone }, revision: state.revision + 1
    }
  }

  if (action.type === 'event') {
    const { data } = action
    // Minecraft stdout/debug remains in the launch log. It is not an activity
    // and must not reopen the progress panel after startup or a crash.
    if (data.stream === 'log') return state
    if (data.gameExited && data.exitCode === 0 && data.tone !== 'error' && data.phase !== 'error') {
      return { ...initialLauncherActivity, revision: state.revision + 1 }
    }
    const tone = data.tone || (data.gameExited && data.exitCode != null
      ? (data.exitCode === 0 ? 'success' : 'error')
      : inferActivityTone(data.message))
    const terminal = data.gameStarted || data.gameExited || data.phase === 'error' || tone === 'error'
    return {
      status: data.message, tone, isBusy: !terminal,
      progressInfo: tone === 'error'
        ? { label: data.message, tone }
        : terminal ? null : { label: data.message, ...data.progress, tone },
      revision: state.revision + 1
    }
  }

  const tone = action.tone || inferActivityTone(action.message)
  return {
    ...state, status: action.message, tone,
    isBusy: tone === 'error' ? false : state.isBusy,
    progressInfo: tone === 'error'
      ? { label: action.message, tone }
      : state.isBusy ? { label: action.message, ...(
        state.tone === 'error' ? {} : { current: state.progressInfo?.current, total: state.progressInfo?.total }
      ), tone } : null,
    revision: state.revision + 1
  }
}
