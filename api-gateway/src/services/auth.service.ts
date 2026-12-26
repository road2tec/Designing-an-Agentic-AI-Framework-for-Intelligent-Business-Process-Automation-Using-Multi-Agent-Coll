import bcrypt from 'bcrypt';
import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import { IUser, User, UserRole } from '../models/User';
import { AppError } from '../utils/errors';

const BCRYPT_COST = 12;

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export function toSafeUser(user: IUser): SafeUser {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function signAccessToken(userId: string, role: UserRole): string {
  const options: SignOptions = {
    algorithm: 'HS256',
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  };
  return jwt.sign({ sub: userId, role }, env.JWT_SECRET, options);
}

export async function registerCustomer(input: {
  name: string;
  email: string;
  phone: string;
  password: string;
}): Promise<{ token: string; user: SafeUser }> {
  const existing = await User.findOne({ email: input.email.toLowerCase() });
  if (existing) {
    throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_COST);

  const user = await User.create({
    name: input.name,
    email: input.email.toLowerCase(),
    phone: input.phone,
    role: 'customer',
    passwordHash,
    isActive: true,
  });

  const token = signAccessToken(user._id.toString(), user.role);
  return { token, user: toSafeUser(user) };
}

export async function loginUser(input: {
  email: string;
  password: string;
}): Promise<{ token: string; user: SafeUser }> {
  const user = await User.findOne({ email: input.email.toLowerCase() }).select(
    '+passwordHash',
  );

  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const isPasswordValid = await bcrypt.compare(input.password, user.passwordHash);
  if (!isPasswordValid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  if (!user.isActive) {
    throw new AppError(401, 'ACCOUNT_DISABLED', 'User account is disabled');
  }

  const token = signAccessToken(user._id.toString(), user.role);
  return { token, user: toSafeUser(user) };
}

export async function updateMyProfile(
  userId: string,
  updates: { name?: string; phone?: string },
): Promise<SafeUser> {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError(404, 'NOT_FOUND', 'User not found');
  }

  if (updates.name !== undefined) {
    user.name = updates.name;
  }
  if (updates.phone !== undefined) {
    user.phone = updates.phone;
  }

  await user.save();
  return toSafeUser(user);
}
