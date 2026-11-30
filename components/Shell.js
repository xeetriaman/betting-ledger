"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Toaster } from "sonner";
import { BarChart3, FileUp, Home, List, Moon, Plus, Settings, Sun } from "lucide-react";
import { useTheme } from "@/lib/theme";
import { useLedger } from "@/lib/ledger";
import EntrySheet from "./EntrySheet";
import { Button, cn } from "./ui";

const NAV = [["/", "Overview", Home], ["/activity", "Activity", List], ["/insights", "Insights", BarChart3], ["/import", "Import", FileUp], ["/settings", "Settings", Settings]];
const TABS = NAV.slice(0, 4); // phone bottom bar; Settings sits in the header there

export const Wordmark = () => <span className="inline-flex items-center gap-2"><span className="h-6 w-6 rounded-[7px] bg-grad grid place-items-center"><svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="M2 12.5 6 8l3 3 5-6.5" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg></span><span className="num font-semibold tracking-[0.16em] text-[13px]">LEDGER</span></span>;

function ThemeButton() {
  const { dark, setTheme } = useTheme();
  return <button aria-label={dark ? "Light theme" : "Dark theme"} onClick={() => setTheme(dark ? "light" : "dark")} className="h-8 w-8 grid place-items-center rounded-[8px] border border-line2 text-sub hover:text-ink">{dark ? <Sun size={15} /> : <Moon size={15} />}</button>;
}

export default function Shell({ children }) {
  const path = usePathname();
  const { setSheet } = useLedger();
  const on = (href) => (href === "/" ? path === "/" || path.startsWith("/apps") : path.startsWith(href));
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 bg-surface/90 backdrop-blur border-b border-line pt-[env(safe-area-inset-top)]">
        <div className="mx-auto max-w-[1200px] h-12 px-4 md:px-6 flex items-center gap-6">
          <Link href="/"><Wordmark /></Link>
          <nav className="hidden md:flex items-stretch h-12 gap-5 text-[13.5px]">
            {NAV.map(([href, l]) => <Link key={href} href={href} className={cn("flex items-center border-b-2 -mb-px", on(href) ? "border-brand text-ink font-medium" : "border-transparent text-mute hover:text-ink")}>{l}</Link>)}
          </nav>
          <div className="flex-1" />
          <ThemeButton />
          <Link href="/settings" aria-label="Settings" className={cn("md:hidden h-8 w-8 grid place-items-center rounded-[8px] border border-line2", on("/settings") ? "text-ink" : "text-sub")}><Settings size={15} /></Link>
          <Button size="sm" className="rounded-[8px]" onClick={() => setSheet({ mode: "add" })}><Plus size={15} />New entry</Button>
        </div>
      </header>
      <main className="mx-auto max-w-[1200px] px-4 md:px-6 pt-5 pb-[calc(84px+env(safe-area-inset-bottom))] md:pb-12">{children}</main>
      <nav className="md:hidden fixed inset-x-0 bottom-0 z-30 bg-surface border-t border-line grid grid-cols-5 pb-[env(safe-area-inset-bottom)]" aria-label="Main">
        {TABS.slice(0, 2).map(([href, l, I]) => <Link key={href} href={href} className={cn("h-14 flex flex-col items-center justify-center gap-0.5 text-[10.5px]", on(href) ? "text-ink font-medium" : "text-mute")}><I size={19} />{l}</Link>)}
        <button onClick={() => setSheet({ mode: "add" })} aria-label="New entry" className="h-14 grid place-items-center"><span className="h-11 w-11 rounded-[12px] bg-grad shadow-[0_6px_16px_-6px_var(--brand1)] grid place-items-center"><Plus size={22} /></span></button>
        {TABS.slice(2).map(([href, l, I]) => <Link key={href} href={href} className={cn("h-14 flex flex-col items-center justify-center gap-0.5 text-[10.5px]", on(href) ? "text-ink font-medium" : "text-mute")}><I size={19} />{l}</Link>)}
      </nav>
      <EntrySheet />
      <Toaster position="bottom-center" offset={{ bottom: 90 }} mobileOffset={{ bottom: 90 }} theme="system" toastOptions={{ className: "!rounded-[10px] !font-sans !bg-surface !text-ink !border-line2" }} />
    </div>
  );
}
