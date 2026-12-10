import { invoke, isTauri } from '@tauri-apps/api/core'
import { listen, type UnlistenFn } from '@tauri-apps/api/event'
import { getCurrentWindow } from '@tauri-apps/api/window'

type Listener = (...args: any[]) => void
type Subscription = { active: boolean; ready: Promise<void>; unlisten?: UnlistenFn; remove: () => void }
const subscriptions = new Map<string, Map<Listener, Subscription>>()

function subscribe(channel: string, callback: Listener) {
  let listeners = subscriptions.get(channel)
  if (!listeners) subscriptions.set(channel, listeners = new Map())
  const existing = listeners.get(callback)
  if (existing) return existing.remove
  const subscription: Subscription = { active: true, ready: Promise.resolve(), remove: () => {} }
  subscription.remove = () => {
    subscription.active = false
    if (listeners?.get(callback) === subscription) listeners.delete(callback)
    subscription.unlisten?.()
    subscription.unlisten = undefined
  }
  listeners.set(callback, subscription)
  subscription.ready = listen(channel, event => {
    if (subscription.active) callback(event, event.payload)
  }).then(unlisten => {
    if (subscription.active) subscription.unlisten = unlisten
    else unlisten()
  })
  void subscription.ready.catch(console.error)
  return subscription.remove
}
function remove(channel: string, callback?: Listener) {
  if (callback) subscriptions.get(channel)?.get(callback)?.remove()
  else [...(subscriptions.get(channel)?.values() || [])].forEach(item => item.remove())
}
async function command(method: string, args: unknown[] = []) {
  if (!isTauri()) throw new Error('Запустите KuroLauncher через npm run dev (Tauri).')
  await Promise.all([...subscriptions.values()].flatMap(map => [...map.values()].filter(s => s.active).map(s => s.ready)))
  try {
    return await invoke('launcher_command', { method, args })
  } catch (error) {
    throw error instanceof Error ? error : new Error(String(error))
  }
}
const events: Record<string, Function> = {}
for (const [name, channel] of [['Install', 'launcher:installProgress'], ['Launch', 'launcher:launchProgress'], ['Update', 'launcher:updateProgress']]) {
  events[`on${name}Progress`] = (callback: Listener) => subscribe(channel, callback)
  events[`remove${name}Progress`] = (callback: Listener) => remove(channel, callback)
}
window.launcher = new Proxy(events, {
  get(target, method: string) {
    if (method === 'then' || method === 'toJSON') return undefined
    return target[method] || ((...args: unknown[]) => command(method, args))
  }
}) as unknown as Window['launcher']
window.windowControls = {
  minimize: () => command('window:minimize'),
  toggleMaximize: () => command('window:toggleMaximize') as Promise<boolean>,
  isMaximized: () => command('window:isMaximized') as Promise<boolean>,
  close: () => command('window:close'),
  onMaximizeChange: callback => { subscribe('window:maximize-change', callback) },
  removeMaximizeChange: callback => remove('window:maximize-change', callback)
}
document.addEventListener('pointerdown', event => {
  const target = event.target instanceof Element ? event.target : null
  if (event.button !== 0 || !target?.closest('.titlebar') || target.closest('button,input,select,a,[role="button"]')) return
  event.preventDefault()
  void (event.detail === 2 ? command('window:toggleMaximize') : getCurrentWindow().startDragging()).catch(console.error)
})
