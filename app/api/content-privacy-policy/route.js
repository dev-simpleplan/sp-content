import { PUBLIC_API_CACHE } from "../../lib/cache-headers";
const CONTENT_PRIVACY_API =
  "http://72.61.235.119:1337/api/privacy-policy?populate[privacy_policy_content][populate]=*&populate[pre_footer][populate]=*&populate[seo_details][populate]=*";

export async function GET() {
  try {
    const response = await fetch(CONTENT_PRIVACY_API, { cache: "no-store" });
    const payload = await response.json().catch(() => null);

    if (!response.ok) {
      return Response.json(
        { error: payload?.error?.message || "Failed to fetch privacy policy." },
        { status: response.status }
      );
    }

    return Response.json(payload, { headers: PUBLIC_API_CACHE });
  } catch (error) {
    console.error("content-privacy-policy route error:", error);
    return Response.json(
      { error: "Unable to load privacy policy." },
      { status: 500 }
    );
  }
}
