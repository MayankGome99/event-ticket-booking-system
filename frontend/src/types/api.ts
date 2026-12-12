export interface User {
  id: number;
  name: string;
  email: string;
  role: 'USER' | 'ADMIN';
  created_at: string;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface EventItem {
  id: number;
  event_code: string;
  name: string;
  category: string;
  description: string;
  venue: string;
  event_date: string;
  total_seats: number;
  available_seats: number;
  price_cents: number;
  created_by: number | null;
  created_at: string;
  updated_at: string;
}

export interface CreateEventPayload {
  event_code: string;
  name: string;
  category: string;
  description: string;
  venue: string;
  event_date: string;
  total_seats: number;
  price_cents: number;
}

export type UpdateEventPayload = Partial<CreateEventPayload>;

export interface Booking {
  id: number;
  user_id: number;
  event_id: number;
  seat_count: number;
  total_price_cents: number;
  status: 'CONFIRMED' | 'CANCELLED';
  created_at: string;
}

export interface BookingWithEvent extends Booking {
  event_name: string;
  event_venue: string;
  event_date: string;
}
