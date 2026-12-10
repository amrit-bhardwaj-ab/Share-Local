/**
 * modules/auth/auth.validator.js
 *
 * Zod validation schemas for authentication and user management requests.
 */

import { z } from 'zod';

export const registerSchema = z.object({
  name: z
    .string({ required_error: 'Full name is required' })
    .min(2, 'Name must be at least 2 characters')
    .max(60, 'Name cannot exceed 60 characters')
    .trim(),
  email: z
    .string({ required_error: 'Email address is required' })
    .email('Please enter a valid email address')
    .toLowerCase()
    .trim(),
  password: z
    .string({ required_error: 'Password is required' })
    .min(6, 'Password must be at least 6 characters')
    .max(100, 'Password cannot exceed 100 characters'),
  phoneNumber: z
    .string()
    .trim()
    .refine(
      (val) => !val || /^[+]?[0-9\s-]{10,15}$/.test(val),
      'Please enter a valid 10-digit phone number'
    )
    .optional()
    .default(''),
  bio: z
    .string()
    .max(500, 'Bio cannot exceed 500 characters')
    .trim()
    .optional()
    .default(''),
  city: z
    .string({ required_error: 'City is required' })
    .min(2, 'Please enter your city')
    .max(80)
    .trim(),
  state: z.string().max(80).trim().optional().default(''),
  country: z.string().max(80).trim().optional().default(''),
  neighbourhood: z
    .string({ required_error: 'Neighbourhood or area is required' })
    .min(2, 'Please enter your neighbourhood or area')
    .max(100)
    .trim(),
  locationLabel: z.string().optional(),
  coordinates: z
    .array(z.number())
    .length(2, 'Coordinates must be [longitude, latitude]')
    .optional(),
  institutionId: z.string().optional(),
  institutionName: z.string().max(120).trim().optional().default(''),
  avatarUrl: z
    .string()
    .url('Avatar must be a valid URL')
    .optional()
    .or(z.literal('')),
});

export const loginSchema = z.object({
  email: z
    .string({ required_error: 'Email is required' })
    .email('Please enter a valid email address')
    .toLowerCase()
    .trim(),
  password: z
    .string({ required_error: 'Password is required' })
    .min(1, 'Password cannot be empty'),
});

export const verifyEmailSchema = z.object({
  otp: z
    .string({ required_error: 'Verification code is required' })
    .trim()
    .regex(/^\d{6}$/, 'Verification code must be a 6-digit number'),
});

export const updateProfileSchema = z.object({
  name: z.string().min(2).max(60).trim().optional(),
  bio: z.string().max(500).optional(),
  avatarUrl: z.string().url('Avatar must be a valid URL').optional().nullable().or(z.literal('')),
  phoneNumber: z
    .string()
    .trim()
    .refine(
      (val) => !val || /^[+]?[0-9\s-]{10,15}$/.test(val),
      'Please enter a valid 10-digit phone number'
    )
    .optional()
    .nullable(),
  city: z.string().min(2).max(80).trim().optional(),
  state: z.string().max(80).trim().optional(),
  country: z.string().max(80).trim().optional(),
  neighbourhood: z.string().max(100).trim().optional(),
  institutionName: z.string().max(120).trim().optional(),
  notifyByEmail: z.boolean().optional(),
  notifyInApp: z.boolean().optional(),
});

export const updateLocationSchema = z.object({
  longitude: z
    .number({ required_error: 'Longitude is required' })
    .min(-180)
    .max(180),
  latitude: z
    .number({ required_error: 'Latitude is required' })
    .min(-90)
    .max(90),
  locationLabel: z.string().optional().default(''),
  city: z.string().optional().default(''),
  state: z.string().optional(),
  country: z.string().optional(),
  neighbourhood: z.string().optional(),
});

export const forgotPasswordSchema = z.object({
  email: z
    .string({ required_error: 'Email is required' })
    .email('Please enter a valid email address')
    .toLowerCase()
    .trim(),
});

export const resetPasswordSchema = z.object({
  email: z
    .string({ required_error: 'Email is required' })
    .email('Please enter a valid email address')
    .toLowerCase()
    .trim(),
  otp: z
    .string({ required_error: 'Reset code is required' })
    .trim()
    .regex(/^\d{6}$/, 'Reset code must be a 6-digit number'),
  newPassword: z.string().min(6, 'Password must be at least 6 characters'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters'),
});

export const passwordConfirmSchema = z.object({
  password: z.string().min(1, 'Please enter your current password to confirm'),
});
