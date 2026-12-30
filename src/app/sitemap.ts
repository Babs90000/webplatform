import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

const sitemap = (): MetadataRoute.Sitemap => [
  { url: SITE_URL, priority: 1 },
  { url: `${SITE_URL}/register`, priority: 0.8 },
  ...["/cgu", "/privacy", "/mentions-legales"].map((path) => ({
    url: `${SITE_URL}${path}`,
    priority: 0.2,
  })),
];

export default sitemap;
