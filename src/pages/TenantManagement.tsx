import { useState, useEffect } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import Dialog from "../components/Dialog";
import tenantService, {
  type Tenant,
  type CreateTenantData,
} from "../services/tenantService";
import contractService from "../services/contractService";
import { useAlert } from "../hooks/useAlert";
import Pagination from "../components/Pagination";
import ActionMenu from "../components/primitives/ActionMenu";
import { Avatar, SortTh, StatusPill, TwoLine, useSort } from "../components/patterns/Table";
import { sortRows } from "../utils/tableSort";
import { tenancyByTenant, type Tenancy } from "../utils/tenancy";
import { LoadingStatus, Repeat, Sk } from "../components/primitives/Skeleton";

function TenancyPill({ tenancy }: { tenancy?: Tenancy }) {
  if (!tenancy) return <StatusPill tone="warning">ยังไม่มีสัญญา</StatusPill>;
  return tenancy.active ? (
    <StatusPill tone="success">เช่าอยู่</StatusPill>
  ) : (
    <StatusPill tone="neutral">ย้ายออกแล้ว</StatusPill>
  );
}

export default function TenantManagement() {
  const { showAlert } = useAlert();
  const [tenants, setTenants] = useState<Tenant[]>([]);
  // null: contracts could not be loaded, so nobody's status is known.
  const [tenancies, setTenancies] = useState<Map<number, Tenancy> | null>(null);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [formData, setFormData] = useState<CreateTenantData>({
    full_name: "",
    id_card: "",
    phone: "",
    line_id: "",
    address: "",
  });

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const { sort, toggle } = useSort(() => setCurrentPage(1));

  useEffect(() => {
    setCurrentPage(1);
  }, [tenants.length]);

  useEffect(() => {
    fetchTenants();
  }, []);

  const fetchTenants = async () => {
    try {
      const [data, contracts] = await Promise.all([
        tenantService.getTenants(),
        contractService.getContracts().catch((error) => {
          console.error("Error fetching contracts:", error);
          showAlert({ message: "ไม่สามารถโหลดข้อมูลบ้านและสถานะผู้เช่าได้", type: "error" });
          return null;
        }),
      ]);
      setTenants(data);
      setTenancies(contracts && tenancyByTenant(contracts));
    } catch (error) {
      console.error("Error fetching tenants:", error);
      showAlert({ message: "ไม่สามารถโหลดข้อมูลผู้เช่าได้", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await tenantService.updateTenant(editingId, formData);
        showAlert({ message: "อัปเดตข้อมูลผู้เช่าสำเร็จ", type: "success" });
      } else {
        await tenantService.createTenant(formData);
        showAlert({ message: "เพิ่มผู้เช่าสำเร็จ", type: "success" });
      }
      handleCloseDialog();
      fetchTenants();
    } catch (error) {
      console.error("Error saving tenant:", error);
      showAlert({ message: "เกิดข้อผิดพลาดในการบันทึกข้อมูล", type: "error" });
    }
  };

  const handleEdit = (tenant: Tenant) => {
    setEditingId(tenant.tenant_id);
    setFormData({
      full_name: tenant.full_name,
      id_card: tenant.id_card,
      phone: tenant.phone || "",
      line_id: tenant.line_id || "",
      address: tenant.address || "",
    });
    setShowDialog(true);
  };

  const handleDelete = async (id: number) => {
    try {
      setIsDeleting(true);
      await tenantService.deleteTenant(id);
      showAlert({ message: "ลบผู้เช่าสำเร็จ", type: "success" });
      setDeleteConfirmId(null);
      fetchTenants();
    } catch (error) {
      console.error("Error deleting tenant:", error);
      showAlert({ message: "ไม่สามารถลบผู้เช่าได้", type: "error" });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCloseDialog = () => {
    setShowDialog(false);
    setEditingId(null);
    setFormData({
      full_name: "",
      id_card: "",
      phone: "",
      line_id: "",
      address: "",
    });
  };

  const housesOf = (t: Tenant) => tenancies?.get(t.tenant_id)?.houses.join(", ");

  const totalPages = Math.ceil(tenants.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedTenants = sortRows(tenants, sort, {
    name: (t) => t.full_name,
    line: (t) => t.line_id,
    house: (t) => housesOf(t),
    status: (t) => {
      const tenancy = tenancies?.get(t.tenant_id);
      return tenancy ? (tenancy.active ? 0 : 1) : 2;
    },
  }).slice(startIndex, endIndex);

  return (
    <div className="p-4 lg:p-8 font-sans">
      <div className="flex flex-col lg:flex-row lg:justify-between lg:items-center gap-4 mb-6">
        <h1 className="text-xl lg:text-3xl font-bold text-gray-800">จัดการผู้เช่า</h1>
        <button
          onClick={() => setShowDialog(true)}
          className="bg-emerald-600 text-white px-6 py-3 lg:py-2 rounded-lg hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2 shadow-md touch-target w-full lg:w-auto"
        >
          <Plus size={20} />
          เพิ่มผู้เช่า
        </button>
      </div>

      <Dialog
        isOpen={showDialog}
        onClose={handleCloseDialog}
        title={editingId ? "แก้ไขข้อมูลผู้เช่า" : "เพิ่มผู้เช่าใหม่"}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                ชื่อ-นามสกุล <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.full_name}
                onChange={(e) =>
                  setFormData({ ...formData, full_name: e.target.value })
                }
                className="w-full px-3 py-3 lg:py-2 min-h-[44px] border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 text-base lg:text-sm"
                placeholder="นายสมชาย ใจดี"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                เลขบัตรประชาชน <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                maxLength={13}
                value={formData.id_card}
                onChange={(e) =>
                  setFormData({ ...formData, id_card: e.target.value })
                }
                className="w-full px-3 py-3 lg:py-2 min-h-[44px] border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 text-base lg:text-sm"
                placeholder="1234567890123"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                เบอร์โทรศัพท์
              </label>
              <input
                type="tel"
                value={formData.phone}
                onChange={(e) =>
                  setFormData({ ...formData, phone: e.target.value })
                }
                className="w-full px-3 py-3 lg:py-2 min-h-[44px] border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 text-base lg:text-sm"
                placeholder="0812345678"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                LINE ID
              </label>
              <input
                type="text"
                value={formData.line_id}
                onChange={(e) =>
                  setFormData({ ...formData, line_id: e.target.value })
                }
                className="w-full px-3 py-3 lg:py-2 min-h-[44px] border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 text-base lg:text-sm"
                placeholder="lineid123"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                ที่อยู่
              </label>
              <textarea
                value={formData.address}
                onChange={(e) =>
                  setFormData({ ...formData, address: e.target.value })
                }
                className="w-full px-3 py-3 lg:py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 text-base lg:text-sm"
                placeholder="ที่อยู่ปัจจุบัน"
                rows={3}
              />
            </div>
          </div>
          <div className="flex gap-2 pt-4 max-lg:flex-col">
            <button
              type="submit"
              className="flex-1 bg-[#16a34a] text-white px-6 py-3 rounded-lg hover:bg-[#15803d] transition-colors touch-target font-semibold text-sm"
            >
              {editingId ? "บันทึกการแก้ไข" : "เพิ่มผู้เช่า"}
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

      {loading && <LoadingStatus label="กำลังโหลดข้อมูลผู้เช่า" />}

      <div className="hidden lg:block bg-white rounded-lg border border-border shadow-medium overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <SortTh label="ผู้เช่า" sortKey="name" sort={sort} onSort={toggle} />
              <SortTh label="บ้าน" sortKey="house" sort={sort} onSort={toggle} />
              <SortTh label="สถานะ" sortKey="status" sort={sort} onSort={toggle} />
              <th>เลขบัตรประชาชน</th>
              <SortTh label="LINE ID" sortKey="line" sort={sort} onSort={toggle} />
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
                    <div className="flex items-center gap-3">
                      <span className="skeleton h-9 w-9 shrink-0 !rounded-full" />
                      <TwoLine primary={<Sk>นายสมชาย ใจดี</Sk>} secondary={<Sk>0812345678</Sk>} />
                    </div>
                  </td>
                  <td>
                    <Sk>บ้านหลังที่ 1</Sk>
                  </td>
                  <td>
                    <StatusPill tone="neutral" className="skeleton">เช่าอยู่</StatusPill>
                  </td>
                  <td>
                    <Sk>1234567890123</Sk>
                  </td>
                  <td>
                    <Sk>lineid123</Sk>
                  </td>
                  <td>
                    <span className="skeleton block h-9 w-9" />
                  </td>
                </tr>
              </Repeat>
            ) : tenants.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-muted">
                  ไม่พบข้อมูลผู้เช่า
                </td>
              </tr>
            ) : (
              paginatedTenants.map((tenant) => (
                <tr key={tenant.tenant_id}>
                  <td>
                    <div className="flex items-center gap-3">
                      <Avatar name={tenant.full_name} />
                      <TwoLine primary={tenant.full_name} secondary={tenant.phone || "ไม่มีเบอร์โทร"} />
                    </div>
                  </td>
                  <td>{housesOf(tenant) || <span className="text-muted">-</span>}</td>
                  <td>
                    {tenancies ? (
                      <TenancyPill tenancy={tenancies.get(tenant.tenant_id)} />
                    ) : (
                      <span className="text-muted">-</span>
                    )}
                  </td>
                  <td className="tabular-nums">{tenant.id_card}</td>
                  <td>{tenant.line_id || <span className="text-muted">-</span>}</td>
                  <td>
                    <ActionMenu
                      label={`ตัวเลือกของ ${tenant.full_name}`}
                      actions={[
                        { label: "แก้ไข", icon: Pencil, onSelect: () => handleEdit(tenant) },
                        { label: "ลบ", icon: Trash2, danger: true, onSelect: () => setDeleteConfirmId(tenant.tenant_id) },
                      ]}
                    />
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
<div className="flex justify-between items-center">
<span className="font-bold text-base"><Sk>นายสมชาย ใจดี</Sk></span>
<StatusPill tone="neutral" className="skeleton">เช่าอยู่</StatusPill>
</div>
<div className="flex flex-col gap-1.5 text-xs py-2 bg-surface rounded px-3">
<div><Sk>🏠 บ้าน: บ้านหลังที่ 1</Sk></div>
<div><Sk>🪪 บัตรประชาชน: 1234567890123</Sk></div>
<div><Sk>📞 เบอร์โทรศัพท์: 0812345678</Sk></div>
<div><Sk>💬 LINE: lineid123</Sk></div>
</div>
<div className="flex gap-2 pt-2 border-t border-border-subtle">
<Sk className="flex-1 min-h-[44px] rounded-lg border border-transparent font-medium text-sm flex items-center justify-center">แก้ไข</Sk>
<Sk className="flex-1 min-h-[44px] rounded-lg border border-transparent font-medium text-sm flex items-center justify-center">ลบ</Sk>
</div>
</div>
</Repeat>
) : tenants.length === 0 ? (
          <div className="py-8 text-center text-gray-500 bg-white rounded-lg border border-border-subtle">
            ไม่พบข้อมูลผู้เช่า
          </div>
        ) : (
          paginatedTenants.map((tenant) => (
            <div key={tenant.tenant_id} className="mobile-card flex flex-col gap-3 animate-in fade-in duration-150">
              <div className="flex justify-between items-center gap-3">
                <span className="font-bold text-ink text-base select-all">{tenant.full_name}</span>
                {tenancies && <TenancyPill tenancy={tenancies.get(tenant.tenant_id)} />}
              </div>

              <div className="flex flex-col gap-1.5 text-xs text-gray-700 py-2 bg-surface rounded px-3">
                <div className="select-all">🏠 บ้าน: {housesOf(tenant) || "-"}</div>
                <div className="select-all">🪪 บัตรประชาชน: {tenant.id_card}</div>
                <div className="select-all">📞 เบอร์โทรศัพท์: {tenant.phone || "-"}</div>
                <div className="select-all">💬 LINE: {tenant.line_id || "-"}</div>
                {tenant.address && (
                  <div className="border-t border-border-subtle/50 pt-1 mt-1 text-gray-500 select-all">
                    📍 ที่อยู่: {tenant.address}
                  </div>
                )}
              </div>

              <div className="flex gap-2 pt-2 border-t border-border-subtle">
                <button
                  onClick={() => handleEdit(tenant)}
                  className="flex-1 min-h-[44px] rounded-lg bg-surface text-ink active:bg-border border border-border-subtle font-medium text-sm flex items-center justify-center cursor-pointer"
                >
                  แก้ไข
                </button>
                <button
                  onClick={() => setDeleteConfirmId(tenant.tenant_id)}
                  className="flex-1 min-h-[44px] rounded-lg bg-error-light text-error active:bg-error/20 font-medium text-sm flex items-center justify-center cursor-pointer"
                >
                  ลบ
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
          totalItems={tenants.length}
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
            คุณแน่ใจหรือไม่ที่จะลบผู้เช่านี้ออกจากระบบ? การดำเนินการนี้ไม่สามารถย้อนกลับได้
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
