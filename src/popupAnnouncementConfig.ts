export type PopupCtaAction = 'products' | 'cars' | 'motors' | 'about' | 'external' | 'none';

export interface PopupAnnouncementItem {
  id: string;
  enabled: boolean;
  badge: string;
  title: string;
  message: string;
  image: string;
  frameImage: string;
  imageScale: number;
  imageOffsetX: number;
  imageOffsetY: number;
  imageRotate: number;
  frameScale: number;
  frameOffsetX: number;
  frameOffsetY: number;
  frameRotate: number;
  framePadding: number;
  ctaLabel: string;
  ctaAction: PopupCtaAction;
  ctaUrl: string;
  ctaScale: number;
  ctaOffsetX: number;
  ctaOffsetY: number;
  ctaRotate: number;
  ctaBgColor: string;
  ctaTextColor: string;
  showOncePerSession: boolean;
  delaySeconds: number;
  updatedAt?: string;
}

export interface PopupAnnouncementConfig extends PopupAnnouncementItem {
  savedImages: string[];
  savedFrames: string[];
  items: PopupAnnouncementItem[];
  activeItemId: string | null;
}

export const DEFAULT_POPUP_IMAGE = '/uploads/popup-announcement-banner-v2.jpg';
export const DEFAULT_POPUP_FRAME = '/uploads/popup-christmas-frame-v2.png';
export const FATHERS_DAY_POPUP_IMAGE = '/uploads/popup-fathers-day-banner.jpg';
export const FATHERS_DAY_POPUP_FRAME = '/uploads/popup-fathers-day-frame.png';

export function createFathersDayPopupItem(
  siteName = 'JMC CARMOTO',
  overrides?: Partial<PopupAnnouncementItem>
): PopupAnnouncementItem {
  const brand = siteName.trim() || 'JMC CARMOTO';
  return createDefaultPopupItem(brand, {
    id: 'popup-fathers-day-sale',
    enabled: false,
    badge: 'FATHER’S DAY SPECIAL',
    title: `${brand} • FATHER'S DAY BIG SALE`,
    message:
      'Treat Dad to his dream ride! Exclusive Father’s Day deals on verified cars, SUVs, and motorcycles with up to 50% off.',
    image: FATHERS_DAY_POPUP_IMAGE,
    frameImage: FATHERS_DAY_POPUP_FRAME,
    framePadding: 44,
    ctaLabel: 'SHOP NOW',
    ctaAction: 'products',
    ...overrides,
  });
}

export function createDefaultPopupItem(
  siteName = 'JMC CARMOTO',
  overrides?: Partial<PopupAnnouncementItem>
): PopupAnnouncementItem {
  const brand = siteName.trim() || 'JMC CARMOTO';
  return {
    id: overrides?.id || 'popup-christmas-sale',
    enabled: overrides?.enabled ?? false,
    badge: overrides?.badge ?? 'SPECIAL OFFER',
    title: overrides?.title ?? `${brand} • CHRISTMAS BIG SALE`,
    message:
      overrides?.message ??
      'Celebrate the Christmas Sale with amazing discounts on verified cars and motorcycles! Shop now and make your holidays even more joyful!',
    image: overrides?.image !== undefined ? overrides.image : DEFAULT_POPUP_IMAGE,
    frameImage: overrides?.frameImage !== undefined ? overrides.frameImage : DEFAULT_POPUP_FRAME,
    imageScale: overrides?.imageScale ?? 100,
    imageOffsetX: overrides?.imageOffsetX ?? 0,
    imageOffsetY: overrides?.imageOffsetY ?? 0,
    imageRotate: overrides?.imageRotate ?? 0,
    frameScale: overrides?.frameScale ?? 100,
    frameOffsetX: overrides?.frameOffsetX ?? 0,
    frameOffsetY: overrides?.frameOffsetY ?? 0,
    frameRotate: overrides?.frameRotate ?? 0,
    framePadding: overrides?.framePadding ?? 48,
    ctaLabel: overrides?.ctaLabel ?? 'SHOP NOW',
    ctaAction: overrides?.ctaAction ?? 'products',
    ctaUrl: overrides?.ctaUrl ?? '',
    ctaScale: overrides?.ctaScale ?? 100,
    ctaOffsetX: overrides?.ctaOffsetX ?? 0,
    ctaOffsetY: overrides?.ctaOffsetY ?? 0,
    ctaRotate: overrides?.ctaRotate ?? 0,
    ctaBgColor: overrides?.ctaBgColor ?? '#DC2626',
    ctaTextColor: overrides?.ctaTextColor ?? '#FFFFFF',
    showOncePerSession: overrides?.showOncePerSession ?? true,
    delaySeconds: overrides?.delaySeconds ?? 1,
    updatedAt: overrides?.updatedAt || new Date().toISOString(),
  };
}

export function createDefaultPopupAnnouncement(siteName = 'JMC CARMOTO'): PopupAnnouncementConfig {
  const fathersDayItem = createFathersDayPopupItem(siteName, { enabled: false });
  const christmasItem = createDefaultPopupItem(siteName, { enabled: false });
  return {
    ...fathersDayItem,
    enabled: false,
    savedImages: [FATHERS_DAY_POPUP_IMAGE, DEFAULT_POPUP_IMAGE],
    savedFrames: [FATHERS_DAY_POPUP_FRAME, DEFAULT_POPUP_FRAME],
    items: [fathersDayItem, christmasItem],
    activeItemId: null,
  };
}

const VALID_CTA_ACTIONS: PopupCtaAction[] = [
  'products',
  'cars',
  'motors',
  'about',
  'external',
  'none',
];

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = Number(val);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;
}

function normalizePopupItem(
  raw: unknown,
  siteName: string,
  fallbackId: string
): PopupAnnouncementItem {
  const fallback = createDefaultPopupItem(siteName, { id: fallbackId });
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;
  const rawAction = typeof obj.ctaAction === 'string' ? obj.ctaAction.trim().toLowerCase() : '';
  const ctaAction: PopupCtaAction = (VALID_CTA_ACTIONS as string[]).includes(rawAction)
    ? (rawAction as PopupCtaAction)
    : fallback.ctaAction;

  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : fallbackId,
    enabled: Boolean(obj.enabled),
    badge: typeof obj.badge === 'string' ? obj.badge.trim() : fallback.badge,
    title: typeof obj.title === 'string' ? obj.title.trim() : fallback.title,
    message: typeof obj.message === 'string' ? obj.message.trim() : fallback.message,
    image: typeof obj.image === 'string' ? obj.image.trim() : '',
    frameImage:
      typeof obj.frameImage === 'string' ? obj.frameImage.trim() : fallback.frameImage,
    imageScale: clampNum(obj.imageScale, 50, 150, fallback.imageScale),
    imageOffsetX: clampNum(obj.imageOffsetX, -50, 50, fallback.imageOffsetX),
    imageOffsetY: clampNum(obj.imageOffsetY, -50, 50, fallback.imageOffsetY),
    imageRotate: clampNum(obj.imageRotate, -180, 180, fallback.imageRotate),
    frameScale: clampNum(obj.frameScale, 80, 140, fallback.frameScale),
    frameOffsetX: clampNum(obj.frameOffsetX, -25, 25, fallback.frameOffsetX),
    frameOffsetY: clampNum(obj.frameOffsetY, -25, 25, fallback.frameOffsetY),
    frameRotate: clampNum(obj.frameRotate, -180, 180, fallback.frameRotate),
    framePadding: clampNum(obj.framePadding, 0, 96, fallback.framePadding),
    ctaLabel: typeof obj.ctaLabel === 'string' ? obj.ctaLabel.trim() : fallback.ctaLabel,
    ctaAction,
    ctaUrl: typeof obj.ctaUrl === 'string' ? obj.ctaUrl.trim() : '',
    ctaScale: clampNum(obj.ctaScale, 60, 160, fallback.ctaScale),
    ctaOffsetX: clampNum(obj.ctaOffsetX, -48, 48, fallback.ctaOffsetX),
    ctaOffsetY: clampNum(obj.ctaOffsetY, -78, 16, fallback.ctaOffsetY),
    ctaRotate: clampNum(obj.ctaRotate, -180, 180, fallback.ctaRotate),
    ctaBgColor:
      typeof obj.ctaBgColor === 'string' && obj.ctaBgColor.trim()
        ? obj.ctaBgColor.trim()
        : fallback.ctaBgColor,
    ctaTextColor:
      typeof obj.ctaTextColor === 'string' && obj.ctaTextColor.trim()
        ? obj.ctaTextColor.trim()
        : fallback.ctaTextColor,
    showOncePerSession:
      typeof obj.showOncePerSession === 'boolean'
        ? obj.showOncePerSession
        : fallback.showOncePerSession,
    delaySeconds: clampNum(obj.delaySeconds, 0, 15, fallback.delaySeconds),
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : fallback.updatedAt,
  };
}

function normalizeAssetList(raw: unknown, extraUrls: string[], defaultUrls: string[]): string[] {
  const list = Array.isArray(raw)
    ? raw.filter((u): u is string => typeof u === 'string' && u.trim().length > 0).map((u) => u.trim())
    : [];
  const merged = [...extraUrls.filter(Boolean), ...list, ...defaultUrls];
  return Array.from(new Set(merged)).slice(0, 16);
}

/**
 * Syncs top-level active pop-up fields from `items` so the storefront always reads
 * the single currently enabled/active pop-up cleanly.
 */
export function buildPopupConfigFromItems(
  items: PopupAnnouncementItem[],
  savedImages: string[],
  savedFrames: string[],
  siteName = 'JMC CARMOTO'
): PopupAnnouncementConfig {
  const safeItems = items.length > 0 ? items : [createDefaultPopupItem(siteName, { enabled: false })];
  const activeItem = safeItems.find((it) => it.enabled) || safeItems[0];
  const mergedImages = normalizeAssetList(
    savedImages,
    safeItems.map((it) => it.image),
    [DEFAULT_POPUP_IMAGE, FATHERS_DAY_POPUP_IMAGE]
  );
  const mergedFrames = normalizeAssetList(
    savedFrames,
    safeItems.map((it) => it.frameImage),
    [DEFAULT_POPUP_FRAME, FATHERS_DAY_POPUP_FRAME]
  );
  return {
    ...activeItem,
    enabled: Boolean(safeItems.some((it) => it.enabled)),
    savedImages: mergedImages,
    savedFrames: mergedFrames,
    items: safeItems,
    activeItemId: safeItems.find((it) => it.enabled)?.id || null,
  };
}

export function normalizePopupAnnouncement(
  raw: unknown,
  siteName = 'JMC CARMOTO'
): PopupAnnouncementConfig {
  const fallback = createDefaultPopupAnnouncement(siteName);
  if (!raw || typeof raw !== 'object') {
    return fallback;
  }
  const obj = raw as Record<string, unknown>;

  let items: PopupAnnouncementItem[] = [];
  if (Array.isArray(obj.items) && obj.items.length > 0) {
    items = obj.items.map((entry, idx) =>
      normalizePopupItem(entry, siteName, `popup-${idx + 1}`)
    );
  } else {
    // Migrate legacy single-popup config into a 2-item list (keeping Christmas + adding Father's Day draft)
    items = [
      normalizePopupItem(obj, siteName, 'popup-christmas-sale'),
      createFathersDayPopupItem(siteName),
    ];
  }

  return buildPopupConfigFromItems(
    items,
    Array.isArray(obj.savedImages) ? (obj.savedImages as string[]) : [],
    Array.isArray(obj.savedFrames) ? (obj.savedFrames as string[]) : [],
    siteName
  );
}
