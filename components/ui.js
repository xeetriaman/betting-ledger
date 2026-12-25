"use client";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { cva } from "class-variance-authority";
import * as ToggleGroup from "@radix-ui/react-toggle-group";
import { appById, initials } from "@/lib/apps";

export const cn = (...a) => twMerge(clsx(a));

export const button = cva(
  "inline-flex items-center justify-center gap-1.5 rounded-[12px] font-semibold transition-colors disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap",
  {
    variants: {
      variant: {
        primary: "bg-fill hover:opacity-90",
        outline: "border border-line2 bg-surface hover:bg-soft text-ink",
        danger: "border border-down/30 text-down bg-surface hover:bg-downbg",
        ghost: "hover:bg-soft",
      },
      size: { sm: "h-9 px-3 text-[13px]", md: "h-11 px-4 text-[15px]", lg: "h-12 px-5 text-[15px]", icon: "h-9 w-9" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  }
);
export const Button = ({ variant, size, className, ...p }) => <button className={cn(button({ variant, size }), className)} {...p} />;

// A titled section. Flat on the page: space and row lines separate things, not boxes.
export function Panel({ title, right, children, className }) {
  return (
    <section className={cn("min-w-0", className)}>
      {(title || right) && (
        <header className="flex items-center justify-between gap-3 mb-3">
          <h2 className="text-[17px] font-semibold min-w-0 truncate">{title}</h2>
          <div className="flex items-center gap-2 shrink-0">{right}</div>
        </header>
      )}
      {children}
    </section>
  );
}

export function Kpis({ items, cols = "md:grid-cols-5", className }) {
  return (
    <div className={cn("grid grid-cols-2 gap-x-6 gap-y-5", cols, className)}>
      {items.map((k) => (
        <div key={k.label} className="min-w-0">
          <div className="label mb-1">{k.label}</div>
          <div className={cn("whitespace-nowrap text-[22px] font-semibold tracking-[-0.01em] leading-tight", String(k.value).includes("$") && "amt", k.tone)}>{k.value}</div>
          {k.sub && <div className="text-[13px] text-mute mt-1 truncate"><span className={cn(k.sub.includes("$") && "amt")}>{k.sub}</span></div>}
        </div>
      ))}
    </div>
  );
}

export function Segmented({ value, onChange, options, className }) {
  return (
    <ToggleGroup.Root type="single" value={value} onValueChange={(v) => v && onChange(v)} className={cn("inline-flex gap-1", className)}>
      {options.map(([v, l]) => (
        <ToggleGroup.Item key={v} value={v} className="h-9 px-3 rounded-[12px] text-[13px] text-mute hover:text-ink transition-colors data-[state=on]:bg-brandbg data-[state=on]:text-brand data-[state=on]:font-semibold">
          {l}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}

export function AppTag({ app, name, size = 20 }) {
  const a = appById(app);
  const mark = app === "Promo" && name ? initials(name) : a.mark;
  return (
    <span aria-hidden="true" className="inline-grid place-items-center font-semibold shrink-0 tracking-tight"
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.3), background: a.bg, color: a.fg, fontSize: Math.round(size * (mark.length > 2 ? 0.36 : 0.44)) }}>
      {mark}
    </span>
  );
}

export const toneOf = (n) => (n < -0.004 ? "text-down" : n > 0.004 ? "text-up" : "");
export const Skeleton = ({ className }) => <div className={cn("animate-pulse bg-soft rounded-[12px]", className)} />;
