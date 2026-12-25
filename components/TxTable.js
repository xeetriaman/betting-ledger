"use client";
import { useMemo } from "react";
import { ArrowDownLeft, ArrowUpRight } from "@phosphor-icons/react";
import { label } from "@/lib/apps";
import { useLedger } from "@/lib/ledger";
import { dayKey, fmtDay, fmtTime, money } from "@/lib/format";
import DataTable from "./DataTable";
import { AppTag, cn } from "./ui";

const when = (t) => `${fmtDay(dayKey(t.occurred_at))}${t.approx ? "" : `, ${fmtTime(t.occurred_at)}`}`;

// Arrow plus word: colour is never the only sign of money going in or out.
function Direction({ type }) {
  const Icon = type === "deposit" ? ArrowUpRight : ArrowDownLeft;
  return <span className="inline-flex items-center gap-1"><Icon size={14} weight="bold" className={type === "deposit" ? "text-down" : "text-up"} />{type === "deposit" ? "Deposit" : "Withdrawal"}</span>;
}

export default function TxTable({ rows, limit }) {
  const { setSheet } = useLedger();
  const columns = useMemo(() => [
    { id: "app", header: "App", accessorFn: label,
      cell: ({ row: { original: t } }) => (
        <span className="flex items-center gap-3 py-2.5">
          <AppTag app={t.app} name={t.promo} size={36} />
          <span className="min-w-0">
            <span className="block font-medium truncate max-w-[150px] sm:max-w-none">{label(t)}</span>
            <span className="flex items-center gap-2 text-[13px] text-mute md:hidden"><Direction type={t.type} />{when(t)}</span>
          </span>
        </span>
      ) },
    { id: "type", header: "Type", accessorKey: "type", cell: ({ getValue }) => <Direction type={getValue()} />, meta: { className: "hidden md:table-cell" } },
    { id: "date", header: "Date", accessorFn: (t) => t.occurred_at, sortingFn: "datetime", cell: ({ row: { original: t } }) => <span className="num text-sub">{when(t)}{t.approx && <span className="text-mute"> (total)</span>}</span>, meta: { className: "hidden md:table-cell" } },
    { id: "amount", header: "Amount", accessorFn: (t) => (t.type === "deposit" ? -1 : 1) * Number(t.amount), meta: { align: "right", className: "max-lg:pr-0" },
      cell: ({ getValue }) => { const v = getValue(); return <span className={cn("num font-semibold", v < 0 ? "text-down" : "text-up")}>{v < 0 ? "−" : "+"}{money(v)}</span>; } },
    { id: "note", header: "Note", accessorKey: "note", enableSorting: false, cell: ({ getValue }) => <span className="text-mute truncate block max-w-[220px]">{getValue() || ""}</span>, meta: { className: "hidden lg:table-cell" } },
  ], []);
  return <DataTable columns={columns} data={rows} limit={limit} onRowClick={(t) => setSheet({ mode: "edit", row: t })} />;
}
