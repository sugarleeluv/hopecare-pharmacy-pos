import type { Transition, Variants } from "framer-motion";

/**
 * Apple ProMotion (iPhone 120Hz)-inspired zero-delay motion curves and
 * critically-damped springs. Compositor-friendly (transform & opacity only)
 * for instant, lag-free switching across /admin.
 */
export const IOS_EASE = [0.22, 1, 0.36, 1] as const;

export const IOS_SPRING_PILL: Transition = {
  type: "spring",
  stiffness: 680,
  damping: 42,
  mass: 0.55,
};

export const IOS_SPRING_SURFACE: Transition = {
  type: "spring",
  stiffness: 560,
  damping: 38,
  mass: 0.6,
};

export const IOS_SPRING_TAP: Transition = {
  type: "spring",
  stiffness: 750,
  damping: 36,
  mass: 0.45,
};

export const ADMIN_PANEL_TRANSITION: Transition = {
  duration: 0.1,
  ease: IOS_EASE,
  delay: 0,
};

export const ADMIN_HEADER_TRANSITION: Transition = {
  duration: 0.08,
  ease: IOS_EASE,
  delay: 0,
};

export const ADMIN_PANEL_VARIANTS: Variants = {
  initial: { opacity: 0.92, y: 4 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, transition: { duration: 0.05 } },
};

export const ADMIN_SESSION_VARIANTS: Variants = {
  initial: { opacity: 0.92, y: 4 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, transition: { duration: 0.05 } },
};

export const ADMIN_MODAL_BACKDROP_VARIANTS: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
};

export const ADMIN_MODAL_CONTENT_VARIANTS: Variants = {
  initial: { opacity: 0, scale: 0.97, y: 6 },
  animate: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: IOS_SPRING_SURFACE,
  },
  exit: {
    opacity: 0,
    scale: 0.98,
    y: 4,
    transition: { duration: 0.09, ease: IOS_EASE },
  },
};
