/**
 * pages/Listings/CreateListing.jsx
 *
 * Complete mode-specific listing creation form for Items (Give, Lend, Rent, Sell)
 * and Local Services (Free or Paid). Supports real image uploads + URLs and full terms.
 */

import React, { useState } from 'react';
import { useNavigate, Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useUserLocation, captureLiveGpsAndAddress } from '../../contexts/LocationContext.jsx';
import { listingsService } from '../../services/listingsService.js';
import { communitiesService } from '../../services/communitiesService.js';
import { api, getAssetUrl } from '../../services/api.js';
import {
  PlusCircle,
  Package,
  Wrench,
  Crosshair,
  Upload,
  X,
  AlertTriangle,
  ShieldCheck,
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function CreateListing() {
  const { id: editId } = useParams();
  const [searchParams] = useSearchParams();
  const initialCommunityParam = searchParams.get('community') || '';
  const isEditMode = Boolean(editId);
  const queryClient = useQueryClient();
  const { user, isVerified } = useAuth();
  const { activeLocation, detectIP } = useUserLocation();
  const navigate = useNavigate();

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => listingsService.getCategories(),
  });

  const { data: myCommunitiesData } = useQuery({
    queryKey: ['communities', 'my'],
    queryFn: communitiesService.getMy,
  });
  const myCommunities = myCommunitiesData?.data || [];

  const { data: existingListing } = useQuery({
    queryKey: ['editListing', editId],
    queryFn: () => listingsService.getListingById(editId),
    enabled: isEditMode,
  });

  const initialCoords =
    user?.location?.coordinates?.length === 2 &&
    !(user.location.coordinates[0] === 0 && user.location.coordinates[1] === 0)
      ? user.location.coordinates
      : activeLocation?.coordinates || null;

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    listingType: 'item',
    category: '',
    exchangeMode: 'give',
    visibility: initialCommunityParam ? 'community_only' : 'public',
    community: initialCommunityParam,
    condition: 'good',
    isFree: true,
    priceAmount: '',
    priceUnit: 'flat',
    // Lending / Rental terms
    depositRequired: false,
    depositAmount: '',
    minDuration: 1,
    maxDuration: 14,
    durationUnit: 'days',
    lendingTermsText: '',
    availableFrom: '',
    availableUntil: '',
    pickupInstructions: '',
    // Sale details
    isNegotiable: false,
    itemAge: '',
    hasBillOrWarranty: false,
    paymentMethods: ['upi', 'cash'],
    // Service details
    deliveryMode: 'in_person',
    serviceAreaKm: 10,
    workingDays: '',
    workingHours: '',
    experienceNote: '',
    // Tags & Images
    tagsInput: '',
    imageUrlInput: '',
    uploadedImages: [], // [{ url, publicId }]
    // Location (never hardcoded)
    city: user?.city || activeLocation?.city || '',
    neighbourhood: user?.neighbourhood || activeLocation?.neighbourhood || '',
    coordinates: initialCoords,
  });

  const [gpsStatus, setGpsStatus] = useState(
    initialCoords
      ? `Using saved area coordinates (${initialCoords[1].toFixed(3)}, ${initialCoords[0].toFixed(3)})`
      : ''
  );

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isLocating, setIsLocating] = useState(false);

  const filteredCategories = categories.filter(
    (c) => !c.type || c.type === 'both' || c.type === formData.listingType
  );

  React.useEffect(() => {
    if (existingListing && isEditMode) {
      setFormData({
        title: existingListing.title || '',
        description: existingListing.description || '',
        listingType: existingListing.listingType || 'item',
        category: existingListing.category?._id || existingListing.category || '',
        exchangeMode: existingListing.exchangeMode || 'give',
        visibility: existingListing.visibility || 'public',
        community: existingListing.community?._id || existingListing.community || '',
        condition: existingListing.condition || 'good',
        isFree: !!existingListing.pricing?.isFree,
        priceAmount: existingListing.pricing?.amount ? String(existingListing.pricing.amount) : '',
        priceUnit: existingListing.pricing?.unit || 'flat',
        depositRequired: !!existingListing.depositRequired,
        depositAmount: existingListing.depositAmount ? String(existingListing.depositAmount) : '',
        minDuration: existingListing.lendingTerms?.minDuration || 1,
        maxDuration: existingListing.lendingTerms?.maxDuration || 14,
        durationUnit: existingListing.lendingTerms?.durationUnit || 'days',
        lendingTermsText: existingListing.lendingTerms?.terms || '',
        availableFrom: existingListing.availability?.availableFrom
          ? String(existingListing.availability.availableFrom).slice(0, 10)
          : '',
        availableUntil: existingListing.availability?.availableUntil
          ? String(existingListing.availability.availableUntil).slice(0, 10)
          : '',
        pickupInstructions: existingListing.availability?.pickupInstructions || '',
        isNegotiable: !!existingListing.saleDetails?.isNegotiable,
        itemAge: existingListing.saleDetails?.itemAge || '',
        hasBillOrWarranty: !!existingListing.saleDetails?.hasBillOrWarranty,
        paymentMethods: existingListing.saleDetails?.paymentMethods || ['upi', 'cash'],
        deliveryMode: existingListing.serviceDetails?.deliveryMode || 'in_person',
        serviceAreaKm: existingListing.serviceDetails?.serviceAreaKm || 10,
        workingDays: existingListing.serviceDetails?.workingDays || '',
        workingHours: existingListing.serviceDetails?.workingHours || '',
        experienceNote: existingListing.serviceDetails?.experienceNote || '',
        tagsInput: (existingListing.tags || []).join(', '),
        imageUrlInput: '',
        uploadedImages: (existingListing.images || []).map((img) =>
          typeof img === 'string' ? { url: img, publicId: null } : img
        ),
        city: existingListing.city || '',
        neighbourhood: existingListing.neighbourhood || '',
        coordinates: existingListing.location?.coordinates || null,
      });
    }
  }, [existingListing, isEditMode]);

  React.useEffect(() => {
    if (filteredCategories.length > 0 && !isEditMode) {
      const stillValid = filteredCategories.some((c) => c._id === formData.category);
      if (!stillValid) {
        setFormData((prev) => ({ ...prev, category: filteredCategories[0]._id }));
      }
    }
  }, [formData.listingType, categories, isEditMode]);

  const handleTypeChange = (type) => {
    if (type === 'item') {
      setFormData((prev) => ({
        ...prev,
        listingType: 'item',
        exchangeMode: 'give',
        isFree: true,
        priceAmount: '',
        priceUnit: 'flat',
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        listingType: 'service',
        exchangeMode: 'service',
        isFree: false,
        priceAmount: '',
        priceUnit: 'per_hour',
      }));
    }
  };

  const handleModeChange = (mode) => {
    if (mode === 'give' || mode === 'lend') {
      setFormData((prev) => ({
        ...prev,
        exchangeMode: mode,
        isFree: true,
        priceAmount: '',
        priceUnit: 'flat',
      }));
    } else if (mode === 'rent') {
      setFormData((prev) => ({
        ...prev,
        exchangeMode: 'rent',
        isFree: false,
        priceUnit: 'per_day',
        durationUnit: 'days',
      }));
    } else if (mode === 'sell') {
      setFormData((prev) => ({
        ...prev,
        exchangeMode: 'sell',
        isFree: false,
        priceUnit: prev.isNegotiable ? 'negotiable' : 'flat',
      }));
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => {
      const next = {
        ...prev,
        [name]: type === 'checkbox' ? checked : value,
      };
      if (name === 'isNegotiable' && prev.exchangeMode === 'sell') {
        next.priceUnit = checked ? 'negotiable' : 'flat';
      }
      if (name === 'priceUnit' && prev.exchangeMode === 'rent') {
        next.durationUnit =
          value === 'per_hour' ? 'hours' : value === 'per_week' ? 'weeks' : 'days';
      }
      return next;
    });
  };

  const togglePaymentMethod = (method) => {
    setFormData((prev) => {
      const exists = prev.paymentMethods.includes(method);
      const updated = exists
        ? prev.paymentMethods.filter((m) => m !== method)
        : [...prev.paymentMethods, method];
      return { ...prev, paymentMethods: updated.length > 0 ? updated : [method] };
    });
  };

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    if (formData.uploadedImages.length + files.length > 6) {
      toast.error('You can upload a maximum of 6 images per listing.');
      return;
    }
    setIsUploading(true);
    try {
      const uploaded = await listingsService.uploadImages(files);
      setFormData((prev) => ({
        ...prev,
        uploadedImages: [...prev.uploadedImages, ...uploaded],
      }));
      toast.success(`${uploaded.length} photo(s) uploaded`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to upload image(s)');
    } finally {
      setIsUploading(false);
    }
  };

  const handleAddImageUrl = () => {
    const url = formData.imageUrlInput.trim();
    if (!url) return;
    if (!/^https?:\/\/.+/.test(url)) {
      toast.error('Please enter a valid http/https image URL');
      return;
    }
    if (formData.uploadedImages.length >= 6) {
      toast.error('Maximum 6 photos allowed');
      return;
    }
    setFormData((prev) => ({
      ...prev,
      uploadedImages: [...prev.uploadedImages, { url, publicId: null }],
      imageUrlInput: '',
    }));
  };

  const removeImage = (idx) => {
    setFormData((prev) => ({
      ...prev,
      uploadedImages: prev.uploadedImages.filter((_, i) => i !== idx),
    }));
  };

  const handleDetectGPS = async () => {
    setIsLocating(true);
    try {
      const gpsLoc = await captureLiveGpsAndAddress();
      setFormData((prev) => ({
        ...prev,
        coordinates: gpsLoc.coordinates,
        city: gpsLoc.city || prev.city,
        neighbourhood: gpsLoc.neighbourhood || prev.neighbourhood,
      }));
      setGpsStatus(`GPS captured: ${gpsLoc.locationLabel}`);
      toast.success(`GPS captured: ${gpsLoc.locationLabel}`);
    } catch (err) {
      if (err.message === 'PERMISSION_DENIED') {
        toast.error('Location permission denied. Falling back to IP location or manual entry.');
      } else {
        toast('Device GPS unavailable — detecting approximate IP location...');
      }
      const ipLoc = await detectIP(false);
      if (ipLoc?.coordinates) {
        setFormData((prev) => ({
          ...prev,
          coordinates: ipLoc.coordinates,
          city: ipLoc.city || prev.city,
        }));
        setGpsStatus(`IP location captured: ${ipLoc.label}`);
        toast.success(`Location set via IP: ${ipLoc.label}`);
      } else {
        toast.error('Could not capture GPS or IP location. Please enter city and area manually.');
      }
    } finally {
      setIsLocating(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isVerified) {
      toast.error('Please verify your email before posting a listing.');
      return;
    }

    const numericPrice = Number(formData.priceAmount) || 0;
    if ((formData.exchangeMode === 'rent' || formData.exchangeMode === 'sell') && numericPrice <= 0) {
      toast.error('Please enter a valid price greater than ₹0.');
      return;
    }
    if (
      formData.exchangeMode === 'service' &&
      !formData.isFree &&
      numericPrice <= 0
    ) {
      toast.error('Please enter a service fee greater than ₹0 or mark the service as free.');
      return;
    }
    if (formData.depositRequired && (Number(formData.depositAmount) || 0) <= 0) {
      toast.error('Please enter a refundable deposit amount greater than ₹0.');
      return;
    }

    setIsSubmitting(true);
    try {
      const tags = formData.tagsInput
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean)
        .slice(0, 10);

      const isFreeFinal =
        formData.exchangeMode === 'give' ||
        formData.exchangeMode === 'lend' ||
        (formData.exchangeMode === 'service' && formData.isFree);

      let finalCoords = formData.coordinates;
      if (!Array.isArray(finalCoords) || finalCoords.length !== 2) {
        try {
          const { data } = await api.get('/location/geocode', {
            params: { q: `${formData.neighbourhood.trim()}, ${formData.city.trim()}` },
          });
          if (data?.data?.found && Array.isArray(data.data.coordinates)) {
            finalCoords = data.data.coordinates;
          }
        } catch {
          // Optional geocode
        }
      }

      const payload = {
        title: formData.title.trim(),
        description: formData.description.trim(),
        listingType: formData.listingType,
        category: formData.category,
        exchangeMode: formData.exchangeMode,
        visibility: formData.visibility,
        community: formData.visibility === 'community_only' && formData.community ? formData.community : null,
        condition: formData.listingType === 'item' ? formData.condition : 'not_applicable',
        pricing: {
          isFree: isFreeFinal,
          amount: isFreeFinal ? 0 : numericPrice,
          currency: 'INR',
          unit:
            formData.exchangeMode === 'give' || formData.exchangeMode === 'lend'
              ? 'flat'
              : formData.exchangeMode === 'sell'
              ? formData.isNegotiable
                ? 'negotiable'
                : 'flat'
              : formData.priceUnit,
        },
        depositRequired:
          ['lend', 'rent'].includes(formData.exchangeMode) && formData.depositRequired,
        depositAmount:
          ['lend', 'rent'].includes(formData.exchangeMode) && formData.depositRequired
            ? Number(formData.depositAmount) || 0
            : 0,
        availability: {
          availableFrom: formData.availableFrom || null,
          availableUntil: formData.availableUntil || null,
          pickupInstructions: formData.pickupInstructions.trim(),
        },
        lendingTerms: ['lend', 'rent'].includes(formData.exchangeMode)
          ? {
              minDuration: Number(formData.minDuration) || 1,
              maxDuration: Number(formData.maxDuration) || 14,
              durationUnit: formData.durationUnit,
              terms: formData.lendingTermsText.trim(),
            }
          : undefined,
        saleDetails:
          formData.exchangeMode === 'sell'
            ? {
                isNegotiable: formData.isNegotiable,
                itemAge: formData.itemAge.trim(),
                hasBillOrWarranty: formData.hasBillOrWarranty,
                paymentMethods: formData.paymentMethods,
              }
            : undefined,
        serviceDetails:
          formData.listingType === 'service'
            ? {
                deliveryMode: formData.deliveryMode,
                serviceAreaKm: Number(formData.serviceAreaKm) || 10,
                workingDays: formData.workingDays.trim(),
                workingHours: formData.workingHours.trim(),
                experienceNote: formData.experienceNote.trim(),
              }
            : undefined,
        images: formData.uploadedImages,
        tags,
        city: formData.city.trim(),
        neighbourhood: formData.neighbourhood.trim(),
        coordinates: Array.isArray(finalCoords) ? finalCoords : undefined,
      };

      if (isEditMode) {
        const updated = await listingsService.updateListing(editId, payload);
        queryClient.invalidateQueries({ queryKey: ['listing', editId] });
        queryClient.invalidateQueries({ queryKey: ['myListings'] });
        toast.success('Listing updated successfully!');
        navigate(`/listings/${updated._id}`);
      } else {
        const created = await listingsService.createListing(payload);
        queryClient.invalidateQueries({ queryKey: ['myListings'] });
        toast.success('Listing published to your local community!');
        navigate(`/listings/${created._id}`);
      }
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
          (isEditMode ? 'Failed to update listing' : 'Failed to create listing')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-8">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight flex items-center gap-2">
          <PlusCircle className="w-7 h-7 text-primary-500" />
          <span>{isEditMode ? 'Edit Your Listing' : 'Post a New Listing'}</span>
        </h1>
        <p className="text-sm text-gray-500">
          Provide accurate details & terms so neighbours know exactly how to buy, rent, borrow, or
          book.
        </p>
      </div>

      {!isVerified && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-center justify-between gap-4 text-xs text-amber-900">
          <div className="flex items-center space-x-2">
            <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0" />
            <span>
              <strong>Email verification required:</strong> Please verify your 6-digit OTP before
              publishing listings.
            </span>
          </div>
          <Link to="/verify-email" className="btn-primary text-xs whitespace-nowrap">
            Verify Email
          </Link>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* ── Step 1: Listing Type ──────────────────────────────────────── */}
        <div className="bg-white p-6 rounded-3xl shadow-card border border-gray-100 space-y-4">
          <label className="text-sm font-bold text-gray-900">1. What are you posting?</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => handleTypeChange('item')}
              className={`p-4 rounded-2xl border text-left flex items-start space-x-3 transition-all ${
                formData.listingType === 'item'
                  ? 'border-primary-500 bg-primary-50/50 ring-2 ring-primary-500/20'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="w-10 h-10 rounded-xl bg-primary-100 text-primary-600 flex items-center justify-center flex-shrink-0">
                <Package className="w-5 h-5" />
              </div>
              <div>
                <span className="font-semibold text-sm text-gray-900 block">Physical Item</span>
                <span className="text-xs text-gray-500">
                  Books, electronics, tools, furniture, cycles, appliances
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleTypeChange('service')}
              className={`p-4 rounded-2xl border text-left flex items-start space-x-3 transition-all ${
                formData.listingType === 'service'
                  ? 'border-primary-500 bg-primary-50/50 ring-2 ring-primary-500/20'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center flex-shrink-0">
                <Wrench className="w-5 h-5" />
              </div>
              <div>
                <span className="font-semibold text-sm text-gray-900 block">
                  Local Service or Skill
                </span>
                <span className="text-xs text-gray-500">
                  Tutoring, repairs, design, photography, assistance
                </span>
              </div>
            </button>
          </div>
        </div>

        {/* ── Step 2: Exchange Mode ─────────────────────────────────────── */}
        <div className="bg-white p-6 rounded-3xl shadow-card border border-gray-100 space-y-4">
          <label className="text-sm font-bold text-gray-900">
            2. Choose Exchange Mode & Visibility
          </label>

          {formData.listingType === 'item' ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { id: 'give', label: '🎁 Give Away', sub: 'Free permanent transfer' },
                { id: 'lend', label: '🤝 Lend', sub: 'Free temporary loan' },
                { id: 'rent', label: '⏱️ Rent Out', sub: 'Paid temporary rental' },
                { id: 'sell', label: '🏷️ Sell', sub: 'Transfer for price' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleModeChange(m.id)}
                  className={`p-3 rounded-2xl border text-left transition-all ${
                    formData.exchangeMode === m.id
                      ? 'border-primary-500 bg-primary-50/50 ring-2 ring-primary-500/20'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <span className="text-sm font-semibold text-gray-900 block">{m.label}</span>
                  <span className="text-[11px] text-gray-500">{m.sub}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() =>
                  setFormData((p) => ({
                    ...p,
                    exchangeMode: 'service',
                    isFree: false,
                    priceUnit: 'per_hour',
                  }))
                }
                className={`p-4 rounded-2xl border text-left transition-all ${
                  !formData.isFree
                    ? 'border-primary-500 bg-primary-50/50 ring-2 ring-primary-500/20'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <span className="text-sm font-semibold text-gray-900 block">🛠️ Paid Service</span>
                <span className="text-xs text-gray-500">
                  Charge fixed, hourly, per-session, or negotiable rate
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setFormData((p) => ({
                    ...p,
                    exchangeMode: 'service',
                    isFree: true,
                    priceAmount: '',
                    priceUnit: 'flat',
                  }))
                }
                className={`p-4 rounded-2xl border text-left transition-all ${
                  formData.isFree
                    ? 'border-primary-500 bg-primary-50/50 ring-2 ring-primary-500/20'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <span className="text-sm font-semibold text-gray-900 block">
                  🤝 Free Community Service
                </span>
                <span className="text-xs text-gray-500">
                  Offer free peer tutoring, mentoring, or local help
                </span>
              </button>
            </div>
          )}

          {/* Visibility selector */}
          <div className="pt-2 border-t border-gray-100 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-semibold text-gray-700">Listing Visibility:</span>
              <div className="flex items-center space-x-2">
                {[
                  { id: 'public', label: 'Public Nearby' },
                  { id: 'community_only', label: 'Community Members Only' },
                ].map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() =>
                      setFormData((p) => ({
                        ...p,
                        visibility: v.id,
                        community: v.id === 'public' ? '' : p.community,
                      }))
                    }
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium border ${
                      formData.visibility === v.id
                        ? 'bg-gray-900 text-white border-gray-900'
                        : 'bg-gray-50 text-gray-600 border-gray-200'
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>

            {formData.visibility === 'community_only' && (
              <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="text-xs text-emerald-900">
                  <span className="font-semibold">Scope to a joined circle:</span>{' '}
                  {myCommunities.length === 0 ? (
                    <span>
                      You haven&apos;t joined any circles yet.{' '}
                      <Link to="/communities" className="underline font-semibold">
                        Browse Communities
                      </Link>{' '}
                      (defaults to city members only).
                    </span>
                  ) : (
                    <span>Only active members of the selected circle will see this listing.</span>
                  )}
                </div>
                {myCommunities.length > 0 && (
                  <select
                    value={formData.community}
                    onChange={(e) => setFormData((p) => ({ ...p, community: e.target.value }))}
                    className="px-3 py-1.5 text-xs font-semibold border border-emerald-300 rounded-lg bg-white text-gray-800"
                  >
                    <option value="">All Members in My City</option>
                    {myCommunities.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name} ({c.type})
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ── Step 3: Core Details & Mode-Specific Terms ────────────────── */}
        <div className="bg-white p-6 rounded-3xl shadow-card border border-gray-100 space-y-5">
          <label className="text-sm font-bold text-gray-900">
            3. Details & Mode-Specific Terms
          </label>

          <div>
            <label className="label">Title *</label>
            <input
              type="text"
              name="title"
              required
              minLength={3}
              value={formData.title}
              onChange={handleChange}
              placeholder={
                formData.listingType === 'item'
                  ? 'e.g. Bosch Cordless Drill Set / Engineering Maths Textbook'
                  : 'e.g. Python & DSA Tutoring / Home Electrical Troubleshooting'
              }
              className="input"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Category *</label>
              <select
                name="category"
                value={formData.category}
                onChange={handleChange}
                className="input"
              >
                {filteredCategories.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {formData.listingType === 'item' && (
              <div>
                <label className="label">Item Condition *</label>
                <select
                  name="condition"
                  value={formData.condition}
                  onChange={handleChange}
                  className="input"
                >
                  <option value="new">Brand New</option>
                  <option value="like_new">Like New (Mint)</option>
                  <option value="good">Good (Normal wear)</option>
                  <option value="fair">Fair (Usable)</option>
                  <option value="poor">Heavily Used</option>
                </select>
              </div>
            )}
          </div>

          {/* ── MODE-SPECIFIC SECTIONS ───────────────────────────────────── */}

          {/* A. SELL DETAILS */}
          {formData.exchangeMode === 'sell' && (
            <div className="p-4 bg-blue-50/50 rounded-2xl border border-blue-100 space-y-4">
              <h4 className="text-xs font-bold text-blue-900 uppercase tracking-wider">
                Sale Pricing & Item Details
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Selling Price (₹ INR) *</label>
                  <input
                    type="number"
                    name="priceAmount"
                    required
                    min={1}
                    value={formData.priceAmount}
                    onChange={handleChange}
                    placeholder="e.g. 1500"
                    className="input"
                  />
                </div>
                <div>
                  <label className="label">How old is the item?</label>
                  <input
                    type="text"
                    name="itemAge"
                    value={formData.itemAge}
                    onChange={handleChange}
                    placeholder="e.g. 6 months old, barely used"
                    className="input"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-6 text-xs font-medium text-gray-700">
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    name="isNegotiable"
                    checked={formData.isNegotiable}
                    onChange={handleChange}
                    className="rounded text-primary-600"
                  />
                  <span>Price is Negotiable (Buyers can make an offer)</span>
                </label>

                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    name="hasBillOrWarranty"
                    checked={formData.hasBillOrWarranty}
                    onChange={handleChange}
                    className="rounded text-primary-600"
                  />
                  <span>Original Bill / Warranty / Box included</span>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="font-semibold text-gray-700">Accepted Payment at Meetup:</span>
                {['upi', 'cash'].map((m) => (
                  <label key={m} className="flex items-center space-x-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.paymentMethods.includes(m)}
                      onChange={() => togglePaymentMethod(m)}
                      className="rounded text-primary-600"
                    />
                    <span className="uppercase font-semibold">{m}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* B. RENT / LEND DETAILS */}
          {['rent', 'lend'].includes(formData.exchangeMode) && (
            <div className="p-4 bg-amber-50/50 rounded-2xl border border-amber-100 space-y-4">
              <h4 className="text-xs font-bold text-amber-900 uppercase tracking-wider">
                {formData.exchangeMode === 'rent'
                  ? 'Rental Rate, Duration & Deposit Terms'
                  : 'Free Lending Duration & Care Terms'}
              </h4>

              {formData.exchangeMode === 'rent' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="label">Rental Fee (₹ INR) *</label>
                    <input
                      type="number"
                      name="priceAmount"
                      required
                      min={1}
                      value={formData.priceAmount}
                      onChange={handleChange}
                      placeholder="e.g. 150"
                      className="input"
                    />
                  </div>
                  <div>
                    <label className="label">Billing Period *</label>
                    <select
                      name="priceUnit"
                      value={formData.priceUnit}
                      onChange={handleChange}
                      className="input"
                    >
                      <option value="per_hour">Per Hour</option>
                      <option value="per_day">Per Day</option>
                      <option value="per_week">Per Week</option>
                    </select>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="label">Min Duration</label>
                  <input
                    type="number"
                    name="minDuration"
                    min={1}
                    value={formData.minDuration}
                    onChange={handleChange}
                    className="input"
                  />
                </div>
                <div>
                  <label className="label">Max Duration</label>
                  <input
                    type="number"
                    name="maxDuration"
                    min={1}
                    value={formData.maxDuration}
                    onChange={handleChange}
                    className="input"
                  />
                </div>
                <div>
                  <label className="label">Duration Unit</label>
                  <select
                    name="durationUnit"
                    value={formData.durationUnit}
                    onChange={handleChange}
                    disabled={formData.exchangeMode === 'rent'}
                    className="input disabled:bg-gray-100"
                  >
                    <option value="hours">Hours</option>
                    <option value="days">Days</option>
                    <option value="weeks">Weeks</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="label">Available From (Optional)</label>
                  <input
                    type="date"
                    name="availableFrom"
                    value={formData.availableFrom}
                    onChange={handleChange}
                    className="input"
                  />
                </div>
                <div>
                  <label className="label">Available Until (Optional)</label>
                  <input
                    type="date"
                    name="availableUntil"
                    value={formData.availableUntil}
                    onChange={handleChange}
                    className="input"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="flex items-center space-x-2 text-xs font-semibold text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    name="depositRequired"
                    checked={formData.depositRequired}
                    onChange={handleChange}
                    className="rounded text-primary-600"
                  />
                  <span>Require Refundable Security Deposit at Handover</span>
                </label>

                {formData.depositRequired && (
                  <input
                    type="number"
                    name="depositAmount"
                    min={1}
                    required
                    value={formData.depositAmount}
                    onChange={handleChange}
                    placeholder="Refundable deposit amount in ₹ (e.g. 500)"
                    className="input"
                  />
                )}
              </div>

              <div>
                <label className="label">Care & Return Rules (Optional)</label>
                <input
                  type="text"
                  name="lendingTermsText"
                  value={formData.lendingTermsText}
                  onChange={handleChange}
                  placeholder="e.g. Handle carefully, return clean; college ID verification at handover"
                  className="input"
                />
              </div>
            </div>
          )}

          {/* C. SERVICE DETAILS */}
          {formData.listingType === 'service' && (
            <div className="p-4 bg-purple-50/50 rounded-2xl border border-purple-100 space-y-4">
              <h4 className="text-xs font-bold text-purple-900 uppercase tracking-wider">
                Service Availability, Pricing & Delivery Mode
              </h4>

              {!formData.isFree && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="label">Service Fee (₹ INR) *</label>
                    <input
                      type="number"
                      name="priceAmount"
                      required
                      min={1}
                      value={formData.priceAmount}
                      onChange={handleChange}
                      placeholder="e.g. 300"
                      className="input"
                    />
                  </div>
                  <div>
                    <label className="label">Pricing Structure</label>
                    <select
                      name="priceUnit"
                      value={formData.priceUnit}
                      onChange={handleChange}
                      className="input"
                    >
                      <option value="per_hour">Per Hour</option>
                      <option value="per_session">Per Session</option>
                      <option value="flat">Fixed Total Fee</option>
                      <option value="negotiable">Negotiable</option>
                    </select>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Service Mode *</label>
                  <select
                    name="deliveryMode"
                    value={formData.deliveryMode}
                    onChange={handleChange}
                    className="input"
                  >
                    <option value="in_person">In-Person (Offline)</option>
                    <option value="online">Online / Remote</option>
                    <option value="both">Both Online & In-Person</option>
                  </select>
                </div>
                <div>
                  <label className="label">Service Radius (km)</label>
                  <input
                    type="number"
                    name="serviceAreaKm"
                    min={1}
                    max={100}
                    value={formData.serviceAreaKm}
                    onChange={handleChange}
                    className="input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Working Days</label>
                  <input
                    type="text"
                    name="workingDays"
                    value={formData.workingDays}
                    onChange={handleChange}
                    placeholder="e.g. Mon - Sat / Weekends"
                    className="input"
                  />
                </div>
                <div>
                  <label className="label">Working Hours</label>
                  <input
                    type="text"
                    name="workingHours"
                    value={formData.workingHours}
                    onChange={handleChange}
                    placeholder="e.g. 5:00 PM - 8:30 PM"
                    className="input"
                  />
                </div>
              </div>

              <div>
                <label className="label">Experience / Portfolio Link (Optional)</label>
                <input
                  type="text"
                  name="experienceNote"
                  value={formData.experienceNote}
                  onChange={handleChange}
                  placeholder="e.g. 3+ years tutoring JEE/B.Tech students; portfolio link..."
                  className="input"
                />
              </div>
            </div>
          )}

          {/* Description & Pickup Instructions */}
          <div>
            <label className="label">Detailed Description * (min. 10 characters)</label>
            <textarea
              name="description"
              rows={4}
              required
              minLength={10}
              value={formData.description}
              onChange={handleChange}
              placeholder="Describe exact specs, included accessories, condition notes, or what is covered..."
              className="input"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Pickup / Meetup Instructions</label>
              <input
                type="text"
                name="pickupInstructions"
                value={formData.pickupInstructions}
                onChange={handleChange}
                placeholder="e.g. Collect near Main Gate after 5 PM"
                className="input"
              />
            </div>
            <div>
              <label className="label">Search Tags (comma-separated)</label>
              <input
                type="text"
                name="tagsInput"
                value={formData.tagsInput}
                onChange={handleChange}
                placeholder="e.g. textbook, gate, dsa, java"
                className="input"
              />
            </div>
          </div>
        </div>

        {/* ── Step 4: Photos & Location ─────────────────────────────────── */}
        <div className="bg-white p-6 rounded-3xl shadow-card border border-gray-100 space-y-5">
          <label className="text-sm font-bold text-gray-900">
            4. Real Photos & Neighbourhood Location
          </label>

          {/* Upload files */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <label className="btn-secondary text-xs cursor-pointer flex items-center space-x-2">
                <Upload className="w-4 h-4 text-primary-600" />
                <span>{isUploading ? 'Uploading...' : 'Upload Photos from Device'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  multiple
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
              <span className="text-xs text-gray-400">Up to 6 photos (JPG, PNG, WebP, max 5MB)</span>
            </div>

            {/* Or paste image URL */}
            <div className="flex gap-2">
              <input
                type="url"
                name="imageUrlInput"
                value={formData.imageUrlInput}
                onChange={handleChange}
                placeholder="Or paste an image URL (https://...)"
                className="input text-sm"
              />
              <button
                type="button"
                onClick={handleAddImageUrl}
                className="btn-secondary text-xs whitespace-nowrap"
              >
                Add URL
              </button>
            </div>

            {formData.uploadedImages.length > 0 && (
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 pt-2">
                {formData.uploadedImages.map((img, idx) => (
                  <div
                    key={idx}
                    className="relative aspect-square rounded-xl overflow-hidden border border-gray-200 bg-gray-50"
                  >
                    <img
                      src={getAssetUrl(img.url)}
                      alt={`Upload ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => removeImage(idx)}
                      className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Location */}
          <div className="pt-2 border-t border-gray-100">
            <div className="flex items-center justify-between mb-2">
              <label className="label mb-0">Pickup Area *</label>
              <button
                type="button"
                onClick={handleDetectGPS}
                disabled={isLocating}
                className="text-xs text-primary-600 hover:text-primary-700 font-semibold flex items-center space-x-1"
              >
                <Crosshair className="w-3.5 h-3.5" />
                <span>{isLocating ? 'Detecting...' : 'Sync GPS Coordinates'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                name="city"
                value={formData.city}
                onChange={handleChange}
                placeholder="City (e.g. Bengaluru, Jaipur, Mumbai)"
                className="input"
              />
              <input
                type="text"
                required
                name="neighbourhood"
                value={formData.neighbourhood}
                onChange={handleChange}
                placeholder="Neighbourhood / Area"
                className="input"
              />
            </div>
            {gpsStatus && (
              <p className="text-[11px] font-medium text-primary-700 bg-primary-50 px-2.5 py-1 rounded-lg inline-block mt-2">
                📍 {gpsStatus}
              </p>
            )}
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={isSubmitting || !isVerified}
            className="btn-primary text-base px-8 py-3 shadow-lg shadow-primary-500/20 disabled:opacity-60"
          >
            {isSubmitting
              ? isEditMode
                ? 'Saving Changes...'
                : 'Publishing Listing...'
              : isEditMode
              ? 'Save Changes'
              : 'Publish Listing'}
          </button>
        </div>
      </form>
    </div>
  );
}
