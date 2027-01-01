import { expect, test } from "bun:test";
import type { Invoice } from "../services/invoiceService";
import { collection, isOverdue, lastMonths } from "./dashboardStats";

const invoice = (month_year: string, status: Invoice["status"], total_amount: number) =>
  ({ month_year, status, total_amount }) as Invoice;

test("months run back across the year boundary", () => {
  expect(lastMonths(3, new Date(2027, 0, 1))).toEqual(["2026-11", "2026-12", "2027-01"]);
});

test("a pending bill is overdue from the day after the 5th of the next month", () => {
  const bill = invoice("2026-12", "pending", 100);
  expect(isOverdue(bill, new Date(2027, 0, 5, 23))).toBe(false);
  expect(isOverdue(bill, new Date(2027, 0, 6))).toBe(true);
  expect(isOverdue({ ...bill, due_date: "2027-01-20" }, new Date(2027, 0, 6))).toBe(false);
  expect(isOverdue({ ...bill, status: "paid" }, new Date(2027, 1, 1))).toBe(false);
});

test("collection rate ignores cancelled invoices and other months", () => {
  const invoices = [
    invoice("2027-01", "paid", 300),
    invoice("2027-01", "overdue", 100),
    invoice("2027-01", "cancelled", 999),
    invoice("2026-12", "paid", 999),
  ];
  expect(collection(invoices, ["2027-01"])).toEqual({ billed: 400, paid: 300, rate: 0.75 });
  expect(collection(invoices, ["2027-02"]).rate).toBeNull();
});
