const configuredBase = (import.meta.env.VITE_API_BASE_URL || "").trim();
export const API_BASE = configuredBase
  ? `${configuredBase.replace(/\/+$/, "").replace(/\/api$/i, "")}/api`
  : "";

export const isApiConfigured = Boolean(API_BASE);
export const getAuthToken = () => localStorage.getItem("teacher_token") || sessionStorage.getItem("teacher_token") || "";

export async function apiRequest(path, options = {}) {
  if (!API_BASE) throw new Error("Laravel API is not configured. Set VITE_API_BASE_URL.");
  const headers = new Headers(options.headers || {});
  const token = getAuthToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (!(options.body instanceof FormData) && options.body !== undefined) {
    headers.set("Content-Type", "application/json");
  }
  headers.set("Accept", "application/json");

  let response;
  try {
    response = await fetch(`${API_BASE}${path.startsWith("/") ? path : `/${path}`}`, {
      ...options,
      headers,
    });
  } catch {
    throw new Error("Unable to connect to the server. Check your connection and API URL.");
  }

  const contentType = response.headers.get("content-type") || "";
  const payload = contentType.includes("application/json")
    ? await response.json().catch(() => ({}))
    : await response.text().catch(() => "");

  if (!response.ok) {
    if (response.status === 401) {
      localStorage.removeItem("teacher_token");
      localStorage.removeItem("teacher_user");
      sessionStorage.removeItem("teacher_user");
      window.dispatchEvent(new Event("teacher:unauthorized"));
    }
    const validationMessage = payload?.errors
      ? Object.values(payload.errors).flat().join(" ")
      : "";
    throw new Error(validationMessage || payload?.message || `Request failed (${response.status}).`);
  }
  return payload;
}

export function unwrapData(payload) {
  if (payload && typeof payload === "object" && "data" in payload) return payload.data;
  return payload;
}
