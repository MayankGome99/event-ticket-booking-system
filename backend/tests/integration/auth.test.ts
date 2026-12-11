import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import app from '../../src/app';
import { pool } from '../../src/db/pool';
import { runMigrations } from '../../src/db/migrate';

describe('Auth API', () => {
  beforeAll(async () => {
    await runMigrations();
  });

  beforeEach(async () => {
    await pool.query('TRUNCATE bookings, events, users RESTART IDENTITY CASCADE');
  });

  afterAll(async () => {
    await pool.end();
  });

  describe('POST /api/auth/register', () => {
    it('registers a new user and returns 201 with user details and JWT token', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Mayank',
        email: 'mayank@example.com',
        password: 'Password@123',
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
        password: 'Password@123',
      });

      const res = await request(app).post('/api/auth/register').send({
        name: 'Second User',
        email: 'duplicate@example.com',
        password: 'Password@456',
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

    it('returns 400 when password is shorter than 8 characters', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Mayank',
        email: 'short@example.com',
        password: 'Ab@1234',
      });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/8 to 20 characters/i);
    });

    it('returns 400 when password is longer than 20 characters', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Mayank',
        email: 'long@example.com',
        password: 'Ab@1234567890123456789',
      });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/8 to 20 characters/i);
    });

    it('returns 400 when password has no uppercase letter', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Mayank',
        email: 'noupper@example.com',
        password: 'password@123',
      });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/uppercase/i);
    });

    it('returns 400 when password has no special character', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Mayank',
        email: 'nospecial@example.com',
        password: 'Password123',
      });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/special character/i);
    });
  });

  describe('POST /api/auth/login', () => {
    it('logs in an existing user and returns 200 with user details and JWT token', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Mayank',
        email: 'mayank@example.com',
        password: 'Password@123',
      });

      const res = await request(app).post('/api/auth/login').send({
        email: 'mayank@example.com',
        password: 'Password@123',
      });

      expect(res.status).toBe(200);
      expect(res.body.user).toMatchObject({
        name: 'Mayank',
        email: 'mayank@example.com',
        role: 'USER',
      });
      expect(res.body.user.password_hash).toBeUndefined();
      expect(res.body.token).toBeTypeOf('string');
    });

    it('returns 401 when password is incorrect', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Mayank',
        email: 'mayank@example.com',
        password: 'Password@123',
      });

      const res = await request(app).post('/api/auth/login').send({
        email: 'mayank@example.com',
        password: 'WrongPassword@1',
      });

      expect(res.status).toBe(401);
    });

    it('returns 401 when email does not exist', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'ghost@example.com',
        password: 'Password@123',
      });

      expect(res.status).toBe(401);
    });

    it('returns 400 when email or password is missing or invalid', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'not-an-email',
        password: '',
      });

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/auth/me', () => {
    it('returns 200 and current user details when given a valid Bearer token', async () => {
      const registerRes = await request(app).post('/api/auth/register').send({
        name: 'Mayank',
        email: 'mayank@example.com',
        password: 'Password@123',
      });

      const token: string = registerRes.body.token;

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.user).toMatchObject({
        name: 'Mayank',
        email: 'mayank@example.com',
        role: 'USER',
      });
      expect(res.body.user.password_hash).toBeUndefined();
    });

    it('returns 401 when Authorization header is missing', async () => {
      const res = await request(app).get('/api/auth/me');

      expect(res.status).toBe(401);
    });

    it('returns 401 when token is invalid or tampered with', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid.tampered.token');

      expect(res.status).toBe(401);
    });
  });
});
