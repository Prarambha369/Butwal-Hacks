import type { MetadataRoute } from "next";
import { CALENDAR_ORIGIN } from "@/lib/festivals";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/" }],
    sitemap: `${CALENDAR_ORIGIN}/sitemap.xml`,
  };
}
