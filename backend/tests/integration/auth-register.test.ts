import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { checkDatabaseReadiness, prisma } from '../../src/config/prisma';
import { disconnectTestDatabase, resetTestDatabase } from '../helpers/testDb';

const app = createApp({ checkDatabaseReadiness });

describe('POST /api/auth/register', () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  it('registers a new USER with 201 and hashes password securely without exposing passwordHash', async () => {
    const payload = {
      name: 'Neha Sharma',
      email: 'Neha.Sharma@Example.com',
      password: 'StrongPassword123!',
    };

    const res = await request(app).post('/api/auth/register').send(payload);

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({
      name: 'Neha Sharma',
      email: 'neha.sharma@example.com',
      role: 'USER',
    });
    expect(res.body.user.id).toBeTypeOf('string');
    expect(res.body.token).toBeTypeOf('string');
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
    expect(JSON.stringify(res.body)).not.toContain(payload.password);

    const saved = await prisma.user.findUnique({
      where: { email: 'neha.sharma@example.com' },
    });
    expect(saved).not.toBeNull();
    expect(saved!.role).toBe('USER');
    expect(saved!.passwordHash).not.toBe(payload.password);
    expect(saved!.passwordHash.startsWith('$2')).toBe(true);
  });

  it('rejects duplicate email registration with 409', async () => {
    const payload = {
      name: 'User One',
      email: 'dup@example.com',
      password: 'StrongPassword123!',
    };
    const first = await request(app).post('/api/auth/register').send(payload);
    expect(first.status).toBe(201);

    const second = await request(app).post('/api/auth/register').send(payload);
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
  });

  it('rejects case-insensitive duplicate email registration with 409', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'StrongPassword123!',
    });

    const duplicate = await request(app).post('/api/auth/register').send({
      name: 'Alice Two',
      email: '  ALICE@Example.COM ',
      password: 'StrongPassword123!',
    });

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
  });

  it('rejects invalid email and missing required fields with 400', async () => {
    const invalidEmail = await request(app).post('/api/auth/register').send({
      name: 'Bad Email',
      email: 'not-an-email',
      password: 'StrongPassword123!',
    });
    expect(invalidEmail.status).toBe(400);
    expect(invalidEmail.body.error.code).toBe('VALIDATION_ERROR');

    const missingFields = await request(app).post('/api/auth/register').send({
      email: 'missing@example.com',
    });
    expect(missingFields.status).toBe(400);
    expect(missingFields.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects weak passwords with 400', async () => {
    const shortPassword = await request(app).post('/api/auth/register').send({
      name: 'Weak Pass',
      email: 'weak@example.com',
      password: 'short',
    });
    expect(shortPassword.status).toBe(400);
    expect(shortPassword.body.error.code).toBe('VALIDATION_ERROR');

    const noNumberOrSymbol = await request(app).post('/api/auth/register').send({
      name: 'Weak Pass 2',
      email: 'weak2@example.com',
      password: 'onlylowercaseletters',
    });
    expect(noNumberOrSymbol.status).toBe(400);
    expect(noNumberOrSymbol.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects public registration attempting to claim ADMIN role', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Escalation Attempt',
      email: 'attacker@example.com',
      password: 'StrongPassword123!',
      role: 'ADMIN',
    });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');

    const saved = await prisma.user.findUnique({
      where: { email: 'attacker@example.com' },
    });
    expect(saved).toBeNull();
  });

  it('allows only one registration when concurrent requests use the same email', async () => {
    const payload = {
      name: 'Concurrent User',
      email: 'race@example.com',
      password: 'StrongPassword123!',
    };

    const results = await Promise.all([
      request(app).post('/api/auth/register').send(payload),
      request(app).post('/api/auth/register').send(payload),
      request(app).post('/api/auth/register').send(payload),
    ]);

    const statuses = results.map((r) => r.status).sort();
    expect(statuses).toEqual([201, 409, 409]);

    const count = await prisma.user.count({
      where: { email: 'race@example.com' },
    });
    expect(count).toBe(1);
  });
});
