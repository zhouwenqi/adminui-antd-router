import type { UserInfo } from "@adminui-dev/antd-layout";
import { createAuthStore } from "@adminui-dev/antd-router";

export interface AppUser extends UserInfo {
  username: string;
}

/** One store per browser application/router instance. */
export const authStore = createAuthStore<AppUser>({
  getUser: async (request) => {
    const token = localStorage.getItem("access_token");
    const response = await fetch("/api/current-user", {
      credentials: "include",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      signal: request?.signal,
    });

    if (response.status === 401) return null;
    if (!response.ok) throw new Error(`Failed to load current user: ${response.status}`);
    return (await response.json()) as AppUser;
  },
});

export function getAccessToken(): string | null {
  return localStorage.getItem("access_token");
}

export async function login(username: string, password: string) {
  const response = await fetch("/api/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });

  if (!response.ok) throw new Error("Login failed");
  const result = (await response.json()) as { token: string; user: AppUser };
  localStorage.setItem("access_token", result.token);
  authStore.setUser(result.user);
  return result.user;
}

export function logout() {
  localStorage.removeItem("access_token");
  authStore.clear();
}
