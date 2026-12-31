import { THAI_MONTHS_FULL } from "./currency";

export function invoiceFileName(invoice: {
  invoice_id: number;
  house_number?: string;
  month_year: string;
}) {
  const [year, month] = invoice.month_year.split("-");
  // house_number already reads "บ้านหลังที่ 2"
  const house = (invoice.house_number || `ใบแจ้งหนี้${invoice.invoice_id}`)
    .replace(/\s+/g, "")
    .replace(/[\\/:*?"<>|]/g, "-");
  return `${house}_${THAI_MONTHS_FULL[Number(month) - 1]}_${Number(year) + 543}.png`;
}
