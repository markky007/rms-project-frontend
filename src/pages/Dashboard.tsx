import React, { lazy, Suspense, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Wallet,
  Clock,
  Home,
  ListChecks,
  FileWarning,
  Wrench,
  ChevronRight,
  CheckCircle2,
} from "lucide-react";

import roomService, { Room, RoomStatus } from "../services/roomService";
import invoiceService, { Invoice } from "../services/invoiceService";
import maintenanceService, { MaintenanceRequest } from "../services/maintenanceService";

import PageHeader from "../components/patterns/PageHeader";
import Card from "../components/composites/Card";
import { LoadingStatus, Repeat, Sk } from "../components/primitives/Skeleton";
import type { IncomeChartDatum } from "../components/dashboard/IncomeChart";
import {
  formatTHBCompact,
  currentMonthYear,
  currentMonthLabel,
  thaiMonthShort,
} from "../utils/currency";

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

const monthKey = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

/** An invoice counts as overdue if explicitly overdue, or still pending past its due date */
const isOverdue = (inv: Invoice, today: Date): boolean => {
  if (inv.status === "overdue") return true;
  if (inv.status === "pending" && inv.due_date) {
    return new Date(inv.due_date) < today;
  }
  return false;
};

interface StatTileProps {
  label: string;
  value: string;
  icon: React.ReactNode;
  iconClass: string; // background + text color utility classes for the icon chip
  loading: boolean;
}

const StatTile: React.FC<StatTileProps> = ({ label, value, icon, iconClass, loading }) => (
  <Card borderOnly className="flex flex-col gap-3">
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs font-medium text-muted truncate">{label}</span>
      <div className={`w-9 h-9 rounded-md flex items-center justify-center flex-shrink-0 ${iconClass}`}>
        {icon}
      </div>
    </div>
    <span className="font-mono text-2xl font-bold text-ink leading-none tracking-tight truncate">
      {loading ? <Sk>฿00,000</Sk> : value}
    </span>
  </Card>
);

interface ActionRowProps {
  to: string;
  icon: React.ReactNode;
  iconClass: string;
  label: string;
  count: number;
}

const ActionRow: React.FC<ActionRowProps> = ({ to, icon, iconClass, label, count }) => (
  <Link
    to={to}
    className="flex items-center gap-3 px-3 py-3 rounded-md min-h-[44px] hover:bg-surface active:bg-surface transition-colors duration-150 group"
  >
    <div className={`w-9 h-9 rounded-md flex items-center justify-center flex-shrink-0 ${iconClass}`}>
      {icon}
    </div>
    <span className="flex-1 text-sm font-medium text-ink truncate">{label}</span>
    <span className="font-mono text-sm font-bold text-ink tabular-nums">{count}</span>
    <ChevronRight className="w-4 h-4 text-muted group-hover:text-ink flex-shrink-0" />
  </Link>
);

const roomStatusMeta: Record<RoomStatus, { label: string; dot: string; text: string }> = {
  vacant: { label: "ว่าง", dot: "bg-success", text: "text-success" },
  occupied: { label: "มีผู้เช่า", dot: "bg-info", text: "text-info" },
  reserved: { label: "จองแล้ว", dot: "bg-warning", text: "text-warning" },
  maintenance: { label: "ซ่อมบำรุง", dot: "bg-error", text: "text-error" },
};

export const Dashboard: React.FC = () => {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [maintenance, setMaintenance] = useState<MaintenanceRequest[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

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
  const thisMonth = currentMonthYear();

  // Income = invoices marked as "paid" (the payment-recording feature is not live yet)
  const paidInvoices = invoices.filter((inv) => inv.status === "paid");

  const incomeThisMonth = paidInvoices
    .filter((inv) => inv.month_year === thisMonth)
    .reduce((sum, inv) => sum + Number(inv.total_amount || 0), 0);

  // Outstanding = invoices still awaiting payment (status "pending" only)
  const outstanding = invoices
    .filter((inv) => inv.status === "pending")
    .reduce((sum, inv) => sum + Number(inv.total_amount || 0), 0);

  const roomCounts = {
    total: rooms.length,
    vacant: rooms.filter((r) => r.status === "vacant").length,
    occupied: rooms.filter((r) => r.status === "occupied").length,
    reserved: rooms.filter((r) => r.status === "reserved").length,
    maintenance: rooms.filter((r) => r.status === "maintenance").length,
  };

  const overdueInvoicesCount = invoices.filter((inv) => isOverdue(inv, today)).length;
  const openMaintenanceCount = maintenance.filter(
    (m) => m.status === "pending" || m.status === "in_progress"
  ).length;
  const totalActions = overdueInvoicesCount + openMaintenanceCount;

  const trend: IncomeChartDatum[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    const key = monthKey(d);
    const value = paidInvoices
      .filter((inv) => inv.month_year === key)
      .reduce((sum, inv) => sum + Number(inv.total_amount || 0), 0);
    trend.push({ label: thaiMonthShort(d.getMonth()), value, isCurrent: i === 0 });
  }

  return (
    <div className="flex flex-col gap-6 font-sans">
      {loading && <LoadingStatus label="กำลังโหลดข้อมูลภาพรวม" />}
      <PageHeader
        title="ภาพรวม"
        description={`สรุปภาพรวมบ้านเช่าประจำเดือน${currentMonthLabel()}`}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile
          label="รายได้เดือนนี้"
          value={formatTHBCompact(incomeThisMonth)}
          loading={loading}
          icon={<Wallet className="w-5 h-5" />}
          iconClass="bg-primary-light text-primary"
        />
        <StatTile
          label="ยอดค้างชำระ"
          value={formatTHBCompact(outstanding)}
          loading={loading}
          icon={<Clock className="w-5 h-5" />}
          iconClass="bg-warning-light text-warning"
        />
        <StatTile
          label="ห้องมีผู้เช่า"
          value={`${roomCounts.occupied}/${roomCounts.total}`}
          loading={loading}
          icon={<Home className="w-5 h-5" />}
          iconClass="bg-info-light text-info"
        />
        <StatTile
          label="งานที่ต้องทำ"
          value={String(totalActions)}
          loading={loading}
          icon={<ListChecks className="w-5 h-5" />}
          iconClass="bg-surface text-ink"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-base font-semibold text-ink">รายได้ย้อนหลัง 6 เดือน</h2>
            <span className="text-[11px] text-muted">เฉพาะใบแจ้งหนี้ที่ชำระแล้ว</span>
          </div>
          {loading ? (
            <ChartSkeleton />
          ) : (
            <Suspense fallback={<ChartSkeleton />}>
              <IncomeChart data={trend} />
            </Suspense>
          )}
        </Card>

        <Card className="flex flex-col gap-2">
          <h2 className="font-heading text-base font-semibold text-ink mb-1">งานที่ต้องทำ</h2>
          {loading ? (
            <div aria-hidden="true" className="flex flex-col">
              <Repeat times={2}>
                <div className="sk-item flex items-center gap-3 px-3 py-3 min-h-[44px]">
                  <div className="skeleton w-9 h-9 rounded-md flex-shrink-0" />
                  <span className="flex-1 text-sm font-medium truncate">
                    <Sk>ใบแจ้งหนี้เกินกำหนด</Sk>
                  </span>
                  <Sk className="font-mono text-sm font-bold">0</Sk>
                </div>
              </Repeat>
            </div>
          ) : totalActions === 0 ? (
            <div className="flex flex-col items-center justify-center text-center gap-2 py-8 select-none">
              <CheckCircle2 className="w-10 h-10 text-success" />
              <p className="text-sm text-muted">ไม่มีงานค้าง ทุกอย่างเรียบร้อยดี 🎉</p>
            </div>
          ) : (
            <div className="flex flex-col">
              {overdueInvoicesCount > 0 && (
                <ActionRow
                  to="/invoices"
                  icon={<FileWarning className="w-5 h-5" />}
                  iconClass="bg-error-light text-error"
                  label="ใบแจ้งหนี้เกินกำหนด"
                  count={overdueInvoicesCount}
                />
              )}
              {openMaintenanceCount > 0 && (
                <ActionRow
                  to="/maintenance"
                  icon={<Wrench className="w-5 h-5" />}
                  iconClass="bg-warning-light text-warning"
                  label="งานแจ้งซ่อมค้าง"
                  count={openMaintenanceCount}
                />
              )}
            </div>
          )}
        </Card>
      </div>

      <Card className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-base font-semibold text-ink">สถานะห้องพัก</h2>
          <Link
            to="/room-status"
            className="text-xs font-medium text-primary hover:underline flex items-center gap-0.5"
          >
            ดูทั้งหมด
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading ? (
          <>
            <div aria-hidden="true" className="skeleton h-2.5 w-full rounded-full" />
            <div aria-hidden="true" className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Repeat times={4}>
                <div className="sk-item flex items-center justify-between gap-2 text-sm">
                  <Sk className="text-xs">มีผู้เช่า</Sk>
                  <Sk className="font-mono font-bold">0</Sk>
                </div>
              </Repeat>
            </div>
          </>
        ) : roomCounts.total === 0 ? (
          <p className="text-sm text-muted py-4 text-center select-none">ยังไม่มีข้อมูลห้องพักในระบบ</p>
        ) : (
          <>
            <div className="flex h-2.5 w-full rounded-full overflow-hidden bg-surface">
              {(Object.keys(roomStatusMeta) as RoomStatus[]).map((status) => {
                const count = roomCounts[status];
                if (count === 0) return null;
                return (
                  <div
                    key={status}
                    className={roomStatusMeta[status].dot}
                    style={{ width: `${(count / roomCounts.total) * 100}%` }}
                    title={`${roomStatusMeta[status].label}: ${count}`}
                  />
                );
              })}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(Object.keys(roomStatusMeta) as RoomStatus[]).map((status) => (
                <div key={status} className="flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${roomStatusMeta[status].dot}`} />
                  <span className="text-xs text-muted">{roomStatusMeta[status].label}</span>
                  <span className="font-mono text-sm font-bold text-ink ml-auto tabular-nums">
                    {roomCounts[status]}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
      </Card>
    </div>
  );
};

export default Dashboard;
