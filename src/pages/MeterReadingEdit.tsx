import React, { useCallback, useState, useEffect } from "react";
import api from "../services/api";
import { loadReadings, updateReading, type MeterReading } from "../services/meterSheet";
import { Edit, Search, Calendar, Save, X } from "lucide-react";
import { useAlert } from "../hooks/useAlert";
import { LoadingStatus, Repeat, Sk } from "../components/primitives/Skeleton";
import Select from "../components/primitives/Select";
import { SortTh, TwoLine, useSort } from "../components/patterns/Table";
import { sortRows } from "../utils/tableSort";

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

const generateYears = () => {
  const currentYear = new Date().getFullYear();
  const years = [];
  for (let i = currentYear - 2; i <= currentYear; i++) {
    years.push({ value: String(i), label: String(i + 543) });
  }
  return years;
};

const YEARS = generateYears();

interface Room {
  room_id: number;
  house_number: string;
}

interface EditFormData {
  prev_water_reading: string;
  water_reading: string;
  prev_elec_reading: string;
  elec_reading: string;
}

const MeterReadingEdit: React.FC = () => {
  const { showAlert } = useAlert();
  const { sort, toggle } = useSort(() => {});
  const [rooms, setRooms] = useState<Room[]>([]);
  const [meterReadings, setMeterReadings] = useState<MeterReading[]>([]);

  const currentDate = new Date();
  const [filterRoomId, setFilterRoomId] = useState<string>("");
  const [filterMonth, setFilterMonth] = useState<string>(
    String(currentDate.getMonth() + 1).padStart(2, "0"),
  );
  const [filterYear, setFilterYear] = useState<string>(
    String(currentDate.getFullYear()),
  );

  const [editingReading, setEditingReading] = useState<MeterReading | null>(
    null,
  );
  const [editForm, setEditForm] = useState<EditFormData>({
    prev_water_reading: "",
    water_reading: "",
    prev_elec_reading: "",
    elec_reading: "",
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchRooms = async () => {
      try {
        const response = await api.get<Room[]>("/rooms");
        setRooms(response.data);
      } catch (error) {
        console.error("Failed to fetch rooms", error);
        showAlert({ message: "ไม่สามารถโหลดข้อมูลห้องได้", type: "error" });
      }
    };
    fetchRooms();
  }, [showAlert]);

  const fetchMeterReadings = useCallback(async () => {
    try {
      setLoading(true);
      setMeterReadings(await loadReadings(`${filterYear}-${filterMonth}`, filterRoomId));
    } catch (error) {
      console.error("Failed to fetch meter readings", error);
      showAlert({
        message: "ไม่สามารถโหลดข้อมูลมิเตอร์ได้",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [filterMonth, filterRoomId, filterYear, showAlert]);

  useEffect(() => {
    fetchMeterReadings();
  }, [fetchMeterReadings]);

  const openEditModal = (reading: MeterReading) => {
    setEditingReading(reading);
    setEditForm({
      prev_water_reading: String(reading.prev_water_reading),
      water_reading: String(reading.water_reading),
      prev_elec_reading: String(reading.prev_elec_reading),
      elec_reading: String(reading.elec_reading),
    });
  };

  const closeEditModal = () => {
    setEditingReading(null);
    setEditForm({
      prev_water_reading: "",
      water_reading: "",
      prev_elec_reading: "",
      elec_reading: "",
    });
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!editingReading) return;

    const prevWaterReading = Number(editForm.prev_water_reading);
    const prevElecReading = Number(editForm.prev_elec_reading);
    const waterReading = Number(editForm.water_reading);
    const elecReading = Number(editForm.elec_reading);

    if (waterReading < prevWaterReading) {
      showAlert({
        message: `มิเตอร์น้ำปัจจุบันต้องไม่น้อยกว่าครั้งก่อน (${prevWaterReading})`,
        type: "error",
      });
      return;
    }

    if (elecReading < prevElecReading) {
      showAlert({
        message: `มิเตอร์ไฟปัจจุบันต้องไม่น้อยกว่าครั้งก่อน (${prevElecReading})`,
        type: "error",
      });
      return;
    }

    const savedUser = localStorage.getItem("user");
    const user = savedUser ? JSON.parse(savedUser) : null;

    if (!user || !user.user_id) {
      showAlert({
        message: "ไม่พบข้อมูลผู้ใช้งาน กรุณาเข้าสู่ระบบใหม่",
        type: "error",
      });
      return;
    }

    try {
      setSaving(true);
      await updateReading(editingReading, {
        prev_water_reading: prevWaterReading,
        water_reading: waterReading,
        prev_elec_reading: prevElecReading,
        elec_reading: elecReading,
        recorded_by: user.user_id,
      });

      showAlert({
        message: "อัปเดตค่ามิเตอร์สำเร็จ!",
        type: "success",
      });

      closeEditModal();
      fetchMeterReadings();
    } catch (error: any) {
      console.error("Update error:", error);
      const msg =
        (error.response ? error.response.data?.error : error.message) || "เกิดข้อผิดพลาดในการอัปเดต";
      showAlert({ message: msg, type: "error" });
    } finally {
      setSaving(false);
    }
  };

  const calculatePreview = () => {
    if (!editingReading) return null;

    const prevWaterReading = Number(editForm.prev_water_reading) || 0;
    const prevElecReading = Number(editForm.prev_elec_reading) || 0;
    const waterReading = Number(editForm.water_reading) || 0;
    const elecReading = Number(editForm.elec_reading) || 0;

    const waterUsage = Math.max(0, waterReading - prevWaterReading);
    const elecUsage = Math.max(0, elecReading - prevElecReading);

    const waterCost = waterUsage * editingReading.water_rate;
    const elecCost = elecUsage * editingReading.elec_rate;
    const totalAmount = waterCost + elecCost + editingReading.base_rent;

    return {
      waterUsage,
      elecUsage,
      waterCost,
      elecCost,
      totalAmount,
    };
  };

  const preview = calculatePreview();

  const sortedReadings = sortRows(meterReadings, sort, {
    house: (r) => r.house_number,
    water: (r) => r.water_reading - r.prev_water_reading,
    elec: (r) => r.elec_reading - r.prev_elec_reading,
    date: (r) => r.reading_date,
  });

  return (
    <div className="p-8">
      <h2 className="text-3xl font-bold text-slate-800 mb-6 flex items-center gap-2">
        <Edit className="text-blue-600" />
        แก้ไขค่ามิเตอร์
      </h2>

      <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 mb-6">
        <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <Search size={20} className="text-slate-600" />
          ค้นหาและกรอง
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="filter-room" className="block text-sm font-medium text-slate-700 mb-1">
              เลือกห้อง
            </label>
            <Select
              id="filter-room"
              className="w-full"
              value={filterRoomId}
              onChange={setFilterRoomId}
              options={[
                { value: "", label: "ทั้งหมด" },
                ...rooms.map((room) => ({ value: String(room.room_id), label: `บ้านเลขที่ ${room.house_number}` })),
              ]}
            />
          </div>
          <div>
            <label htmlFor="filter-month" className="block text-sm font-medium text-slate-700 mb-1">
              เดือน
            </label>
            <Select
              id="filter-month"
              className="w-full"
              value={filterMonth}
              onChange={setFilterMonth}
              options={THAI_MONTHS}
            />
          </div>
          <div>
            <label htmlFor="filter-year" className="block text-sm font-medium text-slate-700 mb-1">
              ปี
            </label>
            <Select
              id="filter-year"
              className="w-full"
              value={filterYear}
              onChange={setFilterYear}
              options={YEARS.map((year) => ({ value: year.value, label: `พ.ศ. ${year.label}` }))}
            />
          </div>
        </div>
      </div>

      {loading && <LoadingStatus label="กำลังโหลดข้อมูลมิเตอร์" />}

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <SortTh label="บ้านเลขที่" sortKey="house" sort={sort} onSort={toggle} />
                <SortTh label="มิเตอร์น้ำ" sortKey="water" sort={sort} onSort={toggle} />
                <SortTh label="มิเตอร์ไฟ" sortKey="elec" sort={sort} onSort={toggle} />
                <SortTh label="วันที่บันทึก" sortKey="date" sort={sort} onSort={toggle} />
                <th className="text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <Repeat times={8}>
                  <tr aria-hidden="true">
                    <td>
                      <TwoLine primary={<Sk>12/34</Sk>} secondary={<Sk>มกราคม 2569</Sk>} />
                    </td>
                    <td>
                      <TwoLine primary={<Sk>0000 → 0000</Sk>} secondary={<Sk>00 หน่วย</Sk>} />
                    </td>
                    <td>
                      <TwoLine primary={<Sk>0000 → 0000</Sk>} secondary={<Sk>00 หน่วย</Sk>} />
                    </td>
                    <td>
                      <Sk>1/1/2569</Sk>
                    </td>
                    <td>
                      <div className="flex h-9 items-center justify-end">
                        <Sk className="inline-flex items-center h-8 px-5 text-xs font-medium rounded-full">แก้ไข</Sk>
                      </div>
                    </td>
                  </tr>
                </Repeat>
              ) : meterReadings.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-muted">
                    ไม่พบข้อมูลมิเตอร์
                  </td>
                </tr>
              ) : (
                sortedReadings.map((reading) => (
                  <tr key={reading.reading_id}>
                    <td>
                      <TwoLine
                        primary={reading.house_number}
                        secondary={`${THAI_MONTHS.find((m) => m.value === reading.month_year.split("-")[1])?.label} ${Number(reading.month_year.split("-")[0]) + 543}`}
                      />
                    </td>
                    <td className="tabular-nums">
                      <TwoLine
                        primary={`${reading.prev_water_reading} → ${reading.water_reading}`}
                        secondary={`${reading.water_reading - reading.prev_water_reading} หน่วย`}
                      />
                    </td>
                    <td className="tabular-nums">
                      <TwoLine
                        primary={`${reading.prev_elec_reading} → ${reading.elec_reading}`}
                        secondary={`${reading.elec_reading - reading.prev_elec_reading} หน่วย`}
                      />
                    </td>
                    <td className="tabular-nums">{new Date(reading.reading_date).toLocaleDateString("th-TH")}</td>
                    <td>
                      <div className="flex h-9 items-center justify-end">
                        <button
                          onClick={() => openEditModal(reading)}
                          className="inline-flex items-center justify-center gap-1 h-8 px-3.5 bg-surface text-ink text-xs font-medium rounded-full hover:bg-primary hover:text-white transition-colors duration-150 cursor-pointer"
                        >
                          <Edit size={12} />
                          แก้ไข
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {editingReading && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-slate-200 flex justify-between items-center">
              <h3 className="text-xl font-bold text-slate-800">
                แก้ไขค่ามิเตอร์ - บ้านเลขที่ {editingReading.house_number}
              </h3>
              <button
                onClick={closeEditModal}
                className="text-slate-400 hover:text-slate-600 transition"
              >
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleUpdate} className="p-6">
              <div className="mb-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
                <div className="flex items-center gap-2 text-blue-800 font-medium mb-2">
                  <Calendar size={16} />
                  {
                    THAI_MONTHS.find(
                      (m) =>
                        m.value === editingReading.month_year.split("-")[1],
                    )?.label
                  }{" "}
                  พ.ศ. {Number(editingReading.month_year.split("-")[0]) + 543}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    มิเตอร์น้ำครั้งก่อน
                  </label>
                  <input
                    type="number"
                    value={editForm.prev_water_reading}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        prev_water_reading: e.target.value,
                      })
                    }
                    className="w-full p-2 border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none"
                    step="0.01"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    มิเตอร์น้ำปัจจุบัน *
                  </label>
                  <input
                    type="number"
                    value={editForm.water_reading}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        water_reading: e.target.value,
                      })
                    }
                    className="w-full p-2 border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none"
                    min={editForm.prev_water_reading}
                    step="0.01"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    มิเตอร์ไฟครั้งก่อน
                  </label>
                  <input
                    type="number"
                    value={editForm.prev_elec_reading}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        prev_elec_reading: e.target.value,
                      })
                    }
                    className="w-full p-2 border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none"
                    step="0.01"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    มิเตอร์ไฟปัจจุบัน *
                  </label>
                  <input
                    type="number"
                    value={editForm.elec_reading}
                    onChange={(e) =>
                      setEditForm({ ...editForm, elec_reading: e.target.value })
                    }
                    className="w-full p-2 border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none"
                    min={editForm.prev_elec_reading}
                    step="0.01"
                    required
                  />
                </div>
              </div>

              {preview && (
                <div className="bg-slate-50 p-4 rounded-lg mb-4">
                  <h4 className="text-sm font-semibold text-slate-700 mb-3">
                    ตัวอย่างยอดใหม่
                  </h4>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-600">
                        น้ำ ({preview.waterUsage} หน่วย ×{" "}
                        {editingReading.water_rate})
                      </span>
                      <span className="font-mono font-semibold text-blue-700">
                        {preview.waterCost.toFixed(2)} ฿
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">
                        ไฟ ({preview.elecUsage} หน่วย ×{" "}
                        {editingReading.elec_rate})
                      </span>
                      <span className="font-mono font-semibold text-amber-700">
                        {preview.elecCost.toFixed(2)} ฿
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">ค่าเช่า</span>
                      <span className="font-mono font-semibold">
                        {editingReading.base_rent.toFixed(2)} ฿
                      </span>
                    </div>
                    <div className="border-t border-slate-300 pt-2 mt-2">
                      <div className="flex justify-between font-bold">
                        <span className="text-slate-800">ยอดรวม</span>
                        <span className="text-green-600 text-lg">
                          {preview.totalAmount.toFixed(2)} ฿
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex gap-3">
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Save size={18} />
                  บันทึกการเปลี่ยนแปลง
                </button>
                <button
                  type="button"
                  onClick={closeEditModal}
                  className="flex-1 bg-slate-200 text-slate-700 py-2 px-4 rounded-lg hover:bg-slate-300 transition"
                >
                  ยกเลิก
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default MeterReadingEdit;
