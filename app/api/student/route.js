import { PUBLIC_API_CACHE } from "../../lib/cache-headers";
const STUDENT_API =
  "http://72.61.235.119:1337/api/student?populate[founder_banner][populate]=*&populate[stats][populate]=*&populate[trending_this_week][populate][most_popular_videos][populate]=*&populate[brand_scales][populate]=*&populate[where_to_start][populate][most_popular_videos][populate]=*&populate[paid_course][populate]=*&populate[testimonials_section][populate]=*&populate[faq_section][populate]=*&populate[pre_footer][populate]=*&populate[seo_details][populate]=*";

export async function GET() {
  try {
    const response = await fetch(STUDENT_API, { cache: "no-store" });

    if (!response.ok) {
      return Response.json(
        { error: "Failed to fetch students data" },
        { status: response.status }
      );
    }
 
    return Response.json(await response.json(), { headers: PUBLIC_API_CACHE });
  } catch (error) {
    console.error("student route error:", error);
    return Response.json(
      { error: "Unable to load students data" },
      { status: 500 }
    );
  }
}
