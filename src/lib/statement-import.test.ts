import { describe, expect, it } from "vitest";
import { parseStatementAmount, parseStatementDate, rowsToTransactions } from "./statement-import";

describe("bank statement import", () => {
  it("money in becomes income, money out becomes an expense, stored positive", () => {
    const r = rowsToTransactions([
      ["Date", "Description", "Amount"],
      ["01/11/2026", "Salary ACME", "2.000,00"],
      ["03/11/2026", "Rent", "-650,25"],
    ]);
    expect(r.rows).toEqual([
      { type: "income", amount: 2000, date: "2026-11-01", category: "Other", note: "Salary ACME" },
      { type: "expense", amount: 650.25, date: "2026-11-03", category: "Other", note: "Rent" },
    ]);
  });

  it("reads separate credit and debit columns", () => {
    const r = rowsToTransactions([
      ["Booking date", "Details", "Debit", "Credit"],
      ["2026-11-05", "Shop", "49.75", ""],
      ["2026-11-06", "Refund", "", "10"],
    ]);
    expect(r.rows.map((x) => [x.type, x.amount])).toEqual([["expense", 49.75], ["income", 10]]);
  });

  it("skips zero and unreadable rows and never stores a negative amount", () => {
    const r = rowsToTransactions([
      ["Date", "Amount"],
      ["2026-11-01", "0"],
      ["not a date", "5"],
      ["2026-11-02", "-3"],
    ]);
    expect(r.skipped).toBe(2);
    expect(r.rows[0]!.amount).toBe(3);
  });

  it("explains when columns are missing", () => {
    expect(rowsToTransactions([["Foo", "Bar"]]).error).toMatch(/Date column/);
  });

  it("parses european and english number styles", () => {
    expect(parseStatementAmount("1.234,56")).toBe(1234.56);
    expect(parseStatementAmount("1,234.56")).toBe(1234.56);
    expect(parseStatementAmount("(12.50)")).toBe(-12.5);
    expect(parseStatementDate(45658)).toBe("2025-01-01");
  });
});
