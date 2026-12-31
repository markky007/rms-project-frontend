import React, { useState } from "react";
import { Droplets, Zap } from "lucide-react";
import Dialog from "../composites/Dialog";
import Button from "../primitives/Button";
import type { SheetRoom } from "../../services/meterSheet";
import { parseMeterText, shortHouseLabel, type PastedReading } from "../../utils/meterText";

export interface FilledReading {
  roomId: number;
  elec: string;
  water: string;
}

interface Row extends PastedReading {
  roomId: number | null;
  note: string;
  warn: boolean;
}

function matchRows(readings: PastedReading[], rooms: SheetRoom[]): Row[] {
  const seen = new Set<string>();
  return readings.map((reading) => {
    const matches = rooms.filter((room) => shortHouseLabel(room.house_number) === reading.house);
    const room = matches.length === 1 ? matches[0]! : null;
    const skip = (note: string) => ({ ...reading, roomId: null, note, warn: true });
    if (!room) return skip("ไม่มีสัญญาเช่าที่ใช้งานอยู่ ข้าม");
    if (seen.has(reading.house)) return skip("ซ้ำในข้อความ");
    seen.add(reading.house);
    // Recorded rooms are left alone so a paste can never rewrite an existing bill.
    if (room.invoice_id != null) return skip("จดแล้ว ข้าม");
    const low = Number(reading.elec) < room.prev_elec || Number(reading.water) < room.prev_water;
    return {
      ...reading,
      roomId: room.room_id,
      note: low
        ? "น้อยกว่าครั้งก่อน ตรวจอีกที"
        : `ใช้ไฟ ${Math.round((Number(reading.elec) - room.prev_elec) * 100) / 100} น้ำ ${Math.round((Number(reading.water) - room.prev_water) * 100) / 100} หน่วย`,
      warn: low,
    };
  });
}

export default function PasteReadingsDialog({
  isOpen,
  onClose,
  rooms,
  monthLabel,
  onFill,
}: {
  isOpen: boolean;
  onClose: () => void;
  rooms: SheetRoom[];
  monthLabel: string;
  onFill: (readings: FilledReading[]) => void;
}) {
  const [text, setText] = useState("");
  const { readings, leftover } = parseMeterText(text);
  const rows = matchRows(readings, rooms);
  const fillable = leftover ? [] : rows.filter((row) => row.roomId != null);
  const missing = rooms.filter(
    (room) =>
      room.invoice_id == null &&
      !readings.some((reading) => reading.house === shortHouseLabel(room.house_number)),
  );

  const fill = () => {
    onFill(fillable.map((row) => ({ roomId: row.roomId!, elec: row.elec, water: row.water })));
    setText("");
  };

  return (
    <Dialog isOpen={isOpen} onClose={onClose} title={`วางเลขมิเตอร์ ${monthLabel}`} size="lg">
      <div className="flex flex-col gap-3">
        <label htmlFor="meter-paste" className="text-sm text-muted">
          บ้านละ 3 บรรทัด: เลขบ้าน, ไฟ, น้ำ
        </label>
        <textarea
          id="meter-paste"
          rows={6}
          inputMode="numeric"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={"1\n3522\n542"}
          className="w-full rounded-md border border-border bg-white px-3 py-2 font-mono text-base text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
        />

        {leftover > 0 && text.trim() !== "" && (
          <p role="alert" className="rounded-md bg-error-light px-3 py-2 text-sm text-error">
            มีตัวเลขขาดหรือเกิน บ้านละต้องมีครบ 3 บรรทัด แก้ข้อความก่อนจึงจะเติมได้
          </p>
        )}

        {rows.length > 0 && (
          <ul className="divide-y divide-border rounded-md border border-border">
            {rows.map((row, index) => (
              <li key={index} className="grid grid-cols-[3.5rem_1fr_1fr] gap-x-2 px-3 py-2 tabular-nums">
                <span className="font-semibold text-ink">บ้าน {row.house}</span>
                <span className="flex items-center gap-1 font-mono">
                  <Zap aria-label="ไฟ" className="h-3.5 w-3.5 text-muted" />
                  {row.elec}
                </span>
                <span className="flex items-center gap-1 font-mono">
                  <Droplets aria-label="น้ำ" className="h-3.5 w-3.5 text-muted" />
                  {row.water}
                </span>
                <span className={`col-span-2 col-start-2 text-xs ${row.warn ? "text-warning" : "text-muted"}`}>
                  {row.note}
                </span>
              </li>
            ))}
          </ul>
        )}

        {rows.length > 0 && missing.length > 0 && (
          <p className="text-xs text-muted">
            ยังไม่มีเลขของบ้าน {missing.map((room) => shortHouseLabel(room.house_number)).join(", ")}
          </p>
        )}

        <div className="sticky -bottom-4 -mb-4 flex justify-end gap-2 border-t border-border bg-white py-3 lg:-bottom-5 lg:-mb-5">
          <Button variant="secondary" onClick={onClose}>
            ยกเลิก
          </Button>
          <Button disabled={fillable.length === 0} onClick={fill}>
            เติมลงตาราง ({fillable.length})
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
