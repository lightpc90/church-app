import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Private or personal areas: nothing there for search engines.
      disallow: ["/admin", "/api/", "/account", "/checkin", "/offline", "/workers/"],
    },
    sitemap: `${site.url}/sitemap.xml`,
  };
}
