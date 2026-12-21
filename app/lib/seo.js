// Page title + meta description from the CMS "seo_details" component.
// Server-only: used by generateMetadata(). If the CMS has nothing (or can't be
// reached) the given fallback, and otherwise the root layout defaults, apply.
const STRAPI_API = "http://72.61.235.119:1337/api";

export async function getSeoMetadata(endpoint, { slug, fallback = {} } = {}) {
  const query = new URLSearchParams({ "populate[seo_details]": "true", "fields[0]": "createdAt" });
  if (slug) query.set("filters[slug][$eq]", slug);

  try {
    const res = await fetch(`${STRAPI_API}/${endpoint}?${query}`, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return fallback;
    const { data } = await res.json();
    const seo = (Array.isArray(data) ? data[0] : data)?.seo_details;

    return {
      ...fallback,
      ...(seo?.meta_title && { title: { absolute: seo.meta_title } }),
      ...(seo?.meta_description && { description: seo.meta_description }),
    };
  } catch {
    return fallback;
  }
}
