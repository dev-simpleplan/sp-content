import { getSeoMetadata } from "../lib/seo";

export function generateMetadata() {
  return getSeoMetadata("agency-freelancer");
}

export default function AgencyFreelancerLayout({ children }) {
  return children;
}
