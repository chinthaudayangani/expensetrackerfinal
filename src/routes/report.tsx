import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Printer } from "lucide-react";
import {
  calculateTotals,
  filterByMonth,
  formatEuro,
  sortNewestFirst,
  totalsByCategory,
  transactionMonths,
  type Transaction,
  type TransactionType,
} from "@/lib/finance";
import { useFinance } from "@/lib/finance-store";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/report")({
  head: () => ({
    meta: [
      { title: "Printable Summary · Personal Expense Tracker" },
      { name: "description", content: "Print or save a PDF summary of your income and expenses." },
      { property: "og:title", content: "Printable Summary · Personal Expense Tracker" },
      { property: "og:description", content: "Print or save a PDF summary of your income and expenses." },
    ],
  }),
  component: ReportPage,
});

function monthLabel(key: string) {
  if (key === "all") return "All time";
  const [y, m] = key.split("-").map(Number);
  return new Date(y ?? 2000, (m ?? 1) - 1, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
}

function ReportPage() {
  const { transactions } = useFinance();
  const [month, setMonth] = useState("all");
  const months = transactionMonths(transactions);
  const shown = filterByMonth(transactions, month);
  const totals = calculateTotals(shown);

  return (
    <div className="report">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3 print:hidden">
        <div>
          <h1 className="font-display text-2xl font-semibold text-foreground sm:text-3xl">Printable summary</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Print it, or choose “Save as PDF” in the print window.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-sm font-medium text-muted-foreground" htmlFor="period">Period</label>
          <select
            id="period"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="h-10 rounded-lg border border-border bg-card px-3 text-sm"
          >
            <option value="all">All time</option>
            {months.map((m) => (
              <option key={m} value={m}>{monthLabel(m)}</option>
            ))}
          </select>
          <Button onClick={() => window.print()}>
            <Printer /> Print
          </Button>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-8 print:border-0 print:p-0 print:shadow-none">
        <header className="mb-6 border-b border-border pb-4">
          <h2 className="font-display text-xl font-semibold">Income &amp; Expense Summary</h2>
          <p className="text-sm text-muted-foreground">
            {monthLabel(month)} · printed {new Date().toLocaleDateString("en-GB")}
          </p>
        </header>

        <div className="mb-8 grid grid-cols-3 gap-3">
          <Total label="Total income" value={totals.totalIncome} tone="text-primary" />
          <Total label="Total expenses" value={totals.totalExpenses} tone="text-destructive" />
          <Total label="Balance" value={totals.balance} tone="text-foreground" />
        </div>

        {shown.length === 0 ? (
          <p className="py-8 text-center text-muted-foreground">No transactions in this period yet.</p>
        ) : (
          <>
            <Section title="Income summary" type="income" list={shown} total={totals.totalIncome} label="Source" />
            <Section title="Expenditure summary" type="expense" list={shown} total={totals.totalExpenses} label="Category" />
          </>
        )}
      </div>
    </div>
  );
}

function Total({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="rounded-xl bg-muted/60 p-3 print:border print:border-border">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`tabular mt-1 text-base font-semibold sm:text-xl ${tone}`}>{formatEuro(value)}</p>
    </div>
  );
}

function Section({ title, type, list, total, label }: {
  title: string; type: TransactionType; list: Transaction[]; total: number; label: string;
}) {
  const groups = totalsByCategory(list, type);
  const rows = sortNewestFirst(list.filter((t) => t.type === type));
  return (
    <section className="mb-8 break-inside-avoid-page">
      <h3 className="mb-3 font-display text-lg font-semibold">{title}</h3>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing recorded.</p>
      ) : (
        <>
          <table className="mb-4 w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-muted-foreground">
                <th className="py-2 font-medium">{label}</th>
                <th className="py-2 text-right font-medium">Share</th>
                <th className="py-2 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <tr key={g.category} className="border-b border-border/60">
                  <td className="py-2">{g.category}</td>
                  <td className="tabular py-2 text-right">{total > 0 ? Math.round((g.amount / total) * 100) : 0}%</td>
                  <td className="tabular py-2 text-right">{formatEuro(g.amount)}</td>
                </tr>
              ))}
              <tr className="font-semibold">
                <td className="py-2">Total</td>
                <td />
                <td className="tabular py-2 text-right">{formatEuro(total)}</td>
              </tr>
            </tbody>
          </table>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border text-left text-muted-foreground">
                <th className="py-1.5 font-medium">Date</th>
                <th className="py-1.5 font-medium">{label}</th>
                <th className="py-1.5 font-medium">Note</th>
                <th className="py-1.5 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id} className="break-inside-avoid border-b border-border/40">
                  <td className="py-1.5 whitespace-nowrap">{new Date(t.date).toLocaleDateString("en-GB")}</td>
                  <td className="py-1.5">{t.category}</td>
                  <td className="py-1.5 text-muted-foreground">{t.note}</td>
                  <td className="tabular py-1.5 text-right">{formatEuro(t.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}
