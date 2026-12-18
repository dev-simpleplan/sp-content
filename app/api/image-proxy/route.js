// app/api/image-proxy/route.js
// Streams CMS images from the http-only Strapi backend through this
// same-origin https route, so the browser never fetches mixed content.

const STRAPI_BASE = "http://72.61.235.119:1337";

// Only ever proxy Strapi's public upload directory — not an open relay to
// arbitrary paths on the backend (e.g. its API or admin routes).
const ALLOWED_PREFIX = "/uploads/";

// Optional on-the-fly downscaling (?w=<px>). Only raster formats are touched;
// GIF/SVG/video/anything else is streamed unchanged. Never upscales, keeps
// the original format and uses high-quality settings so there is no visible
// loss — it just stops a 6000px photo being shipped to a 335px slot.
const RESIZABLE = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_WIDTH = 3200;

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const path = searchParams.get("path");

  if (!path || !path.startsWith("/")) {
    return new Response("Invalid path", { status: 400 });
  }

  // Resolve against the real base so any "../" traversal is normalized
  // away, then verify the *resolved* path still lives under /uploads/.
  let resolved;
  try {
    resolved = new URL(path, STRAPI_BASE);
  } catch {
    return new Response("Invalid path", { status: 400 });
  }

  if (!resolved.pathname.startsWith(ALLOWED_PREFIX)) {
    return new Response("Invalid path", { status: 400 });
  }

  const widthParam = parseInt(searchParams.get("w") || "", 10);
  const targetWidth =
    Number.isFinite(widthParam) && widthParam > 0
      ? Math.min(widthParam, MAX_WIDTH)
      : 0;

  try {
    // Forward Range so uploaded videos can seek and play in Safari/iOS,
    // which refuses media that doesn't answer byte-range requests.
    const range = request.headers.get("range");
    const upstream = await fetch(resolved.toString(), {
      cache: "no-store",
      headers: range ? { Range: range } : undefined,
    });

    if (!upstream.ok || !upstream.body) {
      return new Response("Image not found", { status: 404 });
    }

    // Resize path: only for plain (non-range) image responses. Any failure
    // falls through to the untouched original below.
    const upstreamType = (upstream.headers.get("content-type") || "").split(";")[0].trim();
    if (targetWidth && !range && upstream.status === 200 && RESIZABLE.has(upstreamType)) {
      try {
        const { default: sharp } = await import("sharp");
        const input = Buffer.from(await upstream.arrayBuffer());
        let pipeline = sharp(input).rotate(); // honour EXIF orientation
        const meta = await sharp(input).metadata();
        if (meta.width && meta.width > targetWidth) {
          pipeline = pipeline.resize({ width: targetWidth, withoutEnlargement: true });
        } else {
          // Already small enough — serve the original bytes as-is.
          return new Response(input, {
            status: 200,
            headers: {
              "Content-Type": upstreamType,
              "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
            },
          });
        }
        let outType = upstreamType;
        if (upstreamType === "image/png" && !meta.hasAlpha) {
          // Opaque PNG photos are huge; WebP q90 is visually identical at a
          // fraction of the size. PNGs with transparency stay PNG.
          pipeline = pipeline.webp({ quality: 90 });
          outType = "image/webp";
        } else if (upstreamType === "image/jpeg") {
          pipeline = pipeline.jpeg({ quality: 90, mozjpeg: true, chromaSubsampling: "4:4:4" });
        } else if (upstreamType === "image/png") {
          pipeline = pipeline.png({ compressionLevel: 9 });
        } else {
          pipeline = pipeline.webp({ quality: 90 });
        }
        const out = await pipeline.toBuffer();
        return new Response(out, {
          status: 200,
          headers: {
            "Content-Type": outType,
            // ?v= (updatedAt/hash) in the URL busts this when the file changes.
            "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
          },
        });
      } catch (resizeError) {
        console.error("image-proxy resize failed, serving original:", resizeError);
        const fallback = await fetch(resolved.toString(), { cache: "no-store" });
        if (fallback.ok && fallback.body) {
          return new Response(fallback.body, {
            status: 200,
            headers: { "Content-Type": upstreamType },
          });
        }
        return new Response("Image not found", { status: 404 });
      }
    }

    // Full (non-range) 200 responses can be cached hard at the CDN so the
    // function doesn't re-stream the same file on every visit. When the URL
    // carries ?v= (updatedAt/hash — see getImageUrl) the URL changes whenever
    // the file is replaced in Strapi, so it is safe to cache for a year. Without
    // ?v= keep it to a day. Range (206) responses keep the short cache.
    const hasVersion = !!searchParams.get("v");
    const cacheControl =
      upstream.status === 200 && !range
        ? hasVersion
          ? "public, max-age=31536000, s-maxage=31536000, immutable"
          : "public, max-age=0, s-maxage=86400, stale-while-revalidate=604800"
        : "public, max-age=0, s-maxage=60, stale-while-revalidate=300";

    const headers = {
      "Content-Type": upstream.headers.get("content-type") || "application/octet-stream",
      "Cache-Control": cacheControl,
      "Accept-Ranges": "bytes",
    };
    for (const name of ["content-length", "content-range"]) {
      const value = upstream.headers.get(name);
      if (value) headers[name] = value;
    }

    return new Response(upstream.body, { status: upstream.status, headers });
  } catch (error) {
    console.error("image-proxy error:", error);
    return new Response("Failed to fetch image", { status: 502 });
  }
}
