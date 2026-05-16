import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { asyncHandler } from '../middleware/asyncHandler';
import { validate } from '../middleware/validate';
import { HttpError } from '../middleware/errorHandler';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  expectedRole: z.enum(['OWNER', 'MANAGER', 'CHEF', 'WAITER', 'CASHIER']).optional(),
});

export const authRouter: Router = Router();

authRouter.post(
  '/login',
  validate(loginSchema, 'body'),
  asyncHandler(async (req, res) => {
    const { email, password, expectedRole } = req.body as {
      email: string;
      password: string;
      expectedRole?: 'OWNER' | 'MANAGER' | 'CHEF' | 'WAITER' | 'CASHIER';
    };

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.isActive) {
      throw new HttpError(401, 'Invalid email or password');
    }
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      throw new HttpError(401, 'Invalid email or password');
    }

    if (expectedRole) {
      // Map a generic "manager" gate: OWNER + MANAGER both pass.
      const managerRoles = new Set(['OWNER', 'MANAGER']);
      const waiterRoles = new Set(['OWNER', 'MANAGER', 'WAITER', 'CASHIER', 'CHEF']);
      const allowed =
        expectedRole === 'MANAGER'
          ? managerRoles.has(user.role)
          : expectedRole === 'WAITER'
          ? waiterRoles.has(user.role)
          : user.role === expectedRole;
      if (!allowed) {
        throw new HttpError(403, `Account does not have ${expectedRole} access`);
      }
    }

    const token = jwt.sign(
      { sub: user.id, email: user.email, role: user.role, restaurantId: user.restaurantId },
      env.jwtSecret,
      { expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'] },
    );

    res.json({
      data: {
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          restaurantId: user.restaurantId,
          avatarUrl: user.avatarUrl,
        },
      },
    });
  }),
);

authRouter.get(
  '/me',
  asyncHandler(async (req, res) => {
    const auth = req.headers.authorization;
    if (!auth?.startsWith('Bearer ')) {
      throw new HttpError(401, 'Missing token');
    }
    let payload: { sub: string };
    try {
      payload = jwt.verify(auth.slice(7), env.jwtSecret) as { sub: string };
    } catch {
      throw new HttpError(401, 'Invalid token');
    }
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user) throw new HttpError(401, 'User not found');
    res.json({
      data: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        restaurantId: user.restaurantId,
      },
    });
  }),
);
