/**
 * pages/Admin/AdminDashboard.jsx
 *
 * Admin & Moderation Control Center:
 * - KPI overview cards
 * - Safety Reports triage
 * - Disputed Exchanges mediation
 * - User ban/unban, institution verification & role management
 * - Marketplace listings takedown
 */

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { adminService } from '../../services/adminService.js';
import { useAuth } from '../../contexts/AuthContext.jsx';
import {
  ShieldAlert,
  Users,
  Package,
  Repeat,
  Flag,
  AlertTriangle,
  Search,
  Building2,
  Ban,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function AdminDashboard() {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState('reports');
  const [reportStatusFilter, setReportStatusFilter] = useState('all');
  const [userSearch, setUserSearch] = useState('');
  const [listingSearch, setListingSearch] = useState('');
  const [listingStatusFilter, setListingStatusFilter] = useState('active');

  const invalidateAllAdmin = () => {
    queryClient.invalidateQueries({ queryKey: ['adminStats'] });
    queryClient.invalidateQueries({ queryKey: ['adminReports'] });
    queryClient.invalidateQueries({ queryKey: ['adminDisputes'] });
    queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
    queryClient.invalidateQueries({ queryKey: ['adminListings'] });
  };

  const { data: stats } = useQuery({
    queryKey: ['adminStats'],
    queryFn: () => adminService.getStats(),
  });

  const { data: reports = [] } = useQuery({
    queryKey: ['adminReports', reportStatusFilter],
    queryFn: () => adminService.getReports(reportStatusFilter),
  });

  const { data: disputes = [] } = useQuery({
    queryKey: ['adminDisputes'],
    queryFn: () => adminService.getDisputes('disputed'),
  });

  const { data: users = [] } = useQuery({
    queryKey: ['adminUsers', userSearch],
    queryFn: () => adminService.getUsers(userSearch),
  });

  const { data: listings = [] } = useQuery({
    queryKey: ['adminListings', listingStatusFilter, listingSearch],
    queryFn: () => adminService.getListings(listingStatusFilter, listingSearch),
  });

  const reportMutation = useMutation({
    mutationFn: ({ id, payload }) => adminService.updateReport(id, payload),
    onSuccess: () => {
      toast.success('Report updated');
      invalidateAllAdmin();
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Could not update report'),
  });

  const disputeMutation = useMutation({
    mutationFn: ({ id, payload }) => adminService.resolveDispute(id, payload),
    onSuccess: () => {
      toast.success('Dispute resolved');
      invalidateAllAdmin();
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Could not resolve dispute'),
  });

  const banMutation = useMutation({
    mutationFn: ({ id, isBanned, reason }) => adminService.toggleBan(id, { isBanned, reason }),
    onSuccess: (_, vars) => {
      toast.success(vars.isBanned ? 'User banned' : 'User unbanned');
      invalidateAllAdmin();
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Action failed'),
  });

  const verifyInstMutation = useMutation({
    mutationFn: ({ id, verified }) => adminService.verifyInstitution(id, verified),
    onSuccess: () => {
      toast.success('Institution verification updated');
      invalidateAllAdmin();
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Could not update institution'),
  });

  const roleMutation = useMutation({
    mutationFn: ({ id, role }) => adminService.updateUserRole(id, role),
    onSuccess: () => {
      toast.success('User role updated');
      invalidateAllAdmin();
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Could not update role'),
  });

  const takedownMutation = useMutation({
    mutationFn: (id) => adminService.takeDownListing(id),
    onSuccess: () => {
      toast.success('Listing removed from marketplace');
      invalidateAllAdmin();
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Could not remove listing'),
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight flex items-center gap-2">
            <ShieldAlert className="w-7 h-7 text-primary-600" />
            <span>Admin & Moderation Center</span>
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Review safety reports, mediate disputed deals, verify institutions, and keep ShareLocal safe.
          </p>
        </div>
        <span className="self-start px-3 py-1 rounded-full text-xs font-bold uppercase bg-gray-900 text-white">
          Role: {currentUser?.role}
        </span>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-card flex items-center space-x-4">
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-gray-500 font-medium">Total Users</p>
            <p className="text-2xl font-bold text-gray-900">{stats?.totalUsers ?? '—'}</p>
            <p className="text-[11px] text-gray-400">
              {stats?.verifiedUsers ?? 0} verified · {stats?.bannedUsers ?? 0} banned
            </p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-card flex items-center space-x-4">
          <div className="w-12 h-12 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center">
            <Package className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-gray-500 font-medium">Active Listings</p>
            <p className="text-2xl font-bold text-gray-900">{stats?.activeListings ?? '—'}</p>
            <p className="text-[11px] text-gray-400">Live items & services</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-card flex items-center space-x-4">
          <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
            <Repeat className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-gray-500 font-medium">Completed Deals</p>
            <p className="text-2xl font-bold text-gray-900">{stats?.completedExchanges ?? '—'}</p>
            <p className="text-[11px] text-amber-700 font-medium">
              {stats?.disputedExchanges ?? 0} open dispute(s)
            </p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-card flex items-center space-x-4">
          <div className="w-12 h-12 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
            <Flag className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-gray-500 font-medium">Open Safety Reports</p>
            <p className="text-2xl font-bold text-gray-900">{stats?.openReports ?? '—'}</p>
            <p className="text-[11px] text-gray-400">
              {stats?.pendingInstitutions ?? 0} institution approvals pending
            </p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200 space-x-6 text-sm font-semibold overflow-x-auto">
        {[
          { id: 'reports', label: `Safety Reports (${reports.length})` },
          { id: 'disputes', label: `Disputed Exchanges (${disputes.length})` },
          { id: 'users', label: `Users & Institutions (${users.length})` },
          { id: 'listings', label: `Listings (${listings.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`pb-3 border-b-2 whitespace-nowrap transition-colors ${
              activeTab === tab.id
                ? 'border-primary-600 text-primary-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── Tab 1: Safety Reports ──────────────────────────────────────── */}
      {activeTab === 'reports' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <select
              value={reportStatusFilter}
              onChange={(e) => setReportStatusFilter(e.target.value)}
              className="px-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-medium"
            >
              <option value="all">All Statuses</option>
              <option value="open">Open</option>
              <option value="under_review">Under Review</option>
              <option value="resolved">Resolved</option>
              <option value="dismissed">Dismissed</option>
            </select>
          </div>

          {reports.length > 0 ? (
            reports.map((rep) => (
              <div
                key={rep._id}
                className="bg-white p-6 rounded-3xl shadow-card border border-gray-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="px-2.5 py-0.5 rounded-full font-bold bg-red-50 text-red-700 border border-red-200 uppercase">
                      {rep.reason.replace('_', ' ')}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full font-semibold bg-gray-100 text-gray-700 capitalize">
                      {rep.status.replace('_', ' ')}
                    </span>
                    <span className="text-gray-400">
                      {new Date(rep.createdAt).toLocaleString()}
                    </span>
                  </div>

                  <p className="text-sm font-bold text-gray-900">
                    Target ({rep.targetType}):{' '}
                    {rep.targetType === 'listing' && rep.targetDetails ? (
                      <Link to={`/listings/${rep.targetId}`} className="text-primary-600 underline">
                        {rep.targetDetails.title} (Status: {rep.targetDetails.status})
                      </Link>
                    ) : (
                      rep.targetDetails?.name || rep.targetId
                    )}
                  </p>

                  <p className="text-xs text-gray-700">"{rep.details}"</p>
                  <p className="text-[11px] text-gray-500">
                    Reported by: <strong>{rep.reporter?.name}</strong> ({rep.reporter?.email})
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {rep.targetType === 'listing' && rep.targetDetails?.status !== 'inactive' && (
                    <button
                      type="button"
                      onClick={() =>
                        reportMutation.mutate({
                          id: rep._id,
                          payload: { status: 'resolved', action: 'deactivate_listing' },
                        })
                      }
                      className="btn-secondary text-xs text-red-600 hover:bg-red-50"
                    >
                      Take Down Listing & Resolve
                    </button>
                  )}
                  {rep.targetType === 'listing' && rep.targetDetails?.owner && !rep.targetDetails.owner.isBanned && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!window.confirm('Ban the owner of this flagged listing?')) return;
                        reportMutation.mutate({
                          id: rep._id,
                          payload: { status: 'resolved', action: 'ban_owner' },
                        });
                      }}
                      className="btn-primary text-xs bg-red-600 hover:bg-red-700"
                    >
                      Ban Owner & Resolve
                    </button>
                  )}
                  {rep.status !== 'resolved' && (
                    <button
                      type="button"
                      onClick={() =>
                        reportMutation.mutate({
                          id: rep._id,
                          payload: { status: 'resolved' },
                        })
                      }
                      className="btn-primary text-xs"
                    >
                      Mark Resolved
                    </button>
                  )}
                  {rep.status !== 'dismissed' && (
                    <button
                      type="button"
                      onClick={() =>
                        reportMutation.mutate({
                          id: rep._id,
                          payload: { status: 'dismissed' },
                        })
                      }
                      className="btn-secondary text-xs"
                    >
                      Dismiss
                    </button>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="bg-white rounded-3xl p-10 text-center text-xs text-gray-500 border border-gray-100">
              No safety reports in this filter.
            </div>
          )}
        </div>
      )}

      {/* ── Tab 2: Disputed Exchanges ──────────────────────────────────── */}
      {activeTab === 'disputes' && (
        <div className="space-y-4">
          {disputes.length > 0 ? (
            disputes.map((ex) => (
              <div
                key={ex._id}
                className="bg-white p-6 rounded-3xl shadow-card border border-gray-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center space-x-2 text-xs">
                    <span className="px-2.5 py-0.5 rounded-full font-bold bg-red-50 text-red-700 border border-red-200 flex items-center space-x-1">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Disputed ({ex.exchangeMode})</span>
                    </span>
                    {ex.amountPaid > 0 && (
                      <span className="font-bold text-gray-800">₹{ex.amountPaid}</span>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-gray-900">{ex.listing?.title}</h3>
                  <p className="text-xs text-gray-700">
                    <strong>Dispute Note:</strong> {ex.disputeReason}
                  </p>
                  <p className="text-xs text-gray-500">
                    Provider: <strong>{ex.provider?.name}</strong> ({ex.provider?.email}) ↔
                    Requester: <strong>{ex.requester?.name}</strong> ({ex.requester?.email})
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      disputeMutation.mutate({
                        id: ex._id,
                        payload: { resolution: 'cancel_and_restore' },
                      })
                    }
                    className="btn-secondary text-xs"
                  >
                    Cancel Deal & Restore Listing
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      disputeMutation.mutate({
                        id: ex._id,
                        payload: { resolution: 'mark_completed' },
                      })
                    }
                    className="btn-primary text-xs"
                  >
                    Close Dispute as Completed
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="bg-white rounded-3xl p-10 text-center text-xs text-gray-500 border border-gray-100">
              No active exchange disputes right now.
            </div>
          )}
        </div>
      )}

      {/* ── Tab 3: Users & Institutions ────────────────────────────────── */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3 pointer-events-none" />
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search users by name, email, city, or college..."
              className="input pl-9 text-sm"
            />
          </div>

          <div className="bg-white rounded-3xl shadow-card border border-gray-100 divide-y divide-gray-100">
            {users.map((u) => (
              <div
                key={u._id}
                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-gray-900">{u.name}</span>
                    <span className="text-xs text-gray-500">{u.email}</span>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-gray-100 text-gray-700">
                      {u.role}
                    </span>
                    {u.isBanned && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-red-100 text-red-700">
                        BANNED: {u.bannedReason}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500">
                    <span>Email: {u.isVerified ? '✅ Verified' : '⏳ Unverified'}</span>
                    <span>Trust: {u.trustScore ?? 0}%</span>
                    <span>Deals: {u.totalExchanges || 0}</span>
                    {u.institutionName && (
                      <span className="flex items-center space-x-1">
                        <Building2 className="w-3.5 h-3.5" />
                        <span>
                          {u.institutionName} ({u.institutionVerified ? 'Verified' : 'Pending'})
                        </span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {u.institutionName && (
                    <button
                      type="button"
                      onClick={() =>
                        verifyInstMutation.mutate({
                          id: u._id,
                          verified: !u.institutionVerified,
                        })
                      }
                      className="btn-secondary text-xs px-3 py-1.5 flex items-center space-x-1"
                    >
                      {u.institutionVerified ? (
                        <>
                          <XCircle className="w-3.5 h-3.5 text-amber-600" />
                          <span>Revoke Institution</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />
                          <span>Verify Institution</span>
                        </>
                      )}
                    </button>
                  )}

                  {currentUser?.role === 'admin' && u._id !== currentUser?.id && u._id !== currentUser?._id && (
                    <select
                      value={u.role}
                      onChange={(e) =>
                        roleMutation.mutate({ id: u._id, role: e.target.value })
                      }
                      className="px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium"
                    >
                      <option value="user">User</option>
                      <option value="moderator">Moderator</option>
                      <option value="admin">Admin</option>
                    </select>
                  )}

                  {u._id !== currentUser?.id && u._id !== currentUser?._id && u.role !== 'admin' && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!u.isBanned) {
                          const reason = window.prompt('Enter ban reason:');
                          if (reason === null) return;
                          banMutation.mutate({
                            id: u._id,
                            isBanned: true,
                            reason: reason || 'Community policy violation',
                          });
                        } else {
                          banMutation.mutate({ id: u._id, isBanned: false });
                        }
                      }}
                      className={`btn-secondary text-xs px-3 py-1.5 flex items-center space-x-1 ${
                        u.isBanned
                          ? 'text-green-700 hover:bg-green-50'
                          : 'text-red-600 hover:bg-red-50'
                      }`}
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>{u.isBanned ? 'Unban' : 'Ban User'}</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Tab 4: Listings Moderation ─────────────────────────────────── */}
      {activeTab === 'listings' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3 justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3 pointer-events-none" />
              <input
                type="text"
                value={listingSearch}
                onChange={(e) => setListingSearch(e.target.value)}
                placeholder="Search listings by title or city..."
                className="input pl-9 text-sm"
              />
            </div>

            <select
              value={listingStatusFilter}
              onChange={(e) => setListingStatusFilter(e.target.value)}
              className="px-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-medium"
            >
              <option value="active">Active</option>
              <option value="reserved">Reserved</option>
              <option value="completed">Completed</option>
              <option value="inactive">Inactive / Removed</option>
              <option value="all">All</option>
            </select>
          </div>

          <div className="bg-white rounded-3xl shadow-card border border-gray-100 divide-y divide-gray-100">
            {listings.map((item) => (
              <div
                key={item._id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <Link
                    to={`/listings/${item._id}`}
                    className="font-bold text-sm text-gray-900 hover:text-primary-600"
                  >
                    {item.title}
                  </Link>
                  <p className="text-xs text-gray-500 capitalize">
                    Mode: {item.exchangeMode} · Status: <strong>{item.status}</strong> · Owner:{' '}
                    {item.owner?.name} ({item.owner?.email})
                  </p>
                </div>

                <div className="flex items-center space-x-2">
                  <Link to={`/listings/${item._id}`} className="btn-secondary text-xs px-3 py-1.5">
                    View
                  </Link>
                  {item.status !== 'inactive' && (
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Remove listing "${item.title}"?`)) {
                          takedownMutation.mutate(item._id);
                        }
                      }}
                      className="btn-secondary text-xs px-3 py-1.5 text-red-600 hover:bg-red-50"
                    >
                      Take Down
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

