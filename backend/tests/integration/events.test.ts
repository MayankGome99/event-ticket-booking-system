import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import app from '../../src/app';
import { pool } from '../../src/db/pool';
import { runMigrations } from '../../src/db/migrate';
import { seedAdmin } from '../../src/db/seedAdmin';

const sampleEvent = {
  event_code: 'ROCK-001',
  name: 'Rock Night Live',
  category: 'Concert',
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
    password: 'Password@123',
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
        event_code: sampleEvent.event_code,
        name: sampleEvent.name,
        category: sampleEvent.category,
        venue: sampleEvent.venue,
        total_seats: 100,
        available_seats: 100,
        price_cents: 49900,
      });
      expect(res.body.event.id).toBeTypeOf('number');
    });

    it('returns 409 when creating an event with a duplicate event_code', async () => {
      const adminToken = await getAdminToken();

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent);

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...sampleEvent, name: 'Different Show Same Code' });

      expect(res.status).toBe(409);
    });

    it('returns 400 when event_code or category is missing', async () => {
      const adminToken = await getAdminToken();

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Incomplete Event',
          description: 'Missing code and category',
          venue: 'Indore Arena',
          event_date: '2027-03-15T19:00:00.000Z',
          total_seats: 50,
          price_cents: 10000,
        });

      expect(res.status).toBe(400);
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

    it('returns 400 when event_date is in the past', async () => {
      const adminToken = await getAdminToken();

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...sampleEvent,
          event_date: '2020-01-01T10:00:00.000Z',
        });

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/events', () => {
    it('returns 401 when no auth token is provided', async () => {
      const res = await request(app).get('/api/events');

      expect(res.status).toBe(401);
    });

    it('returns 200 with only upcoming events for authenticated users', async () => {
      const adminToken = await getAdminToken();
      const userToken = await getUserToken();

      const upcomingRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent);

      const pastRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...sampleEvent,
          event_code: 'PAST-001',
          name: 'Past Concert',
        });

      await pool.query(
        `UPDATE events SET event_date = '2020-01-01T10:00:00.000Z' WHERE id = $1`,
        [pastRes.body.event.id]
      );

      const res = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.events).toHaveLength(1);
      expect(res.body.events[0].id).toBe(upcomingRes.body.event.id);
      expect(res.body.events[0].name).toBe('Rock Night Live');
    });

    it('filters events by search query, category, and date', async () => {
      const adminToken = await getAdminToken();
      const userToken = await getUserToken();

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent);

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          event_code: 'TECH-002',
          name: 'React & Node Summit',
          category: 'Conference',
          description: 'Developer conference',
          venue: 'Bhopal Convention Center',
          event_date: '2027-05-10T10:00:00.000Z',
          total_seats: 200,
          price_cents: 99900,
        });

      const searchRes = await request(app)
        .get('/api/events?search=bhopal')
        .set('Authorization', `Bearer ${userToken}`);
      expect(searchRes.status).toBe(200);
      expect(searchRes.body.events).toHaveLength(1);
      expect(searchRes.body.events[0].event_code).toBe('TECH-002');

      const categoryRes = await request(app)
        .get('/api/events?category=concert')
        .set('Authorization', `Bearer ${userToken}`);
      expect(categoryRes.status).toBe(200);
      expect(categoryRes.body.events).toHaveLength(1);
      expect(categoryRes.body.events[0].event_code).toBe('ROCK-001');

      const dateRes = await request(app)
        .get('/api/events?date=2027-05-10')
        .set('Authorization', `Bearer ${userToken}`);
      expect(dateRes.status).toBe(200);
      expect(dateRes.body.events).toHaveLength(1);
      expect(dateRes.body.events[0].event_code).toBe('TECH-002');
    });
  });

  describe('GET /api/events/search', () => {
    it('returns 401 when no auth token is provided', async () => {
      const res = await request(app).get('/api/events/search?name=Rock');

      expect(res.status).toBe(401);
    });

    it('searches events by name, venue, category, date range, and price range', async () => {
      const adminToken = await getAdminToken();
      const userToken = await getUserToken();

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent);

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          event_code: 'TECH-002',
          name: 'React & Node Summit',
          category: 'Conference',
          description: 'Developer conference',
          venue: 'Bhopal Convention Center',
          event_date: '2027-05-10T10:00:00.000Z',
          total_seats: 200,
          price_cents: 99900,
        });

      const res = await request(app)
        .get(
          '/api/events/search?name=Summit&venue=Bhopal&category=Conference&startDate=2027-05-01&endDate=2027-05-31&minPrice=50000&maxPrice=120000'
        )
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.events).toHaveLength(1);
      expect(res.body.events[0].event_code).toBe('TECH-002');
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
        event_code: 'ROCK-001',
        name: 'Rock Night Live',
        category: 'Concert',
        available_seats: 100,
      });
    });

    it('returns 404 when event does not exist', async () => {
      const res = await request(app).get('/api/events/99999');

      expect(res.status).toBe(404);
    });
  });

  describe('PUT /api/events/:id', () => {
    it('allows ADMIN to update an event and adjusts available_seats when total_seats changes', async () => {
      const adminToken = await getAdminToken();

      const created = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent);

      const eventId: number = created.body.event.id;

      const res = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          event_code: 'ROCK-VIP',
          name: 'Rock Night Live - VIP Edition',
          category: 'Music Festival',
          venue: 'Bhopal Stadium',
          total_seats: 150,
          price_cents: 59900,
        });

      expect(res.status).toBe(200);
      expect(res.body.event).toMatchObject({
        id: eventId,
        event_code: 'ROCK-VIP',
        name: 'Rock Night Live - VIP Edition',
        category: 'Music Festival',
        venue: 'Bhopal Stadium',
        total_seats: 150,
        available_seats: 150,
        price_cents: 59900,
      });
    });

    it('returns 409 when updating an event to an existing event_code', async () => {
      const adminToken = await getAdminToken();

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...sampleEvent, event_code: 'ROCK-001' });

      const second = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...sampleEvent,
          name: 'Jazz Evening',
          event_code: 'JAZZ-002',
        });

      const res = await request(app)
        .put(`/api/events/${second.body.event.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ event_code: 'ROCK-001' });

      expect(res.status).toBe(409);
    });

    it('returns 403 when a regular USER tries to update an event', async () => {
      const adminToken = await getAdminToken();
      const userToken = await getUserToken();

      const created = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent);

      const res = await request(app)
        .put(`/api/events/${created.body.event.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Hacked Name' });

      expect(res.status).toBe(403);
    });

    it('returns 404 when updating an event that does not exist', async () => {
      const adminToken = await getAdminToken();

      const res = await request(app)
        .put('/api/events/99999')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Ghost Event' });

      expect(res.status).toBe(404);
    });

    it('locks the event row during update so a concurrent booking is not overwritten', async () => {
      const adminToken = await getAdminToken();

      const created = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...sampleEvent, total_seats: 10 });

      const eventId: number = created.body.event.id;
      const bookingClient = await pool.connect();

      let updateRes;
      try {
        await bookingClient.query('BEGIN');
        await bookingClient.query(
          'SELECT id FROM events WHERE id = $1 FOR UPDATE',
          [eventId]
        );
        await bookingClient.query(
          'UPDATE events SET available_seats = available_seats - 4 WHERE id = $1',
          [eventId]
        );

        const updatePromise = request(app)
          .put(`/api/events/${eventId}`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ total_seats: 12 })
          .then((res) => res);

        await new Promise((resolve) => setTimeout(resolve, 250));
        await bookingClient.query('COMMIT');

        updateRes = await updatePromise;
      } catch (err) {
        await bookingClient.query('ROLLBACK');
        throw err;
      } finally {
        bookingClient.release();
      }

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.event.total_seats).toBe(12);
      expect(updateRes.body.event.available_seats).toBe(8);

      const eventRes = await request(app).get(`/api/events/${eventId}`);
      expect(eventRes.body.event.available_seats).toBe(8);
    });

    it('returns 400 when update payload has invalid values', async () => {
      const adminToken = await getAdminToken();

      const created = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent);

      const res = await request(app)
        .put(`/api/events/${created.body.event.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ total_seats: 0, price_cents: -50 });

      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('allows ADMIN to add seats and increments both total_seats and available_seats', async () => {
      const adminToken = await getAdminToken();

      const created = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...sampleEvent, total_seats: 50 });

      const eventId: number = created.body.event.id;

      const res = await request(app)
        .post(`/api/events/${eventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 25 });

      expect(res.status).toBe(200);
      expect(res.body.event.total_seats).toBe(75);
      expect(res.body.event.available_seats).toBe(75);
    });

    it('returns 400 when seats is 0 or negative', async () => {
      const adminToken = await getAdminToken();

      const created = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent);

      const res = await request(app)
        .post(`/api/events/${created.body.event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 0 });

      expect(res.status).toBe(400);
    });

    it('returns 403 when a regular USER tries to add seats', async () => {
      const adminToken = await getAdminToken();
      const userToken = await getUserToken();

      const created = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent);

      const res = await request(app)
        .post(`/api/events/${created.body.event.id}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seats: 10 });

      expect(res.status).toBe(403);
    });

    it('returns 404 when event does not exist', async () => {
      const adminToken = await getAdminToken();

      const res = await request(app)
        .post('/api/events/99999/add-seats')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 10 });

      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /api/events/:id', () => {
    it('allows ADMIN to delete an event and returns 204', async () => {
      const adminToken = await getAdminToken();

      const created = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent);

      const eventId: number = created.body.event.id;

      const deleteRes = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(deleteRes.status).toBe(204);

      const getRes = await request(app).get(`/api/events/${eventId}`);
      expect(getRes.status).toBe(404);
    });

    it('returns 403 when a regular USER tries to delete an event', async () => {
      const adminToken = await getAdminToken();
      const userToken = await getUserToken();

      const created = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent);

      const res = await request(app)
        .delete(`/api/events/${created.body.event.id}`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(403);
    });

    it('returns 404 when deleting an event that does not exist', async () => {
      const adminToken = await getAdminToken();

      const res = await request(app)
        .delete('/api/events/99999')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(404);
    });
  });
});
