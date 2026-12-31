import api from "./api";

export interface InvoiceItem {
  item_id: number;
  invoice_id: number;
  description: string;
  amount: number;
  item_type: "rent" | "water" | "electric" | "other";
}

export interface Invoice {
  invoice_id: number;
  contract_id: number;
  month_year: string;
  total_amount: number;
  status: "pending" | "paid" | "overdue" | "cancelled";
  issue_date: string;
  due_date?: string;
  created_at: string;
  invoice_type?: "normal" | "move_out";
  house_number?: string;
  tenant_name?: string;
  items?: InvoiceItem[];
}

const invoiceService = {
  getInvoices: async (
    status?: string,
    monthYear?: string,
  ): Promise<Invoice[]> => {
    let url = "/billing";
    const params = new URLSearchParams();

    if (status) params.append("status", status);
    if (monthYear) params.append("month_year", monthYear);

    if (params.toString()) {
      url += `?${params.toString()}`;
    }

    const response = await api.get(url);
    return response.data;
  },

  getInvoiceById: async (id: number): Promise<Invoice> => {
    const response = await api.get(`/billing/${id}`);
    return response.data;
  },

  updateInvoiceStatus: async (
    id: number,
    status: "pending" | "paid" | "overdue" | "cancelled",
  ): Promise<Invoice> => {
    const response = await api.patch(`/billing/${id}/status`, { status });
    return response.data;
  },

  deleteInvoice: async (id: number): Promise<void> => {
    await api.delete(`/billing/${id}`);
  },

  bulkUpdateStatus: async (
    invoiceIds: number[],
    status: "pending" | "paid" | "overdue" | "cancelled",
  ): Promise<{ message: string; updated_count: number }> => {
    const response = await api.patch("/billing/bulk-status", {
      invoice_ids: invoiceIds,
      status,
    });
    return response.data;
  },

  applyLateFee: async (
    invoiceId: number,
  ): Promise<{
    message: string;
    new_invoice_id: number;
    days_late: number;
    late_fee: number;
    new_total: number;
    original_invoice_id: number;
  }> => {
    const response = await api.post(`/billing/${invoiceId}/apply-late-fee`);
    return response.data;
  },
};

export default invoiceService;
