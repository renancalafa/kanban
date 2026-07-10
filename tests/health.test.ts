import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';

vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    $queryRaw: vi.fn(),
  },
}));

import { prisma } from '../src/lib/prisma.js';

describe('GET /api/health', () => {
  beforeEach(() => {
    vi.mocked(prisma.$queryRaw).mockResolvedValue([{ '1': 1 }] as never);
  });

  it('returns 200 when the database responds', async () => {
    const app = createApp();

    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', database: 'connected' });
    expect(prisma.$queryRaw).toHaveBeenCalled();
  });

  it('returns 500 when the database check fails', async () => {
    vi.mocked(prisma.$queryRaw).mockRejectedValue(new Error('DB down'));
    const app = createApp();

    const res = await request(app).get('/api/health');

    expect(res.status).toBe(500);
    expect(res.body).toHaveProperty('error');
  });
});
