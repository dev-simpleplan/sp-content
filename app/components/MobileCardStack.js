"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { ScrollTrigger } from "gsap/ScrollTrigger";

// Phones only: the cards that pin and stack on top of each other.
const TRACKS = ".we-are-proud-in, .ttb-track, .ybl-track, .we-are-proud-in-company";
const MOBILE_QUERY = "(max-width: 767px)";

// A plain `top: 20px` breaks this effect on small screens:
//  - a card taller than the screen pins before its lower half was ever seen;
//  - a card shorter than the one under it leaves that one peeking out below.
// So each card gets its own pin position and a minimum height:
//  - tall card: pins only once its bottom edge has come on screen;
//  - every card: at least as tall as what the card under it still shows.
function layoutTrack(track, isMobile) {
  const cards = Array.from(track.children);
  cards.forEach((card) => {
    card.style.removeProperty("top");
    card.style.removeProperty("min-height");
  });
  if (!isMobile) return;

  const viewport = window.innerHeight;
  let covered = 0;

  cards.forEach((card) => {
    const style = getComputedStyle(card);
    if (style.position !== "sticky") return;

    const base = parseFloat(style.getPropertyValue("--stack-top")) || 20;
    const natural = card.offsetHeight;
    const height = Math.max(natural, covered);

    if (height > natural) card.style.minHeight = `${height}px`;
    card.style.top = `${Math.min(base, viewport - height)}px`;
    covered = Math.min(height, viewport - base);
  });
}

export default function MobileCardStack() {
  const pathname = usePathname();

  useEffect(() => {
    const mobile = window.matchMedia(MOBILE_QUERY);
    let frame = 0;
    let lastHeight = 0;

    const update = () => {
      frame = 0;
      document.querySelectorAll(TRACKS).forEach((track) => {
        layoutTrack(track, mobile.matches);
        Array.from(track.children).forEach((card) => resizeObserver.observe(card));
      });
      // Sections pinned further down need new start points if the page grew.
      const height = document.documentElement.scrollHeight;
      if (lastHeight && Math.abs(height - lastHeight) > 2) ScrollTrigger.refresh();
      lastHeight = height;
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    // Cards arrive after the data loads, and grow as their images load.
    const resizeObserver = new ResizeObserver(schedule);
    const mutationObserver = new MutationObserver(schedule);
    mutationObserver.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", schedule);
    mobile.addEventListener("change", schedule);
    schedule();

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      window.removeEventListener("resize", schedule);
      mobile.removeEventListener("change", schedule);
    };
  }, [pathname]);

  return null;
}
