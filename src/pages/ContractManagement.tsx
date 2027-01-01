import { useState, useEffect } from "react";
import { Ban, Eye, Trash2 } from "lucide-react";
import Dialog from "../components/Dialog";
import contractService, {
  type Contract,
  type CreateContractData,
} from "../services/contractService";
import roomService, { type Room } from "../services/roomService";
import tenantService, { type Tenant } from "../services/tenantService";
import { useAlert } from "../hooks/useAlert";
import Pagination from "../components/Pagination";
import Select from "../components/primitives/Select";
import ActionMenu from "../components/primitives/ActionMenu";
import { SortTh, StatusPill, TwoLine, useSort } from "../components/patterns/Table";
import { sortRows } from "../utils/tableSort";
import DatePicker from "../components/primitives/DatePicker";
import { LoadingStatus, Repeat, Sk } from "../components/primitives/Skeleton";

export default function ContractManagement() {
  const { showAlert } = useAlert();
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [selectedContract, setSelectedContract] = useState<Contract | null>(
    null
  );
  const [editingId, setEditingId] = useState<number | null>(null);
  const [filterStatus, setFilterStatus] = useState<
    "all" | "active" | "inactive"
  >("all");
  const [formData, setFormData] = useState<CreateContractData>({
    room_id: 0,
    tenant_id: 0,
    start_date: "",
    end_date: "",
    deposit: 0,
    rent_amount: 0,
  });

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const { sort, toggle } = useSort(() => setCurrentPage(1));

  useEffect(() => {
    setCurrentPage(1);
  }, [filterStatus]);

  useEffect(() => {
    fetchContracts();
    fetchRooms();
    fetchTenants();
  }, []);

  const fetchContracts = async () => {
    try {
      const data = await contractService.getContracts();
      setContracts(data);
    } catch (error) {
      console.error("Error fetching contracts:", error);
      showAlert({ message: "ไม่สามารถโหลดข้อมูลสัญญาได้", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  const fetchRooms = async () => {
    try {
      const data = await roomService.getRooms();
      setRooms(
        data.filter((r) => r.status === "vacant" || r.status === "reserved")
      );
    } catch (error) {
      console.error("Error fetching rooms:", error);
    }
  };

  const fetchTenants = async () => {
    try {
      const data = await tenantService.getTenants();
      setTenants(data);
    } catch (error) {
      console.error("Error fetching tenants:", error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await contractService.updateContract(editingId, formData);
        showAlert({ message: "อัปเดตสัญญาสำเร็จ", type: "success" });
      } else {
        await contractService.createContract(formData);
        showAlert({ message: "สร้างสัญญาสำเร็จ", type: "success" });
      }
      setShowForm(false);
      setEditingId(null);
      resetForm();
      fetchContracts();
      fetchRooms();
    } catch (error) {
      console.error("Error saving contract:", error);
      showAlert({ message: "เกิดข้อผิดพลาดในการบันทึกข้อมูล", type: "error" });
    }
  };

  const handleTerminate = async (id: number) => {
    if (!confirm("คุณแน่ใจหรือไม่ที่จะยกเลิกสัญญานี้?")) {
      return;
    }
    try {
      await contractService.terminateContract(id);
      showAlert({ message: "ยกเลิกสัญญาเช่าสำเร็จ", type: "success" });
      fetchContracts();
      fetchRooms();
    } catch (error) {
      console.error("Error terminating contract:", error);
      showAlert({ message: "ไม่สามารถยกเลิกสัญญาได้", type: "error" });
    }
  };

  const handleDelete = async (id: number) => {
    if (
      !confirm(
        "คุณแน่ใจหรือไม่ที่จะลบข้อมูลสัญญานี้? การกระทำนี้ไม่สามารถกู้คืนได้"
      )
    ) {
      return;
    }
    try {
      await contractService.deleteContract(id);
      showAlert({ message: "ลบสัญญาสำเร็จ", type: "success" });
      fetchContracts();
      fetchRooms();
    } catch (error) {
      console.error("Error deleting contract:", error);
      showAlert({ message: "ไม่สามารถลบสัญญาได้", type: "error" });
    }
  };

  const handleViewDetails = (contract: Contract) => {
    setSelectedContract(contract);
    setShowDetails(true);
  };

  const resetForm = () => {
    setFormData({
      room_id: 0,
      tenant_id: 0,
      start_date: "",
      end_date: "",
      deposit: 0,
      rent_amount: 0,
    });
  };

  const handleCancel = () => {
    setShowForm(false);
    setEditingId(null);
    resetForm();
  };

  const filteredContracts = contracts.filter((contract) => {
    if (filterStatus === "active") return contract.is_active;
    if (filterStatus === "inactive") return !contract.is_active;
    return true;
  });

  const totalPages = Math.ceil(filteredContracts.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedContracts = sortRows(filteredContracts, sort, {
    room: (c) => c.house_number,
    tenant: (c) => c.tenant_name,
    end: (c) => c.end_date,
    rent: (c) => Number(c.rent_amount),
    status: (c) => (c.is_active ? 0 : 1),
  }).slice(startIndex, endIndex);

  // How far through its term a contract is, and the days until (or since) it ends.
  const term = (contract: Contract) => {
    const start = new Date(contract.start_date).getTime();
    const end = new Date(contract.end_date).getTime();
    const elapsed = end > start ? (Date.now() - start) / (end - start) : 0;
    return {
      percent: Math.round(Math.min(1, Math.max(0, elapsed)) * 100),
      daysLeft: Math.ceil((end - Date.now()) / 86_400_000),
    };
  };

  return (
    <div className="p-4 lg:p-8 font-sans">
      <div className="flex flex-col lg:flex-row lg:justify-between lg:items-center gap-4 mb-6">
        <h1 className="text-xl lg:text-3xl font-bold text-gray-800">จัดการสัญญาเช่า</h1>
        {!showForm && (
          <button
            onClick={() => setShowForm(true)}
            className="bg-emerald-600 text-white px-6 py-3 lg:py-2 rounded-lg hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2 shadow-md touch-target w-full lg:w-auto"
          >
            + สร้างสัญญาใหม่
          </button>
        )}
      </div>

      <Dialog
        isOpen={showForm}
        onClose={handleCancel}
        title={editingId ? "แก้ไขสัญญา" : "สร้างสัญญาใหม่"}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="contract-room" className="block text-sm font-medium text-gray-700 mb-1">
                ห้อง <span className="text-red-500">*</span>
              </label>
              <Select
                id="contract-room"
                className="w-full"
                required
                placeholder="เลือกห้อง"
                value={formData.room_id}
                onChange={(roomId) => {
                  const selectedRoom = rooms.find((r) => r.room_id === roomId);
                  setFormData({
                    ...formData,
                    room_id: roomId,
                    rent_amount: selectedRoom ? selectedRoom.base_rent : 0,
                  });
                }}
                options={rooms.map((room) => ({ value: room.room_id, label: `บ้านเลขที่ ${room.house_number}` }))}
              />
            </div>
            <div>
              <label htmlFor="contract-tenant" className="block text-sm font-medium text-gray-700 mb-1">
                ผู้เช่า <span className="text-red-500">*</span>
              </label>
              <Select
                id="contract-tenant"
                className="w-full"
                required
                placeholder="เลือกผู้เช่า"
                value={formData.tenant_id}
                onChange={(tenant_id) => setFormData({ ...formData, tenant_id })}
                options={tenants.map((tenant) => ({ value: tenant.tenant_id, label: tenant.full_name }))}
              />
            </div>
            <div>
              <label htmlFor="contract-start_date" className="block text-sm font-medium text-gray-700 mb-1">
                วันที่เริ่มสัญญา <span className="text-red-500">*</span>
              </label>
              <DatePicker
                id="contract-start_date"
                required
                value={formData.start_date}
                onChange={(start_date) => setFormData({ ...formData, start_date })}
                className="w-full px-3 py-3 lg:py-2 min-h-[44px] border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500 text-base lg:text-sm"
              />
            </div>
            <div>
              <label htmlFor="contract-end_date" className="block text-sm font-medium text-gray-700 mb-1">
                วันที่สิ้นสุดสัญญา <span className="text-red-500">*</span>
              </label>
              <DatePicker
                id="contract-end_date"
                required
                value={formData.end_date}
                onChange={(end_date) => setFormData({ ...formData, end_date })}
                openOn={formData.start_date}
                className="w-full px-3 py-3 lg:py-2 min-h-[44px] border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500 text-base lg:text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                ค่ามัดจำ (บาท) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                required
                step="0.01"
                value={formData.deposit}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    deposit: parseFloat(e.target.value),
                  })
                }
                className="w-full px-3 py-3 lg:py-2 min-h-[44px] border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500 text-base lg:text-sm"
                placeholder="0.00"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                ค่าเช่า (บาท/เดือน) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                required
                step="0.01"
                value={formData.rent_amount}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    rent_amount: parseFloat(e.target.value),
                  })
                }
                className="w-full px-3 py-3 lg:py-2 min-h-[44px] border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500 text-base lg:text-sm"
                placeholder="0.00"
              />
            </div>
          </div>
          <div className="flex gap-2 pt-4 max-lg:flex-col">
            <button
              type="submit"
              className="flex-grow bg-emerald-600 text-white px-6 py-3 rounded-lg hover:bg-emerald-700 transition-colors touch-target font-semibold text-sm"
            >
              {editingId ? "บันทึกการแก้ไข" : "สร้างสัญญา"}
            </button>
            <button
              type="button"
              onClick={handleCancel}
              className="flex-grow bg-gray-300 text-gray-700 px-6 py-3 rounded-lg hover:bg-gray-400 transition-colors touch-target font-semibold text-sm"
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
            onClick={() => setFilterStatus("active")}
            className={`px-4 py-1.5 rounded-full border text-xs font-semibold transition-all duration-150 cursor-pointer select-none touch-target flex-shrink-0 ${
              filterStatus === "active"
                ? "bg-success-light text-success border-success/30 ring-2 ring-success/20"
                : "bg-white text-ink border-border hover:bg-surface hover:border-border"
            }`}
          >
            ใช้งานอยู่
          </button>
          <button
            onClick={() => setFilterStatus("inactive")}
            className={`px-4 py-1.5 rounded-full border text-xs font-semibold transition-all duration-150 cursor-pointer select-none touch-target flex-shrink-0 ${
              filterStatus === "inactive"
                ? "bg-surface text-muted border-border/80 ring-2 ring-border/20"
                : "bg-white text-ink border-border hover:bg-surface hover:border-border"
            }`}
          >
            ยกเลิกแล้ว
          </button>
        </div>
      </div>

      {loading && <LoadingStatus label="กำลังโหลดข้อมูลสัญญาเช่า" />}

      <div className="hidden lg:block bg-white rounded-lg border border-border shadow-medium overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <SortTh label="ห้อง" sortKey="room" sort={sort} onSort={toggle} />
              <SortTh label="ผู้เช่า" sortKey="tenant" sort={sort} onSort={toggle} />
              <SortTh label="ระยะสัญญา" sortKey="end" sort={sort} onSort={toggle} />
              <SortTh label="ค่าเช่า/เดือน" sortKey="rent" sort={sort} onSort={toggle} />
              <SortTh label="สถานะ" sortKey="status" sort={sort} onSort={toggle} />
              <th className="w-14">
                <span className="sr-only">จัดการ</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <Repeat times={10}>
                <tr aria-hidden="true">
                  <td>
                    <TwoLine primary={<Sk>บ้านเลขที่ 12</Sk>} secondary={<Sk>สัญญา #00</Sk>} />
                  </td>
                  <td>
                    <TwoLine primary={<Sk>นายสมชาย ใจดี</Sk>} secondary={<Sk>0812345678</Sk>} />
                  </td>
                  <td>
                    <TwoLine
                      primary={<Sk>1/1/2569 – 31/12/2569</Sk>}
                      secondary={<Sk>ผ่านไปแล้ว 00%</Sk>}
                    />
                  </td>
                  <td>
                    <TwoLine primary={<Sk>฿3,500</Sk>} secondary={<Sk>มัดจำ ฿7,000</Sk>} />
                  </td>
                  <td>
                    <StatusPill tone="neutral" className="skeleton">ใช้งานอยู่</StatusPill>
                  </td>
                  <td>
                    <span className="skeleton block h-9 w-9" />
                  </td>
                </tr>
              </Repeat>
            ) : paginatedContracts.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-muted">
                  ไม่พบข้อมูลสัญญา
                </td>
              </tr>
            ) : (
              paginatedContracts.map((contract) => {
                const { percent, daysLeft } = term(contract);
                return (
                  <tr key={contract.contract_id}>
                    <td>
                      <TwoLine
                        primary={
                          contract.house_number
                            ? `บ้านเลขที่ ${contract.house_number}`
                            : `Room #${contract.room_id}`
                        }
                        secondary={`สัญญา #${contract.contract_id}`}
                      />
                    </td>
                    <td>
                      <TwoLine
                        primary={contract.tenant_name || `Tenant #${contract.tenant_id}`}
                        secondary={contract.tenant_phone}
                      />
                    </td>
                    <td className="tabular-nums">
                      <TwoLine
                        primary={`${new Date(contract.start_date).toLocaleDateString("th-TH")} – ${new Date(contract.end_date).toLocaleDateString("th-TH")}`}
                        secondary={
                          <span className="flex items-center gap-2">
                            <span aria-hidden="true" className="h-1 w-24 overflow-hidden rounded-full bg-border-subtle">
                              <span
                                className={`block h-full ${contract.is_active ? "bg-primary" : "bg-muted"}`}
                                style={{ width: `${percent}%` }}
                              />
                            </span>
                            ผ่านไปแล้ว {percent}%
                          </span>
                        }
                      />
                    </td>
                    <td className="tabular-nums">
                      <TwoLine
                        primary={`฿${Number(contract.rent_amount).toLocaleString()}`}
                        secondary={`มัดจำ ฿${Number(contract.deposit).toLocaleString()}`}
                      />
                    </td>
                    <td>
                      {contract.is_active ? (
                        <div className="flex flex-col">
                          {/* Short pill + one line stays inside the row's two-line height. */}
                          <StatusPill tone="success" className="!py-px">ใช้งานอยู่</StatusPill>
                          <div className="text-xs leading-4 text-muted">
                            {daysLeft >= 0 ? `เหลือ ${daysLeft} วัน` : `หมดอายุแล้ว ${-daysLeft} วัน`}
                          </div>
                        </div>
                      ) : (
                        <StatusPill tone="neutral">ยกเลิกแล้ว</StatusPill>
                      )}
                    </td>
                    <td>
                      <ActionMenu
                        label={`ตัวเลือกของสัญญา #${contract.contract_id}`}
                        actions={[
                          { label: "ดูรายละเอียด", icon: Eye, onSelect: () => handleViewDetails(contract) },
                          contract.is_active && {
                            label: "ยกเลิกสัญญา",
                            icon: Ban,
                            onSelect: () => handleTerminate(contract.contract_id),
                          },
                          { label: "ลบข้อมูล", icon: Trash2, danger: true, onSelect: () => handleDelete(contract.contract_id) },
                        ]}
                      />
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
<Repeat times={10}>
<div aria-hidden="true" className="sk-item mobile-card flex flex-col gap-3">
<div className="flex justify-between items-start">
<div className="flex flex-col">
<span className="font-bold text-base"><Sk>ห้อง บ้านหลังที่ 1</Sk></span>
<span className="text-[10px] mt-0.5"><Sk>เริ่ม: 1/1/2569 - สิ้นสุด: 31/12/2569</Sk></span>
</div>
<StatusPill tone="neutral" className="skeleton">ใช้งานอยู่</StatusPill>
</div>
<div className="grid grid-cols-2 gap-2 text-xs py-2 bg-surface rounded px-3">
<div className="truncate"><Sk>ผู้เช่า: นายสมชาย</Sk></div>
<div className="truncate"><Sk>เบอร์โทร: 0812345678</Sk></div>
<div className="col-span-2 border-t border-border-subtle/50 my-1" />
<div className="col-span-2 flex justify-between">
<Sk>มัดจำ: ฿7,000</Sk>
<Sk className="font-bold">ค่าเช่า: ฿3,500/ด.</Sk>
</div>
</div>
<div className="flex gap-2 pt-2 border-t border-border-subtle">
<Sk className="flex-1 min-h-[44px] rounded-lg border border-transparent font-medium text-sm flex items-center justify-center">รายละเอียด</Sk>
<Sk className="flex-1 min-h-[44px] rounded-lg border border-transparent font-medium text-sm flex items-center justify-center">ยกเลิกสัญญา</Sk>
</div>
</div>
</Repeat>
) : paginatedContracts.length === 0 ? (
          <div className="py-8 text-center text-gray-500 bg-white rounded-lg border border-border-subtle">
            ไม่พบข้อมูลสัญญา
          </div>
        ) : (
          paginatedContracts.map((contract) => (
            <div key={contract.contract_id} className="mobile-card flex flex-col gap-3 animate-in fade-in duration-150">
              <div className="flex justify-between items-start">
                <div className="flex flex-col">
                  <span className="font-bold text-ink text-base select-all">
                    {contract.house_number
                      ? `ห้อง ${contract.house_number}`
                      : `Room #${contract.room_id}`}
                  </span>
                  <span className="text-[10px] text-muted font-sans mt-0.5">
                    เริ่ม: {new Date(contract.start_date).toLocaleDateString("th-TH")} - สิ้นสุด: {new Date(contract.end_date).toLocaleDateString("th-TH")}
                  </span>
                </div>
                <StatusPill tone={contract.is_active ? "success" : "neutral"}>
                  {contract.is_active ? "ใช้งานอยู่" : "ยกเลิกแล้ว"}
                </StatusPill>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs text-gray-700 py-2 bg-surface rounded px-3">
                <div className="overflow-hidden truncate">👤 ผู้เช่า: <span className="font-semibold text-ink select-all">{contract.tenant_name || `Tenant #${contract.tenant_id}`}</span></div>
                <div className="overflow-hidden truncate">📞 เบอร์โทร: <span className="select-all">{contract.tenant_phone || "-"}</span></div>
                <div className="col-span-2 border-t border-border-subtle/50 my-1" />
                <div className="col-span-2 flex justify-between select-none">
                  <span>💵 มัดจำ: ฿{Number(contract.deposit).toLocaleString()}</span>
                  <span className="font-bold text-primary">ค่าเช่า: ฿{Number(contract.rent_amount).toLocaleString()}/ด.</span>
                </div>
              </div>

              <div className="flex gap-2 pt-2 border-t border-border-subtle">
                <button
                  onClick={() => handleViewDetails(contract)}
                  className="flex-1 min-h-[44px] rounded-lg bg-surface text-ink active:bg-border border border-border-subtle font-medium text-sm flex items-center justify-center cursor-pointer gap-1.5"
                >
                  👁 รายละเอียด
                </button>
                {contract.is_active && (
                  <button
                    onClick={() => handleTerminate(contract.contract_id)}
                    className="flex-1 min-h-[44px] rounded-lg bg-warning-light text-warning active:bg-warning/20 font-medium text-sm flex items-center justify-center cursor-pointer gap-1.5"
                  >
                    ยกเลิกสัญญา
                  </button>
                )}
                <button
                  onClick={() => handleDelete(contract.contract_id)}
                  className="p-2.5 min-h-[44px] min-w-[44px] rounded-lg bg-error-light text-error active:bg-error/20 border border-error/10 flex items-center justify-center cursor-pointer"
                  aria-label="ลบข้อมูลสัญญา"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="mt-4">
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={filteredContracts.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
        />
      </div>

      <Dialog
        isOpen={showDetails}
        onClose={() => setShowDetails(false)}
        title="รายละเอียดสัญญา"
        size="md"
      >
        {selectedContract && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 max-lg:grid-cols-1">
              <div>
                <label className="text-xs text-gray-500">เลขที่สัญญา</label>
                <p className="font-medium text-gray-900 select-all">
                  #{selectedContract.contract_id}
                </p>
              </div>
              <div>
                <label className="text-xs text-gray-500">สถานะ</label>
                <p className="mt-1">
                  <span
                    className={`px-2 py-1 rounded-full text-xs font-semibold ${
                      selectedContract.is_active
                        ? "bg-green-100 text-green-800"
                        : "bg-gray-100 text-gray-800"
                    }`}
                  >
                    {selectedContract.is_active ? "ใช้งานอยู่" : "ยกเลิกแล้ว"}
                  </span>
                </p>
              </div>
              <div>
                <label className="text-xs text-gray-500">บ้านเช่า</label>
                <p className="font-medium text-gray-900 select-all">
                  {selectedContract.house_number
                    ? `บ้านเลขที่ ${selectedContract.house_number}`
                    : `Room #${selectedContract.room_id}`}
                </p>
              </div>
              <div>
                <label className="text-xs text-gray-500">ผู้เช่า</label>
                <p className="font-medium text-gray-900 select-all">
                  {selectedContract.tenant_name ||
                    `Tenant #${selectedContract.tenant_id}`}
                </p>
              </div>
              <div>
                <label className="text-xs text-gray-500">
                  วันที่เริ่มสัญญา
                </label>
                <p className="font-medium text-gray-900 select-all">
                  {new Date(selectedContract.start_date).toLocaleDateString(
                    "th-TH"
                  )}
                </p>
              </div>
              <div>
                <label className="text-xs text-gray-500">วันที่สิ้นสุด</label>
                <p className="font-medium text-gray-900 select-all">
                  {new Date(selectedContract.end_date).toLocaleDateString(
                    "th-TH"
                  )}
                </p>
              </div>
              <div>
                <label className="text-xs text-gray-500">ค่าเช่า</label>
                <p className="font-medium text-gray-900 select-all">
                  ฿{Number(selectedContract.rent_amount).toLocaleString()} /
                  เดือน
                </p>
              </div>
              <div>
                <label className="text-xs text-gray-500">เงินประกัน</label>
                <p className="font-medium text-gray-900 select-all">
                  ฿{Number(selectedContract.deposit).toLocaleString()}
                </p>
              </div>
            </div>
            <div className="flex justify-end pt-4 max-lg:pt-2">
              <button
                onClick={() => setShowDetails(false)}
                className="bg-gray-200 text-gray-800 px-6 py-3 lg:py-2 rounded-lg hover:bg-gray-300 transition-colors w-full lg:w-auto touch-target font-semibold text-sm"
              >
                ปิด
              </button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
