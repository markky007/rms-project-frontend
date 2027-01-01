import type { Contract } from "../services/contractService";

export interface Tenancy {
  active: boolean;
  houses: string[];
}

const houseOf = (c: Contract) => c.house_number || `#${c.room_id}`;

/** Where each tenant lives now, or the last house of one who left. No entry: never had a contract. */
export const tenancyByTenant = (contracts: Contract[]): Map<number, Tenancy> => {
  const result = new Map<number, Tenancy>();
  // Oldest first, so the last ended contract written is the latest one.
  const ordered = [...contracts].sort((a, b) => a.start_date.localeCompare(b.start_date));
  for (const contract of ordered) {
    const house = houseOf(contract);
    const current = result.get(contract.tenant_id);
    if (!contract.is_active) {
      if (!current?.active) result.set(contract.tenant_id, { active: false, houses: [house] });
    } else if (!current?.active) {
      result.set(contract.tenant_id, { active: true, houses: [house] });
    } else if (!current.houses.includes(house)) {
      current.houses.push(house);
    }
  }
  return result;
};
