import { getSeoMetadata } from "../lib/seo";

export function generateMetadata() {
  return getSeoMetadata("content-contact-us");
}

export default function ContactLayout({ children }) {
  return children;
}
