import type { MetadataRoute } from "next";
import { SITE_URL } from "../shared/site-url";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/crm", "/api/"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
