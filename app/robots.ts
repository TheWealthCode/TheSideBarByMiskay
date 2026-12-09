import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/staff", "/admin", "/editor", "/api", "/cart", "/checkout", "/order", "/account"] }], sitemap: `${SITE_URL}/sitemap.xml` };
}
