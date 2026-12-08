// Pure helpers that turn spreadsheet rows (bank statement / Excel / CSV) into transactions.
// No browser APIs so this can be unit tested.
import type { TransactionType } from "./finance";

export interface ImportedRow {
  type: TransactionType;
  /** Always positive euros, rounded to cents. */
  amount: number;
  date: string;
  category: string;
  note: string;
}

export interface ImportResult {
  rows: ImportedRow[];
  skipped: number;
  error: string | null;
}

type Cell = string | number | boolean | Date | null | undefined;

const DATE_WORDS = ["date", "datum", "booking", "value date", "transaction date", "fecha"];
const AMOUNT_WORDS = ["amount", "betrag", "bedrag", "montant", "importe", "sum", "value"];
const CREDIT_WORDS = ["credit", "paid in", "money in", "deposit", "income", "haben", "in"];
const DEBIT_WORDS = ["debit", "paid out", "money out", "withdrawal", "expense", "soll", "out"];
const DESC_WORDS = ["description", "details", "narrative", "reference", "payee", "memo", "text", "name", "beschreibung", "omschrijving"];

const norm = (v: Cell) => String(v ?? "").trim().toLowerCase();
const matches = (h: string, words: string[]) => words.some((w) => h === w || h.includes(w));
const pad = (n: number) => String(n).padStart(2, "0");

/** Reads "1.234,56", "1,234.56", "-12,50", "€ 12.50", "(12.50)" into a signed number. */
export function parseStatementAmount(v: Cell): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  let s = String(v ?? "").trim();
  if (!s) return null;
  let negative = false;
  if (/^\(.*\)$/.test(s)) { negative = true; s = s.slice(1, -1); }
  if (/-$/.test(s)) { negative = true; s = s.slice(0, -1); }
  if (/^\s*[-−]/.test(s)) { negative = true; }
  s = s.replace(/[^\d.,]/g, "");
  if (!s) return null;
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma > lastDot) s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(/,/g, "");
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return negative ? -n : n;
}

/** Reads ISO, dd/mm/yyyy, dd.mm.yyyy, dd-mm-yyyy, JS Dates and Excel serial numbers into yyyy-MM-dd. */
export function parseStatementDate(v: Cell): string | null {
  if (v instanceof Date && !Number.isNaN(v.getTime()))
    return `${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(v.getDate())}`;
  if (typeof v === "number" && v > 20000 && v < 80000) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400000);
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  }
  const s = String(v ?? "").trim();
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return valid(+m[1]!, +m[2]!, +m[3]!);
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (m) {
    const y = m[3]!.length === 2 ? 2000 + +m[3]! : +m[3]!;
    return valid(y, +m[2]!, +m[1]!);
  }
  return null;
}

function valid(y: number, mo: number, d: number): string | null {
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const date = new Date(y, mo - 1, d);
  if (date.getMonth() !== mo - 1) return null;
  return `${y}-${pad(mo)}-${pad(d)}`;
}

function findHeader(rows: Cell[][]) {
  for (let i = 0; i < Math.min(rows.length, 30); i++) {
    const h = (rows[i] ?? []).map(norm);
    const date = h.findIndex((x) => matches(x, DATE_WORDS));
    if (date < 0) continue;
    const amount = h.findIndex((x) => matches(x, AMOUNT_WORDS));
    const credit = h.findIndex((x) => x && matches(x, CREDIT_WORDS) && !matches(x, DATE_WORDS));
    const debit = h.findIndex((x) => x && matches(x, DEBIT_WORDS) && !matches(x, DATE_WORDS));
    if (amount < 0 && (credit < 0 || debit < 0)) continue;
    const desc = h.findIndex((x) => matches(x, DESC_WORDS));
    return { index: i, date, amount, credit, debit, desc };
  }
  return null;
}

/**
 * Money in (positive amount or a credit column) becomes income with source "Other";
 * money out (negative amount or a debit column) becomes an expense in "Other".
 * Amounts are stored positive; zero, unreadable and summary rows are skipped.
 */
export function rowsToTransactions(rows: Cell[][]): ImportResult {
  const header = findHeader(rows);
  if (!header)
    return {
      rows: [],
      skipped: 0,
      error: "Couldn't find a Date column and an Amount (or Credit/Debit) column in this file.",
    };
  const out: ImportedRow[] = [];
  let skipped = 0;
  for (const row of rows.slice(header.index + 1)) {
    if (!row || row.every((c) => norm(c) === "")) continue;
    const date = parseStatementDate(row[header.date]);
    let signed: number | null = null;
    if (header.credit >= 0 && header.debit >= 0) {
      const c = parseStatementAmount(row[header.credit]);
      const d = parseStatementAmount(row[header.debit]);
      if (c) signed = Math.abs(c);
      else if (d) signed = -Math.abs(d);
    } else {
      signed = parseStatementAmount(row[header.amount]);
    }
    const cents = signed === null ? 0 : Math.round(Math.abs(signed) * 100);
    if (!date || signed === null || cents === 0) { skipped++; continue; }
    out.push({
      type: signed > 0 ? "income" : "expense",
      amount: cents / 100,
      date,
      category: "Other",
      note: header.desc >= 0 ? String(row[header.desc] ?? "").trim().slice(0, 140) : "",
    });
  }
  return { rows: out, skipped, error: out.length ? null : "No transactions with a date and amount were found." };
}
