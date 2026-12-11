import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import app from '../../src/app';
import { pool } from '../../src/db/pool';
import { runMigrations } from '../../src/db/migrate';

describe('POST /api/auth/register', () => {
  beforeAll(async () => {
    await runMigrations();
  });

  beforeEach(async () => {
    await pool.query('TRUNCATE bookings, events, users RESTART IDENTITY CASCADE');
  });

  afterAll(async () => {
    await pool.end();
  });

  it('registers a new user and returns 201 with user details and JWT token', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Mayank',
      email: 'mayank@example.com',
      password: 'Password123',
    });

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({
      name: 'Mayank',
      email: 'mayank@example.com',
      role: 'USER',
    });
    expect(res.body.user.id).toBeTypeOf('number');
    expect(res.body.user.password_hash).toBeUndefined();
    expect(res.body.token).toBeTypeOf('string');
  });

  it('returns 409 when registering with an already existing email', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'First User',
      email: 'duplicate@example.com',
      password: 'Password123',
    });

    const res = await request(app).post('/api/auth/register').send({
      name: 'Second User',
      email: 'duplicate@example.com',
      password: 'Password456',
    });

    expect(res.status).toBe(409);
  });

  it('returns 400 when email is invalid or password is too short', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Bad Input',
      email: 'not-an-email',
      password: '123',
    });

    expect(res.status).toBe(400);
  });
});
