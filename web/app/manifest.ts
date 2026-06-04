import type { MetadataRoute } from "next";

// Web App Manifest — makes the site installable ("Add to Home Screen").
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AI Co-pilot",
    short_name: "Co-pilot",
    description: "Talk, and it sorts your life out.",
    start_url: "/",
    display: "standalone",
    background_color: "#0B1020",
    theme_color: "#0B1020",
    icons: [
      { src: "/icon", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
