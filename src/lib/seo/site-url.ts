export function getPublicSiteOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      // Fallback when env contains bare host or malformed value
    }
  }
  return "https://buildmyrig.in";
}

export const PUBLIC_INDEXABLE_PATHS = [
  "/",
  "/shops",
  "/components",
  "/builder",
  "/compare",
  "/visualizer",
  "/search",
] as const;

export const PRIVATE_NOINDEX_PATHS = [
  "/admin",
  "/shop",
  "/my-builds",
  "/my-enquiries",
  "/account",
  "/notifications",
  "/api/",
  "/auth/",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
] as const;
