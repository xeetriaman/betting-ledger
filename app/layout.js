import { DM_Sans } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import { themeScript } from "@/lib/themeScript";
import IconStyle from "@/components/IconStyle";

const dm = DM_Sans({ subsets: ["latin"], variable: "--font-dm", display: "swap" });
// DM Sans has no tabular figures, so tables use its digits set to one width (OFL, see app/fonts).
const digits = localFont({ src: [{ path: "./fonts/ledger-digits-400.woff2", weight: "400 500" }, { path: "./fonts/ledger-digits-600.woff2", weight: "600 700" }], variable: "--font-digits", adjustFontFallback: false, display: "swap" });

export const metadata = {
  title: "Ledger",
  description: "Personal betting money ledger",
  appleWebApp: { capable: true, title: "Bet Ledger", statusBarStyle: "default" },
  icons: {
    icon: [{ url: "/icons/icon-32.png", sizes: "32x32", type: "image/png" }, { url: "/icons/icon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/icons/icon-180.png", sizes: "180x180" }],
  },
  robots: { index: false, follow: false },
};
export const viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f6f8fb" }, { media: "(prefers-color-scheme: dark)", color: "#13223d" }], width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }) {
  return (
    <html lang="en-AU" className={`${dm.variable} ${digits.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body><IconStyle>{children}</IconStyle></body>
    </html>
  );
}
