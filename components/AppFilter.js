import { APPS } from "@/lib/apps";
import { AppTag, cn } from "./ui";

const chip = (on) => cn("h-10 px-3 rounded-[12px] border text-[13px] inline-flex items-center gap-2 whitespace-nowrap transition-colors", on ? "bg-brandbg border-transparent text-brand font-semibold" : "border-line2 text-sub");

export default function AppFilter({ value, onChange }) {
  return (
    <div role="group" aria-label="Filter by app" className="flex gap-2 overflow-x-auto -mx-5 px-5 md:mx-0 md:px-0">
      <button aria-pressed={!value} onClick={() => onChange("")} className={chip(!value)}>All</button>
      {APPS.map((a) => <button key={a.id} aria-pressed={value === a.id} onClick={() => onChange(value === a.id ? "" : a.id)} className={chip(value === a.id)}><AppTag app={a.id} size={20} />{a.id === "Promo" ? "Promo" : a.name}</button>)}
    </div>
  );
}
