import api from "./api";

export interface User {
  user_id: number;
  username: string;
  role: "admin" | "staff";
  created_at: string;
}

export interface CreateUserData {
  username: string;
  password: string;
  role: "admin" | "staff";
}

export interface UpdateUserData {
  username?: string;
  password?: string;
  role?: "admin" | "staff";
}

const userService = {
  getUsers: async (): Promise<User[]> => {
    const response = await api.get("/users");
    return response.data;
  },

  createUser: async (data: CreateUserData): Promise<User> => {
    const response = await api.post("/users", data);
    return response.data;
  },

  updateUser: async (id: number, data: UpdateUserData): Promise<User> => {
    const response = await api.put(`/users/${id}`, data);
    return response.data;
  },

  deleteUser: async (id: number): Promise<void> => {
    await api.delete(`/users/${id}`);
  },

  login: async (
    username: string,
    password: string
  ): Promise<{ token: string; user: User }> => {
    const response = await api.post("/users/auth/login", { username, password });
    return response.data;
  },
};

export default userService;
