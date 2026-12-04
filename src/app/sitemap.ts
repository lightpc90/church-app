import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

// Public pages only. Update when adding a public page.
const PAGES: { path: string; priority: number; changeFrequency: "daily" | "weekly" | "monthly" | "yearly" }[] = [
  { path: "/", priority: 1, changeFrequency: "weekly" },
  { path: "/online-church", priority: 0.9, changeFrequency: "daily" },
  { path: "/events", priority: 0.8, changeFrequency: "weekly" },
  { path: "/about-us", priority: 0.8, changeFrequency: "monthly" },
  { path: "/contact-us", priority: 0.7, changeFrequency: "monthly" },
  { path: "/house-fellowship-centers", priority: 0.7, changeFrequency: "monthly" },
  { path: "/groups-and-ministries", priority: 0.6, changeFrequency: "monthly" },
  { path: "/online-giving", priority: 0.6, changeFrequency: "monthly" },
  { path: "/how-can-i-be-saved", priority: 0.6, changeFrequency: "yearly" },
  { path: "/prayer-request", priority: 0.6, changeFrequency: "yearly" },
  { path: "/testimony", priority: 0.5, changeFrequency: "yearly" },
  { path: "/workers", priority: 0.4, changeFrequency: "yearly" },
  { path: "/privacy", priority: 0.2, changeFrequency: "yearly" },
  { path: "/cookies", priority: 0.2, changeFrequency: "yearly" },
];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((p) => ({ url: `${site.url}${p.path === "/" ? "" : p.path}`, changeFrequency: p.changeFrequency, priority: p.priority }));
}
