"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { getImageUrl } from "./getImageUrl";
import "./VideoAnimated.css";

export default function VideoAnimated({ id, data }) {
  const sectionRef = useRef(null);
  const frameRef = useRef(null);
  const innerRef = useRef(null);
  const iframeRef = useRef(null);

  // started: the video has played at least once (iframe stays mounted after).
  // isPlaying: video is meant to be playing; otherwise thumbnail + play icon.
  const [started, setStarted] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  // The video autoplays muted when the section scrolls into view; sound is only
  // turned on by the visitor (speaker button next to play/pause).
  const [muted, setMuted] = useState(true);

  const startedRef = useRef(false);
  const isPlayingRef = useRef(false);
  const mutedRef = useRef(true);
  const playedRef = useRef(false); // YouTube has reported "playing"

  // ===============================
  // API DATA
  // ===============================
  const section = data || {};

  const sectionLabel = section.section_label || "";

  const thumbnail = section.thumbnail?.url
    ? getImageUrl(section.thumbnail)
    : "";

  const videoId = section.videourl
    ? section.videourl.match(
        /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/))([^&?/]+)/
      )?.[1] || ""
    : "";

  // The iframe is mounted the first time the section comes into view. It starts
  // muted (mute=1) because browsers block autoplay with sound. Everything YouTube would draw
  // on top of the picture is switched off here: controls=0 (control bar),
  // disablekb (keyboard shortcuts), fs=0 (fullscreen button),
  // iv_load_policy=3 (annotations), cc_load_policy=0 (captions), rel=0.
  // The player UI lives inside a cross-origin iframe, so it can't be styled or
  // hidden from our CSS/JS — these URL parameters are the supported way.
  const YT_SRC = `https://www.youtube.com/embed/${videoId}?autoplay=1&mute=1&loop=1&playlist=${videoId}&controls=0&disablekb=1&fs=0&iv_load_policy=3&cc_load_policy=0&modestbranding=1&rel=0&playsinline=1&enablejsapi=1`;

  const postCmd = (func) => {
    iframeRef.current?.contentWindow?.postMessage(
      JSON.stringify({
        event: "command",
        func,
        args: [],
      }),
      "*"
    );
  };

  const setPlaying = (v) => {
    isPlayingRef.current = v;
    setIsPlaying(v);
  };

  // Applies the visitor's mute choice to the player.
  const applyAudio = () => {
    postCmd(mutedRef.current ? "mute" : "unMute");
  };

  // Play, or resume from the current timestamp.
  const resume = () => {
    setPlaying(true);

    if (!startedRef.current) {
      startedRef.current = true;
      setStarted(true); // mounts the iframe; load/retry handlers start it
      return;
    }

    postCmd("playVideo");
    applyAudio();
  };

  // Pause in place and bring the thumbnail back (no frozen frame).
  const pause = () => {
    postCmd("pauseVideo");
    setPlaying(false);
  };

  const togglePlay = () => {
    if (isPlayingRef.current) pause();
    else resume();
  };

  const toggleMute = () => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
    applyAudio();
  };

  const handleIframeLoad = () => {
    iframeRef.current?.contentWindow?.postMessage(
      JSON.stringify({ event: "listening", id: 1, channel: "widget" }),
      "*"
    );
    if (isPlayingRef.current) {
      postCmd("playVideo");
      applyAudio();
    }
  };

  // Commands sent before the fresh iframe's player is ready are dropped, so
  // keep asking it to play until it reports "playing".
  useEffect(() => {
    if (!started) return;

    const onMessage = (e) => {
      if (e.source !== iframeRef.current?.contentWindow) return;

      let d = e.data;
      if (typeof d === "string") {
        try {
          d = JSON.parse(d);
        } catch {
          return;
        }
      }

      const state =
        d?.event === "onStateChange"
          ? d.info
          : d?.event === "infoDelivery"
          ? d.info?.playerState
          : undefined;

      if (state === 1) {
        playedRef.current = true;
        applyAudio();
      }
      // Paused from inside the player (e.g. a browser media key): keep our
      // state — and the thumbnail — in sync. (State 0 "ended" is ignored on
      // purpose: the video loops, so it restarts straight away.)
      if (state === 2 && isPlayingRef.current && playedRef.current) {
        setPlaying(false);
      }
    };

    window.addEventListener("message", onMessage);

    let tries = 0;
    const retry = setInterval(() => {
      tries += 1;

      if (playedRef.current || tries > 20 || !isPlayingRef.current) {
        clearInterval(retry);
        return;
      }

      // Still not playing after ~5s with sound turned on — most likely the
      // browser refused to play it with sound (strict autoplay rules, e.g. Safari): fall back to
      // muted playback so the video still plays;
      // the visitor can turn sound on with the speaker button.
      if (tries === 14 && !mutedRef.current) {
        mutedRef.current = true;
        setMuted(true);
      }

      if (isPlayingRef.current) {
        postCmd("playVideo");
        applyAudio();
      }
    }, 400);

    return () => {
      window.removeEventListener("message", onMessage);
      clearInterval(retry);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started]);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);

    const mm = gsap.matchMedia();

    // Pinned scale-up only on screens >= 768px and when motion is welcome;
    // otherwise the CSS shows a plain static video.
    mm.add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
      const ctx = gsap.context(() => {
        gsap.fromTo(
          frameRef.current,
          {
            y: "30vh",
          },
          {
            y: "0vh",
            ease: "none",
            scrollTrigger: {
              trigger: sectionRef.current,
              start: "top bottom",
              end: "top top",
              scrub: true,
              // "30vh" is turned into pixels once; redo it on resize/rotate
              invalidateOnRefresh: true,
            },
          }
        );

        gsap.fromTo(
          innerRef.current,
          {
            scale: 0.62,
          },
          {
            scale: 1,
            ease: "none",
            scrollTrigger: {
              trigger: sectionRef.current,
              start: "top top",
              end: "bottom bottom",
              scrub: 1.5,
            },
          }
        );
      }, sectionRef);

      return () => ctx.revert();
    });

    // In view: autoplay (muted the first time). Out of view: pause, which also
    // silences it. If the visitor had turned sound on, it stays on when they
    // come back.
    const viewTrigger = ScrollTrigger.create({
      trigger: sectionRef.current,
      start: "top 70%",
      end: "bottom 30%",
      onToggle: (self) => {
        if (!videoId) return;
        if (self.isActive) {
          if (!isPlayingRef.current) resume();
        } else if (startedRef.current && isPlayingRef.current) {
          pause();
        }
      },
    });

    return () => {
      mm.revert();
      viewTrigger.kill();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId]);

  return (
    <section
      ref={sectionRef}
      className="va-section"
      id={id}
      data-sticky-section
    >
      <div className="va-sticky">
        <div ref={frameRef} className="va-frame">
          <div
            data-hide-side-rails
            ref={innerRef}
            className="va-inner"
            onClick={videoId ? togglePlay : undefined}
            style={
              thumbnail
                ? {
                    backgroundImage: `url(${thumbnail})`,
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                  }
                : {}
            }
          >
            {started && videoId && (
              <iframe
                ref={iframeRef}
                src={YT_SRC}
                allow="autoplay; encrypted-media"
                allowFullScreen
                onLoad={handleIframeLoad}
                title={sectionLabel || "SimplePlan Reel"}
              />
            )}

            {/* YouTube renders its own big center play/pause icon inside
                the iframe whenever the video is paused — controls=0 only
                hides the bottom control bar, not that overlay. Since the
                iframe has pointer-events:none (see CSS), that icon is
                purely visual and can't be clicked, so it's just confusing
                next to our own corner button. We can't reach into the
                cross-origin iframe to hide it directly, so instead we
                cover the whole frame with the poster image while paused —
                same idea as a native <video>'s poster reappearing on
                pause — leaving only our corner button visible/clickable. */}
            {!isPlaying && (
              <div
                className="va-pause-overlay"
                aria-hidden="true"
                style={
                  thumbnail
                    ? {
                        backgroundImage: `url(${thumbnail})`,
                        backgroundSize: "cover",
                        backgroundPosition: "center",
                      }
                    : {}
                }
              />
            )}

            <div className="va-controls" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className="va-ctrl-btn"
                onClick={toggleMute}
                aria-label={muted ? "Unmute" : "Mute"}
                aria-pressed={muted}
              >
                {muted ? (
                  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M3 9v6h4l5 4V5L7 9H3z" />
                    <path
                      d="M16 9l5 6M21 9l-5 6"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      fill="none"
                    />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M3 9v6h4l5 4V5L7 9H3z" />
                    <path
                      d="M15.5 8.5a5 5 0 010 7M18 6a8.5 8.5 0 010 12"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      fill="none"
                    />
                  </svg>
                )}
              </button>

              <button
                type="button"
                className="va-ctrl-btn va-play-btn"
                onClick={togglePlay}
                aria-label={isPlaying ? "Pause" : "Play"}
              >
                {isPlaying ? (
                  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <rect x="6" y="4" width="4" height="16" rx="1" />
                    <rect x="14" y="4" width="4" height="16" rx="1" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}