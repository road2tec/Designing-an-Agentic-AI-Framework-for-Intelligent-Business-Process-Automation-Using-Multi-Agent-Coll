import bcrypt from 'bcrypt';
import { FilterQuery } from 'mongoose';
import { IUser, User, UserRole } from '../models/User';
import { AppError } from '../utils/errors';
import { SafeUser, toSafeUser } from './auth.service';

const BCRYPT_COST = 12;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listUsers(query: {
  search?: string;
  role?: UserRole;
  page: number;
  limit: number;
}) {
  const filter: FilterQuery<IUser> = {};

  if (query.role) {
    filter.role = query.role;
  }

  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
  }

  const skip = (query.page - 1) * query.limit;

  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(query.limit),
    User.countDocuments(filter),
  ]);

  return {
    items: users.map(toSafeUser),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit) || 1,
    },
  };
}

export async function createUserByOwner(input: {
  name: string;
  email: string;
  phone: string;
  password: string;
  role: UserRole;
}): Promise<SafeUser> {
  const existing = await User.findOne({ email: input.email.toLowerCase() });
  if (existing) {
    throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_COST);

  const user = await User.create({
    name: input.name,
    email: input.email.toLowerCase(),
    phone: input.phone,
    role: input.role,
    passwordHash,
    isActive: true,
  });

  return toSafeUser(user);
}

export async function updateUserByOwner(
  targetUserId: string,
  updates: { role?: UserRole; isActive?: boolean },
): Promise<SafeUser> {
  const user = await User.findById(targetUserId);
  if (!user) {
    throw new AppError(404, 'NOT_FOUND', 'User not found');
  }

  const isCurrentlyActiveOwner = user.role === 'owner' && user.isActive;
  const willLoseActiveOwnerStatus =
    (updates.isActive === false) ||
    (updates.role !== undefined && updates.role !== 'owner');

  if (isCurrentlyActiveOwner && willLoseActiveOwnerStatus) {
    const activeOwnerCount = await User.countDocuments({
      role: 'owner',
      isActive: true,
    });
    if (activeOwnerCount <= 1) {
      throw new AppError(
        409,
        'LAST_OWNER_PROTECTION',
        'Cannot disable or demote the last active owner',
      );
    }
  }

  if (updates.role !== undefined) {
    user.role = updates.role;
  }
  if (updates.isActive !== undefined) {
    user.isActive = updates.isActive;
  }

  await user.save();
  return toSafeUser(user);
}
