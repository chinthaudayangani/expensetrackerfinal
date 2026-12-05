import { createFileRoute, Link } from "@tanstack/react-router";
import { MinusCircle, PlusCircle, Upload, Wallet } from "lucide-react";
import { calculateTotals, expensesByCategory, formatEuro, sortNewestFirst } from "@/lib/finance";
import { useFinance } from "@/lib/finance-store";
import { categoryIcon } from "@/lib/category-icons";
import { Panel } from "@/components/PageHeader";
import { BudgetSummary } from "@/components/BudgetSummary";
import { SummaryCards } from "@/components/SummaryCards";
import { TransactionList } from "@/components/TransactionList";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/")({
  head: () => ({
    meta: [
      { title: "Dashboard · Personal Expense Tracker" },
      {
        name: "description",
        content: "See your total income, expenses, remaining balance and monthly budget at a glance.",
      },
      { property: "og:title", content: "Dashboard · Personal Expense Tracker" },
      {
        property: "og:description",
        content: "See your total income, expenses, remaining balance and monthly budget at a glance.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { transactions } = useFinance();
  const recent = sortNewestFirst(transactions).slice(0, 5);
  const byCategory = expensesByCategory(transactions);
  const maxCat = byCategory[0]?.amount ?? 0;
  const { totalIncome, totalExpenses, balance } = calculateTotals(transactions);
  const monthLabel = new Date().toLocaleDateString("en-IE", { month: "long", year: "numeric" });

  return (
    <>
      <section className="relative mb-5 overflow-hidden rounded-3xl bg-hero-gradient p-6 text-primary-foreground shadow-hero sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-primary-foreground/10" />
        <div className="pointer-events-none absolute -bottom-20 right-24 h-40 w-40 rounded-full bg-primary-foreground/10" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-sm font-medium opacity-90">
              <Wallet className="h-4 w-4" /> Your money · {monthLabel}
            </p>
            <p className="mt-3 text-sm opacity-80">Remaining balance</p>
            <p className="font-display text-4xl font-bold tracking-tight tabular sm:text-5xl">
              {formatEuro(balance)}
            </p>
            <p className="mt-2 text-sm opacity-90 tabular">
              {formatEuro(totalIncome)} in · {formatEuro(totalExpenses)} out
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-col sm:items-stretch">
            <Button asChild variant="secondary">
              <Link to="/income">
                <PlusCircle /> Add income
              </Link>
            </Button>
            <Button asChild variant="secondary">
              <Link to="/expense">
                <MinusCircle /> Add expense
              </Link>
            </Button>
            <Button asChild variant="outline" className="col-span-2 border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground sm:col-span-1">
              <Link to="/import">
                <Upload /> Import statement
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <SummaryCards />

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Panel className="lg:col-span-3">
          <BudgetSummary />
        </Panel>

        <Panel className="lg:col-span-2">
          <div className="p-5 sm:p-6">
            <h2 className="text-lg font-semibold">Spending by category</h2>
            {byCategory.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">No expenses yet.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {byCategory.slice(0, 5).map(({ category, amount }) => {
                  const Icon = categoryIcon("expense", category);
                  return (
                    <li key={category}>
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="flex items-center gap-2 font-medium">
                          <Icon className="h-4 w-4 text-muted-foreground" />
                          {category}
                        </span>
                        <span className="tabular text-muted-foreground">{formatEuro(amount)}</span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-expense/70"
                          style={{ width: `${maxCat ? (amount / maxCat) * 100 : 0}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </Panel>
      </div>

      <Panel className="mt-4">
        <div className="flex items-center justify-between gap-3 px-5 pt-5 sm:px-6">
          <h2 className="text-lg font-semibold">Recent transactions</h2>
          {transactions.length > 0 && (
            <Button asChild variant="link" className="h-auto px-0">
              <Link to="/history">View all</Link>
            </Button>
          )}
        </div>
        {recent.length === 0 ? (
          <p className="px-5 pb-6 pt-2 text-sm text-muted-foreground sm:px-6">
            Nothing here yet. Add your first income or expense to get started.
          </p>
        ) : (
          <div className="mt-2 pb-2">
            <TransactionList transactions={recent} allowDelete={false} />
          </div>
        )}
      </Panel>
    </>
  );
}
