"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Toaster } from "sonner";
import { ChartBar, Eye, EyeSlash, FileArrowUp, GearSix, House, ListBullets, Moon, Plus, Sun } from "@phosphor-icons/react";
import { useTheme } from "@/lib/theme";
import { usePrivate } from "@/lib/private";
import { useLedger } from "@/lib/ledger";
import EntrySheet from "./EntrySheet";
import { Button, cn } from "./ui";

const NAV = [["/", "Overview", House], ["/activity", "Activity", ListBullets], ["/insights", "Insights", ChartBar], ["/import", "Import", FileArrowUp], ["/settings", "Settings", GearSix]];
const TABS = NAV.slice(0, 4); // phone bottom bar; Settings sits in the header there

export const Wordmark = () => (
  <span className="inline-flex items-center gap-2 text-[17px] font-semibold tracking-tight">
    <span className="h-7 w-7 rounded-[8px] bg-fill grid place-items-center"><svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M2 12.5 6 8l3 3 5-6.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
    Ledger
  </span>
);

const iconButton = "h-10 w-10 grid place-items-center rounded-[12px] text-sub hover:bg-soft hover:text-ink transition-colors";

function ThemeButton() {
  const { dark, setTheme } = useTheme();
  return <button aria-label={dark ? "Light theme" : "Dark theme"} onClick={() => setTheme(dark ? "light" : "dark")} className={iconButton}>{dark ? <Sun size={20} /> : <Moon size={20} />}</button>;
}

function PrivateButton() {
  const [on, toggle] = usePrivate();
  return <button aria-label="Private mode" aria-pressed={on} title={on ? "Show amounts" : "Hide amounts"} onClick={toggle} className={cn(iconButton, on && "text-brand")}>{on ? <EyeSlash size={20} /> : <Eye size={20} />}</button>;
}

export default function Shell({ children }) {
  const path = usePathname();
  const { setSheet } = useLedger();
  const on = (href) => (href === "/" ? path === "/" || path.startsWith("/apps") : path.startsWith(href));
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 bg-bg border-b border-line pt-[env(safe-area-inset-top)]">
        <div className="mx-auto max-w-[1080px] h-14 px-5 md:px-8 flex items-center gap-1">
          <Link href="/" className="mr-8"><Wordmark /></Link>
          <nav className="hidden md:flex items-stretch h-14 gap-6 text-[15px]">
            {NAV.map(([href, l]) => <Link key={href} href={href} className={cn("flex items-center border-b-2 -mb-px", on(href) ? "border-brand text-brand font-semibold" : "border-transparent text-mute hover:text-ink")}>{l}</Link>)}
          </nav>
          <div className="flex-1" />
          <PrivateButton />
          <ThemeButton />
          <Link href="/settings" aria-label="Settings" className={cn(iconButton, "md:hidden", on("/settings") && "text-brand")}><GearSix size={22} /></Link>
          <Button size="sm" className="hidden md:inline-flex ml-2" onClick={() => setSheet({ mode: "add" })}><Plus size={16} weight="bold" />New entry</Button>
        </div>
      </header>
      <main className="mx-auto max-w-[1080px] px-5 md:px-8 pt-6 pb-[calc(96px+env(safe-area-inset-bottom))] md:pb-16">{children}</main>
      <nav className="md:hidden fixed inset-x-0 bottom-0 z-30 bg-bg border-t border-line grid grid-cols-5 pb-[env(safe-area-inset-bottom)]" aria-label="Main">
        {TABS.slice(0, 2).map(([href, l, I]) => <Link key={href} href={href} className={cn("h-16 flex flex-col items-center justify-center gap-0.5 text-[13px]", on(href) ? "text-brand font-semibold" : "text-mute")}><I size={24} />{l}</Link>)}
        <button onClick={() => setSheet({ mode: "add" })} aria-label="New entry" className="h-16 grid place-items-center"><span className="h-12 w-12 rounded-[14px] bg-fill grid place-items-center active:scale-95 transition-transform"><Plus size={22} weight="bold" /></span></button>
        {TABS.slice(2).map(([href, l, I]) => <Link key={href} href={href} className={cn("h-16 flex flex-col items-center justify-center gap-0.5 text-[13px]", on(href) ? "text-brand font-semibold" : "text-mute")}><I size={24} />{l}</Link>)}
      </nav>
      <EntrySheet />
      <Toaster position="bottom-center" offset={{ bottom: 90 }} mobileOffset={{ bottom: 90 }} theme="system" toastOptions={{ className: "!rounded-[12px] !font-sans !bg-surface !text-ink !border-line2" }} />
    </div>
  );
}
