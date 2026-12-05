import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { FileSpreadsheet, Upload } from "lucide-react";
import { toast } from "sonner";
import { calculateTotals, formatEuro, type Transaction } from "@/lib/finance";
import { rowsToTransactions, type ImportedRow } from "@/lib/statement-import";
import { importTransactions } from "@/lib/finance-store";
import { PageHeader, Panel } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/import")({
  head: () => ({
    meta: [
      { title: "Import Bank Statement · Personal Expense Tracker" },
      { name: "description", content: "Upload a bank statement as Excel or CSV and add its income and expenses in one go." },
      { property: "og:title", content: "Import Bank Statement · Personal Expense Tracker" },
      { property: "og:description", content: "Upload a bank statement as Excel or CSV and add its income and expenses in one go." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ImportPage,
});

function ImportPage() {
  const navigate = useNavigate();
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<ImportedRow[]>([]);
  const [include, setInclude] = useState({ income: true, expense: true });
  const [skipped, setSkipped] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    setRows([]);
    setFileName(file.name);
    try {
      const XLSX = await import("xlsx");
      // For CSV keep every cell as text so "2.150,00" or "01.12.2026" isn't guessed wrongly.
      const isText = /\.(csv|txt)$/i.test(file.name);
      const wb = isText
        ? XLSX.read(await file.text(), { type: "string", raw: true })
        : XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true });
      const sheet = wb.Sheets[wb.SheetNames[0]!]!;
      const data = XLSX.utils.sheet_to_json<(string | number | Date | null)[]>(sheet, { header: 1, raw: true, defval: "" });
      const result = rowsToTransactions(data);
      setRows(result.rows);
      setSkipped(result.skipped);
      setError(result.error);
    } catch {
      setError("This file couldn't be read. Please upload an Excel (.xlsx, .xls) or CSV file.");
    } finally {
      setBusy(false);
    }
  }

  const selected = rows.filter((r) => include[r.type]);
  const totals = calculateTotals(selected as Transaction[]);
  const incomeCount = rows.filter((r) => r.type === "income").length;
  const expenseCount = rows.length - incomeCount;

  function save() {
    importTransactions(selected);
    toast.success(`Added ${selected.length} transaction${selected.length === 1 ? "" : "s"}`);
    navigate({ to: "/" });
  }

  return (
    <>
      <PageHeader
        title="Import bank statement"
        description="Upload an Excel or CSV file. Money coming in is added as income, money going out as expenses."
      />

      <Panel className="p-4 sm:p-6">
        <label
          className={cn(
            "flex cursor-pointer flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-primary/30 bg-soft-gradient px-6 py-10 text-center transition-colors hover:border-primary/60",
            busy && "opacity-60",
          )}
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-hero-gradient text-primary-foreground shadow-hero">
            <Upload className="h-6 w-6" />
          </span>
          <span className="font-medium">{busy ? "Reading file…" : fileName || "Choose a file"}</span>
          <span className="text-sm text-muted-foreground">Excel (.xlsx, .xls) or CSV · needs a Date and an Amount column</span>
          <input
            type="file"
            accept=".xlsx,.xls,.csv,text/csv"
            className="sr-only"
            aria-label="Bank statement file"
            onChange={(e) => onFile(e.target.files?.[0])}
          />
        </label>
        {error && <p className="mt-4 rounded-xl bg-expense-soft px-4 py-3 text-sm text-expense">{error}</p>}
      </Panel>

      {rows.length > 0 && (
        <Panel className="mt-4">
          <div className="flex flex-col gap-4 p-4 sm:p-6">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-semibold">Check before adding</h2>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex">
              {(["income", "expense"] as const).map((t) => (
                <label
                  key={t}
                  className={cn(
                    "flex items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium",
                    t === "income" ? "border-income/30 bg-income-soft text-income" : "border-expense/30 bg-expense-soft text-expense",
                  )}
                >
                  <input
                    type="checkbox"
                    checked={include[t]}
                    onChange={(e) => setInclude((s) => ({ ...s, [t]: e.target.checked }))}
                    className="h-4 w-4 accent-current"
                  />
                  {t === "income" ? `Income (${incomeCount})` : `Expenses (${expenseCount})`}
                </label>
              ))}
            </div>
            <p className="text-sm text-muted-foreground tabular">
              <span className="font-medium text-income">{formatEuro(totals.totalIncome)} in</span> ·{" "}
              <span className="font-medium text-expense">{formatEuro(totals.totalExpenses)} out</span>
              {skipped > 0 && ` · ${skipped} row${skipped === 1 ? "" : "s"} skipped (no date or amount)`}
            </p>
          </div>

          <ul className="max-h-[420px] divide-y divide-border overflow-y-auto border-t border-border">
            {rows.map((r, i) => (
              <li key={i} className={cn("flex items-center gap-3 px-4 py-2.5 sm:px-6", !include[r.type] && "opacity-40")}>
                <span className={cn("h-8 w-1 shrink-0 rounded-full", r.type === "income" ? "bg-income" : "bg-expense")} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{r.note || (r.type === "income" ? "Income" : "Expense")}</p>
                  <p className="text-xs text-muted-foreground">{r.date}</p>
                </div>
                <span className={cn("shrink-0 font-display text-sm font-semibold tabular", r.type === "income" ? "text-income" : "text-expense")}>
                  {r.type === "income" ? "+" : "−"}
                  {formatEuro(r.amount)}
                </span>
              </li>
            ))}
          </ul>

          <div className="grid grid-cols-2 gap-2 border-t border-border p-4 sm:flex sm:justify-end sm:p-6">
            <Button variant="outline" asChild>
              <Link to="/">Cancel</Link>
            </Button>
            <Button onClick={save} disabled={selected.length === 0}>
              Add {selected.length} transaction{selected.length === 1 ? "" : "s"}
            </Button>
          </div>
        </Panel>
      )}
    </>
  );
}
