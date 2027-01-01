import React, { lazy, Suspense, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Wallet,
  Clock,
  Home,
  FileWarning,
  Wrench,
  ChevronRight,
  CheckCircle2,
} from "lucide-react";

import roomService, { Room, RoomStatus } from "../services/roomService";
import invoiceService, { Invoice } from "../services/invoiceService";
import maintenanceService, { MaintenanceRequest } from "../services/maintenanceService";

import PageHeader from "../components/patterns/PageHeader";
import Select from "../components/primitives/Select";
import Badge, { type BadgeVariant } from "../components/primitives/Badge";
import { LoadingStatus, Repeat, Sk } from "../components/primitives/Skeleton";
import type { IncomeChartDatum } from "../components/dashboard/IncomeChart";
import { formatTHBCompact, currentMonthLabel, thaiMonthShort } from "../utils/currency";
import {
  collection,
  isOverdue,
  isUnpaid,
  lastMonths,
  totalAmount,
} from "../utils/dashboardStats";

// The chart library is large; it loads alongside the data instead of with the app.
const loadIncomeChart = () => import("../components/dashboard/IncomeChart");
// A failed load (offline, or renamed by a deploy) must not blank the whole app.
const IncomeChart = lazy(() =>
  loadIncomeChart().catch(() => ({
    default: () => <p className="h-[260px] text-sm text-muted">โหลดกราฟไม่สำเร็จ ลองรีเฟรชหน้า</p>,
  })),
);

// Six bars with their month labels, the same 260px the chart takes.
const ChartSkeleton = () => (
  <div aria-hidden="true" className="h-[260px] flex items-end gap-4 px-2">
    {["h-2/5", "h-3/5", "h-1/2", "h-4/5", "h-2/3", "h-full"].map((height) => (
      <div key={height} className="sk-item flex-1 h-full flex flex-col justify-end items-center gap-2">
        <div className="flex-1 w-full flex items-end justify-center">
          <div className={`skeleton w-full max-w-[48px] ${height}`} />
        </div>
        <Sk className="text-[11px]">ม.ค.</Sk>
      </div>
    ))}
  </div>
);

// A white panel inset in a grey tray; the radii (10px inside 14px) stay concentric with p-1.
const TRAY = "bg-surface border border-border rounded-lg p-1 flex flex-col gap-1 min-w-0";
const PANEL = "bg-white border border-border-subtle rounded-md min-w-0";

const FOCUS = "focus-visible:outline-none focus-visible:shadow-focus";

interface StatTileProps {
  group: string;
  title: string;
  label: string;
  value: string;
  detail: string;
  icon: React.ReactNode;
  chipClass: string;
  loading: boolean;
}

const StatTile: React.FC<StatTileProps> = ({
  group,
  title,
  label,
  value,
  detail,
  icon,
  chipClass,
  loading,
}) => (
  <div className={`${PANEL} sk-item p-4 flex flex-col gap-4`}>
    <div className="flex items-center gap-3">
      <div className={`w-10 h-10 rounded-md text-white flex items-center justify-center flex-shrink-0 ${chipClass}`}>
        {icon}
      </div>
      <div className="flex flex-col min-w-0">
        <span className="text-xs text-muted truncate">{group}</span>
        <h2 className="text-sm font-medium text-ink truncate">{title}</h2>
      </div>
    </div>
    <div className="flex flex-col gap-1">
      <span className="text-xs text-muted truncate">{label}</span>
      <div className="flex flex-col gap-0.5">
        <span className="font-mono text-xl sm:text-2xl font-bold text-ink tracking-tight">
          {loading ? <Sk>฿00,000</Sk> : value}
        </span>
        <span className="text-xs text-muted">{loading ? <Sk>เดือนก่อน ฿00,000</Sk> : detail}</span>
      </div>
    </div>
  </div>
);

const Metric: React.FC<{ label: string; value: string; loading: boolean }> = ({
  label,
  value,
  loading,
}) => (
  <div className="flex flex-col-reverse gap-0.5 min-w-0">
    <dt className="text-xs text-muted truncate">{label}</dt>
    <dd className="font-mono text-sm sm:text-xl font-bold text-ink tracking-tight truncate">
      {loading ? <Sk>฿00,000</Sk> : value}
    </dd>
  </div>
);

interface ActionRowProps {
  to: string;
  icon: React.ReactNode;
  iconClass: string;
  label: string;
  badge: string;
  variant: BadgeVariant;
}

const ActionRow: React.FC<ActionRowProps> = ({ to, icon, iconClass, label, badge, variant }) => (
  <Link
    to={to}
    className={`flex items-center gap-3 rounded-sm min-h-[44px] px-1 hover:bg-surface active:bg-surface transition-colors duration-150 group ${FOCUS}`}
  >
    <span className={`flex-shrink-0 ${iconClass}`}>{icon}</span>
    <span className="flex-1 text-sm text-ink truncate">{label}</span>
    <Badge variant={variant} showIcon={false}>
      {badge}
    </Badge>
    <ChevronRight className="w-4 h-4 text-muted group-hover:text-ink flex-shrink-0" />
  </Link>
);

const COLLECTION_PERIODS = [
  { months: 1, label: "เดือนนี้" },
  { months: 3, label: "3 เดือน" },
  { months: 12, label: "12 เดือน" },
];

const TICKS = 50;

const roomStatusMeta: Record<RoomStatus, { label: string; dot: string; stroke: string }> = {
  occupied: { label: "มีผู้เช่า", dot: "bg-info", stroke: "stroke-info" },
  vacant: { label: "ว่าง", dot: "bg-success", stroke: "stroke-success" },
  reserved: { label: "จองแล้ว", dot: "bg-warning", stroke: "stroke-warning" },
  maintenance: { label: "ซ่อมบำรุง", dot: "bg-error", stroke: "stroke-error" },
};

const ROOM_STATUSES = Object.keys(roomStatusMeta) as RoomStatus[];

const RoomDonut: React.FC<{ counts: number[]; total: number; loading: boolean }> = ({
  counts,
  total,
  loading,
}) => {
  const gap = counts.filter((count) => count > 0).length > 1 ? 1.5 : 0;
  let start = 0;

  return (
    <div className="relative w-36 h-36 xl:w-44 xl:h-44 flex-shrink-0">
      {/* The legend beside it carries the same numbers as text. */}
      <svg viewBox="0 0 42 42" className="w-full h-full -rotate-90" aria-hidden="true">
        <circle cx="21" cy="21" r="18" fill="none" strokeWidth="5" className="stroke-border-subtle" />
        {!loading &&
          ROOM_STATUSES.map((status, i) => {
            if (counts[i] === 0) return null;
            const length = (counts[i]! / total) * 100;
            const offset = -start;
            start += length;
            return (
              <circle
                key={status}
                cx="21"
                cy="21"
                r="18"
                fill="none"
                strokeWidth="5"
                pathLength={100}
                strokeDasharray={`${Math.max(length - gap, 0.5)} 100`}
                strokeDashoffset={offset}
                className={roomStatusMeta[status].stroke}
              />
            );
          })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xs text-muted">ทั้งหมด</span>
        <span className="font-mono text-xl font-bold text-ink">
          {loading ? <Sk>00</Sk> : total}
        </span>
      </div>
    </div>
  );
};

export const Dashboard: React.FC = () => {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [maintenance, setMaintenance] = useState<MaintenanceRequest[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [trendMonths, setTrendMonths] = useState(6);
  const [collectionMonths, setCollectionMonths] = useState(3);

  useEffect(() => {
    fetchAll();
  }, []);

  const fetchAll = async (): Promise<void> => {
    loadIncomeChart().catch(() => {});
    try {
      const [roomsData, invoicesData, maintenanceData] = await Promise.all([
        roomService.getRooms(),
        invoiceService.getInvoices(),
        maintenanceService.getMaintenanceRequests(),
      ]);
      setRooms(roomsData);
      setInvoices(invoicesData);
      setMaintenance(maintenanceData);
    } catch (error) {
      console.error("Failed to fetch dashboard data", error);
    } finally {
      setLoading(false);
    }
  };

  const today = new Date();

  // Income = invoices marked as "paid" (the payment-recording feature is not live yet)
  const trend: IncomeChartDatum[] = lastMonths(trendMonths, today).map((month, i) => ({
    label: thaiMonthShort(Number(month.slice(5)) - 1),
    value: collection(invoices, [month]).paid,
    isCurrent: i === trendMonths - 1,
  }));
  const trendTotal = trend.reduce((sum, month) => sum + month.value, 0);
  // Months with no income (before the first bill, or not collected yet) would drag the average down.
  const trendAverage = trendTotal / (trend.filter((month) => month.value > 0).length || 1);
  const best = trend.reduce((a, b) => (b.value > a.value ? b : a));

  const [lastMonth, thisMonth] = lastMonths(2, today).map((m) => collection(invoices, [m]).paid);

  const unpaid = invoices.filter(isUnpaid);
  const overdueCount = invoices.filter((inv) => isOverdue(inv, today)).length;

  const period = collection(invoices, lastMonths(collectionMonths, today));
  const ratePercent = period.rate === null ? null : Math.floor(period.rate * 100);

  const roomCounts = ROOM_STATUSES.map((status) => rooms.filter((r) => r.status === status).length);
  const occupied = roomCounts[ROOM_STATUSES.indexOf("occupied")]!;

  const openMaintenance = maintenance.filter((m) => m.status !== "completed");
  const inProgressCount = openMaintenance.filter((m) => m.status === "in_progress").length;

  return (
    <div className="flex flex-col gap-4 font-sans">
      {loading && <LoadingStatus label="กำลังโหลดข้อมูลภาพรวม" />}
      <PageHeader
        title="ภาพรวม"
        description={`สรุปภาพรวมบ้านเช่าประจำเดือน${currentMonthLabel()}`}
      />

      <div className="bg-surface border border-border rounded-lg p-1 grid grid-cols-2 xl:grid-cols-4 gap-1">
        <StatTile
          group="การเงิน"
          title="รายได้"
          label="รับแล้วเดือนนี้"
          value={formatTHBCompact(thisMonth!)}
          detail={`เดือนก่อน ${formatTHBCompact(lastMonth!)}`}
          loading={loading}
          icon={<Wallet className="w-5 h-5" />}
          chipClass="bg-ink"
        />
        <StatTile
          group="ห้องพัก"
          title="การเช่า"
          label="อัตราเข้าพัก"
          value={rooms.length ? `${Math.floor((occupied / rooms.length) * 100)}%` : "—"}
          detail={`${occupied}/${rooms.length} ห้อง`}
          loading={loading}
          icon={<Home className="w-5 h-5" />}
          chipClass="bg-primary"
        />
        <StatTile
          group="ใบแจ้งหนี้"
          title="ค้างชำระ"
          label="ยอดรอชำระทั้งหมด"
          value={formatTHBCompact(totalAmount(unpaid))}
          detail={`${unpaid.length} ใบ`}
          loading={loading}
          icon={<Clock className="w-5 h-5" />}
          chipClass="bg-warning"
        />
        <StatTile
          group="ดูแลบ้าน"
          title="แจ้งซ่อม"
          label="งานค้าง"
          value={String(openMaintenance.length)}
          detail={`กำลังซ่อม ${inProgressCount}`}
          loading={loading}
          icon={<Wrench className="w-5 h-5" />}
          chipClass="bg-success"
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <section className={TRAY} aria-labelledby="dash-income">
          <div className={`${PANEL} flex-1 p-5 flex flex-col gap-4`}>
            <div className="flex items-center justify-between gap-3">
              <h2 id="dash-income" className="font-heading text-base font-semibold text-ink">
                รายได้
              </h2>
              <div className="w-36 flex-shrink-0">
                <Select
                  className="w-full"
                  aria-label="ช่วงเวลาของกราฟรายได้"
                  value={trendMonths}
                  onChange={setTrendMonths}
                  options={[
                    { value: 6, label: "6 เดือน" },
                    { value: 12, label: "12 เดือน" },
                  ]}
                />
              </div>
            </div>

            <dl className="grid grid-cols-3 gap-3">
              <Metric label={`รวม ${trendMonths} เดือน`} value={formatTHBCompact(trendTotal)} loading={loading} />
              <Metric label="เฉลี่ยต่อเดือน" value={formatTHBCompact(Math.round(trendAverage))} loading={loading} />
              <Metric
                label={best.value > 0 ? `สูงสุด (${best.label})` : "สูงสุด"}
                value={formatTHBCompact(best.value)}
                loading={loading}
              />
            </dl>

            <div className="border-t border-border-subtle pt-4">
              {loading ? (
                <ChartSkeleton />
              ) : (
                <Suspense fallback={<ChartSkeleton />}>
                  <IncomeChart data={trend} />
                </Suspense>
              )}
            </div>

            <div className="border-t border-border-subtle pt-4 flex flex-col gap-1">
              <h3 className="font-heading text-sm font-semibold text-ink">งานที่ต้องทำ</h3>
              {loading ? (
                <div aria-hidden="true" className="flex flex-col">
                  <Repeat times={2}>
                    <div className="sk-item flex items-center gap-3 min-h-[44px] px-1">
                      <div className="skeleton w-4 h-4 rounded-full flex-shrink-0" />
                      <span className="flex-1 text-sm truncate">
                        <Sk>ใบแจ้งหนี้เกินกำหนด</Sk>
                      </span>
                      <Sk className="text-xs px-3 py-1 rounded-full border">0 ใบ</Sk>
                    </div>
                  </Repeat>
                </div>
              ) : overdueCount + openMaintenance.length === 0 ? (
                <p className="flex items-center gap-2 min-h-[44px] text-sm text-muted">
                  <CheckCircle2 className="w-4 h-4 text-success" />
                  ไม่มีงานค้าง ทุกอย่างเรียบร้อยดี
                </p>
              ) : (
                <div className="flex flex-col">
                  {overdueCount > 0 && (
                    <ActionRow
                      to="/invoices"
                      icon={<FileWarning className="w-4 h-4" />}
                      iconClass="text-error"
                      label="ใบแจ้งหนี้เกินกำหนด"
                      badge={`${overdueCount} ใบ`}
                      variant="error"
                    />
                  )}
                  {openMaintenance.length > 0 && (
                    <ActionRow
                      to="/maintenance"
                      icon={<Wrench className="w-4 h-4" />}
                      iconClass="text-warning"
                      label="งานแจ้งซ่อมค้าง"
                      badge={`${openMaintenance.length} งาน`}
                      variant="warning"
                    />
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1">
            <Link
              to="/meter-reading"
              className={`flex items-center justify-center min-h-[44px] rounded-md border border-border bg-white text-sm font-medium text-ink hover:border-muted active:scale-[0.98] transition duration-150 ${FOCUS}`}
            >
              จดมิเตอร์
            </Link>
            <Link
              to="/invoices"
              className={`flex items-center justify-center min-h-[44px] rounded-md bg-primary text-sm font-medium text-white hover:bg-primary-hover active:scale-[0.98] transition duration-150 ${FOCUS}`}
            >
              ดูใบแจ้งหนี้
            </Link>
          </div>
        </section>

        <div className="flex flex-col gap-4 min-w-0">
          <section className={TRAY} aria-labelledby="dash-collection">
            <div className={`${PANEL} p-5 flex flex-col gap-4`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="dash-collection" className="font-heading text-base font-semibold text-ink">
                  อัตราเก็บเงิน
                </h2>
                <div role="group" aria-label="ช่วงเวลา" className="flex bg-surface rounded-md p-0.5">
                  {COLLECTION_PERIODS.map(({ months, label }) => (
                    <button
                      key={months}
                      type="button"
                      aria-pressed={collectionMonths === months}
                      onClick={() => setCollectionMonths(months)}
                      className={`px-3 min-h-[44px] lg:min-h-[32px] rounded-sm text-xs font-medium ${FOCUS} ${
                        collectionMonths === months ? "bg-white text-ink shadow-low" : "text-muted hover:text-ink"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <p className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-mono text-3xl font-bold text-ink tracking-tight">
                  {loading ? <Sk>00%</Sk> : ratePercent === null ? "—" : `${ratePercent}%`}
                </span>
                <span className="text-xs text-muted">
                  {loading ? (
                    <Sk>เก็บแล้ว ฿00,000 จาก ฿00,000</Sk>
                  ) : ratePercent === null ? (
                    "ยังไม่มีบิลในช่วงนี้"
                  ) : (
                    `เก็บแล้ว ${formatTHBCompact(period.paid)} จาก ${formatTHBCompact(period.billed)}`
                  )}
                </span>
              </p>

              {/* The percentage above says the same thing in text. */}
              <div aria-hidden="true" className="flex gap-0.5 sm:gap-1 h-10">
                {Array.from({ length: TICKS }, (_, i) => (
                  <span
                    key={i}
                    className={`flex-1 rounded-full ${
                      !loading && i < Math.floor(((ratePercent ?? 0) / 100) * TICKS)
                        ? "bg-success"
                        : "bg-border-subtle"
                    }`}
                  />
                ))}
              </div>

              <p className="text-xs text-muted">
                ยังไม่ได้รับ:{" "}
                <span className="font-mono text-sm font-bold text-ink">
                  {loading ? <Sk>฿00,000</Sk> : formatTHBCompact(period.billed - period.paid)}
                </span>
              </p>
            </div>
          </section>

          <section className={`${TRAY} flex-1`} aria-labelledby="dash-rooms">
            <div className={`${PANEL} flex-1 p-5 flex flex-col gap-4`}>
              <div className="flex items-center justify-between gap-3">
                <h2 id="dash-rooms" className="font-heading text-base font-semibold text-ink">
                  สถานะห้องพัก
                </h2>
                <Link
                  to="/room-status"
                  className={`text-xs font-medium text-primary hover:underline flex items-center gap-0.5 rounded-sm ${FOCUS}`}
                >
                  ดูทั้งหมด
                  <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {!loading && rooms.length === 0 ? (
                <p className="text-sm text-muted py-4 text-center">ยังไม่มีข้อมูลห้องพักในระบบ</p>
              ) : (
                <div className="flex-1 flex flex-col sm:flex-row items-center gap-5">
                  <RoomDonut counts={roomCounts} total={rooms.length} loading={loading} />
                  <ul className="flex-1 w-full divide-y divide-border-subtle">
                    {ROOM_STATUSES.map((status, i) => (
                      <li key={status} className="sk-item flex items-center gap-3 py-2.5">
                        <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${roomStatusMeta[status].dot}`} />
                        <span className="flex-1 text-sm text-ink">{roomStatusMeta[status].label}</span>
                        <span className="font-mono text-sm font-bold text-ink tabular-nums">
                          {loading ? <Sk>0</Sk> : roomCounts[i]}
                        </span>
                        <span className="w-10 text-right font-mono text-xs text-muted tabular-nums">
                          {loading ? <Sk>00%</Sk> : `${Math.round((roomCounts[i]! / rooms.length) * 100)}%`}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
