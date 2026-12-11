import { describe, it, expect, afterAll } from 'vitest';
import { pool } from '../../src/db/pool';
import { runMigrations } from '../../src/db/migrate';

describe('Database connection & schema', () => {
  afterAll(async () => {
    await pool.end();
  });

  it('connects to the test database and creates users, events, and bookings tables', async () => {
    await runMigrations();

    const res = await pool.query<{ table_name: string }>(
      `SELECT table_name
       FROM information_schema.tables
       WHERE table_schema = 'public'
       ORDER BY table_name`
    );

    const tables = res.rows.map((row) => row.table_name);
    expect(tables).toEqual(['bookings', 'events', 'users']);
  });
});
