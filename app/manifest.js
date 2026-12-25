export default function manifest() {
  return {
    name: "Bet Ledger",
    short_name: "Bet Ledger",
    description: "Personal betting money ledger",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f8fb",
    theme_color: "#14294b",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
