export const API_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

export async function apiFetch(path: string, init?: RequestInit) {
  return fetch(`${API_URL}${path}`, init);
}
