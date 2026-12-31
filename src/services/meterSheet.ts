import axios from "axios";
import api from "./api";

/**
 * Data access for the two meter pages.
 *
 * The deployed backend has no /billing/meter-sheet or /billing/meter-readings,
 * so a 404 there switches to the older per-invoice endpoints.
 * shortcut: delete the legacy half once the server runs the current backend.
 */

export interface SheetRoom {
  room_id: number;
  house_number: string;
  tenant_name: string;
  contract_id: number;
  start_date: string;
  deposit: number;
  base_rent: number;
  water_rate: number;
  elec_rate: number;
  prev_water: number;
  prev_elec: number;
  reading_id: number | null;
  current_water: number | null;
  current_elec: number | null;
  invoice_id: number | null;
  invoice_status: string | null;
  invoice_type: string | null;
  total_amount: number | null;
  cleaning_fee: number;
  damage_fee: number;
  partial_deposit: number;
  latest_billed_month: string | null;
  latest_invoice_id: number | null;
  latest_invoice_status: string | null;
}

export interface MeterEntry {
  room_id: number;
  contract_id: number;
  water_reading: number;
  elec_reading: number;
  prev_water_reading: number;
  prev_elec_reading: number;
  is_move_out?: boolean;
  cleaning_fee?: number;
  damage_fee?: number;
  deposit_amount?: number;
}

export interface SaveResult {
  room_id: number;
  ok: boolean;
  error?: string;
  reading_id?: number;
  invoice_id?: number;
  invoice_status?: string | null;
  invoice_type?: string | null;
  prev_water?: number;
  prev_elec?: number;
  current_water?: number;
  current_elec?: number;
  total_amount?: number;
  cleaning_fee?: number;
  damage_fee?: number;
  partial_deposit?: number;
}

export interface MeterReading {
  reading_id: number;
  room_id: number;
  house_number: string;
  month_year: string;
  prev_water_reading: number;
  water_reading: number;
  prev_elec_reading: number;
  elec_reading: number;
  reading_date: string;
  water_rate: number;
  elec_rate: number;
  base_rent: number;
  invoice_id: number | null;
}

interface InvoiceRow {
  invoice_id: number;
  month_year: string;
  status: string;
  invoice_type: string | null;
  total_amount: number;
  house_number: string;
  tenant_name: string;
}

interface InvoiceDetail {
  invoice_id: number;
  contract_id: number;
  room_id: number;
  house_number: string;
  month_year: string;
  status: string;
  invoice_type: string | null;
  total_amount: number;
  issue_date: string;
  water_rate: number;
  elec_rate: number;
  base_rent: number;
  reading_id: number | null;
  prev_water_reading: number | null;
  current_water_reading: number | null;
  prev_elec_reading: number | null;
  current_elec_reading: number | null;
  items: { item_type: string; amount: number }[];
}

interface LegacyRoom {
  room_id: number;
  house_number: string;
  tenant_name: string | null;
  base_rent: number;
  water_rate: number;
  elec_rate: number;
}

interface LegacyContract {
  contract_id: number;
  room_id: number;
  start_date: string;
  deposit: number | null;
  is_active: number | boolean;
  tenant_name: string;
}

let legacy = false;

const isMissingRoute = (error: unknown) =>
  axios.isAxiosError(error) && error.response?.status === 404;

const byHouse = (a: { house_number: string }, b: { house_number: string }) =>
  a.house_number.localeCompare(b.house_number, "th", { numeric: true });

function previousMonth(monthYear: string) {
  const [year, month] = monthYear.split("-").map(Number);
  const date = new Date(year!, month! - 2, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

const getDetail = async (invoiceId: number, signal?: AbortSignal) =>
  (await api.get<InvoiceDetail>(`/billing/${invoiceId}`, { signal })).data;

function invoiceFields(detail: InvoiceDetail) {
  const item = (type: string) =>
    Number(detail.items.find((entry) => entry.item_type === type)?.amount || 0);
  return {
    invoice_id: detail.invoice_id,
    invoice_status: detail.status,
    invoice_type: detail.invoice_type,
    total_amount: Number(detail.total_amount),
    cleaning_fee: item("cleaning"),
    damage_fee: item("damage"),
    partial_deposit: item("deposit"),
    reading_id: detail.reading_id,
    current_water: detail.current_water_reading,
    current_elec: detail.current_elec_reading,
  };
}

async function buildSheet(monthYear: string, signal: AbortSignal) {
  const [rooms, contracts, invoices] = await Promise.all([
    api.get<LegacyRoom[]>("/rooms", { signal }),
    api.get<LegacyContract[]>("/contracts", { signal }),
    api.get<InvoiceRow[]>("/billing", { signal }),
  ]);
  const lastMonth = previousMonth(monthYear);
  let previousOpenCount = 0;

  const sheet = await Promise.all(
    rooms.data.map(async (room): Promise<SheetRoom | null> => {
      const contract = contracts.data
        .filter((item) => item.room_id === room.room_id && item.is_active)
        .sort((a, b) => b.contract_id - a.contract_id)[0];
      if (!contract) return null;

      // The old invoice list has no contract id, so match on house, tenant and start month.
      const own = invoices.data.filter(
        (invoice) =>
          invoice.house_number === room.house_number &&
          invoice.tenant_name === contract.tenant_name &&
          invoice.month_year >= contract.start_date.slice(0, 7),
      );
      const billed = own
        .filter((invoice) => invoice.status !== "cancelled")
        .sort((a, b) => b.month_year.localeCompare(a.month_year));
      if (
        contract.start_date.slice(0, 7) <= lastMonth &&
        !billed.some((invoice) => invoice.month_year === lastMonth)
      ) {
        previousOpenCount += 1;
      }

      const thisMonth = own
        .filter((invoice) => invoice.month_year === monthYear)
        .sort(
          (a, b) =>
            Number(a.status === "cancelled") - Number(b.status === "cancelled") ||
            b.invoice_id - a.invoice_id,
        );
      let detail: InvoiceDetail | null = null;
      for (const invoice of thisMonth) {
        const found = await getDetail(invoice.invoice_id, signal);
        if (found.contract_id === contract.contract_id) {
          detail = found;
          break;
        }
      }

      let prevWater = detail?.prev_water_reading;
      let prevElec = detail?.prev_elec_reading;
      if (prevWater == null || prevElec == null) {
        const latest = await api.get<{ water: number; elec: number }>(
          `/billing/latest-reading/${room.room_id}`,
          { params: { month_year: monthYear }, signal },
        );
        prevWater = latest.data.water;
        prevElec = latest.data.elec;
      }

      return {
        room_id: room.room_id,
        house_number: room.house_number,
        tenant_name: contract.tenant_name || room.tenant_name || "",
        contract_id: contract.contract_id,
        start_date: contract.start_date,
        deposit: Number(contract.deposit || 0),
        base_rent: Number(room.base_rent),
        water_rate: Number(room.water_rate),
        elec_rate: Number(room.elec_rate),
        prev_water: Number(prevWater),
        prev_elec: Number(prevElec),
        reading_id: null,
        current_water: null,
        current_elec: null,
        invoice_id: null,
        invoice_status: null,
        invoice_type: null,
        total_amount: null,
        cleaning_fee: 0,
        damage_fee: 0,
        partial_deposit: 0,
        ...(detail ? invoiceFields(detail) : {}),
        latest_billed_month: billed[0]?.month_year ?? null,
        latest_invoice_id: null,
        latest_invoice_status: billed[0]?.status ?? null,
      };
    }),
  );

  return {
    rooms: sheet.filter((room) => room !== null).sort(byHouse),
    previous_open_count: previousOpenCount,
    // Shifting a bill back a month needs an endpoint the old server lacks.
    canShift: false,
  };
}

export async function loadSheet(monthYear: string, signal: AbortSignal) {
  if (!legacy) {
    try {
      const response = await api.get<{ rooms: SheetRoom[]; previous_open_count?: number }>(
        "/billing/meter-sheet",
        { params: { month_year: monthYear }, signal },
      );
      return {
        rooms: response.data.rooms || [],
        previous_open_count: Number(response.data.previous_open_count || 0),
        canShift: true,
      };
    } catch (error) {
      if (!isMissingRoute(error)) throw error;
      legacy = true;
    }
  }
  return buildSheet(monthYear, signal);
}

function legacyError(error: unknown) {
  if (!axios.isAxiosError(error)) return (error as Error).message;
  if (error.response?.status === 403) return "เซสชันหมดอายุ ให้ออกจากระบบแล้วเข้าใหม่";
  const message = String(error.response?.data?.error || "");
  if (message.includes("already exists")) return "มีบิลของเดือนนี้อยู่แล้ว ลองรีเฟรชหน้า";
  return "บันทึกไม่สำเร็จ";
}

// The old PATCH rebuilds the total from rent, water and power only, ignores the
// bill status, and writes to the first bill it finds for that room and month.
async function patchOldBill(readingId: number, invoiceId: number, body: object) {
  const [detail, invoices] = await Promise.all([
    getDetail(invoiceId),
    api.get<InvoiceRow[]>("/billing"),
  ]);
  if (detail.status !== "pending") {
    throw new Error("บิลนี้ชำระหรือปิดแล้ว แก้เลขมิเตอร์ไม่ได้");
  }
  const sameMonth = invoices.data.filter(
    (invoice) =>
      invoice.house_number === detail.house_number && invoice.month_year === detail.month_year,
  );
  const plain =
    detail.invoice_type !== "move_out" &&
    detail.items.every((item) => ["rent", "water", "electric"].includes(item.item_type));
  if (!plain || sameMonth.length !== 1) {
    throw new Error("เซิร์ฟเวอร์รุ่นนี้แก้บิลใบนี้ไม่ได้ ให้ลบบิลในหน้าใบแจ้งหนี้แล้วจดใหม่");
  }
  await api.patch(`/billing/meter-reading/${readingId}`, body);
}

export async function updateReading(reading: MeterReading, body: object) {
  if (!legacy) await api.patch(`/billing/meter-reading/${reading.reading_id}`, body);
  else await patchOldBill(reading.reading_id, reading.invoice_id!, body);
}

async function saveOne(monthYear: string, entry: MeterEntry, room: SheetRoom) {
  const user = JSON.parse(localStorage.getItem("user") || "null");
  const body = { ...entry, month_year: monthYear, recorded_by: user?.user_id };
  let invoiceId = room.invoice_id;

  if (invoiceId == null) {
    const response = await api.post<{ invoice_id: number }>("/billing/create-invoice", body);
    invoiceId = response.data.invoice_id;
  } else {
    if (entry.is_move_out || entry.deposit_amount || room.reading_id == null) {
      throw new Error("เซิร์ฟเวอร์รุ่นนี้แก้บิลใบนี้ไม่ได้ ให้ลบบิลในหน้าใบแจ้งหนี้แล้วจดใหม่");
    }
    await patchOldBill(room.reading_id, invoiceId, body);
  }

  const saved = {
    room_id: entry.room_id,
    ok: true,
    invoice_id: invoiceId,
    current_water: entry.water_reading,
    current_elec: entry.elec_reading,
    prev_water: entry.prev_water_reading,
    prev_elec: entry.prev_elec_reading,
  };
  try {
    const detail = await getDetail(invoiceId);
    const fields = invoiceFields(detail);
    return {
      ...saved,
      ...fields,
      reading_id: fields.reading_id ?? undefined,
      current_water: fields.current_water ?? entry.water_reading,
      current_elec: fields.current_elec ?? entry.elec_reading,
      prev_water: detail.prev_water_reading ?? entry.prev_water_reading,
      prev_elec: detail.prev_elec_reading ?? entry.prev_elec_reading,
    };
  } catch {
    // The bill is already written; reporting a failure here would invite a retry.
    return saved;
  }
}

export async function saveSheet(
  monthYear: string,
  entries: MeterEntry[],
  rooms: SheetRoom[],
): Promise<SaveResult[]> {
  if (!legacy) {
    const response = await api.post<{ results: SaveResult[] }>(
      "/billing/meter-sheet",
      { month_year: monthYear, entries },
      { timeout: 120000 }, // many rooms take far longer than the 10s default
    );
    return response.data.results || [];
  }

  const results: SaveResult[] = [];
  // One at a time: the old server has no transaction around invoice creation.
  for (const entry of entries) {
    const room = rooms.find((item) => item.room_id === entry.room_id)!;
    try {
      results.push(await saveOne(monthYear, entry, room));
    } catch (error) {
      results.push({ room_id: entry.room_id, ok: false, error: legacyError(error) });
    }
  }
  return results;
}

export async function loadReadings(monthYear: string, roomId?: string): Promise<MeterReading[]> {
  if (!legacy) {
    try {
      const response = await api.get<{ readings: MeterReading[] }>("/billing/meter-readings", {
        params: { month_year: monthYear, room_id: roomId || undefined },
      });
      return response.data.readings;
    } catch (error) {
      if (!isMissingRoute(error)) throw error;
      legacy = true;
    }
  }

  const invoices = await api.get<InvoiceRow[]>("/billing");
  const details = await Promise.all(
    invoices.data
      .filter((invoice) => invoice.month_year === monthYear && invoice.status !== "cancelled")
      .map((invoice) => getDetail(invoice.invoice_id)),
  );
  return details
    .filter((detail) => detail.reading_id != null && (!roomId || detail.room_id === Number(roomId)))
    .map((detail) => ({
      reading_id: detail.reading_id!,
      room_id: detail.room_id,
      house_number: detail.house_number,
      month_year: detail.month_year,
      prev_water_reading: Number(detail.prev_water_reading || 0),
      water_reading: Number(detail.current_water_reading),
      prev_elec_reading: Number(detail.prev_elec_reading || 0),
      elec_reading: Number(detail.current_elec_reading),
      reading_date: detail.issue_date,
      water_rate: detail.water_rate,
      elec_rate: detail.elec_rate,
      base_rent: detail.base_rent,
      invoice_id: detail.invoice_id,
    }))
    .sort(byHouse);
}
