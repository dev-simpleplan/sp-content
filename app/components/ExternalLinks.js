"use client";

import { useEffect } from "react";

// Every link that leaves this site opens in a new tab, wherever it is used
// (footer socials, CMS rich text, buttons, ...). Mounted once in the layout.
//
// The attributes are set on the <a> itself (not on click), so right-click,
// middle-click and "copy link" behave normally. A MutationObserver covers
// links that render later (CMS data, route changes).
//
// mailto:, tel: and other non-http links are left alone.

function markExternal(a) {
  if (a.hasAttribute("download")) return;

  const href = a.getAttribute("href");
  if (!href) return;

  let url;
  try {
    url = new URL(href, window.location.href);
  } catch {
    return;
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") return;
  if (url.origin === window.location.origin) return;

  if (a.target !== "_blank") a.target = "_blank";

  // noopener: the new tab cannot reach back into this one via window.opener
  const rel = new Set((a.getAttribute("rel") || "").split(/\s+/).filter(Boolean));
  rel.add("noopener");
  rel.add("noreferrer");
  a.setAttribute("rel", [...rel].join(" "));
}

function scan(root) {
  if (root.nodeType !== 1) return;
  if (root.tagName === "A") markExternal(root);
  root.querySelectorAll?.("a[href]").forEach(markExternal);
}

export default function ExternalLinks() {
  useEffect(() => {
    scan(document.body);

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === "attributes") markExternal(m.target);
        else m.addedNodes.forEach(scan);
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["href"],
    });

    return () => observer.disconnect();
  }, []);

  return null;
}
