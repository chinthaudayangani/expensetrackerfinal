import { describe, expect, it } from "vitest";
import {
  EMPTY_STATE,
  addTransaction,
  budgetLevel,
  budgetSummary,
  calculateTotals,
  countByType,
  summaryStats,
  validateAmount,
  parseAmount,
  removeTransaction,
  sanitizeState,
  setMonthlyBudget,
  type Transaction,
} from "./finance";

const tx = (over: Partial<Transaction>): Transaction => ({
  id: Math.random().toString(36),
  type: "expense",
  amount: 10,
  date: "2026-11-10",
  category: "Food",
  note: "",
  createdAt: 0,
  ...over,
});

describe("amount rules", () => {
  it("rejects negative amounts", () => {
    expect(parseAmount("-5")).toBeNull();
  });

  it("rejects zero for transactions", () => {
    expect(parseAmount("0")).toBeNull();
  });

  it("accepts euro amounts with a comma or dot", () => {
    expect(parseAmount("12,50")).toBe(12.5);
    expect(parseAmount("12.5")).toBe(12.5);
  });

  it("form says the amount cannot be empty", () => {
    expect(validateAmount("  ")).toEqual({ ok: false, error: "Please enter an amount." });
  });

  it("form says the amount cannot be negative", () => {
    expect(validateAmount("-12")).toEqual({ ok: false, error: "Amount can't be negative." });
  });

  it("form rejects a zero amount", () => {
    expect(validateAmount("0,00").ok).toBe(false);
  });

  it("form accepts a valid euro amount", () => {
    expect(validateAmount("19,99")).toEqual({ ok: true, value: 19.99 });
  });

  it("refuses to store a transaction with a negative amount", () => {
    expect(() => addTransaction(EMPTY_STATE, tx({ amount: -3 }))).toThrow();
  });

  it("refuses a negative monthly budget", () => {
    expect(() => setMonthlyBudget(EMPTY_STATE, -100)).toThrow();
  });

  it("drops negative amounts found in saved data", () => {
    const state = sanitizeState({ transactions: [tx({ amount: -20 })], monthlyBudget: -50 });
    expect(state.transactions).toHaveLength(0);
    expect(state.monthlyBudget).toBe(0);
  });
});

describe("totals", () => {
  it("remaining balance is total income minus total expenses", () => {
    const totals = calculateTotals([
      tx({ type: "income", amount: 2000, category: "Salary" }),
      tx({ type: "expense", amount: 650.25 }),
      tx({ type: "expense", amount: 49.75 }),
    ]);
    expect(totals.totalIncome).toBe(2000);
    expect(totals.totalExpenses).toBe(700);
    expect(totals.balance).toBe(1300);
  });

  it("recalculates totals after deleting a transaction", () => {
    let state = addTransaction(EMPTY_STATE, tx({ id: "a", type: "income", amount: 100 }));
    state = addTransaction(state, tx({ id: "b", amount: 40 }));
    expect(calculateTotals(state.transactions).balance).toBe(60);
    state = removeTransaction(state, "b");
    expect(calculateTotals(state.transactions).totalExpenses).toBe(0);
    expect(calculateTotals(state.transactions).balance).toBe(100);
  });

  it("deleting an income lowers total income and the balance", () => {
    let state = addTransaction(EMPTY_STATE, tx({ id: "a", type: "income", amount: 1200 }));
    state = addTransaction(state, tx({ id: "b", type: "income", amount: 300 }));
    state = addTransaction(state, tx({ id: "c", amount: 50 }));
    state = removeTransaction(state, "b");
    const totals = calculateTotals(state.transactions);
    expect(totals.totalIncome).toBe(1200);
    expect(totals.totalExpenses).toBe(50);
    expect(totals.balance).toBe(1150);
  });

  it("deleting the last transaction leaves every total at zero", () => {
    let state = addTransaction(EMPTY_STATE, tx({ id: "only", amount: 12.34 }));
    state = removeTransaction(state, "only");
    expect(state.transactions).toHaveLength(0);
    expect(calculateTotals(state.transactions)).toEqual({
      totalIncome: 0,
      totalExpenses: 0,
      balance: 0,
    });
  });

  it("counts rows per type for the history filter tabs", () => {
    const counts = countByType([
      tx({ type: "income" }),
      tx({ type: "income" }),
      tx({ type: "expense" }),
    ]);
    expect(counts).toEqual({ all: 3, income: 2, expense: 1 });
    expect(countByType([])).toEqual({ all: 0, income: 0, expense: 0 });
  });
});

describe("monthly budget", () => {
  it("budget remaining is monthly budget minus total expenses", () => {
    const s = budgetSummary(500, 125);
    expect(s.remaining).toBe(375);
    expect(s.used).toBe(125);
    expect(s.percentUsed).toBe(25);
  });

  it("turns the budget bar to warning from 80% used", () => {
    expect(budgetLevel(budgetSummary(800, 639))).toBe("ok");
    expect(budgetLevel(budgetSummary(800, 640))).toBe("warn");
    expect(budgetLevel(budgetSummary(800, 801))).toBe("over");
    expect(budgetLevel(budgetSummary(0, 50))).toBe("none");
  });

  it("shows what share of income has been spent", () => {
    const stats = summaryStats([
      tx({ type: "income", amount: 2000 }),
      tx({ type: "expense", amount: 500 }),
    ]);
    expect(stats.spentPercentOfIncome).toBe(25);
    expect(summaryStats([tx({ amount: 5 })]).spentPercentOfIncome).toBeNull();
  });

  it("flags overspending when expenses exceed the budget", () => {
    const s = budgetSummary(200, 250);
    expect(s.remaining).toBe(-50);
    expect(s.isOver).toBe(true);
  });
});

import { filterByMonth, totalsByCategory, transactionMonths } from "./finance";
describe("report helpers", () => {
  const tx = (id: string, type: "income" | "expense", amount: number, date: string, category: string) =>
    ({ id, type, amount, date, category, note: "", createdAt: 0 });
  const list = [
    tx("1", "income", 1000, "2026-12-01", "Salary"),
    tx("2", "income", 200.5, "2026-12-03", "Salary"),
    tx("3", "income", 50, "2026-11-20", "Gift"),
    tx("4", "expense", 30, "2026-12-02", "Food"),
  ];
  it("sums income per source", () => {
    expect(totalsByCategory(list, "income")).toEqual([
      { category: "Salary", amount: 1200.5 },
      { category: "Gift", amount: 50 },
    ]);
  });
  it("lists months newest first and filters by month", () => {
    expect(transactionMonths(list)).toEqual(["2026-12", "2026-11"]);
    expect(filterByMonth(list, "2026-11").map((t) => t.id)).toEqual(["3"]);
    expect(filterByMonth(list, "all")).toHaveLength(4);
  });
});
