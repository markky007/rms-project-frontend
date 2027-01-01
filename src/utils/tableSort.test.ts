import { expect, test } from "bun:test";
import { initial, nextSort, sortRows } from "./tableSort";

const rows = [{ house: "10" }, { house: "" }, { house: "2" }, { house: "1" }];
const getters = { house: (r: { house: string }) => r.house };
const houses = (dir: "asc" | "desc") =>
  sortRows(rows, { key: "house", dir }, getters).map((r) => r.house);

test("sorts numbers inside strings by value and keeps blanks last", () => {
  expect(houses("asc")).toEqual(["1", "2", "10", ""]);
  expect(houses("desc")).toEqual(["10", "2", "1", ""]);
  expect(sortRows(rows, null, getters)).toBe(rows);
});

test("a header click cycles ascending, descending, off", () => {
  const asc = nextSort(null, "house");
  const desc = nextSort(asc, "house");
  expect([asc?.dir, desc?.dir, nextSort(desc, "house")]).toEqual(["asc", "desc", null]);
});

test("avatar letter skips the Thai title and leading vowel", () => {
  expect(["นายสมชาย", "นางสาวเกศินี", "ไพโรจน์", "admin"].map(initial)).toEqual(["ส", "ก", "พ", "A"]);
});
