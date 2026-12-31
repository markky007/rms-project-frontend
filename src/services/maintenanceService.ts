import api from "./api";

export interface MaintenanceRequest {
  request_id: number;
  room_id: number;
  title: string;
  description?: string;
  photo_url?: string;
  status: "pending" | "in_progress" | "completed";
  cost: number;
  reported_date: string;
  resolved_date?: string;
}

export interface CreateMaintenanceRequestData {
  room_id: number;
  title: string;
  description?: string;
  photo_url?: string;
}

const maintenanceService = {
  getMaintenanceRequests: async (
    roomId?: number,
    status?: "pending" | "in_progress" | "completed"
  ): Promise<MaintenanceRequest[]> => {
    let url = "/maintenance";
    const params = new URLSearchParams();

    if (roomId) params.append("room_id", roomId.toString());
    if (status) params.append("status", status);

    if (params.toString()) {
      url += `?${params.toString()}`;
    }

    const response = await api.get(url);
    return response.data;
  },

  createMaintenanceRequest: async (
    data: CreateMaintenanceRequestData
  ): Promise<MaintenanceRequest> => {
    const response = await api.post("/maintenance", data);
    return response.data;
  },

  updateMaintenanceStatus: async (
    id: number,
    status: "pending" | "in_progress" | "completed",
    cost?: number
  ): Promise<MaintenanceRequest> => {
    const updateData: any = { status };
    if (cost !== undefined) {
      updateData.cost = cost;
    }
    if (status === "completed") {
      updateData.resolved_date = new Date().toISOString();
    }

    const response = await api.patch(`/maintenance/${id}/status`, updateData);
    return response.data;
  },
};

export default maintenanceService;
