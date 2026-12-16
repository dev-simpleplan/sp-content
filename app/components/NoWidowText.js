"use client";

import { useEffect } from "react";

// Stops a paragraph/heading from ending on a single word ("widow").
// The last two words of every block of text are glued with a no-break space,
// so the last line always carries at least two words. Runs after hydration
// and again whenever the DOM changes (CMS content, route changes), and only
// touches text nodes - no markup is added, so layouts/animations are safe.
// If the two words don't fit on one line (small screens, big headings) they
// are left alone so the last word can wrap instead of overflowing.
// Opt out for any element with the attribute data-no-widow.
const NBSP = "\u00A0";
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

// Narrowest width available to the text. Ancestors are checked too because
// flex/grid items grow to fit an unbreakable pair instead of staying inside.
function availableWidth(el) {
  let width = document.documentElement.clientWidth;
  for (let node = el; node && node !== document.body; node = node.parentElement) {
    if (!node.clientWidth) continue; // inline elements report 0
    const s = getComputedStyle(node);
    const inner = node.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
    if (inner > 0) width = Math.min(width, inner);
  }
  return width;
}

function fitsOnOneLine(textNode, ranges) {
  const range = document.createRange();
  let width = 0;
  for (const [start, end] of ranges) {
    range.setStart(textNode, start);
    range.setEnd(textNode, end);
    for (const rect of range.getClientRects()) width += rect.width;
  }
  if (!width) return false; // hidden - can't measure, so don't risk it
  const el = textNode.parentElement;
  const space = parseFloat(getComputedStyle(el).fontSize) * 0.3;
  return width + space <= availableWidth(el);
}

// text nodes we changed -> values, so a resize can start over
const glued = new Map();

function restore() {
  for (const [node, { before, after }] of glued) {
    if (node.nodeValue === after) node.nodeValue = before;
  }
  glued.clear();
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
  if (last.includes(NBSP)) return; // already glued - never chain more words
  const prevWord = head.match(/[^ \t\n\r\u00A0]+$/);
  if (!prevWord || prevWord[0].length + last.length + 1 > MAX_PAIR) return;
  const lastStart = idx + gap.length;
  const fits = fitsOnOneLine(textNode, [
    [head.length - prevWord[0].length, head.length],
    [lastStart, lastStart + last.length],
  ]);
  if (!fits) return;
  const after = head + NBSP + last + trail;
  glued.set(textNode, { before: value, after });
  textNode.nodeValue = after;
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

    // Only width changes matter (mobile toolbars fire resize on scroll).
    let lastWidth = window.innerWidth;
    const onResize = () => {
      if (window.innerWidth === lastWidth) return;
      lastWidth = window.innerWidth;
      restore();
      schedule();
    };
    window.addEventListener("resize", onResize);

    return () => {
      window.removeEventListener("resize", onResize);
      clearTimeout(timer);
      observer.disconnect();
    };
  }, []);
  return null;
}
