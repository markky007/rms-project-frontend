import { useState, useEffect } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import Dialog from "../components/Dialog";
import userService, {
  type User,
  type CreateUserData,
  type UpdateUserData,
} from "../services/userService";
import { useAlert } from "../hooks/useAlert";
import Pagination from "../components/Pagination";
import Select from "../components/primitives/Select";
import ActionMenu from "../components/primitives/ActionMenu";
import { Avatar, SortTh, StatusPill, TwoLine, useSort } from "../components/patterns/Table";
import { sortRows } from "../utils/tableSort";
import { LoadingStatus, Repeat, Sk } from "../components/primitives/Skeleton";

export default function UserManagement() {
  const { showAlert } = useAlert();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState<CreateUserData>({
    username: "",
    password: "",
    role: "staff",
  });

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const { sort, toggle } = useSort(() => setCurrentPage(1));

  useEffect(() => {
    setCurrentPage(1);
  }, [users.length]);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const data = await userService.getUsers();
      setUsers(data);
    } catch (error) {
      console.error("Error fetching users:", error);
      showAlert({ message: "ไม่สามารถโหลดข้อมูลผู้ใช้ได้", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        const updateData: UpdateUserData = { ...formData };
        if (!updateData.password) {
          delete updateData.password;
        }
        await userService.updateUser(editingId, updateData);
        showAlert({ message: "อัปเดตข้อมูลผู้ใช้สำเร็จ", type: "success" });
      } else {
        await userService.createUser(formData);
        showAlert({ message: "เพิ่มผู้ใช้สำเร็จ", type: "success" });
      }
      handleCloseDialog();
      fetchUsers();
    } catch (error) {
      console.error("Error saving user:", error);
      showAlert({ message: "เกิดข้อผิดพลาดในการบันทึกข้อมูล", type: "error" });
    }
  };

  const handleEdit = (user: User) => {
    setEditingId(user.user_id);
    setFormData({
      username: user.username,
      password: "",
      role: user.role,
    });
    setShowDialog(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm("คุณแน่ใจหรือไม่ที่จะลบผู้ใช้นี้?")) {
      return;
    }
    try {
      await userService.deleteUser(id);
      showAlert({ message: "ลบผู้ใช้สำเร็จ", type: "success" });
      fetchUsers();
    } catch (error) {
      console.error("Error deleting user:", error);
      showAlert({ message: "ไม่สามารถลบผู้ใช้ได้", type: "error" });
    }
  };

  const handleCloseDialog = () => {
    setShowDialog(false);
    setEditingId(null);
    setFormData({ username: "", password: "", role: "staff" });
  };

  const getRoleBadge = (role: string) =>
    role === "admin" ? <StatusPill tone="info">Admin</StatusPill> : <StatusPill tone="neutral">Staff</StatusPill>;

  const totalPages = Math.ceil(users.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedUsers = sortRows(users, sort, {
    name: (u) => u.username,
    role: (u) => u.role,
    created: (u) => u.created_at,
  }).slice(startIndex, endIndex);

  return (
    <div className="p-4 lg:p-8 font-sans">
      <div className="flex flex-col lg:flex-row lg:justify-between lg:items-center gap-4 mb-6">
        <h1 className="text-xl lg:text-3xl font-bold text-gray-800">จัดการผู้ใช้งาน</h1>
        <button
          onClick={() => setShowDialog(true)}
          className="bg-emerald-600 text-white px-6 py-3 lg:py-2 rounded-lg hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2 shadow-md touch-target w-full lg:w-auto"
        >
          <Plus size={20} />
          เพิ่มผู้ใช้
        </button>
      </div>

      <Dialog
        isOpen={showDialog}
        onClose={handleCloseDialog}
        title={editingId ? "แก้ไขข้อมูลผู้ใช้" : "เพิ่มผู้ใช้ใหม่"}
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                ชื่อผู้ใช้ <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.username}
                onChange={(e) =>
                  setFormData({ ...formData, username: e.target.value })
                }
                className="w-full px-3 py-3 lg:py-2 min-h-[44px] border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 text-base lg:text-sm"
                placeholder="username"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                รหัสผ่าน {!editingId && <span className="text-red-500">*</span>}
                {editingId && (
                  <span className="text-gray-500 text-xs block lg:inline">
                    (ปล่อยว่างถ้าไม่ต้องการเปลี่ยน)
                  </span>
                )}
              </label>
              <input
                type="password"
                required={!editingId}
                value={formData.password}
                onChange={(e) =>
                  setFormData({ ...formData, password: e.target.value })
                }
                className="w-full px-3 py-3 lg:py-2 min-h-[44px] border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 text-base lg:text-sm"
                placeholder="password"
              />
            </div>
            <div className="md:col-span-2">
              <label htmlFor="user-role" className="block text-sm font-medium text-gray-700 mb-1">
                บทบาท <span className="text-red-500">*</span>
              </label>
              <Select
                id="user-role"
                className="w-full"
                value={formData.role}
                onChange={(role) => setFormData({ ...formData, role })}
                options={[
                  { value: "staff", label: "Staff" },
                  { value: "admin", label: "Admin" },
                ]}
              />
            </div>
          </div>
          <div className="flex gap-2 pt-4 max-lg:flex-col">
            <button
              type="submit"
              className="flex-1 bg-[#16a34a] text-white px-6 py-3 rounded-lg hover:bg-[#15803d] transition-colors touch-target font-semibold text-sm"
            >
              {editingId ? "บันทึกการแก้ไข" : "เพิ่มผู้ใช้"}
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

      {loading && <LoadingStatus label="กำลังโหลดข้อมูลผู้ใช้งาน" />}

      <div className="hidden lg:block bg-white rounded-lg border border-border shadow-medium overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <SortTh label="ชื่อผู้ใช้" sortKey="name" sort={sort} onSort={toggle} />
              <SortTh label="บทบาท" sortKey="role" sort={sort} onSort={toggle} />
              <SortTh label="วันที่สร้าง" sortKey="created" sort={sort} onSort={toggle} />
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
                      <TwoLine primary={<Sk>username</Sk>} />
                    </div>
                  </td>
                  <td>
                    <StatusPill tone="neutral" className="skeleton">Staff</StatusPill>
                  </td>
                  <td>
                    <Sk>1/1/2569</Sk>
                  </td>
                  <td>
                    <span className="skeleton block h-9 w-9" />
                  </td>
                </tr>
              </Repeat>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-8 text-center text-muted">
                  ไม่พบข้อมูลผู้ใช้
                </td>
              </tr>
            ) : (
              paginatedUsers.map((user) => (
                <tr key={user.user_id}>
                  <td>
                    <div className="flex items-center gap-3">
                      <Avatar name={user.username} />
                      <TwoLine primary={user.username} />
                    </div>
                  </td>
                  <td>{getRoleBadge(user.role)}</td>
                  <td className="tabular-nums">{new Date(user.created_at).toLocaleDateString("th-TH")}</td>
                  <td>
                    <ActionMenu
                      label={`ตัวเลือกของ ${user.username}`}
                      actions={[
                        { label: "แก้ไข", icon: Pencil, onSelect: () => handleEdit(user) },
                        { label: "ลบ", icon: Trash2, danger: true, onSelect: () => handleDelete(user.user_id) },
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
<Repeat times={3}>
<div aria-hidden="true" className="sk-item mobile-card flex flex-col gap-3">
<div className="flex justify-between items-center">
<span className="font-bold text-base"><Sk>username</Sk></span>
<StatusPill tone="neutral" className="skeleton">Admin</StatusPill>
</div>
<div className="text-xs"><Sk>สร้างเมื่อ: 1/1/2569</Sk></div>
<div className="flex gap-2 pt-2 border-t border-border-subtle">
<Sk className="flex-1 min-h-[44px] rounded-lg border border-transparent font-medium text-sm flex items-center justify-center">แก้ไข</Sk>
<Sk className="flex-1 min-h-[44px] rounded-lg border border-transparent font-medium text-sm flex items-center justify-center">ลบ</Sk>
</div>
</div>
</Repeat>
) : users.length === 0 ? (
          <div className="py-8 text-center text-gray-500 bg-white rounded-lg border border-border-subtle">
            ไม่พบข้อมูลผู้ใช้
          </div>
        ) : (
          paginatedUsers.map((user) => (
            <div key={user.user_id} className="mobile-card flex flex-col gap-3">
              <div className="flex justify-between items-center">
                <span className="font-bold text-ink text-base select-all">{user.username}</span>
                {getRoleBadge(user.role)}
              </div>
              <div className="text-xs text-muted">
                สร้างเมื่อ: {new Date(user.created_at).toLocaleDateString("th-TH")}
              </div>
              <div className="flex gap-2 pt-2 border-t border-border-subtle">
                <button
                  onClick={() => handleEdit(user)}
                  className="flex-1 min-h-[44px] rounded-lg bg-surface text-ink active:bg-border border border-border-subtle font-medium text-sm flex items-center justify-center cursor-pointer"
                >
                  แก้ไข
                </button>
                <button
                  onClick={() => handleDelete(user.user_id)}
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
          totalItems={users.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
        />
      </div>
    </div>
  );
}
