import { expect, test } from "bun:test";
import { invoiceFileName } from "./invoiceFile";

test("names the file house_month_year", () => {
  expect(invoiceFileName({ invoice_id: 7, house_number: "บ้านหลังที่ 2", month_year: "2026-12" })).toBe(
    "บ้านหลังที่2_ธันวาคม_2569.png",
  );
  expect(invoiceFileName({ invoice_id: 7, month_year: "2026-01" })).toBe("ใบแจ้งหนี้7_มกราคม_2569.png");
});
