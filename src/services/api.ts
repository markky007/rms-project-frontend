import axios from "axios";

const isLocal =
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1";
const baseURL =
  import.meta.env?.VITE_API_URL ||
  (isLocal ? "http://localhost:3000/api" : "https://45.91.134.134.nip.io/api");

const api = axios.create({
  baseURL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 10000,
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    if (error.response) {
      const { status, data } = error.response;

      if (status === 401) {
        localStorage.removeItem("token");
        window.location.href = "/login";
      } else if (status === 403) {
        console.error("Access forbidden");
      } else if (status === 404) {
        console.error("Resource not found");
      } else if (status >= 500) {
        console.error("Server error:", data.message || "Something went wrong");
      }
    } else if (error.request) {
      console.error("Network error: No response from server");
    } else {
      console.error("Error:", error.message);
    }

    return Promise.reject(error);
  },
);

export default api;
