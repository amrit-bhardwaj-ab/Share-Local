import { describe, it, expect } from '@jest/globals';
import request from 'supertest';
import app from '../src/app.js';
import { calculateTrustScore } from '../src/utils/reputationUtils.js';
import { escapeRegex } from '../src/utils/regexUtils.js';

describe('API Status & Reputation Engine', () => {
  it('GET /api/v1/status reports all core modules ready', async () => {
    const res = await request(app).get('/api/v1/status');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.modules).toMatchObject({
      auth: 'ready',
      users: 'ready',
      categories: 'ready',
      listings: 'ready',
      requests: 'ready',
      exchanges: 'ready',
      messaging: 'ready',
      reviews: 'ready',
      institutions: 'ready',
      communities: 'ready',
      notifications: 'ready',
      needs: 'ready',
      admin: 'ready',
    });
  });

  it('calculateTrustScore starts new unverified accounts at 0% and scales with earned milestones', () => {
    expect(calculateTrustScore({})).toBe(0);

    expect(
      calculateTrustScore({
        isVerified: true,
        phoneNumber: '9876543210',
        bio: 'Friendly neighbour who lends tools',
        institutionVerified: true,
      })
    ).toBe(30);

    expect(
      calculateTrustScore({
        isVerified: true,
        phoneNumber: '9876543210',
        bio: 'Trusted long-term community host',
        institutionVerified: true,
        totalExchanges: 5,
        averageRating: 5,
        totalReviews: 3,
      })
    ).toBe(100);

    expect(
      calculateTrustScore({
        isVerified: true,
        damagedReturnCount: 3,
      })
    ).toBe(0);
  });

  it('Protected routes reject unauthenticated requests with 401', async () => {
    const endpoints = [
      { method: 'get', path: '/api/v1/communities/my' },
      { method: 'get', path: '/api/v1/notifications' },
      { method: 'post', path: '/api/v1/needs' },
      { method: 'get', path: '/api/v1/admin/overview' },
    ];

    for (const ep of endpoints) {
      const res = await request(app)[ep.method](ep.path);
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    }
  });

  it('escapeRegex safely escapes regex metacharacters in search strings', () => {
    const escaped = escapeRegex('C++ (12V) [Drill]?');
    const rx = new RegExp(escaped, 'i');
    expect(rx.test('Bosch C++ (12V) [Drill]? Kit')).toBe(true);
    expect(rx.test('Other tool')).toBe(false);
  });
});

