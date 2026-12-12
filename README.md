# Event Ticket Booking System

A full-stack **Event Ticket Booking System** built with **PostgreSQL, Express, React, and Node.js (TypeScript)**, developed test-first (Red → Green → Refactor) with database-level concurrency control.

Users register, browse and search upcoming events, book tickets and cancel bookings. Admins manage events and seat capacity.

---

## Features

### User Capabilities
- **Authentication:** Registration and login with JWT and password strength validation (8–20 characters, uppercase, lowercase, digit, and special character).
- **Upcoming Event Discovery & Search:** Authenticated event catalog (`GET /api/events` and `GET /api/events/search`) showing only upcoming events (`event_date > NOW()`), with filtering by **keyword** (name, venue, or event code), **category**, **date range**, and **price range**.
- **Atomic Ticket Reservation:** Reserve tickets on upcoming events (`POST /api/events/:id/book`) with live seat availability, automatic total price, and UI + API protection against booking started or sold-out events.
- **Booking Management:** View personal bookings (`GET /api/bookings/me`) and cancel confirmed bookings before the event starts (`POST /api/bookings/:id/cancel`). Cancelling returns the seats to the event.

### Admin Capabilities
- **Event Management:** Create, edit, and delete events with a unique `event_code`, `name`, `category`, `venue`, `event_date`, `total_seats`, and `price_cents`.
- **Add Seats:** Add extra seats to an event (`POST /api/events/:id/add-seats`), increasing both `total_seats` and `available_seats`.
- **Integrity Guards:** Total seats cannot drop below already-booked seats, and an event that has bookings cannot be deleted (`409 Conflict`).

---

## Business Rules

| Rule | How it is enforced |
| :--- | :--- |
| Unique event code | `UNIQUE (event_code)` in the database; create and update return `409` for duplicates |
| Ticket count | Must be a whole number of at least 1 and no more than the seats available; otherwise rejected and seats do not change |
| No past events | Booking an event whose date has passed is rejected |
| Booking record | Stores user, event, ticket count, total price (price at booking time × tickets), booking time, and status (`CONFIRMED` / `CANCELLED`) |
| Cancellation | Only the owner, only before the event starts, never twice; seats are returned in the same transaction |
| Admin accounts | `POST /api/auth/register` always creates a `USER`. The admin is created by a seed script from environment variables |

Prices are stored as integers in minor units (`price_cents`) to avoid floating-point errors.

---

## Architecture & Concurrency Control

The backend is layered: `routes → controllers → services → repositories`. Controllers handle HTTP and validation (Zod), services hold business rules and transactions, and repositories contain only SQL.

To prevent overselling when many users book the last seats at the same time:
1. **Explicit SQL transactions:** Booking, cancellation, event update and add-seats run inside `BEGIN` / `COMMIT` / `ROLLBACK` using a `pg` `PoolClient`.
2. **Row-level locking:** The event row is locked with `SELECT ... FROM events WHERE id = $1 FOR UPDATE` before seats are checked and changed, so concurrent requests are processed one after another.
3. **Database constraints:** `UNIQUE (event_code)`, `CHECK (total_seats > 0)`, `CHECK (available_seats >= 0 AND available_seats <= total_seats)`, and `ON DELETE RESTRICT` on bookings.

A concurrency test sends parallel bookings for the last seats and checks that seats never go below zero.

**Design decision:** deleting an event that has any booking is blocked with `409`. This keeps booking history intact. The trade-off is that an admin cannot delete an event once someone has booked it.

---

## Tech Stack

- **Backend:** Node.js, Express 5, TypeScript, `pg` (PostgreSQL driver), Zod, `bcryptjs`, `jsonwebtoken`
- **Database:** PostgreSQL 16 (Docker Compose)
- **Frontend:** React 19, TypeScript, React Router 7, Tailwind CSS, Vite
- **Testing & CI:** Vitest, Supertest, React Testing Library, GitHub Actions

---

## API Overview

| Method | Endpoint | Access | Notes |
| :--- | :--- | :--- | :--- |
| POST | `/api/auth/register` | Public | `{ name, email, password }` |
| POST | `/api/auth/login` | Public | `{ email, password }`, returns JWT |
| GET | `/api/auth/me` | User | Current user |
| GET | `/api/events` | User | Upcoming events |
| GET | `/api/events/search` | User | Filter by keyword, category, date range, price range |
| GET | `/api/events/:id` | Public | Single event |
| POST | `/api/events` | Admin | Create event |
| PUT | `/api/events/:id` | Admin | Update event |
| DELETE | `/api/events/:id` | Admin | Delete event (`409` if it has bookings) |
| POST | `/api/events/:id/add-seats` | Admin | `{ "seats": 50 }` |
| POST | `/api/events/:id/book` | User | `{ "tickets": 2 }` |
| GET | `/api/bookings/me` | User | Logged-in user's bookings |
| POST | `/api/bookings/:id/cancel` | Owner | Cancel a booking |

---

## Local Setup & Running

**Requirements:** Node.js 22, npm, Docker with Docker Compose.

### 1. Start PostgreSQL
From the repository root:
```bash
docker compose up -d
```
This starts PostgreSQL on port `5433` with two databases: `event_booking_dev` and `event_booking_test`.

> If you change the database schema later, recreate the volumes so the new tables are created:
> `docker compose down -v && docker compose up -d`

### 2. Run the backend
```bash
cd backend
cp .env.example .env
npm install
npm run dev
```
The API runs at `http://localhost:4000`. On start it creates the tables and seeds the admin account from `.env`.

Default admin login (from `.env.example`; change it for any real use):
- Email: `admin@eventbooking.com`
- Password: `Admin@123456`

### 3. Run the frontend
In a new terminal:
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`. To point the frontend at another API, set `VITE_API_URL` (default `http://localhost:4000/api`).

### 4. Run the tests
PostgreSQL must be running (step 1).
```bash
cd backend && npm test
cd frontend && npm test
```
Backend tests are integration tests against a **real PostgreSQL test database** (no in-memory database).

---

## Test Report

| Suite | Test files | Tests | Result |
| :--- | :--- | :--- | :--- |
| Backend (Vitest + Supertest, real PostgreSQL) | 6 | 59 | All passed |
| Frontend (Vitest + React Testing Library) | 4 | 17 | All passed |

Both suites also run on every push in GitHub Actions (`.github/workflows/ci.yml`), with PostgreSQL started as a service container.

---

## Screenshots

| | |
| :--- | :--- |
| **Upcoming events** | **Event details & booking** |
| ![Upcoming events](screenshots/events-upcoming.png) | ![Event detail and booking](screenshots/event-detail-booking.png) |
| **Booking confirmed** | **My bookings** |
| ![Booking confirmed](screenshots/booking-confirmed.png) | ![My bookings](screenshots/user-my-bookings.png) |
| **Cancel confirmation** | **Admin: manage events** |
| ![Cancel modal](screenshots/user-cancel-modal.png) | ![Admin manage events](screenshots/admin-manage-events.png) |
| **Admin: create event** | **Admin: delete confirmation** |
| ![Admin create event](screenshots/admin-create-event.png) | ![Admin delete modal](screenshots/admin-delete-modal.png) |

---

## My AI Usage

> Edit the bracketed parts so they describe exactly what you did.

**Tools used**
- **Gemini** — main assistant during development.
- **Claude** — used for design review, code review and explanations.

**How I used them**
- **Gemini:** I used it to plan the folder structure, database schema and the order of TDD slices, and to work through each slice one Red-Green-Refactor cycle at a time. [I typed the code myself instead of copy-pasting, and ran each failing test before writing the fix.]
- **Claude:** I used it to improve my prompt, to review my code against the assessment PDF, and to understand concurrency. The review found that cancellation was allowed after an event started, that event update could overwrite seats booked at the same moment, and that event code, category, search, add-seats and some API routes were missing or different from the specification. [I fixed these with failing tests first.] I also used it to review my resume and the application form answers.
- Commits where AI helped include a `Co-authored-by` trailer.
- All chat history is in the `prompts/` folder.

**Reflection**
[Write 3–5 sentences in your own words. For example: what AI made faster, where it was wrong or too generic and you changed it, what you learned about row locking and TDD, and what you would do differently next time.]

---

## Project Structure

```text
event-ticket-booking-system/
├── .github/workflows/ci.yml   # Backend + frontend tests and builds on every push
├── docker-compose.yml         # PostgreSQL (dev + test databases)
├── prompts/                   # AI chat history
├── screenshots/
├── backend/
│   ├── src/                   # routes, controllers, services, repositories, middleware, db
│   └── tests/integration/     # Supertest tests against real PostgreSQL
└── frontend/
    └── src/                   # pages, components, context, api client, types
```