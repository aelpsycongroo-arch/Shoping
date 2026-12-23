import type { MetadataRoute } from "next";
export default function robots(): MetadataRoute.Robots { return { rules: { userAgent: "*", disallow: ["/search", "/assistant", "/account", "/admin", "/agent", "/api", "/cart", "/checkout"] } }; }
