import { forwardRef, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { motion, useIsPresent, useReducedMotion } from 'framer-motion'
import type { HTMLMotionProps } from 'framer-motion'
import { hasUpdateNotification, UpdateNotification, type LauncherUpdates } from './LauncherUpdates'
import { motionEase, motionTiming } from './motion'

/** Shared, interruptible transitions. No timers or animation-completion state. */
export function createNotificationMotion(reduced: boolean) {
  const tween = (duration: number) => ({
    type: 'tween' as const,
    duration: reduced ? 0 : duration,
    ease: motionEase
  })
  const position = tween(motionTiming.layout)
  const content = {
    initial: reduced ? false as const : { opacity: 0, y: 6 },
    animate: { opacity: 1, y: 0, transition: tween(motionTiming.enter) },
    exit: { opacity: 0, y: reduced ? 0 : -4, transition: tween(motionTiming.exit) },
    transition: { ...position, layout: position }
  }

  return {
    reduced,
    position,
    feedback: tween(motionTiming.feedback),
    panel: {
      initial: reduced ? false as const : { opacity: 0, y: -8, scale: 0.985 },
      animate: { opacity: 1, y: 0, scale: 1, transition: tween(motionTiming.enter) },
      exit: { opacity: 0, y: reduced ? 0 : -4, scale: reduced ? 1 : 0.99, transition: tween(motionTiming.exit) },
      transition: { ...position, layout: position },
      style: { transformOrigin: 'top right' }
    },
    content,
    row: {
      ...content,
      layout: 'position' as const,
      // Text is only translated, never squashed during deletion/reordering.
      style: { transformOrigin: 'top center' }
    },
    action: {
      ...content,
      layout: 'position' as const,
      initial: reduced ? false as const : { opacity: 0, y: 4 }
    },
    dot: {
      initial: reduced ? false as const : { opacity: 0, scale: 0.6 },
      animate: { opacity: 1, scale: 1, transition: tween(motionTiming.feedback) },
      exit: { opacity: 0, scale: reduced ? 1 : 0.6, transition: tween(motionTiming.exit) }
    }
  }
}

export function useNotificationMotion() {
  const reduced = Boolean(useReducedMotion())
  return useMemo(() => createNotificationMotion(reduced), [reduced])
}

type PanelMotionProps = Omit<HTMLMotionProps<'section'>, 'children' | 'layout' | 'initial' | 'animate' | 'exit' | 'transition'> & { children: ReactNode }

/**
 * The inner box keeps its natural height while the outside follows it.
 * Unlike FLIP size scaling, this does not stretch the text or controls.
 * The observed box must not inherit the animated outer height (see its CSS).
 */
export const NotificationPanelMotion = forwardRef<HTMLElement, PanelMotionProps>(function NotificationPanelMotion({ children, style, ...props }, forwardedRef) {
  const noticeMotion = useNotificationMotion()
  const present = useIsPresent()
  const node = useRef<HTMLElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const presentRef = useRef(present)
  const [height, setHeight] = useState<number | null>(null)
  presentRef.current = present

  useImperativeHandle(forwardedRef, () => node.current!, [])
  useLayoutEffect(() => {
    if (node.current) node.current.inert = !present
  }, [present])

  useLayoutEffect(() => {
    const observed = inner.current
    const panel = node.current
    if (!observed || !panel) return
    const measure = () => {
      if (!presentRef.current) return
      const outerStyle = getComputedStyle(panel)
      const borders = (parseFloat(outerStyle.borderTopWidth) || 0) + (parseFloat(outerStyle.borderBottomWidth) || 0)
      // offsetHeight is unaffected by the panel's temporary enter/exit scale.
      const next = observed.offsetHeight + borders
      setHeight(previous => previous !== null && Math.abs(previous - next) < 1 ? previous : next)
    }
    measure()
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure)
      return () => window.removeEventListener('resize', measure)
    }
    const observer = new ResizeObserver(measure)
    observer.observe(observed)
    return () => observer.disconnect()
  }, [present])

  return (
    <motion.section
      {...props}
      ref={node}
      {...noticeMotion.panel}
      aria-hidden={!present || props['aria-hidden']}
      animate={{
        ...noticeMotion.panel.animate,
        height: height ?? 'auto',
        transition: { ...noticeMotion.panel.animate.transition, height: noticeMotion.position }
      }}
      style={{ ...noticeMotion.panel.style, ...style, pointerEvents: present ? style?.pointerEvents : 'none' }}
    >
      <div ref={inner} className="notifications-panel-inner">{children}</div>
    </motion.section>
  )
})

type UpdateMotionProps = { updates: LauncherUpdates; language: string }

/**
 * A removed update keeps its last visible content until AnimatePresence exits.
 * Inert is applied before paint, so a departing card cannot install an update.
 * forwardRef lets mode="popLayout" measure the actual card, not a wrapper box.
 */
export const NotificationUpdateMotion = forwardRef<HTMLLIElement, UpdateMotionProps>(function NotificationUpdateMotion({ updates, language }, forwardedRef) {
  const noticeMotion = useNotificationMotion()
  const present = useIsPresent()
  const node = useRef<HTMLLIElement>(null)
  const previous = useRef(updates)
  if (present && hasUpdateNotification(updates.state)) previous.current = updates
  const visibleUpdates = present && hasUpdateNotification(updates.state) ? updates : previous.current

  useImperativeHandle(forwardedRef, () => node.current!, [])
  useLayoutEffect(() => {
    const card = node.current
    if (!card) return
    if (!present && card.contains(document.activeElement)) {
      card.closest('.notifications-panel')?.querySelector<HTMLButtonElement>('.notifications-close')?.focus({ preventScroll: true })
    }
    card.inert = !present
  }, [present])

  return (
    <motion.li
      ref={node}
      {...noticeMotion.row}
      className="notification-update-wrap"
      aria-hidden={!present || undefined}
      style={{ ...noticeMotion.row.style, pointerEvents: present ? undefined : 'none' }}
    >
      <UpdateNotification updates={visibleUpdates} language={language} />
    </motion.li>
  )
})
