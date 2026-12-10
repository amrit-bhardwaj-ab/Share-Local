/**
 * App.jsx
 *
 * Root Application Component with Routes and Layout.
 */

import React from 'react';
import { Routes, Route } from 'react-router-dom';
import Navbar from './components/layout/Navbar.jsx';
import Footer from './components/layout/Footer.jsx';
import ProtectedRoute from './components/layout/ProtectedRoute.jsx';
import AdminRoute from './components/layout/AdminRoute.jsx';

import Home from './pages/Home.jsx';
import Login from './pages/Auth/Login.jsx';
import Register from './pages/Auth/Register.jsx';
import VerifyEmail from './pages/Auth/VerifyEmail.jsx';
import ForgotPassword from './pages/Auth/ForgotPassword.jsx';
import Profile from './pages/Profile.jsx';
import Safety from './pages/Safety.jsx';
import { useAuth } from './contexts/AuthContext.jsx';
import { Link } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';

import BrowseListings from './pages/Listings/BrowseListings.jsx';
import CreateListing from './pages/Listings/CreateListing.jsx';
import ListingDetail from './pages/Listings/ListingDetail.jsx';
import MyRequests from './pages/Exchanges/MyRequests.jsx';
import Chat from './pages/Messages/Chat.jsx';
import AdminDashboard from './pages/Admin/AdminDashboard.jsx';
import Communities from './pages/Communities/Communities.jsx';
import CommunityDetail from './pages/Communities/CommunityDetail.jsx';
import NeedsBoard from './pages/Needs/NeedsBoard.jsx';

export default function App() {
  const { isAuthenticated, isVerified } = useAuth();

  return (
    <div className="min-h-screen flex flex-col bg-gray-50 text-gray-900 font-sans selection:bg-primary-500 selection:text-white">
      {/* Top Navigation */}
      <Navbar />

      {isAuthenticated && !isVerified && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-900">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center space-x-2 font-medium">
              <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
              <span>
                Your email is not verified yet. Verify your 6-digit OTP to post listings or send exchange requests.
              </span>
            </span>
            <Link
              to="/verify-email"
              className="font-bold text-amber-950 underline underline-offset-2 hover:text-primary-700"
            >
              Verify Email Now →
            </Link>
          </div>
        </div>
      )}

      {/* Main Page Content */}
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/explore" element={<BrowseListings />} />
          <Route path="/communities" element={<Communities />} />
          <Route path="/communities/:id" element={<CommunityDetail />} />
          <Route path="/needs" element={<NeedsBoard />} />
          <Route path="/listings/:id" element={<ListingDetail />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/safety" element={<Safety />} />

          {/* Protected Routes */}
          <Route
            path="/create"
            element={
              <ProtectedRoute>
                <CreateListing />
              </ProtectedRoute>
            }
          />
          <Route
            path="/edit/:id"
            element={
              <ProtectedRoute>
                <CreateListing />
              </ProtectedRoute>
            }
          />
          <Route
            path="/requests"
            element={
              <ProtectedRoute>
                <MyRequests />
              </ProtectedRoute>
            }
          />
          <Route
            path="/messages"
            element={
              <ProtectedRoute>
                <Chat />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <AdminRoute>
                <AdminDashboard />
              </AdminRoute>
            }
          />

          {/* Fallback 404 Route */}
          <Route
            path="*"
            element={
              <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-4 px-4 text-center">
                <span className="text-6xl font-extrabold text-primary-500">404</span>
                <h1 className="text-2xl font-bold text-gray-900">Page Not Found</h1>
                <p className="text-sm text-gray-500 max-w-md">
                  The page you are looking for doesn't exist or has moved.
                </p>
                <Link to="/" className="btn-primary text-sm">
                  Return Home
                </Link>
              </div>
            }
          />
        </Routes>
      </main>

      {/* Footer */}
      <Footer />
    </div>
  );
}
