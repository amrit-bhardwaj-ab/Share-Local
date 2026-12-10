import { describe, it, expect, jest, afterEach } from '@jest/globals';
import request from 'supertest';
import app from '../src/app.js';
import User from '../src/modules/users/users.model.js';
import { generateAccessToken } from '../src/utils/tokenUtils.js';

describe('Auth Guards, RBAC & Listing Mode Validation', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('POST /api/v1/auth/register rejects disposable email domains cleanly with 400', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Test User',
      email: 'fake@example.com',
      password: 'Password123',
      city: 'Pune',
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('Unverified users are blocked with 403 EMAIL_NOT_VERIFIED on listing and need creation', async () => {
    const userId = '507f1f77bcf86cd799439011';
    const token = generateAccessToken(userId, 'user');
    jest.spyOn(User, 'findById').mockResolvedValue({
      _id: userId,
      role: 'user',
      email: 'unverified@gmail.com',
      name: 'Unverified Member',
      isVerified: false,
      isBanned: false,
      isDeactivated: false,
    });

    const resListing = await request(app)
      .post('/api/v1/listings')
      .set('Authorization', `Bearer ${token}`)
      .send({});

    expect(resListing.status).toBe(403);
    expect(resListing.body.error?.code).toBe('EMAIL_NOT_VERIFIED');

    const resNeed = await request(app)
      .post('/api/v1/needs')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Need a step ladder',
        description: 'Looking to borrow a step ladder for 2 hours',
      });

    expect(resNeed.status).toBe(403);
    expect(resNeed.body.error?.code).toBe('EMAIL_NOT_VERIFIED');
  });

  it('Admin endpoints reject standard users with 403 Forbidden', async () => {
    const userId = '507f1f77bcf86cd799439012';
    const token = generateAccessToken(userId, 'user');
    jest.spyOn(User, 'findById').mockResolvedValue({
      _id: userId,
      role: 'user',
      email: 'member@gmail.com',
      name: 'Normal User',
      isVerified: true,
      isBanned: false,
      isDeactivated: false,
    });

    const res = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it('POST /api/v1/listings enforces strict exchangeMode & pricing alignment', async () => {
    const userId = '507f1f77bcf86cd799439013';
    const token = generateAccessToken(userId, 'user');
    jest.spyOn(User, 'findById').mockResolvedValue({
      _id: userId,
      role: 'user',
      email: 'verified@gmail.com',
      name: 'Verified User',
      isVerified: true,
      isBanned: false,
      isDeactivated: false,
    });

    const badMode = await request(app)
      .post('/api/v1/listings')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Cordless Bosch Drill',
        description: 'Great condition drill for weekend projects',
        listingType: 'item',
        category: '507f1f77bcf86cd799439099',
        exchangeMode: 'service',
        city: 'Bengaluru',
      });

    expect(badMode.status).toBe(400);

    const zeroRent = await request(app)
      .post('/api/v1/listings')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'DSLR Camera Kit',
        description: 'Canon DSLR camera available for weekend rent',
        listingType: 'item',
        category: '507f1f77bcf86cd799439099',
        exchangeMode: 'rent',
        pricing: { isFree: false, amount: 0, unit: 'per_day' },
        city: 'Bengaluru',
      });

    expect(zeroRent.status).toBe(400);
  });
});
