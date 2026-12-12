import { UserRole } from '@prisma/client';
import { Express } from 'express';
import request from 'supertest';
import { prisma } from '../../src/config/prisma';
import { normalizeEmail } from '../../src/utils/normalization';
import { hashPassword } from '../../src/utils/password';

export interface TestActor {
  id: string;
  email: string;
  token: string;
}

export async function createAuthenticatedUser(
  app: Express,
  email = 'user@example.com',
  name = 'Test User',
): Promise<TestActor> {
  const res = await request(app).post('/api/auth/register').send({
    name,
    email,
    password: 'Password123!',
  });

  if (res.status !== 201) {
    throw new Error(`Failed to register test user ${email}: status ${res.status}`);
  }

  return {
    id: res.body.user.id,
    email: res.body.user.email,
    token: res.body.token,
  };
}

export async function createAuthenticatedAdmin(
  app: Express,
  email = 'admin@example.com',
  name = 'Test Admin',
): Promise<TestActor> {
  const normalized = normalizeEmail(email);
  const password = 'AdminPassword123!';
  const passwordHash = await hashPassword(password);

  const admin = await prisma.user.create({
    data: {
      name,
      email: normalized,
      passwordHash,
      role: UserRole.ADMIN,
    },
  });

  const loginRes = await request(app).post('/api/auth/login').send({
    email: normalized,
    password,
  });

  if (loginRes.status !== 200) {
    throw new Error(`Failed to login test admin ${email}: status ${loginRes.status}`);
  }

  return {
    id: admin.id,
    email: admin.email,
    token: loginRes.body.token,
  };
}
