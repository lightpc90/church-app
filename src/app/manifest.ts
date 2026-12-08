import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

// Makes the site installable ("Add to Home screen") as an app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: site.fullName,
    short_name: "Beautiful Gate",
    description: "RCCG Beautiful Gate Parish, Lakowe: services, events, prayer requests, giving and the workers' portal.",
    id: "/",
    // Opens on a launch screen (logo + spinner) that loads the home page. `id` stays "/", so installed apps keep working.
    start_url: "/launch.html",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#faf7f1",
    theme_color: "#0f1633",
    categories: ["lifestyle", "education"],
    icons: [
      // Rounded corners: desktop, install prompt and splash screen.
      { src: "/icons/app-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/app-384.png", sizes: "384x384", type: "image/png", purpose: "any" },
      { src: "/icons/app-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      // Android cuts this one to its own shape (usually a circle): the emblem sits in the safe zone.
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Prayer request", url: "/prayer-request" },
      { name: "Workers' portal", url: "/workers" },
      { name: "Online church", url: "/online-church" },
    ],
  };
}
