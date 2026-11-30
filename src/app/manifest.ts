import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Palett Backoffice",
    short_name: "Palett",
    description: "Internt styringsverktøy for Palett Takeaway",
    lang: "nb",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#0f3b2c",
    theme_color: "#0f3b2c",
    icons: [
      { src: "/app/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/app/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/app/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Varsler", url: "/varsler", icons: [{ src: "/app/icon-192.png", sizes: "192x192" }] },
      { name: "Temperaturlogg", url: "/internkontroll/ik-mat", icons: [{ src: "/app/icon-192.png", sizes: "192x192" }] },
      { name: "Nytt avvik", url: "/internkontroll/avvik?ny=1", icons: [{ src: "/app/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
