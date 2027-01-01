import { useState, useEffect } from "react";
import maintenanceService, {
  type MaintenanceRequest,
  type CreateMaintenanceRequestData,
} from "../services/maintenanceService";
import roomService, { type Room } from "../services/roomService";
import { useAlert } from "../hooks/useAlert";
import Pagination from "../components/Pagination";
import Select from "../components/primitives/Select";
import { SortTh, StatusPill, TwoLine, useSort } from "../components/patterns/Table";
import { sortRows } from "../utils/tableSort";
import { LoadingStatus, Repeat, Sk } from "../components/primitives/Skeleton";
import Dialog from "../components/Dialog";

export default function MaintenanceRequests() {
  const { showAlert } = useAlert();
  const [requests, setRequests] = useState<MaintenanceRequest[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [filterStatus, setFilterStatus] = useState<
    "all" | "pending" | "in_progress" | "completed"
  >("all");
  const [formData, setFormData] = useState<CreateMaintenanceRequestData>({
    room_id: 0,
    title: "",
    description: "",
  });

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const { sort, toggle } = useSort(() => setCurrentPage(1));

  useEffect(() => {
    setCurrentPage(1);
  }, [filterStatus]);

  useEffect(() => {
    fetchRequests();
    fetchRooms();
  }, []);

  const fetchRequests = async () => {
    try {
      const data = await maintenanceService.getMaintenanceRequests();
      setRequests(data);
    } catch (error) {
      console.error("Error fetching maintenance requests:", error);
      showAlert({
        message: "ไม่สามารถโหลดข้อมูลการแจ้งซ่อมได้",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchRooms = async () => {
    try {
      const data = await roomService.getRooms();
      setRooms(data);
    } catch (error) {
      console.error("Error fetching rooms:", error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await maintenanceService.createMaintenanceRequest(formData);
      showAlert({ message: "สร้างรายการแจ้งซ่อมสำเร็จ", type: "success" });
      setShowForm(false);
      setFormData({ room_id: 0, title: "", description: "" });
      fetchRequests();
    } catch (error) {
      console.error("Error creating maintenance request:", error);
      showAlert({ message: "เกิดข้อผิดพลาดในการบันทึกข้อมูล", type: "error" });
    }
  };

  const handleStatusUpdate = async (
    id: number,
    status: "pending" | "in_progress" | "completed"
  ) => {
    try {
      let cost: number | undefined;
      if (status === "completed") {
        const costStr = prompt("กรุณาใส่ค่าใช้จ่ายในการซ่อม (บาท):");
        if (costStr === null) return; // User cancelled
        cost = parseFloat(costStr);
        if (isNaN(cost) || cost < 0) {
          showAlert({
            message: "กรุณาใส่ค่าใช้จ่ายที่ถูกต้อง",
            type: "warning",
          });
          return;
        }
      }

      await maintenanceService.updateMaintenanceStatus(id, status, cost);
      showAlert({ message: "อัปเดตสถานะสำเร็จ", type: "success" });
      fetchRequests();
    } catch (error) {
      console.error("Error updating status:", error);
      showAlert({ message: "ไม่สามารถอัปเดตสถานะได้", type: "error" });
    }
  };

  const handleCancel = () => {
    setShowForm(false);
    setFormData({ room_id: 0, title: "", description: "" });
  };

  const getStatusBadge = (status: MaintenanceRequest["status"]) => {
    switch (status) {
      case "pending":
        return <StatusPill tone="warning">รอดำเนินการ</StatusPill>;
      case "in_progress":
        return <StatusPill tone="info">กำลังดำเนินการ</StatusPill>;
      case "completed":
        return <StatusPill tone="success">เสร็จสิ้น</StatusPill>;
      default:
        return null;
    }
  };

  const filteredRequests = requests.filter((request) => {
    if (filterStatus === "all") return true;
    return request.status === filterStatus;
  });

  const totalPages = Math.ceil(filteredRequests.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedRequests = sortRows(filteredRequests, sort, {
    house: (r) => rooms.find((room) => room.room_id === r.room_id)?.house_number,
    date: (r) => r.reported_date,
    cost: (r) => Number(r.cost) || null,
    status: (r) => r.status,
  }).slice(startIndex, endIndex);

  return (
    <div className="p-4 lg:p-8 font-sans">
      <div className="flex flex-col lg:flex-row lg:justify-between lg:items-center gap-4 mb-6">
        <h1 className="text-xl lg:text-3xl font-bold text-gray-800">รายการแจ้งซ่อม</h1>
        {!showForm && (
          <button
            onClick={() => setShowForm(true)}
            className="bg-emerald-600 text-white px-6 py-3 lg:py-2 rounded-lg hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2 shadow-md touch-target w-full lg:w-auto"
          >
            + แจ้งซ่อมใหม่
          </button>
        )}
      </div>

      <Dialog
        isOpen={showForm}
        onClose={handleCancel}
        title="แจ้งซ่อมใหม่"
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="request-room" className="block text-sm font-medium text-gray-700 mb-1">
                ห้อง <span className="text-red-500">*</span>
              </label>
              <Select
                id="request-room"
                className="w-full"
                required
                placeholder="เลือกห้อง"
                value={formData.room_id}
                onChange={(room_id) => setFormData({ ...formData, room_id })}
                options={rooms.map((room) => ({ value: room.room_id, label: `บ้านเลขที่ ${room.house_number}` }))}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                หัวข้อ <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.title}
                onChange={(e) =>
                  setFormData({ ...formData, title: e.target.value })
                }
                className="w-full px-3 py-3 lg:py-2 min-h-[44px] border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500 text-base lg:text-sm"
                placeholder="เช่น ท่อน้ำรั่ว"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                รายละเอียด
              </label>
              <textarea
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                className="w-full px-3 py-3 lg:py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500 text-base lg:text-sm"
                placeholder="รายละเอียดปัญหา"
                rows={3}
              />
            </div>
          </div>
          <div className="flex gap-2 pt-4 max-lg:flex-col">
            <button
              type="submit"
              className="flex-1 bg-emerald-600 text-white px-6 py-3 rounded-lg hover:bg-emerald-700 transition-colors touch-target font-semibold text-sm"
            >
              แจ้งซ่อม
            </button>
            <button
              type="button"
              onClick={handleCancel}
              className="flex-1 bg-gray-300 text-gray-700 px-6 py-3 rounded-lg hover:bg-gray-400 transition-colors touch-target font-semibold text-sm"
            >
              ยกเลิก
            </button>
          </div>
        </form>
      </Dialog>

      <div className="mb-4">
        <div className="flex gap-2 items-center select-none overflow-x-auto scrollbar-none flex-nowrap -mx-4 px-4 lg:mx-0 lg:px-0 lg:flex-wrap">
          <button
            onClick={() => setFilterStatus("all")}
            className={`px-4 py-1.5 rounded-full border text-xs font-semibold transition-all duration-150 cursor-pointer select-none touch-target flex-shrink-0 ${
              filterStatus === "all"
                ? "bg-primary text-white border-primary ring-2 ring-primary/20"
                : "bg-white text-ink border-border hover:bg-surface hover:border-border"
            }`}
          >
            ทั้งหมด
          </button>
          <button
            onClick={() => setFilterStatus("pending")}
            className={`px-4 py-1.5 rounded-full border text-xs font-semibold transition-all duration-150 cursor-pointer select-none touch-target flex-shrink-0 ${
              filterStatus === "pending"
                ? "bg-warning text-white border-warning ring-2 ring-warning/20"
                : "bg-white text-ink border-border hover:bg-surface hover:border-border"
            }`}
          >
            รอดำเนินการ
          </button>
          <button
            onClick={() => setFilterStatus("in_progress")}
            className={`px-4 py-1.5 rounded-full border text-xs font-semibold transition-all duration-150 cursor-pointer select-none touch-target flex-shrink-0 ${
              filterStatus === "in_progress"
                ? "bg-info text-white border-info ring-2 ring-info/20"
                : "bg-white text-ink border-border hover:bg-surface hover:border-border"
            }`}
          >
            กำลังดำเนินการ
          </button>
          <button
            onClick={() => setFilterStatus("completed")}
            className={`px-4 py-1.5 rounded-full border text-xs font-semibold transition-all duration-150 cursor-pointer select-none touch-target flex-shrink-0 ${
              filterStatus === "completed"
                ? "bg-success text-white border-success ring-2 ring-success/20"
                : "bg-white text-ink border-border hover:bg-surface hover:border-border"
            }`}
          >
            เสร็จสิ้น
          </button>
        </div>
      </div>

      {loading && <LoadingStatus label="กำลังโหลดข้อมูลแจ้งซ่อม" />}

      <div className="hidden lg:block bg-white rounded-lg border border-border shadow-medium overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <SortTh label="บ้าน" sortKey="house" sort={sort} onSort={toggle} />
              <th>รายละเอียด</th>
              <SortTh label="วันที่แจ้ง" sortKey="date" sort={sort} onSort={toggle} />
              <SortTh label="ค่าใช้จ่าย" sortKey="cost" sort={sort} onSort={toggle} />
              <SortTh label="สถานะ" sortKey="status" sort={sort} onSort={toggle} />
              <th className="text-right">จัดการ</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <Repeat times={10}>
                <tr aria-hidden="true">
                  <td className="font-medium">
                    <Sk>บ้านเลขที่ 12</Sk>
                  </td>
                  <td>
                    <TwoLine primary={<Sk>ก๊อกน้ำรั่ว</Sk>} secondary={<Sk>รายละเอียดปัญหาที่แจ้ง</Sk>} />
                  </td>
                  <td>
                    <Sk>1/1/2569</Sk>
                  </td>
                  <td>
                    <Sk>฿0,000</Sk>
                  </td>
                  <td>
                    <StatusPill tone="neutral" className="skeleton">รอดำเนินการ</StatusPill>
                  </td>
                  <td>
                    <div className="flex h-9 items-center justify-end">
                      <Sk className="h-8 px-3.5 text-xs font-medium rounded-full inline-flex items-center">เริ่มดำเนินการ</Sk>
                    </div>
                  </td>
                </tr>
              </Repeat>
            ) : paginatedRequests.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-muted">
                  ไม่พบข้อมูลการแจ้งซ่อม
                </td>
              </tr>
            ) : (
              paginatedRequests.map((request) => {
                const room = rooms.find((r) => r.room_id === request.room_id);
                return (
                  <tr key={request.request_id}>
                    <td className="font-medium">
                      {room ? `บ้านเลขที่ ${room.house_number}` : `Room #${request.room_id}`}
                    </td>
                    <td>
                      <TwoLine
                        primary={request.title}
                        secondary={<div className="max-w-xs truncate">{request.description || "-"}</div>}
                      />
                    </td>
                    <td className="tabular-nums">{new Date(request.reported_date).toLocaleDateString("th-TH")}</td>
                    <td className="tabular-nums">
                      {Number(request.cost) > 0 ? `฿${Number(request.cost).toLocaleString()}` : "-"}
                    </td>
                    <td>{getStatusBadge(request.status)}</td>
                    <td>
                      <div className="flex h-9 items-center justify-end">
                        {request.status === "pending" && (
                          <button
                            onClick={() => handleStatusUpdate(request.request_id, "in_progress")}
                            className="h-8 px-3.5 text-xs font-medium rounded-full bg-surface text-ink hover:bg-primary hover:text-white transition-colors duration-150 cursor-pointer"
                          >
                            เริ่มดำเนินการ
                          </button>
                        )}
                        {request.status === "in_progress" && (
                          <button
                            onClick={() => handleStatusUpdate(request.request_id, "completed")}
                            className="h-8 px-3.5 text-xs font-medium rounded-full bg-success-light text-success hover:bg-success hover:text-white transition-colors duration-150 cursor-pointer"
                          >
                            ทำเสร็จแล้ว
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="lg:hidden flex flex-col gap-3">
        {loading ? (
<Repeat times={5}>
<div aria-hidden="true" className="sk-item mobile-card flex flex-col gap-3">
<div className="flex justify-between items-start">
<div className="flex flex-col">
<span className="font-bold text-base"><Sk>ท่อน้ำรั่ว</Sk></span>
<span className="text-[10px] mt-0.5"><Sk>ห้อง บ้านหลังที่ 1 · แจ้งเมื่อ: 1/1/2569</Sk></span>
</div>
<StatusPill tone="neutral" className="skeleton">รอดำเนินการ</StatusPill>
</div>
<div className="flex flex-col gap-1.5 text-xs py-2 bg-surface rounded px-3">
<div><Sk>รายละเอียด: รายละเอียดปัญหาที่แจ้ง</Sk></div>
<div className="border-t border-border-subtle/50 pt-1 mt-1 flex justify-between">
<Sk>ค่าใช้จ่าย:</Sk>
<Sk>ยังไม่ระบุ</Sk>
</div>
</div>
<div className="flex gap-2 pt-2 border-t border-border-subtle">
<Sk className="flex-1 min-h-[44px] rounded-lg border border-transparent font-medium text-sm flex items-center justify-center">เริ่มดำเนินการ</Sk>
</div>
</div>
</Repeat>
) : paginatedRequests.length === 0 ? (
          <div className="py-8 text-center text-gray-500 bg-white rounded-lg border border-border-subtle">
            ไม่พบข้อมูลการแจ้งซ่อม
          </div>
        ) : (
          paginatedRequests.map((request) => {
            const room = rooms.find((r) => r.room_id === request.room_id);
            const roomName = room ? `ห้อง ${room.house_number}` : `Room #${request.room_id}`;
            return (
              <div key={request.request_id} className="mobile-card flex flex-col gap-3 animate-in fade-in duration-150">
                <div className="flex justify-between items-start">
                  <div className="flex flex-col">
                    <span className="font-bold text-ink text-base select-all">{request.title}</span>
                    <span className="text-[10px] text-muted font-sans mt-0.5 select-all">
                      {roomName} · แจ้งเมื่อ: {new Date(request.reported_date).toLocaleDateString("th-TH")}
                    </span>
                  </div>
                  {getStatusBadge(request.status)}
                </div>

                <div className="flex flex-col gap-1.5 text-xs text-gray-700 py-2 bg-surface rounded px-3 select-all">
                  <div>📝 รายละเอียด: {request.description || "-"}</div>
                  <div className="border-t border-border-subtle/50 pt-1 mt-1 font-semibold flex justify-between select-none">
                    <span>ค่าใช้จ่าย:</span>
                    <span className={Number(request.cost) > 0 ? "text-error font-mono font-bold" : "text-muted italic"}>
                      {Number(request.cost) > 0 ? `฿${Number(request.cost).toLocaleString()}` : "ยังไม่ระบุ"}
                    </span>
                  </div>
                </div>

                <div className="flex gap-2 pt-2 border-t border-border-subtle">
                  {request.status === "pending" && (
                    <button
                      onClick={() => handleStatusUpdate(request.request_id, "in_progress")}
                      className="flex-grow min-h-[44px] rounded-lg bg-primary text-white active:bg-primary-hover font-medium text-sm flex items-center justify-center cursor-pointer gap-1.5"
                    >
                      🔧 เริ่มดำเนินการ
                    </button>
                  )}
                  {request.status === "in_progress" && (
                    <button
                      onClick={() => handleStatusUpdate(request.request_id, "completed")}
                      className="flex-grow min-h-[44px] rounded-lg bg-success text-white active:bg-success-hover font-medium text-sm flex items-center justify-center cursor-pointer gap-1.5"
                    >
                      ✅ ทำเสร็จแล้ว
                    </button>
                  )}
                  {request.status === "completed" && (
                    <div className="flex-1 text-center py-2.5 text-xs text-muted font-sans font-medium bg-surface rounded border border-border-subtle/50 select-none">
                      ซ่อมแซมเสร็จสิ้นแล้ว
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="mt-4">
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={filteredRequests.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
        />
      </div>
    </div>
  );
}
