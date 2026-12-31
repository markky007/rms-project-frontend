import { useState, useEffect } from "react";
import { Plus } from "lucide-react";
import Dialog from "../components/Dialog";
import roomService, {
  type Room,
  type CreateRoomData,
} from "../services/roomService";
import tenantService, { type Tenant } from "../services/tenantService";
import { useAlert } from "../hooks/useAlert";
import Pagination from "../components/Pagination";
import { LoadingStatus, Repeat, Sk } from "../components/primitives/Skeleton";

export default function RoomManagement() {
  const { showAlert } = useAlert();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [formData, setFormData] = useState<CreateRoomData>({
    house_number: "",
    bedrooms: 1,
    bathrooms: 1,
    base_rent: 0,
    status: "vacant",
    current_tenant_id: null,
    water_rate: 18.0,
    elec_rate: 7.0,
  });

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    setCurrentPage(1);
  }, [rooms.length]);

  useEffect(() => {
    fetchRooms();
    fetchTenants();
  }, []);

  const fetchTenants = async () => {
    try {
      const data = await tenantService.getTenants();
      setTenants(data);
    } catch (error) {
      console.error("Error fetching tenants:", error);
    }
  };

  const fetchRooms = async () => {
    try {
      const data = await roomService.getRooms();
      setRooms(data);
    } catch (error) {
      console.error("Error fetching rooms:", error);
      showAlert({ message: "ไม่สามารถโหลดข้อมูลบ้านเช่าได้", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await roomService.updateRoom(editingId, formData);
        showAlert({ message: "อัปเดตข้อมูลห้องพักสำเร็จ", type: "success" });
      } else {
        await roomService.createRoom(formData);
        showAlert({ message: "เพิ่มห้องพักสำเร็จ", type: "success" });
      }
      handleCloseDialog();
      fetchRooms();
    } catch (error: any) {
      console.error("Error saving room:", error);
      const errorMessage =
        error.response?.data?.error || "เกิดข้อผิดพลาดในการบันทึกข้อมูล";
      showAlert({ message: errorMessage, type: "error" });
    }
  };

  const handleEdit = (room: Room) => {
    setEditingId(room.room_id);
    setFormData({
      house_number: room.house_number,
      bedrooms: room.bedrooms,
      bathrooms: room.bathrooms,
      base_rent: room.base_rent,
      status: room.status,
      current_tenant_id: room.current_tenant_id || null,
      water_rate: room.water_rate || 18.0,
      elec_rate: room.elec_rate || 7.0,
    });
    setShowDialog(true);
  };

  const handleDelete = async (id: number) => {
    try {
      setIsDeleting(true);
      await roomService.deleteRoom(id);
      showAlert({ message: "ลบห้องพักสำเร็จ", type: "success" });
      setDeleteConfirmId(null);
      fetchRooms();
    } catch (error: any) {
      console.error("Error deleting room:", error);
      const errorMessage =
        error.response?.data?.error || "ไม่สามารถลบห้องพักได้";
      showAlert({ message: errorMessage, type: "error" });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCloseDialog = () => {
    setShowDialog(false);
    setEditingId(null);
    setFormData({
      house_number: "",
      bedrooms: 1,
      bathrooms: 1,
      base_rent: 0,
      status: "vacant",
      current_tenant_id: null,
      water_rate: 18.0,
      elec_rate: 7.0,
    });
  };

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      vacant: { label: "ว่าง", className: "bg-green-100 text-green-800" },
      occupied: { label: "มีผู้เช่า", className: "bg-blue-100 text-blue-800" },
      reserved: { label: "จอง", className: "bg-yellow-100 text-yellow-800" },
      maintenance: { label: "ซ่อมแซม", className: "bg-red-100 text-red-800" },
    };

    const config =
      statusConfig[status as keyof typeof statusConfig] || statusConfig.vacant;
    return (
      <span
        className={`px-3 py-1 rounded-full text-xs font-semibold ${config.className}`}
      >
        {config.label}
      </span>
    );
  };

  const totalPages = Math.ceil(rooms.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedRooms = rooms.slice(startIndex, endIndex);

  return (
    <div className="p-4 lg:p-8 font-sans">
      <div className="flex flex-col lg:flex-row lg:justify-between lg:items-center gap-4 mb-6">
        <h1 className="text-xl lg:text-3xl font-bold text-gray-800">จัดการห้องพัก</h1>
        <button
          onClick={() => setShowDialog(true)}
          className="bg-emerald-600 text-white px-6 py-3 lg:py-2 rounded-lg hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2 shadow-md touch-target w-full lg:w-auto"
        >
          <Plus size={20} />
          เพิ่มห้องพัก
        </button>
      </div>

      <Dialog
        isOpen={showDialog}
        onClose={handleCloseDialog}
        title={editingId ? "แก้ไขข้อมูลห้องพัก" : "เพิ่มห้องพักใหม่"}
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                บ้านเลขที่ <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.house_number}
                onChange={(e) =>
                  setFormData({ ...formData, house_number: e.target.value })
                }
                className="w-full px-3 py-3 lg:py-2 min-h-[44px] border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500 text-base lg:text-sm"
                placeholder="เช่น 123/45"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                จำนวนห้องนอน <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                required
                min="1"
                value={formData.bedrooms}
                onChange={(e) =>
                  setFormData({ ...formData, bedrooms: Number(e.target.value) })
                }
                className="w-full px-3 py-3 lg:py-2 min-h-[44px] border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500 text-base lg:text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                จำนวนห้องน้ำ <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                required
                min="1"
                value={formData.bathrooms}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    bathrooms: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-3 lg:py-2 min-h-[44px] border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500 text-base lg:text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                ค่าเช่า (บาท/เดือน) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                required
                min="0"
                step="0.01"
                value={formData.base_rent}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    base_rent: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-3 lg:py-2 min-h-[44px] border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500 text-base lg:text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                ค่าน้ำ (บาท/หน่วย)
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.water_rate}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    water_rate: parseFloat(e.target.value),
                  })
                }
                className="w-full px-3 py-3 lg:py-2 min-h-[44px] border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500 text-base lg:text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                ค่าไฟ (บาท/หน่วย)
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.elec_rate}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    elec_rate: parseFloat(e.target.value),
                  })
                }
                className="w-full px-3 py-3 lg:py-2 min-h-[44px] border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500 text-base lg:text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                สถานะ
              </label>
              <select
                value={formData.status}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    status: e.target.value as any,
                  })
                }
                className="w-full px-3 py-3 lg:py-2 min-h-[44px] border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500 text-base lg:text-sm"
              >
                <option value="vacant">ว่าง</option>
                <option value="occupied">มีผู้เช่า</option>
                <option value="reserved">จอง</option>
                <option value="maintenance">ซ่อมแซม</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                ผู้เช่า
              </label>
              <select
                value={formData.current_tenant_id || ""}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    current_tenant_id: e.target.value
                      ? Number(e.target.value)
                      : null,
                  })
                }
                className="w-full px-3 py-3 lg:py-2 min-h-[44px] border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500 text-base lg:text-sm"
              >
                <option value="">ไม่มีผู้เช่า</option>
                {tenants.map((tenant) => (
                  <option key={tenant.tenant_id} value={tenant.tenant_id}>
                    {tenant.full_name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex gap-2 pt-4 max-lg:flex-col">
            <button
              type="submit"
              className="flex-1 bg-emerald-600 text-white px-6 py-3 rounded-lg hover:bg-emerald-700 transition-colors touch-target font-semibold text-sm"
            >
              {editingId ? "บันทึกการแก้ไข" : "เพิ่มบ้านเช่า"}
            </button>
            <button
              type="button"
              onClick={handleCloseDialog}
              className="flex-1 bg-gray-300 text-gray-700 px-6 py-3 rounded-lg hover:bg-gray-400 transition-colors touch-target font-semibold text-sm"
            >
              ยกเลิก
            </button>
          </div>
        </form>
      </Dialog>

      {loading && <LoadingStatus label="กำลังโหลดข้อมูลห้องพัก" />}

      <div className="hidden lg:block bg-white rounded-lg border border-border shadow-medium overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="whitespace-nowrap px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                บ้านเลขที่
              </th>
              <th className="whitespace-nowrap px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                เรท (น้ำ/ไฟ)
              </th>
              <th className="whitespace-nowrap px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                ห้องนอน
              </th>
              <th className="whitespace-nowrap px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                ห้องน้ำ
              </th>
              <th className="whitespace-nowrap px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                ค่าเช่า (บาท/เดือน)
              </th>
              <th className="whitespace-nowrap px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                ผู้เช่าปัจจุบัน
              </th>
              <th className="whitespace-nowrap px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                สถานะ
              </th>
              <th className="whitespace-nowrap px-3 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                จัดการ
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {loading ? (
<Repeat times={10}>
<tr aria-hidden="true">
<td className="px-3 py-4 whitespace-nowrap font-medium">
<Sk>บ้านเลขที่ 1</Sk>
</td>
<td className="px-3 py-4 whitespace-nowrap">
<Sk>18/7</Sk>
</td>
<td className="px-3 py-4 whitespace-nowrap">
<Sk>2</Sk>
</td>
<td className="px-3 py-4 whitespace-nowrap">
<Sk>1</Sk>
</td>
<td className="px-3 py-4 whitespace-nowrap">
<Sk>฿3,500</Sk>
</td>
<td className="px-3 py-4 whitespace-nowrap">
<Sk className="font-medium">นายสมชาย ใจดี</Sk>
</td>
<td className="px-3 py-4 whitespace-nowrap">
<Sk className="px-3 py-1 rounded-full text-xs font-semibold">มีผู้เช่า</Sk>
</td>
<td className="px-3 py-4 whitespace-nowrap text-right text-sm font-medium">
<div className="flex justify-end gap-2">
<Sk className="h-8 px-3.5 text-xs font-medium rounded-full inline-flex items-center">แก้ไข</Sk>
<Sk className="h-8 px-3.5 text-xs font-medium rounded-full inline-flex items-center">ลบ</Sk>
</div>
</td>
</tr>
</Repeat>
) : rooms.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-3 py-4 text-center text-gray-500">
                  ไม่พบข้อมูลบ้านเช่า
                </td>
              </tr>
            ) : (
              paginatedRooms.map((room) => (
                <tr key={room.room_id} className="hover:bg-gray-50">
                  <td className="px-3 py-4 whitespace-nowrap font-medium text-gray-900">
                    {room.house_number}
                  </td>
                  <td className="px-3 py-4 whitespace-nowrap text-gray-700">
                    {room.water_rate}/{room.elec_rate}
                  </td>
                  <td className="px-3 py-4 whitespace-nowrap text-gray-700">
                    {room.bedrooms}
                  </td>
                  <td className="px-3 py-4 whitespace-nowrap text-gray-700">
                    {room.bathrooms}
                  </td>
                  <td className="px-3 py-4 whitespace-nowrap text-gray-700">
                    ฿{Number(room.base_rent).toLocaleString()}
                  </td>
                  <td className="px-3 py-4 whitespace-nowrap text-gray-700">
                    {room.tenant_name ? (
                      <div>
                        <div className="font-medium text-gray-900">
                          {room.tenant_name}
                        </div>
                        {room.tenant_phone && (
                          <div className="text-sm text-gray-500">
                            {room.tenant_phone}
                          </div>
                        )}
                      </div>
                    ) : (
                      <span className="text-gray-400">-</span>
                    )}
                  </td>
                  <td className="px-3 py-4 whitespace-nowrap">
                    {getStatusBadge(room.status)}
                  </td>
                  <td className="px-3 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => handleEdit(room)}
                        className="h-8 px-3.5 text-xs font-medium rounded-full bg-surface text-ink hover:bg-primary hover:text-white transition-all duration-150 inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        แก้ไข
                      </button>
                      <button
                        onClick={() => setDeleteConfirmId(room.room_id)}
                        className="h-8 px-3.5 text-xs font-medium rounded-full bg-error-light text-error hover:bg-error hover:text-white transition-all duration-150 inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        ลบ
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="lg:hidden flex flex-col gap-3">
        {loading ? (
<Repeat times={10}>
<div aria-hidden="true" className="sk-item mobile-card flex flex-col gap-3">
<div className="flex justify-between items-start">
<div className="flex flex-col">
<span className="font-bold text-base"><Sk>บ้านหลังที่ 1</Sk></span>
<span className="text-[10px] mt-0.5"><Sk>เรท น้ำ: 18 | ไฟ: 7</Sk></span>
</div>
<Sk className="px-3 py-1 rounded-full text-xs font-semibold">มีผู้เช่า</Sk>
</div>
<div className="grid grid-cols-2 gap-2 text-xs py-2 bg-surface rounded px-3">
<div><Sk>นอน: 2 ห้อง</Sk></div>
<div><Sk>น้ำ: 1 ห้อง</Sk></div>
<div className="col-span-2 border-t border-border-subtle/50 my-1" />
<div className="col-span-2"><Sk>ผู้เช่า: นายสมชาย ใจดี (0812345678)</Sk></div>
</div>
<div className="flex justify-between items-center py-1.5 border-t border-border-subtle">
<span className="text-xs"><Sk>ค่าเช่ารายเดือน</Sk></span>
<span className="font-mono text-sm font-bold"><Sk>฿3,500</Sk></span>
</div>
<div className="flex gap-2 pt-2 border-t border-border-subtle">
<Sk className="flex-1 min-h-[44px] rounded-lg border border-transparent font-medium text-sm flex items-center justify-center">แก้ไข</Sk>
<Sk className="flex-1 min-h-[44px] rounded-lg border border-transparent font-medium text-sm flex items-center justify-center">ลบ</Sk>
</div>
</div>
</Repeat>
) : rooms.length === 0 ? (
          <div className="py-8 text-center text-gray-500 bg-white rounded-lg border border-border-subtle">
            ไม่พบข้อมูลบ้านเช่า
          </div>
        ) : (
          paginatedRooms.map((room) => {
            const statusBadge = getStatusBadge(room.status);
            return (
              <div key={room.room_id} className="mobile-card flex flex-col gap-3 animate-in fade-in duration-150">
                <div className="flex justify-between items-start">
                  <div className="flex flex-col">
                    <span className="font-bold text-ink text-base select-all">{room.house_number}</span>
                    <span className="text-[10px] text-muted font-sans mt-0.5">
                      เรท น้ำ: {room.water_rate || 18.0} | ไฟ: {room.elec_rate || 7.0}
                    </span>
                  </div>
                  {statusBadge}
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs text-gray-700 py-2 bg-surface rounded px-3">
                  <div>🛏 นอน: {room.bedrooms} ห้อง</div>
                  <div>🚿 น้ำ: {room.bathrooms} ห้อง</div>
                  <div className="col-span-2 border-t border-border-subtle/50 my-1" />
                  <div className="col-span-2 overflow-hidden truncate">
                    👤 ผู้เช่า: {room.tenant_name ? (
                      <span className="font-semibold text-ink select-all">{room.tenant_name} {room.tenant_phone && `(${room.tenant_phone})`}</span>
                    ) : (
                      <span className="text-muted italic">ไม่มีผู้เช่า</span>
                    )}
                  </div>
                </div>

                <div className="flex justify-between items-center py-1.5 border-t border-border-subtle select-none">
                  <span className="text-xs text-muted">ค่าเช่ารายเดือน</span>
                  <span className="font-mono text-sm text-primary font-bold">฿{Number(room.base_rent).toLocaleString()}</span>
                </div>

                <div className="flex gap-2 pt-2 border-t border-border-subtle">
                  <button
                    onClick={() => handleEdit(room)}
                    className="flex-1 min-h-[44px] rounded-lg bg-surface text-ink active:bg-border border border-border-subtle font-medium text-sm flex items-center justify-center cursor-pointer"
                  >
                    แก้ไข
                  </button>
                  <button
                    onClick={() => setDeleteConfirmId(room.room_id)}
                    className="flex-1 min-h-[44px] rounded-lg bg-error-light text-error active:bg-error/20 font-medium text-sm flex items-center justify-center cursor-pointer"
                  >
                    ลบ
                  </button>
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
          totalItems={rooms.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
        />
      </div>

      <Dialog
        isOpen={deleteConfirmId !== null}
        onClose={() => setDeleteConfirmId(null)}
        title="ยืนยันการลบ"
        size="sm"
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-gray-600">
            คุณแน่ใจหรือไม่ที่จะลบบ้านเช่านี้ออกจากระบบ? การดำเนินการนี้ไม่สามารถย้อนกลับได้
          </p>
          <div className="flex gap-2 pt-2 max-lg:flex-col">
            <button
              onClick={() => handleDelete(deleteConfirmId!)}
              disabled={isDeleting}
              className="flex-1 bg-red-600 text-white px-6 py-3 rounded-lg hover:bg-red-700 transition-colors touch-target font-semibold text-sm text-center"
            >
              {isDeleting ? "กำลังลบ..." : "ลบข้อมูล"}
            </button>
            <button
              onClick={() => setDeleteConfirmId(null)}
              className="flex-1 bg-gray-300 text-gray-700 px-6 py-3 rounded-lg hover:bg-gray-400 transition-colors touch-target font-semibold text-sm text-center"
            >
              ยกเลิก
            </button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
