import { UserRole } from '@prisma/client';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { env } from '../../src/config/env';
import { checkDatabaseReadiness, prisma } from '../../src/config/prisma';
import { disconnectTestDatabase, resetTestDatabase } from '../helpers/testDb';

const app = createApp({ checkDatabaseReadiness });

describe('JWT Authentication and RBAC Middleware', () => {
  let userId: string;
  let userToken: string;
  let adminToken: string;

  beforeEach(async () => {
    await resetTestDatabase();

    const userRes = await request(app).post('/api/auth/register').send({
      name: 'Standard User',
      email: 'user@example.com',
      password: 'Password123!',
    });
    userId = userRes.body.user.id;
    userToken = userRes.body.token;

    const adminHash = await bcrypt.hash('AdminPass123!', 10);
    await prisma.user.create({
      data: {
        name: 'Platform Admin',
        email: 'admin@example.com',
        passwordHash: adminHash,
        role: UserRole.ADMIN,
      },
    });

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@example.com',
      password: 'AdminPass123!',
    });
    adminToken = adminLogin.body.token;
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  it('rejects requests with missing Authorization header with 401', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects malformed or invalid bearer tokens with 401', async () => {
    const malformed = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer not-a-valid-jwt');
    expect(malformed.status).toBe(401);
    expect(malformed.body.error.code).toBe('INVALID_TOKEN');
  });

  it('rejects expired JWT tokens with 401', async () => {
    const expiredToken = jwt.sign(
      { sub: userId, email: 'user@example.com', role: 'USER' },
      env.JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '-10s', issuer: 'eventsphere-api' },
    );

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('TOKEN_EXPIRED');
  });

  it('rejects forged tokens signed with a wrong secret or unsigned alg=none', async () => {
    const wrongSecretToken = jwt.sign(
      { sub: userId, email: 'user@example.com', role: 'ADMIN' },
      'wrong-secret-key-that-does-not-match-server',
      { algorithm: 'HS256', expiresIn: '15m', issuer: 'eventsphere-api' },
    );

    const resWrong = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${wrongSecretToken}`);
    expect(resWrong.status).toBe(401);

    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(
      JSON.stringify({ sub: userId, email: 'user@example.com', role: 'ADMIN' }),
    ).toString('base64url');
    const unsignedToken = `${header}.${payload}.`;

    const resUnsigned = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${unsignedToken}`);
    expect(resUnsigned.status).toBe(401);
  });

  it('grants authenticated USER access to /api/auth/me using fresh server-side user data', async () => {
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({
      id: userId,
      name: 'Standard User',
      email: 'user@example.com',
      role: 'USER',
    });
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
  });

  it('denies USER access to admin-only endpoint with 403', async () => {
    const res = await request(app)
      .get('/api/admin/summary')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('rejects role escalation even if a token claims ADMIN while DB user is USER', async () => {
    const escalatedClaimToken = jwt.sign(
      { sub: userId, email: 'user@example.com', role: 'ADMIN' },
      env.JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '15m', issuer: 'eventsphere-api' },
    );

    const res = await request(app)
      .get('/api/admin/summary')
      .set('Authorization', `Bearer ${escalatedClaimToken}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('grants ADMIN access to admin-only endpoint with 200', async () => {
    const res = await request(app)
      .get('/api/admin/summary')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      upcomingEvents: 0,
      availableSeats: 0,
      totalCapacity: 0,
      soldOutEvents: 0,
    });
  });
});
