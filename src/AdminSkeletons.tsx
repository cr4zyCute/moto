import React from 'react';

/**
 * Full Admin Shell Skeleton shown while /api/admin/session is verifying.
 * Prevents blank screen flash on initial load / reload.
 */
export const AdminSessionSkeleton: React.FC = () => (
  <div
    role="status"
    aria-label="Verifying admin session"
    className="min-h-[100dvh] w-full bg-[#F4F4F5] text-[#111111] flex flex-col lg:flex-row overflow-x-clip"
  >
    {/* Desktop Sidebar Skeleton */}
    <aside className="hidden lg:flex w-64 bg-[#111111] border-r border-[#27272A] p-4 flex-col justify-between shrink-0">
      <div className="space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b border-[#27272A]">
          <div className="w-10 h-10 rounded-full skeleton-dark shrink-0" />
          <div className="space-y-1.5 flex-1">
            <div className="h-4 w-28 skeleton-dark" />
            <div className="h-2.5 w-20 skeleton-dark" />
          </div>
        </div>
        <div className="space-y-2">
          {[0, 1, 2, 3, 4].map((idx) => (
            <div key={idx} className="h-10 w-full skeleton-dark border border-[#27272A]" />
          ))}
        </div>
      </div>
      <div className="space-y-2 pt-4 border-t border-[#27272A]">
        <div className="h-9 w-full skeleton-dark" />
        <div className="h-9 w-full skeleton-dark" />
      </div>
    </aside>

    {/* Right Main Workspace Skeleton */}
    <div className="flex-1 min-w-0 flex flex-col">
      <header className="bg-[#FFFFFF] border-b border-[#E5E7EB] px-3.5 sm:px-6 py-3.5 flex items-center justify-between gap-4">
        <div className="h-6 w-56 skeleton-light" />
        <div className="h-9 w-28 skeleton-light" />
      </header>
      <AdminDashboardSkeleton />
    </div>
    <span className="sr-only">Verifying admin session...</span>
  </div>
);

/**
 * 01 // STOREFRONT OVERVIEW (Admin Dashboard) Skeleton
 * Matches exact 4 KPI cards (3 light + 1 dark), Turso Cloud Analytics panel with circular gauge,
 * 2-column Category/Brand tables, and Recent Activity Log.
 */
export const AdminDashboardSkeleton: React.FC = () => (
  <div
    role="status"
    aria-label="Loading admin dashboard"
    className="p-3.5 sm:p-5 lg:p-6 space-y-4 sm:space-y-6"
  >
    {/* 4 Overview KPI Cards */}
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {[0, 1, 2, 3].map((idx) => {
        const isDark = idx === 3;
        return (
          <div
            key={idx}
            aria-hidden="true"
            className={`${
              isDark
                ? 'bg-[#111111] border-[#27272A]'
                : 'bg-[#FFFFFF] border-[#E5E7EB]'
            } border p-3.5 sm:p-5 flex flex-col justify-between min-h-[150px]`}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className={`h-3 w-24 ${isDark ? 'skeleton-dark' : 'skeleton-light'}`} />
                <div className={`h-3 w-14 ${isDark ? 'skeleton-dark' : 'skeleton-light'}`} />
              </div>
              <div className={`h-8 sm:h-9 w-24 mt-2.5 ${isDark ? 'skeleton-dark' : 'skeleton-light'}`} />
            </div>
            {/* Sparkline Graph Area */}
            <div className={`h-11 w-full mt-3 ${isDark ? 'skeleton-dark' : 'skeleton-light'}`} />
          </div>
        );
      })}
    </div>

    {/* Turso Cloud Database Analytics Skeleton */}
    <div className="bg-[#FFFFFF] border border-[#E5E7EB] overflow-hidden" aria-hidden="true">
      <div className="bg-[#111111] px-4 sm:px-5 py-3.5 border-b border-[#27272A] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="h-5 w-28 skeleton-dark" />
          <div className="h-5 w-52 skeleton-dark" />
        </div>
        <div className="h-7 w-28 skeleton-dark" />
      </div>

      <div className="p-4 sm:p-5 space-y-5">
        {/* 4 Cloud Storage & Payload KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {/* Card 1 with 76x76 Circular Ring Gauge */}
          <div className="bg-[#FAFAFA] border border-[#E5E7EB] p-3.5 flex items-center justify-between gap-3">
            <div className="space-y-2 flex-1">
              <div className="h-3 w-28 skeleton-light" />
              <div className="h-7 w-20 skeleton-light" />
              <div className="h-2.5 w-24 skeleton-light" />
            </div>
            <div className="w-[76px] h-[76px] rounded-full border-[7px] border-[#E5E7EB] shrink-0 skeleton-light" />
          </div>

          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="bg-[#FAFAFA] border border-[#E5E7EB] p-3.5 flex flex-col justify-between min-h-[104px]"
            >
              <div className="space-y-2">
                <div className="h-3 w-28 skeleton-light" />
                <div className="h-7 w-24 skeleton-light" />
              </div>
              <div className="h-3 w-36 skeleton-light mt-2" />
            </div>
          ))}
        </div>

        {/* Table Row Distribution Bars */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[0, 1, 2, 3, 4, 5].map((idx) => (
            <div key={idx} className="bg-[#FAFAFA] border border-[#E5E7EB] p-3 space-y-2">
              <div className="flex items-center justify-between">
                <div className="h-3 w-24 skeleton-light" />
                <div className="h-3 w-12 skeleton-light" />
              </div>
              <div className="h-2 w-full skeleton-light" />
            </div>
          ))}
        </div>
      </div>
    </div>

    {/* Category & Brand Breakdown Tables */}
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6" aria-hidden="true">
      {[0, 1].map((tblIdx) => (
        <div key={tblIdx} className="bg-[#FFFFFF] border border-[#E5E7EB]">
          <div className="px-4 sm:px-5 py-3.5 border-b border-[#E5E7EB] flex items-center justify-between gap-2">
            <div className="h-3.5 w-40 skeleton-light" />
            <div className="h-3 w-28 skeleton-light" />
          </div>
          <div className="p-3 sm:p-4 space-y-2.5">
            {[0, 1, 2, 3, 4].map((rowIdx) => (
              <div
                key={rowIdx}
                className="flex items-center justify-between gap-4 py-1.5 border-b border-[#F4F4F5] last:border-0"
              >
                <div className="h-3.5 w-28 skeleton-light" />
                <div className="h-3.5 w-10 skeleton-light" />
                <div className="h-3.5 w-24 skeleton-light" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>

    {/* Recent Activity Log Skeleton */}
    <div className="bg-[#FFFFFF] border border-[#E5E7EB]" aria-hidden="true">
      <div className="px-4 sm:px-5 py-3.5 border-b border-[#E5E7EB] flex items-center justify-between gap-2">
        <div className="h-3.5 w-36 skeleton-light" />
        <div className="h-3 w-20 skeleton-light" />
      </div>
      <div className="divide-y divide-[#E5E7EB]">
        {[0, 1, 2, 3].map((idx) => (
          <div key={idx} className="px-4 sm:px-5 py-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <div className="h-5 w-24 skeleton-light shrink-0" />
              <div className="h-3.5 w-2/3 skeleton-light" />
            </div>
            <div className="h-3.5 w-28 skeleton-light shrink-0 hidden sm:block" />
          </div>
        ))}
      </div>
    </div>

    <span className="sr-only">Loading admin dashboard metrics...</span>
  </div>
);

/**
 * 02 // VEHICLE INVENTORY Skeleton
 * Matches Mobile/Tablet Card Grid (< 1024px) AND Desktop SQLite Data Table (>= 1024px)
 * with exact column structure and row heights.
 */
export const AdminInventorySkeleton: React.FC<{ rows?: number }> = ({ rows = 7 }) => (
  <div role="status" aria-label="Loading vehicle inventory">
    {/* Mobile & Tablet Card Grid Skeleton (< 1024px) */}
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:hidden gap-3" aria-hidden="true">
      {Array.from({ length: Math.min(rows, 6) }).map((_, idx) => (
        <div
          key={idx}
          className="bg-[#FFFFFF] border border-[#E5E7EB] p-3.5 flex flex-col justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <div className="w-16 h-14 border border-[#E5E7EB] skeleton-light shrink-0" />
            <div className="flex-1 min-w-0 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="h-3.5 w-20 skeleton-light" />
                <div className="h-4 w-20 skeleton-light" />
              </div>
              <div className="h-3.5 w-full skeleton-light" />
              <div className="flex items-center gap-1.5">
                <div className="h-4 w-16 skeleton-light" />
                <div className="h-4 w-20 skeleton-light" />
              </div>
              <div className="h-3 w-36 skeleton-light" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#F4F4F5]">
            <div className="min-h-[44px] skeleton-light" />
            <div className="min-h-[44px] skeleton-light" />
          </div>
        </div>
      ))}
    </div>

    {/* Desktop SQLite Data Table Skeleton (>= 1024px) */}
    <div
      className="hidden lg:block bg-[#FFFFFF] border border-[#E5E7EB] overflow-x-auto"
      aria-hidden="true"
    >
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB] font-space text-[10px] font-bold text-[#6B7280] uppercase whitespace-nowrap">
            <th className="py-3 px-2 xl:px-3 2xl:px-4">IMAGE</th>
            <th className="hidden 2xl:table-cell py-3 px-2 xl:px-3 2xl:px-4">SKU</th>
            <th className="py-3 px-2 xl:px-3 2xl:px-4">BRAND / MODEL</th>
            <th className="py-3 px-2 xl:px-3 2xl:px-4">CATEGORY</th>
            <th className="py-3 px-2 xl:px-3 2xl:px-4">NEW ARRIVAL</th>
            <th className="hidden 2xl:table-cell py-3 px-2 xl:px-3 2xl:px-4">SPEC</th>
            <th className="hidden xl:table-cell py-3 px-2 xl:px-3 2xl:px-4">UPLOADED</th>
            <th className="py-3 px-2 xl:px-3 2xl:px-4 text-right">PRICE (₱)</th>
            <th className="py-3 px-2 xl:px-3 2xl:px-4 text-right">ACTIONS</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E5E7EB]">
          {Array.from({ length: rows }).map((_, idx) => (
            <tr key={idx}>
              <td className="py-3 px-2 xl:px-3 2xl:px-4">
                <div className="w-16 h-12 border border-[#E5E7EB] skeleton-light" />
              </td>
              <td className="hidden 2xl:table-cell py-3 px-2 xl:px-3 2xl:px-4">
                <div className="h-3.5 w-20 skeleton-light" />
              </td>
              <td className="py-3 px-2 xl:px-3 2xl:px-4">
                <div className="space-y-1.5">
                  <div className="h-3 w-20 skeleton-light" />
                  <div className="h-3.5 w-48 skeleton-light" />
                </div>
              </td>
              <td className="py-3 px-2 xl:px-3 2xl:px-4">
                <div className="h-5 w-20 skeleton-light" />
              </td>
              <td className="py-3 px-2 xl:px-3 2xl:px-4">
                <div className="h-6 w-28 skeleton-light" />
              </td>
              <td className="hidden 2xl:table-cell py-3 px-2 xl:px-3 2xl:px-4">
                <div className="h-3.5 w-32 skeleton-light" />
              </td>
              <td className="hidden xl:table-cell py-3 px-2 xl:px-3 2xl:px-4">
                <div className="h-3.5 w-24 skeleton-light" />
              </td>
              <td className="py-3 px-2 xl:px-3 2xl:px-4">
                <div className="h-4 w-20 skeleton-light ml-auto" />
              </td>
              <td className="py-3 px-2 xl:px-3 2xl:px-4">
                <div className="flex items-center justify-end gap-1.5">
                  <div className="h-8 w-14 skeleton-light" />
                  <div className="h-8 w-16 skeleton-light" />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    <span className="sr-only">Loading vehicle inventory...</span>
  </div>
);

/**
 * 03 // HERO BANNERS & PROMOS — Sub-tab 01: Hero Carousel Slides Skeleton
 */
export const AdminHeroSlidesSkeleton: React.FC<{ count?: number }> = ({ count = 3 }) => (
  <div
    role="status"
    aria-label="Loading hero carousel slides"
    className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5"
  >
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        aria-hidden="true"
        className="bg-[#FFFFFF] border border-[#E5E7EB] flex flex-col justify-between"
      >
        <div>
          <div className="h-44 sm:h-48 w-full bg-[#111114] border-b border-[#E5E7EB] skeleton-dark" />
          <div className="p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="h-3 w-20 skeleton-light" />
              <div className="h-3 w-16 skeleton-light" />
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className="h-3 w-20 skeleton-light" />
              <div className="h-3 w-36 skeleton-light" />
            </div>
          </div>
        </div>
        <div className="p-3 bg-[#F9FAFB] border-t border-[#E5E7EB] grid grid-cols-3 gap-2">
          <div className="min-h-[44px] skeleton-light" />
          <div className="min-h-[44px] skeleton-light" />
          <div className="min-h-[44px] skeleton-light" />
        </div>
      </div>
    ))}
    <span className="sr-only">Loading hero carousel slides...</span>
  </div>
);

/**
 * 03 // HERO BANNERS & PROMOS — Sub-tab 02: Bottom Promo Strip (4 Cards) Skeleton
 */
export const AdminBottomPromoStripSkeleton: React.FC = () => (
  <div role="status" aria-label="Loading bottom promo strip" className="space-y-5">
    {/* Live 4-Card Dark Storefront Preview Skeleton */}
    <div className="bg-[#111111] border border-[#27272A] overflow-hidden" aria-hidden="true">
      <div className="px-4 py-2.5 bg-[#18181B] border-b border-[#27272A] flex items-center justify-between">
        <div className="h-3 w-64 skeleton-dark" />
        <div className="h-3 w-36 skeleton-dark" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-0">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="h-[140px] sm:h-[165px] border-r border-b lg:border-b-0 border-[#27272A] p-3 flex flex-col justify-between bg-[#141418]"
          >
            <div className="h-4 w-28 skeleton-dark" />
            <div className="space-y-1.5">
              <div className="h-4 w-3/4 skeleton-dark" />
              <div className="h-3 w-1/2 skeleton-dark" />
            </div>
          </div>
        ))}
      </div>
    </div>

    {/* 4 Promo Editor Cards Skeleton */}
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5" aria-hidden="true">
      {[0, 1, 2, 3].map((idx) => (
        <div key={idx} className="bg-[#FFFFFF] border border-[#E5E7EB] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
            <div className="h-6 w-20 skeleton-light" />
            <div className="h-9 w-36 skeleton-light" />
          </div>
          <div className="h-40 w-full skeleton-light" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[0, 1, 2, 3, 4, 5].map((f) => (
              <div key={f} className="space-y-1.5">
                <div className="h-3 w-24 skeleton-light" />
                <div className="h-10 w-full skeleton-light" />
              </div>
            ))}
          </div>
          <div className="pt-3 border-t border-[#E5E7EB] flex items-center justify-between gap-2">
            <div className="h-10 w-32 skeleton-light" />
            <div className="h-10 w-32 skeleton-light" />
          </div>
        </div>
      ))}
    </div>
    <span className="sr-only">Loading bottom promo strip cards...</span>
  </div>
);

/**
 * 04 // OFFICIAL SHORT REELS Skeleton
 * Matches grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5
 * with h-64 preview stage, source link row, and 2-button CRUD footer.
 */
export const AdminShortReelsSkeleton: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <div
    role="status"
    aria-label="Loading official short reels"
    className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5"
  >
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        aria-hidden="true"
        className="bg-[#FFFFFF] border border-[#E5E7EB] flex flex-col justify-between"
      >
        <div>
          <div className="relative h-64 w-full bg-[#111114] border-b border-[#E5E7EB] skeleton-dark p-3 flex items-start justify-between">
            <div className="h-4 w-20 bg-white/10" />
            <div className="h-4 w-16 bg-white/10" />
          </div>
          <div className="p-3.5 flex items-center justify-between gap-2">
            <div className="h-3 w-20 skeleton-light" />
            <div className="h-3 w-32 skeleton-light" />
          </div>
        </div>
        <div className="p-3 bg-[#F9FAFB] border-t border-[#E5E7EB] grid grid-cols-2 gap-2">
          <div className="min-h-[44px] skeleton-light" />
          <div className="min-h-[44px] skeleton-light" />
        </div>
      </div>
    ))}
    <span className="sr-only">Loading official short reels...</span>
  </div>
);

/**
 * 05 // WEBSITE PROFILE & BRANDING Skeleton
 * Matches the active profile sub-tab: identity, about, social, or map.
 */
export const AdminProfileSkeleton: React.FC<{
  subTab: 'identity' | 'about' | 'social' | 'map';
}> = ({ subTab }) => (
  <div role="status" aria-label="Loading website profile settings" className="space-y-5">
    {subTab === 'identity' && (
      <>
        {/* Live Storefront Header Preview Skeleton */}
        <div className="bg-white border border-[#D4D4D8] overflow-hidden" aria-hidden="true">
          <div className="px-4 py-2.5 bg-[#18181B] flex items-center justify-between">
            <div className="h-3 w-48 skeleton-dark" />
            <div className="h-3 w-36 skeleton-dark" />
          </div>
          <div className="bg-[#111111] px-4 py-2.5 flex justify-center">
            <div className="h-3 w-80 skeleton-dark" />
          </div>
          <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full skeleton-light shrink-0" />
              <div className="space-y-1.5">
                <div className="h-5 w-36 skeleton-light" />
                <div className="h-3 w-48 skeleton-light" />
              </div>
            </div>
            <div className="hidden sm:flex items-center gap-2">
              <div className="h-6 w-20 skeleton-light" />
              <div className="h-6 w-20 skeleton-light" />
            </div>
          </div>
        </div>

        {/* Identity & Contact Form Card Skeleton */}
        <div className="bg-[#FFFFFF] border border-[#E5E7EB] p-4 sm:p-6 space-y-5" aria-hidden="true">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <div key={idx} className="space-y-2">
                <div className="h-3 w-32 skeleton-light" />
                <div className="h-11 w-full skeleton-light" />
              </div>
            ))}
          </div>
          <div className="space-y-2">
            <div className="h-3 w-40 skeleton-light" />
            <div className="h-24 w-full skeleton-light" />
          </div>
          <div className="pt-3 border-t border-[#E5E7EB] flex justify-end">
            <div className="h-11 w-48 skeleton-light" />
          </div>
        </div>
      </>
    )}

    {subTab === 'about' && (
      <div className="space-y-5" aria-hidden="true">
        <div className="bg-[#FFFFFF] border border-[#E5E7EB] p-4 sm:p-6 space-y-4">
          <div className="h-4 w-56 skeleton-light" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="space-y-2">
                <div className="h-3 w-28 skeleton-light" />
                <div className="h-11 w-full skeleton-light" />
              </div>
            ))}
          </div>
        </div>
        <div className="bg-[#FFFFFF] border border-[#E5E7EB] p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap gap-2">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="h-10 w-36 skeleton-light" />
            ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="space-y-2">
                <div className="h-3 w-32 skeleton-light" />
                <div className="h-11 w-full skeleton-light" />
              </div>
            ))}
          </div>
        </div>
      </div>
    )}

    {subTab === 'social' && (
      <div className="bg-[#FFFFFF] border border-[#E5E7EB] p-4 sm:p-6 space-y-5" aria-hidden="true">
        <div className="h-4 w-48 skeleton-light" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="space-y-2">
              <div className="h-3 w-36 skeleton-light" />
              <div className="h-11 w-full skeleton-light" />
            </div>
          ))}
        </div>
        <div className="pt-3 border-t border-[#E5E7EB] flex justify-end">
          <div className="h-11 w-48 skeleton-light" />
        </div>
      </div>
    )}

    {subTab === 'map' && (
      <div className="space-y-5" aria-hidden="true">
        <div className="bg-[#FFFFFF] border border-[#E5E7EB] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="h-4 w-52 skeleton-light" />
            <div className="h-9 w-36 skeleton-light" />
          </div>
          <div className="h-64 w-full skeleton-light" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {[0, 1].map((idx) => (
            <div key={idx} className="bg-[#FFFFFF] border border-[#E5E7EB] p-4 sm:p-5 space-y-3">
              <div className="h-5 w-44 skeleton-light" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[0, 1, 2, 3].map((f) => (
                  <div key={f} className="space-y-1.5">
                    <div className="h-3 w-24 skeleton-light" />
                    <div className="h-10 w-full skeleton-light" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    )}
    <span className="sr-only">Loading website profile settings...</span>
  </div>
);
