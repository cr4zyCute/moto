import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GoogleReviewsData, openGoogleReviewPopup } from './googleReviewUtils';

export type ReviewCategoryKey = 'clutch' | 'scooters' | 'superbikes';

export interface RiderReviewItem {
  id: string;
  riderName: string;
  city: string;
  category: ReviewCategoryKey;
  releaseBay: string;
  unitSpec: string;
  telemetryBadge: string;
  quote: string;
  inspectLabel: string;
  motorId: string;
  image: string;
  dateTag: string;
}

interface ReviewsPageProps {
  siteName: string;
  googleReviewUrl?: string;
  googleReviewsData?: GoogleReviewsData | null;
  userEmail?: string;
  reviews: RiderReviewItem[];
  onInspectMotor: (motorId: string) => void;
  onAddReview: (review: RiderReviewItem) => void;
  onBackHome: () => void;
  onBookViewing: () => void;
}

export const ReviewsPage: React.FC<ReviewsPageProps> = ({
  siteName,
  googleReviewUrl,
  googleReviewsData,
  userEmail,
  reviews,
  onInspectMotor,
  onAddReview,
  onBackHome,
  onBookViewing,
}) => {
  const [activeCategory, setActiveCategory] = useState<'all' | ReviewCategoryKey>('all');
  const [googleStarFilter, setGoogleStarFilter] = useState<'all' | '5' | '4' | '3below'>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [showWriteForm, setShowWriteForm] = useState<boolean>(false);
  const [submittedNotice, setSubmittedNotice] = useState<boolean>(false);

  const hasLiveGoogleReviews = Boolean(
    googleReviewsData?.configured && googleReviewsData.reviews.length > 0
  );
  const effectiveGoogleReviewUrl =
    googleReviewsData?.writeReviewUrl || googleReviewUrl;

  const filteredGoogleReviews = useMemo(() => {
    if (!hasLiveGoogleReviews || !googleReviewsData) return [];
    const q = searchTerm.trim().toLowerCase();
    return googleReviewsData.reviews.filter((rev) => {
      if (googleStarFilter === '5' && rev.rating !== 5) return false;
      if (googleStarFilter === '4' && rev.rating !== 4) return false;
      if (googleStarFilter === '3below' && rev.rating > 3) return false;
      if (!q) return true;
      return (
        rev.authorName.toLowerCase().includes(q) ||
        rev.text.toLowerCase().includes(q) ||
        rev.relativeTime.toLowerCase().includes(q)
      );
    });
  }, [hasLiveGoogleReviews, googleReviewsData, googleStarFilter, searchTerm]);

  const [riderName, setRiderName] = useState('');
  const [city, setCity] = useState('');
  const [unitSpec, setUnitSpec] = useState('');
  const [category, setCategory] = useState<ReviewCategoryKey>('scooters');
  const [branch, setBranch] = useState('RELEASED: JMC CARMOTO TORIL BAY');
  const [quote, setQuote] = useState('');

  // Homepage-matched viewport reveal motion states
  const [heroInView, setHeroInView] = useState<boolean>(false);
  const [gridInView, setGridInView] = useState<boolean>(false);
  const gridSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => setHeroInView(true));
    return () => window.cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const el = gridSectionRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setGridInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setGridInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.05 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const filteredReviews = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return reviews.filter((r) => {
      if (activeCategory !== 'all' && r.category !== activeCategory) return false;
      if (!q) return true;
      return (
        r.riderName.toLowerCase().includes(q) ||
        r.city.toLowerCase().includes(q) ||
        r.unitSpec.toLowerCase().includes(q) ||
        r.quote.toLowerCase().includes(q)
      );
    });
  }, [reviews, activeCategory, searchTerm]);

  const handleSubmitReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!riderName.trim() || !unitSpec.trim() || !quote.trim()) return;
    const newReview: RiderReviewItem = {
      id: `rev-user-${Date.now()}`,
      riderName: riderName.trim().toUpperCase(),
      city: (city.trim() || 'DAVAO CITY').toUpperCase(),
      category,
      releaseBay: branch,
      unitSpec: unitSpec.trim(),
      telemetryBadge: 'VERIFIED SHOWROOM BUYER • 5.0 ★',
      quote: quote.trim(),
      inspectLabel: 'VIEW SHOWROOM INVENTORY',
      motorId: '',
      image: '/uploads/jmc-motor-nmax-v2-2023.jpg',
      dateTag: `LOG #JMC-${Math.floor(1000 + Math.random() * 9000)} • NEW REVIEW`,
    };
    onAddReview(newReview);
    setRiderName('');
    setCity('');
    setUnitSpec('');
    setQuote('');
    setShowWriteForm(false);
    setSubmittedNotice(true);
    window.setTimeout(() => setSubmittedNotice(false), 3500);
  };

  return (
    <main className="w-full min-h-[75vh] bg-[#F7F7F8] text-[#111111] pb-16">
      {/* Dark Motorsport Hero Banner */}
      <section
        className={`w-full bg-[#111111] text-white border-b-2 border-primary-container overflow-hidden about-anim-section ${
          heroInView ? 'is-in-view' : ''
        }`}
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-9">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="min-w-0 max-w-2xl about-anim-left">
              <div className="flex items-center gap-2 mb-2.5">
                <button
                  type="button"
                  onClick={onBackHome}
                  className="inline-flex items-center gap-1 font-space text-[10px] font-bold uppercase tracking-widest text-[#A1A1AA] hover:text-white transition-colors"
                >
                  <span className="material-symbols-outlined text-[15px]">arrow_back</span>
                  <span>HOME</span>
                </button>
                <span className="text-[#52525B] font-space text-[10px]">/</span>
                <span className="font-space text-[10px] font-bold uppercase tracking-widest text-primary-container">
                  RIDER REVIEWS
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="bg-primary-container text-white font-space text-[10px] font-bold px-2.5 py-0.5 uppercase tracking-[0.16em]">
                  {siteName} // VERIFIED RIDER LOGS
                </span>
                <span className="border border-white/20 text-[#D4D4D8] font-space text-[10px] font-semibold px-2.5 py-0.5 uppercase tracking-wider">
                  2,840+ LTO-REGISTERED RELEASES
                </span>
              </div>

              <h1 className="font-anton text-[32px] sm:text-[44px] lg:text-[52px] uppercase tracking-wide leading-[0.96]">
                RIDER TELEMETRY &amp;{' '}
                <span className="text-primary-container">SHOWROOM REVIEWS</span>
              </h1>
              <p className="font-hanken text-[13.5px] sm:text-[14.5px] text-[#D4D4D8] mt-2.5">
                Real feedback from verified car, 4x4, scooter, underbone, and big bike buyers across Davao, Toril, Polomolok, and Mindanao.
              </p>
            </div>

            {/* Aggregate Rating + Write Review CTA */}
            <div
              style={{ '--about-delay': '120ms' } as React.CSSProperties}
              className="bg-[#18181B] border border-white/15 p-4 sm:p-5 w-full lg:w-auto lg:min-w-[360px] shrink-0 about-anim-right"
            >
              <div className="flex items-center justify-between gap-4 pb-3.5 border-b border-white/10">
                <div>
                  <div className="font-anton text-[36px] sm:text-[42px] leading-none tabular-nums">
                    {hasLiveGoogleReviews && googleReviewsData?.rating
                      ? googleReviewsData.rating.toFixed(1)
                      : '4.96'}{' '}
                    <span className="font-space text-[13px] text-[#A1A1AA]">/ 5.0</span>
                  </div>
                  <div className="flex items-center gap-0.5 text-primary-container mt-1">
                    {[1, 2, 3, 4, 5].map((starIdx) => (
                      <span
                        key={starIdx}
                        className={`material-symbols-filled text-[16px] ${
                          !hasLiveGoogleReviews ||
                          starIdx <= Math.round(googleReviewsData?.rating || 5)
                            ? 'text-primary-container'
                            : 'text-white/25'
                        }`}
                      >
                        star
                      </span>
                    ))}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-anton text-[28px] sm:text-[32px] text-primary-container leading-none tabular-nums">
                    {hasLiveGoogleReviews && googleReviewsData?.userRatingCount
                      ? googleReviewsData.userRatingCount
                      : '99.4%'}
                  </div>
                  <div className="font-space text-[9.5px] font-bold uppercase tracking-wider text-[#D4D4D8] mt-1">
                    {hasLiveGoogleReviews ? 'GOOGLE REVIEWS' : 'SATISFACTION RATE'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3.5">
                <button
                  type="button"
                  onClick={() => openGoogleReviewPopup(effectiveGoogleReviewUrl, siteName, userEmail)}
                  className="min-h-[40px] px-3 py-2 bg-white hover:bg-[#F4F4F5] text-[#111111] font-space text-[10.5px] font-extrabold uppercase tracking-wider transition-colors flex items-center justify-center gap-2 moto-btn-tactile cursor-pointer"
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
                <button
                  type="button"
                  onClick={onBookViewing}
                  className="min-h-[40px] px-3 py-2 bg-primary-container hover:bg-white hover:text-[#111111] text-white font-space text-[10.5px] font-extrabold uppercase tracking-wider transition-colors moto-btn-tactile cursor-pointer"
                >
                  BOOK VIEWING
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div
        ref={gridSectionRef}
        className={`max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-6 sm:pt-8 space-y-6 new-arrival-anim-section ${
          gridInView ? 'is-in-view' : ''
        }`}
      >
        {submittedNotice && (
          <div className="bg-emerald-600 text-white px-4 py-3 font-space text-[11px] font-extrabold uppercase tracking-wider flex flex-wrap items-center justify-between gap-3 shadow moto-modal-spring">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">verified</span>
              <span>THANK YOU! YOUR VERIFIED RIDER REVIEW HAS BEEN PUBLISHED.</span>
            </div>
            <button
              type="button"
              onClick={() => openGoogleReviewPopup(googleReviewUrl, siteName, userEmail)}
              className="px-3 py-1.5 bg-white text-[#111111] hover:bg-[#F4F4F5] font-space text-[10px] font-extrabold uppercase tracking-wider transition-colors shrink-0 cursor-pointer"
            >
              ALSO SHARE ON GOOGLE →
            </button>
          </div>
        )}

        {/* Write-A-Review Pop-Up Modal */}
        {showWriteForm && (
          <div
            className="fixed inset-0 z-[110] bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label="Submit Your Showroom Review"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowWriteForm(false);
            }}
          >
            <div className="w-full max-w-xl bg-[#FFFFFF] border-2 border-[#111111] shadow-[8px_8px_0px_#111111] overflow-hidden moto-modal-spring my-auto">
              {/* Motorsport Modal Header */}
              <div className="bg-[#111111] text-white px-5 py-4 flex items-center justify-between border-b-2 border-primary-container">
                <div className="flex items-center gap-2.5">
                  <span className="material-symbols-outlined text-primary-container text-[22px]">
                    rate_review
                  </span>
                  <div>
                    <h2 className="font-anton text-[22px] uppercase tracking-wide leading-none">
                      SUBMIT YOUR SHOWROOM REVIEW
                    </h2>
                    <p className="font-space text-[10px] uppercase tracking-widest text-[#A1A1AA] mt-0.5">
                      SHARE YOUR JMC CARMOTO BUYING &amp; RELEASE EXPERIENCE
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowWriteForm(false)}
                  className="text-[#A1A1AA] hover:text-white p-1 transition-colors cursor-pointer"
                  aria-label="Close review modal"
                >
                  <span className="material-symbols-outlined text-[20px]">close</span>
                </button>
              </div>

              <form onSubmit={handleSubmitReview} className="p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block font-space text-[10px] font-bold text-[#52525B] uppercase tracking-wider mb-1">
                      YOUR NAME *
                    </label>
                    <input
                      type="text"
                      required
                      autoFocus
                      value={riderName}
                      onChange={(e) => setRiderName(e.target.value)}
                      placeholder="e.g. Mark S."
                      className="w-full h-10 px-3 bg-[#F9FAFB] border border-[#D4D4D8] font-hanken text-[13px] text-[#111111] focus:outline-none focus:border-[#111111]"
                    />
                  </div>
                  <div>
                    <label className="block font-space text-[10px] font-bold text-[#52525B] uppercase tracking-wider mb-1">
                      CITY / LOCATION
                    </label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g. Toril, Davao City"
                      className="w-full h-10 px-3 bg-[#F9FAFB] border border-[#D4D4D8] font-hanken text-[13px] text-[#111111] focus:outline-none focus:border-[#111111]"
                    />
                  </div>
                  <div>
                    <label className="block font-space text-[10px] font-bold text-[#52525B] uppercase tracking-wider mb-1">
                      UNIT PURCHASED *
                    </label>
                    <input
                      type="text"
                      required
                      value={unitSpec}
                      onChange={(e) => setUnitSpec(e.target.value)}
                      placeholder="e.g. Yamaha NMAX 155 V2"
                      className="w-full h-10 px-3 bg-[#F9FAFB] border border-[#D4D4D8] font-hanken text-[13px] text-[#111111] focus:outline-none focus:border-[#111111]"
                    />
                  </div>
                  <div>
                    <label className="block font-space text-[10px] font-bold text-[#52525B] uppercase tracking-wider mb-1">
                      CATEGORY
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as ReviewCategoryKey)}
                      className="w-full h-10 px-3 bg-[#F9FAFB] border border-[#D4D4D8] font-space text-[11px] font-bold uppercase text-[#111111] focus:outline-none focus:border-[#111111]"
                    >
                      <option value="scooters">SCOOTERS</option>
                      <option value="clutch">CLUTCH &amp; UNDERBONE</option>
                      <option value="superbikes">SUPERBIKES &amp; DYNO</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-space text-[10px] font-bold text-[#52525B] uppercase tracking-wider mb-1">
                    SHOWROOM BRANCH
                  </label>
                  <select
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    className="w-full h-10 px-3 bg-[#F9FAFB] border border-[#D4D4D8] font-space text-[11px] font-bold uppercase text-[#111111] focus:outline-none focus:border-[#111111]"
                  >
                    <option value="RELEASED: JMC CARMOTO TORIL BAY">JMC CARMOTO TORIL BAY</option>
                    <option value="RELEASED: JMC POLOMOLOK HUB">JMC POLOMOLOK HUB</option>
                    <option value="RELEASED: JMC BIG BIKE VAULT">JMC BIG BIKE VAULT</option>
                  </select>
                </div>

                <div>
                  <label className="block font-space text-[10px] font-bold text-[#52525B] uppercase tracking-wider mb-1">
                    YOUR EXPERIENCE *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={quote}
                    onChange={(e) => setQuote(e.target.value)}
                    placeholder="Share how your unit condition, documents, and release experience went..."
                    className="w-full p-3 bg-[#F9FAFB] border border-[#D4D4D8] font-hanken text-[13px] text-[#111111] focus:outline-none focus:border-[#111111]"
                  />
                </div>

                <div className="pt-2 border-t border-[#E5E7EB] flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowWriteForm(false)}
                    className="min-h-[42px] px-4 py-2 bg-[#F4F4F5] hover:bg-[#E4E4E7] border border-[#D4D4D8] text-[#111111] font-space text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    CANCEL
                  </button>
                  <button
                    type="submit"
                    className="min-h-[42px] px-6 py-2 bg-primary-container hover:bg-[#111111] text-white font-space text-[11px] font-extrabold uppercase tracking-widest transition-colors cursor-pointer"
                  >
                    PUBLISH REVIEW →
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Filter & Search Toolbar */}
        <div className="bg-[#FFFFFF] border border-[#E5E7EB] p-3 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 new-arrival-reveal-header">
          {hasLiveGoogleReviews ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `ALL GOOGLE (${googleReviewsData?.reviews.length || 0})` },
                  { id: '5', label: '5 ★ STARS' },
                  { id: '4', label: '4 ★ STARS' },
                  { id: '3below', label: '3 ★ & BELOW' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setGoogleStarFilter(tab.id)}
                  className={`px-3 py-1.5 font-space text-[10px] font-extrabold uppercase tracking-wider border transition-colors cursor-pointer ${
                    googleStarFilter === tab.id
                      ? 'bg-[#111111] text-white border-[#111111]'
                      : 'bg-[#F9FAFB] text-[#52525B] border-[#D4D4D8] hover:border-[#111111] hover:text-[#111111]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `ALL LOGS (${reviews.length})` },
                  { id: 'clutch', label: 'CLUTCH & UNDERBONE' },
                  { id: 'scooters', label: 'SCOOTERS' },
                  { id: 'superbikes', label: 'SUPERBIKES & DYNO' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveCategory(tab.id)}
                  className={`px-3 py-1.5 font-space text-[10px] font-extrabold uppercase tracking-wider border transition-colors cursor-pointer ${
                    activeCategory === tab.id
                      ? 'bg-[#111111] text-white border-[#111111]'
                      : 'bg-[#F9FAFB] text-[#52525B] border-[#D4D4D8] hover:border-[#111111] hover:text-[#111111]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          <div className="relative w-full md:w-72">
            <span className="material-symbols-outlined text-[18px] text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
              search
            </span>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={hasLiveGoogleReviews ? 'Search Google reviews...' : 'Search rider, city, or unit...'}
              className="w-full h-10 pl-9 pr-3 bg-[#F9FAFB] border border-[#D4D4D8] font-hanken text-[13px] text-[#111111] focus:outline-none focus:border-[#111111]"
            />
          </div>
        </div>

        {/* Responsive Review Cards Grid */}
        {hasLiveGoogleReviews ? (
          filteredGoogleReviews.length === 0 ? (
            <div className="bg-[#FFFFFF] border border-dashed border-[#D4D4D8] p-10 text-center">
              <span className="material-symbols-outlined text-[36px] text-[#A1A1AA]">rate_review</span>
              <h3 className="font-anton text-[22px] uppercase mt-2">NO MATCHING GOOGLE REVIEWS</h3>
              <p className="font-hanken text-[13px] text-[#6B7280] mt-1">
                Try clearing your search or switching star rating filters.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
              {filteredGoogleReviews.map((gRev, idx) => (
                <article
                  key={gRev.id}
                  style={{ '--reveal-delay': `${Math.min(idx, 8) * 65}ms` } as React.CSSProperties}
                  className="bg-[#FFFFFF] border border-[#121215]/20 flex flex-col justify-between hover:border-primary-container transition-all duration-200 group shadow-[4px_4px_0px_#121215] moto-card-hover new-arrival-reveal-card"
                >
                  <div>
                    <div className="bg-[#F8F9FA] border-b border-[#121215]/15 px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 bg-[#121215] text-white px-2.5 py-1 font-space text-[9.5px] font-bold uppercase tracking-[0.12em]">
                        <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">
                          <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                          <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
                          <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
                          <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
                        </svg>
                        <span>GOOGLE VERIFIED</span>
                      </span>
                      {gRev.relativeTime && (
                        <span className="font-space text-[9.5px] font-bold text-[#71717A] uppercase tracking-wider">
                          {gRev.relativeTime}
                        </span>
                      )}
                    </div>

                    <div className="p-5 space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {gRev.authorPhotoUrl ? (
                            <img
                              src={gRev.authorPhotoUrl}
                              alt={gRev.authorName}
                              referrerPolicy="no-referrer"
                              className="w-9 h-9 rounded-full object-cover border border-[#E5E7EB] shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-[#111111] text-white font-space text-[12px] font-bold flex items-center justify-center shrink-0">
                              {gRev.authorName.slice(0, 1).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <h3 className="font-anton text-[19px] text-[#121215] uppercase tracking-wide leading-none truncate">
                              {gRev.authorName}
                            </h3>
                            <p className="font-space text-[9.5px] font-bold text-primary-container uppercase tracking-[0.14em] mt-1">
                              GOOGLE MAPS BUYER
                            </p>
                          </div>
                        </div>
                        <div
                          className="flex items-center gap-0.5 shrink-0"
                          aria-label={`${gRev.rating} out of 5 stars`}
                        >
                          {[1, 2, 3, 4, 5].map((s) => (
                            <span
                              key={s}
                              className={`material-symbols-filled text-[15px] ${
                                s <= gRev.rating ? 'text-primary-container' : 'text-[#D4D4D8]'
                              }`}
                            >
                              star
                            </span>
                          ))}
                        </div>
                      </div>

                      <p className="font-hanken text-[13.5px] text-[#27272A] leading-relaxed">
                        {gRev.text ? `“${gRev.text}”` : 'Rated JMC CarMoto on Google Maps.'}
                      </p>
                    </div>
                  </div>

                  <a
                    href={gRev.googleMapsUri}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full bg-[#121215] text-white px-5 py-3 flex items-center justify-between group-hover:bg-primary-container transition-colors"
                  >
                    <span className="font-space text-[10.5px] font-extrabold uppercase tracking-[0.14em]">
                      VIEW ON GOOGLE MAPS
                    </span>
                    <span className="material-symbols-outlined text-[16px]">north_east</span>
                  </a>
                </article>
              ))}
            </div>
          )
        ) : filteredReviews.length === 0 ? (
          <div className="bg-[#FFFFFF] border border-dashed border-[#D4D4D8] p-10 text-center">
            <span className="material-symbols-outlined text-[36px] text-[#A1A1AA]">rate_review</span>
            <h3 className="font-anton text-[22px] uppercase mt-2">NO MATCHING REVIEWS</h3>
            <p className="font-hanken text-[13px] text-[#6B7280] mt-1">
              Try clearing your search or switching category filters.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {filteredReviews.map((review, idx) => (
              <article
                key={`${activeCategory}-${review.id}`}
                style={{ '--reveal-delay': `${Math.min(idx, 8) * 65}ms` } as React.CSSProperties}
                className="bg-[#FFFFFF] border border-[#121215]/20 flex flex-col justify-between hover:border-primary-container transition-all duration-200 group shadow-[4px_4px_0px_#121215] moto-card-hover new-arrival-reveal-card"
              >
                <div>
                  <div className="bg-[#F8F9FA] border-b border-[#121215]/15 px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="bg-primary-container text-[#FFFFFF] px-2.5 py-1 font-space text-[9.5px] font-bold uppercase tracking-[0.12em]">
                      {review.releaseBay}
                    </span>
                    <span className="bg-[#121215] text-white font-space text-[9px] font-bold px-2 py-0.5 uppercase tracking-wider tabular-nums">
                      {review.dateTag}
                    </span>
                  </div>

                  <div className="p-5 space-y-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-anton text-[22px] text-[#121215] uppercase tracking-wide leading-none truncate">
                          {review.riderName}
                        </h3>
                        <p className="font-space text-[10.5px] font-bold text-primary-container uppercase tracking-[0.14em] mt-1 truncate">
                          {review.city}
                        </p>
                      </div>
                      <div className="flex items-center gap-0.5 text-primary-container shrink-0">
                        {[0, 1, 2, 3, 4].map((s) => (
                          <span key={s} className="material-symbols-filled text-[15px]">
                            star
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="bg-[#121215]/[0.04] p-3 border-l-2 border-primary-container">
                      <div className="font-space text-[9.5px] font-bold text-[#52525B] uppercase tracking-wider">
                        Verified Unit Spec:
                      </div>
                      <div className="font-space text-[12px] text-[#121215] uppercase font-extrabold mt-0.5">
                        {review.unitSpec}
                      </div>
                      <div className="font-space text-[9.5px] font-bold text-primary-container mt-1 uppercase tracking-wider">
                        {review.telemetryBadge}
                      </div>
                    </div>

                    <p className="font-hanken text-[13.5px] text-[#27272A] leading-relaxed">
                      &ldquo;{review.quote}&rdquo;
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onInspectMotor(review.motorId)}
                  className="w-full bg-[#121215] text-[#FFFFFF] px-5 py-3.5 flex items-center justify-between group-hover:bg-primary-container transition-colors text-left"
                >
                  <span className="font-space text-[11px] font-extrabold uppercase tracking-[0.14em]">
                    {review.inspectLabel}
                  </span>
                  <span className="material-symbols-outlined text-[18px] group-hover:translate-x-0.5 transition-transform">
                    arrow_outward
                  </span>
                </button>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
};
