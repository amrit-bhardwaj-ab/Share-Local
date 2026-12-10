import { describe, it, expect, jest, afterEach } from '@jest/globals';
import { env } from '../src/config/env.js';
import { sendVerificationOtpEmail } from '../src/utils/mailer.js';
import User from '../src/modules/users/users.model.js';
import { AuthService } from '../src/modules/auth/auth.service.js';

describe('Brevo HTTPS Mailer & Registration Rollback', () => {
  const originalBrevoKey = env.BREVO_API_KEY;
  const originalFetch = global.fetch;

  afterEach(() => {
    env.BREVO_API_KEY = originalBrevoKey;
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('sendVerificationOtpEmail uses Brevo HTTPS API over port 443 when BREVO_API_KEY is configured', async () => {
    env.BREVO_API_KEY = 'xkeysib-test-key-123';
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ messageId: '<msg-123@brevo>' }),
    });
    global.fetch = fetchMock;

    const res = await sendVerificationOtpEmail({
      to: 'user@gmail.com',
      name: 'Amrit',
      otp: '123456',
    });

    expect(res.deliveredVia).toBe('brevo_api');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.brevo.com/v3/smtp/email',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'api-key': 'xkeysib-test-key-123',
        }),
      })
    );
  });

  it('AuthService.register deletes newly saved user if email delivery fails', async () => {
    env.BREVO_API_KEY = 'xkeysib-test-key-123';
    env.SMTP_USER = '';
    env.SMTP_PASS = '';
    env.NODE_ENV = 'production';

    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 401,
      statusText: 'Unauthorized',
      text: async () => 'invalid key',
    });

    const savedId = '507f1f77bcf86cd799439088';
    jest.spyOn(User, 'findOne').mockResolvedValue(null);
    jest.spyOn(User.prototype, 'save').mockImplementation(function () {
      this._id = savedId;
      return Promise.resolve(this);
    });
    const deleteSpy = jest.spyOn(User, 'findByIdAndDelete').mockResolvedValue({ _id: savedId });

    await expect(
      AuthService.register({
        name: 'Test Neighbour',
        email: 'amritbhardwaj1729@gmail.com',
        password: 'Password123',
        city: 'Jaipur',
        neighbourhood: 'Malviya Nagar',
      })
    ).rejects.toThrow(/Could not send verification email/i);

    expect(deleteSpy).toHaveBeenCalledTimes(1);
    expect(String(deleteSpy.mock.calls[0][0])).toBe(savedId);
    env.NODE_ENV = 'test';
  });
});
