import React from 'react';
import { ActiveProductSale } from './salePricingTypes';
import { SavedSearchItem, UserSearchHistoryItem } from './userSessionTypes';

export interface SearchProductItem {
  id: string;
  name: string;
  brand: string;
  price: string;
  originalPrice?: string;
  activeSale?: ActiveProductSale | null;
  image: string;
  categoryKey: string;
  categoryBadge: string;
  transmissionType: string;
  engineSpec: string;
  powerSpec: string;
  isFavorited?: boolean;
}

export interface SearchBrandLogoItem {
  id: string;
  name: string;
  spotlightId: string;
  renderLogo: (colorClass?: string) => React.ReactNode;
}

interface SearchDropdownProps {
  isOpen: boolean;
  onClose: () => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  products: SearchProductItem[];
  rankedResults?: SearchProductItem[] | null;
  isSearching?: boolean;
  trendingTerms?: string[];
  recentSearches?: UserSearchHistoryItem[];
  savedSearches?: SavedSearchItem[];
  favoriteIds?: string[];
  isAuthenticated?: boolean;
  brandLogos: SearchBrandLogoItem[];
  onSelectProduct: (product: SearchProductItem) => void;
  onSelectCategory: (categoryKey: 'all' | 'underbone-clutch' | 'scooters' | 'superbikes' | 'cars') => void;
  onSelectBrand: (brandName: string) => void;
  onSelectPopularSearch: (term: string) => void;
  onSelectSavedSearch?: (saved: SavedSearchItem) => void;
  onRemoveRecentSearch?: (item: UserSearchHistoryItem) => void;
  onClearRecentSearches?: () => void;
  onSaveCurrentSearch?: (query: string) => void;
  onDeleteSavedSearch?: (id: string) => void;
  onSelectSale: () => void;
  onViewAllResults: () => void;
}

const FALLBACK_TRENDING_TERMS = [
  'Navara Pro-4X',
  'FJ Cruiser',
  'Click 160',
  'NMAX V2',
  'CBR 500R',
  'Hilux Conquest',
  'Montero Sport',
  'Raider R150',
];

const SEARCH_CATEGORIES = [
  { label: 'Cars & 4x4', key: 'cars' as const, type: 'category' },
  { label: 'Superbikes', key: 'superbikes' as const, type: 'category' },
  { label: 'Scooters', key: 'scooters' as const, type: 'category' },
  { label: 'Underbones', key: 'underbone-clutch' as const, type: 'category' },
  { label: 'SALE', type: 'sale' },
  { label: 'New Arrivals', key: 'all' as const, type: 'category' },
];

export const SearchDropdown: React.FC<SearchDropdownProps> = ({
  isOpen,
  onClose,
  searchQuery,
  setSearchQuery,
  products,
  rankedResults = null,
  isSearching = false,
  trendingTerms,
  recentSearches = [],
  savedSearches = [],
  favoriteIds = [],
  isAuthenticated = false,
  brandLogos,
  onSelectProduct,
  onSelectCategory,
  onSelectBrand,
  onSelectPopularSearch,
  onSelectSavedSearch,
  onRemoveRecentSearch,
  onClearRecentSearches,
  onSaveCurrentSearch,
  onDeleteSavedSearch,
  onSelectSale,
  onViewAllResults,
}) => {
  if (!isOpen) return null;

  const isQuerying = searchQuery.trim().length > 0;
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const favSet = new Set(favoriteIds);

  const activeTrending =
    trendingTerms && trendingTerms.length > 0 ? trendingTerms : FALLBACK_TRENDING_TERMS;

  const localFallbackMatches = isQuerying
    ? products.filter(
        (p) =>
          p.name.toLowerCase().includes(normalizedQuery) ||
          p.brand.toLowerCase().includes(normalizedQuery) ||
          p.engineSpec.toLowerCase().includes(normalizedQuery) ||
          p.categoryBadge.toLowerCase().includes(normalizedQuery) ||
          p.transmissionType.toLowerCase().includes(normalizedQuery)
      )
    : [];

  const matchingProducts = isQuerying
    ? rankedResults !== null
      ? rankedResults
      : localFallbackMatches
    : [];

  // 9 Brands for the 3x3 Grid
  const displayBrands = brandLogos.slice(0, 9);

  // Featured flagship highlight product (Honda CBR 500R, Versys 650, or first product)
  const highlightProduct =
    products.find((p) => p.name.includes('CBR 500R') || p.id.includes('cbr500r')) ||
    products.find((p) => p.name.includes('Versys') || p.id.includes('versys')) ||
    products[0];

  const isAlreadySaved =
    isQuerying &&
    savedSearches.some((s) => s.query.trim().toLowerCase() === normalizedQuery);

  return (
    <div
      className="absolute top-[calc(100%+6px)] left-0 right-0 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 w-full sm:w-[760px] sm:max-w-[calc(100vw-32px)] bg-[#FFFFFF] border border-[#E5E7EB] shadow-[0_20px_60px_rgba(0,0,0,0.18)] z-[70] p-4 sm:p-6 text-left animate-in fade-in zoom-in-95 duration-150 rounded-none max-h-[82vh] overflow-y-auto no-scrollbar"
      role="region"
      aria-label="Search suggestions and discovery"
    >
      {/* ========================================================
          STATE 1: EMPTY QUERY (USER-AWARE DISCOVERY GRID)
      ======================================================== */}
      {!isQuerying ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-7 md:gap-9">
          {/* ----------------- LEFT COLUMN (Stacked on mobile) ----------------- */}
          <div className="flex flex-col justify-between gap-5">
            {/* 0. Recent Searches (User-synced or Guest localStorage) */}
            {recentSearches.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[15px] text-[#71717A]">
                      history
                    </span>
                    <h3 className="font-space font-bold text-[13px] text-[#111111] tracking-wide">
                      Recent Searches
                    </h3>
                    {isAuthenticated && (
                      <span className="px-1.5 py-0.5 bg-emerald-50 border border-emerald-200 text-emerald-800 font-space text-[8.5px] font-bold uppercase tracking-wider">
                        Synced
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {onClearRecentSearches && (
                      <button
                        type="button"
                        onClick={onClearRecentSearches}
                        className="font-space text-[11px] font-semibold text-[#71717A] hover:text-[#111111] underline cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onClose}
                      className="text-[#71717A] hover:text-[#111111] p-1 -mr-1 transition-colors cursor-pointer"
                      aria-label="Close search dropdown"
                    >
                      <span className="material-symbols-outlined text-[20px]">close</span>
                    </button>
                  </div>
                </div>
                <div className="flex overflow-x-auto no-scrollbar gap-2 pb-1 md:flex-wrap">
                  {recentSearches.slice(0, 6).map((item) => (
                    <div
                      key={`${item.id}-${item.query}`}
                      className="shrink-0 flex items-center bg-[#F9FAFB] border border-[#E5E7EB] hover:border-[#111111] transition-all group"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectPopularSearch(item.query)}
                        className="whitespace-nowrap flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 text-[#111111] font-hanken text-[12.5px] cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[14px] text-[#71717A] group-hover:text-[#111111]">
                          history
                        </span>
                        <span>{item.query}</span>
                      </button>
                      {onRemoveRecentSearch && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRemoveRecentSearch(item);
                          }}
                          className="pr-2 pl-1 py-1 text-[#9CA3AF] hover:text-primary-container transition-colors cursor-pointer"
                          aria-label={`Remove ${item.query} from recent searches`}
                        >
                          <span className="material-symbols-outlined text-[13px]">close</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 0B. Saved Searches (Authenticated Users) */}
            {savedSearches.length > 0 && (
              <div>
                <div className="flex items-center gap-1.5 mb-2">
                  <span className="material-symbols-outlined text-[15px] text-primary-container">
                    bookmark
                  </span>
                  <h3 className="font-space font-bold text-[13px] text-[#111111] tracking-wide">
                    Saved Searches
                  </h3>
                </div>
                <div className="flex overflow-x-auto no-scrollbar gap-2 pb-1 md:flex-wrap">
                  {savedSearches.slice(0, 5).map((saved) => (
                    <div
                      key={saved.id}
                      className="shrink-0 flex items-center bg-[#111111] text-white border border-[#111111]"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (onSelectSavedSearch) {
                            onSelectSavedSearch(saved);
                          } else if (saved.query) {
                            onSelectPopularSearch(saved.query);
                          }
                          onClose();
                        }}
                        className="whitespace-nowrap flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 font-space text-[11px] font-bold uppercase tracking-wider hover:text-primary-container transition-colors cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[13px] text-primary-container">
                          bookmark
                        </span>
                        <span>{saved.label}</span>
                      </button>
                      {onDeleteSavedSearch && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteSavedSearch(saved.id);
                          }}
                          className="pr-2 pl-1 py-1 text-[#A1A1AA] hover:text-white transition-colors cursor-pointer"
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

            {/* 1. Trending Searches (Live from Turso search_analytics) */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[15px] text-primary-container">
                    trending_up
                  </span>
                  <h3 className="font-space font-bold text-[14px] text-[#111111] tracking-wide">
                    Trending Searches
                  </h3>
                </div>
                {recentSearches.length === 0 && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="text-[#71717A] hover:text-[#111111] p-1 -mr-1 transition-colors cursor-pointer"
                    aria-label="Close search dropdown"
                  >
                    <span className="material-symbols-outlined text-[20px]">close</span>
                  </button>
                )}
              </div>

              <div className="flex overflow-x-auto no-scrollbar gap-2 pb-1 md:flex-wrap">
                {activeTrending.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => onSelectPopularSearch(term)}
                    className="shrink-0 whitespace-nowrap flex items-center gap-1.5 px-3 py-1.5 bg-[#FFFFFF] border border-[#E5E7EB] hover:border-[#111111] hover:bg-[#F9FAFB] transition-all text-[#111111] font-hanken text-[13px] rounded-none group cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[15px] text-[#9CA3AF] group-hover:text-[#111111] transition-colors">
                      search
                    </span>
                    <span>{term}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* 2. Categories */}
            <div>
              <h3 className="font-space font-bold text-[14px] text-[#111111] tracking-wide mb-2.5">
                Categories
              </h3>
              <div className="flex overflow-x-auto no-scrollbar gap-2 pb-1 md:flex-wrap">
                {SEARCH_CATEGORIES.map((cat) => (
                  <button
                    key={cat.label}
                    type="button"
                    onClick={() => {
                      if (cat.type === 'sale') {
                        onSelectSale();
                      } else if (cat.key) {
                        onSelectCategory(cat.key);
                      }
                      onClose();
                    }}
                    className="shrink-0 whitespace-nowrap px-3.5 py-1.5 bg-[#FFFFFF] border border-[#E5E7EB] hover:border-[#111111] hover:bg-[#111111] hover:text-[#FFFFFF] text-[#111111] font-space text-[12px] font-semibold tracking-wider transition-all uppercase rounded-none cursor-pointer"
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* ----------------- RIGHT COLUMN (Stacked on mobile) ----------------- */}
          <div className="flex flex-col justify-between mt-2 md:mt-0">
            {/* 1. Highlight Banner */}
            <div>
              <h3 className="font-space font-bold text-[14px] text-[#111111] tracking-wide mb-2.5">
                Highlight
              </h3>

              <div
                onClick={() => {
                  if (highlightProduct) {
                    onSelectProduct(highlightProduct);
                  }
                  onClose();
                }}
                className="relative overflow-hidden bg-gradient-to-r from-[#F4F4F5] via-[#ECECEE] to-[#E4E4E7] border border-[#E5E7EB] hover:border-[#111111] transition-all p-4 sm:p-4.5 rounded-none cursor-pointer flex items-center justify-between min-h-[135px] group"
              >
                <div className="z-10 max-w-[55%]">
                  <div className="flex items-center gap-1 text-[#111111]">
                    <span className="material-symbols-outlined text-[15px] text-primary-container">
                      sports_motorsports
                    </span>
                    <span className="font-space font-bold text-[9px] sm:text-[10px] tracking-wider uppercase text-[#52525B]">
                      FLAGSHIP RACING
                    </span>
                  </div>

                  <div className="font-anton text-[22px] sm:text-[26px] tracking-wide text-[#111111] uppercase leading-none mt-1">
                    FOREVER APEX
                  </div>

                  <p className="font-space text-[9px] sm:text-[10px] text-[#71717A] uppercase tracking-wider mt-0.5 mb-2.5">
                    There Can Only Be One Crown
                  </p>

                  <span className="inline-block px-2.5 py-1 bg-white border border-[#111111] text-[#111111] group-hover:bg-[#111111] group-hover:text-white font-space font-bold text-[9px] uppercase tracking-widest transition-colors shadow-sm">
                    SHOP JMC FLAGSHIP
                  </span>
                </div>

                <div className="relative pr-6 flex items-center justify-center">
                  <img
                    src={highlightProduct?.image || '/uploads/jmc-motor-cbr500r-2021.jpg'}
                    alt="Highlight Motorcycle"
                    className="w-32 sm:w-40 md:w-44 h-24 object-contain drop-shadow-md transform group-hover:scale-105 transition-transform duration-300"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = '/uploads/jmc-motor-cbr500r-2021.jpg';
                    }}
                  />
                </div>

                <div className="absolute right-0 top-0 bottom-0 w-6 bg-[#111111] text-white flex items-center justify-center [writing-mode:vertical-rl] rotate-180 font-anton text-[9px] tracking-[0.25em] uppercase select-none">
                  MOTO LOCKER
                </div>
              </div>
            </div>

            {/* 2. Shop by Brands */}
            <div className="mt-5 sm:mt-7">
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="font-space font-bold text-[14px] text-[#111111] tracking-wide">
                  Shop by Brands
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    onSelectBrand('ALL');
                    onClose();
                  }}
                  className="font-space text-[12px] font-semibold text-[#71717A] hover:text-[#111111] flex items-center gap-1 group transition-colors cursor-pointer"
                >
                  <span>See All</span>
                  <span className="material-symbols-outlined text-[14px] group-hover:translate-x-0.5 transition-transform">
                    arrow_forward
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {displayBrands.map((brand) => (
                  <button
                    key={brand.id}
                    type="button"
                    onClick={() => {
                      onSelectBrand(brand.name.split(' ')[0]);
                      onClose();
                    }}
                    className="h-11 sm:h-12 flex items-center justify-center px-1.5 py-1 border border-[#F3F4F6] hover:border-[#111111] hover:bg-[#F9FAFB] transition-all group rounded-none cursor-pointer overflow-hidden"
                    title={`Shop ${brand.name}`}
                  >
                    <div className="transform scale-[0.66] sm:scale-[0.74] origin-center shrink-0">
                      {brand.renderLogo(
                        'text-[#111111] group-hover:text-primary-container transition-colors'
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ========================================================
            STATE 2: LIVE RANKED SEARCH RESULTS
        ======================================================== */
        <div>
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E5E7EB] mb-4 flex-wrap">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-space font-bold text-[12px] sm:text-[13px] text-[#111111] uppercase tracking-wider truncate max-w-[190px] sm:max-w-[280px]">
                Results for &ldquo;{searchQuery}&rdquo;
              </span>
              <span className="bg-[#111111] text-white font-space font-bold text-[10px] sm:text-[11px] px-2 py-0.5 shrink-0">
                {isSearching ? 'SEARCHING...' : `${matchingProducts.length} FOUND`}
              </span>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              {onSaveCurrentSearch && (
                <button
                  type="button"
                  disabled={isAlreadySaved}
                  onClick={() => onSaveCurrentSearch(searchQuery.trim())}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 border font-space text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                    isAlreadySaved
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800 cursor-default'
                      : 'bg-[#FFFFFF] border-[#111111] text-[#111111] hover:bg-[#111111] hover:text-white'
                  }`}
                >
                  <span className="material-symbols-outlined text-[13px]">
                    {isAlreadySaved ? 'bookmark_added' : 'bookmark_add'}
                  </span>
                  <span>{isAlreadySaved ? 'Saved' : 'Save Search'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-[12px] font-space text-[#71717A] hover:text-[#111111] underline transition-colors cursor-pointer"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={onClose}
                className="text-[#71717A] hover:text-[#111111] p-1 transition-colors cursor-pointer"
                aria-label="Close search"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
          </div>

          {matchingProducts.length > 0 ? (
            <div className="flex flex-col gap-2 max-h-[360px] overflow-y-auto pr-1">
              {matchingProducts.map((bike) => {
                const isFav = Boolean(bike.isFavorited || favSet.has(bike.id));
                return (
                  <div
                    key={bike.id}
                    onClick={() => {
                      onSelectProduct(bike);
                      onClose();
                    }}
                    className="flex items-center justify-between p-2.5 bg-[#FFFFFF] hover:bg-[#F9FAFB] border border-[#E5E7EB] hover:border-[#111111] transition-all cursor-pointer group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative w-14 sm:w-16 h-11 sm:h-12 bg-[#F3F4F6] flex items-center justify-center shrink-0 overflow-hidden border border-[#E5E7EB]">
                        <img
                          src={bike.image}
                          alt={bike.name}
                          className="w-full h-full object-contain transform group-hover:scale-105 transition-transform"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = '/uploads/jmc-motor-cbr500r-2021.jpg';
                          }}
                        />
                        {isFav && (
                          <span
                            title="Saved in your favorites"
                            className="absolute top-0.5 right-0.5 w-4 h-4 bg-white/90 flex items-center justify-center text-primary-container"
                          >
                            <span className="material-symbols-outlined text-[12px]">favorite</span>
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <span className="font-space font-bold text-[9px] sm:text-[10px] text-primary-container uppercase tracking-wider">
                            {bike.brand}
                          </span>
                          <span className="text-[#D1D5DB] text-[10px]">•</span>
                          <span className="font-hanken text-[10px] sm:text-[11px] text-[#6B7280] truncate">
                            {bike.transmissionType}
                          </span>
                          {isFav && (
                            <span className="px-1.5 py-0.2 bg-red-50 text-primary-container font-space text-[8.5px] font-bold uppercase tracking-wider">
                              Saved
                            </span>
                          )}
                        </div>
                        <h4 className="font-space font-bold text-[12px] sm:text-[13px] text-[#111111] truncate group-hover:text-primary-container transition-colors">
                          {bike.name}
                        </h4>
                        <p className="font-hanken text-[10px] sm:text-[11px] text-[#71717A] truncate">
                          {bike.engineSpec}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 sm:gap-3 shrink-0 ml-2">
                      <div className="text-right">
                        {bike.activeSale ? (
                          <>
                            <div className="font-space text-[9.5px] font-bold text-[#71717A] line-through leading-none">
                              {bike.originalPrice || bike.price}
                            </div>
                            <div className="font-space font-extrabold text-[12px] sm:text-[14px] text-primary-container leading-tight">
                              {bike.price}
                            </div>
                            <span className="inline-block mt-0.5 px-1.5 py-0.5 bg-primary-container text-white font-space text-[8px] font-extrabold uppercase tracking-wider">
                              {bike.activeSale.badgeText} {bike.activeSale.discountLabel}
                            </span>
                          </>
                        ) : (
                          <div className="font-space font-extrabold text-[12px] sm:text-[14px] text-[#111111]">
                            {bike.price}
                          </div>
                        )}
                      </div>
                      <span className="px-2 sm:px-2.5 py-1 bg-[#111111] group-hover:bg-primary-container text-white font-space font-bold text-[9px] sm:text-[10px] uppercase tracking-wider transition-colors shrink-0">
                        Specs
                      </span>
                    </div>
                  </div>
                );
              })}

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onViewAllResults();
                    onClose();
                  }}
                  className="w-full py-2.5 bg-[#111111] hover:bg-primary-container text-white font-space font-bold text-[11px] sm:text-[12px] uppercase tracking-wider transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>View all {matchingProducts.length} vehicles in Catalog</span>
                  <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="py-6 text-center">
              <span className="material-symbols-outlined text-4xl text-[#9CA3AF]">search_off</span>
              <p className="font-space font-bold text-[13px] sm:text-[14px] text-[#111111] mt-2">
                No vehicles found matching &ldquo;{searchQuery}&rdquo;
              </p>
              <p className="font-hanken text-[11px] sm:text-[12px] text-[#6B7280] mt-1 mb-4">
                Try searching by trending models or brands below:
              </p>
              <div className="flex overflow-x-auto sm:flex-wrap justify-start sm:justify-center gap-2 max-w-lg mx-auto pb-1 no-scrollbar">
                {activeTrending.slice(0, 6).map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => onSelectPopularSearch(term)}
                    className="shrink-0 flex items-center gap-1.5 px-3 py-1 bg-[#FFFFFF] border border-[#E5E7EB] hover:border-[#111111] hover:bg-[#F9FAFB] transition-all text-[#111111] font-hanken text-[12px] rounded-none group cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[14px] text-[#9CA3AF] group-hover:text-[#111111] transition-colors">
                      search
                    </span>
                    <span>{term}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
