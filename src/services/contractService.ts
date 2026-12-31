import api from "./api";

export interface Contract {
  contract_id: number;
  room_id: number;
  tenant_id: number;
  start_date: string;
  end_date: string;
  deposit: number;
  rent_amount: number;
  is_active: boolean;
  created_at: string;
  // Joined fields
  house_number?: string;
  tenant_name?: string;
  tenant_phone?: string;
}

export interface CreateContractData {
  room_id: number;
  tenant_id: number;
  start_date: string;
  end_date: string;
  deposit: number;
  rent_amount: number;
}

export interface UpdateContractData {
  room_id?: number;
  tenant_id?: number;
  start_date?: string;
  end_date?: string;
  deposit?: number;
  rent_amount?: number;
  is_active?: boolean;
}

const contractService = {
  getContracts: async (
    roomId?: number,
    tenantId?: number
  ): Promise<Contract[]> => {
    let url = "/contracts";
    const params = new URLSearchParams();

    if (roomId) params.append("room_id", roomId.toString());
    if (tenantId) params.append("tenant_id", tenantId.toString());

    if (params.toString()) {
      url += `?${params.toString()}`;
    }

    const response = await api.get(url);
    return response.data;
  },

  getContractById: async (id: number): Promise<Contract> => {
    const response = await api.get(`/contracts/${id}`);
    return response.data;
  },

  createContract: async (data: CreateContractData): Promise<Contract> => {
    const response = await api.post("/contracts", data);
    return response.data;
  },

  updateContract: async (
    id: number,
    data: UpdateContractData
  ): Promise<Contract> => {
    const response = await api.put(`/contracts/${id}`, data);
    return response.data;
  },

  terminateContract: async (id: number): Promise<Contract> => {
    const response = await api.patch(`/contracts/${id}/terminate`, {
      is_active: false,
    });
    return response.data;
  },

  getActiveContracts: async (): Promise<Contract[]> => {
    const response = await api.get("/contracts?is_active=true");
    return response.data;
  },

  deleteContract: async (id: number): Promise<void> => {
    await api.delete(`/contracts/${id}`);
  },
};

export default contractService;
