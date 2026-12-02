export type LuxuryFleetItem = {
  id: string | number
  name: string
  title: string
  description: string
  image_url: string
  price: number
  status: "vacant" | "booked"
  category: "luxury"
}

type SupabaseClientOptions = {
  url: string
  anonKey: string
}

/**
 * Small, dependency-free browser client for the Supabase REST API.
 * Pass the project URL and public anon key at initialization. Keep RLS enabled;
 * the anon key is public and must never be used as an admin credential.
 */
export function createSupabaseClient({ url, anonKey }: SupabaseClientOptions) {
  const baseUrl = url.replace(/\/+$/, "")

  if (!/^https:\/\//i.test(baseUrl)) {
    throw new Error("A valid HTTPS Supabase project URL is required.")
  }
  if (!anonKey.trim()) {
    throw new Error("A Supabase anon key is required.")
  }

  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await fetch(`${baseUrl}/rest/v1/${path}`, {
      ...init,
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
        "Content-Type": "application/json",
        ...init.headers,
      },
    })

    if (!response.ok) {
      const details = await response.text()
      throw new Error(`Supabase request failed (${response.status}): ${details}`)
    }

    if (response.status === 204) return undefined as T
    return response.json() as Promise<T>
  }

  return {
    async getLuxuryFleet(limit = 12, offset = 0) {
      const safeLimit = Math.max(1, Math.min(48, Math.trunc(limit)))
      const safeOffset = Math.max(0, Math.trunc(offset))
      const query = new URLSearchParams({
        select: "id,name,title,description,image_url,price,status,category",
        category: "eq.luxury",
        order: "id.asc",
        limit: String(safeLimit),
        offset: String(safeOffset),
      })
      return request<LuxuryFleetItem[]>(`luxury_fleet?${query.toString()}`)
    },

    async createBooking(booking: {
      item_id: LuxuryFleetItem["id"]
      customer_name: string
      email: string
      phone?: string
      message?: string
    }) {
      const payload = {
        item_id: booking.item_id,
        customer_name: booking.customer_name.trim(),
        email: booking.email.trim(),
        phone: booking.phone?.trim() || null,
        message: booking.message?.trim() || null,
      }

      if (!payload.customer_name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
        throw new Error("Enter your name and a valid email address.")
      }

      return request<unknown>("luxury_bookings", {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify(payload),
      })
    },
  }
}
