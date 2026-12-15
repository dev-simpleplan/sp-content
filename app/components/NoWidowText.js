"use client";

import { useEffect } from "react";

// Stops a paragraph/heading from ending on a single word ("widow").
// The last two words of every block of text are glued with a no-break space,
// so the last line always carries at least two words. Runs after hydration
// and again whenever the DOM changes (CMS content, route changes), and only
// touches text nodes - no markup is added, so layouts/animations are safe.
// Opt out for any element with the attribute data-no-widow.
const NBSP = " ";
const MAX_PAIR = 32; // don't glue very long pairs (could overflow small screens)
const SKIP = "SCRIPT,STYLE,NOSCRIPT,TEXTAREA,INPUT,SELECT,CODE,PRE,SVG,IFRAME,VIDEO,CANVAS";

const isInline = (el) => {
  const d = getComputedStyle(el).display;
  return d === "inline" || d === "contents";
};

function hasTextAfter(node) {
  // true if any visible text follows `node` inside its block container
  let cur = node;
  while (cur) {
    for (let sib = cur.nextSibling; sib; sib = sib.nextSibling) {
      if (sib.nodeType === 3 && sib.nodeValue.trim()) return true;
      if (sib.nodeType === 1 && sib.nodeName !== "BR" && sib.textContent.trim()) return true;
      if (sib.nodeName === "BR") return false;
    }
    const parent = cur.parentElement;
    if (!parent || !isInline(parent)) return false;
    cur = parent;
  }
  return false;
}

function fix(textNode) {
  const value = textNode.nodeValue;
  if (!value || value.length < 5) return;
  const trimmedEnd = value.replace(/\s+$/, "");
  const trail = value.slice(trimmedEnd.length);
  const idx = trimmedEnd.search(/[ \t\n\r]+(?=[^ \t\n\r]*$)/); // whitespace before the last word
  if (idx <= 0) return; // single word, or nothing before it in this node
  const gap = trimmedEnd.slice(idx).match(/^[ \t\n\r]+/)[0];
  const head = trimmedEnd.slice(0, idx);
  const last = trimmedEnd.slice(idx + gap.length);
  const prevWord = head.match(/[^ \t\n\r ]+$/);
  if (!prevWord || prevWord[0].length + last.length + 1 > MAX_PAIR) return;
  textNode.nodeValue = head + NBSP + last + trail;
}

function run(root) {
  if (!root) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(n) {
      const p = n.parentElement;
      if (!p || !n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
      if (p.closest(`${SKIP.toLowerCase()},[data-no-widow],[contenteditable="true"]`)) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  const nodes = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) nodes.push(n);
  for (const n of nodes) if (!hasTextAfter(n)) fix(n);
}

export default function NoWidowText() {
  useEffect(() => {
    let timer = null;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const job = () => run(document.body);
        if ("requestIdleCallback" in window) window.requestIdleCallback(job, { timeout: 800 });
        else job();
      }, 200);
    };
    schedule();
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    if (document.fonts?.ready) document.fonts.ready.then(schedule);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, []);
  return null;
}
