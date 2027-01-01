// Barcha server so‘rovlari shu faylda.
export const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8001";
export const COMPANY_SLUG = process.env.NEXT_PUBLIC_COMPANY_SLUG ?? "niagara-residence";

export type Role = "admin" | "seller" | "viewer";
export type Stage = "new" | "contacted" | "viewing" | "won" | "lost";
export type Availability = "available" | "reserved" | "sold";

export interface ServerApartment {
  id: number;
  complex_id: number;
  number: string;
  rooms: number;
  price_uzs: number;
  availability: Availability;
  block: number | null;
  floor: number | null;
  area_m2: number | null;
}

export interface Lead {
  id: number;
  stage: Stage;
  full_name: string;
  phone: string;
  apartment_id: number | null;
  version: number;
  source: string;
  created_at: string;
  apartment: ServerApartment | null;
}

export interface LeadEvent {
  type: "created" | "stage" | "note";
  at: string;
  author: string | null;
  text: string;
}

export interface Stats {
  generated_at: string;
  days: number;
  total: number;
  demo: number;
  by_day: { date: string; count: number }[];
  stages: Record<Stage, number>;
  apartments: Record<Availability, number>;
}

export interface AuditRow {
  id: number;
  actor: string | null;
  action: string;
  resource_id: number;
  created_at: string;
}

export interface Me {
  id: number;
  username: string;
  role: Role;
  permissions: string[];
  company: { slug: string; name: string };
}

interface TokenPair {
  access_token: string;
  refresh_token: string;
}

export class ApiError extends Error {
  status: number; // 0 — serverga ulanib bo‘lmadi

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const errorText = (error: unknown) =>
  error instanceof Error ? error.message : "Kutilmagan xato yuz berdi.";

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (typeof init.body === "string") headers.set("Content-Type", "application/json");

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(0, "Serverga ulanib bo‘lmadi. Birozdan keyin qayta urinib ko‘ring.");
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const message =
      typeof body?.detail === "string"
        ? body.detail
        : response.status === 422
          ? "Kiritilgan ma’lumot noto‘g‘ri."
          : `Server xatosi (${response.status}).`;
    throw new ApiError(response.status, message);
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}

/* ---------- Sessiya ---------- */

const ACCESS_KEY = "crm_access_token";
const REFRESH_KEY = "crm_refresh_token";
const sessionListeners = new Set<() => void>();

export const tokenStorage = {
  getAccess: () => (typeof window === "undefined" ? null : localStorage.getItem(ACCESS_KEY)),
  getRefresh: () => (typeof window === "undefined" ? null : localStorage.getItem(REFRESH_KEY)),
  set: (pair: TokenPair) => {
    localStorage.setItem(ACCESS_KEY, pair.access_token);
    localStorage.setItem(REFRESH_KEY, pair.refresh_token);
  },
  clear: () => {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
};

// Sessiya tugaganda CRM login oynasiga qaytadi.
export function onSessionEnd(listener: () => void) {
  sessionListeners.add(listener);
  return () => void sessionListeners.delete(listener);
}

function endSession() {
  tokenStorage.clear();
  sessionListeners.forEach((listener) => listener());
}

async function rotate(staleAccess: string | null): Promise<boolean> {
  // Boshqa so‘rov yoki oyna allaqachon yangilagan bo‘lsa, shuni ishlatamiz.
  const access = tokenStorage.getAccess();
  if (access && access !== staleAccess) return true;
  const refresh = tokenStorage.getRefresh();
  if (!refresh) return false;
  try {
    tokenStorage.set(
      await request<TokenPair>("/api/v1/auth/refresh", {
        method: "POST",
        body: JSON.stringify({ refresh_token: refresh }),
      }),
    );
    return true;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return false;
    throw error;
  }
}

// Bitta refresh token ikki marta yuborilsa server sessiyani yopadi, shuning uchun navbat bilan.
let refreshing: Promise<boolean> | null = null;
function refreshSession(staleAccess: string | null): Promise<boolean> {
  refreshing ??= (async () => {
    try {
      return navigator.locks
        ? await navigator.locks.request("crm-refresh", () => rotate(staleAccess))
        : await rotate(staleAccess);
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

async function authed<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const access = tokenStorage.getAccess();
  const headers = new Headers(init.headers);
  if (access) headers.set("Authorization", `Bearer ${access}`);
  try {
    return await request<T>(path, { ...init, headers });
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    if (retry && (await refreshSession(access))) return authed<T>(path, init, false);
    endSession();
    throw new ApiError(401, "Sessiya tugadi. Qayta kiring.");
  }
}

const post = (body: unknown): RequestInit => ({ method: "POST", body: JSON.stringify(body) });

/* ---------- Ommaviy sayt ---------- */

export const publicApi = {
  apartments: () =>
    request<ServerApartment[]>(`/api/v1/companies/${COMPANY_SLUG}/kvartiralar?limit=100`),
  submitLead: (lead: { full_name: string; phone: string; apartment_id?: number }) =>
    request<{ id: number }>(
      `/api/v1/companies/${COMPANY_SLUG}/arizalar`,
      post({ ...lead, consent: true }),
    ),
};

/* ---------- CRM ---------- */

export const crmApi = {
  login: async (username: string, password: string) => {
    const body = new URLSearchParams({ username: username.trim().toLowerCase(), password });
    tokenStorage.set(await request<TokenPair>("/api/v1/auth/login", { method: "POST", body }));
  },
  logout: async () => {
    const refresh = tokenStorage.getRefresh();
    tokenStorage.clear();
    // Server javob bermasa ham brauzerdagi sessiya yopiladi.
    if (refresh) {
      await request("/api/v1/auth/logout", post({ refresh_token: refresh })).catch(() => {});
    }
  },
  me: () => authed<Me>("/api/v1/auth/me"),
  leads: () => authed<Lead[]>("/api/v1/crm/arizalar?limit=100&newest=true"),
  moveLead: (id: number, stage: Stage, version: number) =>
    authed<Lead>(`/api/v1/crm/arizalar/${id}/stage`, {
      method: "PATCH",
      body: JSON.stringify({ stage, expected_version: version }),
    }),
  history: (id: number) => authed<LeadEvent[]>(`/api/v1/crm/arizalar/${id}/history`),
  addNote: (id: number, body: string) =>
    authed<unknown>(`/api/v1/crm/arizalar/${id}/notes`, post({ body })),
  stats: (days: number) => authed<Stats>(`/api/v1/crm/stats?days=${days}`),
  apartments: () => authed<ServerApartment[]>("/api/v1/crm/apartments?limit=500"),
  changePrice: (id: number, price: number, expected: number) =>
    authed<ServerApartment>(`/api/v1/crm/inventory/apartments/${id}/price`, {
      method: "PATCH",
      body: JSON.stringify({ price_uzs: price, expected_price_uzs: expected }),
    }),
  changeStatus: (id: number, next: Availability, expected: Availability) =>
    authed<ServerApartment>(`/api/v1/crm/inventory/apartments/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ availability: next, expected_availability: expected }),
    }),
  audit: () => authed<AuditRow[]>("/api/v1/crm/audit?limit=100"),
};
