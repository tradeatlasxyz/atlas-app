"use client";

import { useCallback } from "react";
import type { MotionProps } from "framer-motion";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

function toInstantMotion(props: MotionProps): MotionProps {
  const next: MotionProps = { ...props };
  delete next.initial;
  delete next.animate;
  delete next.exit;
  delete next.whileHover;
  delete next.whileTap;
  delete next.whileInView;
  next.transition = { duration: 0 };
  return next;
}

export function useMotionSafe() {
  const prefersReducedMotion = usePrefersReducedMotion();

  const motionSafe = useCallback(
    (props: MotionProps = {}) =>
      prefersReducedMotion ? toInstantMotion(props) : props,
    [prefersReducedMotion],
  );

  return {
    prefersReducedMotion,
    motionSafe,
  };
}
