import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Users,
  GraduationCap,
  Building2,
  MapPin,
  Sparkles,
  Plus,
  Lock,
  Globe,
  KeyRound,
  MailCheck,
  ShieldCheck,
  Search,
  ArrowRight,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { communitiesService } from '../../services/communitiesService';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useUserLocation } from '../../contexts/LocationContext.jsx';

const TYPE_META = {
  college: { label: 'College Circle', icon: GraduationCap, badge: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  university: { label: 'University Campus', icon: GraduationCap, badge: 'bg-purple-50 text-purple-700 border-purple-200' },
  neighbourhood: { label: 'Neighbourhood', icon: MapPin, badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  workplace: { label: 'Workplace', icon: Building2, badge: 'bg-amber-50 text-amber-700 border-amber-200' },
  interest: { label: 'Interest Group', icon: Sparkles, badge: 'bg-sky-50 text-sky-700 border-sky-200' },
};

const POLICY_LABELS = {
  open: { label: 'Open Join', icon: Globe },
  invite_code: { label: 'Invite Code', icon: KeyRound },
  domain_email: { label: 'Institutional Email OTP', icon: MailCheck },
  admin_approval: { label: 'Admin Approval', icon: ShieldCheck },
};

export default function Communities() {
  const { user, isAuthenticated, isVerified } = useAuth();
  const { activeLocation } = useUserLocation();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState('discover');
  const [typeFilter, setTypeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [joinTarget, setJoinTarget] = useState(null);
  const [inviteCode, setInviteCode] = useState('');
  const [institutionalEmail, setInstitutionalEmail] = useState('');
  const [otpStep, setOtpStep] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [createForm, setCreateForm] = useState({
    name: '',
    type: 'neighbourhood',
    description: '',
    joinPolicy: 'open',
    allowedEmailDomains: '',
    inviteCode: '',
    city: activeLocation?.city || user?.city || '',
    neighbourhood: activeLocation?.neighbourhood || user?.neighbourhood || '',
  });

  const { data: allData, isLoading: loadingAll } = useQuery({
    queryKey: ['communities', 'all', typeFilter, search],
    queryFn: () =>
      communitiesService.getAll({
        type: typeFilter,
        search: search.trim() || undefined,
      }),
  });

  const { data: myData, isLoading: loadingMy } = useQuery({
    queryKey: ['communities', 'my'],
    queryFn: communitiesService.getMy,
    enabled: isAuthenticated,
  });

  const allCommunities = allData?.data || [];
  const myCommunities = myData?.data || [];

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['communities'] });
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!isVerified) {
      toast.error('Please verify your account email before creating a community.');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        ...createForm,
        allowedEmailDomains: createForm.allowedEmailDomains
          .split(',')
          .map((d) => d.trim().toLowerCase())
          .filter(Boolean),
      };
      await communitiesService.create(payload);
      toast.success('Community circle created!');
      setShowCreateModal(false);
      setCreateForm({
        name: '',
        type: 'neighbourhood',
        description: '',
        joinPolicy: 'open',
        allowedEmailDomains: '',
        inviteCode: '',
        city: activeLocation?.city || user?.city || '',
        neighbourhood: activeLocation?.neighbourhood || user?.neighbourhood || '',
      });
      refreshAll();
      setTab('my');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not create community');
    } finally {
      setSubmitting(false);
    }
  };

  const startJoin = async (community) => {
    if (!isAuthenticated) {
      toast.error('Please sign in to join a community.');
      return;
    }
    if (community.joinPolicy === 'open' || community.joinPolicy === 'admin_approval') {
      setSubmitting(true);
      try {
        const res = await communitiesService.join(community._id, {});
        toast.success(res.message || 'Updated membership!');
        refreshAll();
      } catch (err) {
        toast.error(err?.response?.data?.message || 'Failed to join community');
      } finally {
        setSubmitting(false);
      }
      return;
    }
    setJoinTarget(community);
    setInviteCode('');
    setInstitutionalEmail('');
    setOtpStep(false);
    setOtpCode('');
  };

  const handleJoinSubmit = async (e) => {
    e.preventDefault();
    if (!joinTarget) return;
    setSubmitting(true);
    try {
      if (otpStep) {
        await communitiesService.verifyDomainOtp(joinTarget._id, otpCode.trim());
        toast.success(`Verified and joined ${joinTarget.name}!`);
        setJoinTarget(null);
        refreshAll();
      } else {
        const res = await communitiesService.join(joinTarget._id, {
          inviteCode: inviteCode.trim(),
          institutionalEmail: institutionalEmail.trim(),
        });
        if (res?.data?.status === 'otp_sent') {
          toast.success(res.message || 'OTP sent to your institutional email');
          setOtpStep(true);
        } else {
          toast.success(res.message || `Joined ${joinTarget.name}!`);
          setJoinTarget(null);
          refreshAll();
        }
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Verification failed');
    } finally {
      setSubmitting(false);
    }
  };

  const listToDisplay = tab === 'my' ? myCommunities : allCommunities;
  const isLoading = tab === 'my' ? loadingMy : loadingAll;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full mb-2">
            <Users className="w-3.5 h-3.5" /> Trusted Circles & Campuses
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
            Communities & Institutions
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Join verified campus circles, apartment societies, or workplaces to share private community-only listings.
          </p>
        </div>

        {isAuthenticated && (
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Create Circle
          </button>
        )}
      </div>

      {/* Tabs & Search */}
      <div className="bg-white rounded-2xl border border-gray-200 p-4 mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('discover')}
            className={`px-3.5 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
              tab === 'discover'
                ? 'bg-emerald-600 text-white'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            Discover ({allCommunities.length})
          </button>
          {isAuthenticated && (
            <button
              type="button"
              onClick={() => setTab('my')}
              className={`px-3.5 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
                tab === 'my'
                  ? 'bg-emerald-600 text-white'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              My Circles ({myCommunities.length})
            </button>
          )}
        </div>

        {tab === 'discover' && (
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search college, society, city..."
                className="pl-9 pr-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 w-56"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="all">All Types</option>
              <option value="college">College</option>
              <option value="university">University</option>
              <option value="neighbourhood">Neighbourhood</option>
              <option value="workplace">Workplace</option>
              <option value="interest">Interest Group</option>
            </select>
          </div>
        )}
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-52 bg-gray-100 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : listToDisplay.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center">
          <Users className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-gray-900">
            {tab === 'my' ? 'You have not joined any circles yet' : 'No matching communities found'}
          </h3>
          <p className="text-sm text-gray-500 mt-1">
            {tab === 'my'
              ? 'Discover nearby campuses or apartment groups, or create one for your neighbourhood.'
              : 'Try adjusting your search or be the first to start a circle here.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {listToDisplay.map((comm) => {
            const meta = TYPE_META[comm.type] || TYPE_META.neighbourhood;
            const policy = POLICY_LABELS[comm.joinPolicy] || POLICY_LABELS.open;
            const TypeIcon = meta.icon;
            const PolicyIcon = policy.icon;

            return (
              <div
                key={comm._id}
                className="bg-white rounded-2xl border border-gray-200 p-5 flex flex-col justify-between hover:shadow-md transition-shadow"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border ${meta.badge}`}
                    >
                      <TypeIcon className="w-3.5 h-3.5" />
                      {meta.label}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-gray-500 font-medium">
                      <PolicyIcon className="w-3.5 h-3.5" />
                      {policy.label}
                    </span>
                  </div>

                  <Link
                    to={`/communities/${comm._id}`}
                    className="text-lg font-bold text-gray-900 hover:text-emerald-700 transition-colors block"
                  >
                    {comm.name}
                  </Link>

                  <p className="text-xs text-gray-500 mt-1 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    {[comm.neighbourhood, comm.city].filter(Boolean).join(', ') || 'Location flexible'}
                  </p>

                  {comm.description && (
                    <p className="text-sm text-gray-600 mt-3 line-clamp-2">{comm.description}</p>
                  )}

                  {comm.allowedEmailDomains?.length > 0 && (
                    <p className="text-xs text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg mt-3 inline-block">
                      Requires {comm.allowedEmailDomains.map((d) => `@${d}`).join(', ')} email
                    </p>
                  )}
                </div>

                <div className="mt-5 pt-4 border-t border-gray-100 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-gray-600">
                    {comm.memberCount || 0} active {comm.memberCount === 1 ? 'member' : 'members'}
                  </span>

                  <div className="flex items-center gap-2">
                    {comm.isMember ? (
                      <Link
                        to={`/communities/${comm._id}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold hover:bg-emerald-100"
                      >
                        Open Circle <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    ) : comm.isPending ? (
                      <span className="px-3 py-1.5 rounded-lg bg-amber-50 text-amber-700 text-xs font-semibold">
                        Pending Approval
                      </span>
                    ) : (
                      <>
                        <Link
                          to={`/communities/${comm._id}`}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-gray-600 hover:bg-gray-100"
                        >
                          View
                        </Link>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => startJoin(comm)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
                        >
                          {comm.joinPolicy === 'open' ? 'Join' : 'Request / Verify'}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Community Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-gray-900">Create Community Circle</h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Circle Name *</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={createForm.name}
                  onChange={(e) => setCreateForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g., MNIT Hostel 5 or Vaibhav Nagar Residents"
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Type</label>
                  <select
                    value={createForm.type}
                    onChange={(e) => setCreateForm((p) => ({ ...p, type: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl bg-white"
                  >
                    <option value="neighbourhood">Neighbourhood / Society</option>
                    <option value="college">College</option>
                    <option value="university">University</option>
                    <option value="workplace">Workplace</option>
                    <option value="interest">Interest Group</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Join Verification Policy</label>
                  <select
                    value={createForm.joinPolicy}
                    onChange={(e) => setCreateForm((p) => ({ ...p, joinPolicy: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl bg-white"
                  >
                    <option value="open">Open Join</option>
                    <option value="invite_code">Invite Code</option>
                    <option value="domain_email">Institutional Email OTP</option>
                    <option value="admin_approval">Admin Approval</option>
                  </select>
                </div>
              </div>

              {createForm.joinPolicy === 'domain_email' && (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Allowed Institutional Email Domains (comma separated) *
                  </label>
                  <input
                    type="text"
                    required
                    value={createForm.allowedEmailDomains}
                    onChange={(e) => setCreateForm((p) => ({ ...p, allowedEmailDomains: e.target.value }))}
                    placeholder="e.g., iitb.ac.in, nitk.edu.in"
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl"
                  />
                </div>
              )}

              {createForm.joinPolicy === 'invite_code' && (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Custom Invite Code (optional — auto-generated if blank)
                  </label>
                  <input
                    type="text"
                    value={createForm.inviteCode}
                    onChange={(e) => setCreateForm((p) => ({ ...p, inviteCode: e.target.value }))}
                    placeholder="e.g., HOSTEL5-2026"
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">City</label>
                  <input
                    type="text"
                    value={createForm.city}
                    onChange={(e) => setCreateForm((p) => ({ ...p, city: e.target.value }))}
                    placeholder="City"
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Campus / Area</label>
                  <input
                    type="text"
                    value={createForm.neighbourhood}
                    onChange={(e) => setCreateForm((p) => ({ ...p, neighbourhood: e.target.value }))}
                    placeholder="Area or block"
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={createForm.description}
                  onChange={(e) => setCreateForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Describe who this circle is for and sharing norms..."
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl disabled:opacity-50"
                >
                  {submitting ? 'Creating...' : 'Create Circle'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Join Verification Modal (Invite Code / Institutional Email OTP) */}
      {joinTarget && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-bold text-gray-900">Join {joinTarget.name}</h2>
              <button
                type="button"
                onClick={() => setJoinTarget(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleJoinSubmit} className="space-y-4">
              {joinTarget.joinPolicy === 'invite_code' && (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1 flex items-center gap-1">
                    <Lock className="w-3.5 h-3.5" /> Enter Invite Code
                  </label>
                  <input
                    type="text"
                    required
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value)}
                    placeholder="Ask a circle admin for the invite code"
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl uppercase"
                  />
                </div>
              )}

              {joinTarget.joinPolicy === 'domain_email' && !otpStep && (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Your Institutional Email
                  </label>
                  <p className="text-xs text-gray-500 mb-2">
                    Must belong to: {joinTarget.allowedEmailDomains?.map((d) => `@${d}`).join(', ')}
                  </p>
                  <input
                    type="email"
                    required
                    value={institutionalEmail}
                    onChange={(e) => setInstitutionalEmail(e.target.value)}
                    placeholder={`you@${joinTarget.allowedEmailDomains?.[0] || 'college.edu'}`}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl"
                  />
                </div>
              )}

              {joinTarget.joinPolicy === 'domain_email' && otpStep && (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    6-Digit OTP sent to {institutionalEmail}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="123456"
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl tracking-widest font-mono"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setJoinTarget(null)}
                  className="px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl disabled:opacity-50"
                >
                  {submitting
                    ? 'Processing...'
                    : otpStep
                    ? 'Verify & Join'
                    : joinTarget.joinPolicy === 'domain_email'
                    ? 'Send Verification Code'
                    : 'Join Circle'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
