# Event Ticket Booking System

A full-stack **Event Ticket Booking System** built with **PostgreSQL, Express, React, and Node.js (TypeScript)** following strict **Test-Driven Development (RED → GREEN)** and database-level concurrency control.

---

## Features

### User Capabilities
- **Authentication:** Secure registration and login with JWT authentication and password strength validation (8–20 characters, uppercase, lowercase, digit, and special character).
- **Upcoming Event Discovery & Search:** Authenticated event catalog (`GET /api/events` and `GET /api/events/search`) showing only upcoming events (`event_date > NOW()`), with live filtering by **search keyword** (name, venue, or event code), **category**, **date range**, and **price range**.
- **Atomic Ticket Reservation:** Reserve seats on upcoming events (`POST /api/events/:id/book`) with real-time seat availability, automatic total calculation, and UI + API protection against booking started or sold-out events.
- **Booking Management:** View personal booking history (`GET /api/bookings/me`) and cancel confirmed bookings prior to event start (`POST /api/bookings/:id/cancel`) with a confirmation modal, atomically returning seats to the event pool.

### Admin Capabilities
- **Event Lifecycle Management:** Create, edit, and delete events (with delete confirmation modal) enforcing unique `event_code`, `name`, `category`, `venue`, `event_date`, `total_seats`, and `price_cents`.
- **Seat Capacity Expansion:** Add extra seats to existing events (`POST /api/events/:id/add-seats`), incrementing both `total_seats` and `available_seats` safely.
- **Data Integrity Guards:** Prevents reducing `total_seats` below already-booked seats and prevents deleting events with active booking history.

---

## Architecture & Concurrency Control

To prevent race conditions and overselling when multiple users book the final seats simultaneously:
1. **Explicit SQL Transactions:** Booking, cancellation, and seat updates run inside explicit `BEGIN` / `COMMIT` / `ROLLBACK` transactions using `pg` `PoolClient`.
2. **Row-Level Locking (`FOR UPDATE`):** The target event row is locked with `SELECT * FROM events WHERE id = $1 FOR UPDATE` before checking `available_seats` and decrementing inventory, serializing concurrent transactions cleanly.
3. **Database Constraints:** PostgreSQL enforces `UNIQUE (event_code)`, `CHECK (total_seats > 0)`, `CHECK (available_seats >= 0 AND available_seats <= total_seats)`, and `ON DELETE RESTRICT` on booked events.

---

## Tech Stack

- **Backend:** Node.js, Express 5, TypeScript, `pg` (PostgreSQL driver), Zod, `bcryptjs`, `jsonwebtoken`
- **Database:** PostgreSQL 16 (via Docker Compose)
- **Frontend:** React 19, TypeScript, React Router 7, Tailwind CSS, Vite
- **Testing & CI:** Vitest, Supertest, React Testing Library, GitHub Actions

---

## Local Setup & Running

### 1. Start PostgreSQL with Docker Compose
From the repository root (`event-ticket-booking-system`):
```bash
docker compose up -d
