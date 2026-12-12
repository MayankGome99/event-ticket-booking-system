import type {
  AuthResponse,
  Booking,
  BookingWithEvent,
  CreateEventPayload,
  EventItem,
  UpdateEventPayload,
  User,
} from '../types/api';

const API_BASE =
  (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:4000/api';

const TOKEN_KEY = 'etbs_token';

export interface EventQueryFilters {
  search?: string | undefined;
  category?: string | undefined;
  date?: string | undefined;
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);

  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const data = (await res.json().catch(() => null)) as { error?: string } | null;

  if (!res.ok) {
    throw new Error(data?.error ?? `Request failed (${res.status})`);
  }

  return data as T;
}

// Auth
export function registerApi(
  name: string,
  email: string,
  password: string
): Promise<AuthResponse> {
  return request<AuthResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  });
}

export function loginApi(email: string, password: string): Promise<AuthResponse> {
  return request<AuthResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function fetchMeApi(): Promise<{ user: User }> {
  return request<{ user: User }>('/auth/me');
}

// Events
export function fetchEventsApi(
  filters?: EventQueryFilters
): Promise<{ events: EventItem[] }> {
  const params = new URLSearchParams();
  if (filters?.search?.trim()) {
    params.set('search', filters.search.trim());
  }
  if (filters?.category?.trim()) {
    params.set('category', filters.category.trim());
  }
  if (filters?.date?.trim()) {
    params.set('date', filters.date.trim());
  }
  const query = params.toString();
  return request<{ events: EventItem[] }>(query ? `/events?${query}` : '/events');
}

export function fetchEventByIdApi(id: number): Promise<{ event: EventItem }> {
  return request<{ event: EventItem }>(`/events/${id}`);
}

export function createEventApi(
  payload: CreateEventPayload
): Promise<{ event: EventItem }> {
  return request<{ event: EventItem }>('/events', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateEventApi(
  id: number,
  payload: UpdateEventPayload
): Promise<{ event: EventItem }> {
  return request<{ event: EventItem }>(`/events/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function addEventSeatsApi(
  id: number,
  seats: number
): Promise<{ event: EventItem }> {
  return request<{ event: EventItem }>(`/events/${id}/add-seats`, {
    method: 'POST',
    body: JSON.stringify({ seats }),
  });
}

export function deleteEventApi(id: number): Promise<void> {
  return request<void>(`/events/${id}`, {
    method: 'DELETE',
  });
}

// Bookings
export function createBookingApi(
  event_id: number,
  tickets: number
): Promise<{ booking: Booking }> {
  return request<{ booking: Booking }>(`/events/${event_id}/book`, {
    method: 'POST',
    body: JSON.stringify({ tickets }),
  });
}

export function fetchMyBookingsApi(): Promise<{ bookings: BookingWithEvent[] }> {
  return request<{ bookings: BookingWithEvent[] }>('/bookings/me');
}

export function cancelBookingApi(id: number): Promise<{ booking: Booking }> {
  return request<{ booking: Booking }>(`/bookings/${id}/cancel`, {
    method: 'POST',
  });
}
