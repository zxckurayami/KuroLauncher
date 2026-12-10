import { useCallback, useEffect, useRef, useState } from 'react'

export type UpdateState = {
  status: 'idle' | 'checking' | 'available' | 'downloading' | 'ready' | 'error'
  currentVersion: string
  version?: string | null
  checkedAt?: number | null
  publishedAt?: string | null
  notes?: string
  releaseUrl?: string | null
  error?: string | null
  downloadedBytes?: number
  totalBytes?: number
  dismissedVersion?: string | null
}
export function useLauncherUpdates() {
  const [state, setState] = useState<UpdateState>({ status: 'idle', currentVersion: '0.6.0' })
  const [pending, setPending] = useState(false)
  const active = useRef(true)
  const revision = useRef(0)
  const busy = useRef(false)
  const apply = useCallback((next: UpdateState) => {
    if (!active.current) return
    revision.current++
    setState(next)
  }, [])
  useEffect(() => {
    active.current = true
    const listener = (_event: unknown, next: UpdateState) => apply(next)
    window.launcher.onUpdateProgress(listener)
    const initial = revision.current
    void window.launcher.getUpdateState().then(next => {
      if (revision.current === initial) apply(next)
    }).catch(error => console.error('Update state unavailable', error))
    return () => { active.current = false; window.launcher.removeUpdateProgress(listener) }
  }, [apply])
  const run = useCallback(async (method: 'checkForUpdates' | 'installUpdate' | 'dismissUpdate') => {
    if (busy.current || state.status === 'downloading') return
    busy.current = true
    setPending(true)
    try { apply(await window.launcher[method]()) }
    catch (error) { if (active.current) setState(previous => ({ ...previous, status: 'error', error: String(error instanceof Error ? error.message : error) })) }
    finally { busy.current = false; if (active.current) setPending(false) }
  }, [apply, state.status])
  return { state, busy: pending || state.status === 'checking' || state.status === 'downloading', check: () => run('checkForUpdates'), install: () => run('installUpdate'), dismiss: () => run('dismissUpdate') }
}
export type LauncherUpdates = ReturnType<typeof useLauncherUpdates>
export function hasUpdateNotification(state: UpdateState) {
  return Boolean(state.version && state.status !== 'idle' && (state.dismissedVersion !== state.version || state.status === 'downloading' || state.status === 'ready'))
}
function updateText(state: UpdateState, en: boolean) {
  switch (state.status) {
    case 'checking': return en ? 'Checking GitHub releases…' : 'Проверка релизов GitHub…'
    case 'available': return en ? `Version ${state.version} is available` : `Доступна версия ${state.version}`
    case 'downloading': return en ? 'Downloading and verifying the update…' : 'Загрузка и проверка обновления…'
    case 'ready': return en ? 'The installer is ready' : 'Установщик готов к запуску'
    case 'error': return en ? 'Could not check or install the update' : 'Не удалось проверить или установить обновление'
    default: return state.checkedAt ? (en ? 'No newer stable release is available' : 'Новых стабильных версий нет') : (en ? 'Checks automatically when the launcher starts' : 'Автоматическая проверка при запуске лаунчера')
  }
}
function UpdateProgress({ state, en }: { state: UpdateState; en: boolean }) {
  if (state.status !== 'downloading') return null
  const percent = state.totalBytes ? Math.min(100, Math.floor((state.downloadedBytes || 0) / state.totalBytes * 100)) : null
  return <div className="launcher-update-progress"><progress max={100} {...(percent === null ? {} : { value: percent })} aria-label={en ? 'Update download' : 'Загрузка обновления'} />{percent !== null && <span>{percent}%</span>}</div>
}
export function UpdateSettings({ updates, language, version }: { updates: LauncherUpdates; language: string; version: string }) {
  const en = language === 'en'
  const { state, busy } = updates
  const canInstall = state.status === 'available' || state.status === 'ready'
  return <section className="panel settings-side-panel launcher-updates" data-state={state.status}>
    <div className="panel-title">{en ? 'Launcher updates' : 'Обновления лаунчера'}</div>
    <p className="launcher-update-version">{en ? 'Current version' : 'Текущая версия'} <strong data-no-translate>{version}</strong></p>
    <p className="launcher-update-status" role="status">{updateText(state, en)}</p>
    {state.checkedAt && <p className="launcher-update-checked">{en ? 'Last checked' : 'Проверено'}: <time dateTime={new Date(state.checkedAt).toISOString()} data-no-translate>{new Intl.DateTimeFormat(en ? 'en-US' : 'ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(state.checkedAt))}</time></p>}
    <UpdateProgress state={state} en={en} />
    {state.status === 'error' && state.error && <p className="launcher-update-error" data-no-translate>{state.error}</p>}
    <div className="launcher-update-actions">
      <button type="button" className="outline-button" disabled={busy} onClick={() => void updates.check()}>{state.status === 'checking' ? (en ? 'Checking…' : 'Проверка…') : (en ? 'Check for updates' : 'Проверить обновления')}</button>
      {canInstall && <button type="button" className="button" disabled={busy} onClick={() => void updates.install()}>{en ? 'Download and install' : 'Скачать и установить'}</button>}
    </div>
  </section>
}
function retainNotificationFocus(button: HTMLButtonElement) {
  // Native commands disable or replace the action before their promise settles.
  if (button === document.activeElement) button.closest('.notifications-panel')?.querySelector<HTMLButtonElement>('.notifications-close')?.focus({ preventScroll: true })
}

export function UpdateNotification({ updates, language }: { updates: LauncherUpdates; language: string }) {
  const en = language === 'en'
  const { state, busy } = updates
  if (!hasUpdateNotification(state)) return null
  const canInstall = state.status === 'available' || state.status === 'ready'
  return <div className="notification-log notification-update" data-state={state.status}>
    <div className="notification-log-header"><strong data-no-translate>KuroLauncher {state.version}</strong><button type="button" className="icon-button update-dismiss" aria-label={en ? 'Dismiss update notification' : 'Скрыть уведомление об обновлении'} disabled={busy} onClick={event => {
      retainNotificationFocus(event.currentTarget)
      void updates.dismiss()
    }}>×</button></div>
    <p className="launcher-update-status" role="status">{updateText(state, en)}</p>
    {state.notes && <p className="launcher-update-notes" data-no-translate>{state.notes}</p>}
    <UpdateProgress state={state} en={en} />
    {state.status === 'error' && state.error && <p className="launcher-update-error" data-no-translate>{state.error}</p>}
    {canInstall && <button type="button" className="button" disabled={busy} onClick={event => { retainNotificationFocus(event.currentTarget); void updates.install() }}>{en ? 'Download and install' : 'Скачать и установить'}</button>}
    {state.releaseUrl && <button type="button" className="outline-button" onClick={() => void window.launcher.openExternal(state.releaseUrl!)}>{en ? 'Release notes on GitHub' : 'Описание релиза на GitHub'}</button>}
  </div>
}
