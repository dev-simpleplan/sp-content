import { getSeoMetadata } from "../lib/seo";

export function generateMetadata() {
  return getSeoMetadata("student");
}

export default function StudentsLayout({ children }) {
  return children;
}
