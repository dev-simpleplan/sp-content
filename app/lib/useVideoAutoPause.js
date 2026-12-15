"use client";

import { useEffect, useRef } from "react";

// Calls `onLeave` whenever the element in `ref` is (almost) scrolled out of
// view. Used by the video players so a video — especially one playing with
// sound — stops by itself when the visitor scrolls past it. `onLeave` must be
// safe to call repeatedly (it also fires once on mount if the element starts
// off-screen) and always sees the latest props/state.
export function useVideoAutoPause(ref, onLeave, minVisible = 0.2) {
  const latest = useRef(onLeave);
  latest.current = onLeave;

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || entry.intersectionRatio < minVisible) {
          latest.current?.();
        }
      },
      { threshold: [0, minVisible] }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, minVisible]);
}
