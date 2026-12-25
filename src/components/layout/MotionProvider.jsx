import { LazyMotion, MotionConfig } from 'motion/react'

// Features do Motion (domMax: animações, drag, layoutId) num chunk à parte.
const loadFeatures = () => import('../../lib/motion-features').then((m) => m.default)

/** Ativa as animações <m.*> só nas apps (o Hub não precisa do Motion). */
export function MotionProvider({ children }) {
  return (
    <LazyMotion features={loadFeatures}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  )
}
