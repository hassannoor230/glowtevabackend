import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { generalLimiter, loginLimiter } from '../src/middleware/rateLimiter.js';

describe('generalLimiter', () => {
  it('does not block login after the general API limit is reached', async () => {
    const app = express();
    app.use(generalLimiter);
    app.get('/api/probe', (_req, res) => res.sendStatus(200));
    app.post('/api/auth/login', loginLimiter, (_req, res) => res.sendStatus(200));

    for (let attempt = 0; attempt < 200; attempt += 1) {
      await request(app).get('/api/probe').expect(200);
    }

    await request(app).get('/api/probe').expect(429);
    await request(app).post('/api/auth/login').expect(200);
  });
});
