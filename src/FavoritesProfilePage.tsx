import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActiveProductSale } from './salePricingTypes';
import { CustomerUser, SavedSearchItem, UserSearchHistoryItem } from './userSessionTypes';
import { ConfirmActionModal } from './ConfirmActionModal';
import { openGoogleReviewPopup } from './googleReviewUtils';

export interface BuyerProfileInfo {
  fullName: string;
  phone: string;
  email: string;
  location: string;
  preferredPayment: 'cash' | 'financing' | 'installment';
  notes: string;
}

export const DEFAULT_BUYER_PROFILE: BuyerProfileInfo = {
  fullName: '',
  phone: '',
  email: '',
  location: '',
  preferredPayment: 'financing',
  notes: '',
};

export interface FavoriteVehicleItem {
  id: string;
  name: string;
  brand: string;
  category: string;
  vehicleType?: 'motor' | 'car';
  price: string;
  originalPrice?: string;
  activeSale?: ActiveProductSale | null;
  monthlyPrice: string;
  year?: string;
  mileage?: string;
  transmission?: string;
  image: string;
  badge?: string;
  statusTag?: string;
}

export interface UserBookingRecord {
  id: string;
  referenceCode: string;
  vehicleId: string;
  vehicleName: string;
  vehicleImage: string;
  branch: string;
  preferredDate: string;
  preferredTime: string;
  purpose: string;
  notes: string;
  status: 'CONFIRMED' | 'PENDING' | 'CANCELLED' | 'COMPLETED' | string;
  createdAt: string;
}

export interface UserReviewHistoryRecord {
  id: string;
  reviewerName: string;
  vehicleId: string;
  vehicleName: string;
  rating: number;
  headline: string;
  comment: string;
  createdAt: string;
}

export interface ShowroomProfileSummary {
  siteName: string;
  tagline: string;
  logoUrl: string;
  phone: string;
  email: string;
  addressLine: string;
  facebookUrl: string;
  googleReviewUrl?: string;
}

interface FavoritesProfilePageProps {
  savedVehicles: FavoriteVehicleItem[];
  buyerProfile: BuyerProfileInfo;
  siteProfile: ShowroomProfileSummary;
  currentUser?: CustomerUser | null;
  userCsrfToken?: string;
  allShowroomVehicles?: Array<{ id: string; name: string; image: string }>;
  localSubmittedReviews?: UserReviewHistoryRecord[];
  onDeleteLocalReview?: (reviewId: string) => void;
  onOpenReviewsPage?: () => void;
  recentSearches?: UserSearchHistoryItem[];
  savedSearches?: SavedSearchItem[];
  onOpenAuthModal?: (mode: 'login' | 'register') => void;
  onLogout?: () => void;
  onDeleteAccount?: () => Promise<void>;
  onRunSearchQuery?: (query: string) => void;
  onRunSavedSearch?: (saved: SavedSearchItem) => void;
  onDeleteSavedSearch?: (id: string) => void;
  onRemoveRecentSearch?: (item: UserSearchHistoryItem) => void;
  onClearRecentSearches?: () => void;
  onSaveBuyerProfile: (next: BuyerProfileInfo) => void;
  onToggleFavorite: (id: string) => void;
  onClearFavorites: () => void;
  onViewVehicle: (id: string) => void;
  onBrowseCatalog: (category: 'all' | 'motors' | 'cars') => void;
  onBackHome: () => void;
  onBookViewing: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function formatMemberSince(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export const FavoritesProfilePage: React.FC<FavoritesProfilePageProps> = ({
  savedVehicles,
  buyerProfile,
  siteProfile,
  currentUser = null,
  userCsrfToken = '',
  allShowroomVehicles = [],
  localSubmittedReviews = [],
  onDeleteLocalReview,
  onOpenReviewsPage,
  recentSearches = [],
  savedSearches = [],
  onOpenAuthModal,
  onLogout,
  onDeleteAccount,
  onRunSearchQuery,
  onRunSavedSearch,
  onDeleteSavedSearch,
  onRemoveRecentSearch,
  onClearRecentSearches,
  onSaveBuyerProfile,
  onToggleFavorite,
  onClearFavorites,
  onViewVehicle,
  onBrowseCatalog,
  onBackHome: _onBackHome,
  onBookViewing,
}) => {
  const resolvedProfile = useMemo<BuyerProfileInfo>(
    () => ({
      fullName: (buyerProfile.fullName || currentUser?.fullName || '').trim(),
      phone: (buyerProfile.phone || currentUser?.phone || '').trim(),
      email: (buyerProfile.email || currentUser?.email || '').trim(),
      location: (buyerProfile.location || currentUser?.location || '').trim(),
      preferredPayment: buyerProfile.preferredPayment || currentUser?.preferredPayment || 'financing',
      notes: (buyerProfile.notes || currentUser?.notes || '').trim(),
    }),
    [buyerProfile, currentUser]
  );

  const [isEditingProfile, setIsEditingProfile] = useState<boolean>(false);
  const [draftProfile, setDraftProfile] = useState<BuyerProfileInfo>(resolvedProfile);
  const [savedNotice, setSavedNotice] = useState<boolean>(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState<boolean>(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState<boolean>(false);
  const [settingsMenuOpen, setSettingsMenuOpen] = useState<boolean>(false);
  const settingsMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!settingsMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (settingsMenuRef.current && !settingsMenuRef.current.contains(e.target as Node)) {
        setSettingsMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSettingsMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [settingsMenuOpen]);
  const [typeFilter, setTypeFilter] = useState<'all' | 'cars' | 'motors'>('all');
  const [savedSearchQuery, setSavedSearchQuery] = useState<string>('');

  // Account Activity Tabs: Saved Vehicles | Booking History | Review History
  const [activeAccountTab, setActiveAccountTab] = useState<'saved' | 'bookings' | 'reviews'>('saved');
  const [bookings, setBookings] = useState<UserBookingRecord[]>(() => {
    try {
      const raw = localStorage.getItem('jmc_guest_bookings');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as UserBookingRecord[];
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  });
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [showNewBookingForm, setShowNewBookingForm] = useState(false);
  const [bookingVehicleId, setBookingVehicleId] = useState('');
  const [bookingBranch, setBookingBranch] = useState('Toril, Davao City');
  const [bookingDate, setBookingDate] = useState(() => {
    const tomorrow = new Date(Date.now() + 86400000);
    return tomorrow.toISOString().slice(0, 10);
  });
  const [bookingTime, setBookingTime] = useState('Morning (9:00 AM - 12:00 PM)');
  const [bookingPurpose, setBookingPurpose] = useState('Unit Viewing & Inspection');
  const [bookingNotes, setBookingNotes] = useState('');
  const [submittingBooking, setSubmittingBooking] = useState(false);
  const [bookingMessage, setBookingMessage] = useState('');

  const [serverReviews, setServerReviews] = useState<UserReviewHistoryRecord[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);

  // Load persisted bookings & reviews from backend when signed in
  useEffect(() => {
    if (!currentUser) {
      setServerReviews([]);
      return;
    }
    let cancelled = false;
    setLoadingBookings(true);
    setLoadingReviews(true);

    (async () => {
      try {
        const [bkRes, revRes] = await Promise.all([
          fetch('/api/user/bookings', { credentials: 'same-origin', cache: 'no-store' }),
          fetch('/api/user/reviews', { credentials: 'same-origin', cache: 'no-store' }),
        ]);
        if (!cancelled && bkRes.ok) {
          const bkData = (await bkRes.json()) as { bookings?: UserBookingRecord[] };
          if (Array.isArray(bkData.bookings)) setBookings(bkData.bookings);
        }
        if (!cancelled && revRes.ok) {
          const revData = (await revRes.json()) as { reviews?: UserReviewHistoryRecord[] };
          if (Array.isArray(revData.reviews)) setServerReviews(revData.reviews);
        }
      } catch {
        // Ignore network errors
      } finally {
        if (!cancelled) {
          setLoadingBookings(false);
          setLoadingReviews(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [currentUser]);

  const combinedReviewHistory = useMemo(() => {
    const map = new Map<string, UserReviewHistoryRecord>();
    for (const r of serverReviews) map.set(r.id, r);
    for (const r of localSubmittedReviews) {
      if (!map.has(r.id)) map.set(r.id, r);
    }
    return Array.from(map.values()).sort(
      (a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0)
    );
  }, [serverReviews, localSubmittedReviews]);

  const handleCreateBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingDate) return;
    setSubmittingBooking(true);
    setBookingMessage('');

    const matchedVehicle =
      savedVehicles.find((v) => v.id === bookingVehicleId) ||
      allShowroomVehicles.find((v) => v.id === bookingVehicleId);
    const vehicleName = matchedVehicle ? matchedVehicle.name : 'General Showroom Visit';
    const vehicleImage = matchedVehicle ? matchedVehicle.image : '';

    try {
      if (currentUser) {
        const res = await fetch('/api/user/bookings', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Token': userCsrfToken,
          },
          credentials: 'same-origin',
          body: JSON.stringify({
            vehicleId: bookingVehicleId,
            vehicleName,
            vehicleImage,
            branch: bookingBranch,
            preferredDate: bookingDate,
            preferredTime: bookingTime,
            purpose: bookingPurpose,
            notes: bookingNotes.trim(),
          }),
        });
        const data = (await res.json()) as { booking?: UserBookingRecord; error?: string };
        if (!res.ok || !data.booking) {
          throw new Error(data.error || 'Could not save booking.');
        }
        setBookings((prev) => [data.booking!, ...prev]);
        setBookingMessage(`Booking ${data.booking.referenceCode} confirmed!`);
      } else {
        const localBooking: UserBookingRecord = {
          id: `bk-local-${Date.now()}`,
          referenceCode: `JMC-BK-${String(Date.now()).slice(-6)}`,
          vehicleId: bookingVehicleId,
          vehicleName,
          vehicleImage,
          branch: bookingBranch,
          preferredDate: bookingDate,
          preferredTime: bookingTime,
          purpose: bookingPurpose,
          notes: bookingNotes.trim(),
          status: 'CONFIRMED',
          createdAt: new Date().toISOString(),
        };
        setBookings((prev) => {
          const next = [localBooking, ...prev];
          try {
            localStorage.setItem('jmc_guest_bookings', JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
        setBookingMessage(`Booking ${localBooking.referenceCode} saved on this device!`);
      }
      setBookingNotes('');
      setShowNewBookingForm(false);
    } catch (err) {
      setBookingMessage(err instanceof Error ? err.message : 'Failed to create booking.');
    } finally {
      setSubmittingBooking(false);
    }
  };

  const handleCancelBooking = async (bookingId: string) => {
    if (currentUser) {
      try {
        await fetch(`/api/user/bookings/${encodeURIComponent(bookingId)}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Token': userCsrfToken,
          },
          credentials: 'same-origin',
          body: JSON.stringify({ status: 'CANCELLED' }),
        });
      } catch {
        // ignore
      }
    }
    setBookings((prev) => {
      const next = prev.map((b) => (b.id === bookingId ? { ...b, status: 'CANCELLED' } : b));
      if (!currentUser) {
        try {
          localStorage.setItem('jmc_guest_bookings', JSON.stringify(next));
        } catch {
          // ignore
        }
      }
      return next;
    });
  };

  const handleDeleteReview = async (reviewId: string) => {
    if (currentUser) {
      try {
        await fetch(`/api/user/reviews/${encodeURIComponent(reviewId)}`, {
          method: 'DELETE',
          headers: { 'X-CSRF-Token': userCsrfToken },
          credentials: 'same-origin',
        });
      } catch {
        // ignore
      }
      setServerReviews((prev) => prev.filter((r) => r.id !== reviewId));
    }
    onDeleteLocalReview?.(reviewId);
  };

  useEffect(() => {
    if (!isEditingProfile) {
      setDraftProfile(resolvedProfile);
    }
  }, [resolvedProfile, isEditingProfile]);

  const isCarVehicle = (v: FavoriteVehicleItem) =>
    v.vehicleType === 'car' ||
    v.category.toLowerCase().includes('car') ||
    v.category.toLowerCase().includes('4x4');

  const carsCount = useMemo(
    () => savedVehicles.filter((v) => isCarVehicle(v)).length,
    [savedVehicles]
  );
  const motorsCount = savedVehicles.length - carsCount;

  const filteredVehicles = useMemo(() => {
    const q = savedSearchQuery.trim().toLowerCase();
    return savedVehicles.filter((v) => {
      if (typeFilter === 'cars' && !isCarVehicle(v)) return false;
      if (typeFilter === 'motors' && isCarVehicle(v)) return false;
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        v.brand.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q) ||
        v.price.toLowerCase().includes(q)
      );
    });
  }, [savedVehicles, typeFilter, savedSearchQuery]);

  const displayName =
    resolvedProfile.fullName ||
    (currentUser?.email ? currentUser.email.split('@')[0] : 'GUEST RIDER');
  const avatarInitials = getInitials(
    resolvedProfile.fullName || (currentUser?.email ? currentUser.email.split('@')[0] : '')
  );
  const memberSince = formatMemberSince(currentUser?.createdAt);

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveBuyerProfile({
      fullName: draftProfile.fullName.trim(),
      phone: draftProfile.phone.trim(),
      email: draftProfile.email.trim(),
      location: draftProfile.location.trim(),
      preferredPayment: draftProfile.preferredPayment,
      notes: draftProfile.notes.trim(),
    });
    setIsEditingProfile(false);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2600);
  };

  const hasDealershipDetails = Boolean(
    siteProfile.siteName || siteProfile.addressLine || siteProfile.phone || siteProfile.email
  );
  const hasSearchActivity = savedSearches.length > 0 || recentSearches.length > 0;

  return (
    <main className="w-full min-h-[70vh] bg-[#F7F7F8] text-[#111111] pb-16">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-6 sm:pt-8 space-y-6">
        {/* TOP FULL-WIDTH SECTION: PROFILE INFO */}
        <section className="bg-[#FFFFFF] border-2 border-[#111111] shadow-[4px_4px_0px_#111111]">
          {/* Header Bar */}
          <div className="bg-[#111111] text-white px-4 sm:px-5 py-3 flex items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 min-w-0">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-primary-container">
                  person
                </span>
                <h1 className="font-anton text-[18px] sm:text-[20px] uppercase tracking-wide">
                  PROFILE INFO
                </h1>
              </div>

              {!currentUser && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-white/10 border border-white/20 text-[#D4D4D8] font-space text-[9px] font-extrabold uppercase tracking-wider">
                  GUEST MODE
                </span>
              )}

              {savedNotice && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-primary-container text-white font-space text-[9px] font-extrabold uppercase tracking-wider">
                  <span className="material-symbols-outlined text-[11px]">check</span>
                  SAVED
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!currentUser && onOpenAuthModal && (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenAuthModal('login')}
                    className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white font-space text-[10px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    SIGN IN
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAuthModal('register')}
                    className="px-3 py-1.5 bg-primary-container hover:bg-red-700 text-white font-space text-[10px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    CREATE ACCOUNT
                  </button>
                </>
              )}

              {/* Settings Gear Dropdown (Edit Profile, Sign Out, Delete Account) */}
              <div ref={settingsMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setSettingsMenuOpen((prev) => !prev)}
                  aria-label="Account settings"
                  aria-expanded={settingsMenuOpen}
                  aria-haspopup="menu"
                  title="Account Settings"
                  className={`w-9 h-9 flex items-center justify-center border transition-colors cursor-pointer ${
                    settingsMenuOpen
                      ? 'bg-primary-container text-white border-primary-container'
                      : 'bg-white/10 hover:bg-primary-container text-white border-white/20 hover:border-primary-container'
                  }`}
                >
                  <span className="material-symbols-outlined text-[20px]">settings</span>
                </button>

                {settingsMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-52 bg-[#FFFFFF] text-[#111111] border-2 border-[#111111] shadow-[6px_6px_0px_#111111] z-40 py-1"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setDraftProfile(resolvedProfile);
                        setIsEditingProfile((prev) => !prev);
                        setSettingsMenuOpen(false);
                      }}
                      className="w-full px-3.5 py-2.5 text-left hover:bg-[#F4F4F5] flex items-center gap-2.5 font-space text-[11px] font-bold uppercase tracking-wider text-[#111111] transition-colors cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px] text-[#52525B]">
                        {isEditingProfile ? 'close' : 'edit'}
                      </span>
                      <span>{isEditingProfile ? 'Cancel Edit' : 'Edit Profile'}</span>
                    </button>

                    {currentUser && onLogout && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setSettingsMenuOpen(false);
                          onLogout();
                        }}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-[#F4F4F5] flex items-center gap-2.5 font-space text-[11px] font-bold uppercase tracking-wider text-[#111111] transition-colors cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[18px] text-[#52525B]">
                          logout
                        </span>
                        <span>Sign Out</span>
                      </button>
                    )}

                    {currentUser && onDeleteAccount && (
                      <>
                        <div className="my-1 border-t border-[#E5E7EB]" />
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setSettingsMenuOpen(false);
                            setConfirmDeleteAccount(true);
                          }}
                          className="w-full px-3.5 py-2.5 text-left hover:bg-red-50 flex items-center gap-2.5 font-space text-[11px] font-bold uppercase tracking-wider text-primary-container transition-colors cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[18px] text-primary-container">
                            delete_forever
                          </span>
                          <span>Delete Account</span>
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Profile Body */}
          <div className="p-4 sm:p-6">
            {isEditingProfile ? (
              <form onSubmit={handleProfileSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="block font-space text-[10px] font-bold text-[#6B7280] uppercase mb-1">
                      FULL NAME
                    </label>
                    <input
                      type="text"
                      value={draftProfile.fullName}
                      onChange={(e) =>
                        setDraftProfile((prev) => ({ ...prev, fullName: e.target.value }))
                      }
                      placeholder="Enter your full name"
                      className="w-full h-10 px-3 bg-[#F9FAFB] border border-[#D4D4D8] font-hanken text-[13px] text-[#111111] focus:outline-none focus:border-[#111111]"
                    />
                  </div>

                  <div>
                    <label className="block font-space text-[10px] font-bold text-[#6B7280] uppercase mb-1">
                      PHONE / VIBER
                    </label>
                    <input
                      type="tel"
                      value={draftProfile.phone}
                      onChange={(e) =>
                        setDraftProfile((prev) => ({ ...prev, phone: e.target.value }))
                      }
                      placeholder="Enter phone or Viber number"
                      className="w-full h-10 px-3 bg-[#F9FAFB] border border-[#D4D4D8] font-hanken text-[13px] text-[#111111] focus:outline-none focus:border-[#111111]"
                    />
                  </div>

                  <div>
                    <label className="block font-space text-[10px] font-bold text-[#6B7280] uppercase mb-1">
                      EMAIL ADDRESS
                    </label>
                    <input
                      type="email"
                      value={draftProfile.email}
                      onChange={(e) =>
                        setDraftProfile((prev) => ({ ...prev, email: e.target.value }))
                      }
                      disabled={Boolean(currentUser)}
                      placeholder="Enter your email address"
                      className="w-full h-10 px-3 bg-[#F9FAFB] border border-[#D4D4D8] font-hanken text-[13px] text-[#111111] disabled:opacity-65 disabled:cursor-not-allowed focus:outline-none focus:border-[#111111]"
                    />
                  </div>

                  <div>
                    <label className="block font-space text-[10px] font-bold text-[#6B7280] uppercase mb-1">
                      CITY / ADDRESS
                    </label>
                    <input
                      type="text"
                      value={draftProfile.location}
                      onChange={(e) =>
                        setDraftProfile((prev) => ({ ...prev, location: e.target.value }))
                      }
                      placeholder="Enter your city or address"
                      className="w-full h-10 px-3 bg-[#F9FAFB] border border-[#D4D4D8] font-hanken text-[13px] text-[#111111] focus:outline-none focus:border-[#111111]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block font-space text-[10px] font-bold text-[#6B7280] uppercase mb-1">
                      BUYER NOTES / PREFERRED UNIT
                    </label>
                    <input
                      type="text"
                      value={draftProfile.notes}
                      onChange={(e) =>
                        setDraftProfile((prev) => ({ ...prev, notes: e.target.value }))
                      }
                      placeholder="Add preferred unit, budget, or inquiry notes"
                      className="w-full h-10 px-3 bg-[#F9FAFB] border border-[#D4D4D8] font-hanken text-[13px] text-[#111111] focus:outline-none focus:border-[#111111]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-[#E5E7EB]">
                  <button
                    type="button"
                    onClick={() => {
                      setDraftProfile(resolvedProfile);
                      setIsEditingProfile(false);
                    }}
                    className="min-h-[40px] px-4 bg-[#FFFFFF] border border-[#D4D4D8] hover:border-[#111111] text-[#111111] font-space text-[10.5px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    CANCEL
                  </button>
                  <button
                    type="submit"
                    className="min-h-[40px] px-6 bg-primary-container hover:bg-[#111111] text-white font-space text-[10.5px] font-extrabold uppercase tracking-widest transition-colors cursor-pointer"
                  >
                    SAVE PROFILE INFO
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-4">
                {/* Main Top Horizontal Grid: Identity | Details | Live Stats & CTA */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
                  {/* Identity */}
                  <div className="lg:col-span-4 flex items-center gap-4 min-w-0">
                    <div className="w-16 h-16 bg-[#111111] text-white border-2 border-primary-container flex items-center justify-center font-anton text-[24px] tracking-wider shrink-0">
                      {avatarInitials ? (
                        avatarInitials
                      ) : (
                        <span className="material-symbols-outlined text-[30px] text-white">
                          person
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h2 className="font-anton text-[22px] sm:text-[24px] uppercase leading-tight text-[#111111] truncate">
                        {displayName}
                      </h2>
                      <p className="font-space text-[10.5px] font-bold uppercase tracking-wider text-[#6B7280] truncate mt-0.5">
                        {resolvedProfile.location || 'LOCATION NOT SET'}
                      </p>
                      {currentUser && (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-[11px] font-hanken text-[#71717A]">
                          {memberSince && <span>Member since {memberSince}</span>}
                          {currentUser.authProvider && (
                            <span className="uppercase font-space text-[9.5px] font-bold text-[#52525B]">
                              via {currentUser.authProvider}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Contact Details */}
                  <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-4 lg:border-x lg:border-[#E5E7EB] lg:px-5">
                    <div className="min-w-0">
                      <span className="flex items-center gap-1 font-space text-[9.5px] font-bold uppercase text-[#9CA3AF]">
                        <span className="material-symbols-outlined text-[14px]">call</span>
                        PHONE / VIBER
                      </span>
                      <p className="font-hanken text-[13px] font-semibold text-[#111111] truncate mt-0.5">
                        {resolvedProfile.phone || 'Not set'}
                      </p>
                    </div>

                    <div className="min-w-0">
                      <span className="flex items-center gap-1 font-space text-[9.5px] font-bold uppercase text-[#9CA3AF]">
                        <span className="material-symbols-outlined text-[14px]">mail</span>
                        EMAIL
                      </span>
                      <p className="font-hanken text-[13px] font-semibold text-[#111111] truncate mt-0.5" title={resolvedProfile.email || undefined}>
                        {resolvedProfile.email || 'Not set'}
                      </p>
                    </div>
                  </div>

                  {/* Live Activity Counters + Book Viewing Action */}
                  <div className="lg:col-span-3 flex flex-col gap-2.5">
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="bg-[#F9FAFB] border border-[#E5E7EB] py-1.5 px-2">
                        <span className="block font-anton text-[18px] leading-none text-[#111111]">
                          {savedVehicles.length}
                        </span>
                        <span className="block font-space text-[8.5px] font-bold uppercase text-[#71717A] mt-0.5">
                          SAVED
                        </span>
                      </div>
                      <div className="bg-[#F9FAFB] border border-[#E5E7EB] py-1.5 px-2">
                        <span className="block font-anton text-[18px] leading-none text-[#111111]">
                          {savedSearches.length}
                        </span>
                        <span className="block font-space text-[8.5px] font-bold uppercase text-[#71717A] mt-0.5">
                          ALERTS
                        </span>
                      </div>
                      <div className="bg-[#F9FAFB] border border-[#E5E7EB] py-1.5 px-2">
                        <span className="block font-anton text-[18px] leading-none text-[#111111]">
                          {recentSearches.length}
                        </span>
                        <span className="block font-space text-[8.5px] font-bold uppercase text-[#71717A] mt-0.5">
                          SEARCHES
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={onBookViewing}
                      className="w-full min-h-[38px] bg-[#111111] hover:bg-primary-container text-white font-space text-[10px] font-extrabold uppercase tracking-widest flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">calendar_month</span>
                      <span>BOOK SHOWROOM VIEWING</span>
                    </button>
                  </div>
                </div>

                {/* Buyer Notes Row (only when present) */}
                {resolvedProfile.notes && (
                  <div className="pt-3 border-t border-[#E5E7EB] flex items-start gap-2">
                    <span className="material-symbols-outlined text-[16px] text-[#6B7280] mt-0.5 shrink-0">
                      sticky_note_2
                    </span>
                    <div className="min-w-0">
                      <span className="font-space text-[9.5px] font-bold uppercase text-[#9CA3AF] mr-2">
                        BUYER NOTES:
                      </span>
                      <span className="font-hanken text-[13px] text-[#374151] whitespace-pre-line">
                        {resolvedProfile.notes}
                      </span>
                    </div>
                  </div>
                )}

                {/* Guest Sync Prompt Strip (only when not signed in) */}
                {!currentUser && onOpenAuthModal && (
                  <div className="px-3.5 py-2.5 bg-[#FFF5F5] border border-primary-container/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <p className="font-hanken text-[12.5px] text-[#27272A]">
                      Sign in or create a free account to sync your favorites, buyer profile, and saved searches across devices.
                    </p>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenAuthModal('login')}
                        className="px-3.5 py-1.5 bg-[#111111] hover:bg-primary-container text-white font-space text-[10px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer"
                      >
                        SIGN IN
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenAuthModal('register')}
                        className="px-3.5 py-1.5 bg-[#FFFFFF] border border-[#111111] hover:bg-[#111111] hover:text-white text-[#111111] font-space text-[10px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer"
                      >
                        CREATE ACCOUNT
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Confirm Delete Account Modal (Triggered from Settings Gear Dropdown) */}
        {currentUser && onDeleteAccount && (
          <ConfirmActionModal
            isOpen={confirmDeleteAccount}
            badge="PERMANENT ACCOUNT DELETION"
            title="DELETE YOUR ACCOUNT?"
            message={`This will permanently delete ${currentUser.email} along with all your saved vehicles, booking history, search history, and profile data. This action cannot be undone.`}
            itemPreview={{
              title: resolvedProfile.fullName || 'JMC CarMoto Member',
              subtitle: currentUser.email,
              badge: currentUser.authProvider === 'google' ? 'GOOGLE ACCOUNT' : 'EMAIL ACCOUNT',
            }}
            confirmLabel="DELETE ACCOUNT"
            variant="danger"
            isProcessing={isDeletingAccount}
            processingLabel="DELETING ACCOUNT..."
            onCancel={() => setConfirmDeleteAccount(false)}
            onConfirm={async () => {
              setIsDeletingAccount(true);
              try {
                await onDeleteAccount();
              } finally {
                setIsDeletingAccount(false);
                setConfirmDeleteAccount(false);
              }
            }}
          />
        )}

        {/* MIDDLE FULL-WIDTH SECTION: ACCOUNT ACTIVITY TABS (SAVED • BOOKING HISTORY • REVIEW HISTORY) */}
        <section className="space-y-4">
          {/* Primary 3-Tab Switcher Bar (Always 1 Horizontal Row on Mobile & Desktop) */}
          <div className="bg-[#FFFFFF] border-2 border-[#111111] p-1 sm:p-1.5 grid grid-cols-3 gap-1 sm:gap-1.5">
            {(
              [
                {
                  key: 'saved',
                  icon: 'favorite',
                  shortLabel: 'SAVED',
                  label: 'SAVED VEHICLES',
                  count: savedVehicles.length,
                },
                {
                  key: 'bookings',
                  icon: 'calendar_month',
                  shortLabel: 'BOOKINGS',
                  label: 'BOOKING HISTORY',
                  count: bookings.length,
                },
                {
                  key: 'reviews',
                  icon: 'rate_review',
                  shortLabel: 'REVIEWS',
                  label: 'REVIEW HISTORY',
                  count: combinedReviewHistory.length,
                },
              ] as const
            ).map((tab) => {
              const isActive = activeAccountTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveAccountTab(tab.key)}
                  className={`py-2.5 sm:py-3 px-1.5 sm:px-4 flex items-center justify-center gap-1 sm:gap-2 font-space text-[9.5px] sm:text-[11px] font-extrabold uppercase tracking-wide sm:tracking-wider transition-colors cursor-pointer min-w-0 ${
                    isActive
                      ? 'bg-[#111111] text-white'
                      : 'bg-[#F4F4F5] text-[#52525B] hover:bg-[#E4E4E7] hover:text-[#111111]'
                  }`}
                >
                  <span
                    className={`material-symbols-outlined text-[15px] sm:text-[17px] shrink-0 ${
                      isActive ? 'text-primary-container' : ''
                    }`}
                  >
                    {tab.icon}
                  </span>
                  <span className="sm:hidden truncate">{tab.shortLabel}</span>
                  <span className="hidden sm:inline truncate">{tab.label}</span>
                  <span
                    className={`px-1 sm:px-1.5 py-0.5 text-[9px] sm:text-[10px] font-bold tabular-nums shrink-0 ${
                      isActive ? 'bg-primary-container text-white' : 'bg-white text-[#111111]'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: SAVED VEHICLES */}
          {activeAccountTab === 'saved' && (
          <>
          {/* Compact Search Bar + Icon Filter & Sort Toolbar */}
          <div className="bg-[#FFFFFF] border border-[#E5E7EB] p-2.5 sm:p-3 flex flex-wrap sm:flex-nowrap items-center gap-2">
            {/* Search Saved Vehicles */}
            <div className="relative flex-1 min-w-[160px]">
              <span className="material-symbols-outlined text-[18px] text-[#71717A] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                search
              </span>
              <input
                type="text"
                value={savedSearchQuery}
                onChange={(e) => setSavedSearchQuery(e.target.value)}
                placeholder="Search saved vehicles..."
                aria-label="Search saved vehicles"
                className="w-full h-9 pl-9 pr-8 bg-[#F9FAFB] border border-[#D4D4D8] focus:border-[#111111] focus:bg-white focus:outline-none font-hanken text-[13px] text-[#111111] placeholder-[#71717A]"
              />
              {savedSearchQuery && (
                <button
                  type="button"
                  onClick={() => setSavedSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-[#111111] cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">close</span>
                </button>
              )}
            </div>

            {/* Icon Category Filters (Motors & Cars — tap active icon again to show all) */}
            <div className="flex items-center gap-1.5 shrink-0">
              {(
                [
                  {
                    key: 'motors',
                    icon: 'two_wheeler',
                    title: `Motorcycles (${motorsCount})`,
                    count: motorsCount,
                  },
                  {
                    key: 'cars',
                    icon: 'directions_car',
                    title: `Cars & 4x4 (${carsCount})`,
                    count: carsCount,
                  },
                ] as const
              ).map((tab) => {
                const isActive = typeFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setTypeFilter((prev) => (prev === tab.key ? 'all' : tab.key))}
                    title={tab.title}
                    aria-label={tab.title}
                    className={`relative h-9 px-2.5 flex items-center justify-center gap-1 border transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : 'bg-[#F9FAFB] text-[#52525B] border-[#D4D4D8] hover:border-[#111111] hover:text-[#111111]'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]">{tab.icon}</span>
                    <span
                      className={`font-space text-[9.5px] font-extrabold tabular-nums ${
                        isActive ? 'text-white/90' : 'text-[#71717A]'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}

              {savedVehicles.length > 0 && (
                <button
                  type="button"
                  onClick={onClearFavorites}
                  title="Clear all saved vehicles"
                  aria-label="Clear all saved vehicles"
                  className="h-9 w-9 bg-white hover:bg-primary-container text-primary-container hover:text-white border border-[#D4D4D8] hover:border-primary-container flex items-center justify-center transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">delete_sweep</span>
                </button>
              )}
            </div>
          </div>

          {/* Saved Vehicles Grid or Empty State */}
          {filteredVehicles.length === 0 ? (
            <div className="bg-[#FFFFFF] border-2 border-dashed border-[#D4D4D8] p-8 sm:p-12 text-center flex flex-col items-center justify-center">
              <div className="w-16 h-16 rounded-full bg-red-50 border border-red-200 flex items-center justify-center mb-4">
                <span className="material-symbols-outlined text-[32px] text-primary-container">
                  favorite_border
                </span>
              </div>
              <h3 className="font-anton text-[24px] sm:text-[28px] uppercase text-[#111111]">
                {savedVehicles.length === 0
                  ? 'NO FAVORITE VEHICLES YET'
                  : 'NO SAVED UNITS IN THIS CATEGORY'}
              </h3>
              <p className="font-hanken text-[13.5px] text-[#6B7280] max-w-md mt-1.5">
                {savedVehicles.length === 0
                  ? 'Tap the heart icon on any motorcycle, car, or 4x4 in our showroom to save it here for quick comparison.'
                  : 'Switch filter tabs above or browse our full inventory to save more vehicles.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5 mt-6">
                <button
                  type="button"
                  onClick={() => onBrowseCatalog('all')}
                  className="min-h-[42px] px-5 py-2.5 bg-primary-container hover:bg-[#111111] text-white font-space text-[11px] font-extrabold uppercase tracking-widest transition-colors cursor-pointer"
                >
                  BROWSE ALL VEHICLES →
                </button>
                <button
                  type="button"
                  onClick={() => onBrowseCatalog('motors')}
                  className="min-h-[42px] px-4 py-2.5 bg-white hover:bg-[#111111] text-[#111111] hover:text-white border border-[#111111] font-space text-[11px] font-extrabold uppercase tracking-widest transition-colors cursor-pointer"
                >
                  MOTORCYCLES
                </button>
                <button
                  type="button"
                  onClick={() => onBrowseCatalog('cars')}
                  className="min-h-[42px] px-4 py-2.5 bg-white hover:bg-[#111111] text-[#111111] hover:text-white border border-[#111111] font-space text-[11px] font-extrabold uppercase tracking-widest transition-colors cursor-pointer"
                >
                  CARS &amp; 4X4
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {filteredVehicles.map((vehicle) => (
                <article
                  key={vehicle.id}
                  className="bg-[#FFFFFF] border border-[#E5E7EB] hover:border-[#111111] transition-colors flex flex-col overflow-hidden group shadow-sm"
                >
                  {/* Card Top Row: Badge + Remove Heart */}
                  <div className="px-3.5 pt-3 pb-1.5 flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 bg-[#111111] text-white font-space text-[9px] font-extrabold uppercase tracking-wider truncate">
                      {vehicle.badge || vehicle.category}
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(vehicle.id)}
                      aria-label={`Remove ${vehicle.brand} ${vehicle.name} from favorites`}
                      title="Remove from favorites"
                      className="w-8 h-8 rounded-full bg-red-50 hover:bg-primary-container text-primary-container hover:text-white border border-red-200 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">favorite</span>
                    </button>
                  </div>

                  {/* Vehicle Image */}
                  <button
                    type="button"
                    onClick={() => onViewVehicle(vehicle.id)}
                    className="w-full aspect-[16/10] bg-[#F4F4F5] overflow-hidden flex items-center justify-center p-2 cursor-pointer"
                  >
                    <img
                      src={vehicle.image}
                      alt={`${vehicle.brand} ${vehicle.name}`}
                      className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                    />
                  </button>

                  {/* Details */}
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3 border-t border-[#F3F4F6]">
                    <div>
                      <span className="font-space text-[10px] font-bold uppercase tracking-widest text-primary-container block">
                        {vehicle.brand}
                      </span>
                      <h3 className="font-anton text-[20px] uppercase leading-tight text-[#111111] mt-0.5 line-clamp-2">
                        {vehicle.name}
                      </h3>

                      <div className="flex flex-wrap items-center gap-1.5 mt-2">
                        {vehicle.year && (
                          <span className="px-2 py-0.5 bg-[#F4F4F5] text-[#52525B] font-space text-[9.5px] font-bold uppercase">
                            {vehicle.year}
                          </span>
                        )}
                        {vehicle.transmission && (
                          <span className="px-2 py-0.5 bg-[#F4F4F5] text-[#52525B] font-space text-[9.5px] font-bold uppercase">
                            {vehicle.transmission}
                          </span>
                        )}
                        {vehicle.mileage && (
                          <span className="px-2 py-0.5 bg-[#F4F4F5] text-[#52525B] font-space text-[9.5px] font-bold uppercase">
                            {vehicle.mileage}
                          </span>
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="pt-2 border-t border-[#F3F4F6]">
                        {vehicle.activeSale ? (
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-space text-[11px] font-bold text-[#71717A] line-through">
                                {vehicle.originalPrice || vehicle.price}
                              </span>
                              <span className="px-1.5 py-0.5 bg-primary-container text-white font-space text-[8.5px] font-extrabold uppercase tracking-wider">
                                {vehicle.activeSale.badgeText} • {vehicle.activeSale.discountLabel}
                              </span>
                            </div>
                            <span className="block font-anton text-[22px] text-primary-container leading-none mt-1">
                              {vehicle.price}
                            </span>
                          </div>
                        ) : (
                          <span className="block font-anton text-[22px] text-[#111111] leading-none">
                            {vehicle.price}
                          </span>
                        )}
                        {vehicle.monthlyPrice && (
                          <span className="block font-space text-[10px] font-bold text-emerald-700 uppercase mt-1">
                            {vehicle.monthlyPrice}
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2 mt-3">
                        <button
                          type="button"
                          onClick={() => onViewVehicle(vehicle.id)}
                          className="min-h-[38px] px-2.5 py-2 bg-[#111111] hover:bg-primary-container text-white font-space text-[10px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer"
                        >
                          VIEW DETAILS
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setBookingVehicleId(vehicle.id);
                            setActiveAccountTab('bookings');
                            setShowNewBookingForm(true);
                          }}
                          className="min-h-[38px] px-2.5 py-2 bg-[#F9FAFB] hover:bg-[#111111] text-[#111111] hover:text-white border border-[#111111] font-space text-[10px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer"
                        >
                          BOOK VISIT
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
          </>
          )}

          {/* TAB 2: BOOKING HISTORY */}
          {activeAccountTab === 'bookings' && (
            <div className="space-y-4">
              <div className="bg-[#FFFFFF] border border-[#E5E7EB] p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-anton text-[20px] uppercase tracking-wide text-[#111111] leading-none">
                    SHOWROOM &amp; TEST RIDE BOOKINGS
                  </h3>
                  <p className="font-hanken text-[12.5px] text-[#6B7280] mt-1">
                    Track your scheduled unit inspections, test rides, and financing consultations.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewBookingForm((prev) => !prev)}
                  className="px-4 py-2.5 bg-primary-container hover:bg-[#111111] text-white font-space text-[10.5px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[16px]">
                    {showNewBookingForm ? 'close' : 'add'}
                  </span>
                  <span>{showNewBookingForm ? 'CLOSE FORM' : 'BOOK A SHOWROOM VISIT'}</span>
                </button>
              </div>

              {bookingMessage && (
                <div className="px-4 py-2.5 bg-emerald-50 border border-emerald-200 text-emerald-900 font-space text-[11px] font-bold uppercase tracking-wider">
                  ✓ {bookingMessage}
                </div>
              )}

              {showNewBookingForm && (
                <form
                  onSubmit={handleCreateBooking}
                  className="bg-[#FFFFFF] border-2 border-[#111111] p-4 sm:p-5 space-y-3.5 shadow-[4px_4px_0px_#111111]"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                        VEHICLE TO INSPECT / TEST RIDE
                      </label>
                      <select
                        value={bookingVehicleId}
                        onChange={(e) => setBookingVehicleId(e.target.value)}
                        className="w-full h-10 px-3 bg-[#FAFAFA] border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-hanken text-[13px]"
                      >
                        <option value="">General Showroom Visit (Browse Multiple Units)</option>
                        {savedVehicles.length > 0 && (
                          <optgroup label="Your Saved Vehicles">
                            {savedVehicles.map((v) => (
                              <option key={`saved-${v.id}`} value={v.id}>
                                ★ {v.name} ({v.price})
                              </option>
                            ))}
                          </optgroup>
                        )}
                        {allShowroomVehicles.length > 0 && (
                          <optgroup label="All Showroom Units">
                            {allShowroomVehicles.map((v) => (
                              <option key={`all-${v.id}`} value={v.id}>
                                {v.name}
                              </option>
                            ))}
                          </optgroup>
                        )}
                      </select>
                    </div>

                    <div>
                      <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                        SHOWROOM BRANCH
                      </label>
                      <select
                        value={bookingBranch}
                        onChange={(e) => setBookingBranch(e.target.value)}
                        className="w-full h-10 px-3 bg-[#FAFAFA] border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-hanken text-[13px]"
                      >
                        <option value="Toril, Davao City">Toril, Davao City</option>
                        <option value="Polomolok, South Cotabato">Polomolok, South Cotabato</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                        VISIT PURPOSE
                      </label>
                      <select
                        value={bookingPurpose}
                        onChange={(e) => setBookingPurpose(e.target.value)}
                        className="w-full h-10 px-3 bg-[#FAFAFA] border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-hanken text-[13px]"
                      >
                        <option value="Unit Viewing & Inspection">Unit Viewing &amp; Inspection</option>
                        <option value="Test Ride">Test Ride</option>
                        <option value="Financing Consultation">Financing Consultation</option>
                        <option value="Trade-In / Swap Appraisal">Trade-In / Swap Appraisal</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                        PREFERRED DATE *
                      </label>
                      <input
                        type="date"
                        required
                        value={bookingDate}
                        onChange={(e) => setBookingDate(e.target.value)}
                        className="w-full h-10 px-3 bg-[#FAFAFA] border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-hanken text-[13px]"
                      />
                    </div>

                    <div>
                      <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                        TIME SLOT
                      </label>
                      <select
                        value={bookingTime}
                        onChange={(e) => setBookingTime(e.target.value)}
                        className="w-full h-10 px-3 bg-[#FAFAFA] border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-hanken text-[13px]"
                      >
                        <option value="Morning (9:00 AM - 12:00 PM)">Morning (9:00 AM - 12:00 PM)</option>
                        <option value="Afternoon (1:00 PM - 5:00 PM)">Afternoon (1:00 PM - 5:00 PM)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                        NOTES (OPTIONAL)
                      </label>
                      <input
                        type="text"
                        value={bookingNotes}
                        onChange={(e) => setBookingNotes(e.target.value)}
                        placeholder="e.g. Cash buyer / bringing trade-in unit"
                        className="w-full h-10 px-3 bg-[#FAFAFA] border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-hanken text-[13px]"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowNewBookingForm(false)}
                      className="px-4 py-2 border border-[#D4D4D8] font-space text-[10.5px] font-bold uppercase cursor-pointer"
                    >
                      CANCEL
                    </button>
                    <button
                      type="submit"
                      disabled={submittingBooking}
                      className="px-5 py-2 bg-[#111111] hover:bg-primary-container disabled:opacity-50 text-white font-space text-[10.5px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer"
                    >
                      {submittingBooking ? 'SAVING BOOKING...' : 'CONFIRM BOOKING'}
                    </button>
                  </div>
                </form>
              )}

              {loadingBookings ? (
                <div className="bg-white border border-[#E5E7EB] p-10 text-center font-space text-[11px] font-bold uppercase text-[#71717A]">
                  Loading booking history...
                </div>
              ) : bookings.length === 0 ? (
                <div className="bg-[#FFFFFF] border-2 border-dashed border-[#D4D4D8] p-8 sm:p-12 text-center flex flex-col items-center justify-center">
                  <div className="w-16 h-16 rounded-full bg-[#F4F4F5] border border-[#E5E7EB] flex items-center justify-center mb-4">
                    <span className="material-symbols-outlined text-[32px] text-[#71717A]">
                      calendar_month
                    </span>
                  </div>
                  <h3 className="font-anton text-[24px] uppercase text-[#111111]">
                    NO SHOWROOM BOOKINGS YET
                  </h3>
                  <p className="font-hanken text-[13.5px] text-[#6B7280] max-w-md mt-1.5">
                    Schedule a showroom visit, unit inspection, or test ride at Toril or Polomolok and track it here.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowNewBookingForm(true)}
                    className="mt-5 px-5 py-2.5 bg-primary-container hover:bg-[#111111] text-white font-space text-[11px] font-extrabold uppercase tracking-widest transition-colors cursor-pointer"
                  >
                    + SCHEDULE YOUR FIRST VISIT
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {bookings.map((bk) => (
                    <article
                      key={bk.id}
                      className="bg-[#FFFFFF] border border-[#E5E7EB] p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3.5 min-w-0">
                        {bk.vehicleImage ? (
                          <img
                            src={bk.vehicleImage}
                            alt={bk.vehicleName}
                            className="w-20 h-16 object-cover bg-[#F4F4F5] border border-[#E5E7EB] shrink-0"
                          />
                        ) : (
                          <div className="w-20 h-16 bg-[#111111] text-white flex items-center justify-center shrink-0">
                            <span className="material-symbols-outlined text-[24px] text-primary-container">
                              storefront
                            </span>
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-space text-[10px] font-extrabold text-[#52525B] uppercase tracking-wider">
                              {bk.referenceCode}
                            </span>
                            <span
                              className={`px-2 py-0.5 font-space text-[9px] font-extrabold uppercase tracking-wider ${
                                bk.status === 'CONFIRMED'
                                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                  : bk.status === 'CANCELLED'
                                    ? 'bg-red-50 text-red-700 border border-red-200'
                                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                              }`}
                            >
                              {bk.status}
                            </span>
                            <span className="font-space text-[9.5px] font-bold text-primary-container uppercase">
                              {bk.purpose}
                            </span>
                          </div>
                          <h4 className="font-hanken text-[15px] font-bold text-[#111111] mt-1">
                            {bk.vehicleName}
                          </h4>
                          <p className="font-hanken text-[12.5px] text-[#52525B] mt-0.5">
                            {bk.branch} • {bk.preferredDate} • {bk.preferredTime}
                          </p>
                          {bk.notes && (
                            <p className="font-hanken text-[12px] text-[#71717A] italic mt-1">
                              &ldquo;{bk.notes}&rdquo;
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        {bk.vehicleId && (
                          <button
                            type="button"
                            onClick={() => onViewVehicle(bk.vehicleId)}
                            className="px-3 py-1.5 bg-[#111111] hover:bg-primary-container text-white font-space text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer"
                          >
                            VIEW UNIT
                          </button>
                        )}
                        {bk.status !== 'CANCELLED' && bk.status !== 'COMPLETED' && (
                          <button
                            type="button"
                            onClick={() => void handleCancelBooking(bk.id)}
                            className="px-3 py-1.5 bg-red-50 hover:bg-primary-container text-red-700 hover:text-white border border-red-200 font-space text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer"
                          >
                            CANCEL
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: REVIEW HISTORY */}
          {activeAccountTab === 'reviews' && (
            <div className="space-y-4">
              <div className="bg-[#FFFFFF] border border-[#E5E7EB] p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-anton text-[20px] uppercase tracking-wide text-[#111111] leading-none">
                    YOUR REVIEW HISTORY
                  </h3>
                  <p className="font-hanken text-[12.5px] text-[#6B7280] mt-1">
                    All buyer reviews and ratings you&apos;ve posted for {siteProfile.siteName}.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      openGoogleReviewPopup(
                        siteProfile.googleReviewUrl,
                        siteProfile.siteName,
                        currentUser?.email || buyerProfile.email
                      )
                    }
                    className="px-4 py-2.5 bg-[#FFFFFF] hover:bg-[#F4F4F5] text-[#111111] border-2 border-[#111111] font-space text-[10.5px] font-extrabold uppercase tracking-wider transition-colors flex items-center gap-2 cursor-pointer"
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
                      <path
                        fill="#4285F4"
                        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                      />
                    </svg>
                    <span>REVIEW ON GOOGLE</span>
                  </button>
                </div>
              </div>

              {loadingReviews ? (
                <div className="bg-white border border-[#E5E7EB] p-10 text-center font-space text-[11px] font-bold uppercase text-[#71717A]">
                  Loading review history...
                </div>
              ) : combinedReviewHistory.length === 0 ? (
                <div className="bg-[#FFFFFF] border-2 border-dashed border-[#D4D4D8] p-8 sm:p-12 text-center flex flex-col items-center justify-center">
                  <div className="w-16 h-16 rounded-full bg-[#F4F4F5] border border-[#E5E7EB] flex items-center justify-center mb-4">
                    <span className="material-symbols-outlined text-[32px] text-[#71717A]">
                      rate_review
                    </span>
                  </div>
                  <h3 className="font-anton text-[24px] uppercase text-[#111111]">
                    NO REVIEWS POSTED YET
                  </h3>
                  <p className="font-hanken text-[13.5px] text-[#6B7280] max-w-md mt-1.5">
                    Share your experience buying, trading, or test-riding with {siteProfile.siteName} — your reviews will appear here.
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        openGoogleReviewPopup(
                          siteProfile.googleReviewUrl,
                          siteProfile.siteName,
                          currentUser?.email || buyerProfile.email
                        )
                      }
                      className="px-5 py-2.5 bg-[#FFFFFF] hover:bg-[#F4F4F5] text-[#111111] border-2 border-[#111111] font-space text-[11px] font-extrabold uppercase tracking-widest transition-colors inline-flex items-center gap-2 cursor-pointer"
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
                        <path
                          fill="#4285F4"
                          d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                        />
                      </svg>
                      <span>REVIEW US ON GOOGLE</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {combinedReviewHistory.map((rev) => (
                    <article
                      key={rev.id}
                      className="bg-[#FFFFFF] border border-[#E5E7EB] p-4 sm:p-5 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-amber-500 text-[15px] tracking-tight">
                            {'★'.repeat(Math.max(1, Math.min(5, rev.rating)))}
                            {'☆'.repeat(Math.max(0, 5 - Math.max(1, Math.min(5, rev.rating))))}
                          </span>
                          <span className="px-2 py-0.5 bg-[#111111] text-white font-space text-[9.5px] font-bold uppercase tracking-wider">
                            {rev.vehicleName}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          {rev.createdAt && (
                            <span className="font-space text-[10px] text-[#71717A] uppercase">
                              {new Date(rev.createdAt).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                              })}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleDeleteReview(rev.id)}
                            className="px-2.5 py-1 bg-red-50 hover:bg-primary-container text-red-700 hover:text-white border border-red-200 font-space text-[9.5px] font-bold uppercase transition-colors cursor-pointer"
                          >
                            DELETE
                          </button>
                        </div>
                      </div>
                      <h4 className="font-hanken text-[15px] font-bold text-[#111111]">
                        {rev.headline}
                      </h4>
                      <p className="font-hanken text-[13.5px] text-[#3F3F46] leading-relaxed">
                        {rev.comment}
                      </p>
                      {rev.vehicleId && (
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() => onViewVehicle(rev.vehicleId)}
                            className="font-space text-[10px] font-extrabold uppercase tracking-wider text-primary-container hover:underline cursor-pointer"
                          >
                            INSPECT REVIEWED VEHICLE →
                          </button>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* BOTTOM SECTION: SAVED/RECENT SEARCHES & DEALERSHIP INFO */}
        {(hasSearchActivity || hasDealershipDetails) && (
          <div
            className={`grid grid-cols-1 gap-6 ${
              hasSearchActivity && hasDealershipDetails ? 'lg:grid-cols-12' : ''
            }`}
          >
            {hasSearchActivity && (
              <div
                className={`bg-[#FFFFFF] border border-[#E5E7EB] p-4 sm:p-5 space-y-4 ${
                  hasDealershipDetails ? 'lg:col-span-7' : ''
                }`}
              >
                {savedSearches.length > 0 && (
                  <div>
                    <div className="flex items-center gap-1.5 mb-2.5">
                      <span className="material-symbols-outlined text-[17px] text-primary-container">
                        bookmark
                      </span>
                      <h3 className="font-anton text-[16px] uppercase tracking-wide text-[#111111]">
                        SAVED SEARCHES
                      </h3>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {savedSearches.map((saved) => (
                        <div
                          key={saved.id}
                          className="flex items-center bg-[#111111] text-white"
                        >
                          <button
                            type="button"
                            onClick={() => onRunSavedSearch?.(saved)}
                            className="pl-2.5 pr-1.5 py-1 font-space text-[10.5px] font-bold uppercase tracking-wider hover:text-primary-container transition-colors cursor-pointer"
                          >
                            {saved.label}
                          </button>
                          {onDeleteSavedSearch && (
                            <button
                              type="button"
                              onClick={() => onDeleteSavedSearch(saved.id)}
                              className="pr-2 pl-1 py-1 text-[#A1A1AA] hover:text-white cursor-pointer"
                              aria-label={`Delete saved search ${saved.label}`}
                            >
                              <span className="material-symbols-outlined text-[13px]">close</span>
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {recentSearches.length > 0 && (
                  <div className={savedSearches.length > 0 ? 'pt-3 border-t border-[#E5E7EB]' : ''}>
                    <div className="flex items-center justify-between mb-2.5">
                      <div className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[17px] text-[#71717A]">
                          history
                        </span>
                        <h3 className="font-anton text-[16px] uppercase tracking-wide text-[#111111]">
                          RECENT SEARCHES
                        </h3>
                      </div>
                      {onClearRecentSearches && (
                        <button
                          type="button"
                          onClick={onClearRecentSearches}
                          className="font-space text-[10.5px] font-bold uppercase text-[#71717A] hover:text-[#111111] underline cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {recentSearches.slice(0, 8).map((item) => (
                        <div
                          key={`${item.id}-${item.query}`}
                          className="flex items-center bg-[#F9FAFB] border border-[#E5E7EB] hover:border-[#111111]"
                        >
                          <button
                            type="button"
                            onClick={() => onRunSearchQuery?.(item.query)}
                            className="pl-2.5 pr-1.5 py-1 font-hanken text-[12px] text-[#111111] cursor-pointer"
                          >
                            {item.query}
                          </button>
                          {onRemoveRecentSearch && (
                            <button
                              type="button"
                              onClick={() => onRemoveRecentSearch(item)}
                              className="pr-2 pl-1 py-1 text-[#9CA3AF] hover:text-primary-container cursor-pointer"
                              aria-label={`Remove ${item.query}`}
                            >
                              <span className="material-symbols-outlined text-[13px]">close</span>
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {hasDealershipDetails && (
              <div
                className={`bg-[#111111] text-white border border-[#27272A] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  hasSearchActivity ? 'lg:col-span-5 lg:flex-col lg:items-start' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {siteProfile.logoUrl ? (
                    <img
                      src={siteProfile.logoUrl}
                      alt={siteProfile.siteName}
                      className="w-11 h-11 rounded-full object-cover border border-white/25 bg-white shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-full border border-white/25 bg-white/10 flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-[20px] text-primary-container">
                        storefront
                      </span>
                    </div>
                  )}
                  <div className="min-w-0">
                    <span className="font-space text-[9px] font-bold text-primary-container uppercase tracking-widest block">
                      VERIFIED DEALERSHIP
                    </span>
                    <h3 className="font-anton text-[18px] uppercase tracking-wide truncate">
                      {siteProfile.siteName}
                    </h3>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] font-hanken text-[#D4D4D8]">
                  {siteProfile.addressLine && (
                    <p className="flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[15px] text-primary-container shrink-0">
                        location_on
                      </span>
                      <span>{siteProfile.addressLine}</span>
                    </p>
                  )}
                  {siteProfile.phone && (
                    <p className="flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[15px] text-primary-container shrink-0">
                        call
                      </span>
                      <span>{siteProfile.phone}</span>
                    </p>
                  )}
                  {siteProfile.email && (
                    <p className="flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[15px] text-primary-container shrink-0">
                        mail
                      </span>
                      <span className="break-all">{siteProfile.email}</span>
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
};
