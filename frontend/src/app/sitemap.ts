import type { MetadataRoute } from "next";
import { SITE_URL } from "../shared/site-url";

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: SITE_URL, changeFrequency: "weekly", priority: 1 }];
}
