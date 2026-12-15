"use client";

import { useEffect, useRef, useState } from "react";
import { getImageUrl } from "./getImageUrl";
import { useVideoAutoPause } from "../lib/useVideoAutoPause";

const CHECK_ICON = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);

const getText = (node) =>
  (node?.children || []).map((child) => child.text ?? getText(child)).join("");

const getYoutubeId = (url) =>
  url?.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/))([^&?/]+)/)?.[1] || "";

function Arrow() {
  return (
    <span className="arrow-wrap" aria-hidden="true">
      <svg className="arrow arrow-1" width="12" height="12" viewBox="0 0 12 12" fill="none">
        <path d="M0.878125 11.6667L0 10.7885L9.53854 1.25H3.75V0H11.6667V7.91667H10.4167V2.12813L0.878125 11.6667Z" fill="currentColor" />
      </svg>
      <svg className="arrow arrow-2" width="12" height="12" viewBox="0 0 12 12" fill="none">
        <path d="M0.878125 11.6667L0 10.7885L9.53854 1.25H3.75V0H11.6667V7.91667H10.4167V2.12813L0.878125 11.6667Z" fill="currentColor" />
      </svg>
    </span>
  );
}

export default function PaidCourse({ id, data }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const mediaRef = useRef(null);
  const iframeRef = useRef(null);
  const timeRef = useRef(0); // latest playback time reported by the player
  const [resumeAt, setResumeAt] = useState(0); // where the next play starts

  const videoId = data ? getYoutubeId(data.videourl) : "";

  // Paused / finished inside the player: go back to the thumbnail instead of
  // leaving a frozen frame. The player reports its time, so play continues
  // from where it stopped.
  useEffect(() => {
    if (!isPlaying) return undefined;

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
      if (!d) return;

      if (d.event === "infoDelivery" && typeof d.info?.currentTime === "number") {
        timeRef.current = d.info.currentTime;
      }
      const state =
        d.event === "onStateChange" ? d.info : d.info?.playerState;
      if (state === 2) {
        setResumeAt(Math.floor(timeRef.current));
        setIsPlaying(false);
      }
      if (state === 0) {
        timeRef.current = 0;
        setResumeAt(0);
        setIsPlaying(false);
      }
    };

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [isPlaying]);

  // Scrolled out of view: stop; the visitor presses play to continue.
  useVideoAutoPause(mediaRef, () => {
    if (!isPlaying) return;
    setResumeAt(Math.floor(timeRef.current));
    setIsPlaying(false);
  });

  if (!data) return null;

  const blocks = data.description || [];
  const heading = blocks.find((block) => block.type === "heading");
  const rest = blocks.filter((block) => block !== heading);

  return (
    <section className="paid-course" id={id}>
      <div className="container">
        <div className="paid-course__inner gap-left">
          <h2 className="reveal-heading">{data.title}</h2>

          <div className="paid-course__card">
            <div ref={mediaRef} className="paid-course__media">
              {isPlaying && videoId ? (
                <iframe
                  ref={iframeRef}
                  onLoad={() =>
                    iframeRef.current?.contentWindow?.postMessage(
                      JSON.stringify({ event: "listening", id: 1, channel: "widget" }),
                      "*"
                    )
                  }
                  src={`https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1&playsinline=1&enablejsapi=1&start=${resumeAt}`}
                  allow="autoplay; encrypted-media; fullscreen"
                  allowFullScreen
                  title={getText(heading) || data.title}
                />
              ) : (
                <>
                  {data.image && (
                    <img
                      src={getImageUrl(data.image, "large")}
                      alt={data.image.alternativeText || getText(heading) || "Paid course"}
                      draggable={false}
                    />
                  )}
                  <button
                    type="button"
                    className="paid-course__play"
                    aria-label="Play course preview"
                    onClick={() => videoId && setIsPlaying(true)}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </button>
                </>
              )}
            </div>

            <div className="paid-course__top">
              {heading && <h3>{getText(heading)}</h3>}
              {data.price && <span className="paid-course__price">{data.price}</span>}
            </div>

            {rest.map((block, index) => {
              if (block.type === "list") {
                return (
                  <ul className="paid-course__list" key={index}>
                    {(block.children || []).map((item, itemIndex) => (
                      <li key={itemIndex}>
                        {CHECK_ICON}
                        <span>{getText(item)}</span>
                      </li>
                    ))}
                  </ul>
                );
              }

              const text = getText(block).trim();
              return text ? (
                <p className="paid-course__text" key={index}>
                  {text}
                </p>
              ) : null;
            })}

            {data.cta_text && (
              <a
                href={data.cta_link || "#"}
                className="paid-course__cta custom-btn"
              >
                <span>{data.cta_text}</span>
                <Arrow />
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
