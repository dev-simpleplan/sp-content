import HomeClient from "./HomeClient";
import { getSeoMetadata } from "./lib/seo";

export function generateMetadata() {
  return getSeoMetadata("content-homepage");
}

export default function HomePage() {
  return <HomeClient />;
}
