// Shared Cache-Control for public, same-for-everyone CMS data returned by the
// /api/* route handlers. The CDN may serve a copy for 5 minutes and then keeps
// serving it (while refreshing in the background) for up to a day, so most
// visits never run a Vercel Function. max-age=0 keeps browsers revalidating
// against the CDN, so content is never more than ~5 minutes behind the CMS.
//
// Only attach this to successful GET responses. Never use it for POST routes,
// per-user data, or error responses.
export const PUBLIC_API_CACHE = {
  "Cache-Control": "public, max-age=0, s-maxage=300, stale-while-revalidate=86400",
};
