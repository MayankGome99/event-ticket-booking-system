import { pool } from '../db/pool';

export interface UserRecord {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: 'USER' | 'ADMIN';
  created_at: Date;
}

export type PublicUser = Omit<UserRecord, 'password_hash'>;

export async function findUserByEmail(email: string): Promise<UserRecord | null> {
  const result = await pool.query<UserRecord>(
    'SELECT id, name, email, password_hash, role, created_at FROM users WHERE email = $1',
    [email]
  );
  return result.rows[0] ?? null;
}

export async function findUserById(id: number): Promise<PublicUser | null> {
  const result = await pool.query<PublicUser>(
    'SELECT id, name, email, role, created_at FROM users WHERE id = $1',
    [id]
  );
  return result.rows[0] ?? null;
}

export async function createUser(
  name: string,
  email: string,
  passwordHash: string
): Promise<PublicUser> {
  const result = await pool.query<PublicUser>(
    `INSERT INTO users (name, email, password_hash)
     VALUES ($1, $2, $3)
     RETURNING id, name, email, role, created_at`,
    [name, email, passwordHash]
  );
  const user = result.rows[0];
  if (!user) {
    throw new Error('Failed to create user');
  }
  return user;
}
