"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import HomeBanner from "../components/HomeBanner";
import ProductStats from "../components/ProductStats";
import HomeBestsellingProducts from "../components/HomeBestsellingProducts";
import BringingClarity from "../components/BringingClarity";
import PaidCourse from "../components/PaidCourse";
import TestimonialSection from "../components/TestimonialSection";
import AllVideos from "../components/AllVideos";
import ProductCategoryFaq from "../components/ProductCategoryFaq";
import RightSideLine from "../components/RightSideLine";
import Wayfinding from "../components/Wayfinding";
import { useSetPreFooter } from "../context/PreFooterContext";
import LoadingScreen from "../components/LoadingScreen";

export default function BusinessOwners() {
  const [sections, setSections] = useState({});
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useSetPreFooter(sections.pre_footer);

  useEffect(() => {
    let isCurrentRequest = true;

    axios
      .get("/api/business-owner")
      .then(({ data }) => setSections(data?.data || {}))
      .catch((requestError) => {
        if (isCurrentRequest) {
          console.error("Business owners fetch error:", requestError);
          setError(requestError);
        }
      })
      .finally(() => {
        if (isCurrentRequest) setLoading(false);
      });

    return () => {
      isCurrentRequest = false;
    };
  }, []);

  useEffect(() => {
    let isCurrentRequest = true;

    axios
      .get("/api/videos")
      .then(({ data }) => {
        if (isCurrentRequest) setVideos(data?.data || []);
      })
      .catch((requestError) =>
        console.error("All videos fetch error:", requestError)
      );

    return () => {
      isCurrentRequest = false;
    };
  }, []);

  useEffect(() => {
    if (loading) return undefined;

    let pendingImages = [];
    let handleImageSettled;

    const notifyContentReady = () => {
      window.dispatchEvent(new Event("app:content-ready"));
    };

    const frame = requestAnimationFrame(() => {
      notifyContentReady();

      pendingImages = Array.from(document.images).filter(
        (image) => !image.complete
      );

      if (!pendingImages.length) return;

      let remaining = pendingImages.length;
      handleImageSettled = () => {
        remaining -= 1;
        if (remaining === 0) notifyContentReady();
      };

      pendingImages.forEach((image) => {
        image.addEventListener("load", handleImageSettled, { once: true });
        image.addEventListener("error", handleImageSettled, { once: true });
      });
    });

    return () => {
      cancelAnimationFrame(frame);
      if (handleImageSettled) {
        pendingImages.forEach((image) => {
          image.removeEventListener("load", handleImageSettled);
          image.removeEventListener("error", handleImageSettled);
        });
      }
    };
  }, [loading]);

  // Sections are added here one by one as they're built.
  // Hide the section until the CMS has at least one testimonial.
  const testimonials = sections.testimonials_section?.testimonial_data?.length
    ? sections.testimonials_section
    : null;

  const wayfindingSections = [
    {
      id: "business-owners-hero",
      label: sections.founder_banner?.tagline || "Hero",
    },
    ...(sections.trending_this_week
      ? [{ id: "business-owners-trending", label: sections.trending_this_week.tagline || "Trending" }]
      : []),
    ...(sections.brand_scales
      ? [{ id: "business-owners-brand-scales", label: sections.brand_scales.tag || "Why Work With Us" }]
      : []),
    ...(sections.where_to_start
      ? [{ id: "business-owners-where-to-start", label: sections.where_to_start.tagline || "Start" }]
      : []),
    ...(sections.paid_course
      ? [{ id: "business-owners-paid-course", label: sections.paid_course.tagline || "Paid Course" }]
      : []),
    ...(testimonials
      ? [{ id: "business-owners-testimonials", label: testimonials.Tagline || "Testimonials" }]
      : []),
    ...(videos.length
      ? [{ id: "business-owners-all-videos", label: "All Videos" }]
      : []),
    ...(sections.faq_section
      ? [{ id: "business-owners-faq", label: sections.faq_section.tagline || "FAQ" }]
      : []),
  ];

  if (error) {
    return <div className="content-page-error">Unable to load the business owners page.</div>;
  }

  if (loading) {
    return <LoadingScreen />;
  }

  return (
    <>
      <Wayfinding sections={wayfindingSections} />
      <RightSideLine id="rightLine" />
      <HomeBanner id="business-owners-hero" data={sections.founder_banner} />
      <ProductStats id="business-owners-stats" stats={sections.stats} />
      <HomeBestsellingProducts id="business-owners-trending" data={sections.trending_this_week} />
      <BringingClarity id="business-owners-brand-scales" data={sections.brand_scales} />
      <HomeBestsellingProducts id="business-owners-where-to-start" data={sections.where_to_start} />
      <PaidCourse id="business-owners-paid-course" data={sections.paid_course} />
      <TestimonialSection
        id="business-owners-testimonials"
        data={testimonials}
        productVariant
        testimonialTicker
      />
      <AllVideos id="business-owners-all-videos" videos={videos} />
      <ProductCategoryFaq id="business-owners-faq" data={sections.faq_section} />
    </>
  );
}
