import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { AppError } from '../errors/AppError';
import { createUser, findUserByEmail, type PublicUser } from '../repositories/userRepository';

export interface AuthResult {
  user: PublicUser;
  token: string;
}

function signToken(user: Pick<PublicUser, 'id' | 'email' | 'role'>): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is missing. Check backend/.env');
  }
  return jwt.sign(
    { userId: user.id, email: user.email, role: user.role },
    secret,
    { expiresIn: '24h' }
  );
}

export async function registerUser(
  name: string,
  email: string,
  password: string
): Promise<AuthResult> {
  const normalizedEmail = email.trim().toLowerCase();
  const existingUser = await findUserByEmail(normalizedEmail);

  if (existingUser) {
    throw new AppError('Email is already registered', 409);
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await createUser(name.trim(), normalizedEmail, passwordHash);
  const token = signToken(user);

  return { user, token };
}
