import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import app from '../../src/app';
import { pool } from '../../src/db/pool';
import { runMigrations } from '../../src/db/migrate';
import { seedAdmin } from '../../src/db/seedAdmin';

async function getAdminToken(): Promise<string> {
  await seedAdmin();
  const res = await request(app).post('/api/auth/login').send({
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  });
  return res.body.token as string;
}

async function registerAndGetToken(name: string, email: string): Promise<string> {
  const res = await request(app).post('/api/auth/register').send({
    name,
    email,
    password: 'Password@123',
  });
  return res.body.token as string;
}

async function createSampleEvent(
  adminToken: string,
  totalSeats = 10,
  priceCents = 50000,
  eventCode = 'COLD-001'
): Promise<number> {
  const res = await request(app)
    .post('/api/events')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      event_code: eventCode,
      name: 'Coldplay Tribute Night',
      category: 'Concert',
      description: 'Live concert',
      venue: 'Indore Arena',
      event_date: '2027-04-20T19:00:00.000Z',
      total_seats: totalSeats,
      price_cents: priceCents,
    });
  return res.body.event.id as number;
}

describe('Bookings API', () => {
  beforeAll(async () => {
    await runMigrations();
  });

  beforeEach(async () => {
    await pool.query('TRUNCATE bookings, events, users RESTART IDENTITY CASCADE');
  });

  afterAll(async () => {
    await pool.end();
  });

  describe('POST /api/bookings', () => {
    it('books seats, calculates total_price_cents, and decrements available_seats', async () => {
      const adminToken = await getAdminToken();
      const userToken = await registerAndGetToken('Mayank', 'mayank@example.com');
      const eventId = await createSampleEvent(adminToken, 10, 25000);

      const res = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ event_id: eventId, seat_count: 3 });

      expect(res.status).toBe(201);
      expect(res.body.booking).toMatchObject({
        event_id: eventId,
        seat_count: 3,
        total_price_cents: 75000,
        status: 'CONFIRMED',
      });
      expect(res.body.booking.id).toBeTypeOf('number');

      const eventRes = await request(app).get(`/api/events/${eventId}`);
      expect(eventRes.body.event.available_seats).toBe(7);
    });

    it('returns 401 when no auth token is provided', async () => {
      const res = await request(app)
        .post('/api/bookings')
        .send({ event_id: 1, seat_count: 2 });

      expect(res.status).toBe(401);
    });

    it('returns 400 when seat_count is 0 or negative', async () => {
      const userToken = await registerAndGetToken('Mayank', 'mayank@example.com');

      const res = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ event_id: 1, seat_count: 0 });

      expect(res.status).toBe(400);
    });

    it('returns 400 when trying to book an event that has already passed', async () => {
      const adminToken = await getAdminToken();
      const userToken = await registerAndGetToken('Mayank', 'mayank@example.com');
      const eventId = await createSampleEvent(adminToken, 10, 10000);

      await pool.query(
        `UPDATE events SET event_date = '2020-01-01T10:00:00.000Z' WHERE id = $1`,
        [eventId]
      );

      const res = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ event_id: eventId, seat_count: 2 });

      expect(res.status).toBe(400);

      const eventRes = await request(app).get(`/api/events/${eventId}`);
      expect(eventRes.body.event.available_seats).toBe(10);
    });

    it('returns 404 when the event does not exist', async () => {
      const userToken = await registerAndGetToken('Mayank', 'mayank@example.com');

      const res = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ event_id: 99999, seat_count: 2 });

      expect(res.status).toBe(404);
    });

    it('returns 409 when requested seats exceed available_seats', async () => {
      const adminToken = await getAdminToken();
      const userToken = await registerAndGetToken('Mayank', 'mayank@example.com');
      const eventId = await createSampleEvent(adminToken, 2, 10000);

      const res = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ event_id: eventId, seat_count: 3 });

      expect(res.status).toBe(409);

      const eventRes = await request(app).get(`/api/events/${eventId}`);
      expect(eventRes.body.event.available_seats).toBe(2);
    });

    it('prevents overselling when two users book the last seats concurrently', async () => {
      const adminToken = await getAdminToken();
      const userOneToken = await registerAndGetToken('User One', 'user1@example.com');
      const userTwoToken = await registerAndGetToken('User Two', 'user2@example.com');
      const eventId = await createSampleEvent(adminToken, 5, 10000);

      const [resOne, resTwo] = await Promise.all([
        request(app)
          .post('/api/bookings')
          .set('Authorization', `Bearer ${userOneToken}`)
          .send({ event_id: eventId, seat_count: 4 }),
        request(app)
          .post('/api/bookings')
          .set('Authorization', `Bearer ${userTwoToken}`)
          .send({ event_id: eventId, seat_count: 4 }),
      ]);

      const statuses = [resOne.status, resTwo.status].sort((a, b) => a - b);
      expect(statuses).toEqual([201, 409]);

      const eventRes = await request(app).get(`/api/events/${eventId}`);
      expect(eventRes.body.event.available_seats).toBe(1);
    });
  });

  describe('GET /api/bookings/me', () => {
    it('returns 200 with only the authenticated user bookings and event details', async () => {
      const adminToken = await getAdminToken();
      const userOneToken = await registerAndGetToken('User One', 'user1@example.com');
      const userTwoToken = await registerAndGetToken('User Two', 'user2@example.com');
      const eventId = await createSampleEvent(adminToken, 10, 20000);

      await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ event_id: eventId, seat_count: 2 });

      await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${userTwoToken}`)
        .send({ event_id: eventId, seat_count: 3 });

      const res = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userOneToken}`);

      expect(res.status).toBe(200);
      expect(res.body.bookings).toHaveLength(1);
      expect(res.body.bookings[0]).toMatchObject({
        event_id: eventId,
        seat_count: 2,
        total_price_cents: 40000,
        status: 'CONFIRMED',
        event_name: 'Coldplay Tribute Night',
        event_venue: 'Indore Arena',
      });
    });

    it('returns 401 when no auth token is provided', async () => {
      const res = await request(app).get('/api/bookings/me');

      expect(res.status).toBe(401);
    });
  });

  describe('PATCH /api/bookings/:id/cancel', () => {
    it('cancels the booking and atomically restores available_seats', async () => {
      const adminToken = await getAdminToken();
      const userToken = await registerAndGetToken('Mayank', 'mayank@example.com');
      const eventId = await createSampleEvent(adminToken, 10, 15000);

      const bookRes = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ event_id: eventId, seat_count: 4 });

      const bookingId: number = bookRes.body.booking.id;

      const cancelRes = await request(app)
        .patch(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.booking).toMatchObject({
        id: bookingId,
        status: 'CANCELLED',
      });

      const eventRes = await request(app).get(`/api/events/${eventId}`);
      expect(eventRes.body.event.available_seats).toBe(10);
    });

    it('returns 409 when cancelling a booking that is already cancelled', async () => {
      const adminToken = await getAdminToken();
      const userToken = await registerAndGetToken('Mayank', 'mayank@example.com');
      const eventId = await createSampleEvent(adminToken, 10, 15000);

      const bookRes = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ event_id: eventId, seat_count: 4 });

      const bookingId: number = bookRes.body.booking.id;

      await request(app)
        .patch(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      const secondCancelRes = await request(app)
        .patch(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(secondCancelRes.status).toBe(409);

      const eventRes = await request(app).get(`/api/events/${eventId}`);
      expect(eventRes.body.event.available_seats).toBe(10);
    });

    it('returns 403 when another user tries to cancel someone else booking', async () => {
      const adminToken = await getAdminToken();
      const ownerToken = await registerAndGetToken('Owner', 'owner@example.com');
      const otherToken = await registerAndGetToken('Other', 'other@example.com');
      const eventId = await createSampleEvent(adminToken, 10, 15000);

      const bookRes = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ event_id: eventId, seat_count: 2 });

      const cancelRes = await request(app)
        .patch(`/api/bookings/${bookRes.body.booking.id}/cancel`)
        .set('Authorization', `Bearer ${otherToken}`);

      expect(cancelRes.status).toBe(403);
    });

    it('returns 400 when trying to cancel after the event has started', async () => {
      const adminToken = await getAdminToken();
      const userToken = await registerAndGetToken('Mayank', 'mayank@example.com');
      const eventId = await createSampleEvent(adminToken, 10, 15000);

      const bookRes = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ event_id: eventId, seat_count: 2 });

      const bookingId: number = bookRes.body.booking.id;

      await pool.query(
        `UPDATE events SET event_date = '2020-01-01T10:00:00.000Z' WHERE id = $1`,
        [eventId]
      );

      const cancelRes = await request(app)
        .patch(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(cancelRes.status).toBe(400);

      const eventRes = await request(app).get(`/api/events/${eventId}`);
      expect(eventRes.body.event.available_seats).toBe(8);
    });

    it('returns 404 when booking does not exist', async () => {
      const userToken = await registerAndGetToken('Mayank', 'mayank@example.com');

      const res = await request(app)
        .patch('/api/bookings/99999/cancel')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(404);
    });
  });
});
