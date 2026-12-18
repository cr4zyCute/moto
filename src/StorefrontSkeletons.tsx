import React from 'react';

/**
 * Hero Slider Skeleton — matches exact 1440:470 aspect ratio & min-h-[210px]
 * inside the Homepage Tier 4 hero section.
 */
export const HeroSliderSkeleton: React.FC = () => (
  <div
    role="status"
    aria-label="Loading hero banners"
    className="absolute inset-0 z-20 bg-[#0B0B0F] overflow-hidden flex items-center justify-center"
  >
    <div className="w-full h-full skeleton-dark" />
    {/* Left & Right arrow placeholders */}
    <div className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 w-9 h-9 bg-white/5 border border-white/10" />
    <div className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 w-9 h-9 bg-white/5 border border-white/10" />
    {/* Bottom pagination dot placeholders */}
    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2.5">
      <span className="w-2.5 h-2.5 rounded-full bg-white/30" />
      <span className="w-2 h-2 rounded-full bg-white/15" />
      <span className="w-2 h-2 rounded-full bg-white/15" />
    </div>
    <span className="sr-only">Loading hero banners...</span>
  </div>
);

/**
 * Bottom 4-Column Edge-to-Edge Promo Strip Skeleton — matches exact
 * grid-cols-2 lg:grid-cols-4 gap-0 and h-[170px] sm:h-[220px] cards.
 */
export const HeroPromoStripSkeleton: React.FC = () => (
  <div
    role="status"
    aria-label="Loading featured brand promos"
    className="w-full grid grid-cols-2 lg:grid-cols-4 gap-0"
  >
    {[0, 1, 2, 3].map((idx) => {
      const borderClasses =
        idx === 0
          ? 'border-r border-b lg:border-b-0 border-[#27272A]'
          : idx === 1
            ? 'lg:border-r border-b lg:border-b-0 border-[#27272A]'
            : idx === 2
              ? 'border-r border-[#27272A]'
              : '';
      return (
        <div
          key={idx}
          className={`relative h-[170px] sm:h-[220px] overflow-hidden ${borderClasses} bg-[#111114]`}
        >
          <div className="absolute inset-0 skeleton-dark opacity-70" />
          <div className="absolute inset-0 p-3.5 sm:p-5 flex flex-col justify-between z-10">
            <div>
              <div className="h-4 w-28 sm:w-36 skeleton-dark border border-white/10" />
            </div>
            <div className="space-y-2">
              <div className="h-5 sm:h-6 w-3/4 skeleton-dark" />
              <div className="h-3.5 w-1/2 skeleton-dark" />
            </div>
          </div>
        </div>
      );
    })}
    <span className="sr-only">Loading promotional cards...</span>
  </div>
);

/**
 * Homepage Horizontal Vehicle Row Skeleton (New Arrival Motors & New Arrival Cars & 4x4)
 * Matches exact card width w-[218px] sm:w-[248px], h-[220px] image stage, divider, and p-4 info block.
 */
export const HomepageVehicleRowSkeleton: React.FC<{
  variant: 'motor' | 'car';
  count?: number;
}> = ({ variant, count = 6 }) => (
  <div
    role="status"
    aria-label={
      variant === 'car'
        ? 'Loading new arrival cars and 4x4 vehicles'
        : 'Loading new arrival motorcycles'
    }
    className="flex items-stretch gap-4 sm:gap-5 overflow-x-hidden pr-4 sm:pr-6 md:pr-10 pt-1 pb-4"
  >
    {Array.from({ length: count }).map((_, idx) => (
      <article
        key={idx}
        aria-hidden="true"
        className="w-[232px] sm:w-[264px] shrink-0 bg-[#FFFFFF] rounded-none p-2.5 border border-[#ECEEF2] shadow-[0_8px_24px_rgba(15,23,42,0.06)] flex flex-col"
      >
        <div className="relative aspect-[1/0.94] w-full rounded-none overflow-hidden skeleton-light">
          <span className="absolute top-2.5 right-2.5 w-9 h-9 rounded-full bg-white/60 block" />
        </div>

        <div className="px-2.5 pt-3.5 pb-2 flex flex-col flex-1 justify-between">
          <div>
            <div className="h-4 w-4/5 rounded skeleton-light" />
            <div className="h-3 w-full rounded skeleton-light mt-2" />
            <div className="h-3 w-2/3 rounded skeleton-light mt-1.5" />
          </div>
          <div className="h-4 w-24 rounded skeleton-light mt-3.5" />
        </div>
      </article>
    ))}
    <span className="sr-only">Loading vehicles...</span>
  </div>
);

/**
 * Homepage / About Us 9:16 Short Reels Carousel Skeleton
 * Matches h-[calc(100vh-200px)] min-h-[340px] max-h-[520px] aspect-[9/16] rounded-[18px]
 */
export const ShortReelsRowSkeleton: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <div
    role="status"
    aria-label="Loading short reels"
    className="flex gap-4 sm:gap-5 overflow-x-hidden py-2 -mx-2 px-2"
  >
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        aria-hidden="true"
        className="h-[calc(100vh-200px)] min-h-[340px] max-h-[520px] aspect-[9/16] w-auto shrink-0 relative rounded-[18px] overflow-hidden border border-[#27272A] bg-[#141418] flex flex-col justify-between p-4"
      >
        <div className="absolute inset-0 skeleton-dark opacity-75" />
        <div className="relative z-10 flex items-center justify-between">
          <div className="h-5 w-20 rounded-full bg-white/10" />
          <div className="h-7 w-7 rounded-full bg-white/10" />
        </div>
        <div className="relative z-10 self-center w-14 h-14 rounded-full bg-white/10 border border-white/15" />
        <div className="relative z-10 space-y-2">
          <div className="h-4 w-4/5 bg-white/10" />
          <div className="h-3 w-3/5 bg-white/10" />
        </div>
      </div>
    ))}
    <span className="sr-only">Loading short reels...</span>
  </div>
);

/**
 * All Products Sidebar Brand Filter List Skeleton
 */
export const CatalogSidebarBrandsSkeleton: React.FC<{ count?: number }> = ({ count = 7 }) => (
  <div role="status" aria-label="Loading factory brands" className="space-y-1.5">
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        aria-hidden="true"
        className="w-full flex items-center justify-between px-3 py-2 border border-[#E5E7EB] bg-[#F9FAFB]"
      >
        <div className="h-3.5 w-28 skeleton-light" />
        <div className="w-3.5 h-3.5 skeleton-light" />
      </div>
    ))}
    <span className="sr-only">Loading brands...</span>
  </div>
);

/**
 * All Products 3-Column Catalog Grid Skeleton
 * Matches grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5 and exact card anatomy:
 * h-[225px] image stage + divider + brand/SKU + title + engine/power box + price/swatches + 2 buttons.
 */
export const CatalogProductGridSkeleton: React.FC<{ count?: number }> = ({ count = 6 }) => (
  <div
    role="status"
    aria-label="Loading catalog vehicles"
    className="grid grid-cols-2 xl:grid-cols-3 gap-2.5 sm:gap-5"
  >
    {Array.from({ length: count }).map((_, idx) => (
      <article
        key={idx}
        aria-hidden="true"
        className="bg-[#FFFFFF] rounded-none p-3 border border-[#ECEEF2] shadow-[0_8px_24px_rgba(15,23,42,0.06)] flex flex-col"
      >
        <div className="relative aspect-[1/0.94] w-full rounded-none overflow-hidden skeleton-light">
          <span className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/60 block" />
        </div>

        <div className="px-2.5 pt-4 pb-2 flex-1 flex flex-col justify-between">
          <div>
            <div className="h-4 w-3/4 rounded skeleton-light" />
            <div className="h-3 w-full rounded skeleton-light mt-2" />
            <div className="h-3 w-2/3 rounded skeleton-light mt-1.5" />
          </div>
          <div className="h-5 w-28 rounded skeleton-light mt-4" />
        </div>
      </article>
    ))}
    <span className="sr-only">Loading products...</span>
  </div>
);

/**
 * Dedicated Vehicle Detail / Preview Page Skeleton
 * Matches exact activePage === 'product-detail' layout:
 * - Breadcrumb bar
 * - 12-col split: Left 6-col gallery (h-[260px] sm:h-[360px] lg:h-[430px]), thumbnails, branch picker, 3 perks
 * - Right 6-col brand/status, title, timestamp, price/papers card, 2 CTA buttons, description box, 6-spec grid
 * - Related Vehicles 4-column strip
 */
export const VehicleDetailPageSkeleton: React.FC = () => (
  <section
    role="status"
    aria-label="Loading vehicle details"
    className="w-full bg-[#FFFFFF] text-[#111111] border-b border-[#E5E7EB]"
  >
    {/* Top Breadcrumb & Back Bar */}
    <div className="w-full bg-[#FAFAFA] border-b border-[#E5E7EB]">
      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 md:px-10 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="h-7 w-28 skeleton-light" />
          <div className="hidden sm:block h-3.5 w-12 skeleton-light" />
          <div className="hidden sm:block h-3.5 w-16 skeleton-light" />
          <div className="h-3.5 w-36 sm:w-52 skeleton-light" />
        </div>
        <div className="flex items-center gap-2">
          <div className="hidden md:block h-7 w-28 skeleton-light" />
          <div className="h-8 w-20 skeleton-light" />
        </div>
      </div>
    </div>

    {/* Main 2-Column Full Vehicle Detail Layout */}
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 md:px-10 py-6 sm:py-8 lg:py-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
        {/* LEFT COLUMN (6 Cols): Main Photo + Thumbnails + Showroom Selector + Perks */}
        <div className="lg:col-span-6 space-y-4">
          <div className="relative h-[260px] sm:h-[360px] lg:h-[430px] w-full bg-[#F4F4F5] border border-[#E5E7EB] overflow-hidden">
            <div className="w-full h-full skeleton-light" />
            <div className="absolute top-3 left-3 h-6 w-28 bg-white/70" />
            <div className="absolute top-3 right-3 h-6 w-20 bg-white/70" />
          </div>

          {/* Horizontal Thumbnail Strip */}
          <div className="flex items-center gap-2 overflow-hidden pb-1">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="w-20 h-14 shrink-0 border border-[#E5E7EB] skeleton-light"
              />
            ))}
          </div>

          {/* Showroom Branch Picker + Perks Row */}
          <div className="space-y-2.5">
            <div className="bg-[#FAFAFA] border border-[#E5E7EB] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="h-3.5 w-44 skeleton-light" />
                <div className="h-3.5 w-24 skeleton-light" />
              </div>
              <div className="w-full h-9 skeleton-light" />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="bg-[#FAFAFA] border border-[#E5E7EB] py-3 px-2 flex flex-col items-center gap-1.5"
                >
                  <div className="w-5 h-5 rounded-full skeleton-light" />
                  <div className="h-2.5 w-20 skeleton-light" />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (6 Cols): Title, Price, CTAs, Description & Specs */}
        <div className="lg:col-span-6 space-y-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="h-3.5 w-40 skeleton-light" />
              <div className="h-5 w-32 skeleton-light" />
            </div>
            <div className="h-9 sm:h-11 w-5/6 skeleton-light mt-2" />
            <div className="h-9 sm:h-11 w-1/2 skeleton-light mt-1.5" />
            <div className="h-5 w-48 skeleton-light mt-3" />
          </div>

          {/* Price & Papers Card */}
          <div className="bg-[#FAFAFA] border border-[#E5E7EB] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-2">
              <div className="h-3 w-28 skeleton-light" />
              <div className="h-9 sm:h-10 w-44 skeleton-light" />
            </div>
            <div className="h-12 w-44 skeleton-light self-start sm:self-center" />
          </div>

          {/* Primary Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-7 h-12 skeleton-light" />
            <div className="sm:col-span-5 h-12 skeleton-light" />
          </div>

          {/* Full Unit Details & Description Box */}
          <div className="bg-[#FAFAFA] border border-[#E5E7EB] p-4 space-y-2.5">
            <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
              <div className="h-3.5 w-40 skeleton-light" />
              <div className="h-3 w-24 skeleton-light" />
            </div>
            <div className="h-3.5 w-full skeleton-light" />
            <div className="h-3.5 w-11/12 skeleton-light" />
            <div className="h-3.5 w-4/5 skeleton-light" />
          </div>

          {/* Key Specifications Grid */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="h-3.5 w-32 skeleton-light" />
              <div className="h-3.5 w-24 skeleton-light" />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[0, 1, 2, 3, 4, 5].map((idx) => (
                <div
                  key={idx}
                  className="bg-[#FAFAFA] border border-[#E5E7EB] px-3 py-2.5 space-y-1.5"
                >
                  <div className="h-2.5 w-16 skeleton-light" />
                  <div className="h-3.5 w-24 skeleton-light" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Related Vehicles Strip Skeleton */}
      <div className="mt-12 pt-8 border-t border-[#E5E7EB]">
        <div className="flex items-center justify-between gap-3 mb-5">
          <div className="h-7 w-60 skeleton-light" />
          <div className="h-8 w-24 skeleton-light" />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="bg-[#FFFFFF] border border-[#E5E7EB] flex flex-col">
              <div className="h-[160px] sm:h-[190px] w-full p-3 border-b border-[#F4F4F5] flex items-center justify-center">
                <div className="w-full h-full skeleton-light" />
              </div>
              <div className="p-3 space-y-2">
                <div className="h-3 w-16 skeleton-light" />
                <div className="h-3.5 w-full skeleton-light" />
                <div className="h-5 w-24 skeleton-light mt-2" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
    <span className="sr-only">Loading vehicle details...</span>
  </section>
);
