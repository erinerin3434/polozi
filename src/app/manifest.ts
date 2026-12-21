import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Polozi.mk",
    short_name: "Polozi",
    description: "Driving theory exam preparation for North Macedonia",
    start_url: "/app",
    display: "standalone",
    background_color: "#f6f5f1",
    theme_color: "#12161b",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
