import { expect, test } from "bun:test";
import { parseMeterText, shortHouseLabel } from "./meterText";

test("reads house, electricity, water groups", () => {
  const { readings, leftover } = parseMeterText("1\n3522\n542\r\n\n2\n7,412\n496\n");
  expect(leftover).toBe(0);
  expect(readings).toEqual([
    { house: "1", elec: "3522", water: "542" },
    { house: "2", elec: "7412", water: "496" },
  ]);
  expect(shortHouseLabel("บ้านหลังที่ 12")).toBe("12");
});

test("a missing line is reported", () => {
  expect(parseMeterText("1\n3522\n2\n7412\n496").leftover).toBe(2);
});
