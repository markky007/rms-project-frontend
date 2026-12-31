import api from "./api";

export interface Payment {
  payment_id: number;
  invoice_id: number;
  amount: number;
  slip_image_url?: string;
  payment_date: string;
  status: "pending" | "approved";
  approved_by?: number;
}

const paymentService = {
  getPayments: async (invoiceId?: number): Promise<Payment[]> => {
    const url = invoiceId ? `/payments?invoice_id=${invoiceId}` : "/payments";
    const response = await api.get(url);
    return response.data;
  },

  approvePayment: async (id: number, userId: number): Promise<Payment> => {
    const response = await api.patch(`/payments/${id}/approve`, {
      status: "approved",
      approved_by: userId,
    });
    return response.data;
  },
};

export default paymentService;
