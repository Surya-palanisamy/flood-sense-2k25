const API_BASE = import.meta.env.VITE_API_URL ?? "/api"
const TOKEN_KEY = "floodToken"

export interface ApiUser {
  id: string
  name: string
  email: string
  role: string
  avatar: string
}

export class ApiError extends Error {
  code?: string
  status: number
  constructor(message: string, code: string | undefined, status: number) {
    super(message)
    this.name = "ApiError"
    this.code = code
    this.status = status
  }
}

export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (token: string) => localStorage.setItem(TOKEN_KEY, token)
export const clearToken = () => localStorage.removeItem(TOKEN_KEY)

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken()
  let res: Response
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers as Record<string, string> | undefined),
      },
    })
  } catch {
    throw new ApiError("Network error. Check your connection and try again.", "NETWORK_ERROR", 0)
  }
  const data = await res.json().catch(() => ({} as { message?: string; code?: string }))
  if (!res.ok) {
    throw new ApiError(
      data.message || `Request failed (${res.status})`,
      data.code,
      res.status
    )
  }
  return data as T
}

export const authApi = {
  login: (email: string, password: string) =>
    apiRequest<{ token: string; user: ApiUser }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  register: (email: string, password: string, name?: string, avatar?: string) =>
    apiRequest<{ token: string; user: ApiUser }>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, name, avatar }),
    }),
  me: () => apiRequest<{ user: ApiUser }>("/auth/me"),
  updateProfile: (name: string, email: string, avatar?: string) =>
    apiRequest<{ user: ApiUser }>("/auth/profile", {
      method: "PUT",
      body: JSON.stringify({ name, email, avatar }),
    }),
  changePassword: (currentPassword: string, newPassword: string) =>
    apiRequest<{ ok: boolean; message: string }>("/auth/change-password", {
      method: "PUT",
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
}

export interface ApiNotification {
  id: string
  userId: string
  title: string
  message: string
  type: "info" | "warning" | "error" | "success"
  location?: string
  district?: string
  severity?: string
  coordinates?: [number, number]
  read: boolean
  timestamp: string
}

export const notificationsApi = {
  list: () => apiRequest<{ notifications: ApiNotification[] }>("/notifications"),
  create: (n: {
    title: string
    message: string
    type?: string
    location?: string
    district?: string
    severity?: string
    coordinates?: [number, number]
    broadcast?: boolean
  }) =>
    apiRequest<{ notifications: ApiNotification[] }>("/notifications", {
      method: "POST",
      body: JSON.stringify(n),
    }),
  markRead: (id: string) =>
    apiRequest<{ notification: ApiNotification }>(`/notifications/${id}/read`, { method: "PATCH" }),
  markAllRead: () =>
    apiRequest<{ ok: boolean; modifiedCount: number }>("/notifications/read-all", { method: "PATCH" }),
  remove: (id: string) => apiRequest<{ ok: boolean }>(`/notifications/${id}`, { method: "DELETE" }),
  clearAll: () => apiRequest<{ ok: boolean; deletedCount: number }>("/notifications", { method: "DELETE" }),
}

export interface AlertRequest {
  id: string
  userId: string
  userName: string
  userEmail: string
  title: string
  message: string
  type: "info" | "warning" | "error" | "success"
  location?: string
  district?: string
  severity?: string
  coordinates?: [number, number]
  status: "pending" | "approved" | "rejected"
  reviewedBy: string | null
  reviewedAt: string | null
  createdAt: string
}

export const alertRequestsApi = {
  submit: (a: {
    title: string
    message: string
    type?: string
    location?: string
    district?: string
    severity?: string
    coordinates?: [number, number]
  }) =>
    apiRequest<{ request: AlertRequest }>("/alerts/requests", {
      method: "POST",
      body: JSON.stringify(a),
    }),
  listMine: () => apiRequest<{ requests: AlertRequest[] }>("/alerts/requests/mine"),
  listPending: () =>
    apiRequest<{ requests: AlertRequest[] }>("/alerts/requests?status=pending"),
  approve: (id: string) =>
    apiRequest<{ ok: boolean; broadcastCount: number }>(`/alerts/requests/${id}/approve`, {
      method: "PATCH",
    }),
  reject: (id: string) =>
    apiRequest<{ ok: boolean }>(`/alerts/requests/${id}/reject`, { method: "PATCH" }),
}

// Resize/compress a picked image to a small JPEG data URL suitable for
// storing as the user's avatar in MongoDB.
export async function fileToAvatarDataUrl(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image()
      i.onload = () => resolve(i)
      i.onerror = reject
      i.src = url
    })
    const max = 256
    const scale = Math.min(1, max / Math.max(img.width, img.height))
    const canvas = document.createElement("canvas")
    canvas.width = Math.max(1, Math.round(img.width * scale))
    canvas.height = Math.max(1, Math.round(img.height * scale))
    canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL("image/jpeg", 0.85)
  } finally {
    URL.revokeObjectURL(url)
  }
}
