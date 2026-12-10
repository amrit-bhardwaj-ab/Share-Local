import { useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Users,
  MapPin,
  Lock,
  ShieldCheck,
  Check,
  X,
  Plus,
  LogOut,
  Package,
  Copy,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { communitiesService } from '../../services/communitiesService';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { getAssetUrl } from '../../services/api';

export default function CommunityDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();

  const [inviteCode, setInviteCode] = useState('');
  const [institutionalEmail, setInstitutionalEmail] = useState('');
  const [otpStep, setOtpStep] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [busy, setBusy] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ['community', id],
    queryFn: () => communitiesService.getById(id),
  });

  const comm = data?.data;

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['community', id] });
    queryClient.invalidateQueries({ queryKey: ['communities'] });
  };

  const handleJoin = async (e) => {
    e?.preventDefault();
    if (!isAuthenticated) {
      toast.error('Please sign in first.');
      navigate('/login');
      return;
    }
    setBusy(true);
    try {
      if (otpStep) {
        await communitiesService.verifyDomainOtp(id, otpCode.trim());
        toast.success('Verified institutional email and joined!');
        setOtpStep(false);
        refresh();
      } else {
        const res = await communitiesService.join(id, {
          inviteCode: inviteCode.trim(),
          institutionalEmail: institutionalEmail.trim(),
        });
        if (res?.data?.status === 'otp_sent') {
          toast.success(res.message);
          setOtpStep(true);
        } else {
          toast.success(res.message);
          refresh();
        }
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  const handleManage = async (targetUserId, action) => {
    setBusy(true);
    try {
      await communitiesService.manageMember(id, targetUserId, action);
      toast.success(`Member ${action}ed`);
      refresh();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to update member');
    } finally {
      setBusy(false);
    }
  };

  const handleLeave = async () => {
    setBusy(true);
    try {
      await communitiesService.leave(id);
      toast.success('Left community');
      refresh();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not leave community');
    } finally {
      setBusy(false);
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-10">
        <div className="h-44 bg-gray-100 rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (error || !comm) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-14 text-center">
        <h2 className="text-xl font-bold text-gray-900">Community not found</h2>
        <Link to="/communities" className="text-sm font-semibold text-emerald-600 mt-3 inline-block">
          ← Back to Communities
        </Link>
      </div>
    );
  }

  const activeMembers = (comm.members || []).filter((m) => m.status === 'active');
  const pendingMembers = (comm.members || []).filter((m) => m.status === 'pending');

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Link
        to="/communities"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-600 hover:text-emerald-700 mb-5"
      >
        <ArrowLeft className="w-4 h-4" /> All Communities
      </Link>

      {/* Header card */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 mb-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 capitalize">
                {comm.type}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-700 capitalize">
                Policy: {comm.joinPolicy?.replace('_', ' ')}
              </span>
              {comm.isMember && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700">
                  <ShieldCheck className="w-3.5 h-3.5" /> Active Member ({comm.myRole})
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">{comm.name}</h1>
            <p className="text-sm text-gray-500 mt-1 flex items-center gap-1.5">
              <MapPin className="w-4 h-4" />
              {[comm.neighbourhood, comm.city].filter(Boolean).join(', ') || 'Location flexible'}
              <span className="mx-1">·</span>
              <Users className="w-4 h-4" />
              {comm.memberCount} members
            </p>
            {comm.description && <p className="text-sm text-gray-700 mt-3 max-w-2xl">{comm.description}</p>}

            {comm.myRole === 'admin' && comm.inviteCode && (
              <div className="mt-3 inline-flex items-center gap-2 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-xl text-xs">
                <span className="font-semibold text-amber-800">Invite Code:</span>
                <code className="font-mono font-bold text-amber-950">{comm.inviteCode}</code>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(comm.inviteCode);
                    toast.success('Invite code copied');
                  }}
                  className="text-amber-700 hover:text-amber-900"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {comm.isMember ? (
              <>
                <Link
                  to={`/create?community=${comm._id}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
                >
                  <Plus className="w-4 h-4" /> Share to Circle
                </Link>
                {comm.myRole !== 'admin' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleLeave}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                  >
                    <LogOut className="w-4 h-4" /> Leave
                  </button>
                )}
              </>
            ) : comm.isPending ? (
              <span className="px-4 py-2 rounded-xl bg-amber-50 text-amber-700 text-sm font-semibold">
                Approval Pending
              </span>
            ) : (
              <form onSubmit={handleJoin} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                {comm.joinPolicy === 'invite_code' && (
                  <input
                    type="text"
                    required
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value)}
                    placeholder="Invite code"
                    className="px-3 py-2 text-sm border border-gray-200 rounded-xl uppercase"
                  />
                )}
                {comm.joinPolicy === 'domain_email' && !otpStep && (
                  <input
                    type="email"
                    required
                    value={institutionalEmail}
                    onChange={(e) => setInstitutionalEmail(e.target.value)}
                    placeholder={`Email (${comm.allowedEmailDomains?.map((d) => `@${d}`).join(', ')})`}
                    className="px-3 py-2 text-sm border border-gray-200 rounded-xl"
                  />
                )}
                {comm.joinPolicy === 'domain_email' && otpStep && (
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="6-digit OTP"
                    className="px-3 py-2 text-sm border border-gray-200 rounded-xl font-mono"
                  />
                )}
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50"
                >
                  {otpStep ? 'Verify OTP' : comm.joinPolicy === 'open' ? 'Join Circle' : 'Join / Request'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Pending Approvals for Admins */}
      {comm.myRole === 'admin' && pendingMembers.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 mb-6">
          <h2 className="text-sm font-bold text-amber-900 mb-3">
            Pending Membership Requests ({pendingMembers.length})
          </h2>
          <div className="space-y-2.5">
            {pendingMembers.map((m) => (
              <div
                key={m.user?._id}
                className="bg-white rounded-xl p-3 flex items-center justify-between border border-amber-100"
              >
                <div className="flex items-center gap-3">
                  <img
                    src={getAssetUrl(m.user?.avatarUrl)}
                    alt=""
                    className="w-9 h-9 rounded-full object-cover bg-gray-100"
                  />
                  <div>
                    <p className="text-sm font-semibold text-gray-900">{m.user?.name}</p>
                    <p className="text-xs text-gray-500">
                      {[m.user?.neighbourhood, m.user?.city].filter(Boolean).join(', ')}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleManage(m.user._id, 'approve')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                  >
                    <Check className="w-3.5 h-3.5" /> Approve
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleManage(m.user._id, 'reject')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100"
                  >
                    <X className="w-3.5 h-3.5" /> Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Circle Listings */}
        <div className="lg:col-span-2 space-y-4">
          <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            <Package className="w-5 h-5 text-emerald-600" />
            Shared inside this Circle ({comm.listings?.length || 0})
          </h2>

          {!comm.isMember && (
            <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-xs text-gray-600 flex items-center gap-2">
              <Lock className="w-4 h-4 text-gray-500 shrink-0" />
              Only public listings appear here until you join. Community-only items are hidden from non-members.
            </div>
          )}

          {comm.listings?.length === 0 ? (
            <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center text-sm text-gray-500">
              No active listings posted inside this circle yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {comm.listings.map((item) => (
                <Link
                  key={item._id}
                  to={`/listings/${item._id}`}
                  className="bg-white rounded-2xl border border-gray-200 overflow-hidden hover:shadow-md transition-shadow block"
                >
                  <div className="h-40 bg-gray-100 relative">
                    {item.images?.[0]?.url ? (
                      <img
                        src={getAssetUrl(item.images[0].url)}
                        alt={item.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-300">
                        <Package className="w-8 h-8" />
                      </div>
                    )}
                    <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white/95 text-gray-800 capitalize shadow-sm">
                      {item.exchangeMode}
                    </span>
                    {item.visibility === 'community_only' && (
                      <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-600 text-white">
                        Members Only
                      </span>
                    )}
                  </div>
                  <div className="p-4">
                    <h3 className="font-semibold text-gray-900 line-clamp-1">{item.title}</h3>
                    <p className="text-xs text-gray-500 mt-1">by {item.owner?.name}</p>
                    <p className="text-sm font-bold text-emerald-700 mt-2">
                      {item.pricing?.isFree ? 'Free' : `₹${item.pricing?.amount || 0}`}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Members Roster */}
        <div className="bg-white rounded-2xl border border-gray-200 p-5 h-fit">
          <h2 className="text-base font-bold text-gray-900 mb-3">Circle Members</h2>
          {!comm.isMember ? (
            <p className="text-xs text-gray-500">
              Member directory is private to active circle members.
            </p>
          ) : (
            <div className="space-y-3">
              {activeMembers.map((m) => (
                <div key={m.user?._id} className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={getAssetUrl(m.user?.avatarUrl)}
                      alt=""
                      className="w-8 h-8 rounded-full object-cover bg-gray-100 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-gray-900 truncate">{m.user?.name}</p>
                      <p className="text-xs text-gray-500 capitalize">
                        {m.role} · Trust {m.user?.trustScore ?? 0}%
                      </p>
                    </div>
                  </div>
                  {comm.myRole === 'admin' && m.role !== 'admin' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleManage(m.user._id, 'remove')}
                      className="text-xs text-red-600 hover:underline shrink-0"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
