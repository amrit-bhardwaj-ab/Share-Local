/**
 * pages/Auth/VerifyEmail.jsx
 *
 * 6-digit Email OTP verification screen.
 */

import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { MailCheck, ShieldCheck, RefreshCw, ArrowRight, AlertCircle } from 'lucide-react';

export default function VerifyEmail() {
  const { user, isAuthenticated, isVerified, verifyEmail, resendVerification, lastEmailDeliveryMode } =
    useAuth();
  const navigate = useNavigate();

  const [otp, setOtp] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login');
    } else if (isVerified) {
      navigate('/');
    }
  }, [isAuthenticated, isVerified, navigate]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    if (!/^\d{6}$/.test(otp.trim())) {
      setErrorMessage('Please enter the 6-digit numeric verification code.');
      return;
    }

    setIsSubmitting(true);
    try {
      await verifyEmail(otp.trim());
      navigate('/');
    } catch (err) {
      setErrorMessage(
        err.response?.data?.message || 'Verification failed. Please check your code.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0) return;
    setErrorMessage('');
    setIsResending(true);
    try {
      await resendVerification();
      setCooldown(30);
    } catch (err) {
      setErrorMessage(err.response?.data?.message || 'Could not resend code.');
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-white p-8 sm:p-10 rounded-3xl shadow-card border border-gray-100 space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex w-14 h-14 rounded-2xl bg-primary-50 text-primary-600 items-center justify-center mx-auto">
            <MailCheck className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Verify Your Email</h1>
          <p className="text-sm text-gray-500">
            We sent a 6-digit verification code to{' '}
            <strong className="text-gray-900">{user?.email}</strong>
          </p>
        </div>

        {import.meta.env.DEV && lastEmailDeliveryMode === 'console' && (
          <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl flex items-start space-x-2.5 text-xs text-amber-800">
            <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <strong>Development Mode (SMTP not set in .env):</strong> Your 6-digit OTP is printed
              in the backend terminal. Configure <code>SMTP_*</code> in <code>server/.env</code> to
              deliver real emails to user inboxes.
            </div>
          </div>
        )}

        {errorMessage && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600">
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label text-center block">Enter 6-Digit Verification Code</label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              required
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              className="input text-center text-2xl font-extrabold tracking-[0.45em] py-3"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting || otp.length !== 6}
            className="w-full btn-primary py-3 flex items-center justify-center space-x-2 shadow-md shadow-primary-500/20 disabled:opacity-60"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{isSubmitting ? 'Verifying...' : 'Verify Email & Continue'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs">
          <button
            type="button"
            onClick={handleResend}
            disabled={isResending || cooldown > 0}
            className="text-primary-600 hover:text-primary-700 font-semibold flex items-center space-x-1 disabled:text-gray-400"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isResending ? 'animate-spin' : ''}`} />
            <span>
              {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend 6-digit code'}
            </span>
          </button>

          <Link to="/" className="text-gray-500 hover:text-gray-700">
            Browse as guest view
          </Link>
        </div>
      </div>
    </div>
  );
}

