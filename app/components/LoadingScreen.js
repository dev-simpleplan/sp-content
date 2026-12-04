"use client";

import { useLayoutEffect } from "react";
import { requestLoader, releaseLoader } from "./loaderStore";

// Pages render <LoadingScreen /> while their data loads. The actual video
// overlay lives in <LoaderHost /> (mounted once in the layout) so the clip can
// play once, paced by real load progress, even after the page swaps content in.
export default function LoadingScreen() {
  // Layout effect: registers before the browser paints the new page.
  useLayoutEffect(() => {
    requestLoader();
    return releaseLoader;
  }, []);
  return null;
}
