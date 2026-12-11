import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import app from '../../src/app';
import { pool } from '../../src/db/pool';
import { runMigrations } from '../../src/db/migrate';
import { seedAdmin } from '../../src/db/seedAdmin';

describe('Admin Seeding', () => {
  beforeAll(async () => {
    await runMigrations();
  });

  beforeEach(async () => {
    await pool.query('TRUNCATE bookings, events, users RESTART IDENTITY CASCADE');
  });

  afterAll(async () => {
    await pool.end();
  });

  it('seeds an ADMIN user from .env who can log in with role ADMIN', async () => {
    await seedAdmin();

    const res = await request(app).post('/api/auth/login').send({
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
    });

    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({
      email: process.env.ADMIN_EMAIL?.trim().toLowerCase(),
      role: 'ADMIN',
    });
    expect(res.body.token).toBeTypeOf('string');
  });

  it('is idempotent and does not fail or create duplicates when run twice', async () => {
    await seedAdmin();
    await seedAdmin();

    const res = await pool.query<{ count: string }>(
      "SELECT COUNT(*) AS count FROM users WHERE role = 'ADMIN'"
    );

    expect(Number(res.rows[0]?.count)).toBe(1);
  });
});
