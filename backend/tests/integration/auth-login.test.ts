import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { env } from '../../src/config/env';
import { checkDatabaseReadiness } from '../../src/config/prisma';
import { disconnectTestDatabase, resetTestDatabase } from '../helpers/testDb';

const app = createApp({ checkDatabaseReadiness });

describe('POST /api/auth/login', () => {
  beforeEach(async () => {
    await resetTestDatabase();
    await request(app).post('/api/auth/register').send({
      name: 'Rohan Verma',
      email: 'rohan@example.com',
      password: 'Password123!',
    });
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  it('logs in with valid credentials (case-insensitive email) and returns signed JWT with expiration', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: '  ROHAN@Example.com ',
      password: 'Password123!',
    });

    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({
      name: 'Rohan Verma',
      email: 'rohan@example.com',
      role: 'USER',
    });
    expect(res.body.token).toBeTypeOf('string');
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');

    const decoded = jwt.verify(res.body.token, env.JWT_SECRET, {
      algorithms: ['HS256'],
    }) as jwt.JwtPayload;

    expect(decoded.sub).toBe(res.body.user.id);
    expect(decoded.email).toBe('rohan@example.com');
    expect(decoded.role).toBe('USER');
    expect(decoded.iss).toBe('eventsphere-api');
    expect(typeof decoded.exp).toBe('number');
    expect(typeof decoded.iat).toBe('number');
    expect(decoded.exp! - decoded.iat!).toBeGreaterThan(0);
    expect(decoded.exp! - decoded.iat!).toBeLessThanOrEqual(60 * 60);
  });

  it('returns identical generic 401 message for wrong password and nonexistent account', async () => {
    const wrongPassword = await request(app).post('/api/auth/login').send({
      email: 'rohan@example.com',
      password: 'WrongPassword999!',
    });

    const nonexistent = await request(app).post('/api/auth/login').send({
      email: 'nobody@example.com',
      password: 'Password123!',
    });

    expect(wrongPassword.status).toBe(401);
    expect(nonexistent.status).toBe(401);
    expect(wrongPassword.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(nonexistent.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(wrongPassword.body.error.message).toBe(nonexistent.body.error.message);
  });

  it('rejects invalid request body with 400 validation error', async () => {
    const badEmail = await request(app).post('/api/auth/login').send({
      email: 'not-an-email',
      password: 'Password123!',
    });
    expect(badEmail.status).toBe(400);
    expect(badEmail.body.error.code).toBe('VALIDATION_ERROR');

    const missingPassword = await request(app).post('/api/auth/login').send({
      email: 'rohan@example.com',
    });
    expect(missingPassword.status).toBe(400);
    expect(missingPassword.body.error.code).toBe('VALIDATION_ERROR');
  });
});
