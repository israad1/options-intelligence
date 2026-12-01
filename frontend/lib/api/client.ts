import axios, { type AxiosInstance } from "axios";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

export const apiClient: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  headers: { "Content-Type": "application/json" },
  timeout: 15_000,
});

// No-op stubs kept so existing imports don't break
export const tokenStorage = {
  getAccess: () => null as string | null,
  getRefresh: () => null as string | null,
  set: (_access: string, _refresh: string) => {},
  clear: () => {},
};
