/** Shared seconds-based timing for CSS, Framer Motion and native view transitions. */
export const motionEase: [number, number, number, number] = [0.25, 0.1, 0.25, 1]

export const motionTiming = Object.freeze({
  feedback: 0.20,
  enter: 0.48,
  exit: 0.30,
  layout: 0.40,
  appearance: 0.64
})
