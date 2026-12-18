import React, { useEffect, useMemo, useState } from 'react';
import { ConfirmActionModal } from './ConfirmActionModal';
import {
  ActiveProductSale,
  PromoDpMode,
  SaleCampaignRecord,
  SaleDiscountType,
  SaleItemOverrideType,
  computePromoDpPreview,
  computeSalePreview,
  encodePromoDpRule,
  formatPhpCurrency,
  parsePromoDpRule,
} from './salePricingTypes';

export interface SaleTabProductItem {
  id: string;
  sku: string;
  categoryKey: string;
  categoryBadge: string;
  transmissionType?: string;
  brand: string;
  name: string;
  price: string;
  numericPrice: number;
  originalPrice?: string;
  originalNumericPrice?: number;
  originalMonthlyPrice?: string;
  activeSale?: ActiveProductSale | null;
  monthlyPrice?: string;
  engineSpec?: string;
  powerSpec?: string;
  stockBranches?: string;
  description?: string;
  image: string;
  galleryImages?: string[];
  isNewArrival?: boolean;
}

interface DraftCampaignItem {
  productId: string;
  overrideType: SaleItemOverrideType;
  overrideValue: number;
  promoDownpayment?: string;
}

interface SaleCampaignsTabProps {
  campaigns: SaleCampaignRecord[];
  products: SaleTabProductItem[];
  loading: boolean;
  csrfToken: string;
  preselectedProductIds?: string[];
  onClearPreselected?: () => void;
  onRefreshAll: () => Promise<void>;
  onNotifySuccess: (badge: string, title: string, desc: string) => void;
  onNotifyError: (msg: string) => void;
}

function toDatetimeLocalValue(iso?: string): string {
  if (!iso) return '';
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return '';
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function fromDatetimeLocalValue(localVal: string): string {
  if (!localVal.trim()) return '';
  const d = new Date(localVal);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString();
}

function formatShortDateTime(iso?: string): string {
  if (!iso) return '—';
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return '—';
  return new Date(ts).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function getBaseNumericPrice(p: SaleTabProductItem): number {
  return typeof p.originalNumericPrice === 'number' && p.originalNumericPrice > 0
    ? p.originalNumericPrice
    : p.numericPrice;
}

export const SaleCampaignsTab: React.FC<SaleCampaignsTabProps> = ({
  campaigns,
  products,
  loading,
  csrfToken,
  preselectedProductIds,
  onClearPreselected,
  onRefreshAll,
  onNotifySuccess,
  onNotifyError,
}) => {
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteCampaign, setConfirmDeleteCampaign] = useState<SaleCampaignRecord | null>(
    null
  );
  const [quickViewProduct, setQuickViewProduct] = useState<SaleTabProductItem | null>(null);
  const [quickViewPhotoIdx, setQuickViewPhotoIdx] = useState<number>(0);

  // Campaign form state
  const [name, setName] = useState('');
  const [badgeText, setBadgeText] = useState('CHRISTMAS SALE');
  const [description, setDescription] = useState('');
  const [defaultDiscountType, setDefaultDiscountType] = useState<SaleDiscountType>('percent');
  const [defaultDiscountValue, setDefaultDiscountValue] = useState<number>(10);
  const [defaultDpMode, setDefaultDpMode] = useState<PromoDpMode>('none');
  const [defaultDpValue, setDefaultDpValue] = useState<number>(10);
  const [defaultDpText, setDefaultDpText] = useState<string>('');
  const [isActive, setIsActive] = useState<boolean>(true);
  const [startsAtLocal, setStartsAtLocal] = useState('');
  const [endsAtLocal, setEndsAtLocal] = useState('');
  const [draftItems, setDraftItems] = useState<DraftCampaignItem[]>([]);

  // Picker filters
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerCategory, setPickerCategory] = useState('all');
  const [pickerBrand, setPickerBrand] = useState('all');
  const [pickerPriceBand, setPickerPriceBand] = useState('all');
  const [openFilterMenu, setOpenFilterMenu] = useState<'category' | 'brand' | 'price' | null>(null);
  const [previewSearch, setPreviewSearch] = useState('');
  const [mobileEditorTab, setMobileEditorTab] = useState<'details' | 'picker' | 'preview'>('details');

  const productById = useMemo(() => {
    const map = new Map<string, SaleTabProductItem>();
    for (const p of products) map.set(p.id, p);
    return map;
  }, [products]);

  const uniqueBrands = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      if (p.brand) set.add(p.brand);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [products]);

  // Open new campaign modal pre-populated if redirected from Inventory bulk-select
  useEffect(() => {
    if (preselectedProductIds && preselectedProductIds.length > 0) {
      setEditingId(null);
      setName('Christmas Sale 2026');
      setBadgeText('CHRISTMAS SALE');
      setDescription('');
      setDefaultDiscountType('percent');
      setDefaultDiscountValue(10);
      setDefaultDpMode('none');
      setDefaultDpValue(10);
      setDefaultDpText('');
      setIsActive(true);
      setStartsAtLocal('');
      setEndsAtLocal('');
      setDraftItems(
        preselectedProductIds.map((pid) => ({
          productId: pid,
          overrideType: 'inherit',
          overrideValue: 0,
        }))
      );
      setPickerSearch('');
      setPickerCategory('all');
      setPickerBrand('all');
      setPickerPriceBand('all');
      setPreviewSearch('');
      setEditorOpen(true);
      onClearPreselected?.();
    }
  }, [preselectedProductIds, onClearPreselected]);

  const openCreateModal = () => {
    setEditingId(null);
    setName('');
    setBadgeText('CHRISTMAS SALE');
    setDescription('');
    setDefaultDiscountType('percent');
    setDefaultDiscountValue(10);
    setDefaultDpMode('none');
    setDefaultDpValue(10);
    setDefaultDpText('');
    setIsActive(true);
    setStartsAtLocal('');
    setEndsAtLocal('');
    setDraftItems([]);
    setPickerSearch('');
    setPickerCategory('all');
    setPickerBrand('all');
    setPickerPriceBand('all');
    setPreviewSearch('');
    setEditorOpen(true);
  };

  const openEditModal = (campaign: SaleCampaignRecord) => {
    setEditingId(campaign.id);
    setName(campaign.name);
    setBadgeText(campaign.badgeText || 'ON SALE');
    setDescription(campaign.description || '');
    setDefaultDiscountType(campaign.defaultDiscountType);
    setDefaultDiscountValue(campaign.defaultDiscountValue);
    const parsedDp = parsePromoDpRule(campaign.defaultPromoDownpayment);
    setDefaultDpMode(parsedDp.mode);
    setDefaultDpValue(parsedDp.value || 10);
    setDefaultDpText(parsedDp.text);
    setIsActive(campaign.isActive);
    setStartsAtLocal(toDatetimeLocalValue(campaign.startsAt));
    setEndsAtLocal(toDatetimeLocalValue(campaign.endsAt));
    setDraftItems(
      campaign.items.map((it) => ({
        productId: it.productId,
        overrideType: it.overrideType,
        overrideValue: it.overrideValue,
        promoDownpayment: it.promoDownpayment || '',
      }))
    );
    setPickerSearch('');
    setPickerCategory('all');
    setPickerBrand('all');
    setPickerPriceBand('all');
    setPreviewSearch('');
    setEditorOpen(true);
  };

  const selectedIdSet = useMemo(
    () => new Set(draftItems.map((it) => it.productId)),
    [draftItems]
  );

  const filteredPickerProducts = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (pickerCategory !== 'all' && p.categoryKey !== pickerCategory) return false;
      if (pickerBrand !== 'all' && p.brand !== pickerBrand) return false;
      const base = getBaseNumericPrice(p);
      if (pickerPriceBand === 'under-100k' && base >= 100000) return false;
      if (pickerPriceBand === '100k-300k' && (base < 100000 || base > 300000)) return false;
      if (pickerPriceBand === 'over-300k' && base <= 300000) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
      );
    });
  }, [products, pickerSearch, pickerCategory, pickerBrand, pickerPriceBand]);

  const filteredPreviewItems = useMemo(() => {
    const q = previewSearch.trim().toLowerCase();
    if (!q) return draftItems;
    return draftItems.filter((it) => {
      const prod = productById.get(it.productId);
      if (!prod) return false;
      return (
        prod.name.toLowerCase().includes(q) ||
        prod.brand.toLowerCase().includes(q) ||
        prod.sku.toLowerCase().includes(q)
      );
    });
  }, [draftItems, previewSearch, productById]);

  const togglePickerProduct = (productId: string) => {
    setDraftItems((prev) => {
      if (prev.some((it) => it.productId === productId)) {
        return prev.filter((it) => it.productId !== productId);
      }
      return [...prev, { productId, overrideType: 'inherit', overrideValue: 0 }];
    });
  };

  const selectAllMatching = () => {
    setDraftItems((prev) => {
      const existing = new Set(prev.map((it) => it.productId));
      const additions: DraftCampaignItem[] = [];
      for (const p of filteredPickerProducts) {
        if (!existing.has(p.id)) {
          additions.push({ productId: p.id, overrideType: 'inherit', overrideValue: 0 });
        }
      }
      return [...prev, ...additions];
    });
  };

  const clearMatchingSelection = () => {
    const matchingIds = new Set(filteredPickerProducts.map((p) => p.id));
    setDraftItems((prev) => prev.filter((it) => !matchingIds.has(it.productId)));
  };

  const updateDraftItem = (
    productId: string,
    patch: Partial<Pick<DraftCampaignItem, 'overrideType' | 'overrideValue' | 'promoDownpayment'>>
  ) => {
    setDraftItems((prev) =>
      prev.map((it) => (it.productId === productId ? { ...it, ...patch } : it))
    );
  };

  const handleSaveCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      onNotifyError('Please enter a campaign name (e.g., Christmas Sale 2026).');
      return;
    }
    const parsedStarts = fromDatetimeLocalValue(startsAtLocal);
    const parsedEnds = fromDatetimeLocalValue(endsAtLocal);
    if (parsedStarts && parsedEnds && Date.parse(parsedEnds) <= Date.parse(parsedStarts)) {
      onNotifyError('End Date must be later than Start Date.');
      return;
    }
    const encodedDefaultDp = encodePromoDpRule({
      mode: defaultDpMode,
      value: defaultDpValue,
      text: defaultDpText,
    });
    for (const it of draftItems) {
      const prod = productById.get(it.productId);
      if (!prod) continue;
      const base = getBaseNumericPrice(prod);
      const preview = computeSalePreview(
        base,
        { defaultDiscountType, defaultDiscountValue },
        { overrideType: it.overrideType, overrideValue: it.overrideValue }
      );
      const hasPromoDp = Boolean((it.promoDownpayment || '').trim() || encodedDefaultDp);
      if (!preview.isValid && !hasPromoDp) {
        onNotifyError(
          `Invalid sale price for ${prod.brand} ${prod.name}: ${preview.warning || 'check discount value'}.`
        );
        return;
      }
    }
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        badgeText: badgeText.trim() || 'ON SALE',
        description: description.trim(),
        defaultDiscountType,
        defaultDiscountValue: Math.max(0, Number(defaultDiscountValue || 0)),
        defaultPromoDownpayment: encodedDefaultDp,
        isActive,
        startsAt: fromDatetimeLocalValue(startsAtLocal),
        endsAt: fromDatetimeLocalValue(endsAtLocal),
        items: draftItems,
      };
      const url = editingId
        ? `/api/admin/sales/${encodeURIComponent(editingId)}`
        : '/api/admin/sales';
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save sale campaign.');
      await onRefreshAll();
      setEditorOpen(false);
      onNotifySuccess(
        isActive ? 'SALE CAMPAIGN LIVE' : 'CAMPAIGN SAVED',
        editingId ? 'Sale Campaign Updated' : 'Sale Campaign Created',
        `"${payload.name}" saved with ${draftItems.length} selected unit(s).`
      );
    } catch (err) {
      onNotifyError(err instanceof Error ? err.message : 'Failed to save sale campaign.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (campaign: SaleCampaignRecord) => {
    setTogglingId(campaign.id);
    try {
      const nextActive = !campaign.isActive;
      const res = await fetch(`/api/admin/sales/${encodeURIComponent(campaign.id)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
        },
        body: JSON.stringify({ isActive: nextActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to toggle campaign status.');
      await onRefreshAll();
      onNotifySuccess(
        nextActive ? 'SALE ACTIVATED' : 'SALE PAUSED',
        campaign.name,
        nextActive
          ? 'Discounted prices are now live on the storefront.'
          : 'Campaign paused — affected products reverted to their base prices.'
      );
    } catch (err) {
      onNotifyError(err instanceof Error ? err.message : 'Toggle failed.');
    } finally {
      setTogglingId(null);
    }
  };

  const executeDeleteCampaign = async () => {
    if (!confirmDeleteCampaign) return;
    const campaign = confirmDeleteCampaign;
    setDeletingId(campaign.id);
    try {
      const res = await fetch(`/api/admin/sales/${encodeURIComponent(campaign.id)}`, {
        method: 'DELETE',
        headers: {
          'X-CSRF-Token': csrfToken,
        },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete campaign.');
      setConfirmDeleteCampaign(null);
      await onRefreshAll();
      onNotifySuccess(
        'CAMPAIGN DELETED',
        campaign.name,
        'Sale campaign removed and regular prices restored.'
      );
    } catch (err) {
      onNotifyError(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setDeletingId(null);
    }
  };

  const liveCampaignsCount = campaigns.filter((c) => c.status === 'live').length;
  const scheduledCampaignsCount = campaigns.filter((c) => c.status === 'scheduled').length;
  const unitsOnSaleCount = products.filter((p) => Boolean(p.activeSale)).length;

  const statusPillClass = (status: SaleCampaignRecord['status']) => {
    if (status === 'live') return 'bg-emerald-600 text-white border-emerald-700';
    if (status === 'scheduled') return 'bg-amber-500 text-[#111111] border-amber-600';
    if (status === 'expired') return 'bg-zinc-200 text-zinc-700 border-zinc-300';
    return 'bg-[#F4F4F5] text-[#52525B] border-[#D4D4D8]';
  };

  return (
    <div className="p-3.5 sm:p-5 lg:p-6 space-y-5">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3">
        <div className="bg-white border border-[#E5E7EB] p-3.5 sm:p-4">
          <div className="font-space text-[9.5px] sm:text-[10px] font-bold uppercase tracking-wider text-[#71717A]">
            LIVE CAMPAIGNS
          </div>
          <div className="font-anton text-[26px] sm:text-[28px] text-emerald-700 leading-tight mt-1 tabular-nums">
            {liveCampaignsCount}
          </div>
        </div>
        <div className="bg-white border border-[#E5E7EB] p-3.5 sm:p-4">
          <div className="font-space text-[9.5px] sm:text-[10px] font-bold uppercase tracking-wider text-[#71717A]">
            UNITS CURRENTLY ON SALE
          </div>
          <div className="font-anton text-[26px] sm:text-[28px] text-primary-container leading-tight mt-1 tabular-nums">
            {unitsOnSaleCount}
          </div>
        </div>
        <div className="col-span-2 sm:col-span-1 bg-white border border-[#E5E7EB] p-3.5 sm:p-4">
          <div className="font-space text-[9.5px] sm:text-[10px] font-bold uppercase tracking-wider text-[#71717A]">
            SCHEDULED UPCOMING
          </div>
          <div className="font-anton text-[26px] sm:text-[28px] text-amber-600 leading-tight mt-1 tabular-nums">
            {scheduledCampaignsCount}
          </div>
        </div>
        <div className="col-span-2 sm:col-span-3 lg:col-span-1 bg-white border border-[#E5E7EB] p-3.5 sm:p-4 flex flex-col justify-between">
          <div className="font-space text-[9.5px] sm:text-[10px] font-bold uppercase tracking-wider text-[#71717A]">
            NON-DESTRUCTIVE OVERLAY
          </div>
          <button
            type="button"
            onClick={() => {
              setMobileEditorTab('details');
              openCreateModal();
            }}
            className="mt-2 w-full min-h-[44px] sm:min-h-[40px] px-4 bg-primary-container hover:bg-[#111111] text-white font-space text-[11px] font-extrabold uppercase tracking-wider transition-colors"
          >
            + NEW SALE CAMPAIGN
          </button>
        </div>
      </div>

      {/* Campaigns List */}
      {loading ? (
        <div className="bg-white border border-[#E5E7EB] p-8 text-center font-space text-[12px] text-[#71717A] uppercase tracking-wider">
          Loading Sale Campaigns...
        </div>
      ) : campaigns.length === 0 ? (
        <div className="bg-white border border-[#E5E7EB] p-10 text-center space-y-3">
          <span className="material-symbols-outlined text-[40px] text-[#A1A1AA]">local_offer</span>
          <div className="font-anton text-[22px] uppercase text-[#111111] tracking-wide">
            NO SALE CAMPAIGNS YET
          </div>
          <p className="font-hanken text-[13px] text-[#52525B] max-w-md mx-auto">
            Create your first seasonal campaign (like Christmas Sale or Year-End Clearance), select
            any subset of vehicles, and toggle prices live in one click.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[42px] px-5 bg-primary-container hover:bg-[#111111] text-white font-space text-[11px] font-extrabold uppercase tracking-wider transition-colors"
          >
            + CREATE CHRISTMAS SALE
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {campaigns.map((c) => {
            const defaultRuleLabel =
              c.defaultDiscountType === 'percent'
                ? `${c.defaultDiscountValue}% OFF`
                : `₱${Number(c.defaultDiscountValue).toLocaleString('en-US')} OFF`;
            return (
              <div
                key={c.id}
                className="bg-white border border-[#E5E7EB] p-4 sm:p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2.5 sm:gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <span
                          className={`px-2 py-0.5 border font-space text-[9px] font-extrabold uppercase tracking-widest ${statusPillClass(
                            c.status
                          )}`}
                        >
                          {c.status === 'live' ? '● LIVE NOW' : c.status.toUpperCase()}
                        </span>
                        <span className="px-2 py-0.5 bg-primary-container text-white font-space text-[9px] font-extrabold uppercase tracking-wider">
                          {c.badgeText}
                        </span>
                      </div>
                      <h3 className="font-anton text-[20px] sm:text-[22px] uppercase text-[#111111] tracking-wide mt-2 truncate">
                        {c.name}
                      </h3>
                      {c.description && (
                        <p className="font-hanken text-[12px] text-[#52525B] mt-0.5 line-clamp-2">
                          {c.description}
                        </p>
                      )}
                    </div>

                    {/* Instant ON/OFF Toggle */}
                    <button
                      type="button"
                      disabled={togglingId === c.id}
                      onClick={() => handleToggleActive(c)}
                      className={`shrink-0 min-h-[40px] sm:min-h-[36px] px-3 border font-space text-[10px] font-extrabold uppercase tracking-wider transition-colors ${
                        c.isActive
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700'
                          : 'bg-[#F4F4F5] hover:bg-[#111111] hover:text-white text-[#111111] border-[#D4D4D8]'
                      }`}
                    >
                      {togglingId === c.id ? '...' : c.isActive ? 'ON (ACTIVE)' : 'OFF (PAUSED)'}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 bg-[#F9FAFB] border border-[#E5E7EB] p-3">
                    <div>
                      <div className="font-space text-[9px] font-bold uppercase text-[#71717A]">
                        DEFAULT RULE
                      </div>
                      <div className="font-space text-[12px] font-extrabold text-primary-container mt-0.5">
                        {defaultRuleLabel}
                      </div>
                    </div>
                    <div>
                      <div className="font-space text-[9px] font-bold uppercase text-[#71717A]">
                        SELECTED UNITS
                      </div>
                      <div className="font-space text-[12px] font-extrabold text-[#111111] mt-0.5 tabular-nums">
                        {c.itemCount} {c.itemCount === 1 ? 'Unit' : 'Units'}
                      </div>
                    </div>
                    <div className="col-span-2 sm:col-span-1 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#E5E7EB]">
                      <div className="font-space text-[9px] font-bold uppercase text-[#71717A]">
                        SCHEDULE
                      </div>
                      <div className="font-hanken text-[11px] font-semibold text-[#27272A] mt-0.5 truncate">
                        {c.startsAt || c.endsAt
                          ? `${c.startsAt ? formatShortDateTime(c.startsAt) : 'Now'} → ${
                              c.endsAt ? formatShortDateTime(c.endsAt) : 'No end'
                            }`
                          : 'Manual ON/OFF'}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F4F4F5]">
                  <button
                    type="button"
                    onClick={() => openEditModal(c)}
                    className="flex-1 min-h-[38px] px-3 bg-[#111111] hover:bg-primary-container text-white font-space text-[10px] font-extrabold uppercase tracking-wider transition-colors"
                  >
                    MANAGE PRODUCTS &amp; PRICES ({c.itemCount})
                  </button>
                  <button
                    type="button"
                    disabled={deletingId === c.id}
                    onClick={() => setConfirmDeleteCampaign(c)}
                    className="min-h-[38px] px-3 bg-white hover:bg-red-600 hover:text-white text-red-600 border border-red-200 font-space text-[10px] font-extrabold uppercase tracking-wider transition-colors"
                  >
                    {deletingId === c.id ? '...' : 'DELETE'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Campaign Modal */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-[90] bg-black/75 flex items-center justify-center p-0 sm:p-3 lg:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveCampaign}
            className="bg-white border-0 sm:border-2 border-[#111111] w-full max-w-[1440px] h-[100dvh] sm:h-auto sm:max-h-[94vh] flex flex-col overflow-hidden"
          >
            {/* Modal Header */}
            <div className="bg-[#111111] text-white px-4 sm:px-6 py-3 sm:py-3.5 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="font-space text-[9.5px] sm:text-[10px] font-bold uppercase tracking-[0.2em] text-primary-container">
                  {editingId ? 'EDIT SALE CAMPAIGN' : 'NEW SALE CAMPAIGN'}
                </div>
                <h2 className="font-anton text-[19px] sm:text-[22px] uppercase tracking-wide leading-tight truncate">
                  {name || 'SEASONAL PROMO & SELECTIVE PRICING'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="min-w-[40px] min-h-[40px] sm:min-w-[38px] sm:min-h-[38px] bg-[#27272A] hover:bg-primary-container text-white font-space text-xs font-bold shrink-0"
              >
                ✕
              </button>
            </div>

            {/* Mobile & Tablet Step Tab Switcher (< 1280px) */}
            <div className="xl:hidden bg-[#F4F4F5] border-b border-[#E5E7EB] px-3 py-2 grid grid-cols-3 gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setMobileEditorTab('details')}
                className={`min-h-[38px] px-2 font-space text-[10px] font-extrabold uppercase tracking-wider border transition-colors ${
                  mobileEditorTab === 'details'
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-white text-[#52525B] border-[#D4D4D8]'
                }`}
              >
                01 DETAILS
              </button>
              <button
                type="button"
                onClick={() => setMobileEditorTab('picker')}
                className={`min-h-[38px] px-2 font-space text-[10px] font-extrabold uppercase tracking-wider border transition-colors ${
                  mobileEditorTab === 'picker'
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-white text-[#52525B] border-[#D4D4D8]'
                }`}
              >
                02 PICKER ({draftItems.length})
              </button>
              <button
                type="button"
                onClick={() => setMobileEditorTab('preview')}
                className={`min-h-[38px] px-2 font-space text-[10px] font-extrabold uppercase tracking-wider border transition-colors ${
                  mobileEditorTab === 'preview'
                    ? 'bg-primary-container text-white border-primary-container'
                    : 'bg-white text-[#52525B] border-[#D4D4D8]'
                }`}
              >
                03 PREVIEW ({draftItems.length})
              </button>
            </div>

            {/* Modal Body: Left (02 Product Picker) | Right (01 Campaign Details + 03 Live Preview) */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-5 lg:p-6">
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 lg:gap-5 items-start">
                {/* LEFT COLUMN: 02 Full-Height Product Picker */}
                <div
                  className={`xl:col-span-5 min-w-0 ${
                    mobileEditorTab === 'picker' ? 'block' : 'hidden xl:block'
                  }`}
                >
                  {/* Step 2: Fast Product Picker */}
                  <div className="border border-[#E5E7EB] p-4 space-y-3 bg-white">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-space text-[11px] font-extrabold uppercase tracking-wider text-[#111111]">
                        02 // SELECT PRODUCTS FOR THIS SALE ({draftItems.length} SELECTED)
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={selectAllMatching}
                          className="px-2.5 py-1.5 bg-[#111111] hover:bg-primary-container text-white font-space text-[10px] font-bold uppercase"
                        >
                          SELECT ALL ({filteredPickerProducts.length})
                        </button>
                        <button
                          type="button"
                          onClick={clearMatchingSelection}
                          className="px-2.5 py-1.5 bg-[#F4F4F5] hover:bg-[#E4E4E7] text-[#111111] border border-[#D4D4D8] font-space text-[10px] font-bold uppercase"
                        >
                          CLEAR
                        </button>
                      </div>
                    </div>

                    {/* 1-Line Compact Search + Icon Dropdown Filters */}
                    <div className="relative flex items-center gap-1.5">
                      <div className="relative flex-1 min-w-0">
                        <span className="material-symbols-outlined text-[15px] text-[#71717A] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                          search
                        </span>
                        <input
                          type="text"
                          value={pickerSearch}
                          onChange={(e) => setPickerSearch(e.target.value)}
                          placeholder="Search SKU, Brand, Model..."
                          className="w-full h-9 pl-8 pr-7 bg-[#F9FAFB] border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-space text-[11px] text-[#111111]"
                        />
                        {pickerSearch && (
                          <button
                            type="button"
                            onClick={() => setPickerSearch('')}
                            aria-label="Clear search"
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-[#111111] font-space text-[10px] font-bold"
                          >
                            ✕
                          </button>
                        )}
                      </div>

                      {/* Category Filter Icon Dropdown */}
                      <div className="relative shrink-0">
                        <button
                          type="button"
                          title={`Filter Category: ${pickerCategory === 'all' ? 'All Categories' : pickerCategory}`}
                          onClick={() =>
                            setOpenFilterMenu((prev) => (prev === 'category' ? null : 'category'))
                          }
                          className={`relative h-9 w-9 flex items-center justify-center border transition-colors ${
                            pickerCategory !== 'all' || openFilterMenu === 'category'
                              ? 'bg-[#111111] text-white border-[#111111]'
                              : 'bg-[#F9FAFB] text-[#111111] border-[#D4D4D8] hover:border-[#111111]'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[17px]">category</span>
                          {pickerCategory !== 'all' && (
                            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-primary-container border border-white" />
                          )}
                        </button>
                        {openFilterMenu === 'category' && (
                          <div className="absolute right-0 mt-1 w-48 bg-white border-2 border-[#111111] shadow-lg z-30 py-1">
                            <div className="px-2.5 py-1 font-space text-[9px] font-extrabold uppercase tracking-wider text-[#71717A] border-b border-[#E5E7EB]">
                              CATEGORY
                            </div>
                            {[
                              { id: 'all', label: 'All Categories' },
                              { id: 'underbone-clutch', label: 'Underbone & Clutch' },
                              { id: 'scooters', label: 'Scooters' },
                              { id: 'superbikes', label: 'Superbikes / Big Bikes' },
                              { id: 'cars', label: 'Cars & 4x4' },
                            ].map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => {
                                  setPickerCategory(opt.id);
                                  setOpenFilterMenu(null);
                                }}
                                className={`w-full px-3 py-1.5 text-left font-space text-[11px] flex items-center justify-between ${
                                  pickerCategory === opt.id
                                    ? 'bg-primary-container text-white font-bold'
                                    : 'text-[#111111] hover:bg-[#F4F4F5]'
                                }`}
                              >
                                <span>{opt.label}</span>
                                {pickerCategory === opt.id && <span>✓</span>}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Brand Filter Icon Dropdown */}
                      <div className="relative shrink-0">
                        <button
                          type="button"
                          title={`Filter Brand: ${pickerBrand === 'all' ? 'All Brands' : pickerBrand}`}
                          onClick={() =>
                            setOpenFilterMenu((prev) => (prev === 'brand' ? null : 'brand'))
                          }
                          className={`relative h-9 w-9 flex items-center justify-center border transition-colors ${
                            pickerBrand !== 'all' || openFilterMenu === 'brand'
                              ? 'bg-[#111111] text-white border-[#111111]'
                              : 'bg-[#F9FAFB] text-[#111111] border-[#D4D4D8] hover:border-[#111111]'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[17px]">sell</span>
                          {pickerBrand !== 'all' && (
                            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-primary-container border border-white" />
                          )}
                        </button>
                        {openFilterMenu === 'brand' && (
                          <div className="absolute right-0 mt-1 w-48 max-h-56 overflow-y-auto bg-white border-2 border-[#111111] shadow-lg z-30 py-1">
                            <div className="px-2.5 py-1 font-space text-[9px] font-extrabold uppercase tracking-wider text-[#71717A] border-b border-[#E5E7EB]">
                              BRAND
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setPickerBrand('all');
                                setOpenFilterMenu(null);
                              }}
                              className={`w-full px-3 py-1.5 text-left font-space text-[11px] flex items-center justify-between ${
                                pickerBrand === 'all'
                                  ? 'bg-primary-container text-white font-bold'
                                  : 'text-[#111111] hover:bg-[#F4F4F5]'
                              }`}
                            >
                              <span>All Brands</span>
                              {pickerBrand === 'all' && <span>✓</span>}
                            </button>
                            {uniqueBrands.map((b) => (
                              <button
                                key={b}
                                type="button"
                                onClick={() => {
                                  setPickerBrand(b);
                                  setOpenFilterMenu(null);
                                }}
                                className={`w-full px-3 py-1.5 text-left font-space text-[11px] flex items-center justify-between ${
                                  pickerBrand === b
                                    ? 'bg-primary-container text-white font-bold'
                                    : 'text-[#111111] hover:bg-[#F4F4F5]'
                                }`}
                              >
                                <span className="truncate">{b}</span>
                                {pickerBrand === b && <span>✓</span>}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Price Range Filter Icon Dropdown */}
                      <div className="relative shrink-0">
                        <button
                          type="button"
                          title={`Filter Price: ${pickerPriceBand === 'all' ? 'Any Price Range' : pickerPriceBand}`}
                          onClick={() =>
                            setOpenFilterMenu((prev) => (prev === 'price' ? null : 'price'))
                          }
                          className={`relative h-9 w-9 flex items-center justify-center border transition-colors ${
                            pickerPriceBand !== 'all' || openFilterMenu === 'price'
                              ? 'bg-[#111111] text-white border-[#111111]'
                              : 'bg-[#F9FAFB] text-[#111111] border-[#D4D4D8] hover:border-[#111111]'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[17px]">payments</span>
                          {pickerPriceBand !== 'all' && (
                            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-primary-container border border-white" />
                          )}
                        </button>
                        {openFilterMenu === 'price' && (
                          <div className="absolute right-0 mt-1 w-48 bg-white border-2 border-[#111111] shadow-lg z-30 py-1">
                            <div className="px-2.5 py-1 font-space text-[9px] font-extrabold uppercase tracking-wider text-[#71717A] border-b border-[#E5E7EB]">
                              PRICE RANGE
                            </div>
                            {[
                              { id: 'all', label: 'Any Price Range' },
                              { id: 'under-100k', label: 'Under ₱100,000' },
                              { id: '100k-300k', label: '₱100,000 – ₱300,000' },
                              { id: 'over-300k', label: 'Over ₱300,000' },
                            ].map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => {
                                  setPickerPriceBand(opt.id);
                                  setOpenFilterMenu(null);
                                }}
                                className={`w-full px-3 py-1.5 text-left font-space text-[11px] flex items-center justify-between ${
                                  pickerPriceBand === opt.id
                                    ? 'bg-primary-container text-white font-bold'
                                    : 'text-[#111111] hover:bg-[#F4F4F5]'
                                }`}
                              >
                                <span>{opt.label}</span>
                                {pickerPriceBand === opt.id && <span>✓</span>}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Active Filter Chips (only shown when a dropdown filter is active) */}
                    {(pickerCategory !== 'all' ||
                      pickerBrand !== 'all' ||
                      pickerPriceBand !== 'all') && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {pickerCategory !== 'all' && (
                          <button
                            type="button"
                            onClick={() => setPickerCategory('all')}
                            className="px-2 py-0.5 bg-[#111111] text-white font-space text-[9.5px] font-bold uppercase flex items-center gap-1"
                          >
                            <span>{pickerCategory}</span>
                            <span>✕</span>
                          </button>
                        )}
                        {pickerBrand !== 'all' && (
                          <button
                            type="button"
                            onClick={() => setPickerBrand('all')}
                            className="px-2 py-0.5 bg-[#111111] text-white font-space text-[9.5px] font-bold uppercase flex items-center gap-1"
                          >
                            <span>{pickerBrand}</span>
                            <span>✕</span>
                          </button>
                        )}
                        {pickerPriceBand !== 'all' && (
                          <button
                            type="button"
                            onClick={() => setPickerPriceBand('all')}
                            className="px-2 py-0.5 bg-[#111111] text-white font-space text-[9.5px] font-bold uppercase flex items-center gap-1"
                          >
                            <span>{pickerPriceBand}</span>
                            <span>✕</span>
                          </button>
                        )}
                      </div>
                    )}

                    {/* Scrollable Product Grid */}
                    <div className="max-h-[60vh] overflow-y-auto border border-[#E5E7EB] divide-y divide-[#F4F4F5]">
                      {filteredPickerProducts.length === 0 ? (
                        <div className="p-4 text-center font-space text-[11px] text-[#71717A]">
                          No products match the current filter.
                        </div>
                      ) : (
                        filteredPickerProducts.map((p) => {
                          const checked = selectedIdSet.has(p.id);
                          const base = getBaseNumericPrice(p);
                          return (
                            <label
                              key={p.id}
                              className={`flex items-center gap-3 px-3 py-2 cursor-pointer transition-colors ${
                                checked ? 'bg-red-50/70' : 'hover:bg-[#F9FAFB]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => togglePickerProduct(p.id)}
                                className="w-4 h-4 accent-[#DC2626] shrink-0"
                              />
                              <img
                                src={p.image}
                                alt={p.name}
                                className="w-10 h-8 object-contain bg-white border border-[#E5E7EB] shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="font-space text-[11px] font-bold text-[#111111] truncate">
                                  {p.brand} — {p.name}
                                </div>
                                <div className="font-space text-[9px] text-[#71717A] uppercase">
                                  SKU: {p.sku} • {p.categoryBadge}
                                </div>
                              </div>
                              <div className="font-space text-[11px] font-extrabold text-[#111111] tabular-nums shrink-0">
                                {formatPhpCurrency(base)}
                              </div>
                              <button
                                type="button"
                                title={`Quick overview: ${p.brand} ${p.name}`}
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setQuickViewPhotoIdx(0);
                                  setQuickViewProduct(p);
                                }}
                                className="shrink-0 px-2 py-1 bg-[#F4F4F5] hover:bg-[#111111] text-[#111111] hover:text-white border border-[#D4D4D8] font-space text-[9.5px] font-bold uppercase tracking-wider flex items-center gap-1 transition-colors"
                              >
                                <span className="material-symbols-outlined text-[13px]">
                                  visibility
                                </span>
                                <span>VIEW</span>
                              </button>
                            </label>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>

                {/* RIGHT COLUMN: 01 Campaign Details on top of 03 Live Preview & Overrides */}
                <div
                  className={`xl:col-span-7 space-y-4 min-w-0 ${
                    mobileEditorTab === 'picker' ? 'hidden xl:block' : 'block'
                  }`}
                >
                  {/* Step 1: Neatly Arranged Campaign Details, Default Discount & Schedule */}
                  <div
                    className={`bg-[#F9FAFB] border border-[#E5E7EB] p-3.5 sm:p-4 space-y-3 ${
                      mobileEditorTab === 'details' ? 'block' : 'hidden xl:block'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-space text-[11px] font-extrabold uppercase tracking-wider text-[#111111]">
                        01 // CAMPAIGN DETAILS, DEFAULT DISCOUNT &amp; SCHEDULE
                      </div>
                      <label
                        className={`px-3 py-1 border flex items-center gap-2 cursor-pointer select-none transition-colors ${
                          isActive
                            ? 'bg-emerald-600 text-white border-emerald-700'
                            : 'bg-white text-[#52525B] border-[#D4D4D8]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isActive}
                          onChange={(e) => setIsActive(e.target.checked)}
                          className="w-3.5 h-3.5 accent-emerald-700"
                        />
                        <span className="font-space text-[10px] font-extrabold uppercase tracking-wider">
                          {isActive ? 'ACTIVE NOW (LIVE)' : 'PAUSED (DRAFT)'}
                        </span>
                      </label>
                    </div>

                    {/* Row 1: Campaign Name + Storefront Badge */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                      <div className="sm:col-span-7">
                        <label className="block font-space text-[9.5px] font-bold uppercase text-[#52525B] mb-1">
                          Campaign Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="e.g., Christmas Sale 2026"
                          className="w-full h-9 px-3 bg-white border border-[#D4D4D8] font-space text-[12px] text-[#111111] focus:outline-none focus:border-[#111111]"
                        />
                      </div>
                      <div className="sm:col-span-5">
                        <label className="block font-space text-[9.5px] font-bold uppercase text-[#52525B] mb-1">
                          Storefront Badge Text
                        </label>
                        <input
                          type="text"
                          value={badgeText}
                          onChange={(e) => setBadgeText(e.target.value)}
                          placeholder="CHRISTMAS SALE"
                          className="w-full h-9 px-3 bg-white border border-[#D4D4D8] font-space text-[12px] text-[#111111] uppercase focus:outline-none focus:border-[#111111]"
                        />
                      </div>
                    </div>

                    {/* Row 2: Discount Type + Value + Starts At + Ends At */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                      <div className="sm:col-span-3">
                        <label className="block font-space text-[9.5px] font-bold uppercase text-[#52525B] mb-1">
                          Discount Type
                        </label>
                        <select
                          value={defaultDiscountType}
                          onChange={(e) =>
                            setDefaultDiscountType(
                              e.target.value === 'fixed_off' ? 'fixed_off' : 'percent'
                            )
                          }
                          className="w-full h-9 px-2.5 bg-white border border-[#D4D4D8] font-space text-[11px] text-[#111111]"
                        >
                          <option value="percent">% Off</option>
                          <option value="fixed_off">₱ Fixed Off</option>
                        </select>
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block font-space text-[9.5px] font-bold uppercase text-[#52525B] mb-1">
                          Default Value ({defaultDiscountType === 'percent' ? '%' : '₱'})
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={defaultDiscountType === 'percent' ? 99 : undefined}
                          step="any"
                          value={defaultDiscountValue}
                          onChange={(e) => setDefaultDiscountValue(Number(e.target.value))}
                          className="w-full h-9 px-3 bg-white border border-[#D4D4D8] font-space text-[12px] text-[#111111] tabular-nums"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block font-space text-[9.5px] font-bold uppercase text-[#52525B] mb-1">
                          Starts At (Optional)
                        </label>
                        <input
                          type="datetime-local"
                          value={startsAtLocal}
                          onChange={(e) => setStartsAtLocal(e.target.value)}
                          className="w-full h-9 px-2 bg-white border border-[#D4D4D8] font-space text-[10.5px] text-[#111111]"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block font-space text-[9.5px] font-bold uppercase text-[#52525B] mb-1">
                          Ends At (Auto-Reverts)
                        </label>
                        <input
                          type="datetime-local"
                          value={endsAtLocal}
                          onChange={(e) => setEndsAtLocal(e.target.value)}
                          className="w-full h-9 px-2 bg-white border border-[#D4D4D8] font-space text-[10.5px] text-[#111111]"
                        />
                      </div>
                    </div>

                    {/* Row 3: Campaign-Wide Downpayment Discount / Override */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-1 border-t border-[#E5E7EB]">
                      <div className="sm:col-span-4">
                        <label className="block font-space text-[9.5px] font-bold uppercase text-[#52525B] mb-1">
                          Downpayment Promo Type
                        </label>
                        <select
                          value={defaultDpMode}
                          onChange={(e) => setDefaultDpMode(e.target.value as PromoDpMode)}
                          className="w-full h-9 px-2.5 bg-white border border-[#D4D4D8] font-space text-[11px] text-[#111111]"
                        >
                          <option value="none">No DP Change</option>
                          <option value="percent">% Off Downpayment</option>
                          <option value="fixed_off">₱ Fixed Off Downpayment</option>
                          <option value="custom_text">Custom DP Text</option>
                        </select>
                      </div>
                      <div className="sm:col-span-8">
                        <label className="block font-space text-[9.5px] font-bold uppercase text-[#52525B] mb-1">
                          {defaultDpMode === 'percent'
                            ? 'DP Discount (%)'
                            : defaultDpMode === 'fixed_off'
                            ? 'DP Discount (₱ Off)'
                            : defaultDpMode === 'custom_text'
                            ? 'Custom Promo Downpayment Text'
                            : 'Downpayment Status'}
                        </label>
                        {defaultDpMode === 'none' ? (
                          <div className="h-9 px-3 bg-white/70 border border-dashed border-[#D4D4D8] flex items-center font-space text-[10.5px] text-[#71717A]">
                            Keeps each vehicle&apos;s regular DP (you can still override individual units below)
                          </div>
                        ) : defaultDpMode === 'custom_text' ? (
                          <input
                            type="text"
                            value={defaultDpText}
                            onChange={(e) => setDefaultDpText(e.target.value)}
                            placeholder="e.g., ZERO DOWNPAYMENT • Christmas Promo"
                            className="w-full h-9 px-3 bg-white border border-[#D4D4D8] font-space text-[11px] text-[#111111] focus:outline-none focus:border-[#111111]"
                          />
                        ) : (
                          <input
                            type="number"
                            min={0}
                            max={defaultDpMode === 'percent' ? 100 : undefined}
                            step="any"
                            value={defaultDpValue}
                            onChange={(e) => setDefaultDpValue(Number(e.target.value))}
                            placeholder={defaultDpMode === 'percent' ? 'e.g., 20' : 'e.g., 20000'}
                            className="w-full h-9 px-3 bg-white border border-[#D4D4D8] font-space text-[12px] text-[#111111] tabular-nums focus:outline-none focus:border-[#111111]"
                          />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Step 3: Live Before -> After Price Preview & Per-Product Overrides */}
                  <div
                    className={`border border-[#E5E7EB] p-3.5 sm:p-4 space-y-3 bg-white ${
                      mobileEditorTab === 'preview' ? 'block' : 'hidden xl:block'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-space text-[11px] font-extrabold uppercase tracking-wider text-[#111111]">
                        03 // BEFORE → AFTER PRICE PREVIEW &amp; PER-PRODUCT OVERRIDES
                      </div>
                      <span className="px-2 py-0.5 bg-[#111111] text-white font-space text-[9.5px] font-bold uppercase tabular-nums">
                        {draftItems.length} {draftItems.length === 1 ? 'UNIT' : 'UNITS'}
                      </span>
                    </div>

                    {draftItems.length === 0 ? (
                      <div className="p-10 text-center bg-[#F9FAFB] border border-dashed border-[#D4D4D8] font-hanken text-[12px] text-[#71717A]">
                        Tick products on the left to preview their exact sale prices and customize
                        individual prices here.
                      </div>
                    ) : (
                      <>
                        {/* Search Selected Units Bar */}
                        <div className="relative">
                          <span className="material-symbols-outlined text-[15px] text-[#71717A] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                            search
                          </span>
                          <input
                            type="text"
                            value={previewSearch}
                            onChange={(e) => setPreviewSearch(e.target.value)}
                            placeholder="Search selected units by SKU, Brand, Model..."
                            className="w-full h-9 pl-8 pr-7 bg-[#F9FAFB] border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-space text-[11px] text-[#111111]"
                          />
                          {previewSearch && (
                            <button
                              type="button"
                              onClick={() => setPreviewSearch('')}
                              aria-label="Clear selected units search"
                              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-[#111111] font-space text-[10px] font-bold"
                            >
                              ✕
                            </button>
                          )}
                        </div>

                        <div className="max-h-[42vh] overflow-y-auto overflow-x-hidden border border-[#E5E7EB] divide-y divide-[#E5E7EB]">
                          {filteredPreviewItems.length === 0 ? (
                            <div className="p-6 text-center font-space text-[11px] text-[#71717A]">
                              No selected units match &ldquo;{previewSearch}&rdquo;.
                            </div>
                          ) : (
                            filteredPreviewItems.map((it) => {
                          const prod = productById.get(it.productId);
                          if (!prod) return null;
                          const base = getBaseNumericPrice(prod);
                          const preview = computeSalePreview(
                            base,
                            { defaultDiscountType, defaultDiscountValue },
                            { overrideType: it.overrideType, overrideValue: it.overrideValue }
                          );
                          return (
                            <div
                              key={it.productId}
                              className="bg-white p-3 space-y-2.5 hover:bg-[#FAFAFA] transition-colors"
                            >
                              {/* Row 1: Vehicle Thumbnail + Full Name + VIEW & Remove */}
                              <div className="flex items-center justify-between gap-2.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setQuickViewPhotoIdx(0);
                                    setQuickViewProduct(prod);
                                  }}
                                  className="flex items-center gap-2.5 text-left group min-w-0 flex-1"
                                  title={`Quick overview: ${prod.brand} ${prod.name}`}
                                >
                                  <img
                                    src={prod.image}
                                    alt={prod.name}
                                    className="w-12 h-9 object-contain bg-white border border-[#E5E7EB] group-hover:border-[#111111] p-0.5 shrink-0 transition-colors"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="font-space text-[11.5px] font-bold text-[#111111] group-hover:text-primary-container transition-colors truncate">
                                      {prod.brand} — {prod.name}
                                    </div>
                                    <div className="font-space text-[9.5px] text-[#71717A] tabular-nums truncate">
                                      SKU: {prod.sku} • Regular: {formatPhpCurrency(base)}
                                    </div>
                                  </div>
                                </button>

                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    title={`Quick overview: ${prod.brand} ${prod.name}`}
                                    onClick={() => {
                                      setQuickViewPhotoIdx(0);
                                      setQuickViewProduct(prod);
                                    }}
                                    className="px-2 py-1 text-[10px] font-space font-bold bg-[#F4F4F5] hover:bg-[#111111] text-[#111111] hover:text-white border border-[#D4D4D8] inline-flex items-center gap-1 transition-colors"
                                  >
                                    <span className="material-symbols-outlined text-[13px]">
                                      visibility
                                    </span>
                                    <span>VIEW</span>
                                  </button>
                                  <button
                                    type="button"
                                    title="Remove from campaign"
                                    onClick={() => togglePickerProduct(it.productId)}
                                    className="px-2 py-1 text-[10px] font-space font-bold text-red-600 hover:bg-red-600 hover:text-white border border-red-200 transition-colors"
                                  >
                                    ✕
                                  </button>
                                </div>
                              </div>

                              {/* Row 2: Discount Rule + Custom Input + Live Before -> After Price */}
                              <div className="bg-[#F9FAFB] border border-[#E5E7EB] px-2.5 py-2 flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <select
                                    value={it.overrideType}
                                    onChange={(e) => {
                                      const nextType = e.target.value as SaleItemOverrideType;
                                      updateDraftItem(it.productId, {
                                        overrideType: nextType,
                                        overrideValue:
                                          nextType === 'exact_price'
                                            ? Math.max(1, base - 5000)
                                            : nextType === 'inherit'
                                            ? 0
                                            : it.overrideValue || 10,
                                      });
                                    }}
                                    className="h-8 px-2 bg-white border border-[#D4D4D8] font-space text-[10.5px] text-[#111111]"
                                  >
                                    <option value="inherit">Campaign Default</option>
                                    <option value="percent">Custom % Off</option>
                                    <option value="fixed_off">Custom ₱ Off</option>
                                    <option value="exact_price">Exact Sale Price (₱)</option>
                                  </select>

                                  {it.overrideType === 'inherit' ? (
                                    <span className="font-space text-[10px] font-bold text-[#71717A]">
                                      Uses {defaultDiscountValue}
                                      {defaultDiscountType === 'percent' ? '%' : ' ₱'} off
                                    </span>
                                  ) : (
                                    <input
                                      type="number"
                                      min={0}
                                      step="any"
                                      value={it.overrideValue}
                                      onChange={(e) =>
                                        updateDraftItem(it.productId, {
                                          overrideValue: Number(e.target.value),
                                        })
                                      }
                                      className="w-28 h-8 px-2 bg-white border border-[#D4D4D8] font-space text-[11px] font-bold text-[#111111] tabular-nums"
                                    />
                                  )}
                                </div>

                                <div className="flex flex-wrap items-center gap-2 ml-auto">
                                  {preview.isValid ? (
                                    <>
                                      <span className="font-space text-[10.5px] font-bold text-[#71717A] line-through tabular-nums">
                                        {formatPhpCurrency(base)}
                                      </span>
                                      <span className="font-space text-[10px] text-[#A1A1AA]">→</span>
                                      <span className="font-space text-[13px] font-extrabold text-primary-container tabular-nums">
                                        {preview.saleFormatted}
                                      </span>
                                      <span className="px-1.5 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 font-space text-[9px] font-bold whitespace-nowrap">
                                        -{preview.savingsPercent}% (Save ₱
                                        {preview.savingsAmount.toLocaleString('en-US')})
                                      </span>
                                    </>
                                  ) : (it.promoDownpayment || '').trim() ||
                                    defaultDpMode !== 'none' ? (
                                    <span className="px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 font-space text-[9.5px] font-bold">
                                      DP PROMO ONLY
                                    </span>
                                  ) : (
                                    <span className="font-space text-[10px] font-bold text-red-600">
                                      ⚠ {preview.warning}
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Row 3: Per-Product Downpayment Discount / Override + Live DP Preview */}
                              {(() => {
                                const itemDp = parsePromoDpRule(it.promoDownpayment);
                                const encodedDefaultDp = encodePromoDpRule({
                                  mode: defaultDpMode,
                                  value: defaultDpValue,
                                  text: defaultDpText,
                                });
                                const effectiveRule =
                                  (it.promoDownpayment || '').trim() || encodedDefaultDp;
                                const regularDpText =
                                  prod.originalMonthlyPrice || prod.monthlyPrice || '';
                                const dpPreview = computePromoDpPreview(
                                  regularDpText,
                                  effectiveRule
                                );
                                return (
                                  <div className="bg-[#F9FAFB] border border-[#E5E7EB] px-2.5 py-1.5">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-space text-[9px] font-bold uppercase text-[#71717A] shrink-0">
                                          PROMO DP:
                                        </span>
                                        <select
                                          value={itemDp.mode}
                                          onChange={(e) => {
                                            const nextMode = e.target.value as PromoDpMode;
                                            const nextEncoded =
                                              nextMode === 'none'
                                                ? ''
                                                : nextMode === 'percent'
                                                ? encodePromoDpRule({
                                                    mode: 'percent',
                                                    value: itemDp.value || 15,
                                                    text: '',
                                                  })
                                                : nextMode === 'fixed_off'
                                                ? encodePromoDpRule({
                                                    mode: 'fixed_off',
                                                    value: itemDp.value || 15000,
                                                    text: '',
                                                  })
                                                : 'ZERO DOWNPAYMENT';
                                            updateDraftItem(it.productId, {
                                              promoDownpayment: nextEncoded,
                                            });
                                          }}
                                          className="h-7 px-2 bg-white border border-[#D4D4D8] font-space text-[10px] text-[#111111]"
                                        >
                                          <option value="none">Campaign Default</option>
                                          <option value="percent">Custom % Off DP</option>
                                          <option value="fixed_off">Custom ₱ Off DP</option>
                                          <option value="custom_text">Custom DP Text</option>
                                        </select>

                                        {itemDp.mode === 'percent' ||
                                        itemDp.mode === 'fixed_off' ? (
                                          <input
                                            type="number"
                                            min={0}
                                            max={itemDp.mode === 'percent' ? 100 : undefined}
                                            step="any"
                                            value={itemDp.value}
                                            onChange={(e) =>
                                              updateDraftItem(it.productId, {
                                                promoDownpayment: encodePromoDpRule({
                                                  mode: itemDp.mode,
                                                  value: Number(e.target.value),
                                                  text: '',
                                                }),
                                              })
                                            }
                                            className="w-24 h-7 px-2 bg-white border border-[#D4D4D8] font-space text-[10.5px] font-bold text-[#111111] tabular-nums"
                                          />
                                        ) : itemDp.mode === 'custom_text' ? (
                                          <input
                                            type="text"
                                            value={itemDp.text}
                                            onChange={(e) =>
                                              updateDraftItem(it.productId, {
                                                promoDownpayment: e.target.value,
                                              })
                                            }
                                            placeholder="e.g., DP ₱99K • ₱24K/mo"
                                            className="w-44 h-7 px-2 bg-white border border-[#D4D4D8] font-space text-[10.5px] text-[#111111]"
                                          />
                                        ) : null}
                                      </div>

                                      {/* Live Before -> After DP Preview */}
                                      <div className="flex flex-wrap items-center gap-1.5 ml-auto">
                                        {dpPreview.changed ? (
                                          <>
                                            <span className="font-space text-[10px] font-bold text-[#71717A] line-through tabular-nums">
                                              {dpPreview.beforeLabel}
                                            </span>
                                            <span className="font-space text-[10px] text-[#A1A1AA]">
                                              →
                                            </span>
                                            <span className="font-space text-[12px] font-extrabold text-primary-container tabular-nums">
                                              {dpPreview.afterLabel}
                                            </span>
                                            {dpPreview.savingsAmount > 0 && (
                                              <span className="px-1.5 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 font-space text-[9px] font-bold whitespace-nowrap">
                                                -{dpPreview.savingsPercent}% (Save ₱
                                                {dpPreview.savingsAmount.toLocaleString('en-US')})
                                              </span>
                                            )}
                                          </>
                                        ) : (
                                          <span className="font-space text-[10px] font-semibold text-[#52525B] truncate max-w-[320px]">
                                            Regular: {regularDpText || 'No DP set'}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                );
                              })()}
                            </div>
                          );
                        })
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-4 sm:px-6 py-3 sm:py-3.5 bg-[#F9FAFB] border-t border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
              <div className="font-space text-[9.5px] sm:text-[10px] text-[#52525B] uppercase text-center sm:text-left">
                {draftItems.length} UNIT(S) IN CAMPAIGN • BASE PRICES REMAIN UNTOUCHED
              </div>
              <div className="grid grid-cols-2 sm:flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="min-h-[42px] sm:min-h-[40px] px-4 bg-white border border-[#D4D4D8] font-space text-[11px] font-bold uppercase text-[#111111]"
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[40px] px-5 bg-primary-container hover:bg-[#111111] text-white font-space text-[11px] font-extrabold uppercase tracking-wider transition-colors"
                >
                  {saving
                    ? 'SAVING...'
                    : editingId
                    ? 'SAVE CAMPAIGN CHANGES'
                    : 'CREATE SALE CAMPAIGN'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Quick Product Overview Modal (from 02 // Select Products list) */}
      {quickViewProduct && (() => {
        const base = getBaseNumericPrice(quickViewProduct);
        const isSelected = selectedIdSet.has(quickViewProduct.id);
        const existingItem = draftItems.find((it) => it.productId === quickViewProduct.id);
        const preview = computeSalePreview(
          base,
          { defaultDiscountType, defaultDiscountValue },
          existingItem
            ? { overrideType: existingItem.overrideType, overrideValue: existingItem.overrideValue }
            : { overrideType: 'inherit', overrideValue: 0 }
        );
        const photos = [
          quickViewProduct.image,
          ...(Array.isArray(quickViewProduct.galleryImages)
            ? quickViewProduct.galleryImages.filter((u) => u && u !== quickViewProduct.image)
            : []),
        ].filter(Boolean);
        const activePhoto = photos[quickViewPhotoIdx] || quickViewProduct.image;

        return (
          <div
            className="fixed inset-0 z-[105] bg-black/75 flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            onClick={() => setQuickViewProduct(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white border-2 border-[#111111] shadow-[6px_6px_0px_#111111] w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              {/* Header */}
              <div className="bg-[#111111] text-white px-4 sm:px-5 py-3 flex items-center justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-1.5 py-0.5 bg-primary-container text-white font-space text-[9px] font-extrabold uppercase tracking-wider">
                      {quickViewProduct.categoryBadge}
                    </span>
                    <span className="font-space text-[10px] font-bold text-[#A1A1AA] uppercase tabular-nums">
                      SKU: {quickViewProduct.sku}
                    </span>
                  </div>
                  <h3 className="font-anton text-[20px] sm:text-[22px] uppercase tracking-wide leading-tight mt-1 truncate">
                    {quickViewProduct.brand} — {quickViewProduct.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setQuickViewProduct(null)}
                  className="min-w-[36px] min-h-[36px] bg-[#27272A] hover:bg-primary-container text-white font-space text-xs font-bold shrink-0"
                >
                  ✕
                </button>
              </div>

              {/* Body */}
              <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                  {/* Photo Viewer */}
                  <div className="sm:col-span-5 space-y-2">
                    <div className="aspect-[4/3] bg-[#F9FAFB] border border-[#E5E7EB] p-2 flex items-center justify-center">
                      <img
                        src={activePhoto}
                        alt={quickViewProduct.name}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    {photos.length > 1 && (
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                        {photos.map((url, idx) => (
                          <button
                            key={`${url}-${idx}`}
                            type="button"
                            onClick={() => setQuickViewPhotoIdx(idx)}
                            className={`w-12 h-10 p-0.5 border bg-white shrink-0 ${
                              idx === quickViewPhotoIdx
                                ? 'border-primary-container ring-1 ring-primary-container'
                                : 'border-[#D4D4D8]'
                            }`}
                          >
                            <img src={url} alt="" className="w-full h-full object-contain" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Specs & Pricing Preview */}
                  <div className="sm:col-span-7 space-y-3">
                    <div className="bg-[#F9FAFB] border border-[#E5E7EB] p-3 space-y-2">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-space text-[10px] font-bold uppercase text-[#71717A]">
                          REGULAR BASE PRICE
                        </span>
                        <span className="font-space text-[14px] font-extrabold text-[#111111] tabular-nums">
                          {formatPhpCurrency(base)}
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between gap-2 pt-2 border-t border-[#E5E7EB]">
                        <span className="font-space text-[10px] font-bold uppercase text-primary-container">
                          IN THIS CAMPAIGN
                        </span>
                        {preview.isValid ? (
                          <div className="text-right">
                            <span className="font-space text-[16px] font-extrabold text-primary-container tabular-nums">
                              {preview.saleFormatted}
                            </span>
                            <span className="block font-space text-[9.5px] font-bold text-emerald-700">
                              SAVE ₱{preview.savingsAmount.toLocaleString('en-US')} (-
                              {preview.savingsPercent}%)
                            </span>
                          </div>
                        ) : (
                          <span className="font-space text-[10px] font-bold text-red-600">
                            {preview.warning}
                          </span>
                        )}
                      </div>
                    </div>

                    {quickViewProduct.activeSale && (
                      <div className="px-3 py-2 bg-amber-50 border border-amber-200 font-space text-[10px] text-amber-900">
                        <strong>CURRENTLY IN ACTIVE SALE:</strong>{' '}
                        {quickViewProduct.activeSale.campaignName} (
                        {quickViewProduct.activeSale.salePrice})
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      {quickViewProduct.transmissionType && (
                        <div className="bg-[#F9FAFB] border border-[#E5E7EB] px-2.5 py-1.5">
                          <div className="font-space text-[9px] font-bold uppercase text-[#71717A]">
                            TRANSMISSION
                          </div>
                          <div className="font-hanken font-semibold text-[#111111] truncate">
                            {quickViewProduct.transmissionType}
                          </div>
                        </div>
                      )}
                      {quickViewProduct.engineSpec && (
                        <div className="bg-[#F9FAFB] border border-[#E5E7EB] px-2.5 py-1.5">
                          <div className="font-space text-[9px] font-bold uppercase text-[#71717A]">
                            ENGINE / SPEC
                          </div>
                          <div className="font-hanken font-semibold text-[#111111] truncate">
                            {quickViewProduct.engineSpec}
                          </div>
                        </div>
                      )}
                      {quickViewProduct.powerSpec && (
                        <div className="bg-[#F9FAFB] border border-[#E5E7EB] px-2.5 py-1.5">
                          <div className="font-space text-[9px] font-bold uppercase text-[#71717A]">
                            DETAILS
                          </div>
                          <div className="font-hanken font-semibold text-[#111111] truncate">
                            {quickViewProduct.powerSpec}
                          </div>
                        </div>
                      )}
                      {quickViewProduct.stockBranches && (
                        <div className="bg-[#F9FAFB] border border-[#E5E7EB] px-2.5 py-1.5">
                          <div className="font-space text-[9px] font-bold uppercase text-[#71717A]">
                            BRANCHES / STOCK
                          </div>
                          <div className="font-hanken font-semibold text-[#111111] truncate">
                            {quickViewProduct.stockBranches}
                          </div>
                        </div>
                      )}
                    </div>

                    {quickViewProduct.monthlyPrice && (
                      <div className="font-space text-[10px] font-bold text-emerald-700 uppercase">
                        ✓ {quickViewProduct.monthlyPrice}
                      </div>
                    )}
                  </div>
                </div>

                {quickViewProduct.description && (
                  <div className="bg-[#F9FAFB] border border-[#E5E7EB] p-3">
                    <div className="font-space text-[9.5px] font-bold uppercase text-[#71717A] mb-1">
                      UNIT NOTES / DESCRIPTION
                    </div>
                    <p className="font-hanken text-[12px] text-[#3F3F46] leading-relaxed whitespace-pre-line">
                      {quickViewProduct.description}
                    </p>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="px-4 sm:px-5 py-3 bg-[#F9FAFB] border-t border-[#E5E7EB] flex items-center justify-between gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => togglePickerProduct(quickViewProduct.id)}
                  className={`min-h-[38px] px-4 font-space text-[10.5px] font-extrabold uppercase tracking-wider transition-colors ${
                    isSelected
                      ? 'bg-red-50 hover:bg-red-600 text-red-700 hover:text-white border border-red-300'
                      : 'bg-primary-container hover:bg-[#111111] text-white'
                  }`}
                >
                  {isSelected ? '✓ SELECTED — REMOVE FROM SALE' : '+ ADD TO THIS SALE'}
                </button>
                <button
                  type="button"
                  onClick={() => setQuickViewProduct(null)}
                  className="min-h-[38px] px-4 bg-[#111111] hover:bg-[#27272A] text-white font-space text-[10.5px] font-bold uppercase"
                >
                  CLOSE
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Custom Branded Delete Confirmation Modal */}
      <ConfirmActionModal
        isOpen={Boolean(confirmDeleteCampaign)}
        variant="danger"
        badge="DELETE SALE CAMPAIGN"
        title="CONFIRM CAMPAIGN DELETION"
        subtitle={confirmDeleteCampaign?.name}
        message="This will permanently remove the sale campaign. Every vehicle currently included in this campaign will immediately revert to its regular base price."
        confirmLabel="DELETE CAMPAIGN"
        cancelLabel="KEEP CAMPAIGN"
        isProcessing={Boolean(
          confirmDeleteCampaign && deletingId === confirmDeleteCampaign.id
        )}
        processingLabel="DELETING..."
        itemPreview={
          confirmDeleteCampaign
            ? {
                title: confirmDeleteCampaign.name,
                badge: confirmDeleteCampaign.badgeText,
                subtitle: `${confirmDeleteCampaign.itemCount} ${
                  confirmDeleteCampaign.itemCount === 1 ? 'Unit' : 'Units'
                } • ${
                  confirmDeleteCampaign.defaultDiscountType === 'percent'
                    ? `${confirmDeleteCampaign.defaultDiscountValue}% OFF`
                    : `₱${Number(confirmDeleteCampaign.defaultDiscountValue).toLocaleString(
                        'en-US'
                      )} OFF`
                }`,
                detail: `Status: ${confirmDeleteCampaign.status.toUpperCase()}`,
              }
            : undefined
        }
        onConfirm={() => void executeDeleteCampaign()}
        onCancel={() => {
          if (!deletingId) setConfirmDeleteCampaign(null);
        }}
      />
    </div>
  );
};
