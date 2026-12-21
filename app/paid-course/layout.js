import { getSeoMetadata } from "../lib/seo";

export function generateMetadata() {
  return getSeoMetadata("paid-course");
}

export default function PaidCourseLayout({ children }) {
  return children;
}
