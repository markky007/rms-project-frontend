import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import api from "../services/api";
import { useAlert } from "../hooks/useAlert";
import PageHeader from "../components/patterns/PageHeader";
import EmptyState from "../components/patterns/EmptyState";
import Button from "../components/primitives/Button";
import Input from "../components/primitives/Input";
import Badge from "../components/primitives/Badge";
import Dialog from "../components/composites/Dialog";
import { calculateMeterBill, formatBaht, type MeterCalcResult } from "../utils/meterCalc";

const THAI_MONTHS = [
  { value: "01", label: "มกราคม" },
  { value: "02", label: "กุมภาพันธ์" },
  { value: "03", label: "มีนาคม" },
  { value: "04", label: "เมษายน" },
  { value: "05", label: "พฤษภาคม" },
  { value: "06", label: "มิถุนายน" },
  { value: "07", label: "กรกฎาคม" },
  { value: "08", label: "สิงหาคม" },
  { value: "09", label: "กันยายน" },
  { value: "10", label: "ตุลาคม" },
  { value: "11", label: "พฤศจิกายน" },
  { value: "12", label: "ธันวาคม" },
];

const YEARS = (() => {
  const currentYear = new Date().getFullYear();
  const years = [];
  for (let year = currentYear - 2; year <= currentYear; year += 1) {
    years.push({ value: String(year), label: String(year + 543) });
  }
  return years;
})();

const THAI_MONTH_SHORT = [
  "",
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
];

function billingMonth(date = new Date()) {
  const previous = new Date(date.getFullYear(), date.getMonth() - 1, 1);
  return {
    year: String(previous.getFullYear()),
    month: String(previous.getMonth() + 1).padStart(2, "0"),
  };
}

function calendarMonthYear(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function shiftMonth(year: string, month: string, delta: number) {
  const date = new Date(Number(year), Number(month) - 1 + delta, 1);
  return {
    year: String(date.getFullYear()),
    month: String(date.getMonth() + 1).padStart(2, "0"),
  };
}

function canShiftMonth(year: string, month: string, delta: number) {
  return YEARS.some((item) => item.value === shiftMonth(year, month, delta).year);
}

function monthName(month: string) {
  return THAI_MONTHS.find((item) => item.value === month)?.label || month;
}

function formatShortMonth(monthYear: string) {
  const [year, month] = monthYear.split("-");
  return `${THAI_MONTH_SHORT[Number(month)] || month} ${Number(year) + 543}`;
}

function formatLongMonth(monthYear: string) {
  const [year, month] = monthYear.split("-");
  return `${monthName(month)} ${Number(year) + 543}`;
}

function shortHouseLabel(houseNumber: string) {
  return houseNumber.replace(/^บ้านหลังที่\s*/, "") || houseNumber;
}

function groupOffCycle(rooms: SheetRoom[]) {
  const groups = new Map<string, SheetRoom[]>();
  rooms.forEach((room) => {
    const key = room.latest_billed_month || "";
    const list = groups.get(key) ?? [];
    list.push(room);
    groups.set(key, list);
  });
  return [...groups.entries()].sort((left, right) => right[0].localeCompare(left[0]));
}

function apiErrorMessage(error: unknown, fallback: string) {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.error;
    if (typeof message === "string" && message.trim()) return message;
  }
  return fallback;
}

type FilterMode = "all" | "open" | "done";
type DialogMode = "moveout" | "deposit";

interface SheetRoom {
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

interface PendingSave {
  targets: SheetRoom[];
  extra?: (room: SheetRoom) => Record<string, unknown>;
}

interface Draft {
  water: string;
  elec: string;
  prevWater: string;
  prevElec: string;
  overridePrev: boolean;
}

interface SaveResult {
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

interface RowDialogState {
  mode: DialogMode;
  roomId: number;
  cleaning: string;
  damage: string;
  deposit: string;
}

const readingInputClass =
  "w-full min-w-0 bg-white text-ink border border-border rounded-md px-2.5 py-2 font-mono text-sm tabular-nums focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:bg-surface disabled:text-muted";

function isLocked(room: SheetRoom): boolean {
  return Boolean(room.invoice_status && room.invoice_status !== "pending");
}

function isRecorded(room: SheetRoom): boolean {
  return room.invoice_id != null;
}

function draftFromRoom(room: SheetRoom): Draft {
  return {
    water: room.current_water == null ? "" : String(room.current_water),
    elec: room.current_elec == null ? "" : String(room.current_elec),
    prevWater: String(room.prev_water ?? 0),
    prevElec: String(room.prev_elec ?? 0),
    overridePrev: false,
  };
}

function sanitizeReading(value: string): string | null {
  if (value === "" || /^\d*\.?\d{0,2}$/.test(value)) return value;
  return null;
}

function sameReading(value: string, saved: number | null): boolean {
  if (value.trim() === "") return saved == null;
  const number = Number(value);
  if (!Number.isFinite(number)) return false;
  return number === Number(saved);
}

function isDirty(room: SheetRoom, draft: Draft): boolean {
  const prevChanged =
    draft.overridePrev &&
    (Number(draft.prevWater) !== Number(room.prev_water) ||
      Number(draft.prevElec) !== Number(room.prev_elec));
  return (
    !sameReading(draft.water, room.current_water) ||
    !sameReading(draft.elec, room.current_elec) ||
    prevChanged
  );
}

function rowCalculation(
  room: SheetRoom,
  draft: Draft,
  monthYear: string,
  extras?: {
    isMoveOut?: boolean;
    cleaningFee?: number;
    damageFee?: number;
    partialDeposit?: number;
  },
): MeterCalcResult | null {
  if (draft.water.trim() === "" || draft.elec.trim() === "") return null;
  const isMoveOut = extras?.isMoveOut ?? room.invoice_type === "move_out";
  return calculateMeterBill({
    currentWater: Number(draft.water),
    currentElec: Number(draft.elec),
    prevWater: Number(draft.prevWater || 0),
    prevElec: Number(draft.prevElec || 0),
    waterRate: room.water_rate,
    elecRate: room.elec_rate,
    baseRent: room.base_rent,
    startDate: room.start_date,
    deposit: room.deposit,
    monthYear,
    isMoveOut,
    cleaningFee: extras?.cleaningFee ?? room.cleaning_fee,
    damageFee: extras?.damageFee ?? room.damage_fee,
    partialDeposit: extras?.partialDeposit ?? room.partial_deposit,
  });
}

function canSubmit(room: SheetRoom, draft: Draft | undefined, monthYear: string): boolean {
  if (!draft || isLocked(room)) return false;
  const calc = rowCalculation(room, draft, monthYear);
  if (!calc?.valid) return false;
  if (isRecorded(room) && !isDirty(room, draft)) return false;
  return true;
}

function shiftTarget(room: SheetRoom, monthYear: string) {
  if (room.invoice_status === "pending" && room.invoice_id) {
    return { invoiceId: room.invoice_id, label: "ย้ายบิลไปเดือนก่อน" };
  }
  if (
    room.latest_invoice_id &&
    room.latest_invoice_status === "pending" &&
    room.latest_billed_month &&
    room.latest_billed_month > monthYear
  ) {
    return {
      invoiceId: room.latest_invoice_id,
      label: `ย้ายบิล ${formatShortMonth(room.latest_billed_month)} ไปเดือนก่อน`,
    };
  }
  return null;
}

function statusBadge(room: SheetRoom) {
  if (!isRecorded(room)) {
    return (
      <Badge variant="neutral" showIcon={false}>
        ยังไม่จด
      </Badge>
    );
  }
  if (room.invoice_type === "move_out") {
    return (
      <Badge variant="info" showIcon={false}>
        แจ้งออก
      </Badge>
    );
  }
  if (room.invoice_status === "paid") {
    return (
      <Badge variant="success" showIcon={false}>
        ชำระแล้ว
      </Badge>
    );
  }
  if (room.invoice_status === "overdue") {
    return (
      <Badge variant="warning" showIcon={false}>
        เกินกำหนด
      </Badge>
    );
  }
  if (room.invoice_status === "cancelled") {
    return (
      <Badge variant="error" showIcon={false}>
        ยกเลิก
      </Badge>
    );
  }
  return (
    <Badge variant="success" showIcon={false}>
      จดแล้ว
    </Badge>
  );
}

const MeterReadingForm: React.FC = () => {
  const { showAlert } = useAlert();
  const initialMonth = billingMonth();
  const [selectedMonth, setSelectedMonth] = useState(initialMonth.month);
  const [selectedYear, setSelectedYear] = useState(initialMonth.year);
  const [rooms, setRooms] = useState<SheetRoom[]>([]);
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const [rowErrors, setRowErrors] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterMode>("all");
  const [savingIds, setSavingIds] = useState<number[]>([]);
  const [savingAll, setSavingAll] = useState(false);
  const [dialog, setDialog] = useState<RowDialogState | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [previousOpenCount, setPreviousOpenCount] = useState(0);
  const [monthConfirmed, setMonthConfirmed] = useState(false);
  const [pendingSave, setPendingSave] = useState<PendingSave | null>(null);
  const [shiftingId, setShiftingId] = useState<number | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const monthYear = `${selectedYear}-${selectedMonth}`;
  const monthLabel = `${monthName(selectedMonth)} ${Number(selectedYear) + 543}`;
  const needsMonthConfirm =
    monthYear === calendarMonthYear() && previousOpenCount > 0;

  useEffect(() => {
    setMonthConfirmed(false);
    setPendingSave(null);
  }, [monthYear]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError(null);

    api
      .get<{ rooms: SheetRoom[]; previous_open_count?: number }>("/billing/meter-sheet", {
        params: { month_year: monthYear },
        signal: controller.signal,
      })
      .then((response) => {
        const nextRooms = response.data.rooms || [];
        setRooms(nextRooms);
        setPreviousOpenCount(Number(response.data.previous_open_count || 0));
        setDrafts(
          Object.fromEntries(nextRooms.map((room) => [room.room_id, draftFromRoom(room)])),
        );
        setRowErrors({});
      })
      .catch((error: unknown) => {
        if (axios.isCancel(error)) return;
        console.error("Failed to load meter sheet", error);
        setLoadError("โหลดตารางจดมิเตอร์ไม่สำเร็จ");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [monthYear, reloadKey]);

  const recordedCount = rooms.filter(isRecorded).length;

  const visibleRooms = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return rooms.filter((room) => {
      if (filter === "open" && isRecorded(room)) return false;
      if (filter === "done" && !isRecorded(room)) return false;
      if (!keyword) return true;
      return (
        String(room.house_number).toLowerCase().includes(keyword) ||
        String(room.tenant_name || "").toLowerCase().includes(keyword)
      );
    });
  }, [filter, query, rooms]);

  const readyRooms = rooms.filter((room) => canSubmit(room, drafts[room.room_id], monthYear));

  const updateDraft = (roomId: number, patch: Partial<Draft>) => {
    setDrafts((current) => {
      const existing = current[roomId] ?? {
        water: "",
        elec: "",
        prevWater: "0",
        prevElec: "0",
        overridePrev: false,
      };
      return {
        ...current,
        [roomId]: { ...existing, ...patch },
      };
    });
    setRowErrors((current) => {
      if (!current[roomId]) return current;
      const next = { ...current };
      delete next[roomId];
      return next;
    });
  };

  const applyResults = (results: SaveResult[]) => {
    const saved = results.filter((result) => result.ok);
    setRooms((current) =>
      current.map((room) => {
        const result = saved.find((item) => item.room_id === room.room_id);
        if (!result) return room;
        const updatesLatest =
          !room.latest_billed_month || monthYear >= room.latest_billed_month;
        return {
          ...room,
          reading_id: result.reading_id ?? room.reading_id,
          current_water: result.current_water ?? room.current_water,
          current_elec: result.current_elec ?? room.current_elec,
          prev_water: result.prev_water ?? room.prev_water,
          prev_elec: result.prev_elec ?? room.prev_elec,
          invoice_id: result.invoice_id ?? room.invoice_id,
          invoice_status: result.invoice_status ?? room.invoice_status,
          invoice_type: result.invoice_type ?? room.invoice_type,
          total_amount: result.total_amount ?? room.total_amount,
          cleaning_fee: result.cleaning_fee ?? room.cleaning_fee,
          damage_fee: result.damage_fee ?? room.damage_fee,
          partial_deposit: result.partial_deposit ?? room.partial_deposit,
          latest_billed_month: updatesLatest ? monthYear : room.latest_billed_month,
          latest_invoice_id: updatesLatest
            ? (result.invoice_id ?? room.latest_invoice_id)
            : room.latest_invoice_id,
          latest_invoice_status: updatesLatest
            ? (result.invoice_status ?? "pending")
            : room.latest_invoice_status,
        };
      }),
    );
    setDrafts((current) => {
      const next = { ...current };
      saved.forEach((result) => {
        next[result.room_id] = {
          water: String(result.current_water ?? ""),
          elec: String(result.current_elec ?? ""),
          prevWater: String(result.prev_water ?? 0),
          prevElec: String(result.prev_elec ?? 0),
          overridePrev: false,
        };
      });
      return next;
    });
    setRowErrors((current) => {
      const next = { ...current };
      results.forEach((result) => {
        if (result.ok) delete next[result.room_id];
        else next[result.room_id] = result.error || "บันทึกไม่สำเร็จ";
      });
      return next;
    });

    const failed = results.length - saved.length;
    if (failed === 0) {
      showAlert({
        message: saved.length === 1 ? "บันทึกค่ามิเตอร์สำเร็จ" : `บันทึกค่ามิเตอร์ ${saved.length} ห้องสำเร็จ`,
        type: "success",
      });
    } else {
      showAlert({
        message: `บันทึกสำเร็จ ${saved.length} ห้อง ไม่สำเร็จ ${failed} ห้อง`,
        type: "error",
      });
    }
  };

  const saveRooms = async (
    targets: SheetRoom[],
    extra?: (room: SheetRoom) => Record<string, unknown>,
    force = false,
  ) => {
    if (targets.length === 0) return;
    if (!force && needsMonthConfirm && !monthConfirmed) {
      setPendingSave({ targets, extra });
      return [];
    }
    const ids = targets.map((room) => room.room_id);
    setSavingIds((current) => [...current, ...ids]);
    if (targets.length > 1) setSavingAll(true);
    try {
      const response = await api.post<{ results: SaveResult[] }>("/billing/meter-sheet", {
        month_year: monthYear,
        entries: targets.flatMap((room) => {
          const draft = drafts[room.room_id];
          if (!draft) return [];
          return [
            {
              room_id: room.room_id,
              contract_id: room.contract_id,
              water_reading: Number(draft.water),
              elec_reading: Number(draft.elec),
              prev_water_reading: Number(draft.prevWater),
              prev_elec_reading: Number(draft.prevElec),
              ...extra?.(room),
            },
          ];
        }),
      });
      applyResults(response.data.results || []);
      return response.data.results || [];
    } catch (error) {
      console.error("Failed to save meter sheet", error);
      showAlert({ message: "บันทึกค่ามิเตอร์ไม่สำเร็จ", type: "error" });
      return [];
    } finally {
      setSavingIds((current) => current.filter((id) => !ids.includes(id)));
      setSavingAll(false);
    }
  };

  const focusField = (roomId: number, field: "water" | "elec") => {
    document.getElementById(`meter-${field}-${roomId}`)?.focus();
  };

  const stepMonth = (delta: number) => {
    if (!canShiftMonth(selectedYear, selectedMonth, delta)) return;
    const next = shiftMonth(selectedYear, selectedMonth, delta);
    setSelectedYear(next.year);
    setSelectedMonth(next.month);
  };

  const confirmMonthSave = () => {
    const job = pendingSave;
    setMonthConfirmed(true);
    setPendingSave(null);
    if (job) void saveRooms(job.targets, job.extra, true);
  };

  const shiftInvoice = async (invoiceId: number) => {
    setShiftingId(invoiceId);
    try {
      await api.post(`/billing/invoices/${invoiceId}/shift-back`);
      showAlert({ message: "ขยับบิลไปเดือนก่อนแล้ว", type: "success" });
      setReloadKey((current) => current + 1);
    } catch (error) {
      showAlert({
        message: apiErrorMessage(error, "ขยับบิลไม่สำเร็จ"),
        type: "error",
      });
    } finally {
      setShiftingId(null);
    }
  };

  const onWaterKeyDown = (roomId: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    focusField(roomId, "elec");
  };

  const onElecKeyDown = (roomId: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    const index = visibleRooms.findIndex((room) => room.room_id === roomId);
    const next = visibleRooms[index + 1];
    if (next) focusField(next.room_id, "water");
  };

  const openDialog = (room: SheetRoom, mode: DialogMode) => {
    const draft = drafts[room.room_id];
    const calc = draft ? rowCalculation(room, draft, monthYear) : null;
    if (!calc?.valid) {
      showAlert({ message: "กรอกเลขมิเตอร์น้ำและไฟให้ถูกต้องก่อน", type: "error" });
      return;
    }
    setDialogError(null);
    setDialog({
      mode,
      roomId: room.room_id,
      cleaning: String(room.cleaning_fee || ""),
      damage: String(room.damage_fee || ""),
      deposit: String(room.partial_deposit || ""),
    });
  };

  const dialogRoom = dialog ? rooms.find((room) => room.room_id === dialog.roomId) : undefined;
  const dialogDraft = dialog ? drafts[dialog.roomId] : undefined;
  const dialogCalc =
    dialog && dialogRoom && dialogDraft
      ? rowCalculation(dialogRoom, dialogDraft, monthYear, {
          isMoveOut: dialog.mode === "moveout",
          cleaningFee: Number(dialog.cleaning || 0),
          damageFee: Number(dialog.damage || 0),
          partialDeposit: Number(dialog.deposit || 0),
        })
      : null;

  const saveDialog = async () => {
    if (!dialog || !dialogRoom || !dialogCalc?.valid) return;
    if (dialog.mode === "deposit" && Number(dialog.deposit) <= 0) {
      setDialogError("กรุณากรอกจำนวนเงินค่ามัดจำที่มากกว่า 0");
      return;
    }
    const results = await saveRooms([dialogRoom], () =>
      dialog.mode === "moveout"
        ? {
            is_move_out: true,
            cleaning_fee: Number(dialog.cleaning || 0),
            damage_fee: Number(dialog.damage || 0),
          }
        : {
            is_move_out: false,
            deposit_amount: Number(dialog.deposit),
          },
    );
    if (results && results.length > 0 && results.every((result) => result.ok)) {
      setDialog(null);
    }
  };

  const offCycle = rooms.filter(
    (room) => room.latest_billed_month && room.latest_billed_month !== monthYear,
  );
  const offCycleGroups = groupOffCycle(offCycle);
  const singleOffCycleMonth = offCycleGroups.length === 1 ? offCycleGroups[0]?.[0] : null;

  return (
    <div className="font-sans min-w-0 overflow-x-hidden pb-28">
      <PageHeader
        title="จดมิเตอร์"
        description="กรอกเลขทั้งเดือนในหน้าเดียว ยอดคำนวณทันที"
      />

      <div className="sticky top-0 z-sticky -mx-4 mb-4 border-b border-border bg-white px-4 py-3 md:-mx-6 md:px-6 lg:-mx-8 lg:px-8">
        <div className="flex items-center justify-between gap-3">
          <Button
            variant="secondary"
            size="sm"
            disabled={!canShiftMonth(selectedYear, selectedMonth, -1)}
            onClick={() => stepMonth(-1)}
          >
            เดือนก่อน
          </Button>
          <div className="min-w-0 text-center">
            <p className="text-xs text-muted">กำลังออกบิลเดือน</p>
            <h2 className="truncate text-lg font-semibold text-ink">{monthLabel}</h2>
          </div>
          <Button
            variant="secondary"
            size="sm"
            disabled={!canShiftMonth(selectedYear, selectedMonth, 1)}
            onClick={() => stepMonth(1)}
          >
            เดือนถัดไป
          </Button>
        </div>
      </div>

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="w-full lg:max-w-sm">
          <Input
            label="ค้นหา"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="บ้านเลขที่หรือชื่อผู้เช่า"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FilterButton active={filter === "all"} onClick={() => setFilter("all")}>
            ทั้งหมด {rooms.length}
          </FilterButton>
          <FilterButton active={filter === "open"} onClick={() => setFilter("open")}>
            ยังไม่จด {rooms.length - recordedCount}
          </FilterButton>
          <FilterButton active={filter === "done"} onClick={() => setFilter("done")}>
            จดแล้ว {recordedCount}
          </FilterButton>
        </div>
      </div>

      {needsMonthConfirm && !monthConfirmed && (
        <div className="mb-4 rounded-lg border border-warning/30 bg-warning-light px-4 py-3 text-sm text-ink">
          <p className="font-semibold">เดือนนี้ยังไม่ใช่รอบออกบิลปกติ</p>
          <p className="mt-1">
            เดือนก่อนยังมี {previousOpenCount} ห้องที่ยังไม่ออกใบ การบันทึกเดือน
            {monthName(selectedMonth)} ต้องยืนยันก่อน
          </p>
          <div className="mt-3">
            <Button size="sm" variant="secondary" onClick={() => setMonthConfirmed(true)}>
              ออกบิลเดือนนี้ต่อ
            </Button>
          </div>
        </div>
      )}

      {offCycle.length > 0 && (
        <section className="mb-4 rounded-lg border border-warning/30 bg-warning-light px-4 py-3">
          <h2 className="text-sm font-semibold text-ink">บิลล่าสุดไม่ตรงกับเดือนที่กำลังเปิด</h2>
          <p className="mt-1 text-sm text-ink">
            {singleOffCycleMonth ? (
              <>
                กำลังเปิด {monthLabel} แต่บิลล่าสุดของ {offCycle.length} หลังคือ{" "}
                {formatLongMonth(singleOffCycleMonth)}
              </>
            ) : (
              <>
                กำลังเปิด {monthLabel} แต่บิลล่าสุดของ {offCycle.length} หลังอยู่คนละเดือน
              </>
            )}
          </p>
          <ul className="mt-3 flex flex-col gap-2">
            {offCycleGroups.map(([latestMonth, houses]) => (
              <li key={latestMonth} className="flex flex-wrap items-center gap-2">
                {!singleOffCycleMonth && (
                  <span className="text-xs font-medium text-warning">
                    {formatLongMonth(latestMonth)}
                  </span>
                )}
                {houses.map((room) => (
                  <span
                    key={room.room_id}
                    title={room.house_number}
                    className="rounded-full border border-warning/30 bg-white px-2.5 py-1 text-xs font-medium text-ink"
                  >
                    บ้าน {shortHouseLabel(room.house_number)}
                  </span>
                ))}
              </li>
            ))}
          </ul>
        </section>
      )}

      {loading ? (
        <p className="py-16 text-center text-sm text-muted">กำลังโหลดตารางจดมิเตอร์...</p>
      ) : loadError ? (
        <EmptyState title="โหลดข้อมูลไม่สำเร็จ" description={loadError} />
      ) : rooms.length === 0 ? (
        <EmptyState
          title="ไม่มีห้องที่ต้องจด"
          description="เดือนนี้ยังไม่มีห้องที่มีสัญญาเช่าใช้งานอยู่"
        />
      ) : visibleRooms.length === 0 ? (
        <EmptyState title="ไม่พบห้อง" description="ลองเปลี่ยนคำค้นหาหรือตัวกรอง" />
      ) : (
        <div className="flex flex-col gap-3">
          {visibleRooms.map((room) => {
            const draft = drafts[room.room_id];
            if (!draft) return null;
            const locked = isLocked(room);
            const calc = rowCalculation(room, draft, monthYear);
            const invalid = Boolean(calc && !calc.valid);
            const message = rowErrors[room.room_id] || (calc && !calc.valid ? calc.error : "");
            const move = shiftTarget(room, monthYear);
            return (
              <article
                key={room.room_id}
                className="min-w-0 overflow-hidden rounded-lg border border-border bg-white p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold text-ink">{room.house_number}</h3>
                    <p className="truncate text-sm text-muted">{room.tenant_name || "ไม่มีชื่อผู้เช่า"}</p>
                  </div>
                  <div className="flex flex-wrap justify-end gap-1.5">
                    {statusBadge(room)}
                    <Badge
                      variant={
                        room.latest_billed_month && room.latest_billed_month !== monthYear
                          ? "warning"
                          : "neutral"
                      }
                      showIcon={false}
                    >
                      {room.latest_billed_month
                        ? `บิลล่าสุด ${formatShortMonth(room.latest_billed_month)}`
                        : "ยังไม่มีบิล"}
                    </Badge>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-[2.75rem_minmax(0,1fr)_minmax(0,1.15fr)] items-center gap-x-2 gap-y-2 md:grid-cols-[4.5rem_6.5rem_minmax(8rem,1fr)_5.5rem_7rem] md:gap-x-3">
                  <span className="hidden md:block" />
                  <span className="hidden text-right text-xs font-medium text-muted md:block">ครั้งก่อน</span>
                  <span className="hidden text-xs font-medium text-muted md:block">ครั้งนี้</span>
                  <span className="hidden text-right text-xs font-medium text-muted md:block">หน่วย</span>
                  <span className="hidden text-right text-xs font-medium text-muted md:block">บาท</span>
                  <MeterLine
                    label="น้ำ"
                    prevId={`meter-prev-water-${room.room_id}`}
                    currentId={`meter-water-${room.room_id}`}
                    prev={draft.prevWater}
                    current={draft.water}
                    locked={locked}
                    override={draft.overridePrev}
                    invalid={invalid}
                    usage={calc?.valid ? calc.waterUsage : null}
                    cost={calc?.valid ? calc.waterCost : null}
                    onPrev={(value) => updateDraft(room.room_id, { prevWater: value })}
                    onCurrent={(value) => updateDraft(room.room_id, { water: value })}
                    onCurrentKeyDown={(event) => onWaterKeyDown(room.room_id, event)}
                  />
                  <MeterLine
                    label="ไฟ"
                    prevId={`meter-prev-elec-${room.room_id}`}
                    currentId={`meter-elec-${room.room_id}`}
                    prev={draft.prevElec}
                    current={draft.elec}
                    locked={locked}
                    override={draft.overridePrev}
                    invalid={invalid}
                    usage={calc?.valid ? calc.elecUsage : null}
                    cost={calc?.valid ? calc.elecCost : null}
                    onPrev={(value) => updateDraft(room.room_id, { prevElec: value })}
                    onCurrent={(value) => updateDraft(room.room_id, { elec: value })}
                    onCurrentKeyDown={(event) => onElecKeyDown(room.room_id, event)}
                  />
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4 text-sm">
                  <div>
                    <p className="text-xs text-muted">ค่าเช่า</p>
                    <p className="font-mono font-medium text-ink tabular-nums">
                      {calc?.valid ? `${formatBaht(calc.rent)} บาท` : "—"}
                    </p>
                    {calc?.valid && calc.prorate && (
                      <p className="text-xs text-muted">
                        เริ่มวันที่ {calc.prorate.startDay} คิด {calc.prorate.daysStayed} วัน
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted">ยอดรวม</p>
                    <p className="font-mono text-base font-semibold text-ink tabular-nums">
                      {calc?.valid ? `${formatBaht(calc.total)} บาท` : "—"}
                    </p>
                  </div>
                </div>

                {message && <p className="mt-2 text-xs text-error">{message}</p>}

                <div className="mt-4 grid grid-cols-2 gap-2 border-t border-border pt-4 md:flex md:flex-wrap">
                  {!locked && (
                    <>
                      <Button
                        className="col-span-2 w-full md:col-span-1 md:w-auto"
                        size="sm"
                        disabled={!canSubmit(room, draft, monthYear)}
                        isLoading={savingIds.includes(room.room_id)}
                        onClick={() => saveRooms([room])}
                      >
                        บันทึกบิลเดือนนี้
                      </Button>
                      <Button
                        className="w-full md:w-auto"
                        size="sm"
                        variant="secondary"
                        onClick={() => openDialog(room, "moveout")}
                      >
                        แจ้งย้ายออก
                      </Button>
                      {room.invoice_type !== "move_out" && (
                        <Button
                          className="w-full md:w-auto"
                          size="sm"
                          variant="secondary"
                          onClick={() => openDialog(room, "deposit")}
                        >
                          เพิ่มมัดจำ
                        </Button>
                      )}
                      <Button
                        className="col-span-2 w-full md:col-span-1 md:w-auto"
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          updateDraft(room.room_id, {
                            overridePrev: !draft.overridePrev,
                            prevWater: String(room.prev_water ?? 0),
                            prevElec: String(room.prev_elec ?? 0),
                          })
                        }
                      >
                        {draft.overridePrev ? "ใช้เลขเดิม" : "แก้เลขครั้งก่อน"}
                      </Button>
                    </>
                  )}
                  {move && (
                    <Button
                      className="col-span-2 w-full md:col-span-1 md:w-auto"
                      size="sm"
                      variant="secondary"
                      isLoading={shiftingId === move.invoiceId}
                      onClick={() => shiftInvoice(move.invoiceId)}
                    >
                      {move.label}
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div className="fixed inset-x-0 bottom-[calc(var(--mobile-bottom-bar-height)+var(--mobile-safe-area-bottom))] z-sticky flex items-center justify-between gap-3 border-t border-border bg-white px-4 py-3 lg:bottom-0">
        <div>
          <p className="text-xs text-muted">ยังไม่จด</p>
          <p className="font-semibold text-ink tabular-nums">
            {rooms.length - recordedCount} / {rooms.length} ห้อง
          </p>
        </div>
        <Button
          disabled={readyRooms.length === 0 || savingAll}
          isLoading={savingAll}
          onClick={() => saveRooms(readyRooms)}
        >
          บันทึกบิลเดือนนี้ ({readyRooms.length})
        </Button>
      </div>

      <Dialog
        isOpen={Boolean(pendingSave)}
        onClose={() => setPendingSave(null)}
        title={`ยืนยันออกบิลเดือน${monthName(selectedMonth)}`}
        size="md"
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-ink">
            เดือนก่อนยังมี {previousOpenCount} ห้องที่ยังไม่ออกใบ ต้องการออกบิลเดือน
            {monthName(selectedMonth)} จริงหรือไม่
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setPendingSave(null)}>
              ยกเลิก
            </Button>
            <Button onClick={confirmMonthSave}>ยืนยันออกบิลเดือนนี้</Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        isOpen={Boolean(dialog && dialogRoom)}
        onClose={() => setDialog(null)}
        title={
          dialog?.mode === "moveout"
            ? `แจ้งย้ายออก · ${dialogRoom?.house_number || ""}`
            : `เก็บมัดจำเพิ่ม · ${dialogRoom?.house_number || ""}`
        }
        size="md"
      >
        {dialog && dialogRoom && dialogCalc && (
          <div className="flex flex-col gap-4">
            {dialog.mode === "moveout" ? (
              <>
                <Input
                  label="ค่าทำความสะอาด"
                  inputMode="decimal"
                  value={dialog.cleaning}
                  onChange={(event) => {
                    const value = sanitizeReading(event.target.value);
                    if (value != null) setDialog({ ...dialog, cleaning: value });
                  }}
                />
                <Input
                  label="ค่าความเสียหาย"
                  inputMode="decimal"
                  value={dialog.damage}
                  onChange={(event) => {
                    const value = sanitizeReading(event.target.value);
                    if (value != null) setDialog({ ...dialog, damage: value });
                  }}
                />
                <div className="flex flex-col gap-1 rounded-md bg-surface px-3 py-3 text-sm">
                  <RowLine label="เงินประกัน" value={formatBaht(dialogCalc.deposit)} />
                  <RowLine
                    label="ค่าน้ำ+ไฟ"
                    value={formatBaht(dialogCalc.waterCost + dialogCalc.elecCost)}
                  />
                  <RowLine label="เหลือคืน" value={formatBaht(dialogCalc.refund || 0)} emphasis />
                  {dialogCalc.refund != null && dialogCalc.refund < 0 && (
                    <p className="text-xs text-error">
                      ผู้เช่าต้องจ่ายเพิ่ม {formatBaht(Math.abs(dialogCalc.refund))} บาท
                    </p>
                  )}
                </div>
              </>
            ) : (
              <>
                <Input
                  label="จำนวนเงินมัดจำเพิ่ม"
                  inputMode="decimal"
                  value={dialog.deposit}
                  onChange={(event) => {
                    const value = sanitizeReading(event.target.value);
                    if (value != null) setDialog({ ...dialog, deposit: value });
                  }}
                  error={dialogError || undefined}
                />
                <div className="rounded-md bg-surface px-3 py-3 text-sm">
                  <RowLine label="ยอดรวมหลังบวกมัดจำ" value={formatBaht(dialogCalc.total)} emphasis />
                </div>
              </>
            )}
            {dialogError && dialog.mode === "moveout" && (
              <p className="text-xs text-error">{dialogError}</p>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setDialog(null)}>
                ยกเลิก
              </Button>
              <Button
                isLoading={savingIds.includes(dialog.roomId)}
                disabled={!dialogCalc.valid}
                onClick={saveDialog}
              >
                บันทึกบิลเดือนนี้
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
};

function FilterButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-h-11 rounded-full border px-3 text-sm font-medium ${
        active ? "border-primary bg-primary text-white" : "border-border bg-white text-ink"
      }`}
    >
      {children}
    </button>
  );
}

function MeterLine({
  label,
  prevId,
  currentId,
  prev,
  current,
  locked,
  override,
  invalid,
  usage,
  cost,
  onPrev,
  onCurrent,
  onCurrentKeyDown,
}: {
  label: string;
  prevId: string;
  currentId: string;
  prev: string;
  current: string;
  locked: boolean;
  override: boolean;
  invalid: boolean;
  usage: number | null;
  cost: number | null;
  onPrev: (value: string) => void;
  onCurrent: (value: string) => void;
  onCurrentKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => void;
}) {
  const summary =
    usage == null || cost == null ? "—" : `${usage} หน่วย · ${formatBaht(cost)} บาท`;
  return (
    <>
      <span className="text-sm font-semibold text-ink">{label}</span>
      {override ? (
        <input
          id={prevId}
          aria-label={`${label}ครั้งก่อน`}
          inputMode="decimal"
          value={prev}
          disabled={locked}
          className={readingInputClass}
          onChange={(event) => {
            const value = sanitizeReading(event.target.value);
            if (value != null) onPrev(value);
          }}
        />
      ) : (
        <span className="text-right font-mono text-sm text-muted tabular-nums">{prev || "0"}</span>
      )}
      <input
        id={currentId}
        aria-label={`${label}ครั้งนี้`}
        inputMode="decimal"
        value={current}
        disabled={locked}
        aria-invalid={invalid}
        className={readingInputClass}
        onChange={(event) => {
          const value = sanitizeReading(event.target.value);
          if (value != null) onCurrent(value);
        }}
        onKeyDown={onCurrentKeyDown}
      />
      <span className="col-span-3 text-right font-mono text-xs text-muted tabular-nums md:col-span-1 md:text-sm">
        <span className="md:hidden">{summary}</span>
        <span className="hidden md:inline">{usage == null ? "—" : usage}</span>
      </span>
      <span className="hidden text-right font-mono text-sm text-ink tabular-nums md:block">
        {cost == null ? "—" : formatBaht(cost)}
      </span>
    </>
  );
}

function RowLine({
  label,
  value,
  emphasis = false,
}: {
  label: string;
  value: string;
  emphasis?: boolean;
}) {
  return (
    <div className={`flex justify-between gap-3 ${emphasis ? "font-semibold text-ink" : ""}`}>
      <span>{label}</span>
      <span className="font-mono tabular-nums">{value}</span>
    </div>
  );
}

export default MeterReadingForm;
