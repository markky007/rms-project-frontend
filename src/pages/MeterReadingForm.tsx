import React, { useEffect, useId, useMemo, useState } from "react";
import axios from "axios";
import {
  Check, CheckCircle2, CircleDashed, ClipboardPaste, Droplets, Ellipsis, LogOut,
  Pencil, Undo2, Wallet, Zap,
} from "lucide-react";
import PasteReadingsDialog, { type FilledReading } from "../components/meter/PasteReadingsDialog";
import { shortHouseLabel } from "../utils/meterText";
import api from "../services/api";
import { loadSheet, saveSheet, type SaveResult, type SheetRoom } from "../services/meterSheet";
import { useAlert } from "../hooks/useAlert";
import PageHeader from "../components/patterns/PageHeader";
import EmptyState from "../components/patterns/EmptyState";
import Button from "../components/primitives/Button";
import Input from "../components/primitives/Input";
import Badge from "../components/primitives/Badge";
import { LoadingStatus, Repeat, Sk } from "../components/primitives/Skeleton";
import Dialog from "../components/composites/Dialog";
import { calculateMeterBill, formatBaht, roundMoney, type MeterCalcResult } from "../utils/meterCalc";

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

interface RowDialogState {
  mode: DialogMode;
  roomId: number;
  cleaning: string;
  damage: string;
  deposit: string;
}

// 16px text keeps iOS from zooming on focus; scroll margin clears the sticky bars.
const readingInputClass =
  "w-full min-w-0 min-h-11 scroll-my-40 bg-white text-ink border rounded-md px-2.5 py-2 font-mono text-base placeholder:font-sans placeholder:text-muted tabular-nums focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:bg-surface disabled:text-muted";

const draftKey = (monthYear: string) => `meterDrafts:${monthYear}`;

// Typed readings survive reloads, month switches and session expiry until they are saved.
function readStoredDrafts(monthYear: string): Record<number, { water: string; elec: string }> {
  try {
    return JSON.parse(localStorage.getItem(draftKey(monthYear)) || "{}");
  } catch {
    return {};
  }
}

function storeDraft(monthYear: string, contractId: number, value: { water: string; elec: string } | null) {
  const stored = readStoredDrafts(monthYear);
  if (value && (value.water || value.elec)) stored[contractId] = value;
  else delete stored[contractId];
  localStorage.setItem(draftKey(monthYear), JSON.stringify(stored));
}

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
  const [variant, Icon, text] = !isRecorded(room)
    ? (["neutral", CircleDashed, "ยังไม่จด"] as const)
    : room.invoice_type === "move_out"
      ? (["info", LogOut, "แจ้งออก"] as const)
      : room.invoice_status === "paid"
        ? (["success", Wallet, "ชำระแล้ว"] as const)
        : room.invoice_status === "overdue"
          ? (["warning", CircleDashed, "เกินกำหนด"] as const)
          : room.invoice_status === "cancelled"
            ? (["error", CircleDashed, "ยกเลิก"] as const)
            : (["success", CheckCircle2, "จดแล้ว"] as const);
  return (
    <Badge variant={variant} showIcon={false} className="shrink-0 !px-2 !py-0.5">
      <Icon aria-hidden="true" className="h-3.5 w-3.5" />
      {text}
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
  const [restoredCount, setRestoredCount] = useState(0);
  const [canShift, setCanShift] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [moreRoomId, setMoreRoomId] = useState<number | null>(null);

  const monthYear = `${selectedYear}-${selectedMonth}`;
  const monthLabel = `${monthName(selectedMonth)} ${Number(selectedYear) + 543}`;
  const needsMonthConfirm =
    monthYear === calendarMonthYear() && previousOpenCount > 0;
  const previous = shiftMonth(selectedYear, selectedMonth, -1);
  const previousMonthYear = `${previous.year}-${previous.month}`;
  // A latest bill from last month is the normal state when starting a new round.
  const isOffCycle = (room: SheetRoom) =>
    Boolean(room.latest_billed_month) &&
    room.latest_billed_month !== monthYear &&
    room.latest_billed_month !== previousMonthYear;

  useEffect(() => {
    setMonthConfirmed(false);
    setPendingSave(null);
  }, [monthYear]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError(null);

    loadSheet(monthYear, controller.signal)
      .then((sheet) => {
        const nextRooms = sheet.rooms;
        setRooms(nextRooms);
        setCanShift(sheet.canShift);
        setPreviousOpenCount(sheet.previous_open_count);
        const stored = readStoredDrafts(monthYear);
        let restored = 0;
        setDrafts(
          Object.fromEntries(
            nextRooms.map((room) => {
              const saved = isRecorded(room) ? undefined : stored[room.contract_id];
              if (saved) restored += 1;
              return [room.room_id, { ...draftFromRoom(room), ...saved }];
            }),
          ),
        );
        setRestoredCount(restored);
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
    const room = rooms.find((item) => item.room_id === roomId);
    const draft = drafts[roomId];
    if (room && draft && !isRecorded(room)) {
      const next = { ...draft, ...patch };
      storeDraft(monthYear, room.contract_id, { water: next.water, elec: next.elec });
    }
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

  const fillPasted = (readings: FilledReading[]) => {
    readings.forEach(({ roomId, elec, water }) => updateDraft(roomId, { elec, water }));
    setQuery("");
    setFilter("all");
    setPasteOpen(false);
    showAlert({
      message: `เติมเลข ${readings.length} บ้านแล้ว ตรวจให้ครบก่อนกดบันทึก`,
      type: "success",
    });
  };

  const applyResults = (results: SaveResult[]) => {
    const saved = results.filter((result) => result.ok);
    saved.forEach((result) => {
      const room = rooms.find((item) => item.room_id === result.room_id);
      if (room) storeDraft(monthYear, room.contract_id, null);
    });
    setRestoredCount(0);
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
      const entries = targets.flatMap((room) => {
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
      });
      const results = await saveSheet(monthYear, entries, targets);
      applyResults(results);
      return results;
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
    const input = document.getElementById(`meter-${field}-${roomId}`);
    input?.focus({ preventScroll: true });
    input?.scrollIntoView({ block: "center" });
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

  const onElecKeyDown = (roomId: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    focusField(roomId, "water");
  };

  const onWaterKeyDown = (roomId: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    const index = visibleRooms.findIndex((room) => room.room_id === roomId);
    const next = visibleRooms.slice(index + 1).find((room) => !isLocked(room));
    if (next) focusField(next.room_id, "elec");
    else {
      event.currentTarget.blur();
      document.getElementById("meter-save-all")?.focus();
    }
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

  const offCycle = rooms.filter(isOffCycle);
  const offCycleGroups = groupOffCycle(offCycle);
  const singleOffCycleMonth = offCycleGroups.length === 1 ? offCycleGroups[0]?.[0] : null;

  return (
    <div className="font-sans min-w-0 overflow-x-clip pb-28 lg:pb-0">
      <div className="max-lg:sr-only">
        <PageHeader
          title="จดมิเตอร์"
          description="กรอกเลขทั้งเดือนในหน้าเดียว ยอดคำนวณทันที"
        />
      </div>

      <div className="sticky top-0 z-sticky -mx-4 mb-4 border-b border-border bg-white px-4 py-3 md:-mx-6 md:px-6 lg:-mx-8 lg:px-8">
        <div className="flex items-center justify-between gap-3">
          <Button
            variant="secondary"
            size="sm"
            disabled={savingIds.length > 0 || !canShiftMonth(selectedYear, selectedMonth, -1)}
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
            disabled={savingIds.length > 0 || !canShiftMonth(selectedYear, selectedMonth, 1)}
            onClick={() => stepMonth(1)}
          >
            เดือนถัดไป
          </Button>
        </div>
      </div>

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex w-full items-center gap-2 lg:max-w-md">
          <Input
            aria-label="ค้นหาบ้านเลขที่หรือชื่อผู้เช่า"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="บ้านเลขที่หรือชื่อผู้เช่า"
          />
          <Button
            variant="secondary"
            className="shrink-0 gap-2 max-lg:!px-4"
            disabled={loading || Boolean(loadError) || rooms.length === 0}
            onClick={() => setPasteOpen(true)}
          >
            <ClipboardPaste aria-hidden="true" className="h-4 w-4" />
            วางเลข
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FilterButton active={filter === "all"} onClick={() => setFilter("all")}>
            ทั้งหมด {loading ? <Sk>0</Sk> : rooms.length}
          </FilterButton>
          <FilterButton active={filter === "open"} onClick={() => setFilter("open")}>
            ยังไม่จด {loading ? <Sk>0</Sk> : rooms.length - recordedCount}
          </FilterButton>
          <FilterButton active={filter === "done"} onClick={() => setFilter("done")}>
            จดแล้ว {loading ? <Sk>0</Sk> : recordedCount}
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

      {restoredCount > 0 && !loading && (
        <p role="status" className="mb-3 text-sm text-muted">
          เติมเลขที่กรอกค้างไว้ {restoredCount} ห้องให้แล้ว ยังไม่ได้บันทึก
        </p>
      )}

      {loading ? (
        <div className="grid grid-cols-1 items-start gap-2 md:grid-cols-2 2xl:grid-cols-3">
          <LoadingStatus label="กำลังโหลดตารางจดมิเตอร์" />
          <Repeat times={6}>
            <MeterCardSkeleton />
          </Repeat>
        </div>
      ) : loadError ? (
        <EmptyState
          title="โหลดข้อมูลไม่สำเร็จ"
          description={loadError}
          action={
            <Button variant="secondary" onClick={() => setReloadKey((current) => current + 1)}>
              ลองใหม่
            </Button>
          }
        />
      ) : rooms.length === 0 ? (
        <EmptyState
          title="ไม่มีห้องที่ต้องจด"
          description="เดือนนี้ยังไม่มีห้องที่มีสัญญาเช่าใช้งานอยู่"
        />
      ) : visibleRooms.length === 0 ? (
        <EmptyState title="ไม่พบห้อง" description="ลองเปลี่ยนคำค้นหาหรือตัวกรอง" />
      ) : (
        <div className="grid grid-cols-1 items-start gap-2 md:grid-cols-2 2xl:grid-cols-3">
          {visibleRooms.map((room) => {
            const draft = drafts[room.room_id];
            if (!draft) return null;
            const locked = isLocked(room);
            const calc = rowCalculation(room, draft, monthYear);
            const move = canShift ? shiftTarget(room, monthYear) : null;
            const moreOpen = moreRoomId === room.room_id;
            return (
              <article
                key={room.room_id}
                aria-label={room.house_number}
                className="min-w-0 rounded-lg border border-border bg-white p-3"
              >
                <div className="flex items-center gap-2">
                  <h3 className="shrink-0 text-sm font-semibold text-ink">{room.house_number}</h3>
                  <p className="min-w-0 flex-1 truncate text-xs text-muted">
                    {room.tenant_name || "ไม่มีชื่อผู้เช่า"}
                  </p>
                  {statusBadge(room)}
                </div>
                {isOffCycle(room) && (
                  <p className="mt-1 text-xs text-warning">
                    บิลล่าสุด {formatShortMonth(room.latest_billed_month!)}
                  </p>
                )}

                <div className="mt-2 grid grid-cols-2 gap-2">
                  {(["elec", "water"] as const).map((field) => (
                    <MeterField
                      key={field}
                      label={field === "water" ? "น้ำ" : "ไฟ"}
                      Icon={field === "water" ? Droplets : Zap}
                      room={room.house_number}
                      prevId={`meter-prev-${field}-${room.room_id}`}
                      currentId={`meter-${field}-${room.room_id}`}
                      prev={field === "water" ? draft.prevWater : draft.prevElec}
                      current={draft[field]}
                      rate={field === "water" ? room.water_rate : room.elec_rate}
                      locked={locked}
                      override={draft.overridePrev}
                      onPrev={(value) =>
                        updateDraft(room.room_id, field === "water" ? { prevWater: value } : { prevElec: value })
                      }
                      onCurrent={(value) => updateDraft(room.room_id, { [field]: value })}
                      onCurrentKeyDown={(event) =>
                        field === "water"
                          ? onWaterKeyDown(room.room_id, event)
                          : onElecKeyDown(room.room_id, event)
                      }
                    />
                  ))}
                </div>

                {rowErrors[room.room_id] && (
                  <p role="alert" className="mt-1 text-xs text-error">{rowErrors[room.room_id]}</p>
                )}

                <div className="mt-2 flex items-center gap-2 border-t border-border pt-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-base font-semibold text-ink tabular-nums">
                      {calc?.valid ? `${formatBaht(calc.total)} บาท` : "—"}
                    </p>
                    <p className="truncate text-xs text-muted">
                      {calc?.valid
                        ? `รวมค่าเช่า ${formatBaht(calc.rent)}${calc.prorate ? ` (${calc.prorate.daysStayed} วัน)` : ""}`
                        : "ยอดรวม"}
                    </p>
                  </div>
                  {!locked && (
                    <Button
                      className="shrink-0 gap-1.5 max-lg:min-h-11"
                      size="sm"
                      aria-label={`บันทึกบิลเดือนนี้ ${room.house_number}`}
                      disabled={!canSubmit(room, draft, monthYear)}
                      isLoading={savingIds.includes(room.room_id)}
                      onClick={() => saveRooms([room])}
                    >
                      <Check aria-hidden="true" className="h-4 w-4" />
                      บันทึก
                    </Button>
                  )}
                  {(!locked || move) && (
                    <Button
                      className="shrink-0 max-lg:min-h-11 max-lg:min-w-11"
                      size="sm"
                      variant="secondary"
                      aria-label={`ตัวเลือกเพิ่มเติม ${room.house_number}`}
                      title="ตัวเลือกเพิ่มเติม"
                      aria-expanded={moreOpen}
                      onClick={() => setMoreRoomId(moreOpen ? null : room.room_id)}
                    >
                      <Ellipsis aria-hidden="true" className="h-4 w-4" />
                    </Button>
                  )}
                </div>

                {moreOpen && (
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {!locked && (
                      <>
                        <Button
                          className="gap-1.5 max-lg:min-h-11"
                          size="sm"
                          variant="secondary"
                          onClick={() => openDialog(room, "moveout")}
                        >
                          <LogOut aria-hidden="true" className="h-4 w-4" />
                          แจ้งย้ายออก
                        </Button>
                        {room.invoice_type !== "move_out" && (
                          <Button
                            className="gap-1.5 max-lg:min-h-11"
                            size="sm"
                            variant="secondary"
                            onClick={() => openDialog(room, "deposit")}
                          >
                            <Wallet aria-hidden="true" className="h-4 w-4" />
                            เพิ่มมัดจำ
                          </Button>
                        )}
                        <Button
                          className="gap-1.5 max-lg:min-h-11"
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
                          <Pencil aria-hidden="true" className="h-4 w-4" />
                          {draft.overridePrev ? "ใช้เลขเดิม" : "แก้เลขครั้งก่อน"}
                        </Button>
                      </>
                    )}
                    {move && (
                      <Button
                        className="gap-1.5 max-lg:min-h-11"
                        size="sm"
                        variant="secondary"
                        isLoading={shiftingId === move.invoiceId}
                        onClick={() => shiftInvoice(move.invoiceId)}
                      >
                        <Undo2 aria-hidden="true" className="h-4 w-4" />
                        {move.label}
                      </Button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <div className="fixed inset-x-0 bottom-[calc(var(--mobile-bottom-bar-height)+var(--mobile-safe-area-bottom))] z-sticky flex items-center justify-between gap-3 border-t border-border bg-white px-4 py-3 lg:sticky lg:bottom-0">
        <div>
          <p className="text-xs text-muted">ยังไม่จด</p>
          <p className="font-semibold text-ink tabular-nums">
            {rooms.length - recordedCount} / {rooms.length} ห้อง
          </p>
        </div>
        <Button
          id="meter-save-all"
          disabled={loading || Boolean(loadError) || readyRooms.length === 0 || savingAll}
          isLoading={savingAll}
          onClick={() => saveRooms(readyRooms)}
        >
          บันทึกบิลเดือนนี้ ({readyRooms.length})
        </Button>
      </div>

      <PasteReadingsDialog
        isOpen={pasteOpen}
        onClose={() => setPasteOpen(false)}
        rooms={rooms}
        monthLabel={monthLabel}
        onFill={fillPasted}
      />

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

function MeterField({
  label,
  Icon,
  room,
  prevId,
  currentId,
  prev,
  current,
  rate,
  locked,
  override,
  onPrev,
  onCurrent,
  onCurrentKeyDown,
}: {
  label: string;
  Icon: React.ElementType;
  room: string;
  prevId: string;
  currentId: string;
  prev: string;
  current: string;
  rate: number;
  locked: boolean;
  override: boolean;
  onPrev: (value: string) => void;
  onCurrent: (value: string) => void;
  onCurrentKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => void;
}) {
  const [typing, setTyping] = useState(false);
  const errorId = useId();
  const difference = current === "" ? NaN : roundMoney(Number(current) - Number(prev || 0));
  const usage = difference >= 0 ? difference : null;
  // A half-typed number is often below the previous one, so wait for blur.
  const tooLow = difference < 0 && !typing;
  return (
    <div className="min-w-0">
      <div className="mb-1 flex items-center justify-between gap-1 text-xs">
        <label htmlFor={currentId} className="flex items-center gap-1 font-semibold text-ink">
          <Icon aria-hidden="true" className="h-3.5 w-3.5 text-muted" />
          {label}
        </label>
      </div>
      {/* Same font and left edge as the input below, so the digits line up. */}
      {!override && (
        <p className="mb-1 flex items-center justify-between gap-1 rounded-md border border-transparent bg-surface px-2.5 py-1.5">
          <span className="font-mono text-base tabular-nums text-ink">{prev || "0"}</span>
          <span className="text-xs text-muted">เดิม</span>
        </p>
      )}
      {override && (
        <input
          id={prevId}
          aria-label={`${label}ครั้งก่อน ${room}`}
          inputMode="decimal"
          value={prev}
          disabled={locked}
          className={`${readingInputClass} mb-1 border-border`}
          onChange={(event) => {
            const value = sanitizeReading(event.target.value);
            if (value != null) onPrev(value);
          }}
        />
      )}
      <input
        id={currentId}
        aria-label={`${label}ครั้งนี้ ${room}`}
        aria-invalid={tooLow}
        aria-describedby={tooLow ? errorId : undefined}
        inputMode="decimal"
        enterKeyHint="next"
        autoComplete="off"
        placeholder="ครั้งนี้"
        value={current}
        disabled={locked}
        className={`${readingInputClass} ${tooLow ? "border-error" : "border-border"}`}
        onFocus={(event) => {
          setTyping(true);
          event.target.select();
        }}
        onBlur={() => setTyping(false)}
        onChange={(event) => {
          const value = sanitizeReading(event.target.value);
          if (value != null) onCurrent(value);
        }}
        onKeyDown={onCurrentKeyDown}
      />
      <p id={errorId} className={`mt-0.5 min-h-4 text-xs tabular-nums ${tooLow ? "text-error" : "text-muted"}`}>
        {tooLow
          ? "น้อยกว่าครั้งก่อน"
          : usage == null
            ? ""
            : `${usage} หน่วย · ${formatBaht(roundMoney(usage * Number(rate)))}`}
      </p>
    </div>
  );
}

function MeterCardSkeleton() {
  return (
    <div aria-hidden="true" className="sk-item min-w-0 rounded-lg border border-border bg-white p-3">
      <div className="flex items-center justify-between gap-2">
        <Sk className="text-sm font-semibold">บ้านหลังที่ 1</Sk>
        <Sk className="inline-flex rounded-full border px-3 py-1 text-xs font-medium">ยังไม่จด</Sk>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Repeat times={2}>
          <div className="min-w-0">
            <div className="mb-1 text-xs">
              <Sk>ไฟ</Sk>
            </div>
            <div className="skeleton mb-1 rounded-md border px-2.5 py-1.5 text-base">0</div>
            <div className={`${readingInputClass} skeleton`}>0</div>
            <p className="mt-0.5 min-h-4 text-xs" />
          </div>
        </Repeat>
      </div>
      <div className="mt-2 flex items-center gap-2 border-t border-border pt-2">
        <div className="min-w-0 flex-1">
          <p className="text-base">
            <Sk>0,000 บาท</Sk>
          </p>
          <p className="text-xs">
            <Sk>ยอดรวม</Sk>
          </p>
        </div>
        <Sk className="inline-flex items-center rounded-md px-4 py-2 text-sm max-lg:min-h-11">บันทึก</Sk>
      </div>
    </div>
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
