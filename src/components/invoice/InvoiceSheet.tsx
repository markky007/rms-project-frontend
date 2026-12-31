import { QRCodeCanvas } from "qrcode.react";
import type { Invoice } from "../../services/invoiceService";
import { generatePromptPayPayload } from "../../utils/promptpay";

export const PROMPTPAY_ID = "085-399-4499"; // Placeholder PromptPay ID for demo

export default function InvoiceSheet({ invoice }: { invoice: Invoice }) {
  return (
    <>
      <div className="text-center mb-8">
        <h3 className="text-2xl font-bold text-gray-900 mb-2">
          ใบแจ้งค่าเช่าบ้าน / Invoice
        </h3>
        <p className="text-gray-500">
          เดือน: {invoice.month_year} | เลขที่: #
          {String(invoice.invoice_id).padStart(5, "0")}
        </p>
        <div className="mt-2 text-sm text-gray-500">
          <p>
            วันที่ออก:{" "}
            {new Date(invoice.issue_date).toLocaleDateString()}
          </p>
          {(invoice as any).house_number && (
            <p>{(invoice as any).house_number}</p>
          )}
          {(invoice as any).tenant_name && (
            <p>ผู้เช่า: {(invoice as any).tenant_name}</p>
          )}
        </div>
      </div>

      <div className="border rounded-lg overflow-hidden mb-6">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[500px] lg:min-w-0">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">
                  รายการ
                </th>
                <th className="px-4 py-3 text-right text-sm font-semibold text-gray-600">
                  จำนวนเงิน
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {invoice.items?.map((item, index) => {
                const getMeterInfo = () => {
                  const inv = invoice as any;
                  if (
                    item.item_type === "water" &&
                    inv.prev_water_reading !== undefined &&
                    inv.current_water_reading !== undefined
                  ) {
                    const usage =
                      inv.current_water_reading - inv.prev_water_reading;
                    return (
                      <div className="text-xs text-blue-600 mt-1">
                        <div>
                          มิเตอร์น้ำ ก่อน:{" "}
                          {Math.floor(inv.prev_water_reading)}
                        </div>
                        <div>
                          มิเตอร์น้ำ หลัง:{" "}
                          {Math.floor(inv.current_water_reading)}
                        </div>
                      </div>
                    );
                  }
                  if (
                    item.item_type === "electric" &&
                    inv.prev_elec_reading !== undefined &&
                    inv.current_elec_reading !== undefined
                  ) {
                    const usage =
                      inv.current_elec_reading - inv.prev_elec_reading;
                    return (
                      <div className="text-xs text-red-600 mt-1">
                        <div>
                          มิเตอร์ไฟ ก่อน:{" "}
                          {Math.floor(inv.prev_elec_reading)}
                        </div>
                        <div>
                          มิเตอร์ไฟ หลัง:{" "}
                          {Math.floor(inv.current_elec_reading)}
                        </div>
                      </div>
                    );
                  }
                  return null;
                };
                const meterInfo = getMeterInfo();

                let displayDesc = item.description;
                if (item.item_type === "rent") {
                  const proratedMatch = item.description.match(
                    /Room Rent \(Prorated: (\d+) days @ (\d+)\/day\)/,
                  );
                  if (proratedMatch) {
                    const [, days, rate] = proratedMatch;
                    displayDesc = `ค่าเช่าห้อง (${days} วัน x ${rate} บาท)`;
                  } else {
                    displayDesc = "ค่าเช่าห้อง";
                  }
                } else if (item.item_type === "water") {
                  displayDesc = displayDesc
                    .replace("Water", "ค่าน้ำ")
                    .replace("units", "หน่วย");
                } else if (item.item_type === "electric") {
                  displayDesc = displayDesc
                    .replace("Electricity", "ค่าไฟ")
                    .replace("units", "หน่วย");
                }

                return (
                  <tr key={index}>
                    <td
                      className={`px-4 py-3 ${
                        item.item_type === "water"
                          ? "text-blue-600"
                          : item.item_type === "electric"
                            ? "text-red-600"
                            : "text-gray-700"
                      }`}
                    >
                      <div className="font-bold text-sm lg:text-base">{displayDesc}</div>
                      {meterInfo}
                    </td>
                    <td
                      className={`px-4 py-3 text-right text-sm lg:text-base ${
                        item.item_type === "water"
                          ? "text-blue-600"
                          : item.item_type === "electric"
                            ? "text-red-600"
                            : "text-gray-900"
                      }`}
                    >
                      ฿
                      {Number(item.amount).toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                      })}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="bg-gray-50 border-t-2 border-gray-200">
              <tr>
                <td className="px-4 py-3 font-bold text-gray-800 text-sm lg:text-base">
                  {invoice.invoice_type === "move_out"
                    ? invoice.total_amount < 0
                      ? "ยอดจ่ายคืนลูกบ้าน"
                      : invoice.total_amount > 0
                        ? "ยอดเรียกเก็บเพิ่ม"
                        : "ยอดรวมสุทธิ"
                    : "ยอดรวมทั้งสิ้น"}
                </td>
                <td
                  className={`px-4 py-3 text-right font-bold text-base lg:text-lg ${
                    invoice.invoice_type === "move_out" &&
                    invoice.total_amount < 0
                      ? "text-green-600"
                      : "text-emerald-600"
                  }`}
                >
                  ฿
                  {Math.abs(
                    Number(invoice.total_amount),
                  ).toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                  })}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {invoice.invoice_type !== "move_out" && (
        <div className="flex flex-col items-center justify-center p-6 bg-gray-50 rounded-lg border border-dashed border-gray-300">
          <p className="font-semibold text-gray-700 mb-4 text-sm lg:text-base">
            สแกนเพื่อชำระเงิน (PromptPay)
          </p>
          <div className="bg-white p-4 rounded-lg shadow-sm flex flex-col items-center">
            <QRCodeCanvas
              value={generatePromptPayPayload(
                PROMPTPAY_ID,
                Number(invoice.total_amount),
              )}
              size={200}
              level={"M"}
              includeMargin={true}
            />
          </div>
          <p className="mt-4 text-sm text-gray-500">
            ID: {PROMPTPAY_ID}
          </p>
          <div className="mt-2 text-xs text-blue-600 bg-blue-50 px-2 py-1 rounded">
            ระบุยอดเงินอัตโนมัติ
          </div>
        </div>
      )}

      {invoice.invoice_type !== "move_out" && (
        <div className="mt-6 space-y-2 text-xs lg:text-sm text-gray-600 border-t pt-4">
          <p>
            <span className="font-semibold text-red-500">*</span>{" "}
            กรุณาชําระทั้งหมดไม่เกินวันที่ 5 ของเดือน
            หากเกินกําหนดขอเก็บเพิ่มวันละ 50 บาทจนกว่าจะจ่ายครบ
          </p>
          <p>
            <span className="font-semibold text-red-500">*</span>{" "}
            ห้ามนําสัตว์เลี้ยงทุกชนิดมาเลี้ยง
            (หากเกิดความเสียหายจะต้องรับผิดชอบให้สภาพคงเดิมหรือปรับเท่ามูลค่าของสิ่งนั้น)
          </p>
          <p>
            <span className="font-semibold text-red-500">*</span>{" "}
            กรณีย้ายออก กรุณาแจ้งล่วงหน้าอย่างน้อย 30 วัน
            มิฉะนั้นจะไม่ขอคืนเงินประกันบ้าน
          </p>
        </div>
      )}
    </>
  );
}
