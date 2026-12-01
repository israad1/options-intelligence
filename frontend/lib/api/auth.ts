import { apiClient, tokenStorage } from "./client";
import type { TokenResponse, User } from "@/lib/types";

export const authApi = {
  register: async (payload: {
    email: string;
    username: string;
    password: string;
    display_name?: string;
  }): Promise<User> => {
    const { data } = await apiClient.post<User>("/auth/register", payload);
    return data;
  },

  login: async (email: string, password: string): Promise<TokenResponse> => {
    const { data } = await apiClient.post<TokenResponse>("/auth/login", {
      email,
      password,
    });
    tokenStorage.set(data.access_token, data.refresh_token);
    return data;
  },

  logout: async (): Promise<void> => {
    try {
      await apiClient.post("/auth/logout");
    } finally {
      tokenStorage.clear();
    }
  },

  getMe: async (): Promise<User> => {
    const { data } = await apiClient.get<User>("/auth/me");
    return data;
  },

  updateMe: async (payload: Partial<User>): Promise<User> => {
    const { data } = await apiClient.patch<User>("/auth/me", payload);
    return data;
  },
};
