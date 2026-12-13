import type { MetadataRoute } from "next";
import { isSupabaseConfigured } from "@/lib/env";
import { getPublicSiteOrigin, PUBLIC_INDEXABLE_PATHS } from "@/lib/seo/site-url";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = getPublicSiteOrigin();
  const now = new Date();

  const staticEntries: MetadataRoute.Sitemap = PUBLIC_INDEXABLE_PATHS.map((path) => ({
    url: `${origin}${path}`,
    lastModified: now,
    changeFrequency: path === "/" ? "daily" : "weekly",
    priority: path === "/" ? 1 : path === "/shops" || path === "/builder" ? 0.9 : 0.7,
  }));

  if (!isSupabaseConfigured()) {
    return staticEntries;
  }

  try {
    const supabase = await getSupabaseServerClient();
    if (!supabase) return staticEntries;

    const [{ data: shops }, { data: categories }, { data: components }] = await Promise.all([
      supabase
        .from("shops")
        .select("slug, updated_at")
        .eq("approval_status", "APPROVED")
        .eq("is_active", true)
        .is("deleted_at", null)
        .limit(300),
      supabase
        .from("component_categories")
        .select("slug, updated_at")
        .eq("is_active", true)
        .limit(100),
      supabase
        .from("components")
        .select("slug, updated_at")
        .eq("approval_status", "APPROVED")
        .eq("is_active", true)
        .is("deleted_at", null)
        .limit(500),
    ]);

    const dynamicEntries: MetadataRoute.Sitemap = [
      ...(shops ?? []).map((s) => ({
        url: `${origin}/shops/${s.slug}`,
        lastModified: s.updated_at ? new Date(s.updated_at) : now,
        changeFrequency: "daily" as const,
        priority: 0.8,
      })),
      ...(categories ?? []).map((c) => ({
        url: `${origin}/components/category/${c.slug}`,
        lastModified: c.updated_at ? new Date(c.updated_at) : now,
        changeFrequency: "weekly" as const,
        priority: 0.7,
      })),
      ...(components ?? []).map((comp) => ({
        url: `${origin}/components/${comp.slug}`,
        lastModified: comp.updated_at ? new Date(comp.updated_at) : now,
        changeFrequency: "weekly" as const,
        priority: 0.6,
      })),
    ];

    return [...staticEntries, ...dynamicEntries];
  } catch {
    return staticEntries;
  }
}
