// `width` (optional, CSS px × device pixel ratio you want to support) asks the
// image proxy to downscale big originals. Quality is preserved (no upscaling,
// high-quality encode); omit it to get the untouched original.
export const getImageUrl = (image, format, width) => {
  try {
    if (!image || typeof image.url !== "string" || image.url.trim() === "") {
      return "/fallback-image.jpg";
    }

    const url = (format && image.formats?.[format]?.url) || image.url;

    // Cache-buster: changes whenever the file is replaced in Strapi, so the
    // browser/CDN never serves a stale copy of a re-uploaded image.
    const v = encodeURIComponent(image.updatedAt || image.hash || "");
    const proxy = (p) =>
      `/api/image-proxy?path=${encodeURIComponent(p)}${v ? `&v=${v}` : ""}${
        width ? `&w=${Math.round(width)}` : ""
      }`;

    if (url.startsWith("/")) {
      // Proxy through our own https origin so the browser never has to
      // fetch mixed content from the http-only Strapi backend.
      return proxy(url);
    }

    const parsed = new URL(url);

    if (parsed.protocol === "https:") {
      return parsed.href;
    }

    return proxy(parsed.pathname + parsed.search);
  } catch (error) {
    console.error("Error generating image URL:", error);
    return "/fallback-image.jpg";
  }
};

// Always returns a string so React renders an alt attribute (an <img> with
// alt={undefined} has NO alt at all, which screen readers read as the file
// name). CMS alternativeText wins, then the given fallback; "" marks the
// image as decorative.
export const getImageAlt = (image, fallback = "") =>
  (image && typeof image.alternativeText === "string" && image.alternativeText.trim()) ||
  (typeof fallback === "string" ? fallback.trim() : "") ||
  "";
