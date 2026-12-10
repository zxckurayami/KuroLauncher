import { useEffect, useMemo, useRef } from 'react'
import { flushSync } from 'react-dom'
import { motionEase, motionTiming } from './motion'

export type UiMotionKind = 'page' | 'appearance'
type Commit = () => void

interface UiMotionHost {
  document?: Document
  window?: Window
  flush?: (commit: Commit) => void
}

/** Kept separate from React so cancellation and rapid mixed requests can be tested. */
export function createUiMotionController(host: UiMotionHost) {
  const doc = host.document
  const win = host.window
  const flush = host.flush || flushSync
  const pending = new Map<UiMotionKind, Commit>()
  let generation = 0
  let alive = true
  let started = false
  let media: MediaQueryList | undefined
  let reduced = false
  let active: ViewTransition | undefined
  let fallback: Animation | undefined

  const clearMarker = (request: number) => {
    if (request === generation && doc?.documentElement) delete doc.documentElement.dataset.uiTransition
  }

  const cancelCurrent = () => {
    try { active?.skipTransition() } catch { /* A completed transition has nothing to skip. */ }
    active = undefined
    try { fallback?.cancel() } catch { /* The element might already have been detached. */ }
    fallback = undefined
  }

  const commitPending = (request: number) => {
    // skipTransition() does not cancel its update callback. Stale callbacks must
    // never consume a newer request's pending commits or overwrite its marker.
    if (!alive || request !== generation) return false
    const commits = [...pending.values()]
    pending.clear()
    flush(() => { for (const commit of commits) commit() })
    return alive && request === generation
  }

  const finish = (request: number) => {
    if (request !== generation) return
    active = undefined
    fallback = undefined
    clearMarker(request)
  }

  const fallbackCommit = (request: number, kind: UiMotionKind, animate: boolean) => {
    if (!commitPending(request)) return
    const target = kind === 'page'
      ? doc?.querySelector<HTMLElement>('.content')
      : doc?.querySelector<HTMLElement>('.app-shell') || doc?.body
    if (!animate || !target?.isConnected || typeof target.animate !== 'function') {
      finish(request)
      return
    }
    try {
      const animation = target.animate(kind === 'page'
        ? [{ opacity: 0.92, transform: 'translateY(6px)' }, { opacity: 1, transform: 'translateY(0)' }]
        : [{ opacity: 0.94 }, { opacity: 1 }], {
        duration: (kind === 'appearance' ? motionTiming.appearance : motionTiming.enter) * 1000,
        easing: `cubic-bezier(${motionEase.join(', ')})`
      })
      fallback = animation
      void animation.finished.then(() => finish(request), () => finish(request))
    } catch {
      finish(request)
    }
  }

  const onMotionPreference = (event: MediaQueryListEvent) => {
    reduced = event.matches
    if (!reduced || !alive) return
    const request = ++generation
    cancelCurrent()
    try { commitPending(request) } finally { finish(request) }
  }

  const start = () => {
    if (started) return
    alive = true
    started = true
    if (typeof win?.matchMedia === 'function') {
      media = win.matchMedia('(prefers-reduced-motion: reduce)')
      reduced = media.matches
      media.addEventListener('change', onMotionPreference)
    }
  }

  const run = (kind: UiMotionKind, commit: Commit) => {
    if (!alive) return
    pending.set(kind, commit)
    const request = ++generation
    cancelCurrent()
    const effectiveKind: UiMotionKind = pending.has('appearance') ? 'appearance' : 'page'
    const root = doc?.documentElement
    const renderable = Boolean(root?.isConnected && !doc?.hidden && doc?.visibilityState !== 'hidden' && doc?.readyState !== 'loading')
    if (root) root.dataset.uiTransition = effectiveKind

    if (reduced || !renderable) {
      try { commitPending(request) } finally { finish(request) }
      return
    }
    if (typeof doc?.startViewTransition !== 'function') {
      try { fallbackCommit(request, effectiveKind, true) } catch (error) { finish(request); throw error }
      return
    }
    try {
      const transition = doc.startViewTransition(() => { commitPending(request) })
      active = transition
      // Skipping before capture legitimately rejects ready. The update callback
      // and finished promises are observed too, so rapid clicks cannot create
      // unhandled promise rejections.
      void transition.ready.catch(() => {})
      void transition.updateCallbackDone.catch(() => {})
      void transition.finished.then(() => finish(request), error => {
        finish(request)
        if (alive && request === generation) console.error('UI transition failed', error)
      })
    } catch {
      // Missing native support or a document that became unavailable must not
      // prevent the requested settings/navigation state from being committed.
      try { fallbackCommit(request, effectiveKind, false) } catch (error) { finish(request); throw error }
    }
  }

  const dispose = () => {
    alive = false
    started = false
    ++generation
    cancelCurrent()
    pending.clear()
    media?.removeEventListener('change', onMotionPreference)
    media = undefined
    clearMarker(generation)
  }

  return { run, start, dispose }
}

/** A single coordinator; it never clones DOM, remounts forms or blocks input. */
export function useUiMotion() {
  const controllerRef = useRef<ReturnType<typeof createUiMotionController> | null>(null)
  if (!controllerRef.current) {
    controllerRef.current = createUiMotionController({
      document: typeof document === 'undefined' ? undefined : document,
      window: typeof window === 'undefined' ? undefined : window
    })
  }
  const controller = controllerRef.current
  useEffect(() => { controller.start(); return controller.dispose }, [controller])
  return useMemo(() => ({ run: controller.run }), [controller])
}
