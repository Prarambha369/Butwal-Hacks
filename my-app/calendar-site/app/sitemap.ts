import type { MetadataRoute } from "next";
import { ALL_FESTIVALS, CALENDAR_ORIGIN, festivalUrl, isFestivalIndexable } from "@/lib/festivals";

export const dynamic = "force-static";

// The index plus the pages that pass the minimum-content rule
// (isFestivalIndexable). The rest are noindex and are not submitted.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: CALENDAR_ORIGIN, changeFrequency: "monthly", priority: 1 },
    ...ALL_FESTIVALS.filter(isFestivalIndexable).map((f) => ({
      url: festivalUrl(f.slug),
      changeFrequency: "yearly" as const,
      priority: 0.7,
    })),
  ];
}
