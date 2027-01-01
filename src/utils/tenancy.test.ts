import { expect, test } from "bun:test";
import type { Contract } from "../services/contractService";
import { tenancyByTenant } from "./tenancy";

// The API sends is_active as 1 or 0.
const contract = (tenant_id: number, house_number: string, start_date: string, is_active: number) =>
  ({ tenant_id, house_number, start_date, is_active }) as unknown as Contract;

test("an active contract wins over ended ones, whichever is newer", () => {
  const result = tenancyByTenant([
    contract(1, "A", "2025-01-01", 1),
    contract(1, "B", "2026-01-01", 0),
    contract(2, "B", "2024-01-01", 0),
    contract(2, "A", "2025-01-01", 1),
  ]);
  expect(result.get(1)).toEqual({ active: true, houses: ["A"] });
  expect(result.get(2)).toEqual({ active: true, houses: ["A"] });
});

test("lists every current house once, even after a renewal", () => {
  const result = tenancyByTenant([
    contract(1, "A", "2025-01-01", 1),
    contract(1, "A", "2026-01-01", 1),
    contract(1, "B", "2026-02-01", 1),
  ]);
  expect(result.get(1)).toEqual({ active: true, houses: ["A", "B"] });
});

test("a tenant who left shows the latest house; one without contracts has no entry", () => {
  const result = tenancyByTenant([
    contract(1, "B", "2026-01-01", 0),
    contract(1, "A", "2025-01-01", 0),
  ]);
  expect(result.get(1)).toEqual({ active: false, houses: ["B"] });
  expect(result.has(2)).toBe(false);
});
