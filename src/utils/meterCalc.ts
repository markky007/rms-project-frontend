/**
 * Bill preview for the meter sheet.
 * Keep this formula aligned with backend/services/meterBilling.js calculateCharges.
 */

export interface ProrateDetails {
  dailyRate: number;
  daysStayed: number;
  startDay: number;
}

export interface MeterCalcInput {
  currentWater: number;
  currentElec: number;
  prevWater: number;
  prevElec: number;
  waterRate: number;
  elecRate: number;
  baseRent: number;
  startDate?: string | null;
  deposit?: number;
  monthYear: string;
  isMoveOut?: boolean;
  cleaningFee?: number;
  damageFee?: number;
  partialDeposit?: number;
}

export interface MeterCalcResult {
  valid: boolean;
  error?: string;
  waterUsage: number;
  elecUsage: number;
  waterCost: number;
  elecCost: number;
  rent: number;
  prorate: ProrateDetails | null;
  total: number;
  refund: number | null;
  deposit: number;
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function parseDateParts(value?: string | null) {
  if (!value) return null;
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

function prorateRent(baseRent: number, startDate: string | null | undefined, monthYear: string) {
  const start = parseDateParts(startDate);
  const bill = parseDateParts(`${monthYear}-01`);
  if (!start || !bill) return null;
  if (start.year !== bill.year || start.month !== bill.month) return null;

  const length = new Date(bill.year, bill.month, 0).getDate();
  const dailyRate = Math.floor(Number(baseRent) / length);
  let daysStayed = length - start.day + 1;
  if (daysStayed < 0) daysStayed = 0;

  return {
    dailyRate,
    daysStayed,
    startDay: start.day,
    rent: roundMoney(dailyRate * daysStayed),
  };
}

export function calculateMeterBill(input: MeterCalcInput): MeterCalcResult {
  const empty: MeterCalcResult = {
    valid: false,
    waterUsage: 0,
    elecUsage: 0,
    waterCost: 0,
    elecCost: 0,
    rent: 0,
    prorate: null,
    total: 0,
    refund: null,
    deposit: Number(input.deposit || 0),
  };

  const currentW = Number(input.currentWater);
  const currentE = Number(input.currentElec);
  const prevW = Number(input.prevWater);
  const prevE = Number(input.prevElec);

  if (![currentW, currentE, prevW, prevE].every(Number.isFinite)) {
    return { ...empty, error: "กรุณากรอกเลขมิเตอร์เป็นตัวเลข" };
  }
  if (currentW < 0 || currentE < 0 || prevW < 0 || prevE < 0) {
    return { ...empty, error: "เลขมิเตอร์ต้องไม่ติดลบ" };
  }
  if (currentW < prevW || currentE < prevE) {
    return { ...empty, error: "เลขมิเตอร์ปัจจุบันต้องไม่น้อยกว่าเลขมิเตอร์ครั้งก่อน" };
  }

  const waterUsage = roundMoney(currentW - prevW);
  const elecUsage = roundMoney(currentE - prevE);
  const waterCost = roundMoney(waterUsage * Number(input.waterRate));
  const elecCost = roundMoney(elecUsage * Number(input.elecRate));
  const prorate = prorateRent(input.baseRent, input.startDate, input.monthYear);
  const isMoveOut = Boolean(input.isMoveOut);
  const rent = isMoveOut ? 0 : prorate ? prorate.rent : roundMoney(input.baseRent);
  const cleaning = isMoveOut ? roundMoney(Number(input.cleaningFee) || 0) : 0;
  const damage = isMoveOut ? roundMoney(Number(input.damageFee) || 0) : 0;
  const partial = !isMoveOut ? roundMoney(Number(input.partialDeposit) || 0) : 0;
  const deposit = roundMoney(Number(input.deposit) || 0);
  const total = isMoveOut
    ? roundMoney(waterCost + elecCost + cleaning + damage - deposit)
    : roundMoney(waterCost + elecCost + rent + partial);

  return {
    valid: true,
    waterUsage,
    elecUsage,
    waterCost,
    elecCost,
    rent,
    prorate: prorate
      ? {
          dailyRate: prorate.dailyRate,
          daysStayed: prorate.daysStayed,
          startDay: prorate.startDay,
        }
      : null,
    total,
    refund: isMoveOut ? roundMoney(deposit - (waterCost + elecCost + cleaning + damage)) : null,
    deposit,
  };
}

export function formatBaht(value: number): string {
  return value.toLocaleString("th-TH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
