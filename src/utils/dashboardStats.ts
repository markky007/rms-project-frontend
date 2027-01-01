import type { Invoice } from "../services/invoiceService";
import { toIsoDate } from "./isoDate";

const monthKey = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

/** The `count` month keys ("YYYY-MM") ending with today's month, oldest first. */
export const lastMonths = (count: number, today: Date): string[] =>
  Array.from({ length: count }, (_, i) =>
    monthKey(new Date(today.getFullYear(), today.getMonth() - count + 1 + i, 1)),
  );

export const isUnpaid = (inv: Invoice): boolean =>
  inv.status === "pending" || inv.status === "overdue";

/** Bills fall due on the 5th of the following month, as printed on them; `due_date` wins if set. */
export const dueDate = (inv: Invoice): string => {
  const [year, month] = inv.month_year.split("-").map(Number);
  // month_year is 1-based and Date months are 0-based, so this lands in the following month.
  return inv.due_date?.slice(0, 10) || toIsoDate(new Date(year!, month!, 5));
};

export const isOverdue = (inv: Invoice, today: Date): boolean => {
  if (inv.status === "overdue") return true;
  if (inv.status !== "pending") return false;
  return dueDate(inv) < toIsoDate(today);
};

export const totalAmount = (invoices: Invoice[]): number =>
  invoices.reduce((sum, inv) => sum + Number(inv.total_amount || 0), 0);

/** Money billed and collected over the given months. `rate` is null when nothing was billed. */
export const collection = (invoices: Invoice[], months: string[]) => {
  const inPeriod = invoices.filter(
    (inv) => inv.status !== "cancelled" && months.includes(inv.month_year),
  );
  const billed = totalAmount(inPeriod);
  const paid = totalAmount(inPeriod.filter((inv) => inv.status === "paid"));
  return { billed, paid, rate: billed > 0 ? paid / billed : null };
};
