import type { MetadataRoute } from "next";
import {
  getPublicSiteOrigin,
  PRIVATE_NOINDEX_PATHS,
  PUBLIC_INDEXABLE_PATHS,
} from "@/lib/seo/site-url";

export default function robots(): MetadataRoute.Robots {
  const origin = getPublicSiteOrigin();
  return {
    rules: [
      {
        userAgent: "*",
        allow: [...PUBLIC_INDEXABLE_PATHS],
        disallow: [...PRIVATE_NOINDEX_PATHS],
      },
    ],
    sitemap: `${origin}/sitemap.xml`,
  };
}
