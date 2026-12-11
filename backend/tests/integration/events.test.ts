import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import app from '../../src/app';
import { pool } from '../../src/db/pool';
import { runMigrations } from '../../src/db/migrate';
import { seedAdmin } from '../../src/db/seedAdmin';

const sampleEvent = {
  title: 'Rock Night Live',
  description: 'Outdoor live concert',
  venue: 'Indore Arena',
  event_date: '2027-03-15T19:00:00.000Z',
  total_seats: 100,
  price_cents: 49900,
};

async function getAdminToken(): Promise<string> {
  await seedAdmin();
  const res = await request(app).post('/api/auth/login').send({
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  });
  return res.body.token as string;
}

async function getUserToken(): Promise<string> {
  const res = await request(app).post('/api/auth/register').send({
    name: 'Normal User',
    email: 'user@example.com',
    password: 'Password123',
  });
  return res.body.token as string;
}

describe('Events API', () => {
  beforeAll(async () => {
    await runMigrations();
  });

  beforeEach(async () => {
    await pool.query('TRUNCATE bookings, events, users RESTART IDENTITY CASCADE');
  });

  afterAll(async () => {
    await pool.end();
  });

  describe('POST /api/events', () => {
    it('allows ADMIN to create an event and sets available_seats equal to total_seats', async () => {
      const adminToken = await getAdminToken();

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent);

      expect(res.status).toBe(201);
      expect(res.body.event).toMatchObject({
        title: sampleEvent.title,
        venue: sampleEvent.venue,
        total_seats: 100,
        available_seats: 100,
        price_cents: 49900,
      });
      expect(res.body.event.id).toBeTypeOf('number');
    });

    it('returns 403 when a regular USER tries to create an event', async () => {
      const userToken = await getUserToken();

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send(sampleEvent);

      expect(res.status).toBe(403);
    });

    it('returns 401 when no auth token is provided', async () => {
      const res = await request(app).post('/api/events').send(sampleEvent);

      expect(res.status).toBe(401);
    });

    it('returns 400 when total_seats is 0 or price_cents is negative', async () => {
      const adminToken = await getAdminToken();

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...sampleEvent,
          total_seats: 0,
          price_cents: -100,
        });

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/events', () => {
    it('returns 200 with a list of all events without requiring login', async () => {
      const adminToken = await getAdminToken();

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent);

      const res = await request(app).get('/api/events');

      expect(res.status).toBe(200);
      expect(res.body.events).toHaveLength(1);
      expect(res.body.events[0].title).toBe('Rock Night Live');
    });
  });

  describe('GET /api/events/:id', () => {
    it('returns 200 with a single event by id', async () => {
      const adminToken = await getAdminToken();

      const created = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent);

      const eventId: number = created.body.event.id;
      const res = await request(app).get(`/api/events/${eventId}`);

      expect(res.status).toBe(200);
      expect(res.body.event).toMatchObject({
        id: eventId,
        title: 'Rock Night Live',
        available_seats: 100,
      });
    });

    it('returns 404 when event does not exist', async () => {
      const res = await request(app).get('/api/events/99999');

      expect(res.status).toBe(404);
    });
  });
});
