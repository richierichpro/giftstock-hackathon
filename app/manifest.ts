import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "GiftStock",
    short_name: "GiftStock",
    description: "Gift $1 to $25 of a stock or crypto with a link.",
    start_url: "/",
    display: "standalone",
    background_color: "#F4F4F1",
    theme_color: "#F4F4F1",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
