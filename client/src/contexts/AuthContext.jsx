/**
 * contexts/AuthContext.jsx
 *
 * Global Authentication Context and Provider.
 * Manages login, registration, email OTP verification, profile updates, and session restoration.
 */

import React, { createContext, useContext, useState, useEffect } from 'react';
import { api, setAccessToken, clearAccessToken } from '../services/api.js';
import toast from 'react-hot-toast';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [lastEmailDeliveryMode, setLastEmailDeliveryMode] = useState('smtp');

  useEffect(() => {
    const restoreSession = async () => {
      try {
        const { data } = await api.post('/auth/refresh');
        if (data?.data?.accessToken) {
          setAccessToken(data.data.accessToken);
          setUser(data.data.user);
        }
      } catch {
        clearAccessToken();
        setUser(null);
      } finally {
        setIsLoading(false);
      }
    };

    restoreSession();
  }, []);

  const login = async (email, password) => {
    try {
      const { data } = await api.post('/auth/login', { email, password });
      const { user: userData, accessToken } = data.data;

      setAccessToken(accessToken);
      setUser(userData);
      toast.success(`Welcome back, ${userData.name}!`);
      return userData;
    } catch (error) {
      const message =
        error.response?.data?.message || 'Login failed. Please check your credentials.';
      toast.error(message);
      throw error;
    }
  };

  const register = async (formData) => {
    try {
      const { data } = await api.post('/auth/register', formData);
      const { user: userData, accessToken, emailDeliveryMode } = data.data;

      setAccessToken(accessToken);
      setUser(userData);
      setLastEmailDeliveryMode(emailDeliveryMode || 'smtp');
      toast.success('Account created! Please verify your email with the 6-digit OTP.');
      return { user: userData, emailDeliveryMode };
    } catch (error) {
      const message =
        error.response?.data?.message || 'Registration failed. Please try again.';
      toast.error(message);
      throw error;
    }
  };

  const verifyEmail = async (otp) => {
    try {
      const { data } = await api.post('/auth/verify-email', { otp });
      const updatedUser = data.data.user;
      setUser(updatedUser);
      toast.success('Email verified! You now have full access to ShareLocal.');
      return updatedUser;
    } catch (error) {
      const message = error.response?.data?.message || 'Invalid or expired verification code.';
      toast.error(message);
      throw error;
    }
  };

  const resendVerification = async () => {
    try {
      const { data } = await api.post('/auth/resend-verification');
      const mode = data.data?.emailDeliveryMode || 'smtp';
      setLastEmailDeliveryMode(mode);
      toast.success('A new 6-digit verification code has been sent.');
      return mode;
    } catch (error) {
      const message = error.response?.data?.message || 'Could not resend verification code.';
      toast.error(message);
      throw error;
    }
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore network errors on logout
    } finally {
      clearAccessToken();
      setUser(null);
      toast.success('You have been logged out.');
    }
  };

  const updateProfile = async (updateData) => {
    try {
      const { data } = await api.patch('/auth/profile', updateData);
      setUser(data.data);
      toast.success('Profile updated successfully');
      return data.data;
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not update profile');
      throw error;
    }
  };

  const uploadAvatar = async (file) => {
    try {
      const formData = new FormData();
      formData.append('avatar', file);
      const { data } = await api.post('/auth/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setUser(data.data);
      toast.success('Profile photo updated!');
      return data.data;
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not upload profile photo');
      throw error;
    }
  };

  const updateLocation = async (locationData) => {
    try {
      const { data } = await api.patch('/auth/location', locationData);
      setUser(data.data);
      toast.success('Location updated');
      return data.data;
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not update location');
      throw error;
    }
  };

  const changePassword = async (currentPassword, newPassword) => {
    try {
      await api.post('/auth/change-password', { currentPassword, newPassword });
      toast.success('Password changed successfully');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not change password');
      throw error;
    }
  };

  const deactivateAccount = async (password) => {
    try {
      await api.post('/auth/deactivate', { password });
      clearAccessToken();
      setUser(null);
      toast.success('Account deactivated');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not deactivate account');
      throw error;
    }
  };

  const deleteAccount = async (password) => {
    try {
      await api.delete('/auth/account', { data: { password } });
      clearAccessToken();
      setUser(null);
      toast.success('Account permanently deleted');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not delete account');
      throw error;
    }
  };

  const value = {
    user,
    isLoading,
    isAuthenticated: !!user,
    isVerified: !!user?.isVerified,
    lastEmailDeliveryMode,
    login,
    register,
    verifyEmail,
    resendVerification,
    logout,
    updateProfile,
    uploadAvatar,
    updateLocation,
    changePassword,
    deactivateAccount,
    deleteAccount,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
