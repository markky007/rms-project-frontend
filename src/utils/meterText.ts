export interface PastedReading {
  house: string;
  elec: string;
  water: string;
}

export const shortHouseLabel = (houseNumber: string) =>
  houseNumber.replace(/^บ้านหลังที่\s*/, "") || houseNumber;

/**
 * Reads groups of three numbers: house, electricity, water.
 * `leftover` > 0 means a number is missing or extra, so the groups cannot be trusted.
 */
export function parseMeterText(text: string) {
  const numbers = text
    .split(/\s+/)
    .map((token) => token.replace(/,/g, ""))
    .filter((token) => /^\d+(\.\d{1,2})?$/.test(token));
  const readings: PastedReading[] = [];
  for (let index = 0; index + 2 < numbers.length; index += 3) {
    readings.push({ house: numbers[index]!, elec: numbers[index + 1]!, water: numbers[index + 2]! });
  }
  return { readings, leftover: numbers.length % 3 };
}
