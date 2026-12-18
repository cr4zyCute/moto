export type SaleDiscountType = 'percent' | 'fixed_off';

export type SaleItemOverrideType = 'inherit' | 'percent' | 'fixed_off' | 'exact_price';

export type SaleCampaignLifecycleStatus = 'live' | 'scheduled' | 'paused' | 'expired';

export interface ActiveProductSale {
  campaignId: string;
  campaignName: string;
  badgeText: string;
  salePrice: string;
  saleNumericPrice: number;
  savingsAmount: number;
  savingsPercent: number;
  discountLabel: string;
  promoDownpayment?: string;
  endsAt: string;
}

export interface SaleCampaignItemRecord {
  id: string;
  campaignId: string;
  productId: string;
  overrideType: SaleItemOverrideType;
  overrideValue: number;
  promoDownpayment?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface SaleCampaignRecord {
  id: string;
  name: string;
  badgeText: string;
  description: string;
  defaultDiscountType: SaleDiscountType;
  defaultDiscountValue: number;
  defaultPromoDownpayment?: string;
  isActive: boolean;
  startsAt: string;
  endsAt: string;
  status: SaleCampaignLifecycleStatus;
  itemCount: number;
  items: SaleCampaignItemRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface SalePreviewResult {
  saleNumericPrice: number;
  saleFormatted: string;
  savingsAmount: number;
  savingsPercent: number;
  discountLabel: string;
  isValid: boolean;
  warning: string | null;
}

export function formatPhpCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `₱${safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function computeCampaignStatus(
  campaign: { isActive: boolean; startsAt?: string; endsAt?: string },
  nowMs: number = Date.now()
): SaleCampaignLifecycleStatus {
  if (!campaign.isActive) return 'paused';
  const startsMs = campaign.startsAt ? Date.parse(campaign.startsAt) : Number.NaN;
  const endsMs = campaign.endsAt ? Date.parse(campaign.endsAt) : Number.NaN;
  if (!Number.isNaN(endsMs) && nowMs > endsMs) return 'expired';
  if (!Number.isNaN(startsMs) && nowMs < startsMs) return 'scheduled';
  return 'live';
}

export function computeSalePreview(
  baseNumericPrice: number,
  campaignDefault: {
    defaultDiscountType: SaleDiscountType;
    defaultDiscountValue: number;
  },
  itemOverride?: {
    overrideType: SaleItemOverrideType;
    overrideValue: number;
  }
): SalePreviewResult {
  const base = Number.isFinite(baseNumericPrice) ? Math.round(baseNumericPrice) : 0;
  if (base <= 0) {
    return {
      saleNumericPrice: 0,
      saleFormatted: formatPhpCurrency(0),
      savingsAmount: 0,
      savingsPercent: 0,
      discountLabel: '',
      isValid: false,
      warning: 'Base price must be greater than ₱0',
    };
  }

  const mode: SaleItemOverrideType = itemOverride?.overrideType || 'inherit';
  const rawVal =
    mode === 'inherit'
      ? Number(campaignDefault.defaultDiscountValue || 0)
      : Number(itemOverride?.overrideValue || 0);

  let computed = base;
  if (mode === 'inherit') {
    if (campaignDefault.defaultDiscountType === 'percent') {
      computed = Math.round(base * (1 - rawVal / 100));
    } else {
      computed = Math.round(base - rawVal);
    }
  } else if (mode === 'percent') {
    computed = Math.round(base * (1 - rawVal / 100));
  } else if (mode === 'fixed_off') {
    computed = Math.round(base - rawVal);
  } else if (mode === 'exact_price') {
    computed = Math.round(rawVal);
  }

  if (!Number.isFinite(computed) || computed <= 0) {
    return {
      saleNumericPrice: 0,
      saleFormatted: formatPhpCurrency(0),
      savingsAmount: 0,
      savingsPercent: 0,
      discountLabel: '',
      isValid: false,
      warning: 'Sale price must be greater than ₱0',
    };
  }

  if (computed >= base) {
    return {
      saleNumericPrice: computed,
      saleFormatted: formatPhpCurrency(computed),
      savingsAmount: 0,
      savingsPercent: 0,
      discountLabel: '',
      isValid: false,
      warning: 'Sale price must be lower than regular price',
    };
  }

  const savingsAmount = base - computed;
  const savingsPercent = Math.max(1, Math.round((savingsAmount / base) * 100));
  const discountLabel =
    mode === 'percent' || (mode === 'inherit' && campaignDefault.defaultDiscountType === 'percent')
      ? `-${savingsPercent}%`
      : `SAVE ₱${savingsAmount.toLocaleString('en-US')}`;

  return {
    saleNumericPrice: computed,
    saleFormatted: formatPhpCurrency(computed),
    savingsAmount,
    savingsPercent,
    discountLabel,
    isValid: true,
    warning: null,
  };
}

export type PromoDpMode = 'none' | 'percent' | 'fixed_off' | 'custom_text';

export interface ParsedPromoDpRule {
  mode: PromoDpMode;
  value: number;
  text: string;
}

export function parsePromoDpRule(raw?: string): ParsedPromoDpRule {
  const s = String(raw || '').trim();
  if (!s) return { mode: 'none', value: 0, text: '' };
  if (s.startsWith('__DP_PCT__:')) {
    const val = Math.max(0, Number(s.slice('__DP_PCT__:'.length)) || 0);
    return { mode: 'percent', value: val, text: '' };
  }
  if (s.startsWith('__DP_FIXED__:')) {
    const val = Math.max(0, Number(s.slice('__DP_FIXED__:'.length)) || 0);
    return { mode: 'fixed_off', value: val, text: '' };
  }
  return { mode: 'custom_text', value: 0, text: s };
}

export function encodePromoDpRule(rule: ParsedPromoDpRule): string {
  if (rule.mode === 'none') return '';
  if (rule.mode === 'percent') {
    const val = Math.max(0, Math.min(100, Number(rule.value || 0)));
    return val > 0 ? `__DP_PCT__:${val}` : '';
  }
  if (rule.mode === 'fixed_off') {
    const val = Math.max(0, Number(rule.value || 0));
    return val > 0 ? `__DP_FIXED__:${val}` : '';
  }
  return rule.text.trim();
}

export function resolvePromoDownpaymentText(
  regularMonthlyPrice: string,
  encodedRule?: string
): string {
  const rule = parsePromoDpRule(encodedRule);
  if (rule.mode === 'none') return '';
  if (rule.mode === 'custom_text') return rule.text;

  const baseText = String(regularMonthlyPrice || '');
  const dpMatch = baseText.match(/\b(DP\s*₱?\s*)([\d,]+(?:\.\d+)?)\s*([Kk])?/i);
  if (!dpMatch) return '';

  const rawNum = parseFloat(dpMatch[2].replace(/,/g, ''));
  if (!Number.isFinite(rawNum) || rawNum <= 0) return '';
  const hadK = Boolean(dpMatch[3]);
  const dpPesos = hadK ? Math.round(rawNum * 1000) : Math.round(rawNum);

  const nextDp =
    rule.mode === 'percent'
      ? Math.max(0, Math.round(dpPesos * (1 - rule.value / 100)))
      : Math.max(0, Math.round(dpPesos - rule.value));

  const formattedDp =
    nextDp === 0
      ? 'ZERO DP'
      : hadK && nextDp % 1000 === 0
      ? `DP ₱${(nextDp / 1000).toLocaleString('en-US')}K`
      : `DP ₱${nextDp.toLocaleString('en-US')}`;

  return baseText.replace(dpMatch[0], formattedDp);
}

export interface PromoDpPreview {
  beforeLabel: string;
  afterLabel: string;
  savingsAmount: number;
  savingsPercent: number;
  changed: boolean;
}

export function computePromoDpPreview(
  regularMonthlyPrice: string,
  encodedRule?: string
): PromoDpPreview {
  const baseText = String(regularMonthlyPrice || '').trim();
  const dpMatch = baseText.match(/\b(DP\s*₱?\s*)([\d,]+(?:\.\d+)?)\s*([Kk])?/i);
  const beforeShort = dpMatch ? dpMatch[0].trim() : baseText || 'No DP set';

  const rule = parsePromoDpRule(encodedRule);
  if (rule.mode === 'none') {
    return {
      beforeLabel: beforeShort,
      afterLabel: beforeShort,
      savingsAmount: 0,
      savingsPercent: 0,
      changed: false,
    };
  }

  if (rule.mode === 'custom_text') {
    return {
      beforeLabel: beforeShort,
      afterLabel: rule.text,
      savingsAmount: 0,
      savingsPercent: 0,
      changed: Boolean(rule.text && rule.text !== baseText),
    };
  }

  if (!dpMatch) {
    return {
      beforeLabel: beforeShort,
      afterLabel: beforeShort,
      savingsAmount: 0,
      savingsPercent: 0,
      changed: false,
    };
  }

  const rawNum = parseFloat(dpMatch[2].replace(/,/g, ''));
  if (!Number.isFinite(rawNum) || rawNum <= 0) {
    return {
      beforeLabel: beforeShort,
      afterLabel: beforeShort,
      savingsAmount: 0,
      savingsPercent: 0,
      changed: false,
    };
  }

  const hadK = Boolean(dpMatch[3]);
  const dpPesos = hadK ? Math.round(rawNum * 1000) : Math.round(rawNum);
  const nextDp =
    rule.mode === 'percent'
      ? Math.max(0, Math.round(dpPesos * (1 - rule.value / 100)))
      : Math.max(0, Math.round(dpPesos - rule.value));
  const savingsAmount = Math.max(0, dpPesos - nextDp);
  const savingsPercent =
    savingsAmount > 0 ? Math.max(1, Math.round((savingsAmount / dpPesos) * 100)) : 0;

  const afterShort =
    nextDp === 0
      ? 'ZERO DP'
      : hadK && nextDp % 1000 === 0
      ? `DP ₱${(nextDp / 1000).toLocaleString('en-US')}K`
      : `DP ₱${nextDp.toLocaleString('en-US')}`;

  return {
    beforeLabel: beforeShort,
    afterLabel: afterShort,
    savingsAmount,
    savingsPercent,
    changed: savingsAmount > 0,
  };
}


