import React, { useEffect, useState } from "react";
import roomService, { Room, RoomStatus } from "../services/roomService";
import PageHeader from "../components/patterns/PageHeader";
import Badge from "../components/primitives/Badge";
import Card from "../components/composites/Card";
import { LoadingStatus, Repeat, Sk } from "../components/primitives/Skeleton";
import { FilterChips, type ChipOption } from "../components/primitives/FilterChips";
import EmptyState from "../components/patterns/EmptyState";

export const RoomDashboard: React.FC = () => {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [filterStatus, setFilterStatus] = useState<RoomStatus | "all">("all");

  useEffect(() => {
    fetchRooms();
  }, []);

  const fetchRooms = async (): Promise<void> => {
    try {
      const data = await roomService.getRooms();
      setRooms(data);
    } catch (error) {
      console.error("Failed to fetch rooms", error);
    } finally {
      setLoading(false);
    }
  };

  const statusMap: Record<RoomStatus, { label: string; variant: "success" | "info" | "warning" | "error" }> = {
    vacant: { label: "ว่าง", variant: "success" },
    occupied: { label: "มีผู้เช่า", variant: "info" },
    reserved: { label: "จองแล้ว", variant: "warning" },
    maintenance: { label: "ซ่อมบำรุง", variant: "error" },
  };

  const stats = {
    total: rooms.length,
    vacant: rooms.filter((r) => r.status === "vacant").length,
    occupied: rooms.filter((r) => r.status === "occupied").length,
    maintenance: rooms.filter((r) => r.status === "maintenance").length,
    reserved: rooms.filter((r) => r.status === "reserved").length,
  };

  const filters: ChipOption<RoomStatus | "all">[] = [
    { value: "all", label: "ทั้งหมด" },
    { value: "vacant", label: "ห้องว่าง", tone: "success" },
    { value: "occupied", label: "มีผู้เช่า", tone: "info" },
    { value: "reserved", label: "จองแล้ว", tone: "warning" },
    { value: "maintenance", label: "ซ่อมบำรุง", tone: "error" },
  ];

  const filteredRooms =
    filterStatus === "all"
      ? rooms
      : rooms.filter((room) => room.status === filterStatus);

  return (
    <div className="flex flex-col gap-6 font-sans">
      <PageHeader
        title="สถานะห้องพัก"
        description="ตรวจสอบสถานะและข้อมูลการเช่าบ้านพักทั้งหมดในระบบแบบเรียลไทม์"
      />

      <FilterChips
        aria-label="กรองตามสถานะห้อง"
        value={filterStatus}
        onChange={setFilterStatus}
        options={filters.map((f) => ({
          ...f,
          count: loading ? <Sk>0</Sk> : f.value === "all" ? stats.total : stats[f.value],
        }))}
      />

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          <LoadingStatus label="กำลังโหลดข้อมูลห้องพัก" />
          <Repeat times={8}>
            <Card aria-hidden="true" className="sk-item flex flex-col gap-4 justify-between min-h-[170px]">
              <div className="flex justify-between items-start">
                <div className="flex flex-col">
                  <span className="font-heading text-lg font-bold leading-tight">
                    <Sk>บ้านหลังที่ 1</Sk>
                  </span>
                  <span className="text-[10px]">
                    <Sk>บ้านเช่า</Sk>
                  </span>
                </div>
                <Badge variant="info" showIcon className="skeleton">
                  มีผู้เช่า
                </Badge>
              </div>
              <div className="flex flex-col gap-2.5">
                <div className="text-xs">
                  <Sk>2 นอน · 1 น้ำ</Sk>
                </div>
                <div className="text-xs">
                  <Sk>คุณ สมชาย ใจดี</Sk>
                </div>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-border-subtle">
                <Sk className="text-[10px] font-semibold">ค่าเช่ารายเดือน</Sk>
                <Sk className="font-mono text-sm font-bold">฿3,500</Sk>
              </div>
            </Card>
          </Repeat>
        </div>
      ) : filteredRooms.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filteredRooms.map((room) => {
            const meta = statusMap[room.status] || { label: "ไม่ระบุ", variant: "neutral" };
            return (
              <Card
                key={room.room_id}
                hoverLift
                className="flex flex-col gap-4 border border-border-subtle justify-between min-h-[170px]"
              >
                <div className="flex justify-between items-start">
                  <div className="flex flex-col">
                    <span className="font-heading text-lg font-bold text-ink leading-tight select-all">
                      {room.house_number}
                    </span>
                    <span className="text-[10px] text-muted font-sans select-none">
                      บ้านเช่า
                    </span>
                  </div>
                  <Badge variant={meta.variant} showIcon>
                    {meta.label}
                  </Badge>
                </div>

                <div className="flex flex-col gap-2.5 font-sans">
                  <div className="flex items-center gap-2 text-xs text-muted">
                    <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                    </svg>
                    <span>
                      {room.bedrooms} นอน · {room.bathrooms} น้ำ
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    <svg className="w-4 h-4 flex-shrink-0 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                    {room.tenant_name ? (
                      <span className="text-ink font-semibold truncate max-w-[150px]">
                        คุณ {room.tenant_name}
                      </span>
                    ) : (
                      <span className="text-muted italic select-none">
                        ไม่มีผู้เช่า
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-border-subtle select-none">
                  <span className="text-[10px] font-semibold text-muted font-sans uppercase">
                    ค่าเช่ารายเดือน
                  </span>
                  <span className="font-mono text-sm text-primary font-bold">
                    ฿{Number(room.base_rent).toLocaleString()}
                  </span>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState
          title="ไม่พบห้องพักตามตัวกรองนี้"
          description="ลองเปลี่ยนสถานะตัวกรองด้านบนเพื่อตรวจสอบรายการห้องพักแบบอื่นในระบบ"
        />
      )}
    </div>
  );
};

export default RoomDashboard;
