import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { AppError } from '../errors/AppError';
import {
  createUser,
  findUserByEmail,
  findUserById,
  type PublicUser,
} from '../repositories/userRepository';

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

export async function loginUser(
  email: string,
  password: string
): Promise<AuthResult> {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await findUserByEmail(normalizedEmail);

  if (!user) {
    throw new AppError('Invalid email or password', 401);
  }

  const isPasswordValid = await bcrypt.compare(password, user.password_hash);
  if (!isPasswordValid) {
    throw new AppError('Invalid email or password', 401);
  }

  const publicUser: PublicUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    created_at: user.created_at,
  };

  const token = signToken(publicUser);
  return { user: publicUser, token };
}

export async function getCurrentUser(userId: number): Promise<PublicUser> {
  const user = await findUserById(userId);
  if (!user) {
    throw new AppError('User not found', 401);
  }
  return user;
}
