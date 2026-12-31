import { expect, test } from "bun:test";
import { fromIsoDate, toIsoDate } from "./isoDate";

process.env.TZ = "Asia/Bangkok";

test("keeps the calendar day, also just after midnight in Thailand", () => {
  expect(toIsoDate(new Date(2027, 0, 1, 0, 30))).toBe("2027-01-01");
  expect(toIsoDate(fromIsoDate("2026-12-31")!)).toBe("2026-12-31");
  expect(fromIsoDate("")).toBeUndefined();
});
