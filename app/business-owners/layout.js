import { getSeoMetadata } from "../lib/seo";

export function generateMetadata() {
  return getSeoMetadata("business-owner");
}

export default function BusinessOwnersLayout({ children }) {
  return children;
}
