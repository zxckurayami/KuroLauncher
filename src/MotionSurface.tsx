import { forwardRef, useImperativeHandle, useLayoutEffect, useRef } from 'react'
import { motion, useIsPresent, useReducedMotion, type HTMLMotionProps } from 'framer-motion'
import { motionEase, motionTiming } from './motion'

type Props = HTMLMotionProps<'div'> & { kind?: 'menu' | 'modal' | 'backdrop' }

/** Departing popovers remain visible, but cannot receive stale clicks or focus. */
export const MotionSurface = forwardRef<HTMLDivElement, Props>(function MotionSurface({ kind = 'menu', style, ...props }, forwardedRef) {
  const node = useRef<HTMLDivElement>(null)
  const present = useIsPresent()
  const reduced = Boolean(useReducedMotion())
  useImperativeHandle(forwardedRef, () => node.current!, [])
  useLayoutEffect(() => {
    const surface = node.current
    if (!surface) return
    if (!present && kind === 'menu' && surface.contains(document.activeElement)) {
      surface.parentElement?.querySelector<HTMLButtonElement>('button[aria-haspopup="listbox"]')?.focus({ preventScroll: true })
    }
    surface.inert = !present
  }, [present, kind])
  const offset = kind === 'modal' ? 8 : kind === 'menu' ? 4 : 0
  return <motion.div
    initial={reduced ? false : { opacity: 0, y: offset, scale: kind === 'modal' ? 0.985 : 1 }}
    animate={{ opacity: 1, y: 0, scale: 1 }}
    exit={{ opacity: 0, y: reduced ? 0 : offset / 2, scale: !reduced && kind === 'modal' ? 0.99 : 1, transition: { duration: reduced ? 0 : motionTiming.exit } }}
    transition={{ type: 'tween', ease: motionEase, duration: reduced ? 0 : kind === 'menu' ? motionTiming.layout : motionTiming.enter }}
    {...props}
    ref={node}
    aria-hidden={!present || props['aria-hidden']}
    style={{ ...style, pointerEvents: present ? style?.pointerEvents : 'none' }}
  />
})
