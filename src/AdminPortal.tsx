import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { parseSocialVideoUrl } from './socialVideoUtils';
import { SaleCampaignsTab } from './SaleCampaignsTab';
import { UserManagementTab } from './UserManagementTab';
import { ActiveProductSale, SaleCampaignRecord } from './salePricingTypes';
import { HeroImageCropper } from './HeroImageCropper';
import { RealtimeKpiLineGraph, RealtimeKpiPoint } from './RealtimeKpiLineGraph';
import { CustomSelect, CustomSelectOption } from './CustomSelect';
import { ConfirmActionModal } from './ConfirmActionModal';
import { ProcessStepLoadingModal, ProcessStep } from './ProcessStepLoadingModal';
import {
  AdminSessionSkeleton,
  AdminDashboardSkeleton,
  AdminInventorySkeleton,
  AdminHeroSlidesSkeleton,
  AdminBottomPromoStripSkeleton,
  AdminShortReelsSkeleton,
  AdminProfileSkeleton,
} from './AdminSkeletons';
import {
  AboutPillarItem,
  AboutSectionConfig,
  AboutStatItem,
  createDefaultAboutSection,
  normalizeAboutSection,
} from './aboutSectionConfig';
import {
  HeroStripCard,
  createDefaultHeroStripCards,
  normalizeHeroStripCards,
} from './heroStripConfig';
import {
  MapBranchLocation,
  buildGoogleMapsDirectionsUrl,
  buildOsmEmbedUrl,
  createDefaultMapLocations,
  normalizeMapLocations,
  parseCoordinatesFromInput,
} from './mapLocationsConfig';
import {
  PopupAnnouncementConfig,
  PopupAnnouncementItem,
  buildPopupConfigFromItems,
  createDefaultPopupAnnouncement,
  createDefaultPopupItem,
  normalizePopupAnnouncement,
} from './popupAnnouncementConfig';
import { PopupCanvasEditorModal } from './PopupCanvasEditorModal';

export interface AdminSiteProfile {
  id: string;
  siteName: string;
  tagline: string;
  logoUrl: string;
  topAnnouncement: string;
  contactPhone: string;
  contactEmail: string;
  operationalHours: string;
  addressLine: string;
  facebookUrl: string;
  instagramUrl: string;
  tiktokUrl: string;
  youtubeUrl: string;
  googleReviewUrl?: string;
  aboutBadge: string;
  aboutDescription: string;
  aboutSection?: AboutSectionConfig;
  heroStripCards?: HeroStripCard[];
  mapLocations?: MapBranchLocation[];
  popupAnnouncement?: PopupAnnouncementConfig;
  newArrivalExpiryDays?: number;
  copyrightText: string;
  updatedAt?: string;
}

const DEFAULT_ADMIN_SITE_PROFILE: AdminSiteProfile = {
  id: 'main',
  siteName: 'JMC CARMOTO',
  tagline: 'WE BUY • WE SELL • WE TRADE',
  logoUrl: '/uploads/jmc-carmoto-logo.png',
  topAnnouncement:
    'We Buy / We Sell / We Trade • Registered Cars & Motorcycles in Toril & Polomolok — Call 0976-590-7044!',
  contactPhone: '0976-590-7044 / 0926-590-1891',
  contactEmail: 'jmccarmoto055@gmail.com',
  operationalHours: 'Monday - Sunday, 8:00 AM - 7:00 PM PHT',
  addressLine: 'Toril, Davao City & Polomolok, South Cotabato',
  facebookUrl: 'https://www.facebook.com/jmccarmoto055',
  instagramUrl: '',
  tiktokUrl: '',
  youtubeUrl: '',
  googleReviewUrl: '',
  aboutBadge: '[ OFFICIAL DEALERSHIP • TORIL & POLOMOLOK ]',
  aboutDescription:
    'JMC CarMoto is Mindanao’s trusted dealership for quality pre-owned cars, 4x4 pickups, SUVs, scooters, underbones, and big bikes. Every unit comes inspected with complete OR/CR papers, free helmet, free full tank, free delivery options, and dealership warranty.',
  aboutSection: createDefaultAboutSection(),
  heroStripCards: createDefaultHeroStripCards(),
  mapLocations: createDefaultMapLocations(),
  copyrightText:
    '© 2026 JMC CARMOTO. WE BUY, WE SELL & WE TRADE QUALITY CARS & MOTORCYCLES. ALL RIGHTS RESERVED.',
};

function formatSocialHref(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export interface AdminShortReel {
  id: string;
  sortOrder?: number;
  title: string;
  bikeModel: string;
  tag: string;
  badge: string;
  videoUrl: string;
  posterUrl: string;
  likes: string;
  numericLikes: number;
  comments: string;
  shares: string;
  views: string;
  audioTrack: string;
  date: string;
  updatedAt?: string;
}

export interface AdminHeroSlide {
  id: string;
  sortOrder?: number;
  categoryKey: string;
  brandBox: string;
  bigNumber: string;
  headlineSuffix: string;
  badgeText: string;
  image?: string;
  imageFit?: 'contain' | 'cover';
  imagePosition?: string;
  imageScale?: number;
  tier1Label: string;
  tier1Title: string;
  tier1MinLabel: string;
  tier1MinAmount: string;
  tier1Code: string;
  tier2Label: string;
  tier2Title: string;
  tier2MinLabel: string;
  tier2MinAmount: string;
  tier2Code: string;
  dateRange: string;
  countdownText: string;
  ctaText: string;
  finePrint: string;
  watermark: string;
  updatedAt?: string;
}

export interface AdminProductItem {
  id: string;
  sku: string;
  categoryKey: 'underbone-clutch' | 'scooters' | 'superbikes' | 'cars';
  categoryBadge: string;
  transmissionType:
    | 'Manual Transmission'
    | 'Semi-Auto Underbone'
    | 'Automatic Scooter'
    | 'Automatic / CVT Car'
    | '4x4 Off-Road / AT';
  brand: string;
  name: string;
  price: string;
  numericPrice: number;
  originalPrice?: string;
  originalNumericPrice?: number;
  originalMonthlyPrice?: string;
  activeSale?: ActiveProductSale | null;
  monthlyPrice: string;
  engineSpec: string;
  powerSpec: string;
  image: string;
  galleryImages?: string[];
  stockBranches: string;
  voucherCode: string;
  voucherDiscount: string;
  description: string;
  colorways: Array<{ name: string; hex: string }>;
  telemetrySpecs: Array<{ label: string; value: string }>;
  isNewArrival?: boolean;
  favoriteCount?: number;
  userFavoriteCount?: number;
  guestFavoriteCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

function formatBytesReadable(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatAdminDateTime(iso?: string): string {
  if (!iso) return '—';
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return '—';
  const d = new Date(ts);
  const datePart = d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const timePart = d.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  return `${datePart} • ${timePart}`;
}

interface KpiTelemetrySnapshot {
  totalProducts: number;
  totalSlides: number;
  totalInventoryValue: number;
  totalReels: number;
  label?: string;
  recordedAt: string;
}

interface TursoCloudAnalytics {
  enabled: boolean;
  connected: boolean;
  host: string;
  region: string;
  sqliteVersion: string;
  latencyMs: number;
  dbSizeBytes: number;
  pageCount: number;
  pageSize: number;
  freelistPages: number;
  totalRows: number;
  tables: Array<{ name: string; rows: number }>;
  productsPayloadBytes: number;
  fbLinkProducts: number;
  uploadPathProducts: number;
  base64BlobProducts: number;
  lastSyncAt: string | null;
  measuredAt: string;
  error: string | null;
}

interface DashboardPayload {
  database: {
    engine: string;
    filePath: string;
    fileSizeBytes: number;
    activeSessions: number;
  };
  tursoAnalytics?: TursoCloudAnalytics;
  metrics: {
    totalProducts: number;
    totalSlides: number;
    totalReels?: number;
    totalInventoryValue: number;
    avgPrice: number;
    minPrice: number;
    maxPrice: number;
  };
  telemetrySeries?: KpiTelemetrySnapshot[];
  categoryBreakdown: Array<{ categoryKey: string; count: number; totalValue: number }>;
  brandBreakdown: Array<{ brand: string; count: number; totalValue: number }>;
  recentAudits: Array<{
    id: number;
    actor: string;
    action: string;
    targetType: string;
    targetId: string;
    summary: string;
    createdAt: string;
  }>;
}

interface AdminPortalProps {
  onExitToStorefront: () => void;
  onDatabaseChanged: () => void;
}

const PRESET_BIKES_IMAGES = [
  '/uploads/jmc-carmoto-logo.png',
  '/uploads/jmc-hero-banner-1.jpg',
  '/uploads/jmc-hero-banner-2.jpg',
  '/uploads/jmc-hero-banner-3.jpg',
  '/uploads/jmc-hero-banner-4.jpg',
  '/uploads/jmc-hero-banner-5.jpg',
  '/uploads/jmc-motor-cb150x-2024.jpg',
  '/uploads/jmc-motor-cbr500r-2021.jpg',
  '/uploads/jmc-motor-nmax-v2-2023.jpg',
  '/uploads/jmc-motor-versys-650.jpg',
  '/uploads/jmc-motor-bmw-gs310-2018.jpg',
  '/uploads/jmc-motor-click-160-2023.jpg',
  '/uploads/jmc-motor-raider150-2022.jpg',
  '/uploads/jmc-motor-winner-x-2024.jpg',
  '/uploads/jmc-motor-fazzio-125-2023.jpg',
  '/uploads/jmc-motor-vstrom-250-2023.jpg',
  '/uploads/jmc-motor-cfmoto-nk300-2021.jpg',
  '/uploads/jmc-motor-benelli-evo200-2021.jpg',
  '/uploads/jmc-motor-mio-gear.jpg',
  '/uploads/jmc-motor-mio-gravis-2022.jpg',
  '/uploads/jmc-motor-yamaha-yz250fx.jpg',
  '/uploads/jmc-motor-yamaha-yz250.jpg',
  '/uploads/jmc-motor-kymco-dollar150.jpg',
  '/uploads/jmc-car-fj-cruiser-2022.jpg',
  '/uploads/jmc-car-navara-pro4x-2022.jpg',
  '/uploads/jmc-car-hilux-conquest-2020.jpg',
  '/uploads/jmc-car-hilux-conquest-4x4-2018.jpg',
  '/uploads/jmc-car-fortuner-v-2016.jpg',
  '/uploads/jmc-car-montero-gls-2016.jpg',
  '/uploads/jmc-car-haval-h6-2026.jpg',
  '/uploads/jmc-car-mg-zs-alpha-2019.jpg',
  '/uploads/jmc-car-honda-crv-2019.jpg',
  '/uploads/jmc-car-hyundai-santafe-2019.jpg',
  '/uploads/jmc-car-ford-transit-2020.jpg',
  '/uploads/jmc-car-navara-vl-2021.jpg',
  '/uploads/jmc-car-nissan-juke-2017.jpg',
  '/uploads/jmc-car-mazda-bongo-2021.jpg',
];

const PRODUCT_CATEGORY_META: Record<
  AdminProductItem['categoryKey'],
  {
    label: string;
    badge: string;
    defaultTransmission: AdminProductItem['transmissionType'];
    fallbackImage: string;
  }
> = {
  'underbone-clutch': {
    label: 'Underbone & Manual Transmission',
    badge: 'MANUAL TRANSMISSION',
    defaultTransmission: 'Manual Transmission',
    fallbackImage: '/uploads/jmc-motor-raider150-2022.jpg',
  },
  scooters: {
    label: 'Automatic Scooters',
    badge: 'AUTOMATIC SCOOTER',
    defaultTransmission: 'Automatic Scooter',
    fallbackImage: '/uploads/jmc-motor-click-160-2023.jpg',
  },
  superbikes: {
    label: 'Sportbikes & Big Bikes',
    badge: 'FLAGSHIP BIG BIKE',
    defaultTransmission: 'Manual Transmission',
    fallbackImage: '/uploads/jmc-motor-cbr500r-2021.jpg',
  },
  cars: {
    label: 'Cars & 4x4 Vehicles',
    badge: 'CARS & 4X4',
    defaultTransmission: 'Automatic / CVT Car',
    fallbackImage: '/uploads/jmc-car-fj-cruiser-2022.jpg',
  },
};

const PRODUCT_DOCUMENT_OPTIONS = [
  'Complete Papers (OR/CR & DOS)',
  'Complete Original OR/CR',
  'Complete Papers • LTO Registered',
  'Open Deed of Sale • Complete OR/CR',
  'Casa Released • Complete Documents',
  'Original CR & OR On-Hand',
] as const;

const DEFAULT_VEHICLE_BRANDS = [
  'YAMAHA',
  'HONDA',
  'SUZUKI',
  'KAWASAKI',
  'DUCATI',
  'TOYOTA',
  'MITSUBISHI',
  'FORD',
  'NISSAN',
  'ISUZU',
  'HYUNDAI',
];

export function AdminPortal({ onExitToStorefront, onDatabaseChanged }: AdminPortalProps) {
  // Auth State (Session stays strictly in HttpOnly cookie; only CSRF token is held in memory)
  const [csrfToken, setCsrfToken] = useState<string>('');
  const [adminUser, setAdminUser] = useState<{ username: string; role: string } | null>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [loginUsername, setLoginUsername] = useState<string>('');
  const [loginPassword, setLoginPassword] = useState<string>('');
  const [loginError, setLoginError] = useState<string>('');
  const [loginSuccessMsg, setLoginSuccessMsg] = useState<string>('');
  const [loginBusy, setLoginBusy] = useState<boolean>(false);

  // Admin Owner-Email Forgot Password OTP State
  const [adminForgotMode, setAdminForgotMode] = useState<boolean>(false);
  const [adminForgotStep, setAdminForgotStep] = useState<
    'confirm' | 'verify_otp' | 'change_password' | 'done'
  >('confirm');
  const [adminOwnerMaskedEmail, setAdminOwnerMaskedEmail] = useState<string>('');
  const [adminForgotInfo, setAdminForgotInfo] = useState<string>('');
  const [adminForgotError, setAdminForgotError] = useState<string>('');
  const [adminForgotBusy, setAdminForgotBusy] = useState<boolean>(false);
  const [adminForgotOtp, setAdminForgotOtp] = useState<string>('');
  const [adminForgotCooldown, setAdminForgotCooldown] = useState<number>(0);
  const [adminResetToken, setAdminResetToken] = useState<string>('');
  const [adminNewPassword, setAdminNewPassword] = useState<string>('');
  const [adminConfirmPassword, setAdminConfirmPassword] = useState<string>('');
  const [showAdminNewPassword, setShowAdminNewPassword] = useState<boolean>(false);

  // 7 Admin Pages: 'dashboard' | 'products' | 'slides' | 'reels' | 'profile' | 'sales' | 'users'
  const [activeAdminTab, setActiveAdminTab] = useState<
    'dashboard' | 'products' | 'slides' | 'reels' | 'profile' | 'sales' | 'users'
  >(() => {
    const match = window.location.hash
      .toLowerCase()
      .match(/^#admin\/(dashboard|products|slides|reels|profile|sales|users)$/);
    return (
      (match?.[1] as 'dashboard' | 'products' | 'slides' | 'reels' | 'profile' | 'sales' | 'users') ||
      'dashboard'
    );
  });
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(false);

  const handleSelectAdminTab = useCallback(
    (tabId: 'dashboard' | 'products' | 'slides' | 'reels' | 'profile' | 'sales' | 'users') => {
      setActiveAdminTab(tabId);
      setSidebarOpen(false);
      window.history.replaceState(null, '', `#admin/${tabId}`);
    },
    []
  );

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen]);

  // Live Storefront Data States
  const [dashboardData, setDashboardData] = useState<DashboardPayload | null>(null);
  const [kpiHistory, setKpiHistory] = useState<KpiTelemetrySnapshot[]>([]);
  const [products, setProducts] = useState<AdminProductItem[]>([]);
  const [slides, setSlides] = useState<AdminHeroSlide[]>([]);
  const [reels, setReels] = useState<AdminShortReel[]>([]);
  const [siteProfile, setSiteProfile] = useState<AdminSiteProfile>(DEFAULT_ADMIN_SITE_PROFILE);
  const [saleCampaigns, setSaleCampaigns] = useState<SaleCampaignRecord[]>([]);
  const [loadingSales, setLoadingSales] = useState<boolean>(false);
  const [selectedInventoryIds, setSelectedInventoryIds] = useState<string[]>([]);
  const [bulkTargetCampaignId, setBulkTargetCampaignId] = useState<string>('');
  const [bulkAddingToSale, setBulkAddingToSale] = useState<boolean>(false);
  const [preselectedSaleProductIds, setPreselectedSaleProductIds] = useState<string[]>([]);
  const [showSalesInfoPopover, setShowSalesInfoPopover] = useState<boolean>(false);
  const [newArrivalSettingsOpen, setNewArrivalSettingsOpen] = useState<boolean>(false);
  const [newArrivalExpiryDraft, setNewArrivalExpiryDraft] = useState<number>(0);
  const [savingNewArrivalExpiry, setSavingNewArrivalExpiry] = useState<boolean>(false);
  const [bulkUpdatingNewArrival, setBulkUpdatingNewArrival] = useState<boolean>(false);
  const [openInventoryMenu, setOpenInventoryMenu] = useState<'category' | 'sort' | null>(null);

  const fetchSaleCampaigns = useCallback(async () => {
    setLoadingSales(true);
    try {
      const res = await fetch('/api/admin/sales', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { campaigns?: SaleCampaignRecord[] };
      const list = Array.isArray(data.campaigns) ? data.campaigns : [];
      setSaleCampaigns(list);
      setBulkTargetCampaignId((prev) =>
        prev && list.some((c) => c.id === prev) ? prev : list[0]?.id || ''
      );
    } catch {
      // ignore transient network errors
    } finally {
      setLoadingSales(false);
    }
  }, []);

  // Real Live Async Loading States per Admin Resource
  const [loadingDashboard, setLoadingDashboard] = useState<boolean>(true);
  const [loadingProducts, setLoadingProducts] = useState<boolean>(true);
  const [loadingSlides, setLoadingSlides] = useState<boolean>(true);
  const [loadingReels, setLoadingReels] = useState<boolean>(true);
  const [loadingProfile, setLoadingProfile] = useState<boolean>(true);
  const adminReqIdsRef = React.useRef({
    dashboard: 0,
    products: 0,
    slides: 0,
    reels: 0,
    profile: 0,
  });
  const [activeAboutPillarEditIdx, setActiveAboutPillarEditIdx] = useState<number>(0);
  const [showFullAboutPageAdvanced, setShowFullAboutPageAdvanced] = useState<boolean>(false);
  const [savingProfile, setSavingProfile] = useState<boolean>(false);
  const profileDirtyRef = React.useRef<boolean>(false);
  const [statusBanner, setStatusBanner] = useState<string>('');
  const [errorBanner, setErrorBanner] = useState<string>('');

  // Products CRUD Filter & Modal State
  const [brands, setBrands] = useState<string[]>(DEFAULT_VEHICLE_BRANDS);
  const [isCreatingBrand, setIsCreatingBrand] = useState<boolean>(false);
  const [newBrandInput, setNewBrandInput] = useState<string>('');
  const [savingBrand, setSavingBrand] = useState<boolean>(false);
  const [productSearch, setProductSearch] = useState<string>('');
  const [productCatFilter, setProductCatFilter] = useState<string>('all');
  const [productSortBy, setProductSortBy] = useState<
    'newest' | 'oldest' | 'price-asc' | 'price-desc' | 'name-asc' | 'name-desc'
  >('newest');
  const [onlyNewArrivalsFilter, setOnlyNewArrivalsFilter] = useState<boolean>(false);
  const [togglingNewArrivalId, setTogglingNewArrivalId] = useState<string | null>(null);
  const [viewingProduct, setViewingProduct] = useState<AdminProductItem | null>(null);
  const [viewingPhotoIdx, setViewingPhotoIdx] = useState<number>(0);
  const [viewingImageError, setViewingImageError] = useState<boolean>(false);
  const [modalActionMenuOpen, setModalActionMenuOpen] = useState<'info' | 'edit' | null>(null);
  const [infoMetaProduct, setInfoMetaProduct] = useState<AdminProductItem | null>(null);
  const [copiedMetaUrl, setCopiedMetaUrl] = useState<string>('');
  const [editingProduct, setEditingProduct] = useState<Partial<AdminProductItem> | null>(null);
  const [isNewProduct, setIsNewProduct] = useState<boolean>(false);
  const [savingProduct, setSavingProduct] = useState<boolean>(false);

  const openViewProductModal = useCallback((item: AdminProductItem) => {
    setViewingProduct(item);
    setViewingPhotoIdx(0);
    setViewingImageError(false);
    setModalActionMenuOpen(null);
  }, []);

  const activeViewingProduct = useMemo(() => {
    if (!viewingProduct) return null;
    return products.find((p) => p.id === viewingProduct.id) || viewingProduct;
  }, [viewingProduct, products]);

  const activeInfoMetaProduct = useMemo(() => {
    if (!infoMetaProduct) return null;
    return products.find((p) => p.id === infoMetaProduct.id) || infoMetaProduct;
  }, [infoMetaProduct, products]);

  useEffect(() => {
    if (!viewingProduct && !modalActionMenuOpen && !infoMetaProduct) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (modalActionMenuOpen) {
          setModalActionMenuOpen(null);
        } else if (infoMetaProduct) {
          setInfoMetaProduct(null);
        } else if (viewingProduct) {
          setViewingProduct(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewingProduct, modalActionMenuOpen, infoMetaProduct]);

  // Hero Slides CRUD Modal State, Bottom Promo Strip & Pop-up Announcement Sub-Tabs
  const [heroSectionSubTab, setHeroSectionSubTab] = useState<'slides' | 'strip' | 'popup'>('slides');
  const [popupAnnouncementDraft, setPopupAnnouncementDraft] = useState<PopupAnnouncementConfig>(
    createDefaultPopupAnnouncement()
  );
  const [editingPopupItem, setEditingPopupItem] = useState<PopupAnnouncementItem | null>(null);
  const [isNewPopupItem, setIsNewPopupItem] = useState<boolean>(false);
  const [savingPopupAnnouncement, setSavingPopupAnnouncement] = useState<boolean>(false);
  const [uploadingPopupImage, setUploadingPopupImage] = useState<boolean>(false);
  const popupDirtyRef = React.useRef<boolean>(false);
  const [showSlideSizeInfo, setShowSlideSizeInfo] = useState<boolean>(false);
  const [profileSectionSubTab, setProfileSectionSubTab] = useState<'identity' | 'about' | 'social' | 'map'>('identity');
  const [activeMapBranchEditIdx, setActiveMapBranchEditIdx] = useState<number>(0);
  const [mapCoordPasteInput, setMapCoordPasteInput] = useState<string>('');
  const [mapCoordPasteNotice, setMapCoordPasteNotice] = useState<string>('');
  const [heroStripDraft, setHeroStripDraft] = useState<HeroStripCard[]>(
    createDefaultHeroStripCards()
  );
  const [savingHeroStrip, setSavingHeroStrip] = useState<boolean>(false);
  const [savingHeroStripCardIdx, setSavingHeroStripCardIdx] = useState<number | null>(null);
  const [stripImageModalCardIdx, setStripImageModalCardIdx] = useState<number | null>(null);
  const [stripCropSource, setStripCropSource] = useState<{
    src: string;
    fileName: string;
    isObjectUrl: boolean;
    originalFile?: File;
  } | null>(null);
  const [isStripDropActive, setIsStripDropActive] = useState<boolean>(false);
  const stripFileInputRef = React.useRef<HTMLInputElement | null>(null);
  const heroStripDirtyRef = React.useRef<boolean>(false);
  const [reorderingSlides, setReorderingSlides] = useState<boolean>(false);
  const [draggedSlideId, setDraggedSlideId] = useState<string | null>(null);
  const [dragOverSlideId, setDragOverSlideId] = useState<string | null>(null);
  const [editingSlide, setEditingSlide] = useState<Partial<AdminHeroSlide> | null>(null);
  const [isNewSlide, setIsNewSlide] = useState<boolean>(false);
  const [savingSlide, setSavingSlide] = useState<boolean>(false);
  const [isSlideDropActive, setIsSlideDropActive] = useState<boolean>(false);
  const slideFileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [cropSource, setCropSource] = useState<{
    src: string;
    fileName: string;
    isObjectUrl: boolean;
    originalFile?: File;
  } | null>(null);

  const closeCropper = useCallback(() => {
    setCropSource((prev) => {
      if (prev?.isObjectUrl) {
        URL.revokeObjectURL(prev.src);
      }
      return null;
    });
  }, []);

  const openCropperWithFile = useCallback((file: File) => {
    const objectUrl = URL.createObjectURL(file);
    setCropSource((prev) => {
      if (prev?.isObjectUrl) {
        URL.revokeObjectURL(prev.src);
      }
      return {
        src: objectUrl,
        fileName: file.name || 'hero-slide-crop.jpg',
        isObjectUrl: true,
        originalFile: file,
      };
    });
  }, []);

  const openCropperWithUrl = useCallback((url: string) => {
    setCropSource((prev) => {
      if (prev?.isObjectUrl) {
        URL.revokeObjectURL(prev.src);
      }
      return {
        src: url,
        fileName: 'hero-slide-crop.jpg',
        isObjectUrl: false,
      };
    });
  }, []);

  const closeSlideModal = useCallback(() => {
    closeCropper();
    setEditingSlide(null);
  }, [closeCropper]);

  useEffect(() => {
    return () => {
      if (cropSource?.isObjectUrl) {
        URL.revokeObjectURL(cropSource.src);
      }
    };
  }, [cropSource]);

  // Short Reels CRUD Modal State
  const [editingReel, setEditingReel] = useState<Partial<AdminShortReel> | null>(null);
  const [isNewReel, setIsNewReel] = useState<boolean>(false);
  const [savingReel, setSavingReel] = useState<boolean>(false);
  const [uploadingImage, setUploadingImage] = useState<boolean>(false);
  const [imageLoadError, setImageLoadError] = useState<boolean>(false);
  const [urlInputs, setUrlInputs] = useState<string[]>(['', '']);
  const urlInputsRef = React.useRef<string[]>(['', '']);
  const [activePhotoIdx, setActivePhotoIdx] = useState<number>(0);
  const [resolvingUrlSlot, setResolvingUrlSlot] = useState<number | null>(null);
  const [urlResolveError, setUrlResolveError] = useState<string>('');

  useEffect(() => {
    setImageLoadError(false);
  }, [editingProduct?.image, editingProduct?.galleryImages, activePhotoIdx]);

  // Upload / Processing & Success Confirmation Modal States
  const [confirmDeleteProduct, setConfirmDeleteProduct] = useState<AdminProductItem | null>(null);
  const [isDeletingProduct, setIsDeletingProduct] = useState<boolean>(false);
  const [confirmDeleteSlide, setConfirmDeleteSlide] = useState<AdminHeroSlide | null>(null);
  const [isDeletingSlide, setIsDeletingSlide] = useState<boolean>(false);
  const [confirmDiscardProduct, setConfirmDiscardProduct] = useState<boolean>(false);
  const [confirmResetSiteProfile, setConfirmResetSiteProfile] = useState<boolean>(false);
  const [fbPostUrlInput, setFbPostUrlInput] = useState<string>('');
  const [importingFbPost, setImportingFbPost] = useState<boolean>(false);
  const [fbImportError, setFbImportError] = useState<string>('');
  const [fbImportSuccess, setFbImportSuccess] = useState<string>('');
  const [activeProcessLoading, setActiveProcessLoading] = useState<{
    isOpen: boolean;
    title: string;
    subtitle?: string;
    steps: ProcessStep[];
    currentStepIndex: number;
    progressPercent: number;
    badge?: string;
  } | null>(null);

  const [successModal, setSuccessModal] = useState<{
    title: string;
    message: string;
    badge?: string;
    detailUrl?: string;
    type: 'reel' | 'product' | 'slide' | 'image' | 'profile';
  } | null>(null);

  const authHeaders = useCallback((): Record<string, string> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (csrfToken) {
      headers['X-CSRF-Token'] = csrfToken;
    }
    return headers;
  }, [csrfToken]);

  const showTempStatus = (msg: string) => {
    setStatusBanner(msg);
    setErrorBanner('');
    window.setTimeout(() => setStatusBanner(''), 3500);
  };

  const notifyDatabaseChanged = useCallback(() => {
    onDatabaseChanged();
    const ts = Date.now();
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel('jmc_carmoto_live_sync');
        ch.postMessage({ type: 'db_changed', ts });
        ch.close();
      }
    } catch {
      // Ignore BroadcastChannel errors
    }
    try {
      localStorage.setItem('jmc_carmoto_db_sync_ts', String(ts));
    } catch {
      // Ignore storage errors
    }
  }, [onDatabaseChanged]);

  // Load Data for Dashboard, Products, Hero Slides, Short Reels & Website Profile
  const fetchAllAdminData = useCallback(
    async (options?: {
      resources?: Array<'dashboard' | 'products' | 'slides' | 'reels' | 'profile'>;
      showSkeleton?: boolean;
    }) => {
      const targetResources = options?.resources ?? [
        'dashboard',
        'products',
        'slides',
        'reels',
        'profile',
      ];
      const showSkeleton = options?.showSkeleton ?? false;
      const tasks: Promise<void>[] = [];

      if (targetResources.includes('dashboard')) {
        const reqId = ++adminReqIdsRef.current.dashboard;
        if (showSkeleton) setLoadingDashboard(true);
        tasks.push(
          (async () => {
            try {
              const dashRes = await fetch('/api/admin/dashboard', {
                headers: authHeaders(),
                cache: 'no-store',
              });
              if (dashRes.status === 401) {
                setAdminUser(null);
                return;
              }
              if (dashRes.ok && adminReqIdsRef.current.dashboard === reqId) {
                const dashJson = (await dashRes.json()) as DashboardPayload;
                setDashboardData(dashJson);
                if (Array.isArray(dashJson.telemetrySeries) && dashJson.telemetrySeries.length > 0) {
                  setKpiHistory(dashJson.telemetrySeries.slice(-24));
                } else {
                  setKpiHistory([]);
                }
              }
            } catch (err) {
              if (adminReqIdsRef.current.dashboard === reqId) {
                setErrorBanner(err instanceof Error ? err.message : 'Failed to load dashboard');
              }
            } finally {
              if (adminReqIdsRef.current.dashboard === reqId) {
                setLoadingDashboard(false);
              }
            }
          })()
        );
      }

      if (targetResources.includes('products')) {
        const reqId = ++adminReqIdsRef.current.products;
        if (showSkeleton) setLoadingProducts(true);
        tasks.push(
          (async () => {
            try {
              const prodRes = await fetch('/api/products', {
                headers: authHeaders(),
                cache: 'no-store',
              });
              if (prodRes.ok && adminReqIdsRef.current.products === reqId) {
                const prodJson = (await prodRes.json()) as {
                  products: AdminProductItem[];
                  brands?: string[];
                };
                setProducts(prodJson.products);
                const mergedBrands = Array.from(
                  new Set([
                    ...DEFAULT_VEHICLE_BRANDS,
                    ...(Array.isArray(prodJson.brands) ? prodJson.brands : []),
                    ...prodJson.products.map((p) => p.brand.trim().toUpperCase()).filter(Boolean),
                  ])
                ).sort();
                setBrands(mergedBrands);
              }
            } catch (err) {
              if (adminReqIdsRef.current.products === reqId) {
                setErrorBanner(err instanceof Error ? err.message : 'Failed to load inventory');
              }
            } finally {
              if (adminReqIdsRef.current.products === reqId) {
                setLoadingProducts(false);
              }
            }
          })()
        );
      }

      if (targetResources.includes('slides')) {
        const reqId = ++adminReqIdsRef.current.slides;
        if (showSkeleton) setLoadingSlides(true);
        tasks.push(
          (async () => {
            try {
              const slideRes = await fetch('/api/hero-slides', {
                headers: authHeaders(),
                cache: 'no-store',
              });
              if (slideRes.ok && adminReqIdsRef.current.slides === reqId) {
                const slideJson = (await slideRes.json()) as { slides: AdminHeroSlide[] };
                setSlides(slideJson.slides);
              }
            } catch (err) {
              if (adminReqIdsRef.current.slides === reqId) {
                setErrorBanner(err instanceof Error ? err.message : 'Failed to load hero slides');
              }
            } finally {
              if (adminReqIdsRef.current.slides === reqId) {
                setLoadingSlides(false);
              }
            }
          })()
        );
      }

      if (targetResources.includes('reels')) {
        const reqId = ++adminReqIdsRef.current.reels;
        if (showSkeleton) setLoadingReels(true);
        tasks.push(
          (async () => {
            try {
              const reelRes = await fetch('/api/short-reels', {
                headers: authHeaders(),
                cache: 'no-store',
              });
              if (reelRes.ok && adminReqIdsRef.current.reels === reqId) {
                const reelJson = (await reelRes.json()) as { reels: AdminShortReel[] };
                setReels(reelJson.reels);
              }
            } catch (err) {
              if (adminReqIdsRef.current.reels === reqId) {
                setErrorBanner(err instanceof Error ? err.message : 'Failed to load short reels');
              }
            } finally {
              if (adminReqIdsRef.current.reels === reqId) {
                setLoadingReels(false);
              }
            }
          })()
        );
      }

      if (targetResources.includes('profile')) {
        const reqId = ++adminReqIdsRef.current.profile;
        if (showSkeleton) setLoadingProfile(true);
        tasks.push(
          (async () => {
            try {
              const profRes = await fetch('/api/site-profile', {
                headers: authHeaders(),
                cache: 'no-store',
              });
              if (profRes.ok && adminReqIdsRef.current.profile === reqId) {
                const profJson = (await profRes.json()) as { profile?: AdminSiteProfile };
                if (profJson.profile && profJson.profile.siteName) {
                  if (!profileDirtyRef.current) {
                    setSiteProfile(profJson.profile);
                  }
                  if (!heroStripDirtyRef.current) {
                    setHeroStripDraft(
                      normalizeHeroStripCards(
                        profJson.profile.heroStripCards,
                        profJson.profile.siteName
                      )
                    );
                  }
                  if (!popupDirtyRef.current) {
                    setPopupAnnouncementDraft(
                      normalizePopupAnnouncement(
                        profJson.profile.popupAnnouncement,
                        profJson.profile.siteName
                      )
                    );
                  }
                }
              }
            } catch (err) {
              if (adminReqIdsRef.current.profile === reqId) {
                setErrorBanner(err instanceof Error ? err.message : 'Failed to load profile');
              }
            } finally {
              if (adminReqIdsRef.current.profile === reqId) {
                setLoadingProfile(false);
              }
            }
          })()
        );
      }

      await Promise.allSettled(tasks);
    },
    [authHeaders]
  );

  // Verify Existing Session on Mount (and purge any legacy token from sessionStorage)
  useEffect(() => {
    try {
      sessionStorage.removeItem('ml_admin_token');
    } catch {
      // ignore storage errors
    }
    let mounted = true;
    (async () => {
      try {
        const res = await fetch('/api/admin/session', { credentials: 'same-origin' });
        if (!mounted) return;
        if (res.ok) {
          const data = (await res.json()) as {
            authenticated: boolean;
            csrfToken?: string;
            user: { username: string; role: string };
          };
          if (data.authenticated) {
            if (data.csrfToken) setCsrfToken(data.csrfToken);
            setAdminUser(data.user);
            setAuthChecking(false);
            void fetchAllAdminData({ showSkeleton: true });
            return;
          }
        }
      } catch {
        // Ignore initial check failure
      } finally {
        if (mounted) setAuthChecking(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [fetchAllAdminData]);

  // Refresh active tab's live API data with skeleton state when navigating between Admin tabs
  const lastFetchedAdminTabRef = React.useRef<string | null>(null);
  useEffect(() => {
    if (!adminUser) {
      lastFetchedAdminTabRef.current = null;
      return;
    }
    if (lastFetchedAdminTabRef.current === null) {
      lastFetchedAdminTabRef.current = activeAdminTab;
      return;
    }
    if (lastFetchedAdminTabRef.current === activeAdminTab) return;
    lastFetchedAdminTabRef.current = activeAdminTab;

    if (activeAdminTab === 'dashboard') {
      void fetchAllAdminData({ resources: ['dashboard', 'reels'], showSkeleton: true });
    } else if (activeAdminTab === 'products') {
      void fetchAllAdminData({ resources: ['products'], showSkeleton: true });
      void fetchSaleCampaigns();
    } else if (activeAdminTab === 'sales') {
      void fetchAllAdminData({ resources: ['products'], showSkeleton: false });
      void fetchSaleCampaigns();
    } else if (activeAdminTab === 'slides') {
      void fetchAllAdminData({
        resources:
          heroStripDirtyRef.current || popupDirtyRef.current ? ['slides'] : ['slides', 'profile'],
        showSkeleton: true,
      });
    } else if (activeAdminTab === 'reels') {
      void fetchAllAdminData({ resources: ['reels'], showSkeleton: true });
    } else if (activeAdminTab === 'profile' && !profileDirtyRef.current) {
      void fetchAllAdminData({ resources: ['profile'], showSkeleton: true });
    }
  }, [activeAdminTab, adminUser, fetchAllAdminData]);

  // Load sale campaigns once authenticated
  useEffect(() => {
    if (!adminUser) return;
    void fetchSaleCampaigns();
  }, [adminUser, fetchSaleCampaigns]);

  const toggleInventorySelection = useCallback((productId: string) => {
    setSelectedInventoryIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  }, []);

  const handleBulkAddToSale = async () => {
    if (selectedInventoryIds.length === 0) return;
    if (!bulkTargetCampaignId) {
      setPreselectedSaleProductIds(selectedInventoryIds);
      setSelectedInventoryIds([]);
      handleSelectAdminTab('sales');
      return;
    }
    setBulkAddingToSale(true);
    setErrorBanner('');
    try {
      const res = await fetch(
        `/api/admin/sales/${encodeURIComponent(bulkTargetCampaignId)}/items/bulk-add`,
        {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({ productIds: selectedInventoryIds }),
        }
      );
      const data = (await res.json()) as {
        error?: string;
        addedCount?: number;
        campaign?: { name?: string };
      };
      if (!res.ok) throw new Error(data.error || 'Failed to add selected units to sale.');
      setSelectedInventoryIds([]);
      await Promise.all([fetchAllAdminData({ resources: ['products'] }), fetchSaleCampaigns()]);
      onDatabaseChanged();
      setSuccessModal({
        type: 'product',
        badge: 'BULK SALE UPDATED',
        title: data.campaign?.name || 'Sale Campaign Updated',
        message: `Added ${data.addedCount ?? 0} new unit(s) into the selected sale campaign.`,
      });
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Bulk add to sale failed.');
    } finally {
      setBulkAddingToSale(false);
    }
  };

  const handleBulkSetNewArrival = async (nextIsNewArrival: boolean) => {
    if (selectedInventoryIds.length === 0) return;
    setBulkUpdatingNewArrival(true);
    setErrorBanner('');
    try {
      const res = await fetch('/api/admin/products/bulk-new-arrival', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          productIds: selectedInventoryIds,
          isNewArrival: nextIsNewArrival,
        }),
      });
      const data = (await res.json()) as { error?: string; updatedCount?: number };
      if (!res.ok) throw new Error(data.error || 'Failed to update New Arrival status.');
      setSelectedInventoryIds([]);
      await fetchAllAdminData({ resources: ['products'] });
      onDatabaseChanged();
      setSuccessModal({
        type: 'product',
        badge: nextIsNewArrival ? 'NEW ARRIVAL UPDATED' : 'STANDARD UPDATED',
        title: `${data.updatedCount ?? 0} Unit(s) Updated`,
        message: nextIsNewArrival
          ? 'Selected vehicles are now featured in New Arrivals.'
          : 'Selected vehicles have been moved to STANDARD inventory.',
      });
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Bulk status update failed.');
    } finally {
      setBulkUpdatingNewArrival(false);
    }
  };

  const handleSaveNewArrivalExpiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingNewArrivalExpiry(true);
    setErrorBanner('');
    try {
      const days = Math.max(0, Math.min(365, Math.round(Number(newArrivalExpiryDraft || 0))));
      const res = await fetch('/api/admin/new-arrival-settings', {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({ newArrivalExpiryDays: days }),
      });
      const data = (await res.json()) as {
        error?: string;
        newArrivalExpiryDays?: number;
        expiredCount?: number;
        profile?: AdminSiteProfile;
      };
      if (!res.ok) throw new Error(data.error || 'Failed to save New Arrival auto-expiration.');
      if (data.profile) setSiteProfile(data.profile);
      setNewArrivalSettingsOpen(false);
      await fetchAllAdminData({ resources: ['products', 'profile'] });
      onDatabaseChanged();
      setSuccessModal({
        type: 'product',
        badge: days > 0 ? `AUTO-EXPIRE: ${days}D` : 'AUTO-EXPIRE: OFF',
        title: 'New Arrival Rule Saved',
        message:
          days > 0
            ? `Units older than ${days} day(s) now automatically switch to STANDARD (${
                data.expiredCount ?? 0
              } unit(s) updated immediately).`
            : 'Auto-expiration disabled. New Arrival status is now controlled manually.',
      });
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to save auto-expiration rule.');
    } finally {
      setSavingNewArrivalExpiry(false);
    }
  };

  // Real-time KPI Telemetry Stream (SSE — updates ONLY when SQLite data actually changes)
  useEffect(() => {
    if (!adminUser) return;

    let eventSource: EventSource | null = null;
    if (typeof EventSource !== 'undefined') {
      eventSource = new EventSource('/api/events');
      eventSource.onmessage = (evt) => {
        try {
          const payload = JSON.parse(evt.data) as {
            type?: string;
          };
          if (payload.type === 'db_changed') {
            void fetchAllAdminData();
          }
        } catch {
          // Ignore keepalive or non-JSON frames
        }
      };
    }

    return () => {
      eventSource?.close();
    };
  }, [adminUser, fetchAllAdminData]);

  const { vehiclesSeries, slidesSeries, valuationSeries, reelsSeries } = useMemo(() => {
    const source: KpiTelemetrySnapshot[] =
      kpiHistory.length > 0
        ? kpiHistory
        : dashboardData
          ? [
              {
                totalProducts: dashboardData.metrics.totalProducts,
                totalSlides: dashboardData.metrics.totalSlides,
                totalInventoryValue: dashboardData.metrics.totalInventoryValue,
                totalReels: dashboardData.metrics.totalReels ?? reels.length,
                recordedAt: new Date().toISOString(),
              },
            ]
          : [];

    const toSeries = (picker: (s: KpiTelemetrySnapshot) => number): RealtimeKpiPoint[] =>
      source.map((s) => ({
        value: picker(s),
        recordedAt: s.recordedAt,
        label: s.label,
      }));

    return {
      vehiclesSeries: toSeries((s) => s.totalProducts),
      slidesSeries: toSeries((s) => s.totalSlides),
      valuationSeries: toSeries((s) => s.totalInventoryValue),
      reelsSeries: toSeries((s) => s.totalReels),
    };
  }, [kpiHistory, dashboardData, reels.length]);

  const productCategoryFilterOptions = useMemo<CustomSelectOption[]>(() => {
    const counts: Record<string, number> = {
      all: products.length,
      'underbone-clutch': 0,
      scooters: 0,
      superbikes: 0,
      cars: 0,
    };
    for (const p of products) {
      if (typeof counts[p.categoryKey] === 'number') {
        counts[p.categoryKey]++;
      }
    }
    return [
      {
        value: 'all',
        label: 'ALL CATEGORIES',
        count: counts.all,
        badge: 'ALL',
      },
      {
        value: 'underbone-clutch',
        label: 'UNDERBONE & MANUAL TRANSMISSION',
        count: counts['underbone-clutch'],
        badge: 'MANUAL',
      },
      {
        value: 'scooters',
        label: 'SCOOTERS',
        count: counts.scooters,
        badge: 'SCOOTER',
      },
      {
        value: 'superbikes',
        label: 'SUPERBIKES',
        count: counts.superbikes,
        badge: 'SUPERBIKE',
      },
      {
        value: 'cars',
        label: 'CARS, SUVS & 4X4 PICKUPS',
        count: counts.cars,
        badge: '4X4 / SUV',
      },
    ];
  }, [products]);

  // Handle Login Submit
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginBusy(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: loginUsername.trim(), password: loginPassword }),
      });
      const data = (await res.json()) as {
        authenticated?: boolean;
        csrfToken?: string;
        user?: { username: string; role: string };
        error?: string;
      };
      if (!res.ok || !data.authenticated || !data.csrfToken) {
        setLoginError(data.error || 'Authentication failed.');
        setLoginPassword('');
        return;
      }
      setCsrfToken(data.csrfToken);
      setAdminUser(data.user || { username: loginUsername.trim(), role: 'SUPER_ADMIN' });
      setLoginUsername('');
      setLoginPassword('');
      setLoginBusy(false);
      void fetchAllAdminData({ showSkeleton: true });
      return;
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Login request failed');
      setLoginPassword('');
    } finally {
      setLoginBusy(false);
    }
  };

  // Handle Logout
  const handleLogout = async () => {
    try {
      await fetch('/api/admin/logout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: authHeaders(),
      });
    } finally {
      try {
        sessionStorage.removeItem('ml_admin_token');
      } catch {
        // ignore
      }
      setCsrfToken('');
      setAdminUser(null);
    }
  };

  // Handle Direct Image File Upload to Server Disk + SQLite Audit
  const handleFileUpload = async (
    file: File,
    onUrlReady: (uploadedUrl: string) => void
  ) => {
    setUploadingImage(true);
    setErrorBanner('');
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image file'));
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ filename: file.name, dataUrl }),
      });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) {
        throw new Error(json.error || 'Upload failed');
      }
      onUrlReady(json.url);
      showTempStatus(`IMAGE UPLOADED: ${json.url}`);
      await fetchAllAdminData();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploadingImage(false);
    }
  };

  // ==========================================
  // PRODUCTS CRUD HANDLERS (SQLITE)
  // ==========================================
  const openCreateProductModal = () => {
    const defaultMeta = PRODUCT_CATEGORY_META['underbone-clutch'];
    setIsNewProduct(true);
    setIsCreatingBrand(false);
    setNewBrandInput('');
    urlInputsRef.current = ['', ''];
    setUrlInputs(['', '']);
    setActivePhotoIdx(0);
    setResolvingUrlSlot(null);
    setUrlResolveError('');
    setFbPostUrlInput('');
    setFbImportError('');
    setFbImportSuccess('');
    setImageLoadError(false);
    setEditingProduct({
      id: `motor-${Date.now()}`,
      sku: `ML-${Date.now().toString().slice(-6)}`,
      brand: brands[0] || 'YAMAHA',
      name: '',
      categoryKey: 'underbone-clutch',
      categoryBadge: defaultMeta.badge,
      isNewArrival: true,
      transmissionType: defaultMeta.defaultTransmission,
      numericPrice: 0,
      price: '',
      monthlyPrice: 'Complete Papers (OR/CR & DOS)',
      engineSpec: '',
      powerSpec: '',
      image: '',
      galleryImages: [],
      stockBranches: 'IN STOCK • BGC FLAGSHIP',
      voucherCode: 'TRACK15K',
      voucherDiscount: '₱15,000 Cash Rebate',
      description: '',
    });
  };

  const openEditProductModal = (item: AdminProductItem) => {
    setIsNewProduct(false);
    setIsCreatingBrand(false);
    setNewBrandInput('');
    const existingGallery = Array.isArray(item.galleryImages) ? item.galleryImages : [];
    const initialUrls = [
      item.image || '',
      ...(existingGallery.length > 0 ? existingGallery : ['']),
    ];
    if (initialUrls.length < 2) initialUrls.push('');
    urlInputsRef.current = initialUrls;
    setUrlInputs(initialUrls);
    setActivePhotoIdx(0);
    setResolvingUrlSlot(null);
    setUrlResolveError('');
    setFbPostUrlInput('');
    setFbImportError('');
    setFbImportSuccess('');
    setImageLoadError(false);
    setEditingProduct({
      ...item,
      price: item.originalPrice || item.price,
      numericPrice: item.originalNumericPrice ?? item.numericPrice,
      monthlyPrice: item.originalMonthlyPrice || item.monthlyPrice,
      galleryImages: existingGallery,
    });
  };

  const handleImportFacebookPost = async (overrideUrl?: string) => {
    const targetUrl = String(overrideUrl ?? fbPostUrlInput).trim();
    if (!targetUrl) {
      setFbImportError('Please paste a Facebook post link first.');
      return;
    }
    setImportingFbPost(true);
    setFbImportError('');
    setFbImportSuccess('');
    try {
      const res = await fetch('/api/admin/import-facebook-post', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ url: targetUrl }),
      });
      const data = (await res.json()) as {
        error?: string;
        name?: string;
        brand?: string;
        numericPrice?: number;
        categoryKey?: AdminProductItem['categoryKey'];
        transmissionType?: AdminProductItem['transmissionType'];
        monthlyPrice?: string;
        description?: string;
        image?: string;
        galleryImages?: string[];
        images?: string[];
        canonicalUrl?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to import Facebook post.');
      }

      const importedCatKey =
        data.categoryKey && PRODUCT_CATEGORY_META[data.categoryKey]
          ? data.categoryKey
          : 'underbone-clutch';
      const importedMeta = PRODUCT_CATEGORY_META[importedCatKey];

      const importedImages = Array.isArray(data.images) && data.images.length > 0
        ? data.images.filter(Boolean)
        : [data.image, ...(Array.isArray(data.galleryImages) ? data.galleryImages : [])].filter(
            (u): u is string => Boolean(u && u.trim())
          );

      if (importedImages.length > 0) {
        const nextSlots = [...importedImages];
        if (nextSlots.length < 2) nextSlots.push('');
        applyUrlSlots(nextSlots);
        setActivePhotoIdx(0);
        setImageLoadError(false);
      }

      setEditingProduct((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          name: data.name || prev.name || '',
          brand: data.brand || prev.brand || 'SUZUKI',
          categoryKey: importedCatKey,
          categoryBadge: importedMeta.badge,
          transmissionType: data.transmissionType || importedMeta.defaultTransmission,
          numericPrice:
            typeof data.numericPrice === 'number' && data.numericPrice > 0
              ? data.numericPrice
              : prev.numericPrice || 0,
          monthlyPrice: data.monthlyPrice || prev.monthlyPrice || 'Complete Papers (OR/CR & DOS)',
          description: data.description || prev.description || '',
          image: importedImages[0] || prev.image || '',
          galleryImages:
            importedImages.length > 1 ? importedImages.slice(1) : prev.galleryImages || [],
        };
      });

      const photoLabel =
        importedImages.length > 1
          ? ` + ${importedImages.length} linked photos (0 MB disk used)`
          : importedImages.length === 1
            ? ' + 1 linked photo (0 MB disk used)'
            : '';

      setFbImportSuccess(
        `Imported "${data.name || 'Vehicle'}"${
          data.numericPrice ? ` • ₱${data.numericPrice.toLocaleString('en-US')}` : ''
        }${photoLabel}! Review below and click Save.`
      );
    } catch (err) {
      setFbImportError(
        err instanceof Error ? err.message : 'Could not import Facebook post link.'
      );
    } finally {
      setImportingFbPost(false);
    }
  };

  const handleCreateBrand = async () => {
    const cleanBrand = newBrandInput.trim().toUpperCase();
    if (!cleanBrand) return;
    setSavingBrand(true);
    setErrorBanner('');
    try {
      const res = await fetch('/api/brands', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ name: cleanBrand }),
      });
      const json = (await res.json()) as { brands?: string[]; error?: string };
      if (!res.ok) {
        throw new Error(json.error || 'Failed to add brand');
      }
      const nextBrands = Array.from(
        new Set([...brands, ...(Array.isArray(json.brands) ? json.brands : []), cleanBrand])
      ).sort();
      setBrands(nextBrands);
      setEditingProduct((prev) => (prev ? { ...prev, brand: cleanBrand } : prev));
      setIsCreatingBrand(false);
      setNewBrandInput('');
      showTempStatus(`BRAND ADDED: ${cleanBrand}`);
      notifyDatabaseChanged();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to create brand');
    } finally {
      setSavingBrand(false);
    }
  };

  const executeSaveWithProcessing = async ({
    processingTitle,
    validateStepLabel,
    uploadStepLabel,
    syncStepLabel,
    url,
    method,
    payload,
    fallbackError,
    statusLabel,
    successInfo,
    setSaving,
    onSuccessClose,
  }: {
    processingTitle: string;
    validateStepLabel: string;
    uploadStepLabel: string;
    syncStepLabel: string;
    url: string;
    method: 'POST' | 'PUT';
    payload: unknown;
    fallbackError: string;
    statusLabel: string;
    successInfo: {
      title: string;
      message: string;
      badge?: string;
      detailUrl?: string;
      type: 'reel' | 'product' | 'slide' | 'image' | 'profile';
    };
    setSaving: (busy: boolean) => void;
    onSuccessClose: () => void;
  }) => {
    setSaving(true);
    setErrorBanner('');

    const steps: ProcessStep[] = [
      { label: validateStepLabel },
      { label: uploadStepLabel },
      { label: syncStepLabel },
    ];

    setActiveProcessLoading({
      isOpen: true,
      title: processingTitle,
      subtitle: successInfo.badge || 'STOREFRONT INVENTORY SYNC',
      steps,
      currentStepIndex: 0,
      progressPercent: 25,
      badge: 'LIVE DATABASE OPERATION',
    });

    await new Promise((resolve) => setTimeout(resolve, 260));

    try {
      setActiveProcessLoading((prev) =>
        prev
          ? {
              ...prev,
              currentStepIndex: 1,
              progressPercent: 65,
            }
          : null
      );

      const res = await fetch(url, {
        method,
        headers: authHeaders(),
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || fallbackError);
      }

      setActiveProcessLoading((prev) =>
        prev
          ? {
              ...prev,
              currentStepIndex: 2,
              progressPercent: 100,
            }
          : null
      );
      await new Promise((resolve) => setTimeout(resolve, 280));

      await fetchAllAdminData();
      notifyDatabaseChanged();

      onSuccessClose();
      showTempStatus(statusLabel);
      setActiveProcessLoading(null);
      setSuccessModal(successInfo);
    } catch (err) {
      setActiveProcessLoading(null);
      setErrorBanner(err instanceof Error ? err.message : fallbackError);
    } finally {
      setSaving(false);
    }
  };

  const applyUrlSlots = (nextUrls: string[], focusSlotIdx?: number) => {
    const normalizedSlots =
      nextUrls.length >= 2 ? [...nextUrls] : [...nextUrls, ...Array(2 - nextUrls.length).fill('')];
    urlInputsRef.current = normalizedSlots;
    setUrlInputs(normalizedSlots);
    const nonEmpty = normalizedSlots.map((u) => u.trim()).filter(Boolean);
    const primary = nonEmpty[0] || '';
    const extras = nonEmpty.slice(1);
    setEditingProduct((prev) =>
      prev ? { ...prev, image: primary, galleryImages: extras } : prev
    );
    if (focusSlotIdx !== undefined) {
      const focusedVal = String(normalizedSlots[focusSlotIdx] || '').trim();
      if (focusedVal) {
        const focusedIdx = nonEmpty.indexOf(focusedVal);
        if (focusedIdx >= 0) {
          setActivePhotoIdx(focusedIdx);
          return;
        }
      }
    }
    setActivePhotoIdx((curr) =>
      nonEmpty.length === 0 ? 0 : Math.min(curr, nonEmpty.length - 1)
    );
  };

  const replaceSlotWithUrl = (uploadedUrl: string, slotIdx: number) => {
    const next = [...urlInputsRef.current];
    while (next.length <= slotIdx) next.push('');
    next[slotIdx] = uploadedUrl;
    setImageLoadError(false);
    setUrlResolveError('');
    applyUrlSlots(next, slotIdx);
  };

  const placeUploadedUrlIntoSlot = (uploadedUrl: string) => {
    const current = [...urlInputsRef.current];
    const emptyIdx = current.findIndex((u) => !u.trim());
    const targetIdx = emptyIdx >= 0 ? emptyIdx : current.length;
    replaceSlotWithUrl(uploadedUrl, targetIdx);
  };

  const handleResolveImageUrl = async (rawUrl: string, slotIdx: number) => {
    const trimmed = rawUrl.trim();
    if (!trimmed) {
      setUrlResolveError('');
      return;
    }
    if (
      trimmed.startsWith('/uploads/') ||
      trimmed.startsWith('/bikes/') ||
      trimmed.startsWith('/cars/')
    ) {
      replaceSlotWithUrl(trimmed, slotIdx);
      return;
    }
    if (!/^(https?:\/\/|data:image\/)/i.test(trimmed)) {
      setUrlResolveError('Link must start with https://, http://, or /uploads/.');
      return;
    }

    setResolvingUrlSlot(slotIdx);
    setImageLoadError(false);
    setUrlResolveError('');
    try {
      const res = await fetch('/api/admin/resolve-image', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ url: trimmed }),
      });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) {
        throw new Error(json.error || 'Could not import image from link.');
      }
      replaceSlotWithUrl(json.url, slotIdx);
      showTempStatus(`IMAGE LINK IMPORTED: ${json.url}`);
      await fetchAllAdminData();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load image URL';
      setUrlResolveError(msg);
      setImageLoadError(true);
    } finally {
      setResolvingUrlSlot((curr) => (curr === slotIdx ? null : curr));
    }
  };

  const handleProductPhotoFile = (
    e: React.ChangeEvent<HTMLInputElement>,
    replaceSlotIdx?: number
  ) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageLoadError(false);
      setUrlResolveError('');
      handleFileUpload(file, (url) => {
        if (replaceSlotIdx !== undefined) {
          replaceSlotWithUrl(url, replaceSlotIdx);
        } else {
          placeUploadedUrlIntoSlot(url);
        }
      });
    }
    e.target.value = '';
  };

  const handleProductPhotoPaste = (e: React.ClipboardEvent) => {
    const clipboardFiles = Array.from(e.clipboardData?.files || []);
    let imageFile = clipboardFiles.find((f) => f.type.startsWith('image/'));
    if (!imageFile && e.clipboardData?.items) {
      const imageItem = Array.from(e.clipboardData.items).find((item) =>
        item.type.startsWith('image/')
      );
      const extracted = imageItem?.getAsFile();
      if (extracted) imageFile = extracted;
    }
    if (imageFile) {
      e.preventDefault();
      setImageLoadError(false);
      setUrlResolveError('');
      handleFileUpload(imageFile, (url) => placeUploadedUrlIntoSlot(url));
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    const categoryKey = editingProduct.categoryKey || 'underbone-clutch';
    const catMeta = PRODUCT_CATEGORY_META[categoryKey] ?? PRODUCT_CATEGORY_META['underbone-clutch'];
    const brand = (
      isCreatingBrand && newBrandInput.trim()
        ? newBrandInput
        : String(editingProduct.brand || '')
    )
      .trim()
      .toUpperCase();
    const name = String(editingProduct.name || '').trim();
    const transmissionType = editingProduct.transmissionType || catMeta.defaultTransmission;
    const numericPrice = Math.max(0, Number(editingProduct.numericPrice || 0));
    const formattedPrice = `₱${numericPrice.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
    const monthlyPrice =
      String(editingProduct.monthlyPrice || '').trim() ||
      'Complete Papers (OR/CR & DOS)';
    const engineSpec = String(editingProduct.engineSpec || '').trim() || 'Standard Factory Spec';
    const powerSpec = String(editingProduct.powerSpec || '').trim() || transmissionType;
    const slotNonEmpty = urlInputsRef.current.map((u) => u.trim()).filter(Boolean);
    const image =
      slotNonEmpty[0] || String(editingProduct.image || '').trim() || catMeta.fallbackImage;
    const galleryImages =
      slotNonEmpty.length > 1
        ? slotNonEmpty.slice(1)
        : Array.isArray(editingProduct.galleryImages)
        ? editingProduct.galleryImages.filter((u) => u && u !== image)
        : [];
    const categoryBadge = String(editingProduct.categoryBadge || '').trim() || catMeta.badge;
    const description =
      String(editingProduct.description || '').trim() ||
      `${brand} ${name} — Certified Moto Locker unit.`;

    const payload = {
      ...editingProduct,
      brand,
      name,
      categoryKey,
      categoryBadge,
      transmissionType,
      numericPrice,
      price: formattedPrice,
      monthlyPrice,
      engineSpec,
      powerSpec,
      image,
      galleryImages,
      description,
      isNewArrival: editingProduct.isNewArrival !== false,
    };

    await executeSaveWithProcessing({
      processingTitle: isNewProduct ? 'UPLOADING PRODUCT...' : 'UPDATING PRODUCT...',
      validateStepLabel: 'Validating vehicle specifications & pricing...',
      uploadStepLabel: 'Saving product details to live catalog...',
      syncStepLabel: 'Syncing vehicle inventory to storefront...',
      url: isNewProduct
        ? '/api/products'
        : `/api/products/${encodeURIComponent(String(editingProduct.id))}`,
      method: isNewProduct ? 'POST' : 'PUT',
      payload,
      fallbackError: 'Failed to save product',
      statusLabel: isNewProduct ? 'PRODUCT CREATED' : 'PRODUCT UPDATED',
      successInfo: {
        title: 'SUCCESSFULLY UPLOADED',
        message: isNewProduct
          ? 'Vehicle unit has been uploaded and published to the live catalog.'
          : 'Vehicle unit details have been updated on the live catalog.',
        badge: brand || catMeta.label,
        type: 'product',
      },
      setSaving: setSavingProduct,
      onSuccessClose: () => setEditingProduct(null),
    });
  };

  const handleDeleteProduct = (item: AdminProductItem) => {
    setConfirmDeleteProduct(item);
  };

  const executeDeleteProductConfirmed = async () => {
    if (!confirmDeleteProduct) return;
    const target = confirmDeleteProduct;
    setIsDeletingProduct(true);
    setErrorBanner('');

    const deleteSteps: ProcessStep[] = [
      { label: `Verifying vehicle SKU [${target.sku}] and media references...` },
      { label: 'Removing vehicle record from SQLite inventory database...' },
      { label: 'Broadcasting deletion telemetry to live storefront...' },
    ];

    setActiveProcessLoading({
      isOpen: true,
      title: 'DELETING VEHICLE RECORD...',
      subtitle: `${target.brand} • ${target.name}`,
      steps: deleteSteps,
      currentStepIndex: 0,
      progressPercent: 25,
      badge: 'SQLITE INVENTORY PURGE',
    });

    await new Promise((resolve) => setTimeout(resolve, 260));

    try {
      setActiveProcessLoading((prev) =>
        prev
          ? {
              ...prev,
              currentStepIndex: 1,
              progressPercent: 65,
            }
          : null
      );

      const res = await fetch(`/api/products/${encodeURIComponent(target.id)}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Delete failed');
      }

      setActiveProcessLoading((prev) =>
        prev
          ? {
              ...prev,
              currentStepIndex: 2,
              progressPercent: 100,
            }
          : null
      );
      await new Promise((resolve) => setTimeout(resolve, 280));

      await fetchAllAdminData();
      notifyDatabaseChanged();

      setConfirmDeleteProduct(null);
      setActiveProcessLoading(null);
      setSuccessModal({
        title: 'VEHICLE RECORD DELETED',
        message: `Unit ${target.brand} ${target.name} (${target.sku}) was successfully removed from the inventory database.`,
        badge: target.sku,
        type: 'product',
      });
      showTempStatus(`DELETED ${target.sku}`);
    } catch (err) {
      setActiveProcessLoading(null);
      setErrorBanner(err instanceof Error ? err.message : 'Delete error');
    } finally {
      setIsDeletingProduct(false);
    }
  };

  const handleCloseProductModal = () => {
    if (!editingProduct) return;
    const hasUnsavedContent =
      Boolean(editingProduct.name?.trim()) ||
      Boolean(editingProduct.engineSpec?.trim()) ||
      Number(editingProduct.numericPrice || 0) > 0 ||
      urlInputs.some((u) => u.trim());

    if (hasUnsavedContent) {
      setConfirmDiscardProduct(true);
    } else {
      setEditingProduct(null);
    }
  };

  // ==========================================
  // HERO SLIDES CRUD HANDLERS (SQLITE)
  // ==========================================
  const openCreateSlideModal = () => {
    closeCropper();
    setIsNewSlide(true);
    setEditingSlide({
      id: `slide-${Date.now()}`,
      sortOrder: slides.length + 1,
      categoryKey: 'BANNER',
      brandBox: '',
      bigNumber: '',
      headlineSuffix: '',
      badgeText: '',
      image: '',
      imageFit: 'cover',
      imagePosition: 'center center',
      imageScale: 100,
      tier1Label: '',
      tier1Title: '',
      tier1MinLabel: '',
      tier1MinAmount: '',
      tier1Code: '',
      tier2Label: '',
      tier2Title: '',
      tier2MinLabel: '',
      tier2MinAmount: '',
      tier2Code: '',
      dateRange: '',
      countdownText: '',
      ctaText: '',
      finePrint: '',
      watermark: '',
    });
  };

  const openEditSlideModal = (slide: AdminHeroSlide) => {
    closeCropper();
    setIsNewSlide(false);
    setEditingSlide({ ...slide });
  };

  const handleSaveSlide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSlide) return;
    if (cropSource) {
      setErrorBanner('Please click "APPLY CROP & UPLOAD" before saving the slide.');
      return;
    }
    if (!editingSlide.image?.trim()) {
      setErrorBanner('Please upload or select a hero slide image first.');
      return;
    }
    await executeSaveWithProcessing({
      processingTitle: isNewSlide ? 'UPLOADING HERO SLIDE...' : 'UPDATING HERO SLIDE...',
      validateStepLabel: 'Preparing hero banner image...',
      uploadStepLabel: 'Publishing slide image to database...',
      syncStepLabel: 'Syncing hero carousel to live storefront...',
      url: isNewSlide
        ? '/api/hero-slides'
        : `/api/hero-slides/${encodeURIComponent(String(editingSlide.id))}`,
      method: isNewSlide ? 'POST' : 'PUT',
      payload: editingSlide,
      fallbackError: 'Failed to save slide',
      statusLabel: isNewSlide ? 'SLIDE CREATED' : 'SLIDE UPDATED',
      successInfo: {
        title: 'SUCCESSFULLY UPLOADED',
        message: isNewSlide
          ? 'Hero banner slide image has been uploaded and published to the storefront.'
          : 'Hero banner slide image has been updated on the storefront.',
        badge: `SLIDE #${editingSlide.sortOrder ?? 1}`,
        type: 'slide',
      },
      setSaving: setSavingSlide,
      onSuccessClose: () => closeSlideModal(),
    });
  };

  const handleDeleteSlide = (slide: AdminHeroSlide) => {
    setConfirmDeleteSlide(slide);
  };

  const executeDeleteSlideConfirmed = async () => {
    if (!confirmDeleteSlide) return;
    const target = confirmDeleteSlide;
    setIsDeletingSlide(true);
    setErrorBanner('');

    const deleteSteps: ProcessStep[] = [
      { label: `Verifying hero banner slide #${target.sortOrder ?? 1} asset references...` },
      { label: 'Removing slide record from SQLite database...' },
      { label: 'Broadcasting layout update to storefront slider...' },
    ];

    setActiveProcessLoading({
      isOpen: true,
      title: 'DELETING HERO BANNER...',
      subtitle: `Slide #${target.sortOrder ?? 1} • Fit: ${target.imageFit || 'cover'}`,
      steps: deleteSteps,
      currentStepIndex: 0,
      progressPercent: 25,
      badge: 'STOREFRONT SLIDER UPDATE',
    });

    await new Promise((resolve) => setTimeout(resolve, 250));

    try {
      setActiveProcessLoading((prev) =>
        prev
          ? {
              ...prev,
              currentStepIndex: 1,
              progressPercent: 65,
            }
          : null
      );

      const res = await fetch(`/api/hero-slides/${encodeURIComponent(target.id)}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Delete slide failed');
      }

      setActiveProcessLoading((prev) =>
        prev
          ? {
              ...prev,
              currentStepIndex: 2,
              progressPercent: 100,
            }
          : null
      );
      await new Promise((resolve) => setTimeout(resolve, 250));

      await fetchAllAdminData();
      notifyDatabaseChanged();

      if (editingSlide && editingSlide.id === target.id) {
        closeSlideModal();
      }

      setConfirmDeleteSlide(null);
      setActiveProcessLoading(null);
      setSuccessModal({
        title: 'HERO BANNER DELETED',
        message: `Hero banner slide #${target.sortOrder ?? 1} was successfully removed from the storefront hero slider.`,
        badge: `SLIDE #${target.sortOrder ?? 1}`,
        type: 'slide',
      });
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Delete error');
      setActiveProcessLoading(null);
      setConfirmDeleteSlide(null);
    } finally {
      setIsDeletingSlide(false);
    }
  };

  // ==========================================
  // SHORT REELS HANDLERS
  // ==========================================
  const openCreateReelModal = () => {
    const brandName = siteProfile.siteName?.trim() || 'JMC CarMoto';
    const brandTag = `#${brandName.replace(/[^a-zA-Z0-9]/g, '') || 'JMCCarMoto'} #ShortReels`;
    setIsNewReel(true);
    setEditingReel({
      id: `reel-${Date.now()}`,
      sortOrder: reels.length + 1,
      title: '',
      bikeModel: `${brandName} Official`,
      tag: brandTag,
      badge: 'SOCIAL REEL',
      videoUrl: '',
      posterUrl: '/bikes/tile-flagship-superbikes.jpg',
      likes: '1.2k',
      numericLikes: 1200,
      comments: '48',
      shares: '120',
      views: '12.5K',
      audioTrack: 'Original Social Audio 🎵',
      date: 'Just now',
    });
  };

  const openEditReelModal = (reel: AdminShortReel) => {
    setIsNewReel(false);
    setEditingReel({ ...reel });
  };

  const handleSaveReel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingReel) return;
    const brandName = siteProfile.siteName?.trim() || 'JMC CarMoto';
    const brandTag = `#${brandName.replace(/[^a-zA-Z0-9]/g, '') || 'JMCCarMoto'} #ShortReels`;
    const videoUrl = String(editingReel.videoUrl || '').trim();
    const parsed = parseSocialVideoUrl(videoUrl, true);
    const payload: Partial<AdminShortReel> = {
      ...editingReel,
      videoUrl,
      title: editingReel.title?.trim() || `${brandName} ${parsed.platformLabel} Reel`,
      badge: `${parsed.platformLabel} REEL`,
      bikeModel: editingReel.bikeModel?.trim() || `${brandName} Official`,
      tag: editingReel.tag?.trim() || brandTag,
      posterUrl: editingReel.posterUrl?.trim() || '/bikes/tile-flagship-superbikes.jpg',
      audioTrack: editingReel.audioTrack?.trim() || 'Original Social Audio 🎵',
      date: editingReel.date?.trim() || 'Just now',
      views: editingReel.views?.trim() || '12.5K',
      likes: editingReel.likes?.trim() || '1.2k',
    };

    await executeSaveWithProcessing({
      processingTitle: 'UPLOADING & PROCESSING REEL...',
      validateStepLabel: 'Verifying social media video stream...',
      uploadStepLabel: 'Processing embed player & media configuration...',
      syncStepLabel: 'Publishing reel to live storefront...',
      url: isNewReel
        ? '/api/short-reels'
        : `/api/short-reels/${encodeURIComponent(String(editingReel.id))}`,
      method: isNewReel ? 'POST' : 'PUT',
      payload,
      fallbackError: 'Failed to save short reel',
      statusLabel: isNewReel ? 'SHORT REEL ADDED' : 'SHORT REEL UPDATED',
      successInfo: {
        title: 'SUCCESSFULLY UPLOADED',
        message: isNewReel
          ? 'Your short reel has been processed and published to the live website.'
          : 'Your short reel has been updated on the live website.',
        badge: `${parsed.platformLabel} REEL`,
        detailUrl: videoUrl,
        type: 'reel',
      },
      setSaving: setSavingReel,
      onSuccessClose: () => setEditingReel(null),
    });
  };

  const handleDeleteReel = async (reel: AdminShortReel) => {
    setErrorBanner('');
    try {
      const res = await fetch(`/api/short-reels/${encodeURIComponent(reel.id)}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Delete short reel failed');
      }
      showTempStatus('DELETED REEL');
      await fetchAllAdminData();
      notifyDatabaseChanged();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Delete error');
    }
  };

  // ==========================================
  // WEBSITE PROFILE HANDLERS
  // ==========================================
  const handleSaveSiteProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorBanner('');
    setSavingProfile(true);
    try {
      const payloadToSave: AdminSiteProfile = {
        ...siteProfile,
        aboutSection: currentAboutSection,
        mapLocations: currentMapLocations,
      };
      const res = await fetch('/api/site-profile', {
        method: 'PUT',
        headers: {
          ...authHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payloadToSave),
      });
      const data = (await res.json()) as {
        error?: string;
        profile?: AdminSiteProfile;
      } & Partial<AdminSiteProfile>;
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update website profile');
      }
      const nextProfile: AdminSiteProfile = data.profile
        ? data.profile
        : data.siteName
          ? { ...siteProfile, ...data }
          : siteProfile;
      profileDirtyRef.current = false;
      setSiteProfile(nextProfile);
      showTempStatus('WEBSITE PROFILE UPDATED');
      await fetchAllAdminData();
      notifyDatabaseChanged();
      setSuccessModal({
        type: 'profile',
        title: 'WEBSITE PROFILE UPDATED',
        badge: nextProfile.siteName || 'JMC CARMOTO',
        message:
          'Your website name, logo, announcement bar, contact info, Homepage About section, and branch details are now live on the storefront.',
      });
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Save profile failed');
    } finally {
      setSavingProfile(false);
    }
  };

  const updateProfileField = <K extends keyof AdminSiteProfile>(
    field: K,
    value: AdminSiteProfile[K]
  ) => {
    profileDirtyRef.current = true;
    setSiteProfile((prev) => ({ ...prev, [field]: value }));
  };

  const handleResetSiteProfile = () => {
    setErrorBanner('');
    profileDirtyRef.current = true;
    setSiteProfile({
      ...DEFAULT_ADMIN_SITE_PROFILE,
      aboutSection: createDefaultAboutSection(),
      mapLocations: createDefaultMapLocations(),
    });
    setActiveAboutPillarEditIdx(0);
    setActiveMapBranchEditIdx(0);
    showTempStatus('RESET DRAFT TO JMC CARMOTO DEFAULTS (CLICK SAVE TO PUBLISH)');
  };

  const currentMapLocations = useMemo(
    () => normalizeMapLocations(siteProfile.mapLocations),
    [siteProfile.mapLocations]
  );

  const updateMapLocationsList = (nextList: MapBranchLocation[]) => {
    profileDirtyRef.current = true;
    setSiteProfile((prev) => ({ ...prev, mapLocations: nextList }));
  };

  const updateMapLocationField = <K extends keyof MapBranchLocation>(
    index: number,
    field: K,
    value: MapBranchLocation[K]
  ) => {
    const next = currentMapLocations.map((loc, idx) =>
      idx === index ? { ...loc, [field]: value } : loc
    );
    updateMapLocationsList(next);
  };

  const handleAddMapLocation = () => {
    const nextIdx = currentMapLocations.length + 1;
    const newLoc: MapBranchLocation = {
      id: `branch-${Date.now()}`,
      tabLabel: `BRANCH ${nextIdx}`,
      name: `New Showroom Branch ${nextIdx}`,
      address: 'Enter branch street address, city, province',
      lat: 7.0731,
      lng: 125.6128,
      zoomDelta: 0.01,
      directionsUrl: buildGoogleMapsDirectionsUrl(7.0731, 125.6128),
    };
    const next = [...currentMapLocations, newLoc];
    updateMapLocationsList(next);
    setActiveMapBranchEditIdx(next.length - 1);
    setMapCoordPasteInput('');
    setMapCoordPasteNotice('');
  };

  const handleRemoveMapLocation = (index: number) => {
    if (currentMapLocations.length <= 1) return;
    const next = currentMapLocations.filter((_, idx) => idx !== index);
    updateMapLocationsList(next);
    setActiveMapBranchEditIdx((prev) => Math.max(0, Math.min(prev, next.length - 1)));
  };

  const handleMoveMapLocation = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= currentMapLocations.length) return;
    const next = [...currentMapLocations];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    updateMapLocationsList(next);
    setActiveMapBranchEditIdx(target);
  };

  const handleExtractMapCoordinates = (index: number) => {
    const parsed = parseCoordinatesFromInput(mapCoordPasteInput);
    if (!parsed) {
      setMapCoordPasteNotice(
        'Could not detect coordinates. Paste a Google Maps URL (with @lat,lng) or plain "lat, lng" (e.g. 7.0235, 125.5020).'
      );
      return;
    }
    const isUrl = /^https?:\/\//i.test(mapCoordPasteInput.trim());
    const next = currentMapLocations.map((loc, idx) =>
      idx === index
        ? {
            ...loc,
            lat: Number(parsed.lat.toFixed(6)),
            lng: Number(parsed.lng.toFixed(6)),
            directionsUrl: isUrl
              ? mapCoordPasteInput.trim()
              : buildGoogleMapsDirectionsUrl(parsed.lat, parsed.lng, loc.name),
          }
        : loc
    );
    updateMapLocationsList(next);
    setMapCoordPasteNotice(
      `✓ Pin updated to ${parsed.lat.toFixed(5)}, ${parsed.lng.toFixed(5)} — click SAVE WEBSITE PROFILE to publish.`
    );
  };

  const currentAboutSection: AboutSectionConfig = normalizeAboutSection(
    siteProfile.aboutSection,
    siteProfile.siteName,
    siteProfile.addressLine,
    siteProfile.aboutDescription
  );

  const safeAboutPillarIdx = Math.min(
    activeAboutPillarEditIdx,
    Math.max(0, currentAboutSection.pillars.length - 1)
  );
  const activeEditableAboutPillar =
    currentAboutSection.pillars[safeAboutPillarIdx] ?? currentAboutSection.pillars[0];

  const updateAboutSectionField = <K extends keyof AboutSectionConfig>(
    field: K,
    value: AboutSectionConfig[K]
  ) => {
    profileDirtyRef.current = true;
    setSiteProfile((prev) => {
      const base = normalizeAboutSection(
        prev.aboutSection,
        prev.siteName,
        prev.addressLine,
        prev.aboutDescription
      );
      return {
        ...prev,
        aboutSection: {
          ...base,
          [field]: value,
        },
      };
    });
  };

  const updateAboutPillarField = <K extends keyof AboutPillarItem>(
    index: number,
    field: K,
    value: AboutPillarItem[K]
  ) => {
    profileDirtyRef.current = true;
    setSiteProfile((prev) => {
      const base = normalizeAboutSection(
        prev.aboutSection,
        prev.siteName,
        prev.addressLine,
        prev.aboutDescription
      );
      const nextPillars = base.pillars.map((pillar, idx) =>
        idx === index ? { ...pillar, [field]: value } : pillar
      );
      return {
        ...prev,
        ...(index === 0 && field === 'description'
          ? { aboutDescription: String(value) }
          : {}),
        aboutSection: {
          ...base,
          pillars: nextPillars,
        },
      };
    });
  };

  const handleAddAboutPillar = () => {
    profileDirtyRef.current = true;
    const nextIdx = currentAboutSection.pillars.length;
    if (nextIdx >= 6) return;
    const padded = String(nextIdx + 1).padStart(2, '0');
    const newPillar: AboutPillarItem = {
      id: `pillar-${Date.now()}`,
      code: `${padded} // NEW PILLAR`,
      badge: 'SHOWROOM HIGHLIGHT',
      title: 'NEW ABOUT SECTION PILLAR HEADLINE',
      description: 'Describe your dealership story, services, or showroom promise here.',
      specLabel: 'KEY HIGHLIGHT',
      specValue: 'Quality Units • Complete Papers • Fast Release',
      locationTag: (siteProfile.addressLine || 'TORIL & POLOMOLOK').toUpperCase(),
      image: '/uploads/jmc-motor-cb150x-2024.jpg',
      imageCaption: `${siteProfile.siteName || 'JMC CARMOTO'} SHOWROOM SHOWCASE`,
    };
    setSiteProfile((prev) => {
      const base = normalizeAboutSection(
        prev.aboutSection,
        prev.siteName,
        prev.addressLine,
        prev.aboutDescription
      );
      return {
        ...prev,
        aboutSection: {
          ...base,
          pillars: [...base.pillars, newPillar],
        },
      };
    });
    setActiveAboutPillarEditIdx(nextIdx);
  };

  const handleRemoveAboutPillar = (index: number) => {
    if (currentAboutSection.pillars.length <= 1) return;
    profileDirtyRef.current = true;
    setSiteProfile((prev) => {
      const base = normalizeAboutSection(
        prev.aboutSection,
        prev.siteName,
        prev.addressLine,
        prev.aboutDescription
      );
      const nextPillars = base.pillars.filter((_, idx) => idx !== index);
      return {
        ...prev,
        aboutSection: {
          ...base,
          pillars: nextPillars,
        },
      };
    });
    setActiveAboutPillarEditIdx((prev) => Math.max(0, Math.min(prev, currentAboutSection.pillars.length - 2)));
  };

  const updateAboutStatField = (
    index: number,
    field: keyof AboutStatItem,
    value: string
  ) => {
    profileDirtyRef.current = true;
    setSiteProfile((prev) => {
      const base = normalizeAboutSection(
        prev.aboutSection,
        prev.siteName,
        prev.addressLine,
        prev.aboutDescription
      );
      const nextStats = base.stats.map((stat, idx) =>
        idx === index ? { ...stat, [field]: value } : stat
      );
      return {
        ...prev,
        aboutSection: {
          ...base,
          stats: nextStats,
        },
      };
    });
  };

  const handleResetAboutSection = () => {
    profileDirtyRef.current = true;
    setSiteProfile((prev) => ({
      ...prev,
      aboutBadge: DEFAULT_ADMIN_SITE_PROFILE.aboutBadge,
      aboutDescription: DEFAULT_ADMIN_SITE_PROFILE.aboutDescription,
      aboutSection: createDefaultAboutSection(
        prev.siteName,
        prev.addressLine,
        DEFAULT_ADMIN_SITE_PROFILE.aboutDescription
      ),
    }));
    setActiveAboutPillarEditIdx(0);
    showTempStatus('ABOUT SECTION RESET TO DEFAULTS (CLICK SAVE TO PUBLISH)');
  };

  // ==========================================
  // HERO BOTTOM PROMO STRIP (4 CARDS) HANDLERS
  // ==========================================
  const updateHeroStripCardField = <K extends keyof HeroStripCard>(
    index: number,
    field: K,
    value: HeroStripCard[K]
  ) => {
    heroStripDirtyRef.current = true;
    setHeroStripDraft((prev) =>
      prev.map((card, idx) => (idx === index ? { ...card, [field]: value } : card))
    );
  };

  const handleSaveHeroStrip = async (cardIndex?: number) => {
    setErrorBanner('');
    setSavingHeroStrip(true);
    setSavingHeroStripCardIdx(typeof cardIndex === 'number' ? cardIndex : null);
    try {
      const res = await fetch('/api/hero-strip', {
        method: 'PUT',
        headers: {
          ...authHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ cards: heroStripDraft }),
      });
      const data = (await res.json()) as {
        error?: string;
        cards?: HeroStripCard[];
        profile?: AdminSiteProfile;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save Bottom Promo Strip');
      }
      heroStripDirtyRef.current = false;
      if (Array.isArray(data.cards)) {
        setHeroStripDraft(data.cards);
      }
      if (data.profile) {
        setSiteProfile(data.profile);
      }
      const cardLabel = typeof cardIndex === 'number' ? `CARD 0${cardIndex + 1}` : 'BOTTOM PROMO STRIP';
      showTempStatus(`${cardLabel} UPDATED`);
      await fetchAllAdminData();
      notifyDatabaseChanged();
      setSuccessModal({
        type: 'slide',
        title: `${cardLabel} UPDATED`,
        badge: typeof cardIndex === 'number' ? `PROMO CARD 0${cardIndex + 1} LIVE` : '4 HERO CARDS LIVE',
        message:
          typeof cardIndex === 'number'
            ? `Promo Card 0${cardIndex + 1} is now saved and live on the homepage.`
            : 'Your 4 alternating car & motorcycle promo cards below the hero banner are now live on the homepage.',
      });
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Save Bottom Promo Strip failed');
    } finally {
      setSavingHeroStrip(false);
      setSavingHeroStripCardIdx(null);
    }
  };

  const handleResetHeroStripCard = (cardIndex: number) => {
    const defaults = createDefaultHeroStripCards(siteProfile.siteName);
    const defaultCard = defaults[cardIndex];
    if (!defaultCard) return;
    heroStripDirtyRef.current = true;
    setHeroStripDraft((prev) => prev.map((card, i) => (i === cardIndex ? defaultCard : card)));
    showTempStatus(`CARD 0${cardIndex + 1} RESET TO DEFAULT (CLICK SAVE CARD TO PUBLISH)`);
  };

  const persistPopupConfig = async (
    nextConfig: PopupAnnouncementConfig,
    statusMessage: string,
    showSuccess = false
  ) => {
    setSavingPopupAnnouncement(true);
    setErrorBanner('');
    try {
      const res = await fetch('/api/popup-announcement', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ popupAnnouncement: nextConfig }),
      });
      const data = (await res.json()) as {
        popupAnnouncement?: PopupAnnouncementConfig;
        profile?: AdminSiteProfile;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'Failed to save Pop-up Announcement');

      popupDirtyRef.current = false;
      if (data.popupAnnouncement) {
        setPopupAnnouncementDraft(data.popupAnnouncement);
      } else {
        setPopupAnnouncementDraft(nextConfig);
      }
      if (data.profile) {
        setSiteProfile(data.profile);
      }
      showTempStatus(statusMessage);
      await fetchAllAdminData({ resources: ['profile'] });
      notifyDatabaseChanged();
      if (showSuccess) {
        setSuccessModal({
          type: 'slide',
          title: nextConfig.enabled ? 'POP-UP ANNOUNCEMENT LIVE' : 'POP-UP ANNOUNCEMENT SAVED',
          badge: nextConfig.enabled ? 'ACTIVE ON HOMEPAGE' : 'SAVED TO LIST',
          message: nextConfig.enabled
            ? 'Your pop-up announcement is saved and active on the live homepage.'
            : 'Your pop-up announcement has been saved to your list as a draft.',
        });
      }
      return true;
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Save Pop-up Announcement failed');
      return false;
    } finally {
      setSavingPopupAnnouncement(false);
    }
  };

  const openCreatePopupModal = () => {
    setIsNewPopupItem(true);
    setEditingPopupItem(
      createDefaultPopupItem(siteProfile.siteName, {
        id: `popup-${Date.now()}`,
        enabled: false,
        badge: 'NEW ANNOUNCEMENT',
        title: '',
        message: '',
        image: '',
        frameImage: '',
        ctaLabel: 'SHOP NOW',
        ctaAction: 'products',
        updatedAt: new Date().toISOString(),
      })
    );
  };

  const openEditPopupModal = (item: PopupAnnouncementItem) => {
    setIsNewPopupItem(false);
    setEditingPopupItem({ ...item });
  };

  const handleUploadPopupModalPoster = async (file: File) => {
    setUploadingPopupImage(true);
    popupDirtyRef.current = true;
    try {
      await handleFileUpload(file, (uploadedUrl) => {
        popupDirtyRef.current = true;
        setEditingPopupItem((prev) => (prev ? { ...prev, image: uploadedUrl } : prev));
        setPopupAnnouncementDraft((prev) => ({
          ...prev,
          savedImages: Array.from(new Set([uploadedUrl, ...(prev.savedImages || [])])).slice(0, 16),
        }));
        showTempStatus('POSTER UPLOADED & ADDED TO SAVED LIBRARY');
      });
    } finally {
      setUploadingPopupImage(false);
    }
  };

  const handleUploadPopupModalFrame = async (file: File) => {
    setUploadingPopupImage(true);
    popupDirtyRef.current = true;
    try {
      await handleFileUpload(file, (uploadedUrl) => {
        popupDirtyRef.current = true;
        setEditingPopupItem((prev) => (prev ? { ...prev, frameImage: uploadedUrl } : prev));
        setPopupAnnouncementDraft((prev) => ({
          ...prev,
          savedFrames: Array.from(new Set([uploadedUrl, ...(prev.savedFrames || [])])).slice(0, 16),
        }));
        showTempStatus('TRANSPARENT FRAME UPLOADED & ADDED TO SAVED LIBRARY');
      });
    } finally {
      setUploadingPopupImage(false);
    }
  };

  const handleSavePopupItemFromModal = async () => {
    if (!editingPopupItem) return;
    const stamped: PopupAnnouncementItem = {
      ...editingPopupItem,
      updatedAt: new Date().toISOString(),
    };
    const existingItems = popupAnnouncementDraft.items || [];
    const exists = existingItems.some((it) => it.id === stamped.id);
    const updatedList = exists
      ? existingItems.map((it) =>
          it.id === stamped.id
            ? stamped
            : stamped.enabled
              ? { ...it, enabled: false }
              : it
        )
      : [
          stamped,
          ...existingItems.map((it) => (stamped.enabled ? { ...it, enabled: false } : it)),
        ];

    const nextConfig = buildPopupConfigFromItems(
      updatedList,
      [
        ...(stamped.image ? [stamped.image] : []),
        ...(popupAnnouncementDraft.savedImages || []),
      ],
      [
        ...(stamped.frameImage ? [stamped.frameImage] : []),
        ...(popupAnnouncementDraft.savedFrames || []),
      ],
      siteProfile.siteName
    );

    const ok = await persistPopupConfig(
      nextConfig,
      stamped.enabled ? 'POP-UP SAVED & SET LIVE ON HOMEPAGE' : 'POP-UP SAVED TO LIST',
      true
    );
    if (ok) {
      setEditingPopupItem(null);
    }
  };

  const handleTogglePopupItemLive = async (targetItem: PopupAnnouncementItem) => {
    const turnOn = !targetItem.enabled;
    const updatedList = (popupAnnouncementDraft.items || []).map((it) => ({
      ...it,
      enabled: it.id === targetItem.id ? turnOn : false,
    }));
    const nextConfig = buildPopupConfigFromItems(
      updatedList,
      popupAnnouncementDraft.savedImages || [],
      popupAnnouncementDraft.savedFrames || [],
      siteProfile.siteName
    );
    await persistPopupConfig(
      nextConfig,
      turnOn
        ? `"${targetItem.title}" IS NOW LIVE ON HOMEPAGE`
        : `"${targetItem.title}" HIDDEN FROM HOMEPAGE`
    );
  };

  const handleDuplicatePopupItem = async (sourceItem: PopupAnnouncementItem) => {
    const copy: PopupAnnouncementItem = {
      ...sourceItem,
      id: `popup-${Date.now()}`,
      enabled: false,
      title: `${sourceItem.title} (COPY)`,
      updatedAt: new Date().toISOString(),
    };
    const nextConfig = buildPopupConfigFromItems(
      [copy, ...(popupAnnouncementDraft.items || [])],
      popupAnnouncementDraft.savedImages || [],
      popupAnnouncementDraft.savedFrames || [],
      siteProfile.siteName
    );
    await persistPopupConfig(nextConfig, 'POP-UP DUPLICATED TO LIST');
  };

  const handleDeletePopupItem = async (targetItem: PopupAnnouncementItem) => {
    const remaining = (popupAnnouncementDraft.items || []).filter((it) => it.id !== targetItem.id);
    const nextConfig = buildPopupConfigFromItems(
      remaining,
      popupAnnouncementDraft.savedImages || [],
      popupAnnouncementDraft.savedFrames || [],
      siteProfile.siteName
    );
    await persistPopupConfig(
      nextConfig,
      `DELETED "${targetItem.title}" (POSTER & FRAME KEPT IN SAVED LIBRARY)`
    );
  };

  const closeStripCropper = () => {
    setStripCropSource((prev) => {
      if (prev?.isObjectUrl) URL.revokeObjectURL(prev.src);
      return null;
    });
  };

  const openStripCropperWithFile = (file: File) => {
    const objectUrl = URL.createObjectURL(file);
    setStripCropSource((prev) => {
      if (prev?.isObjectUrl) URL.revokeObjectURL(prev.src);
      return {
        src: objectUrl,
        fileName: file.name || 'promo-card-image.jpg',
        isObjectUrl: true,
        originalFile: file,
      };
    });
  };

  const openStripImageModal = (cardIndex: number, initialFile?: File) => {
    setStripImageModalCardIdx(cardIndex);
    setIsStripDropActive(false);
    if (initialFile) {
      openStripCropperWithFile(initialFile);
    } else {
      closeStripCropper();
    }
  };

  const closeStripImageModal = () => {
    closeStripCropper();
    setIsStripDropActive(false);
    setStripImageModalCardIdx(null);
  };

  // ==========================================
  // HERO SLIDES DISPLAY ORDER HANDLERS
  // ==========================================
  const persistSlideOrder = async (nextSlides: AdminHeroSlide[], successMsg: string) => {
    const normalized = nextSlides.map((s, idx) => ({ ...s, sortOrder: idx + 1 }));
    const previous = slides;
    setSlides(normalized);
    setReorderingSlides(true);
    setErrorBanner('');
    try {
      const res = await fetch('/api/hero-slides/reorder', {
        method: 'PUT',
        headers: {
          ...authHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ orderedIds: normalized.map((s) => s.id) }),
      });
      const data = (await res.json()) as { slides?: AdminHeroSlide[]; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to reorder hero slides');
      }
      if (Array.isArray(data.slides)) {
        setSlides(data.slides);
      }
      showTempStatus(successMsg);
      notifyDatabaseChanged();
    } catch (err) {
      setSlides(previous);
      setErrorBanner(err instanceof Error ? err.message : 'Reorder failed');
    } finally {
      setReorderingSlides(false);
    }
  };

  const handleSetSlideFirst = (slideId: string) => {
    const idx = slides.findIndex((s) => s.id === slideId);
    if (idx <= 0) return;
    const target = slides[idx];
    const next = [target, ...slides.filter((s) => s.id !== slideId)];
    void persistSlideOrder(next, 'SLIDE SET AS #1 (SHOWS FIRST ON HOMEPAGE)');
  };

  const handleDropSlideOn = (targetSlideId: string, sourceSlideId?: string) => {
    const activeSourceId = sourceSlideId || draggedSlideId;
    setDraggedSlideId(null);
    setDragOverSlideId(null);
    if (!activeSourceId || activeSourceId === targetSlideId || reorderingSlides) {
      return;
    }
    const fromIdx = slides.findIndex((s) => s.id === activeSourceId);
    const toIdx = slides.findIndex((s) => s.id === targetSlideId);
    if (fromIdx < 0 || toIdx < 0) return;
    const next = [...slides];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    void persistSlideOrder(next, `MOVED SLIDE TO POSITION #${toIdx + 1} ON HOMEPAGE`);
  };

  // ==========================================
  useEffect(() => {
    if (adminForgotCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setAdminForgotCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [adminForgotCooldown]);

  const openAdminForgotPassword = async () => {
    setAdminForgotMode(true);
    setAdminForgotStep('confirm');
    setAdminForgotError('');
    setAdminForgotInfo('');
    setAdminForgotOtp('');
    setAdminResetToken('');
    setAdminNewPassword('');
    setAdminConfirmPassword('');
    setLoginError('');
    setLoginSuccessMsg('');
    try {
      const res = await fetch('/api/admin/forgot-password/config', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as { enabled?: boolean; maskedEmail?: string };
        if (data.enabled && data.maskedEmail) {
          setAdminOwnerMaskedEmail(data.maskedEmail);
        } else {
          setAdminOwnerMaskedEmail('');
          setAdminForgotError(
            'Owner email is not configured on the server yet. Set ADMIN_OWNER_EMAIL or SMTP_USER in .env.'
          );
        }
      }
    } catch {
      // Ignore config fetch error; submit will report if unavailable
    }
  };

  const handleAdminRequestOtp = async () => {
    setAdminForgotError('');
    setAdminForgotInfo('');
    setAdminForgotBusy(true);
    try {
      const res = await fetch('/api/admin/forgot-password/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({}),
      });
      const data = (await res.json()) as {
        sent?: boolean;
        maskedEmail?: string;
        cooldownSeconds?: number;
        retryAfterSec?: number;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.sent) {
        if (data.retryAfterSec) setAdminForgotCooldown(data.retryAfterSec);
        setAdminForgotError(data.error || 'Could not send OTP to owner email.');
        return;
      }
      if (data.maskedEmail) setAdminOwnerMaskedEmail(data.maskedEmail);
      setAdminForgotCooldown(data.cooldownSeconds || 60);
      setAdminForgotInfo(
        data.message || 'A 6-digit recovery code has been sent directly to the owner email.'
      );
      setAdminForgotOtp('');
      setAdminForgotStep('verify_otp');
    } catch {
      setAdminForgotError('Network error while sending OTP to owner email.');
    } finally {
      setAdminForgotBusy(false);
    }
  };

  const handleAdminForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminForgotError('');
    setAdminForgotInfo('');

    if (adminForgotStep === 'confirm') {
      await handleAdminRequestOtp();
      return;
    }

    if (adminForgotStep === 'verify_otp') {
      const cleanCode = adminForgotOtp.replace(/\s+/g, '');
      if (!/^\d{6}$/.test(cleanCode)) {
        setAdminForgotError('Please enter the 6-digit code sent to the owner email.');
        return;
      }
      setAdminForgotBusy(true);
      try {
        const res = await fetch('/api/admin/forgot-password/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ otpCode: cleanCode }),
        });
        const data = (await res.json()) as {
          verified?: boolean;
          resetToken?: string;
          message?: string;
          error?: string;
        };
        if (!res.ok || !data.verified || !data.resetToken) {
          setAdminForgotError(data.error || 'Invalid or expired OTP code.');
          return;
        }
        setAdminResetToken(data.resetToken);
        setAdminNewPassword('');
        setAdminConfirmPassword('');
        setAdminForgotInfo(data.message || 'Owner OTP verified! Set your new admin password.');
        setAdminForgotStep('change_password');
      } catch {
        setAdminForgotError('Network error while verifying OTP code.');
      } finally {
        setAdminForgotBusy(false);
      }
      return;
    }

    if (adminForgotStep === 'change_password') {
      const hasSpecial = /[^A-Za-z0-9\s]/.test(adminNewPassword);
      if (adminNewPassword.length < 8 || !hasSpecial) {
        setAdminForgotError(
          'Password must be at least 8 characters and include at least 1 special character (!@#$%^&*).'
        );
        return;
      }
      if (adminNewPassword !== adminConfirmPassword) {
        setAdminForgotError('Passwords do not match. Please re-enter.');
        return;
      }
      setAdminForgotBusy(true);
      try {
        const res = await fetch('/api/admin/forgot-password/reset', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({
            resetToken: adminResetToken,
            newPassword: adminNewPassword,
          }),
        });
        const data = (await res.json()) as { success?: boolean; message?: string; error?: string };
        if (!res.ok || !data.success) {
          setAdminForgotError(data.error || 'Could not update admin password.');
          return;
        }
        setAdminResetToken('');
        setAdminForgotOtp('');
        setAdminNewPassword('');
        setAdminConfirmPassword('');
        setLoginPassword('');
        setAdminForgotStep('done');
      } catch {
        setAdminForgotError('Network error while updating admin password.');
      } finally {
        setAdminForgotBusy(false);
      }
    }
  };

  // RENDER 1: SECURE LOGIN GATE (IF UNLOCKED = FALSE)
  // ==========================================
  if (authChecking) {
    return <AdminSessionSkeleton />;
  }

  if (!adminUser) {
    return (
      <div className="min-h-[100dvh] w-full bg-[#0E0E10] text-white flex flex-col justify-between gap-6 p-4 sm:p-6 pb-safe carbon-speed-banner">
        <div className="flex items-center justify-between gap-2 max-w-[1440px] w-full mx-auto">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <img
              src={siteProfile.logoUrl || '/uploads/jmc-carmoto-logo.png'}
              alt={`${siteProfile.siteName || 'JMC CARMOTO'} Logo`}
              className="w-9 h-9 rounded-full object-cover border border-white/25 bg-white shrink-0"
            />
            <span className="bg-primary-container text-white font-anton text-base sm:text-lg px-2.5 py-0.5 tracking-wider uppercase truncate">
              {siteProfile.siteName || 'JMC CARMOTO'}
            </span>
            <span className="hidden sm:inline font-space text-[11px] font-bold tracking-[0.18em] text-[#A1A1AA] uppercase shrink-0">
              ADMIN PORTAL
            </span>
          </div>
          <button
            type="button"
            onClick={onExitToStorefront}
            className="min-h-[44px] px-3.5 sm:px-4 py-2 bg-[#18181B] hover:bg-primary-container border border-white/20 font-space text-[11px] font-bold uppercase tracking-wider transition-colors shrink-0"
          >
            ← STOREFRONT
          </button>
        </div>

        <div className="w-full max-w-[420px] mx-auto bg-[#141417] border border-white/20 p-5 sm:p-7 shadow-[6px_6px_0px_#DC2626] sm:shadow-[8px_8px_0px_#DC2626]">
          <div className="flex items-center justify-between border-b border-white/15 pb-4 mb-5 sm:mb-6">
            <div>
              <span className="font-space text-[10px] font-bold tracking-[0.2em] text-primary-container uppercase block">
                {adminForgotMode ? 'OWNER EMAIL RECOVERY' : 'AUTHORIZED DEALER ACCESS'}
              </span>
              <h1 className="font-anton text-[26px] sm:text-[30px] text-white uppercase tracking-wide leading-none mt-1">
                {adminForgotMode ? 'RESET ADMIN PASSWORD' : 'ADMIN SIGN IN'}
              </h1>
            </div>
            <span className="material-symbols-outlined text-[28px] text-primary-container">
              {adminForgotMode ? 'lock_reset' : 'lock'}
            </span>
          </div>

          {adminForgotMode ? (
            <form onSubmit={handleAdminForgotSubmit} autoComplete="off" className="space-y-4">
              {adminForgotStep !== 'done' && (
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { key: 'confirm', label: '1. Owner OTP' },
                    { key: 'verify_otp', label: '2. Verify' },
                    { key: 'change_password', label: '3. New Pass' },
                  ].map((s, idx) => {
                    const cur =
                      adminForgotStep === 'confirm'
                        ? 0
                        : adminForgotStep === 'verify_otp'
                          ? 1
                          : 2;
                    const done = idx < cur;
                    const active = idx === cur;
                    return (
                      <div
                        key={s.key}
                        className={`px-2 py-1.5 border text-center font-space text-[9.5px] font-bold uppercase tracking-wider ${
                          active
                            ? 'bg-primary-container border-primary-container text-white'
                            : done
                              ? 'bg-emerald-500/15 border-emerald-500/60 text-emerald-300'
                              : 'bg-[#0E0E10] border-white/15 text-[#71717A]'
                        }`}
                      >
                        {done ? '✓ ' : ''}
                        {s.label}
                      </div>
                    );
                  })}
                </div>
              )}

              {adminForgotInfo && adminForgotStep !== 'done' && (
                <div className="px-3.5 py-2.5 bg-emerald-500/15 border border-emerald-500/60 text-emerald-200 font-hanken text-[12px] leading-snug">
                  {adminForgotInfo}
                </div>
              )}

              {adminForgotError && (
                <div className="px-3.5 py-2.5 bg-primary-container/20 border border-primary-container text-white font-space text-[11px] font-bold uppercase tracking-wider">
                  {adminForgotError}
                </div>
              )}

              {adminForgotStep === 'confirm' ? (
                <>
                  <div className="p-3.5 bg-[#0E0E10] border border-white/15 border-l-4 border-l-primary-container space-y-1.5">
                    <span className="font-space text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#A1A1AA] block">
                      DIRECT OWNER EMAIL DESTINATION
                    </span>
                    <div className="flex items-center gap-2 text-white font-space text-[13px] font-bold">
                      <span className="material-symbols-outlined text-[18px] text-primary-container">
                        mail_lock
                      </span>
                      <span>{adminOwnerMaskedEmail || 'Owner Email (Server Configured)'}</span>
                    </div>
                    <p className="font-hanken text-[12px] text-[#A1A1AA] leading-relaxed pt-1">
                      For security, Admin Console reset codes are sent{' '}
                      <strong className="text-white">exclusively to the owner&apos;s email</strong>{' '}
                      and cannot be redirected to any other address.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={adminForgotBusy}
                    className="w-full min-h-[44px] h-11 bg-primary-container hover:bg-[#B91C1C] disabled:opacity-60 text-white font-anton text-[16px] tracking-wider uppercase transition-colors cursor-pointer"
                  >
                    {adminForgotBusy ? 'SENDING OTP TO OWNER...' : 'SEND 6-DIGIT OTP TO OWNER →'}
                  </button>
                </>
              ) : adminForgotStep === 'verify_otp' ? (
                <>
                  <div className="p-3 bg-[#0E0E10] border border-white/15 border-l-4 border-l-primary-container flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-space text-[9.5px] font-bold uppercase tracking-wider text-[#A1A1AA] block">
                        SENT TO OWNER EMAIL
                      </span>
                      <span className="font-space text-[12.5px] font-bold text-white truncate block">
                        {adminOwnerMaskedEmail}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={adminForgotBusy || adminForgotCooldown > 0}
                      onClick={() => void handleAdminRequestOtp()}
                      className="shrink-0 px-2.5 py-1.5 bg-[#1C1C21] border border-white/20 hover:border-white disabled:opacity-50 font-space text-[10px] font-bold uppercase tracking-wider text-white cursor-pointer"
                    >
                      {adminForgotCooldown > 0 ? `RESEND (${adminForgotCooldown}s)` : 'RESEND'}
                    </button>
                  </div>

                  <div>
                    <label className="block font-space text-[10px] font-bold uppercase tracking-[0.16em] text-[#A1A1AA] mb-1.5">
                      6-DIGIT OWNER OTP CODE
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      required
                      autoFocus
                      maxLength={6}
                      value={adminForgotOtp}
                      onChange={(e) =>
                        setAdminForgotOtp(e.target.value.replace(/\D/g, '').slice(0, 6))
                      }
                      placeholder="000000"
                      className="w-full h-12 px-3.5 bg-[#0E0E10] border-2 border-white/30 focus:border-primary-container focus:outline-none font-mono text-[22px] font-extrabold tracking-[0.45em] text-center text-white"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={adminForgotBusy || adminForgotOtp.length < 6}
                    className="w-full min-h-[44px] h-11 bg-primary-container hover:bg-[#B91C1C] disabled:opacity-60 text-white font-anton text-[16px] tracking-wider uppercase transition-colors cursor-pointer"
                  >
                    {adminForgotBusy ? 'VERIFYING...' : 'VERIFY OWNER CODE →'}
                  </button>
                </>
              ) : adminForgotStep === 'change_password' ? (
                <>
                  <div className="p-3 bg-emerald-500/15 border border-emerald-500/50 flex items-center gap-2.5">
                    <span className="material-symbols-outlined text-[18px] text-emerald-400">
                      verified_user
                    </span>
                    <div className="min-w-0">
                      <span className="font-space text-[10px] font-bold uppercase tracking-wider text-emerald-300 block">
                        OWNER IDENTITY VERIFIED
                      </span>
                      <span className="font-hanken text-[12px] text-white truncate block">
                        Enter your new Admin Console password below.
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="block font-space text-[10px] font-bold uppercase tracking-[0.16em] text-[#A1A1AA] mb-1.5">
                      NEW ADMIN PASSWORD
                    </label>
                    <div className="relative">
                      <input
                        type={showAdminNewPassword ? 'text' : 'password'}
                        required
                        autoFocus
                        minLength={8}
                        maxLength={128}
                        value={adminNewPassword}
                        onChange={(e) => setAdminNewPassword(e.target.value)}
                        placeholder="8+ chars with 1 special character"
                        autoComplete="new-password"
                        className="w-full h-11 px-3.5 pr-10 bg-[#0E0E10] border border-[#3F3F46] font-space text-[13px] text-white focus:outline-none focus:border-primary-container"
                      />
                      <button
                        type="button"
                        onClick={() => setShowAdminNewPassword((p) => !p)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#A1A1AA] hover:text-white cursor-pointer"
                        aria-label={showAdminNewPassword ? 'Hide password' : 'Show password'}
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          {showAdminNewPassword ? 'visibility_off' : 'visibility'}
                        </span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block font-space text-[10px] font-bold uppercase tracking-[0.16em] text-[#A1A1AA] mb-1.5">
                      CONFIRM NEW PASSWORD
                    </label>
                    <input
                      type={showAdminNewPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      maxLength={128}
                      value={adminConfirmPassword}
                      onChange={(e) => setAdminConfirmPassword(e.target.value)}
                      placeholder="Re-enter new admin password"
                      autoComplete="new-password"
                      className="w-full h-11 px-3.5 bg-[#0E0E10] border border-[#3F3F46] font-space text-[13px] text-white focus:outline-none focus:border-primary-container"
                    />
                  </div>

                  <div className="p-3 bg-[#0E0E10] border border-white/10 space-y-1.5">
                    {[
                      { ok: adminNewPassword.length >= 8, text: 'At least 8 characters' },
                      {
                        ok: /[^A-Za-z0-9\s]/.test(adminNewPassword),
                        text: 'At least 1 special character (!@#$%^&*)',
                      },
                      {
                        ok:
                          adminNewPassword.length > 0 &&
                          adminNewPassword === adminConfirmPassword,
                        text: 'Passwords match',
                      },
                    ].map((rule) => (
                      <div
                        key={rule.text}
                        className={`flex items-center gap-1.5 font-hanken text-[11.5px] ${
                          rule.ok ? 'text-emerald-400 font-semibold' : 'text-[#71717A]'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[15px]">
                          {rule.ok ? 'check_circle' : 'radio_button_unchecked'}
                        </span>
                        <span>{rule.text}</span>
                      </div>
                    ))}
                  </div>

                  <button
                    type="submit"
                    disabled={
                      adminForgotBusy ||
                      adminNewPassword.length < 8 ||
                      !/[^A-Za-z0-9\s]/.test(adminNewPassword) ||
                      adminNewPassword !== adminConfirmPassword
                    }
                    className="w-full min-h-[44px] h-11 bg-primary-container hover:bg-[#B91C1C] disabled:opacity-60 text-white font-anton text-[16px] tracking-wider uppercase transition-colors cursor-pointer"
                  >
                    {adminForgotBusy ? 'UPDATING PASSWORD...' : 'UPDATE ADMIN PASSWORD →'}
                  </button>
                </>
              ) : (
                <div className="py-2 text-center space-y-3.5">
                  <div className="w-12 h-12 mx-auto bg-emerald-500/15 border border-emerald-500 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[28px] text-emerald-400">
                      check_circle
                    </span>
                  </div>
                  <div className="space-y-1">
                    <h2 className="font-anton text-[22px] text-white uppercase tracking-wide">
                      ADMIN PASSWORD UPDATED
                    </h2>
                    <p className="font-hanken text-[12.5px] text-[#A1A1AA] leading-relaxed">
                      Your new Admin Console password has been saved and older sessions were signed
                      out. A confirmation email was sent to the owner inbox.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAdminForgotMode(false);
                      setAdminForgotStep('confirm');
                      setLoginSuccessMsg('Admin password updated. Sign in with your new password.');
                    }}
                    className="w-full min-h-[44px] h-11 bg-primary-container hover:bg-[#B91C1C] text-white font-anton text-[16px] tracking-wider uppercase transition-colors cursor-pointer"
                  >
                    RETURN TO ADMIN SIGN IN →
                  </button>
                </div>
              )}

              {adminForgotStep !== 'done' && (
                <button
                  type="button"
                  onClick={() => {
                    setAdminForgotMode(false);
                    setAdminForgotStep('confirm');
                    setAdminForgotError('');
                    setAdminForgotInfo('');
                  }}
                  className="w-full py-1.5 font-space text-[10.5px] font-bold uppercase tracking-wider text-[#A1A1AA] hover:text-white transition-colors cursor-pointer"
                >
                  ← BACK TO ADMIN SIGN IN
                </button>
              )}
            </form>
          ) : (
            <>
              {loginSuccessMsg && (
                <div className="mb-4 px-3.5 py-2.5 bg-emerald-500/15 border border-emerald-500/60 text-emerald-200 font-space text-[11px] font-bold uppercase tracking-wider">
                  {loginSuccessMsg}
                </div>
              )}

              {loginError && (
                <div className="mb-4 px-3.5 py-2.5 bg-primary-container/20 border border-primary-container text-white font-space text-[11px] font-bold uppercase tracking-wider">
                  {loginError}
                </div>
              )}

              <form onSubmit={handleLogin} autoComplete="off" className="space-y-4">
                <div>
                  <label className="block font-space text-[10px] font-bold uppercase tracking-[0.16em] text-[#A1A1AA] mb-1.5">
                    USERNAME
                  </label>
                  <input
                    type="text"
                    name="admin_user_field"
                    required
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={loginUsername}
                    onChange={(e) => setLoginUsername(e.target.value)}
                    placeholder="Enter admin username"
                    className="w-full h-11 px-3.5 bg-[#0E0E10] border border-[#3F3F46] font-space text-[13px] text-white focus:outline-none focus:border-primary-container"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block font-space text-[10px] font-bold uppercase tracking-[0.16em] text-[#A1A1AA]">
                      PASSWORD
                    </label>
                    <button
                      type="button"
                      onClick={() => void openAdminForgotPassword()}
                      className="font-space text-[10px] font-bold uppercase tracking-wider text-primary-container hover:text-red-400 hover:underline cursor-pointer"
                    >
                      FORGOT PASSWORD?
                    </button>
                  </div>
                  <input
                    type="password"
                    name="admin_pass_field"
                    required
                    autoComplete="new-password"
                    spellCheck={false}
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter admin password"
                    className="w-full h-11 px-3.5 bg-[#0E0E10] border border-[#3F3F46] font-space text-[13px] text-white focus:outline-none focus:border-primary-container"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loginBusy}
                  className="w-full min-h-[44px] h-11 bg-primary-container hover:bg-[#B91C1C] text-white font-anton text-[17px] tracking-wider uppercase transition-colors cursor-pointer"
                >
                  {loginBusy ? 'AUTHENTICATING...' : 'UNLOCK ADMIN CONSOLE →'}
                </button>
              </form>
            </>
          )}

          <div className="mt-5 pt-4 border-t border-white/10 flex items-center justify-between gap-2">
            <span className="font-space text-[9.5px] text-[#71717A] uppercase tracking-wider flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[13px] text-emerald-500">
                verified_user
              </span>
              ENCRYPTED SESSION • BRUTE-FORCE &amp; CSRF PROTECTED
            </span>
          </div>
        </div>

        <div className="text-center font-space text-[10px] text-[#71717A] uppercase tracking-widest">
          © {(siteProfile.siteName || 'JMC CARMOTO').toUpperCase()} • OFFICIAL MANAGEMENT PORTAL
        </div>
      </div>
    );
  }

  const handleToggleNewArrival = async (item: AdminProductItem) => {
    const nextValue = item.isNewArrival === false;
    setTogglingNewArrivalId(item.id);
    setErrorBanner('');
    try {
      const res = await fetch(
        `/api/products/${encodeURIComponent(item.id)}/new-arrival`,
        {
          method: 'PATCH',
          headers: {
            ...authHeaders(),
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ isNewArrival: nextValue }),
        }
      );
      const data = (await res.json()) as { product?: AdminProductItem; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update New Arrival status');
      }
      setProducts((prev) =>
        prev.map((p) =>
          p.id === item.id ? (data.product ? data.product : { ...p, isNewArrival: nextValue }) : p
        )
      );
      showTempStatus(
        nextValue
          ? `FEATURED IN NEW ARRIVALS: ${item.brand} ${item.name}`
          : `REMOVED FROM NEW ARRIVALS: ${item.brand} ${item.name}`
      );
      notifyDatabaseChanged();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to toggle New Arrival');
    } finally {
      setTogglingNewArrivalId(null);
    }
  };

  const newArrivalsCount = products.filter((p) => p.isNewArrival !== false).length;

  const productSortOptions: CustomSelectOption[] = [
    { value: 'newest', label: 'SORT: NEWEST FIRST', badge: 'NEW' },
    { value: 'oldest', label: 'SORT: OLDEST FIRST', badge: 'OLD' },
    { value: 'price-asc', label: 'PRICE: LOW TO HIGH', badge: '₱ ↑' },
    { value: 'price-desc', label: 'PRICE: HIGH TO LOW', badge: '₱ ↓' },
    { value: 'name-asc', label: 'NAME: A → Z', badge: 'A-Z' },
    { value: 'name-desc', label: 'NAME: Z → A', badge: 'Z-A' },
  ];

  const sortAdminNewestFirst = (a: AdminProductItem, b: AdminProductItem) => {
    const rawA = a.createdAt || a.updatedAt;
    const rawB = b.createdAt || b.updatedAt;
    const ta = rawA ? Date.parse(rawA) : 0;
    const tb = rawB ? Date.parse(rawB) : 0;
    return (Number.isNaN(tb) ? 0 : tb) - (Number.isNaN(ta) ? 0 : ta);
  };

  const filteredProducts = products
    .filter((p) => {
      if (productCatFilter !== 'all' && p.categoryKey !== productCatFilter) return false;
      if (onlyNewArrivalsFilter && p.isNewArrival === false) return false;
      if (productSearch.trim()) {
        const q = productSearch.toLowerCase();
        return (
          p.brand.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q)
        );
      }
      return true;
    })
    .sort((a, b) => {
      if (productSortBy === 'price-asc') return a.numericPrice - b.numericPrice;
      if (productSortBy === 'price-desc') return b.numericPrice - a.numericPrice;
      if (productSortBy === 'name-asc') return a.name.localeCompare(b.name);
      if (productSortBy === 'name-desc') return b.name.localeCompare(a.name);
      if (productSortBy === 'oldest') {
        const diff = sortAdminNewestFirst(b, a);
        return diff !== 0 ? diff : products.indexOf(b) - products.indexOf(a);
      }
      return sortAdminNewestFirst(a, b);
    });

  const adminNavItems = [
    { id: 'dashboard', code: '01', label: 'DASHBOARD', icon: 'monitoring' },
    { id: 'products', code: '02', label: 'PRODUCTS', icon: 'two_wheeler' },
    { id: 'slides', code: '03', label: 'HERO SLIDES', icon: 'view_carousel' },
    { id: 'reels', code: '04', label: 'SHORT REELS', icon: 'smart_display' },
    { id: 'profile', code: '05', label: 'SITE PROFILE', icon: 'manage_accounts' },
    { id: 'sales', code: '06', label: 'SALE CAMPAIGNS', icon: 'local_offer' },
    { id: 'users', code: '07', label: 'USER MANAGEMENT', icon: 'group' },
  ] as const;

  // ==========================================
  // RENDER 2: RESPONSIVE 5-PAGE ADMIN CONSOLE WITH LEFT SIDEBAR MENU
  // ==========================================
  return (
    <div className="min-h-[100dvh] w-full bg-[#F4F4F5] text-[#111111] flex flex-col lg:flex-row overflow-x-clip">
      {/* MOBILE / TABLET STICKY TOP BAR WITH SIDEBAR TOGGLE */}
      <div className="lg:hidden sticky top-0 z-30 w-full bg-[#111111] text-white border-b border-[#27272A] px-3 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open sidebar menu"
            aria-expanded={sidebarOpen}
            aria-controls="admin-sidebar"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#18181B] hover:bg-primary-container text-white border border-[#27272A] transition-colors shrink-0"
          >
            <span className="material-symbols-outlined text-[22px]">menu</span>
          </button>
          <img
            src={siteProfile.logoUrl || '/uploads/jmc-carmoto-logo.png'}
            alt={`${siteProfile.siteName || 'JMC CARMOTO'} Logo`}
            className="w-8 h-8 rounded-full object-cover border border-white/25 bg-white shrink-0"
          />
          <div className="min-w-0">
            <div className="font-anton text-[16px] tracking-wider uppercase leading-none truncate">
              {siteProfile.siteName || 'JMC CARMOTO'}
            </div>
            <div className="font-space text-[9px] font-bold text-primary-container tracking-[0.18em] uppercase mt-0.5">
              ADMIN PORTAL
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onExitToStorefront}
            className="min-h-[40px] px-2.5 py-1.5 bg-white hover:bg-primary-container text-[#111111] hover:text-white font-space text-[10px] font-extrabold uppercase tracking-wider transition-colors"
          >
            LIVE SITE ↗
          </button>
          <span className="w-2 h-2 rounded-full bg-emerald-500" title="System Online" />
        </div>
      </div>

      {/* MOBILE / TABLET SIDEBAR BACKDROP */}
      {sidebarOpen && (
        <div
          aria-hidden="true"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-black/65 lg:hidden"
        />
      )}

      {/* LEFT ARCHITECTURAL SIDEBAR MENU (SLIDE-OVER DRAWER ON MOBILE/TABLET, PERSISTENT ON DESKTOP) */}
      <aside
        id="admin-sidebar"
        aria-label="Admin Sidebar"
        className={`fixed inset-y-0 left-0 z-40 w-[270px] max-w-[82vw] h-[100dvh] bg-[#111111] text-white border-r border-[#27272A] flex flex-col justify-between overflow-y-auto transform transition-transform duration-200 ease-out lg:sticky lg:top-0 lg:self-start lg:w-[250px] lg:max-w-none lg:translate-x-0 lg:shrink-0 ${
          sidebarOpen ? 'translate-x-0 shadow-[8px_0_30px_rgba(0,0,0,0.55)]' : '-translate-x-full'
        }`}
      >
        <div>
          {/* Brand Header */}
          <div className="p-4 sm:p-5 border-b border-[#27272A] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={siteProfile.logoUrl || '/uploads/jmc-carmoto-logo.png'}
                alt={`${siteProfile.siteName || 'JMC CARMOTO'} Logo`}
                className="w-8 h-8 rounded-full object-cover border border-white/25 bg-white shrink-0"
              />
              <div className="min-w-0">
                <div className="font-anton text-[18px] tracking-wider uppercase leading-none truncate">
                  {siteProfile.siteName || 'JMC CARMOTO'}
                </div>
                <div className="font-space text-[9px] font-bold text-primary-container tracking-[0.18em] uppercase mt-0.5">
                  ADMIN PORTAL
                </div>
              </div>
            </div>
            <span className="hidden lg:inline-block w-2 h-2 rounded-full bg-emerald-500 shrink-0" title="System Online" />
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar menu"
              className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#18181B] hover:bg-primary-container text-white border border-[#27272A] font-space text-xs font-bold transition-colors shrink-0"
            >
              ✕
            </button>
          </div>

          {/* 5-Page Vertical Sidebar Menu (All Viewports) */}
          <nav
            aria-label="Admin Console Navigation"
            className="p-3 flex flex-col gap-1.5"
          >
            {adminNavItems.map((item) => {
              const isActive = activeAdminTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectAdminTab(item.id)}
                  className={`w-full min-h-[44px] px-3.5 py-3 flex items-center justify-between font-space text-[12px] font-bold uppercase tracking-wider border transition-colors ${
                    isActive
                      ? 'bg-primary-container text-white border-primary-container'
                      : 'bg-[#18181B] text-[#D4D4D8] border-[#27272A] hover:border-white/40 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="material-symbols-outlined text-[18px] shrink-0">
                      {item.icon}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </div>
                  <span className="font-space text-[10px] opacity-75 tabular-nums shrink-0">
                    {item.code}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Session & Storefront Controls (All Viewports inside Sidebar) */}
        <div className="p-3 border-t border-[#27272A] space-y-2 pb-safe">
          <div className="px-3 py-2 bg-[#18181B] border border-[#27272A] flex items-center justify-between gap-2">
            <span className="font-space text-[10px] font-bold text-[#A1A1AA] uppercase truncate">
              USER: {adminUser.username}
            </span>
            <span className="font-space text-[9px] font-bold bg-white/10 text-white px-1.5 py-0.5 uppercase shrink-0">
              {adminUser.role}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              setSidebarOpen(false);
              onExitToStorefront();
            }}
            className="w-full min-h-[44px] py-2.5 px-3 bg-white text-[#111111] hover:bg-primary-container hover:text-white font-space text-[11px] font-extrabold uppercase tracking-wider transition-colors flex items-center justify-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[15px]">storefront</span>
            <span>VIEW LIVE WEBSITE</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSidebarOpen(false);
              void handleLogout();
            }}
            className="w-full min-h-[44px] py-2 px-3 bg-[#18181B] hover:bg-[#27272A] text-[#A1A1AA] hover:text-white border border-[#27272A] font-space text-[11px] font-bold uppercase tracking-wider transition-colors"
          >
            SIGN OUT
          </button>
        </div>
      </aside>

      {/* RIGHT MAIN WORKSPACE */}
      <div className="flex-1 min-w-0 flex flex-col pb-safe">
        {/* Top Utility Bar */}
        <header className="bg-[#FFFFFF] border-b border-[#E5E7EB] px-3.5 sm:px-6 py-3 sm:py-3.5 flex flex-wrap items-center justify-between gap-2.5 sm:gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="font-anton text-[clamp(1.125rem,3.2vw,1.5rem)] uppercase tracking-wide text-[#111111] leading-none">
              {activeAdminTab === 'dashboard' && '01 // STOREFRONT OVERVIEW'}
              {activeAdminTab === 'products' && '02 // VEHICLE INVENTORY'}
              {activeAdminTab === 'slides' && '03 // HERO BANNERS & PROMOS'}
              {activeAdminTab === 'reels' && '04 // OFFICIAL SHORT REELS'}
              {activeAdminTab === 'profile' && '05 // WEBSITE PROFILE & BRANDING'}
              {activeAdminTab === 'sales' && '06 // SALE CAMPAIGNS'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            {statusBanner && (
              <span className="bg-emerald-600 text-white font-space text-[10px] sm:text-[11px] font-bold px-2.5 sm:px-3 py-1 uppercase tracking-wider break-words max-w-full">
                {statusBanner}
              </span>
            )}
            {errorBanner && (
              <span className="bg-primary-container text-white font-space text-[10px] sm:text-[11px] font-bold px-2.5 sm:px-3 py-1 uppercase tracking-wider break-words max-w-full">
                {errorBanner}
              </span>
            )}
            {activeAdminTab === 'sales' && (
              <div className="relative">
                <button
                  type="button"
                  title="How Sale Campaigns Protect Base Prices"
                  aria-expanded={showSalesInfoPopover}
                  onClick={() => setShowSalesInfoPopover((prev) => !prev)}
                  className={`min-h-[40px] w-10 flex items-center justify-center border transition-colors ${
                    showSalesInfoPopover
                      ? 'bg-[#111111] text-white border-[#111111]'
                      : 'bg-[#F4F4F5] hover:bg-[#111111] text-[#111111] hover:text-white border-[#D4D4D8]'
                  }`}
                >
                  <span className="material-symbols-outlined text-[19px]">info</span>
                </button>
                {showSalesInfoPopover && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-[#111111] text-white border-2 border-[#111111] shadow-[6px_6px_0px_#DC2626] p-4 z-40">
                    <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-[#27272A]">
                      <div className="flex items-center gap-1.5 font-space text-[10.5px] font-extrabold uppercase tracking-wider text-primary-container">
                        <span className="material-symbols-outlined text-[15px]">verified_user</span>
                        <span>BASE PRICES PROTECTED</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowSalesInfoPopover(false)}
                        className="text-[#A1A1AA] hover:text-white font-space text-[11px] font-bold"
                      >
                        ✕
                      </button>
                    </div>
                    <p className="font-hanken text-[12px] text-[#E4E4E7] leading-relaxed">
                      Sale campaigns never overwrite your product base prices. Toggle a campaign{' '}
                      <strong className="text-white">OFF</strong> or let its end date expire and all
                      units instantly revert to their original prices. Overlapping sales
                      automatically apply the single highest discount.
                    </p>
                  </div>
                )}
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                profileDirtyRef.current = false;
                heroStripDirtyRef.current = false;
                popupDirtyRef.current = false;
                void fetchAllAdminData({ showSkeleton: true });
                if (activeAdminTab === 'sales') void fetchSaleCampaigns();
              }}
              className="min-h-[40px] px-3 py-1.5 bg-[#F4F4F5] hover:bg-[#111111] text-[#111111] hover:text-white border border-[#D4D4D8] font-space text-[11px] font-bold uppercase tracking-wider transition-colors"
            >
              REFRESH ↻
            </button>
          </div>
        </header>

        {/* ==========================================
            PAGE 1: DASHBOARD (STOREFRONT OVERVIEW)
        =========================================== */}
        {activeAdminTab === 'dashboard' && loadingDashboard && <AdminDashboardSkeleton />}

        {activeAdminTab === 'dashboard' && !loadingDashboard && !dashboardData && (
          <div className="p-3.5 sm:p-5 lg:p-6">
            <div className="bg-[#FAFAFA] border border-dashed border-[#D4D4D8] py-14 px-6 flex flex-col items-center justify-center text-center">
              <span className="material-symbols-outlined text-[40px] text-[#A1A1AA] mb-2">
                monitoring
              </span>
              <p className="font-anton text-[22px] sm:text-[26px] uppercase tracking-wide text-[#111111] leading-none">
                NO DASHBOARD DATA AVAILABLE
              </p>
              <p className="font-hanken text-[13px] text-[#6B7280] mt-1.5 max-w-md">
                Storefront metrics and analytics have not loaded yet or the database is currently empty.
              </p>
              <button
                type="button"
                onClick={() => void fetchAllAdminData({ resources: ['dashboard', 'reels'], showSkeleton: true })}
                className="mt-4 min-h-[40px] px-4 py-2 bg-[#111111] hover:bg-primary-container text-white font-space text-[11px] font-extrabold uppercase tracking-wider transition-colors"
              >
                REFRESH DASHBOARD ↻
              </button>
            </div>
          </div>
        )}

        {activeAdminTab === 'dashboard' && !loadingDashboard && dashboardData && (
          <div className="p-3.5 sm:p-5 lg:p-6 space-y-4 sm:space-y-6">
            {/* Empty Storefront Quick-Start Banner when all catalog collections are 0 */}
            {dashboardData.metrics.totalProducts === 0 &&
              dashboardData.metrics.totalSlides === 0 &&
              reels.length === 0 && (
                <div className="bg-[#FAFAFA] border border-dashed border-[#D4D4D8] p-6 sm:p-8 flex flex-col items-center justify-center text-center">
                  <span className="material-symbols-outlined text-[38px] text-[#A1A1AA] mb-2">
                    storefront
                  </span>
                  <p className="font-anton text-[22px] sm:text-[26px] uppercase tracking-wide text-[#111111] leading-none">
                    NO STOREFRONT DATA YET
                  </p>
                  <p className="font-hanken text-[13px] text-[#6B7280] mt-1.5 max-w-lg">
                    Your showroom catalog, hero banners, and short reels are currently empty. Add your first records below to populate the live website.
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        handleSelectAdminTab('products');
                        openCreateProductModal();
                      }}
                      className="min-h-[40px] px-4 py-2 bg-primary-container hover:bg-[#111111] text-white font-space text-[10.5px] font-extrabold uppercase tracking-wider transition-colors"
                    >
                      + ADD FIRST VEHICLE
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectAdminTab('slides')}
                      className="min-h-[40px] px-4 py-2 bg-[#111111] hover:bg-primary-container text-white font-space text-[10.5px] font-bold uppercase tracking-wider transition-colors"
                    >
                      + ADD HERO BANNER
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectAdminTab('reels')}
                      className="min-h-[40px] px-4 py-2 bg-white hover:bg-[#111111] hover:text-white text-[#111111] border border-[#D4D4D8] font-space text-[10.5px] font-bold uppercase tracking-wider transition-colors"
                    >
                      + ADD SHORT REEL
                    </button>
                  </div>
                </div>
              )}

            {/* 4 Overview KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="bg-[#FFFFFF] border border-[#E5E7EB] p-3.5 sm:p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-space text-[9px] sm:text-[10px] font-bold text-[#6B7280] uppercase tracking-widest">
                      TOTAL VEHICLES
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSelectAdminTab('products')}
                      className="font-space text-[10px] font-bold text-primary-container uppercase hover:underline shrink-0"
                    >
                      MANAGE →
                    </button>
                  </div>
                  <div className="font-anton text-[clamp(1.5rem,4.5vw,2.25rem)] text-[#111111] leading-none mt-2 tabular-nums">
                    {dashboardData.metrics.totalProducts}
                  </div>
                </div>
                <RealtimeKpiLineGraph
                  data={vehiclesSeries}
                  strokeColor="#111111"
                  theme="light"
                  formatValue={(v) => `${Math.round(v).toLocaleString('en-US')} UNITS`}
                  ariaLabel="Total vehicles realtime trend"
                />
              </div>

              <div className="bg-[#FFFFFF] border border-[#E5E7EB] p-3.5 sm:p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-space text-[9px] sm:text-[10px] font-bold text-[#6B7280] uppercase tracking-widest">
                      ACTIVE HERO BANNERS
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSelectAdminTab('slides')}
                      className="font-space text-[10px] font-bold text-primary-container uppercase hover:underline shrink-0"
                    >
                      MANAGE →
                    </button>
                  </div>
                  <div className="font-anton text-[clamp(1.5rem,4.5vw,2.25rem)] text-[#111111] leading-none mt-2 tabular-nums">
                    {dashboardData.metrics.totalSlides}
                  </div>
                </div>
                <RealtimeKpiLineGraph
                  data={slidesSeries}
                  strokeColor="#111111"
                  theme="light"
                  formatValue={(v) => `${Math.round(v).toLocaleString('en-US')} SLIDES`}
                  ariaLabel="Active hero banners realtime trend"
                />
              </div>

              <div className="bg-[#FFFFFF] border border-[#E5E7EB] p-3.5 sm:p-5 flex flex-col justify-between">
                <div>
                  <span className="font-space text-[9px] sm:text-[10px] font-bold text-[#6B7280] uppercase tracking-widest block">
                    TOTAL CATALOG VALUATION
                  </span>
                  <div className="font-anton text-[clamp(1.25rem,4vw,2rem)] text-primary-container leading-none mt-2 tabular-nums break-all sm:break-normal">
                    ₱{dashboardData.metrics.totalInventoryValue.toLocaleString('en-US')}
                  </div>
                </div>
                <RealtimeKpiLineGraph
                  data={valuationSeries}
                  strokeColor="#DC2626"
                  theme="light"
                  formatValue={(v) => `₱${Math.round(v).toLocaleString('en-US')}`}
                  ariaLabel="Total catalog valuation realtime trend"
                />
              </div>

              <div className="bg-[#111111] text-white border border-[#27272A] p-3.5 sm:p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-space text-[9px] sm:text-[10px] font-bold text-primary-container uppercase tracking-widest">
                      PUBLISHED SHORT REELS
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSelectAdminTab('reels')}
                      className="font-space text-[10px] font-bold text-white uppercase hover:text-primary-container hover:underline shrink-0"
                    >
                      MANAGE →
                    </button>
                  </div>
                  <div className="font-anton text-[clamp(1.5rem,4.5vw,2.25rem)] text-white leading-none mt-2 tabular-nums">
                    {reels.length}
                  </div>
                </div>
                <RealtimeKpiLineGraph
                  data={reelsSeries}
                  strokeColor="#EF4444"
                  theme="dark"
                  formatValue={(v) => `${Math.round(v).toLocaleString('en-US')} REELS`}
                  ariaLabel="Published short reels realtime trend"
                />
              </div>
            </div>

            {/* Live Turso Cloud Database Analytics (100% Real Data from Turso LibSQL) */}
            {dashboardData.tursoAnalytics && (
              (() => {
                const ta = dashboardData.tursoAnalytics;
                const freeTierBytes = 9 * 1024 * 1024 * 1024; // 9 GB Turso Starter Free Tier
                const quotaPct = ta.dbSizeBytes > 0 ? (ta.dbSizeBytes / freeTierBytes) * 100 : 0;
                const maxTableRows = Math.max(1, ...ta.tables.map((t) => t.rows));
                return (
                  <div className="bg-[#FFFFFF] border border-[#E5E7EB] overflow-hidden">
                    {/* Dark Telemetry Header */}
                    <div className="bg-[#111111] text-white px-4 sm:px-5 py-3.5 border-b border-[#27272A] flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 font-space text-[9.5px] font-bold uppercase tracking-wider">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              ta.connected ? 'bg-emerald-400' : 'bg-red-400'
                            }`}
                          />
                          {ta.connected ? `LIVE • TLS • ${ta.latencyMs}ms` : 'OFFLINE'}
                        </span>
                        <span className="font-anton text-[18px] sm:text-[20px] uppercase tracking-wide leading-none">
                          TURSO CLOUD DATABASE ANALYTICS
                        </span>
                        {ta.region && (
                          <span className="font-space text-[9.5px] font-bold text-[#A1A1AA] uppercase tracking-wider">
                            REGION: {ta.region}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {ta.sqliteVersion && (
                          <span className="hidden sm:inline-block px-2 py-1 bg-white/10 font-space text-[9.5px] font-bold text-[#D4D4D8] uppercase tracking-wider">
                            LIBSQL / SQLITE {ta.sqliteVersion}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => void fetchAllAdminData()}
                          className="px-3 py-1.5 bg-primary-container hover:bg-white hover:text-[#111111] text-white font-space text-[10px] font-extrabold uppercase tracking-wider transition-colors inline-flex items-center gap-1"
                        >
                          <span className="material-symbols-outlined text-[14px]">refresh</span>
                          <span>REFRESH LIVE</span>
                        </button>
                      </div>
                    </div>

                    {ta.error ? (
                      <div className="p-4 bg-red-50 border-b border-red-200 font-space text-[11px] font-bold text-red-700">
                        ⚠ {ta.error}
                      </div>
                    ) : (
                      <div className="p-4 sm:p-5 space-y-5">
                        {/* 4 Live Cloud Storage & Payload KPI Cards */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                          {(() => {
                            const ringRadius = 31;
                            const ringCircumference = 2 * Math.PI * ringRadius;
                            const visualPct =
                              ta.dbSizeBytes > 0 ? Math.max(2, Math.min(100, quotaPct)) : 0;
                            const dashOffset =
                              ringCircumference - (visualPct / 100) * ringCircumference;
                            const ringColor =
                              quotaPct >= 80
                                ? '#DC2626'
                                : quotaPct >= 50
                                  ? '#D97706'
                                  : '#059669';
                            return (
                              <div className="bg-[#FAFAFA] border border-[#E5E7EB] p-3.5 flex flex-col justify-between">
                                <div className="flex items-center justify-between gap-2.5">
                                  <div className="min-w-0">
                                    <span className="font-space text-[9.5px] font-bold text-[#6B7280] uppercase tracking-widest block">
                                      CLOUD STORAGE USED
                                    </span>
                                    <div className="font-anton text-[26px] text-[#111111] leading-none mt-1.5 tabular-nums">
                                      {formatBytesReadable(ta.dbSizeBytes)}
                                    </div>
                                    <div className="font-space text-[9.5px] text-[#52525B] mt-1 tabular-nums">
                                      {ta.pageCount.toLocaleString('en-US')} pages ×{' '}
                                      {ta.pageSize.toLocaleString('en-US')} B
                                    </div>
                                  </div>

                                  {/* Circular Quota Ring Graph */}
                                  <div
                                    className="relative w-[76px] h-[76px] shrink-0 flex items-center justify-center"
                                    title={`${quotaPct < 0.01 && ta.dbSizeBytes > 0 ? '<0.01%' : `${quotaPct.toFixed(2)}%`} of 9 GB Free Quota`}
                                  >
                                    <svg
                                      viewBox="0 0 76 76"
                                      className="w-full h-full -rotate-90"
                                      role="img"
                                      aria-label={`Cloud storage used: ${
                                        ta.dbSizeBytes === 0
                                          ? '0%'
                                          : quotaPct < 0.01
                                            ? 'less than 0.01%'
                                            : `${quotaPct.toFixed(2)}%`
                                      }`}
                                    >
                                      <circle
                                        cx="38"
                                        cy="38"
                                        r={ringRadius}
                                        fill="none"
                                        stroke="#E5E7EB"
                                        strokeWidth="6.5"
                                      />
                                      <circle
                                        cx="38"
                                        cy="38"
                                        r={ringRadius}
                                        fill="none"
                                        stroke={ringColor}
                                        strokeWidth="6.5"
                                        strokeLinecap="round"
                                        strokeDasharray={ringCircumference}
                                        strokeDashoffset={dashOffset}
                                      />
                                    </svg>
                                    <span className="absolute font-space text-[10.5px] font-extrabold text-[#111111] tabular-nums leading-none">
                                      {ta.dbSizeBytes === 0
                                        ? '0%'
                                        : quotaPct < 0.01
                                          ? '<.01%'
                                          : `${quotaPct.toFixed(1)}%`}
                                    </span>
                                  </div>
                                </div>

                                <div className="mt-2 pt-2 border-t border-[#E5E7EB] flex items-center justify-between font-space text-[9px] font-bold uppercase text-[#6B7280] tabular-nums">
                                  <span>9 GB FREE QUOTA</span>
                                  <span className="text-emerald-700">
                                    {ta.dbSizeBytes === 0
                                      ? '0% USED'
                                      : quotaPct < 0.01
                                        ? '<0.01% USED'
                                        : `${quotaPct.toFixed(2)}% USED`}
                                  </span>
                                </div>
                              </div>
                            );
                          })()}

                          <div className="bg-[#FAFAFA] border border-[#E5E7EB] p-3.5 flex flex-col justify-between">
                            <div>
                              <span className="font-space text-[9.5px] font-bold text-[#6B7280] uppercase tracking-widest block">
                                TOTAL CLOUD RECORDS
                              </span>
                              <div className="font-anton text-[26px] text-[#111111] leading-none mt-1.5 tabular-nums">
                                {ta.totalRows.toLocaleString('en-US')}
                              </div>
                              <div className="font-space text-[9.5px] text-[#52525B] mt-1 uppercase">
                                ACROSS {ta.tables.length} LIVE TABLES
                              </div>
                            </div>
                            <div className="mt-3 pt-2 border-t border-[#E5E7EB] font-space text-[9.5px] text-[#52525B] truncate">
                              HOST: <span className="font-bold text-[#111111]">{ta.host}</span>
                            </div>
                          </div>

                          <div className="bg-[#FAFAFA] border border-[#E5E7EB] p-3.5 flex flex-col justify-between">
                            <div>
                              <span className="font-space text-[9.5px] font-bold text-[#6B7280] uppercase tracking-widest block">
                                PRODUCTS TEXT PAYLOAD
                              </span>
                              <div className="font-anton text-[26px] text-primary-container leading-none mt-1.5 tabular-nums">
                                {formatBytesReadable(ta.productsPayloadBytes)}
                              </div>
                              <div className="font-space text-[9.5px] text-[#52525B] mt-1 tabular-nums">
                                AVG{' '}
                                {dashboardData.metrics.totalProducts > 0
                                  ? formatBytesReadable(
                                      Math.round(
                                        ta.productsPayloadBytes /
                                          dashboardData.metrics.totalProducts
                                      )
                                    )
                                  : '0 B'}{' '}
                                / VEHICLE
                              </div>
                            </div>
                            <div className="mt-3 pt-2 border-t border-[#E5E7EB] font-space text-[9.5px] font-bold uppercase text-emerald-700">
                              ✓ {ta.base64BlobProducts === 0 ? '0 BASE64 BLOBS (OPTIMIZED)' : `${ta.base64BlobProducts} BASE64 BLOBS`}
                            </div>
                          </div>

                          <div className="bg-[#FAFAFA] border border-[#E5E7EB] p-3.5 flex flex-col justify-between">
                            <div>
                              <span className="font-space text-[9.5px] font-bold text-[#6B7280] uppercase tracking-widest block">
                                IMAGE LINK ARCHITECTURE
                              </span>
                              <div className="mt-2 space-y-1.5 font-space text-[10.5px]">
                                <div className="flex items-center justify-between">
                                  <span className="text-[#52525B] uppercase">FB LINK-ONLY</span>
                                  <strong className="text-[#111111] tabular-nums">
                                    {ta.fbLinkProducts} UNITS
                                  </strong>
                                </div>
                                <div className="flex items-center justify-between">
                                  <span className="text-[#52525B] uppercase">STATIC /UPLOADS/</span>
                                  <strong className="text-[#111111] tabular-nums">
                                    {ta.uploadPathProducts} UNITS
                                  </strong>
                                </div>
                                <div className="flex items-center justify-between">
                                  <span className="text-[#52525B] uppercase">RAW DB BLOBS</span>
                                  <strong className="text-emerald-700 tabular-nums">
                                    {ta.base64BlobProducts}
                                  </strong>
                                </div>
                              </div>
                            </div>
                            <div className="mt-2 pt-2 border-t border-[#E5E7EB] font-space text-[9px] text-[#71717A] uppercase tabular-nums">
                              MEASURED: {formatAdminDateTime(ta.measuredAt)}
                            </div>
                          </div>
                        </div>

                        {/* Live Per-Table Row Distribution */}
                        <div className="border-t border-[#E5E7EB] pt-4">
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                            <span className="font-space text-[10.5px] font-extrabold uppercase tracking-wider text-[#111111]">
                              LIVE TURSO TABLE DISTRIBUTION ({ta.tables.length} TABLES)
                            </span>
                            <span className="font-space text-[9.5px] font-bold text-[#6B7280] uppercase tabular-nums">
                              {ta.lastSyncAt
                                ? `LAST SYNC: ${formatAdminDateTime(ta.lastSyncAt)}`
                                : 'REAL-TIME CLOUD QUERY'}
                            </span>
                          </div>
                          {ta.tables.length === 0 ? (
                            <div className="py-8 px-4 bg-[#FAFAFA] border border-dashed border-[#D4D4D8] flex flex-col items-center justify-center text-center">
                              <span className="material-symbols-outlined text-[30px] text-[#A1A1AA] mb-1.5">
                                database
                              </span>
                              <p className="font-anton text-[18px] uppercase tracking-wide text-[#111111] leading-none">
                                NO CLOUD TABLES AVAILABLE
                              </p>
                              <p className="font-hanken text-[12px] text-[#6B7280] mt-1">
                                Table row distribution will appear here once Turso reports live tables.
                              </p>
                            </div>
                          ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                            {ta.tables.map((tbl) => {
                              const barPct = Math.round((tbl.rows / maxTableRows) * 100);
                              return (
                                <div
                                  key={tbl.name}
                                  className="bg-[#F9FAFB] border border-[#E5E7EB] px-3 py-2.5"
                                >
                                  <div className="flex items-center justify-between gap-2 font-space text-[10.5px]">
                                    <span className="font-bold text-[#111111] uppercase truncate">
                                      {tbl.name}
                                    </span>
                                    <span className="font-extrabold text-primary-container tabular-nums shrink-0">
                                      {tbl.rows.toLocaleString('en-US')}
                                    </span>
                                  </div>
                                  <div className="w-full h-1.5 bg-[#E5E7EB] mt-2 overflow-hidden">
                                    <div
                                      className="h-full bg-[#111111]"
                                      style={{ width: `${Math.max(tbl.rows > 0 ? 6 : 0, barPct)}%` }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()
            )}

            {/* Category & Brand Breakdown Tables */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
              {/* Category Breakdown */}
              <div className="bg-[#FFFFFF] border border-[#E5E7EB]">
                <div className="px-4 sm:px-5 py-3.5 border-b border-[#E5E7EB] flex items-center justify-between gap-2">
                  <span className="font-space font-extrabold text-[12px] uppercase tracking-wider">
                    INVENTORY BY CATEGORY
                  </span>
                  <span className="font-space text-[10px] text-[#6B7280] uppercase">
                    CATALOG DISTRIBUTION
                  </span>
                </div>
                {dashboardData.categoryBreakdown.length === 0 ? (
                  <div className="p-4 sm:p-5">
                    <div className="py-8 px-4 bg-[#FAFAFA] border border-dashed border-[#D4D4D8] flex flex-col items-center justify-center text-center">
                      <span className="material-symbols-outlined text-[32px] text-[#A1A1AA] mb-1.5">
                        category
                      </span>
                      <p className="font-anton text-[18px] uppercase tracking-wide text-[#111111] leading-none">
                        NO CATEGORY DATA AVAILABLE
                      </p>
                      <p className="font-hanken text-[12.5px] text-[#6B7280] mt-1">
                        Category counts and valuation will appear once vehicles are added.
                      </p>
                      <button
                        type="button"
                        onClick={() => handleSelectAdminTab('products')}
                        className="mt-3 min-h-[36px] px-3.5 py-1.5 bg-[#111111] hover:bg-primary-container text-white font-space text-[10px] font-bold uppercase tracking-wider transition-colors"
                      >
                        GO TO INVENTORY →
                      </button>
                    </div>
                  </div>
                ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB] font-space text-[10px] font-bold text-[#6B7280] uppercase">
                        <th className="py-2.5 px-3 sm:px-4">CATEGORY KEY</th>
                        <th className="py-2.5 px-3 sm:px-4 text-right">UNITS</th>
                        <th className="py-2.5 px-3 sm:px-4 text-right">SUM PRICE (₱)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB] font-space text-[11px] sm:text-[12px]">
                      {dashboardData.categoryBreakdown.map((row) => (
                        <tr key={row.categoryKey} className="hover:bg-[#F9FAFB]">
                          <td className="py-2.5 px-3 sm:px-4 font-bold uppercase">{row.categoryKey}</td>
                          <td className="py-2.5 px-3 sm:px-4 text-right tabular-nums">{row.count}</td>
                          <td className="py-2.5 px-3 sm:px-4 text-right font-bold tabular-nums">
                            ₱{row.totalValue.toLocaleString('en-US')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                )}
              </div>

              {/* Brand Breakdown */}
              <div className="bg-[#FFFFFF] border border-[#E5E7EB]">
                <div className="px-4 sm:px-5 py-3.5 border-b border-[#E5E7EB] flex items-center justify-between gap-2">
                  <span className="font-space font-extrabold text-[12px] uppercase tracking-wider">
                    INVENTORY BY BRAND
                  </span>
                  <span className="font-space text-[10px] text-[#6B7280] uppercase">
                    BRAND DISTRIBUTION
                  </span>
                </div>
                {dashboardData.brandBreakdown.length === 0 ? (
                  <div className="p-4 sm:p-5">
                    <div className="py-8 px-4 bg-[#FAFAFA] border border-dashed border-[#D4D4D8] flex flex-col items-center justify-center text-center">
                      <span className="material-symbols-outlined text-[32px] text-[#A1A1AA] mb-1.5">
                        directions_car
                      </span>
                      <p className="font-anton text-[18px] uppercase tracking-wide text-[#111111] leading-none">
                        NO BRAND DATA AVAILABLE
                      </p>
                      <p className="font-hanken text-[12.5px] text-[#6B7280] mt-1">
                        Brand distribution and inventory totals will appear once vehicles are added.
                      </p>
                      <button
                        type="button"
                        onClick={() => handleSelectAdminTab('products')}
                        className="mt-3 min-h-[36px] px-3.5 py-1.5 bg-[#111111] hover:bg-primary-container text-white font-space text-[10px] font-bold uppercase tracking-wider transition-colors"
                      >
                        GO TO INVENTORY →
                      </button>
                    </div>
                  </div>
                ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB] font-space text-[10px] font-bold text-[#6B7280] uppercase">
                        <th className="py-2.5 px-3 sm:px-4">BRAND</th>
                        <th className="py-2.5 px-3 sm:px-4 text-right">UNITS</th>
                        <th className="py-2.5 px-3 sm:px-4 text-right">SUM PRICE (₱)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB] font-space text-[11px] sm:text-[12px]">
                      {dashboardData.brandBreakdown.map((row) => (
                        <tr key={row.brand} className="hover:bg-[#F9FAFB]">
                          <td className="py-2.5 px-3 sm:px-4 font-bold uppercase">{row.brand}</td>
                          <td className="py-2.5 px-3 sm:px-4 text-right tabular-nums">{row.count}</td>
                          <td className="py-2.5 px-3 sm:px-4 text-right font-bold tabular-nums">
                            ₱{row.totalValue.toLocaleString('en-US')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                )}
              </div>
            </div>

            {/* Recent Activity Log (Cards on Mobile, Table on Tablet/Desktop) */}
            <div className="bg-[#FFFFFF] border border-[#E5E7EB]">
              <div className="px-4 sm:px-5 py-3.5 border-b border-[#E5E7EB] flex items-center justify-between gap-2">
                <span className="font-space font-extrabold text-[12px] uppercase tracking-wider">
                  RECENT ACTIVITY LOG
                </span>
                <span className="font-space text-[10px] text-[#6B7280] uppercase tabular-nums">
                  {dashboardData.recentAudits.length} ENTRIES
                </span>
              </div>

              {dashboardData.recentAudits.length === 0 ? (
                <div className="p-4 sm:p-5">
                  <div className="py-10 px-4 bg-[#FAFAFA] border border-dashed border-[#D4D4D8] flex flex-col items-center justify-center text-center">
                    <span className="material-symbols-outlined text-[34px] text-[#A1A1AA] mb-1.5">
                      history
                    </span>
                    <p className="font-anton text-[19px] uppercase tracking-wide text-[#111111] leading-none">
                      NO ACTIVITY LOGS YET
                    </p>
                    <p className="font-hanken text-[12.5px] text-[#6B7280] mt-1 max-w-md">
                      Admin actions, vehicle updates, and storefront sync events will appear here once recorded.
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  {/* Mobile Stacked Activity Cards */}
                  <div className="md:hidden divide-y divide-[#E5E7EB]">
                    {dashboardData.recentAudits.map((log) => (
                      <div key={log.id} className="p-3.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="px-2 py-0.5 bg-[#111111] text-white font-space text-[9px] font-bold uppercase shrink-0">
                              {log.action}
                            </span>
                            <span className="font-space text-[10px] text-[#6B7280] tabular-nums">
                              #{log.id}
                            </span>
                          </div>
                          <span className="font-space text-[10px] tabular-nums text-[#6B7280] shrink-0">
                            {new Date(log.createdAt).toLocaleTimeString()}
                          </span>
                        </div>
                        <p className="font-hanken text-[12px] text-[#111111] leading-snug">
                          {log.summary.replace(/\s+into\s+sqlite/gi, '').replace(/sqlite\s+/gi, '')}
                        </p>
                        <div className="flex items-center justify-between font-space text-[10px] text-[#52525B] uppercase">
                          <span className="font-bold">{log.actor}</span>
                          <span>{log.targetType}</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Tablet / Desktop Activity Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB] font-space text-[10px] font-bold text-[#6B7280] uppercase">
                          <th className="py-2.5 px-4">ID</th>
                          <th className="py-2.5 px-4">ACTOR</th>
                          <th className="py-2.5 px-4">ACTION</th>
                          <th className="py-2.5 px-4">SECTION</th>
                          <th className="py-2.5 px-4">SUMMARY</th>
                          <th className="py-2.5 px-4 text-right">TIMESTAMP</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E7EB] font-space text-[11px]">
                        {dashboardData.recentAudits.map((log) => (
                          <tr key={log.id} className="hover:bg-[#F9FAFB]">
                            <td className="py-2 px-4 tabular-nums text-[#6B7280]">#{log.id}</td>
                            <td className="py-2 px-4 font-bold uppercase">{log.actor}</td>
                            <td className="py-2 px-4">
                              <span className="px-2 py-0.5 bg-[#111111] text-white text-[10px] font-bold uppercase">
                                {log.action}
                              </span>
                            </td>
                            <td className="py-2 px-4 text-[#52525B]">{log.targetType}</td>
                            <td className="py-2 px-4 font-hanken text-[12px] text-[#111111]">
                              {log.summary.replace(/\s+into\s+sqlite/gi, '').replace(/sqlite\s+/gi, '')}
                            </td>
                            <td className="py-2 px-4 text-right tabular-nums text-[#6B7280]">
                              {new Date(log.createdAt).toLocaleTimeString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* ==========================================
            PAGE 2: PRODUCTS CRUD (SQLITE)
        =========================================== */}
        {activeAdminTab === 'products' && (
          <div className="p-3.5 sm:p-5 lg:p-6 space-y-4 sm:space-y-5">
            {/* Top Controls Bar (Compact 1-Line Search + Icon Dropdown Filters) */}
            <div className="bg-[#FFFFFF] border border-[#E5E7EB] p-3.5 sm:p-4 space-y-2.5">
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                {/* Search Input */}
                <div className="relative flex-1 min-w-[180px]">
                  <span className="material-symbols-outlined text-[16px] text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                    search
                  </span>
                  <input
                    type="text"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="Search SKU, Brand, Model..."
                    className="w-full h-10 pl-9 pr-7 bg-[#F9FAFB] border border-[#D4D4D8] font-space text-[12px] text-[#111111] focus:outline-none focus:border-[#111111]"
                  />
                  {productSearch && (
                    <button
                      type="button"
                      onClick={() => setProductSearch('')}
                      aria-label="Clear product search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-[#111111] font-space text-[11px] font-bold"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {/* Category + New Arrivals Icon Dropdown */}
                <div className="relative shrink-0">
                  <button
                    type="button"
                    title="Filter by Category & New Arrivals"
                    aria-label="Filter by Category and New Arrivals"
                    onClick={() =>
                      setOpenInventoryMenu((prev) => (prev === 'category' ? null : 'category'))
                    }
                    className={`relative h-10 w-10 flex items-center justify-center border transition-colors ${
                      productCatFilter !== 'all' ||
                      onlyNewArrivalsFilter ||
                      openInventoryMenu === 'category'
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : 'bg-[#F9FAFB] text-[#111111] border-[#D4D4D8] hover:border-[#111111]'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[19px]">category</span>
                    {(productCatFilter !== 'all' || onlyNewArrivalsFilter) && (
                      <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-primary-container border border-white" />
                    )}
                  </button>
                  {openInventoryMenu === 'category' && (
                    <div className="absolute right-0 mt-1.5 w-60 bg-white border-2 border-[#111111] shadow-lg z-30 py-1">
                      <div className="px-3 py-1.5 font-space text-[9px] font-extrabold uppercase tracking-wider text-[#71717A] border-b border-[#E5E7EB]">
                        CATEGORIES &amp; FEATURED
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setOnlyNewArrivalsFilter((prev) => !prev);
                          setOpenInventoryMenu(null);
                        }}
                        className={`w-full px-3 py-2 text-left font-space text-[11px] flex items-center justify-between border-b border-[#F4F4F5] ${
                          onlyNewArrivalsFilter
                            ? 'bg-primary-container text-white font-extrabold'
                            : 'text-[#111111] hover:bg-[#F4F4F5] font-bold'
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-[14px]">new_releases</span>
                          <span>
                            NEW ARRIVALS {!loadingProducts ? `(${newArrivalsCount})` : ''}
                          </span>
                        </span>
                        {onlyNewArrivalsFilter && <span>✓</span>}
                      </button>
                      {productCategoryFilterOptions.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            setProductCatFilter(opt.value);
                            setOpenInventoryMenu(null);
                          }}
                          className={`w-full px-3 py-2 text-left font-space text-[11px] flex items-center justify-between ${
                            productCatFilter === opt.value
                              ? 'bg-[#111111] text-white font-bold'
                              : 'text-[#111111] hover:bg-[#F4F4F5]'
                          }`}
                        >
                          <span className="truncate">{opt.label}</span>
                          {productCatFilter === opt.value && <span>✓</span>}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Sort Icon Dropdown */}
                <div className="relative shrink-0">
                  <button
                    type="button"
                    title="Sort Inventory"
                    aria-label="Sort inventory"
                    onClick={() =>
                      setOpenInventoryMenu((prev) => (prev === 'sort' ? null : 'sort'))
                    }
                    className={`relative h-10 w-10 flex items-center justify-center border transition-colors ${
                      productSortBy !== 'newest' || openInventoryMenu === 'sort'
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : 'bg-[#F9FAFB] text-[#111111] border-[#D4D4D8] hover:border-[#111111]'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[19px]">swap_vert</span>
                    {productSortBy !== 'newest' && (
                      <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-primary-container border border-white" />
                    )}
                  </button>
                  {openInventoryMenu === 'sort' && (
                    <div className="absolute right-0 mt-1.5 w-56 bg-white border-2 border-[#111111] shadow-lg z-30 py-1">
                      <div className="px-3 py-1.5 font-space text-[9px] font-extrabold uppercase tracking-wider text-[#71717A] border-b border-[#E5E7EB]">
                        SORT PRODUCTS BY
                      </div>
                      {productSortOptions.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            setProductSortBy(
                              opt.value as
                                | 'newest'
                                | 'oldest'
                                | 'price-asc'
                                | 'price-desc'
                                | 'name-asc'
                                | 'name-desc'
                            );
                            setOpenInventoryMenu(null);
                          }}
                          className={`w-full px-3 py-2 text-left font-space text-[11px] flex items-center justify-between ${
                            productSortBy === opt.value
                              ? 'bg-[#111111] text-white font-bold'
                              : 'text-[#111111] hover:bg-[#F4F4F5]'
                          }`}
                        >
                          <span className="truncate">{opt.label}</span>
                          {productSortBy === opt.value && <span>✓</span>}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* New Arrival Auto-Expire Icon Button */}
                <button
                  type="button"
                  onClick={() => {
                    setOpenInventoryMenu(null);
                    setNewArrivalExpiryDraft(Number(siteProfile.newArrivalExpiryDays || 0));
                    setNewArrivalSettingsOpen(true);
                  }}
                  title={`New Arrival Auto-Expiration (${
                    Number(siteProfile.newArrivalExpiryDays || 0) > 0
                      ? `${siteProfile.newArrivalExpiryDays} Days`
                      : 'OFF'
                  })`}
                  className={`relative h-10 px-2.5 border font-space text-[10px] font-bold uppercase tracking-wider transition-colors shrink-0 flex items-center justify-center gap-1.5 whitespace-nowrap ${
                    Number(siteProfile.newArrivalExpiryDays || 0) > 0
                      ? 'bg-[#111111] text-white border-[#111111] hover:bg-primary-container hover:border-primary-container'
                      : 'bg-[#F9FAFB] text-[#111111] border-[#D4D4D8] hover:border-[#111111]'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]">auto_mode</span>
                  {Number(siteProfile.newArrivalExpiryDays || 0) > 0 && (
                    <span>{siteProfile.newArrivalExpiryDays}D</span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={openCreateProductModal}
                  className="h-10 px-4 2xl:px-5 bg-primary-container hover:bg-[#111111] text-white font-space text-[11px] font-extrabold uppercase tracking-wider transition-colors shrink-0 whitespace-nowrap"
                >
                  + ADD PRODUCT
                </button>
              </div>

              {/* Active Filter Chips */}
              {(productCatFilter !== 'all' ||
                onlyNewArrivalsFilter ||
                productSortBy !== 'newest') && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {onlyNewArrivalsFilter && (
                    <button
                      type="button"
                      onClick={() => setOnlyNewArrivalsFilter(false)}
                      className="px-2 py-0.5 bg-primary-container text-white font-space text-[9.5px] font-bold uppercase flex items-center gap-1"
                    >
                      <span>★ NEW ARRIVALS</span>
                      <span>✕</span>
                    </button>
                  )}
                  {productCatFilter !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setProductCatFilter('all')}
                      className="px-2 py-0.5 bg-[#111111] text-white font-space text-[9.5px] font-bold uppercase flex items-center gap-1"
                    >
                      <span>
                        {productCategoryFilterOptions.find((o) => o.value === productCatFilter)
                          ?.label || productCatFilter}
                      </span>
                      <span>✕</span>
                    </button>
                  )}
                  {productSortBy !== 'newest' && (
                    <button
                      type="button"
                      onClick={() => setProductSortBy('newest')}
                      className="px-2 py-0.5 bg-[#111111] text-white font-space text-[9.5px] font-bold uppercase flex items-center gap-1"
                    >
                      <span>
                        SORT:{' '}
                        {productSortOptions.find((o) => o.value === productSortBy)?.label ||
                          productSortBy}
                      </span>
                      <span>✕</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {loadingProducts ? (
              <AdminInventorySkeleton rows={7} />
            ) : filteredProducts.length === 0 ? (
              <div className="bg-[#FFFFFF] border border-[#E5E7EB] p-8 sm:p-10 text-center space-y-3">
                <span className="material-symbols-outlined text-[36px] text-[#A1A1AA]">
                  inventory_2
                </span>
                <div className="font-anton text-[20px] uppercase text-[#111111] tracking-wide">
                  NO MATCHING VEHICLES FOUND
                </div>
                <p className="font-hanken text-[13px] text-[#52525B] max-w-md mx-auto">
                  No inventory units match your current search or filter criteria.
                </p>
                {(productSearch || productCatFilter !== 'all' || onlyNewArrivalsFilter) && (
                  <button
                    type="button"
                    onClick={() => {
                      setProductSearch('');
                      setProductCatFilter('all');
                      setOnlyNewArrivalsFilter(false);
                    }}
                    className="min-h-[40px] px-4 py-2 bg-[#111111] hover:bg-primary-container text-white font-space text-[11px] font-bold uppercase tracking-wider transition-colors"
                  >
                    RESET FILTERS
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Mobile & Tablet Product Card Grid (< 1024px) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:hidden gap-3">
                  {filteredProducts.map((item) => (
                    <div
                      key={item.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => openViewProductModal(item)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          openViewProductModal(item);
                        }
                      }}
                      className={`bg-[#FFFFFF] border hover:border-[#111111] p-3.5 flex flex-col justify-between gap-3 cursor-pointer transition-colors text-left focus:outline-none focus:ring-2 focus:ring-[#111111] ${
                        selectedInventoryIds.includes(item.id)
                          ? 'border-primary-container bg-red-50/40'
                          : 'border-[#E5E7EB]'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className="pt-1 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            aria-label={`Select ${item.name} for sale campaign`}
                            checked={selectedInventoryIds.includes(item.id)}
                            onChange={() => toggleInventorySelection(item.id)}
                            className="w-4 h-4 accent-[#DC2626] cursor-pointer"
                          />
                        </div>
                        <div className="w-16 h-14 bg-white border border-[#E5E7EB] p-1 flex items-center justify-center shrink-0">
                          <img
                            src={item.image}
                            alt={item.name}
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-space font-bold text-[12px] text-[#111111] uppercase truncate">
                              {item.brand}
                            </span>
                            {item.activeSale ? (
                              <div className="text-right shrink-0">
                                <span className="block font-space text-[10px] font-bold text-[#71717A] line-through tabular-nums leading-none">
                                  {item.originalPrice || item.price}
                                </span>
                                <span className="font-space font-extrabold text-[13px] text-primary-container tabular-nums whitespace-nowrap">
                                  {item.price}
                                </span>
                              </div>
                            ) : (
                              <span className="font-space font-extrabold text-[13px] text-primary-container tabular-nums shrink-0 whitespace-nowrap">
                                {item.price}
                              </span>
                            )}
                          </div>
                          <div className="font-hanken text-[13px] text-[#111111] line-clamp-2 leading-snug mt-0.5">
                            {item.name}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1.5 font-space text-[10px]">
                            <span className="font-bold text-[#52525B] tabular-nums">{item.sku}</span>
                            <span className="px-1.5 py-0.5 bg-[#F4F4F5] border border-[#D4D4D8] font-bold uppercase whitespace-nowrap">
                              {item.categoryKey}
                            </span>
                            <button
                              type="button"
                              disabled={togglingNewArrivalId === item.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleToggleNewArrival(item);
                              }}
                              className={`px-1.5 py-0.5 border font-bold uppercase whitespace-nowrap transition-colors ${
                                item.isNewArrival !== false
                                  ? 'bg-primary-container text-white border-primary-container'
                                  : 'bg-white text-[#71717A] border-[#D4D4D8]'
                              }`}
                            >
                              {item.isNewArrival !== false ? '★ NEW ARRIVAL' : 'STANDARD'}
                            </button>
                          </div>
                          {item.engineSpec && (
                            <div className="font-hanken text-[11px] text-[#52525B] truncate mt-1">
                              {item.engineSpec}
                            </div>
                          )}
                          <div className="flex flex-wrap items-center gap-1.5 mt-1.5 font-space text-[10px] tabular-nums">
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-red-50 border border-red-200 text-primary-container font-extrabold">
                              <span className="material-symbols-filled text-[12px]">favorite</span>
                              <span>{item.favoriteCount ?? 0}</span>
                            </span>
                            <span className="px-1.5 py-0.5 bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold uppercase">
                              {item.userFavoriteCount ?? 0} Users
                            </span>
                            <span className="px-1.5 py-0.5 bg-[#F4F4F5] border border-[#D4D4D8] text-[#52525B] font-bold uppercase">
                              {item.guestFavoriteCount ?? 0} Guests
                            </span>
                          </div>
                          {(item.createdAt || item.updatedAt) && (
                            <div className="font-space text-[9.5px] font-bold text-[#71717A] uppercase tracking-wider mt-1.5 flex items-center gap-1 tabular-nums">
                              <span className="material-symbols-outlined text-[12px] text-primary-container shrink-0">
                                schedule
                              </span>
                              <span className="truncate">
                                UPLOADED: {formatAdminDateTime(item.createdAt || item.updatedAt)}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#F4F4F5]">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditProductModal(item);
                          }}
                          className="min-h-[44px] px-3 py-2 bg-[#111111] hover:bg-primary-container text-white font-space text-[11px] font-bold uppercase transition-colors"
                        >
                          EDIT
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteProduct(item);
                          }}
                          className="min-h-[44px] px-3 py-2 bg-[#F4F4F5] hover:bg-primary-container text-[#111111] hover:text-white border border-[#D4D4D8] font-space text-[11px] font-bold uppercase transition-colors"
                        >
                          DELETE
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop SQLite Products Table (>= 1024px) */}
                <div className="hidden lg:block bg-[#FFFFFF] border border-[#E5E7EB] overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB] font-space text-[10px] font-bold text-[#6B7280] uppercase whitespace-nowrap">
                        <th className="py-3 pl-3 pr-1 w-9">
                          <input
                            type="checkbox"
                            aria-label="Select all visible products"
                            checked={
                              filteredProducts.length > 0 &&
                              filteredProducts.every((p) => selectedInventoryIds.includes(p.id))
                            }
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedInventoryIds((prev) =>
                                  Array.from(new Set([...prev, ...filteredProducts.map((p) => p.id)]))
                                );
                              } else {
                                const visibleIds = new Set(filteredProducts.map((p) => p.id));
                                setSelectedInventoryIds((prev) =>
                                  prev.filter((id) => !visibleIds.has(id))
                                );
                              }
                            }}
                            className="w-4 h-4 accent-[#DC2626] cursor-pointer"
                          />
                        </th>
                        <th className="py-3 px-2 xl:px-3 2xl:px-4">IMAGE</th>
                        <th className="hidden 2xl:table-cell py-3 px-2 xl:px-3 2xl:px-4">SKU</th>
                        <th className="py-3 px-2 xl:px-3 2xl:px-4">BRAND / MODEL</th>
                        <th className="py-3 px-2 xl:px-3 2xl:px-4">CATEGORY</th>
                        <th className="py-3 px-2 xl:px-3 2xl:px-4">NEW ARRIVAL</th>
                        <th className="py-3 px-2 xl:px-3 2xl:px-4">HEARTS</th>
                        <th className="hidden 2xl:table-cell py-3 px-2 xl:px-3 2xl:px-4">SPEC</th>
                        <th className="hidden xl:table-cell py-3 px-2 xl:px-3 2xl:px-4">UPLOADED</th>
                        <th className="py-3 px-2 xl:px-3 2xl:px-4 text-right">PRICE (₱)</th>
                        <th className="py-3 px-2 xl:px-3 2xl:px-4 text-right">ACTIONS</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB] font-space text-[12px]">
                      {filteredProducts.map((item) => (
                        <tr
                          key={item.id}
                          tabIndex={0}
                          onClick={() => openViewProductModal(item)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              openViewProductModal(item);
                            }
                          }}
                          title="Click to view full vehicle information"
                          className={`hover:bg-[#F4F4F5] cursor-pointer transition-colors focus:outline-none focus:bg-[#F4F4F5] ${
                            selectedInventoryIds.includes(item.id) ? 'bg-red-50/60' : ''
                          }`}
                        >
                          <td
                            className="py-2.5 pl-3 pr-1 w-9"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="checkbox"
                              aria-label={`Select ${item.name} for sale campaign`}
                              checked={selectedInventoryIds.includes(item.id)}
                              onChange={() => toggleInventorySelection(item.id)}
                              className="w-4 h-4 accent-[#DC2626] cursor-pointer"
                            />
                          </td>
                          <td className="py-2.5 px-2 xl:px-3 2xl:px-4">
                            <div className="w-12 h-10 xl:w-14 xl:h-11 bg-white border border-[#E5E7EB] p-1 flex items-center justify-center shrink-0">
                              <img
                                src={item.image}
                                alt={item.name}
                                className="w-full h-full object-contain"
                              />
                            </div>
                          </td>
                          <td className="hidden 2xl:table-cell py-2.5 px-2 xl:px-3 2xl:px-4 font-bold text-[11px] text-[#52525B] tabular-nums whitespace-nowrap">
                            {item.sku}
                          </td>
                          <td className="py-2.5 px-2 xl:px-3 2xl:px-4 min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-bold text-[#111111] uppercase truncate">
                                {item.brand}
                              </span>
                              <span className="2xl:hidden font-space text-[9.5px] font-bold text-[#71717A] tabular-nums shrink-0">
                                • {item.sku}
                              </span>
                            </div>
                            <div className="font-hanken text-[12px] text-[#52525B] truncate max-w-[155px] xl:max-w-[205px] 2xl:max-w-[260px]">
                              {item.name}
                            </div>
                            {item.engineSpec && (
                              <div className="2xl:hidden font-hanken text-[10.5px] text-[#71717A] truncate max-w-[155px] xl:max-w-[205px] mt-0.5">
                                {item.engineSpec}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-2 xl:px-3 2xl:px-4 whitespace-nowrap">
                            <span className="px-2 py-0.5 bg-[#F4F4F5] border border-[#D4D4D8] text-[10px] font-bold uppercase">
                              {item.categoryKey}
                            </span>
                          </td>
                          <td className="py-2.5 px-2 xl:px-3 2xl:px-4 whitespace-nowrap">
                            <button
                              type="button"
                              disabled={togglingNewArrivalId === item.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleToggleNewArrival(item);
                              }}
                              title="Click to toggle whether this unit is featured in Homepage New Arrivals"
                              className={`px-2 py-1 border text-[10px] font-bold uppercase tracking-wider whitespace-nowrap transition-colors disabled:opacity-50 ${
                                item.isNewArrival !== false
                                  ? 'bg-primary-container hover:bg-[#111111] text-white border-primary-container'
                                  : 'bg-white hover:border-[#111111] text-[#71717A] border-[#D4D4D8]'
                              }`}
                            >
                              {togglingNewArrivalId === item.id
                                ? '...'
                                : item.isNewArrival !== false
                                  ? '★ NEW ARRIVAL'
                                  : 'STANDARD'}
                            </button>
                          </td>
                          <td className="py-2.5 px-2 xl:px-3 2xl:px-4 whitespace-nowrap tabular-nums">
                            <div className="inline-flex flex-col gap-1">
                              <span
                                title={`Total Hearts: ${item.favoriteCount ?? 0} (${item.userFavoriteCount ?? 0} Registered Users + ${item.guestFavoriteCount ?? 0} Non-Logged-In Guests)`}
                                className="inline-flex items-center gap-1 text-[11.5px] font-extrabold text-[#111111]"
                              >
                                <span className="material-symbols-filled text-[14px] text-primary-container">
                                  favorite
                                </span>
                                <span>{item.favoriteCount ?? 0}</span>
                                <span className="text-[9.5px] font-bold text-[#71717A] uppercase">
                                  Total
                                </span>
                              </span>
                              <div className="flex items-center gap-1 text-[9.5px] font-bold uppercase">
                                <span className="px-1.5 py-0.5 bg-emerald-50 border border-emerald-200 text-emerald-800">
                                  {item.userFavoriteCount ?? 0} Users
                                </span>
                                <span className="px-1.5 py-0.5 bg-[#F4F4F5] border border-[#D4D4D8] text-[#52525B]">
                                  {item.guestFavoriteCount ?? 0} Guests
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="hidden 2xl:table-cell py-2.5 px-2 xl:px-3 2xl:px-4 font-hanken text-[11px] text-[#52525B] max-w-[180px] truncate">
                            {item.engineSpec}
                          </td>
                          <td className="hidden xl:table-cell py-2.5 px-2 xl:px-3 2xl:px-4 font-space text-[10px] font-bold text-[#52525B] whitespace-nowrap tabular-nums">
                            <div>{formatAdminDateTime(item.createdAt || item.updatedAt)}</div>
                            {item.updatedAt && item.createdAt && item.updatedAt !== item.createdAt && (
                              <div className="text-[9px] font-normal text-[#71717A] mt-0.5">
                                Upd: {formatAdminDateTime(item.updatedAt)}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-2 xl:px-3 2xl:px-4 text-right font-extrabold text-[#111111] tabular-nums whitespace-nowrap">
                            {item.activeSale ? (
                              <div className="inline-flex flex-col items-end">
                                <span className="text-[10px] font-bold text-[#71717A] line-through">
                                  {item.originalPrice || item.price}
                                </span>
                                <span className="text-primary-container font-extrabold">
                                  {item.price}
                                </span>
                                <span className="mt-0.5 px-1.5 py-0.5 bg-primary-container text-white text-[8.5px] font-bold uppercase tracking-wider">
                                  {item.activeSale.badgeText} • {item.activeSale.discountLabel}
                                </span>
                              </div>
                            ) : (
                              item.price
                            )}
                          </td>
                          <td className="py-2.5 px-2 xl:px-3 2xl:px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEditProductModal(item);
                                }}
                                className="px-2.5 py-1 bg-[#111111] hover:bg-primary-container text-white text-[10px] font-bold uppercase transition-colors"
                              >
                                EDIT
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteProduct(item);
                                }}
                                className="px-2.5 py-1 bg-[#F4F4F5] hover:bg-primary-container text-[#111111] hover:text-white border border-[#D4D4D8] text-[10px] font-bold uppercase transition-colors"
                              >
                                DEL
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Sticky Bulk Sale Action Bar */}
                {selectedInventoryIds.length > 0 && (
                  <div className="sticky bottom-3 z-30 bg-[#111111] text-white border-2 border-primary-container px-4 py-3 shadow-xl flex flex-wrap items-center justify-between gap-3">
                    <div className="font-space text-[11px] font-extrabold uppercase tracking-wider">
                      <span className="text-primary-container mr-1.5 tabular-nums">
                        {selectedInventoryIds.length}
                      </span>
                      UNIT(S) SELECTED FOR SALE
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {saleCampaigns.length > 0 && (
                        <>
                          <select
                            value={bulkTargetCampaignId}
                            onChange={(e) => setBulkTargetCampaignId(e.target.value)}
                            className="h-9 px-2.5 bg-[#18181B] text-white border border-[#3F3F46] font-space text-[11px]"
                          >
                            {saleCampaigns.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name} ({c.status.toUpperCase()})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={bulkAddingToSale}
                            onClick={() => void handleBulkAddToSale()}
                            className="min-h-[36px] px-3.5 bg-primary-container hover:bg-white hover:text-[#111111] text-white font-space text-[10px] font-extrabold uppercase tracking-wider transition-colors"
                          >
                            {bulkAddingToSale ? 'ADDING...' : 'ADD TO SALE'}
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setPreselectedSaleProductIds(selectedInventoryIds);
                          setSelectedInventoryIds([]);
                          handleSelectAdminTab('sales');
                        }}
                        className="min-h-[36px] px-3.5 bg-white hover:bg-primary-container text-[#111111] hover:text-white font-space text-[10px] font-extrabold uppercase tracking-wider transition-colors"
                      >
                        + NEW SALE WITH SELECTED
                      </button>
                      <button
                        type="button"
                        disabled={bulkUpdatingNewArrival}
                        onClick={() => void handleBulkSetNewArrival(false)}
                        className="min-h-[36px] px-3 bg-[#18181B] hover:bg-white hover:text-[#111111] text-white border border-[#3F3F46] font-space text-[10px] font-bold uppercase tracking-wider transition-colors"
                      >
                        {bulkUpdatingNewArrival ? '...' : 'SET STANDARD'}
                      </button>
                      <button
                        type="button"
                        disabled={bulkUpdatingNewArrival}
                        onClick={() => void handleBulkSetNewArrival(true)}
                        className="min-h-[36px] px-3 bg-[#18181B] hover:bg-primary-container text-white border border-[#3F3F46] font-space text-[10px] font-bold uppercase tracking-wider transition-colors"
                      >
                        {bulkUpdatingNewArrival ? '...' : 'SET NEW ARRIVAL'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedInventoryIds([])}
                        className="min-h-[36px] px-3 bg-[#27272A] hover:bg-[#3F3F46] text-[#D4D4D8] font-space text-[10px] font-bold uppercase"
                      >
                        CLEAR
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
            {/* New Arrival Auto-Expiration Settings Modal */}
            {newArrivalSettingsOpen && (() => {
              const previewDays = Math.max(0, Math.min(365, Math.round(Number(newArrivalExpiryDraft || 0))));
              const cutoffMs = Date.now() - previewDays * 24 * 60 * 60 * 1000;
              const willExpireCount =
                previewDays > 0
                  ? products.filter((p) => {
                      if (p.isNewArrival === false) return false;
                      const iso = String(p.createdAt || p.updatedAt || '').trim();
                      const ts = iso ? Date.parse(iso) : Number.NaN;
                      return !Number.isNaN(ts) && ts < cutoffMs;
                    }).length
                  : 0;

              return (
                <div
                  className="fixed inset-0 z-[95] bg-black/75 flex items-center justify-center p-3 sm:p-5"
                  role="dialog"
                  aria-modal="true"
                  onClick={() => {
                    if (!savingNewArrivalExpiry) setNewArrivalSettingsOpen(false);
                  }}
                >
                  <form
                    onSubmit={handleSaveNewArrivalExpiry}
                    onClick={(e) => e.stopPropagation()}
                    className="bg-white border-2 border-[#111111] shadow-[6px_6px_0px_#111111] w-full max-w-lg overflow-hidden"
                  >
                    <div className="bg-[#111111] text-white px-5 py-3.5 flex items-center justify-between gap-3">
                      <div>
                        <div className="font-space text-[9.5px] font-bold uppercase tracking-[0.2em] text-primary-container">
                          INVENTORY AUTOMATION
                        </div>
                        <h2 className="font-anton text-[22px] uppercase tracking-wide leading-tight">
                          NEW ARRIVAL AUTO-EXPIRATION
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => setNewArrivalSettingsOpen(false)}
                        className="min-w-[36px] min-h-[36px] bg-[#27272A] hover:bg-primary-container text-white font-space text-xs font-bold"
                      >
                        ✕
                      </button>
                    </div>

                    <div className="p-5 space-y-4">
                      <p className="font-hanken text-[13px] text-[#52525B] leading-relaxed">
                        Automatically switch older <strong className="text-[#111111]">★ NEW ARRIVAL</strong>{' '}
                        vehicles to <strong className="text-[#111111]">STANDARD</strong> once they pass the
                        chosen number of days from upload — no more clicking units 1-by-1.
                      </p>

                      {/* Quick Presets */}
                      <div>
                        <div className="font-space text-[10px] font-bold uppercase text-[#71717A] mb-2">
                          QUICK PRESETS
                        </div>
                        <div className="grid grid-cols-5 gap-2">
                          {[
                            { days: 0, label: 'OFF' },
                            { days: 7, label: '7D' },
                            { days: 14, label: '14D' },
                            { days: 30, label: '30D' },
                            { days: 60, label: '60D' },
                          ].map((preset) => (
                            <button
                              key={preset.days}
                              type="button"
                              onClick={() => setNewArrivalExpiryDraft(preset.days)}
                              className={`h-10 border font-space text-[11px] font-extrabold uppercase transition-colors ${
                                previewDays === preset.days
                                  ? 'bg-primary-container text-white border-primary-container'
                                  : 'bg-[#F9FAFB] text-[#111111] border-[#D4D4D8] hover:border-[#111111]'
                              }`}
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Custom Days Input */}
                      <div>
                        <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                          Expire to STANDARD after (Days — set 0 for Manual Only)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={365}
                          value={newArrivalExpiryDraft}
                          onChange={(e) => setNewArrivalExpiryDraft(Number(e.target.value))}
                          className="w-full h-10 px-3 bg-white border border-[#D4D4D8] focus:border-[#111111] focus:outline-none font-space text-[13px] font-bold text-[#111111] tabular-nums"
                        />
                      </div>

                      {/* Live Impact Preview */}
                      <div
                        className={`p-3 border font-space text-[11px] ${
                          previewDays > 0
                            ? 'bg-amber-50 border-amber-200 text-amber-900'
                            : 'bg-[#F9FAFB] border-[#E5E7EB] text-[#52525B]'
                        }`}
                      >
                        {previewDays > 0 ? (
                          <>
                            <strong>LIVE PREVIEW:</strong>{' '}
                            <span className="font-extrabold text-primary-container">
                              {willExpireCount}
                            </span>{' '}
                            of your {newArrivalsCount} current New Arrival unit(s) are older than{' '}
                            <strong>{previewDays} day(s)</strong> and will switch to{' '}
                            <strong>STANDARD</strong> immediately when saved. Future uploads will
                            auto-expire after {previewDays} day(s).
                          </>
                        ) : (
                          <>
                            <strong>MANUAL MODE:</strong> New Arrival units will stay featured until
                            you manually switch them to STANDARD (individually or via bulk checkboxes).
                          </>
                        )}
                      </div>
                    </div>

                    <div className="px-5 py-3.5 bg-[#F9FAFB] border-t border-[#E5E7EB] flex items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={savingNewArrivalExpiry}
                        onClick={() => setNewArrivalSettingsOpen(false)}
                        className="min-h-[38px] px-4 bg-white border border-[#D4D4D8] font-space text-[11px] font-bold uppercase text-[#111111]"
                      >
                        CANCEL
                      </button>
                      <button
                        type="submit"
                        disabled={savingNewArrivalExpiry}
                        className="min-h-[38px] px-5 bg-primary-container hover:bg-[#111111] text-white font-space text-[11px] font-extrabold uppercase tracking-wider transition-colors"
                      >
                        {savingNewArrivalExpiry ? 'SAVING...' : 'SAVE & APPLY RULE'}
                      </button>
                    </div>
                  </form>
                </div>
              );
            })()}
          </div>
        )}

        {/* ==========================================
            PAGE 6: SALE CAMPAIGNS & SELECTIVE PRICING
        =========================================== */}
        {activeAdminTab === 'sales' && (
          <SaleCampaignsTab
            campaigns={saleCampaigns}
            products={products}
            loading={loadingSales}
            csrfToken={csrfToken}
            preselectedProductIds={preselectedSaleProductIds}
            onClearPreselected={() => setPreselectedSaleProductIds([])}
            onRefreshAll={async () => {
              await Promise.all([
                fetchAllAdminData({ resources: ['products'] }),
                fetchSaleCampaigns(),
              ]);
              onDatabaseChanged();
            }}
            onNotifySuccess={(badge, title, message) =>
              setSuccessModal({ type: 'product', badge, title, message })
            }
            onNotifyError={(msg) => setErrorBanner(msg)}
          />
        )}

        {/* ==========================================
            PAGE 7: USER MANAGEMENT (BUYERS & ADMIN STAFF)
        =========================================== */}
        {activeAdminTab === 'users' && (
          <UserManagementTab
            authHeaders={authHeaders}
            onNotifyStatus={(msg) => showTempStatus(msg)}
            onNotifyError={(msg) => setErrorBanner(msg)}
          />
        )}

        {/* ==========================================
            PAGE 3: HERO SLIDES & BOTTOM PROMO STRIP CRUD (SQLITE)
        =========================================== */}
        {activeAdminTab === 'slides' && (
          <div className="p-3.5 sm:p-5 lg:p-6 space-y-4 sm:space-y-5">
            {/* Hero Section Sub-Tab Switcher + Add Hero Slide Action */}
            <div className="bg-[#FFFFFF] border border-[#E5E7EB] p-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-none">
                <button
                  type="button"
                  onClick={() => setHeroSectionSubTab('slides')}
                  className={`flex-1 sm:flex-none min-h-[40px] px-4 py-2 font-space text-[11px] font-extrabold uppercase tracking-wider border transition-colors ${
                    heroSectionSubTab === 'slides'
                      ? 'bg-[#111111] text-white border-[#111111]'
                      : 'bg-[#F4F4F5] text-[#52525B] border-[#D4D4D8] hover:text-[#111111] hover:border-[#111111]'
                  }`}
                >
                  01 // HERO CAROUSEL SLIDES {!loadingSlides ? `(${slides.length})` : ''}
                </button>
                <button
                  type="button"
                  onClick={() => setHeroSectionSubTab('strip')}
                  className={`flex-1 sm:flex-none min-h-[40px] px-4 py-2 font-space text-[11px] font-extrabold uppercase tracking-wider border transition-colors ${
                    heroSectionSubTab === 'strip'
                      ? 'bg-primary-container text-white border-primary-container'
                      : 'bg-[#F4F4F5] text-[#52525B] border-[#D4D4D8] hover:text-[#111111] hover:border-[#111111]'
                  }`}
                >
                  02 // BOTTOM PROMO STRIP (4 CARDS)
                </button>
                <button
                  type="button"
                  onClick={() => setHeroSectionSubTab('popup')}
                  className={`flex-1 sm:flex-none min-h-[40px] px-4 py-2 font-space text-[11px] font-extrabold uppercase tracking-wider border transition-colors inline-flex items-center justify-center gap-2 ${
                    heroSectionSubTab === 'popup'
                      ? 'bg-[#111111] text-white border-[#111111]'
                      : 'bg-[#F4F4F5] text-[#52525B] border-[#D4D4D8] hover:text-[#111111] hover:border-[#111111]'
                  }`}
                >
                  <span>03 // POP-UP ANNOUNCEMENT</span>
                  <span
                    className={`px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider ${
                      popupAnnouncementDraft.enabled
                        ? 'bg-emerald-500 text-white'
                        : 'bg-[#D4D4D8] text-[#52525B]'
                    }`}
                  >
                    {popupAnnouncementDraft.enabled ? 'ON' : 'OFF'}
                  </span>
                </button>
              </div>
              {heroSectionSubTab === 'slides' && (
                <button
                  type="button"
                  onClick={openCreateSlideModal}
                  className="w-full sm:w-auto min-h-[40px] px-5 py-2 bg-primary-container hover:bg-[#111111] text-white font-space text-[11px] font-extrabold uppercase tracking-wider transition-colors shrink-0"
                >
                  + ADD HERO SLIDE
                </button>
              )}
              {heroSectionSubTab === 'popup' && (
                <button
                  type="button"
                  onClick={openCreatePopupModal}
                  className="w-full sm:w-auto min-h-[40px] px-5 py-2 bg-primary-container hover:bg-[#111111] text-white font-space text-[11px] font-extrabold uppercase tracking-wider transition-colors shrink-0"
                >
                  + CREATE POP-UP
                </button>
              )}
            </div>

            {heroSectionSubTab === 'slides' && (
              loadingSlides ? (
                <AdminHeroSlidesSkeleton count={3} />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
                  {slides.map((slide, idx) => {
                    const slideFit = slide.imageFit === 'cover' ? 'cover' : 'contain';
                    const slideScale = (Number(slide.imageScale ?? 100) || 100) / 100;
                    const slidePos = slide.imagePosition || 'center center';
                    const isFirst = idx === 0;
                    const isDragging = draggedSlideId === slide.id;
                    const isDropTarget = Boolean(
                      draggedSlideId && draggedSlideId !== slide.id && dragOverSlideId === slide.id
                    );
                    return (
                      <div
                        key={slide.id}
                        draggable={!reorderingSlides}
                        onDragStart={(e) => {
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('text/plain', slide.id);
                          setDraggedSlideId(slide.id);
                          setDragOverSlideId(null);
                        }}
                        onDragEnter={(e) => {
                          e.preventDefault();
                          if (draggedSlideId && draggedSlideId !== slide.id) {
                            setDragOverSlideId(slide.id);
                          }
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.dataTransfer.dropEffect = 'move';
                          if (draggedSlideId && draggedSlideId !== slide.id && dragOverSlideId !== slide.id) {
                            setDragOverSlideId(slide.id);
                          }
                        }}
                        onDragLeave={(e) => {
                          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                            setDragOverSlideId((prev) => (prev === slide.id ? null : prev));
                          }
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          const sourceId = e.dataTransfer.getData('text/plain') || draggedSlideId || undefined;
                          handleDropSlideOn(slide.id, sourceId);
                        }}
                        onDragEnd={() => {
                          setDraggedSlideId(null);
                          setDragOverSlideId(null);
                        }}
                        className={`admin-card-container bg-[#FFFFFF] flex flex-col justify-between transition-all duration-150 select-none ${
                          reorderingSlides ? 'cursor-wait' : 'cursor-grab active:cursor-grabbing'
                        } ${
                          isDropTarget
                            ? 'border-2 border-dashed border-primary-container ring-4 ring-primary-container/20 scale-[1.015] shadow-lg'
                            : isDragging
                              ? 'opacity-45 scale-[0.97] border-2 border-dashed border-[#111111]'
                              : isFirst
                                ? 'border-2 border-primary-container shadow-[4px_4px_0px_#DC2626]'
                                : 'border border-[#E5E7EB] hover:border-[#A1A1AA]'
                        }`}
                      >
                        <div>
                          <div className="relative h-44 sm:h-48 w-full bg-[#050507] overflow-hidden border-b border-[#E5E7EB]">
                            {slide.image && (
                              <>
                                {slideFit === 'contain' && (
                                  <>
                                    <img
                                      src={slide.image}
                                      alt=""
                                      aria-hidden="true"
                                      className="absolute inset-0 w-full h-full object-cover scale-110 blur-xl saturate-150 brightness-75 opacity-80 pointer-events-none"
                                    />
                                    <div className="absolute inset-0 bg-black/25 pointer-events-none" />
                                  </>
                                )}
                                <img
                                  src={slide.image}
                                  alt={`Hero slide ${idx + 1}`}
                                  style={{
                                    objectPosition: slidePos,
                                    transform: `scale(${slideScale})`,
                                  }}
                                  className={`relative z-10 w-full h-full ${
                                    slideFit === 'cover' ? 'object-cover' : 'object-contain'
                                  }`}
                                />
                              </>
                            )}
                            <div className="absolute top-2.5 left-2.5 right-2.5 z-20 flex items-center justify-between gap-1.5">
                              <span
                                className={`px-2 py-0.5 font-space text-[9px] font-extrabold uppercase tracking-wider shadow ${
                                  isFirst ? 'bg-primary-container text-white' : 'bg-[#111111]/90 text-white'
                                }`}
                              >
                                {isFirst ? '★ #1 LEAD SLIDE' : `SLIDE #${idx + 1}`}
                              </span>
                              {!isFirst && (
                                <button
                                  type="button"
                                  disabled={reorderingSlides}
                                  onClick={() => handleSetSlideFirst(slide.id)}
                                  className="px-2 py-0.5 bg-[#111111]/90 hover:bg-primary-container text-white font-space text-[9px] font-bold uppercase tracking-wider border border-white/25 transition-colors"
                                >
                                  SET #1
                                </button>
                              )}
                            </div>
                          </div>
                          <div className="p-3.5 space-y-1.5 font-space text-[10px]">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[#6B7280] shrink-0">ORDER POSITION:</span>
                              <span className="font-bold text-[#111111]">
                                #{idx + 1} OF {slides.length}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[#6B7280] shrink-0">IMAGE PATH:</span>
                              <span className="font-bold text-[#111111] truncate max-w-[160px] sm:max-w-[185px]">
                                {slide.image}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="admin-card-actions p-3 bg-[#F9FAFB] border-t border-[#E5E7EB] grid grid-cols-3 gap-2">
                          <label className="cursor-pointer min-h-[44px] flex items-center justify-center py-2 px-2 bg-[#FFFFFF] hover:bg-[#111111] text-[#111111] hover:text-white border border-[#D4D4D8] font-space text-[10px] font-bold uppercase text-center transition-colors">
                            <span>REPLACE &amp; CROP</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                if (!file) return;
                                openEditSlideModal(slide);
                                openCropperWithFile(file);
                              }}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => openEditSlideModal(slide)}
                            className="min-h-[44px] flex items-center justify-center py-2 px-2 bg-[#111111] hover:bg-primary-container text-white font-space text-[10px] font-bold uppercase transition-colors"
                          >
                            EDIT / CROP
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSlide(slide)}
                            className="min-h-[44px] flex items-center justify-center py-2 px-2 bg-[#FFFFFF] hover:bg-primary-container text-[#111111] hover:text-white border border-[#D4D4D8] font-space text-[10px] font-bold uppercase transition-colors"
                          >
                            DELETE
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            )}

            {heroSectionSubTab === 'strip' && (
              loadingProfile ? (
                <AdminBottomPromoStripSkeleton />
              ) : (
                <div className="space-y-5">
                  <div className="bg-[#111111] border border-[#27272A] overflow-hidden">
                    <div className="px-4 py-2 bg-[#18181B] border-b border-[#27272A] flex items-center justify-between">
                      <span className="font-space text-[10px] font-bold uppercase tracking-widest text-[#D4D4D8]">
                        LIVE HOMEPAGE 4-CARD PREVIEW (ALTERNATING CAR &amp; MOTOR)
                      </span>
                      <span className="font-space text-[9px] font-bold uppercase text-primary-container">
                        CAR → MOTOR → CAR → MOTOR
                      </span>
                    </div>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-0">
                      {heroStripDraft.map((card, idx) => (
                        <div
                          key={`preview-${card.id}-${idx}`}
                          className="relative h-[140px] sm:h-[165px] overflow-hidden border-r border-b lg:border-b-0 border-[#27272A]"
                        >
                          {card.image && (
                            <img
                              src={card.image}
                              alt={card.imageAlt || card.title}
                              className="w-full h-full object-cover"
                            />
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/20" />
                          <div className="absolute inset-0 p-3 flex flex-col justify-between z-10">
                            <div className="flex items-center justify-between gap-1">
                              <span
                                style={{
                                  backgroundColor: card.badgeBg || '#E50012',
                                  color: card.badgeTextColor || '#FFFFFF',
                                }}
                                className="inline-block font-space text-[8px] font-extrabold px-1.5 py-0.5 tracking-wider uppercase shadow truncate max-w-[82%]"
                              >
                                {card.badgeText}
                              </span>
                              <span className="bg-black/75 text-white font-space text-[8px] font-bold px-1.5 py-0.5 uppercase">
                                0{idx + 1}
                              </span>
                            </div>
                            <div>
                              <p className="font-anton text-[15px] text-white uppercase leading-tight truncate">
                                {card.title}
                              </p>
                              <p className="font-hanken text-[10px] text-white/85 truncate">
                                {card.subtitle}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
                    {heroStripDraft.map((card, idx) => (
                      <div
                        key={`editor-${card.id}-${idx}`}
                        className="bg-[#FFFFFF] border border-[#D4D4D8] flex flex-col justify-between overflow-hidden"
                      >
                        <div className="px-4 py-3 bg-[#F9FAFB] border-b border-[#E5E7EB] flex items-center justify-between gap-2">
                          <span className="px-2.5 py-1 bg-[#111111] text-white font-space text-[10px] font-extrabold uppercase tracking-wider">
                            CARD 0{idx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => openStripImageModal(idx)}
                            className="min-h-[34px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-[#111111] hover:bg-primary-container text-white font-space text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-colors"
                          >
                            <span className="material-symbols-outlined text-[14px]">upload</span>
                            <span>{uploadingImage ? 'UPLOADING...' : 'UPLOAD IMAGE'}</span>
                          </button>
                        </div>

                        <div className="p-4 space-y-4">
                          <button
                            type="button"
                            onClick={() => openStripImageModal(idx)}
                            title="Click to upload or crop card image"
                            className="relative group h-[155px] sm:h-[170px] w-full bg-[#0E0E10] border border-[#D4D4D8] hover:border-primary-container overflow-hidden block transition-colors text-left"
                          >
                            {card.image ? (
                              <>
                                <img
                                  src={card.image}
                                  alt={card.imageAlt || card.title}
                                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                                />
                                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center">
                                  <span className="opacity-0 group-hover:opacity-100 transition-opacity px-3 py-1.5 bg-[#111111]/90 border border-white/25 text-white font-space text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5">
                                    <span className="material-symbols-outlined text-[14px]">photo_camera</span>
                                    <span>CHANGE / CROP IMAGE</span>
                                  </span>
                                </div>
                              </>
                            ) : (
                              <div className="w-full h-full flex flex-col items-center justify-center gap-1 font-space text-[10px] text-[#A1A1AA] uppercase">
                                <span className="material-symbols-outlined text-[26px]">add_photo_alternate</span>
                                <span>CLICK TO UPLOAD IMAGE</span>
                              </div>
                            )}
                          </button>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block font-space text-[9.5px] font-bold text-[#6B7280] uppercase mb-1">
                                TOP BADGE TEXT
                              </label>
                              <input
                                type="text"
                                value={card.badgeText}
                                onChange={(e) => updateHeroStripCardField(idx, 'badgeText', e.target.value)}
                                className="w-full h-9 px-2.5 bg-white border border-[#D4D4D8] font-hanken text-[12.5px] focus:border-[#111111] focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="block font-space text-[9.5px] font-bold text-[#6B7280] uppercase mb-1">
                                CLICK FILTER BRAND
                              </label>
                              <input
                                type="text"
                                value={card.filterBrand}
                                onChange={(e) => updateHeroStripCardField(idx, 'filterBrand', e.target.value)}
                                className="w-full h-9 px-2.5 bg-white border border-[#D4D4D8] font-space text-[12px] uppercase focus:border-[#111111] focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="block font-space text-[9.5px] font-bold text-[#6B7280] uppercase mb-1">
                                CARD HEADLINE
                              </label>
                              <input
                                type="text"
                                value={card.title}
                                onChange={(e) => updateHeroStripCardField(idx, 'title', e.target.value)}
                                className="w-full h-9 px-2.5 bg-white border border-[#D4D4D8] font-hanken text-[12.5px] font-semibold focus:border-[#111111] focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="block font-space text-[9.5px] font-bold text-[#6B7280] uppercase mb-1">
                                CARD SUBTITLE
                              </label>
                              <input
                                type="text"
                                value={card.subtitle}
                                onChange={(e) => updateHeroStripCardField(idx, 'subtitle', e.target.value)}
                                className="w-full h-9 px-2.5 bg-white border border-[#D4D4D8] font-hanken text-[12.5px] focus:border-[#111111] focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="block font-space text-[9.5px] font-bold text-[#6B7280] uppercase mb-1">
                                BADGE BACKGROUND
                              </label>
                              <div className="flex items-center gap-2">
                                <input
                                  type="color"
                                  value={card.badgeBg}
                                  onChange={(e) => updateHeroStripCardField(idx, 'badgeBg', e.target.value)}
                                  className="w-9 h-9 border border-[#D4D4D8] bg-white cursor-pointer shrink-0"
                                />
                                <input
                                  type="text"
                                  value={card.badgeBg}
                                  onChange={(e) => updateHeroStripCardField(idx, 'badgeBg', e.target.value)}
                                  className="flex-1 min-w-0 h-9 px-2.5 bg-white border border-[#D4D4D8] font-space text-[12px] uppercase focus:border-[#111111] focus:outline-none"
                                />
                              </div>
                            </div>
                            <div>
                              <label className="block font-space text-[9.5px] font-bold text-[#6B7280] uppercase mb-1">
                                BADGE TEXT COLOR
                              </label>
                              <div className="flex items-center gap-2">
                                <input
                                  type="color"
                                  value={card.badgeTextColor}
                                  onChange={(e) =>
                                    updateHeroStripCardField(idx, 'badgeTextColor', e.target.value)
                                  }
                                  className="w-9 h-9 border border-[#D4D4D8] bg-white cursor-pointer shrink-0"
                                />
                                <input
                                  type="text"
                                  value={card.badgeTextColor}
                                  onChange={(e) =>
                                    updateHeroStripCardField(idx, 'badgeTextColor', e.target.value)
                                  }
                                  className="flex-1 min-w-0 h-9 px-2.5 bg-white border border-[#D4D4D8] font-space text-[12px] uppercase focus:border-[#111111] focus:outline-none"
                                />
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="px-4 py-3 bg-[#F9FAFB] border-t border-[#E5E7EB] flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2">
                          <button
                            type="button"
                            disabled={savingHeroStrip}
                            onClick={() => handleResetHeroStripCard(idx)}
                            className="w-full sm:w-auto min-h-[38px] px-3.5 py-1.5 bg-white hover:bg-[#F4F4F5] disabled:opacity-50 text-[#111111] border border-[#D4D4D8] font-space text-[10px] font-bold uppercase tracking-wider transition-colors"
                          >
                            RESET CARD 0{idx + 1}
                          </button>
                          <button
                            type="button"
                            disabled={savingHeroStrip}
                            onClick={() => void handleSaveHeroStrip(idx)}
                            className="w-full sm:w-auto min-h-[38px] px-5 py-1.5 bg-primary-container hover:bg-[#111111] disabled:opacity-60 text-white font-space text-[11px] font-extrabold uppercase tracking-wider transition-colors"
                          >
                            {savingHeroStrip && savingHeroStripCardIdx === idx
                              ? `SAVING CARD 0${idx + 1}...`
                              : `SAVE CARD 0${idx + 1}`}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )
            )}

            {heroSectionSubTab === 'popup' && (
              loadingProfile ? (
                <AdminHeroSlidesSkeleton count={3} />
              ) : (
                <div className="space-y-4">
                  {/* Saved Pop-up Announcements Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
                    {(popupAnnouncementDraft.items || []).map((popupItem) => {
                      const isLive = Boolean(popupItem.enabled);
                      return (
                        <div
                          key={popupItem.id}
                          className={`admin-card-container bg-[#FFFFFF] flex flex-col justify-between transition-all ${
                            isLive
                              ? 'border-2 border-primary-container shadow-[4px_4px_0px_#DC2626]'
                              : 'border border-[#E5E7EB] hover:border-[#A1A1AA]'
                          }`}
                        >
                          <div>
                            {/* Live Framed Thumbnail Preview */}
                            <div
                              role="button"
                              tabIndex={0}
                              onClick={() => openEditPopupModal(popupItem)}
                              onKeyDown={(ev) => {
                                if (ev.key === 'Enter' || ev.key === ' ') {
                                  ev.preventDefault();
                                  openEditPopupModal(popupItem);
                                }
                              }}
                              className="relative h-64 w-full bg-[#0B0B0D] overflow-hidden border-b border-[#E5E7EB] flex items-center justify-center p-4 cursor-pointer group"
                            >
                              {popupItem.image ? (
                                <div className="w-[215px] max-w-full">
                                  <div
                                    style={
                                      popupItem.frameImage
                                        ? {
                                            padding: `${((popupItem.framePadding / 480) * 100).toFixed(2)}%`,
                                          }
                                        : undefined
                                    }
                                    className="relative w-full flex items-center justify-center"
                                  >
                                    <div className="relative z-20 w-full overflow-hidden rounded-lg shadow-xl">
                                      <img
                                        src={popupItem.image}
                                        alt={popupItem.title}
                                        style={{
                                          transform: `translate(${popupItem.imageOffsetX}%, ${popupItem.imageOffsetY}%) scale(${popupItem.imageScale / 100}) rotate(${popupItem.imageRotate || 0}deg)`,
                                        }}
                                        className="w-full h-auto block"
                                      />
                                    </div>
                                    {popupItem.frameImage && (
                                      <img
                                        src={popupItem.frameImage}
                                        alt=""
                                        aria-hidden="true"
                                        style={{
                                          transform: `translate(${popupItem.frameOffsetX}%, ${popupItem.frameOffsetY}%) scale(${popupItem.frameScale / 100}) rotate(${popupItem.frameRotate || 0}deg)`,
                                        }}
                                        className="pointer-events-none select-none absolute inset-0 w-full h-full object-fill z-30"
                                      />
                                    )}
                                    {popupItem.ctaAction !== 'none' && popupItem.ctaLabel && (
                                      <span
                                        style={{
                                          left: `${50 + (popupItem.ctaOffsetX ?? 0)}%`,
                                          top: `${82 + (popupItem.ctaOffsetY ?? 0)}%`,
                                          transform: `translate(-50%, -50%) scale(${((popupItem.ctaScale ?? 100) / 100) * 0.56}) rotate(${popupItem.ctaRotate || 0}deg)`,
                                          backgroundColor: popupItem.ctaBgColor || '#DC2626',
                                          color: popupItem.ctaTextColor || '#FFFFFF',
                                        }}
                                        className="pointer-events-none absolute z-30 px-6 py-2 border border-white/40 font-space text-[11px] font-extrabold uppercase tracking-widest shadow-lg whitespace-nowrap"
                                      >
                                        {popupItem.ctaLabel} →
                                      </span>
                                    )}
                                  </div>
                                </div>
                              ) : (
                                <div className="text-center px-4 text-white space-y-1.5">
                                  <span className="inline-block bg-primary-container text-white font-space text-[8.5px] font-extrabold px-2 py-0.5 uppercase">
                                    {popupItem.badge || 'TEXT POP-UP'}
                                  </span>
                                  <div className="font-anton text-[18px] uppercase leading-tight line-clamp-2">
                                    {popupItem.title}
                                  </div>
                                </div>
                              )}

                              {/* Top Status Badge */}
                              <div className="absolute top-2.5 left-2.5 z-40">
                                <span
                                  className={`px-2 py-0.5 font-space text-[9px] font-extrabold uppercase tracking-wider shadow ${
                                    isLive
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-[#111111]/90 text-[#D4D4D8] border border-white/15'
                                  }`}
                                >
                                  {isLive ? '● LIVE ON HOMEPAGE' : 'DRAFT / HIDDEN'}
                                </span>
                              </div>

                              {/* Hover Overlay Hint */}
                              <div className="absolute inset-0 z-40 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                <span className="px-3.5 py-2 bg-[#111111] border border-white/30 text-white font-space text-[10px] font-extrabold uppercase tracking-wider">
                                  OPEN CANVAS EDITOR ↗
                                </span>
                              </div>
                            </div>

                            {/* Card Metadata */}
                            <div className="p-3.5 space-y-1.5">
                              <h3 className="font-anton text-[18px] uppercase text-[#111111] leading-tight truncate">
                                {popupItem.title || 'UNTITLED POP-UP'}
                              </h3>
                              <div className="flex flex-wrap items-center justify-between gap-2 font-space text-[10px] text-[#6B7280] uppercase">
                                <span>
                                  CTA: <strong className="text-[#111111]">{popupItem.ctaAction === 'none' ? 'NONE' : popupItem.ctaLabel || 'SHOP NOW'}</strong>
                                </span>
                                <span className="tabular-nums">
                                  DELAY: <strong className="text-[#111111]">{popupItem.delaySeconds}S</strong>
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Card Action Footer */}
                          <div className="p-3 bg-[#F9FAFB] border-t border-[#E5E7EB] space-y-2">
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                disabled={savingPopupAnnouncement}
                                onClick={() => openEditPopupModal(popupItem)}
                                className="min-h-[40px] px-2.5 py-1.5 bg-[#111111] hover:bg-primary-container text-white font-space text-[10px] font-extrabold uppercase tracking-wider transition-colors"
                              >
                                EDIT &amp; CANVAS
                              </button>
                              <button
                                type="button"
                                disabled={savingPopupAnnouncement}
                                onClick={() => void handleTogglePopupItemLive(popupItem)}
                                className={`min-h-[40px] px-2.5 py-1.5 border font-space text-[10px] font-extrabold uppercase tracking-wider transition-colors ${
                                  isLive
                                    ? 'bg-emerald-600 hover:bg-[#111111] text-white border-emerald-600'
                                    : 'bg-white hover:bg-emerald-600 text-[#111111] hover:text-white border-[#D4D4D8]'
                                }`}
                              >
                                {isLive ? 'SET HIDDEN' : 'SET LIVE'}
                              </button>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                disabled={savingPopupAnnouncement}
                                onClick={() => void handleDuplicatePopupItem(popupItem)}
                                className="min-h-[36px] px-2 py-1 bg-white hover:bg-[#111111] text-[#111111] hover:text-white border border-[#D4D4D8] font-space text-[9.5px] font-bold uppercase tracking-wider transition-colors"
                              >
                                DUPLICATE
                              </button>
                              <button
                                type="button"
                                disabled={
                                  savingPopupAnnouncement ||
                                  (popupAnnouncementDraft.items || []).length <= 1
                                }
                                onClick={() => void handleDeletePopupItem(popupItem)}
                                className="min-h-[36px] px-2 py-1 bg-white hover:bg-primary-container disabled:opacity-40 text-[#111111] hover:text-white border border-[#D4D4D8] font-space text-[9.5px] font-bold uppercase tracking-wider transition-colors"
                              >
                                DELETE
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Interactive Drag & Zoom Canvas Editor Modal */}
                  {editingPopupItem && (
                    <PopupCanvasEditorModal
                      item={editingPopupItem}
                      isNew={isNewPopupItem}
                      savedImages={popupAnnouncementDraft.savedImages || []}
                      savedFrames={popupAnnouncementDraft.savedFrames || []}
                      saving={savingPopupAnnouncement}
                      uploading={uploadingPopupImage}
                      onChange={(patch) =>
                        setEditingPopupItem((prev) => (prev ? { ...prev, ...patch } : prev))
                      }
                      onUploadPoster={(file) => void handleUploadPopupModalPoster(file)}
                      onUploadFrame={(file) => void handleUploadPopupModalFrame(file)}
                      onSave={() => void handleSavePopupItemFromModal()}
                      onClose={() => setEditingPopupItem(null)}
                    />
                  )}
                </div>
              )
            )}
          </div>
        )}

        {/* ==========================================
            PAGE 4: OFFICIAL MOTORSPORT SHORT REELS CRUD (SQLITE)
        =========================================== */}
        {activeAdminTab === 'reels' && (
          <div className="p-3.5 sm:p-5 lg:p-6 space-y-4 sm:space-y-5">
            <div className="bg-[#FFFFFF] border border-[#E5E7EB] p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="font-space font-bold text-[12px] uppercase tracking-wider block">
                  OFFICIAL MOTORSPORT SHORT REELS {!loadingReels ? `(${reels.length})` : ''}
                </span>
                <span className="font-space text-[10px] text-[#6B7280] uppercase tracking-wider">
                  SUPPORTS TIKTOK, YOUTUBE SHORTS / VIDEOS, INSTAGRAM REELS, FACEBOOK REELS &amp; DIRECT MP4
                </span>
              </div>
              <button
                type="button"
                onClick={openCreateReelModal}
                className="w-full sm:w-auto min-h-[44px] h-11 sm:h-10 px-5 bg-primary-container hover:bg-[#111111] text-white font-space text-[11px] font-extrabold uppercase tracking-wider transition-colors shrink-0"
              >
                + ADD SOCIAL VIDEO REEL
              </button>
            </div>

            {loadingReels ? (
              <AdminShortReelsSkeleton count={4} />
            ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
              {reels.map((reel) => {
                const parsed = parseSocialVideoUrl(reel.videoUrl, true);
                return (
                  <div
                    key={reel.id}
                    className="bg-[#FFFFFF] border border-[#E5E7EB] flex flex-col justify-between"
                  >
                    <div>
                      {/* 9:16 Compact Preview Stage */}
                      <div className="relative h-64 w-full bg-[#111111] overflow-hidden border-b border-[#E5E7EB]">
                        {parsed.isDirectVideo ? (
                          <video
                            src={reel.videoUrl}
                            poster={reel.posterUrl}
                            muted
                            loop
                            playsInline
                            className="w-full h-full object-cover opacity-80"
                          />
                        ) : parsed.embedUrl ? (
                          <iframe
                            src={parsed.embedUrl}
                            title={reel.title}
                            allow="autoplay; encrypted-media; picture-in-picture"
                            allowFullScreen
                            loading="lazy"
                            className="w-full h-full border-0 bg-black"
                          />
                        ) : (
                          <img
                            src={reel.posterUrl || '/bikes/tile-flagship-superbikes.jpg'}
                            alt={reel.title}
                            className="w-full h-full object-cover opacity-75"
                          />
                        )}
                        <div className="absolute inset-x-0 top-0 p-3 flex items-center justify-between gap-1.5 pointer-events-none">
                          <span className="bg-[#111111]/90 text-white border border-white/25 font-space text-[9px] font-bold px-2 py-0.5 uppercase">
                            #{reel.sortOrder ?? 1} • {parsed.platformLabel}
                          </span>
                          <span className="bg-primary-container text-white font-space text-[9px] font-extrabold px-2 py-0.5 uppercase">
                            {reel.badge}
                          </span>
                        </div>
                      </div>

                      {/* Reel Info */}
                      <div className="p-3.5 font-space text-[10px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#6B7280] shrink-0">SOURCE LINK:</span>
                          <a
                            href={reel.videoUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="font-bold text-primary-container hover:underline truncate max-w-[165px]"
                            title={reel.videoUrl}
                          >
                            {reel.videoUrl}
                          </a>
                        </div>
                      </div>
                    </div>

                    {/* Reel CRUD Actions */}
                    <div className="p-3 bg-[#F9FAFB] border-t border-[#E5E7EB] grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => openEditReelModal(reel)}
                        className="min-h-[44px] py-2 px-2 bg-[#111111] hover:bg-primary-container text-white font-space text-[10px] font-bold uppercase transition-colors"
                      >
                        EDIT REEL
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteReel(reel)}
                        className="min-h-[44px] py-2 px-2 bg-[#FFFFFF] hover:bg-primary-container text-[#111111] hover:text-white border border-[#D4D4D8] font-space text-[10px] font-bold uppercase transition-colors"
                      >
                        DELETE
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            )}
          </div>
        )}

        {/* ====================================================
            PAGE 5: WEBSITE PROFILE & BRANDING CUSTOMIZER
           ==================================================== */}
        {activeAdminTab === 'profile' && (
          <div className="p-3.5 sm:p-5 lg:p-6 space-y-5 w-full">
            {/* Website Profile Sub-Tab Switcher */}
            <div className="bg-[#FFFFFF] border border-[#E5E7EB] p-2 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setProfileSectionSubTab('identity')}
                className={`flex-1 sm:flex-none min-h-[40px] px-4 py-2 font-space text-[11px] font-extrabold uppercase tracking-wider border transition-colors ${
                  profileSectionSubTab === 'identity'
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-[#F4F4F5] text-[#52525B] border-[#D4D4D8] hover:text-[#111111] hover:border-[#111111]'
                }`}
              >
                01 // LOGO, IDENTITY &amp; CONTACT
              </button>
              <button
                type="button"
                onClick={() => setProfileSectionSubTab('about')}
                className={`flex-1 sm:flex-none min-h-[40px] px-4 py-2 font-space text-[11px] font-extrabold uppercase tracking-wider border transition-colors ${
                  profileSectionSubTab === 'about'
                    ? 'bg-primary-container text-white border-primary-container'
                    : 'bg-[#F4F4F5] text-[#52525B] border-[#D4D4D8] hover:text-[#111111] hover:border-[#111111]'
                }`}
              >
                02 // HOMEPAGE ABOUT SECTION
              </button>
              <button
                type="button"
                onClick={() => setProfileSectionSubTab('social')}
                className={`flex-1 sm:flex-none min-h-[40px] px-4 py-2 font-space text-[11px] font-extrabold uppercase tracking-wider border transition-colors ${
                  profileSectionSubTab === 'social'
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-[#F4F4F5] text-[#52525B] border-[#D4D4D8] hover:text-[#111111] hover:border-[#111111]'
                }`}
              >
                03 // SOCIAL MEDIA LINKS
              </button>
              <button
                type="button"
                onClick={() => setProfileSectionSubTab('map')}
                className={`flex-1 sm:flex-none min-h-[40px] px-4 py-2 font-space text-[11px] font-extrabold uppercase tracking-wider border transition-colors ${
                  profileSectionSubTab === 'map'
                    ? 'bg-primary-container text-white border-primary-container'
                    : 'bg-[#F4F4F5] text-[#52525B] border-[#D4D4D8] hover:text-[#111111] hover:border-[#111111]'
                }`}
              >
                04 // SHOWROOM MAP LOCATIONS {!loadingProfile ? `(${currentMapLocations.length})` : ''}
              </button>
            </div>

            {loadingProfile ? (
              <AdminProfileSkeleton subTab={profileSectionSubTab} />
            ) : (
            <>
            {/* Live Storefront Header Preview (shown on Identity tab) */}
            {profileSectionSubTab === 'identity' && (
            <div className="bg-white border border-[#D4D4D8] overflow-hidden shadow-sm">
              <div className="px-4 py-2.5 bg-[#18181B] text-white flex flex-wrap items-center justify-between gap-2">
                <span className="font-space text-[10px] font-bold uppercase tracking-[0.18em]">
                  LIVE STOREFRONT HEADER PREVIEW
                </span>
                <span className="font-space text-[10px] text-emerald-400 uppercase tracking-wider">
                  UPDATES REAL-TIME AS YOU TYPE
                </span>
              </div>

              {/* Tier 1 Announcement Bar Preview */}
              <div className="bg-[#111111] text-white px-4 py-2 text-center font-space text-[11px] font-bold uppercase tracking-wider truncate">
                {siteProfile.topAnnouncement ||
                  'JMC CARMOTO PH • WE BUY • WE SELL • WE TRADE CARS & MOTORCYCLES'}
              </div>

              {/* Tier 2 Navbar Preview */}
              <div className="bg-white px-4 sm:px-5 py-3.5 border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={siteProfile.logoUrl || '/uploads/jmc-carmoto-logo.png'}
                    alt={`${siteProfile.siteName || 'JMC CARMOTO'} Logo`}
                    className="w-11 h-11 rounded-full object-cover border border-[#D4D4D8] bg-white shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="font-anton text-[24px] leading-none uppercase tracking-tight text-[#111111] truncate">
                      {siteProfile.siteName || 'JMC CARMOTO'}
                    </div>
                    <div className="font-space text-[10px] font-bold uppercase tracking-[0.18em] text-[#71717A] mt-0.5 truncate">
                      {siteProfile.tagline || 'WE BUY • WE SELL • WE TRADE'}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 font-space text-[10px] font-bold uppercase text-[#52525B]">
                  {siteProfile.contactPhone && <span>TEL: {siteProfile.contactPhone}</span>}
                  {(
                    [
                      { label: 'FACEBOOK', url: siteProfile.facebookUrl, bg: 'bg-[#1877F2]' },
                      { label: 'INSTAGRAM', url: siteProfile.instagramUrl, bg: 'bg-[#E1306C]' },
                      { label: 'TIKTOK', url: siteProfile.tiktokUrl, bg: 'bg-[#111111]' },
                      { label: 'YOUTUBE', url: siteProfile.youtubeUrl, bg: 'bg-[#FF0000]' },
                    ] as const
                  )
                    .filter((s) => Boolean(s.url?.trim()))
                    .map((s) => (
                      <a
                        key={s.label}
                        href={formatSocialHref(s.url)}
                        target="_blank"
                        rel="noreferrer"
                        className={`px-2.5 py-1 ${s.bg} text-white hover:opacity-90 transition-opacity`}
                      >
                        {s.label} ↗
                      </a>
                    ))}
                </div>
              </div>
            </div>
            )}

            {/* Editable Profile Form */}
            <form onSubmit={handleSaveSiteProfile} className="space-y-6">
              {profileSectionSubTab === 'identity' && (
                <>
              {/* Brand Logo Section */}
              <div className="bg-white border border-[#D4D4D8] p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3">
                  <div>
                    <h2 className="font-anton text-[20px] uppercase text-[#111111] leading-none">
                      WEBSITE LOGO &amp; IDENTITY
                    </h2>
                    <p className="font-hanken text-[13px] text-[#52525B] mt-1">
                      Upload a custom logo image, paste directly from clipboard (Ctrl+V), pick a preset, or paste any image URL.
                    </p>
                  </div>
                  <span className="px-2.5 py-1 bg-[#F4F4F5] border border-[#D4D4D8] font-space text-[10px] font-bold uppercase text-[#52525B]">
                    HEADER + FOOTER + BROWSER FAVICON
                  </span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  {/* Logo Preview */}
                  <div className="lg:col-span-3 flex flex-col items-center justify-center p-4 bg-[#F9FAFB] border border-[#E5E7EB]">
                    <img
                      src={siteProfile.logoUrl || '/uploads/jmc-carmoto-logo.png'}
                      alt="Website Logo Preview"
                      className="w-28 h-28 rounded-full object-cover border-2 border-[#111111] bg-white shadow-sm"
                    />
                    <span className="font-space text-[10px] font-bold uppercase tracking-wider text-[#52525B] mt-3">
                      ACTIVE CIRCULAR BADGE
                    </span>
                  </div>

                  {/* Logo Controls */}
                  <div className="lg:col-span-9 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="cursor-pointer min-h-[44px] flex items-center justify-center gap-2 py-2.5 px-4 bg-[#111111] hover:bg-primary-container text-white font-space text-[11px] font-bold uppercase tracking-wider transition-colors">
                        <span className="material-symbols-outlined text-[16px]">upload_file</span>
                        <span>{uploadingImage ? 'UPLOADING LOGO...' : 'UPLOAD LOGO FILE'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (!file) return;
                            profileDirtyRef.current = true;
                            void handleFileUpload(file, (uploadedUrl) => {
                              profileDirtyRef.current = true;
                              setSiteProfile((prev) => ({ ...prev, logoUrl: uploadedUrl }));
                            });
                          }}
                        />
                      </label>

                      <div
                        tabIndex={0}
                        onPaste={(e) => {
                          const items = e.clipboardData?.items;
                          if (!items) return;
                          for (let i = 0; i < items.length; i += 1) {
                            const item = items[i];
                            if (item.type.startsWith('image/')) {
                              const file = item.getAsFile();
                              if (file) {
                                e.preventDefault();
                                profileDirtyRef.current = true;
                                void handleFileUpload(file, (uploadedUrl) => {
                                  profileDirtyRef.current = true;
                                  setSiteProfile((prev) => ({ ...prev, logoUrl: uploadedUrl }));
                                });
                              }
                              break;
                            }
                          }
                        }}
                        className="flex items-center justify-center gap-2 py-2.5 px-4 bg-[#F4F4F5] hover:border-[#111111] focus:border-primary-container focus:outline-none border border-dashed border-[#A1A1AA] font-space text-[11px] font-bold uppercase text-[#3F3F46] cursor-text text-center"
                      >
                        <span className="material-symbols-outlined text-[16px]">content_paste</span>
                        <span>CLICK HERE &amp; CTRL+V LOGO IMAGE</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                          LOGO IMAGE URL
                        </label>
                        <input
                          type="text"
                          value={siteProfile.logoUrl}
                          onChange={(e) => updateProfileField('logoUrl', e.target.value)}
                          placeholder="/uploads/jmc-carmoto-logo.png"
                          className="w-full px-3 py-2 bg-white border border-[#D4D4D8] font-hanken text-[13px] focus:border-[#111111] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                          QUICK LOGO PRESET
                        </label>
                        <select
                          value={
                            PRESET_BIKES_IMAGES.includes(siteProfile.logoUrl)
                              ? siteProfile.logoUrl
                              : ''
                          }
                          onChange={(e) => {
                            if (e.target.value) {
                              updateProfileField('logoUrl', e.target.value);
                            }
                          }}
                          className="w-full px-3 py-2 bg-white border border-[#D4D4D8] font-hanken text-[13px] focus:border-[#111111] focus:outline-none"
                        >
                          <option value="">-- Choose Library Image --</option>
                          {PRESET_BIKES_IMAGES.map((imgPath) => (
                            <option key={imgPath} value={imgPath}>
                              {imgPath.split('/').pop()}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Brand Copy & Storefront Contact Details */}
              <div className="bg-white border border-[#D4D4D8] p-4 sm:p-5 space-y-4">
                <div className="border-b border-[#E5E7EB] pb-3">
                  <h2 className="font-anton text-[20px] uppercase text-[#111111] leading-none">
                    STOREFRONT PROFILE DETAILS
                  </h2>
                  <p className="font-hanken text-[13px] text-[#52525B] mt-1">
                    Customize the website name, tagline, announcement ticker, branches, contact details, Facebook page link, and footer notice.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                      WEBSITE NAME *
                    </label>
                    <input
                      type="text"
                      required
                      value={siteProfile.siteName}
                      onChange={(e) => updateProfileField('siteName', e.target.value)}
                      placeholder="JMC CARMOTO"
                      className="w-full px-3 py-2 bg-white border border-[#D4D4D8] font-hanken text-[14px] font-semibold focus:border-[#111111] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                      BRAND TAGLINE
                    </label>
                    <input
                      type="text"
                      value={siteProfile.tagline}
                      onChange={(e) => updateProfileField('tagline', e.target.value)}
                      placeholder="WE BUY • WE SELL • WE TRADE"
                      className="w-full px-3 py-2 bg-white border border-[#D4D4D8] font-hanken text-[14px] focus:border-[#111111] focus:outline-none"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                      TOP ANNOUNCEMENT BAR TEXT
                    </label>
                    <input
                      type="text"
                      value={siteProfile.topAnnouncement}
                      onChange={(e) => updateProfileField('topAnnouncement', e.target.value)}
                      placeholder="FREE HELMET + FULL TANK + FREE DELIVERY — TORIL & POLOMOLOK BRANCHES"
                      className="w-full px-3 py-2 bg-white border border-[#D4D4D8] font-hanken text-[14px] focus:border-[#111111] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                      CONTACT PHONE / HOTLINE
                    </label>
                    <input
                      type="text"
                      value={siteProfile.contactPhone}
                      onChange={(e) => updateProfileField('contactPhone', e.target.value)}
                      placeholder="0976-590-7044 / 0926-590-1891"
                      className="w-full px-3 py-2 bg-white border border-[#D4D4D8] font-hanken text-[14px] focus:border-[#111111] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                      CONTACT EMAIL
                    </label>
                    <input
                      type="text"
                      value={siteProfile.contactEmail}
                      onChange={(e) => updateProfileField('contactEmail', e.target.value)}
                      placeholder="jmccarmoto055@gmail.com"
                      className="w-full px-3 py-2 bg-white border border-[#D4D4D8] font-hanken text-[14px] focus:border-[#111111] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                      OPERATIONAL HOURS
                    </label>
                    <input
                      type="text"
                      value={siteProfile.operationalHours}
                      onChange={(e) => updateProfileField('operationalHours', e.target.value)}
                      placeholder="Mon – Sun | 8:00 AM – 6:00 PM"
                      className="w-full px-3 py-2 bg-white border border-[#D4D4D8] font-hanken text-[14px] focus:border-[#111111] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                      BRANCHES / SHOWROOM ADDRESS LINE
                    </label>
                    <input
                      type="text"
                      value={siteProfile.addressLine}
                      onChange={(e) => updateProfileField('addressLine', e.target.value)}
                      placeholder="Toril, Davao City & Polomolok, South Cotabato"
                      className="w-full px-3 py-2 bg-white border border-[#D4D4D8] font-hanken text-[14px] focus:border-[#111111] focus:outline-none"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                      FOOTER COPYRIGHT TEXT
                    </label>
                    <input
                      type="text"
                      value={siteProfile.copyrightText}
                      onChange={(e) => updateProfileField('copyrightText', e.target.value)}
                      placeholder="© 2026 JMC CARMOTO. ALL RIGHTS RESERVED."
                      className="w-full px-3 py-2 bg-white border border-[#D4D4D8] font-hanken text-[14px] focus:border-[#111111] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
                </>
              )}

              {/* Homepage About Section Editor (1-to-1 Live Homepage Bento Customizer) */}
              {profileSectionSubTab === 'about' && (() => {
                const bentoLeftPillar = currentAboutSection.pillars[0];
                const bentoCenterPillar = currentAboutSection.pillars[1] ?? currentAboutSection.pillars[0];
                const bentoRightPillar = currentAboutSection.pillars[2] ?? currentAboutSection.pillars[0];
                const bentoTopLeftStatIdx = currentAboutSection.stats.length > 1 ? 1 : 0;
                const bentoBottomRightStatIdx = currentAboutSection.stats.length > 2 ? 2 : 0;
                const bentoTopLeftStat = currentAboutSection.stats[bentoTopLeftStatIdx];
                const bentoBottomRightStat = currentAboutSection.stats[bentoBottomRightStatIdx];
                const bentoCenterPillarIdx = currentAboutSection.pillars.length > 1 ? 1 : 0;
                const bentoRightPillarIdx = currentAboutSection.pillars.length > 2 ? 2 : 0;
                const bentoIntroPreview =
                  siteProfile.aboutDescription?.trim() ||
                  bentoLeftPillar?.description ||
                  currentAboutSection.ctaSubtitle;

                return (
                <div className="bg-white border border-[#D4D4D8] p-4 sm:p-5 space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3">
                    <div>
                      <h2 className="font-anton text-[20px] uppercase text-[#111111] leading-none">
                        HOMEPAGE ABOUT SECTION (BENTO CUSTOMIZER)
                      </h2>
                      <p className="font-hanken text-[13px] text-[#52525B] mt-1">
                        Directly customize every card, photo, stat, headline, and story paragraph shown in your live Homepage About Us Bento Grid.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-1 bg-primary-container/10 border border-primary-container/40 font-space text-[10px] font-bold uppercase text-primary-container">
                        1-TO-1 HOMEPAGE BENTO SYNC
                      </span>
                      <button
                        type="button"
                        onClick={handleResetAboutSection}
                        className="px-2.5 py-1 bg-white hover:bg-[#F4F4F5] border border-[#D4D4D8] font-space text-[10px] font-bold uppercase text-[#111111] transition-colors cursor-pointer"
                      >
                        RESET ABOUT DEFAULTS
                      </button>
                    </div>
                  </div>

                  {/* LIVE HOMEPAGE BENTO PREVIEW */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-space text-[10px] font-bold uppercase tracking-[0.14em] text-[#52525B]">
                        LIVE HOMEPAGE BENTO PREVIEW
                      </p>
                      <span className="font-space text-[9.5px] font-bold uppercase text-emerald-700">
                        ● UPDATES LIVE AS YOU EDIT BELOW
                      </span>
                    </div>

                    <div className="bg-[#0E0E10] border-2 border-[#111111] p-4 sm:p-5 text-white space-y-4">
                      {/* Preview Top Header */}
                      <div className="text-center max-w-lg mx-auto">
                        <div className="font-space font-bold text-[20px] sm:text-[24px] tracking-[-0.02em] text-white leading-none">
                          About Us
                        </div>
                        <p className="font-hanken text-[11.5px] text-[#A1A1AA] leading-snug mt-1.5 line-clamp-2">
                          {bentoIntroPreview}
                        </p>
                      </div>

                      {/* Preview 3-Column Bento Grid */}
                      <div className="grid grid-cols-2 lg:grid-cols-3 lg:grid-rows-[92px_56px_92px] gap-2.5">
                        {/* Center Brand Logo */}
                        <div className="relative order-1 lg:order-none col-span-2 lg:col-span-1 lg:col-start-2 lg:row-start-1 lg:row-span-3 bg-gradient-to-b from-[#1E1E24] via-[#141418] to-[#0E0E11] border border-white/10 h-[100px] lg:h-full flex items-center justify-center p-3 overflow-hidden">
                          <div className="pointer-events-none absolute w-24 h-24 rounded-full bg-primary-container/25 blur-2xl" />
                          <img
                            src={siteProfile.logoUrl || '/uploads/jmc-carmoto-logo.png'}
                            alt="Brand logo preview"
                            className="relative z-10 h-16 lg:h-24 w-auto object-contain"
                          />
                        </div>

                        {/* Top-Left Dark Stat Card */}
                        {bentoTopLeftStat && (
                          <div className="order-2 lg:order-none col-span-1 lg:col-start-1 lg:row-start-1 bg-[#1A1A1F] border border-white/10 p-3 flex flex-col justify-between min-w-0">
                            <span className="font-space font-bold text-[22px] leading-none text-white tabular-nums">
                              {bentoTopLeftStat.value}
                            </span>
                            <p className="font-hanken text-[10px] text-[#A1A1AA] leading-tight line-clamp-2 mt-1">
                              <span className="font-semibold text-white">{bentoTopLeftStat.label}</span>
                              {bentoCenterPillar?.specValue ? ` — ${bentoCenterPillar.specValue}` : ''}
                            </p>
                          </div>
                        )}

                        {/* Bottom-Right Crimson Stat Card */}
                        {bentoBottomRightStat && (
                          <div className="order-3 lg:order-none col-span-1 lg:col-start-3 lg:row-start-3 bg-primary-container border border-white/15 p-3 flex flex-col justify-between min-w-0">
                            <span className="font-space font-bold text-[22px] leading-none text-white tabular-nums">
                              {bentoBottomRightStat.value}
                            </span>
                            <p className="font-hanken text-[10px] text-white/90 leading-tight line-clamp-2 mt-1">
                              <span className="font-semibold text-white">{bentoBottomRightStat.label}</span>
                              {bentoRightPillar?.specValue ? ` — ${bentoRightPillar.specValue}` : ''}
                            </p>
                          </div>
                        )}

                        {/* Bottom-Left Photo */}
                        <div className="relative order-4 lg:order-none col-span-1 lg:col-start-1 lg:row-start-2 lg:row-span-2 bg-[#18181C] border border-white/10 min-h-[96px] lg:min-h-0 overflow-hidden">
                          {bentoLeftPillar?.image && (
                            <img
                              src={bentoLeftPillar.image}
                              alt="Bottom-left showroom preview"
                              className="absolute inset-0 w-full h-full object-cover"
                            />
                          )}
                          <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 bg-black/75 font-space text-[8px] font-bold uppercase text-white">
                            LEFT PHOTO
                          </span>
                        </div>

                        {/* Top-Right Photo */}
                        <div className="relative order-5 lg:order-none col-span-1 lg:col-start-3 lg:row-start-1 lg:row-span-2 bg-[#18181C] border border-white/10 min-h-[96px] lg:min-h-0 overflow-hidden">
                          {bentoRightPillar?.image && (
                            <img
                              src={bentoRightPillar.image}
                              alt="Top-right showroom preview"
                              className="absolute inset-0 w-full h-full object-cover"
                            />
                          )}
                          <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 bg-black/75 font-space text-[8px] font-bold uppercase text-white">
                            RIGHT PHOTO
                          </span>
                        </div>
                      </div>

                      {/* Preview Bottom Editorial Row */}
                      <div className="pt-2 border-t border-white/10 grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
                        <div className="lg:col-span-5">
                          <div className="font-space font-bold text-[15px] leading-snug text-white">
                            <span className="block">{currentAboutSection.headlinePrefix}</span>
                            <span className="block text-[#A1A1AA]">
                              {currentAboutSection.headlineStroke}{' '}
                              <span className="text-primary-container">
                                {currentAboutSection.headlineAccent}
                              </span>
                            </span>
                          </div>
                        </div>
                        <div className="lg:col-span-7 space-y-1.5 font-hanken text-[11px] text-[#A1A1AA] leading-relaxed">
                          {bentoCenterPillar?.description && (
                            <p className="line-clamp-2">{bentoCenterPillar.description}</p>
                          )}
                          {bentoRightPillar?.description &&
                            bentoRightPillar.description !== bentoCenterPillar?.description && (
                              <p className="line-clamp-2">{bentoRightPillar.description}</p>
                            )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 01 // TOP INTRO SUBTITLE */}
                  <div className="pt-4 border-t border-[#E5E7EB] space-y-2.5">
                    <p className="font-space text-[10px] font-bold uppercase tracking-[0.14em] text-[#52525B]">
                      01 // TOP &ldquo;ABOUT US&rdquo; INTRO SUBTITLE
                    </p>
                    <textarea
                      rows={2}
                      value={siteProfile.aboutDescription}
                      onChange={(e) => updateProfileField('aboutDescription', e.target.value)}
                      placeholder="Short dealership intro shown directly under 'About Us' on the homepage..."
                      className="w-full px-3 py-2 bg-white border border-[#D4D4D8] font-hanken text-[13.5px] focus:border-[#111111] focus:outline-none"
                    />
                  </div>

                  {/* 02 // HOMEPAGE BENTO STAT CARDS (2 CARDS) */}
                  <div className="pt-4 border-t border-[#E5E7EB] space-y-3">
                    <p className="font-space text-[10px] font-bold uppercase tracking-[0.14em] text-[#52525B]">
                      02 // HOMEPAGE BENTO STAT CARDS
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Top-Left Dark Stat Card */}
                      {bentoTopLeftStat && (
                        <div className="bg-[#FAFAFA] border-2 border-[#111111] p-3.5 space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="px-2 py-0.5 bg-[#111111] text-white font-space text-[9.5px] font-bold uppercase">
                              TOP-LEFT DARK STAT CARD
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                              <label className="block font-space text-[9.5px] font-bold uppercase text-[#52525B] mb-1">
                                BIG NUMBER / VALUE
                              </label>
                              <input
                                type="text"
                                value={bentoTopLeftStat.value}
                                onChange={(e) =>
                                  updateAboutStatField(bentoTopLeftStatIdx, 'value', e.target.value)
                                }
                                placeholder="500+"
                                className="w-full px-3 py-1.5 bg-white border border-[#D4D4D8] font-anton text-[18px] tracking-wide focus:border-[#111111] focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="block font-space text-[9.5px] font-bold uppercase text-[#52525B] mb-1">
                                BOLD TITLE
                              </label>
                              <input
                                type="text"
                                value={bentoTopLeftStat.label}
                                onChange={(e) =>
                                  updateAboutStatField(bentoTopLeftStatIdx, 'label', e.target.value)
                                }
                                placeholder="UNITS RELEASED"
                                className="w-full px-3 py-2 bg-white border border-[#D4D4D8] font-space text-[12px] font-bold uppercase focus:border-[#111111] focus:outline-none"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="block font-space text-[9.5px] font-bold uppercase text-[#52525B] mb-1">
                              CARD DESCRIPTION NOTE
                            </label>
                            <input
                              type="text"
                              value={bentoCenterPillar?.specValue || ''}
                              onChange={(e) =>
                                updateAboutPillarField(
                                  bentoCenterPillarIdx,
                                  'specValue',
                                  e.target.value
                                )
                              }
                              placeholder="Complete OR/CR & same-day release"
                              className="w-full px-3 py-1.5 bg-white border border-[#D4D4D8] font-hanken text-[13px] focus:border-[#111111] focus:outline-none"
                            />
                          </div>
                        </div>
                      )}

                      {/* Bottom-Right Crimson Stat Card */}
                      {bentoBottomRightStat && (
                        <div className="bg-red-50/40 border-2 border-primary-container p-3.5 space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="px-2 py-0.5 bg-primary-container text-white font-space text-[9.5px] font-bold uppercase">
                              BOTTOM-RIGHT RED STAT CARD
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                              <label className="block font-space text-[9.5px] font-bold uppercase text-[#52525B] mb-1">
                                BIG NUMBER / VALUE
                              </label>
                              <input
                                type="text"
                                value={bentoBottomRightStat.value}
                                onChange={(e) =>
                                  updateAboutStatField(
                                    bentoBottomRightStatIdx,
                                    'value',
                                    e.target.value
                                  )
                                }
                                placeholder="100%"
                                className="w-full px-3 py-1.5 bg-white border border-[#D4D4D8] font-anton text-[18px] tracking-wide focus:border-[#111111] focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="block font-space text-[9.5px] font-bold uppercase text-[#52525B] mb-1">
                                BOLD TITLE
                              </label>
                              <input
                                type="text"
                                value={bentoBottomRightStat.label}
                                onChange={(e) =>
                                  updateAboutStatField(
                                    bentoBottomRightStatIdx,
                                    'label',
                                    e.target.value
                                  )
                                }
                                placeholder="VERIFIED PAPERS"
                                className="w-full px-3 py-2 bg-white border border-[#D4D4D8] font-space text-[12px] font-bold uppercase focus:border-[#111111] focus:outline-none"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="block font-space text-[9.5px] font-bold uppercase text-[#52525B] mb-1">
                              CARD DESCRIPTION NOTE
                            </label>
                            <input
                              type="text"
                              value={bentoRightPillar?.specValue || ''}
                              onChange={(e) =>
                                updateAboutPillarField(
                                  bentoRightPillarIdx,
                                  'specValue',
                                  e.target.value
                                )
                              }
                              placeholder="Toril & Polomolok showrooms"
                              className="w-full px-3 py-1.5 bg-white border border-[#D4D4D8] font-hanken text-[13px] focus:border-[#111111] focus:outline-none"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 03 // HOMEPAGE BENTO SHOWCASE PHOTOS (2 PHOTOS) */}
                  <div className="pt-4 border-t border-[#E5E7EB] space-y-3">
                    <p className="font-space text-[10px] font-bold uppercase tracking-[0.14em] text-[#52525B]">
                      03 // HOMEPAGE BENTO SHOWCASE PHOTOS (CENTER LOGO USES YOUR SITE LOGO)
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {[
                        {
                          label: 'BOTTOM-LEFT SHOWCASE PHOTO',
                          pillarIdx: 0,
                          pillar: bentoLeftPillar,
                        },
                        {
                          label: 'TOP-RIGHT SHOWCASE PHOTO',
                          pillarIdx: bentoRightPillarIdx,
                          pillar: bentoRightPillar,
                        },
                      ].map((slot) => (
                        <div
                          key={slot.label}
                          className="bg-[#FAFAFA] border border-[#E5E7EB] p-3.5 space-y-3"
                        >
                          <span className="inline-block px-2 py-0.5 bg-[#111111] text-white font-space text-[9.5px] font-bold uppercase">
                            {slot.label}
                          </span>
                          <div className="aspect-[16/10] w-full bg-[#111111] border border-[#D4D4D8] overflow-hidden flex items-center justify-center">
                            {slot.pillar?.image ? (
                              <img
                                src={slot.pillar.image}
                                alt={slot.label}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span className="font-space text-[10px] font-bold uppercase text-[#A1A1AA]">
                                NO PHOTO SELECTED
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <label className="inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-[#111111] hover:bg-primary-container text-white font-space text-[10px] font-bold uppercase cursor-pointer transition-colors">
                              <span className="material-symbols-outlined text-[15px]">upload</span>
                              <span>{uploadingImage ? 'UPLOADING...' : 'UPLOAD PHOTO'}</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  e.target.value = '';
                                  if (!file) return;
                                  profileDirtyRef.current = true;
                                  void handleFileUpload(file, (uploadedUrl) => {
                                    profileDirtyRef.current = true;
                                    updateAboutPillarField(slot.pillarIdx, 'image', uploadedUrl);
                                  });
                                }}
                              />
                            </label>
                            <select
                              value=""
                              onChange={(e) => {
                                if (e.target.value) {
                                  updateAboutPillarField(slot.pillarIdx, 'image', e.target.value);
                                }
                              }}
                              className="flex-1 min-w-[140px] px-2.5 py-1.5 bg-white border border-[#D4D4D8] font-hanken text-[12px] focus:border-[#111111] focus:outline-none"
                            >
                              <option value="">-- Choose Library Photo --</option>
                              {PRESET_BIKES_IMAGES.map((imgPath) => (
                                <option key={imgPath} value={imgPath}>
                                  {imgPath.split('/').pop()}
                                </option>
                              ))}
                            </select>
                          </div>
                          <input
                            type="text"
                            value={slot.pillar?.image || ''}
                            onChange={(e) =>
                              updateAboutPillarField(slot.pillarIdx, 'image', e.target.value)
                            }
                            placeholder="https://... or /uploads/..."
                            className="w-full px-3 py-1.5 bg-white border border-[#D4D4D8] font-hanken text-[12.5px] focus:border-[#111111] focus:outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 04 // BOTTOM EDITORIAL HEADLINE & STORY PARAGRAPHS */}
                  <div className="pt-4 border-t border-[#E5E7EB] space-y-3.5">
                    <p className="font-space text-[10px] font-bold uppercase tracking-[0.14em] text-[#52525B]">
                      04 // BOTTOM EDITORIAL HEADLINE &amp; STORY PARAGRAPHS
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                          HEADLINE LINE 1 (WHITE)
                        </label>
                        <input
                          type="text"
                          value={currentAboutSection.headlinePrefix}
                          onChange={(e) =>
                            updateAboutSectionField('headlinePrefix', e.target.value)
                          }
                          placeholder="AUTHENTIC TRACK & STREET"
                          className="w-full px-3 py-2 bg-white border border-[#D4D4D8] font-hanken text-[13.5px] focus:border-[#111111] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                          HEADLINE LINE 2 (GRAY)
                        </label>
                        <input
                          type="text"
                          value={currentAboutSection.headlineStroke}
                          onChange={(e) =>
                            updateAboutSectionField('headlineStroke', e.target.value)
                          }
                          placeholder="MOTORSPORT"
                          className="w-full px-3 py-2 bg-white border border-[#D4D4D8] font-hanken text-[13.5px] focus:border-[#111111] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                          HEADLINE ACCENT (RED)
                        </label>
                        <input
                          type="text"
                          value={currentAboutSection.headlineAccent}
                          onChange={(e) =>
                            updateAboutSectionField('headlineAccent', e.target.value)
                          }
                          placeholder="AUTHORITY"
                          className="w-full px-3 py-2 bg-white border border-[#D4D4D8] font-hanken text-[13.5px] focus:border-[#111111] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                          EDITORIAL PARAGRAPH 1 (TOP RIGHT)
                        </label>
                        <textarea
                          rows={3}
                          value={bentoCenterPillar?.description || ''}
                          onChange={(e) =>
                            updateAboutPillarField(
                              bentoCenterPillarIdx,
                              'description',
                              e.target.value
                            )
                          }
                          placeholder="First editorial paragraph shown on the bottom-right of the Homepage About section..."
                          className="w-full px-3 py-2 bg-white border border-[#D4D4D8] font-hanken text-[13px] focus:border-[#111111] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                          EDITORIAL PARAGRAPH 2 (BOTTOM RIGHT)
                        </label>
                        <textarea
                          rows={3}
                          value={bentoRightPillar?.description || ''}
                          onChange={(e) =>
                            updateAboutPillarField(
                              bentoRightPillarIdx,
                              'description',
                              e.target.value
                            )
                          }
                          placeholder="Second editorial paragraph shown below Paragraph 1..."
                          className="w-full px-3 py-2 bg-white border border-[#D4D4D8] font-hanken text-[13px] focus:border-[#111111] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* COLLAPSIBLE ADVANCED SETTINGS FOR FULL /#ABOUT-US PAGE */}
                  <div className="pt-4 border-t border-[#E5E7EB]">
                    <button
                      type="button"
                      onClick={() => setShowFullAboutPageAdvanced((prev) => !prev)}
                      className="w-full px-3.5 py-2.5 bg-[#F4F4F5] hover:bg-[#E4E4E7] border border-[#D4D4D8] flex items-center justify-between font-space text-[10.5px] font-extrabold uppercase tracking-wider text-[#111111] transition-colors cursor-pointer"
                    >
                      <span>
                        ADVANCED: FULL &ldquo;ABOUT US&rdquo; PAGE (#ABOUT-US) EXTRAS (PILLARS, ALL 4 STATS &amp; CTA)
                      </span>
                      <span className="material-symbols-outlined text-[18px]">
                        {showFullAboutPageAdvanced ? 'expand_less' : 'expand_more'}
                      </span>
                    </button>

                    {showFullAboutPageAdvanced && (
                      <div className="mt-4 space-y-5 p-4 bg-[#FAFAFA] border border-[#E5E7EB]">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                          <div>
                            <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                              ABOUT PAGE BADGE
                            </label>
                            <input
                              type="text"
                              value={siteProfile.aboutBadge}
                              onChange={(e) => updateProfileField('aboutBadge', e.target.value)}
                              placeholder="[ OFFICIAL DEALERSHIP • TORIL & POLOMOLOK ]"
                              className="w-full px-3 py-2 bg-white border border-[#D4D4D8] font-hanken text-[13.5px] focus:border-[#111111] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                              AUTHORIZED BRANDS STRIP
                            </label>
                            <input
                              type="text"
                              value={currentAboutSection.authorizedBrands}
                              onChange={(e) =>
                                updateAboutSectionField('authorizedBrands', e.target.value)
                              }
                              placeholder="FEATURED BRANDS: YAMAHA • HONDA • SUZUKI • KAWASAKI • TOYOTA • FORD"
                              className="w-full px-3 py-2 bg-white border border-[#D4D4D8] font-hanken text-[13.5px] focus:border-[#111111] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                              SHOWROOM CTA TITLE
                            </label>
                            <input
                              type="text"
                              value={currentAboutSection.ctaTitle}
                              onChange={(e) => updateAboutSectionField('ctaTitle', e.target.value)}
                              className="w-full px-3 py-2 bg-white border border-[#D4D4D8] font-hanken text-[13.5px] focus:border-[#111111] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                              SHOWROOM CTA SUBTITLE
                            </label>
                            <input
                              type="text"
                              value={currentAboutSection.ctaSubtitle}
                              onChange={(e) =>
                                updateAboutSectionField('ctaSubtitle', e.target.value)
                              }
                              className="w-full px-3 py-2 bg-white border border-[#D4D4D8] font-hanken text-[13.5px] focus:border-[#111111] focus:outline-none"
                            />
                          </div>
                        </div>

                        {/* All 4 Stats */}
                        <div className="space-y-2">
                          <p className="font-space text-[10px] font-bold uppercase text-[#52525B]">
                            ALL 4 STATS (STAT #2 &amp; #3 ALSO APPEAR ON HOMEPAGE BENTO)
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                            {currentAboutSection.stats.map((stat, idx) => (
                              <div
                                key={`adv-stat-${idx}`}
                                className="bg-white border border-[#E5E7EB] p-2.5 space-y-1.5"
                              >
                                <span className="font-space text-[9px] font-bold uppercase text-[#71717A]">
                                  STAT 0{idx + 1}
                                </span>
                                <input
                                  type="text"
                                  value={stat.value}
                                  onChange={(e) =>
                                    updateAboutStatField(idx, 'value', e.target.value)
                                  }
                                  className="w-full px-2 py-1 border border-[#D4D4D8] font-anton text-[15px]"
                                />
                                <input
                                  type="text"
                                  value={stat.label}
                                  onChange={(e) =>
                                    updateAboutStatField(idx, 'label', e.target.value)
                                  }
                                  className="w-full px-2 py-1 border border-[#D4D4D8] font-space text-[10.5px] font-bold uppercase"
                                />
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Pillar Tab Selector */}
                        <div className="space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-space text-[10px] font-bold uppercase text-[#52525B]">
                              ABOUT PAGE PILLARS ({currentAboutSection.pillars.length})
                            </p>
                            <div className="flex items-center gap-1.5">
                              {currentAboutSection.pillars.length < 6 && (
                                <button
                                  type="button"
                                  onClick={handleAddAboutPillar}
                                  className="px-2.5 py-1 bg-[#111111] hover:bg-primary-container text-white font-space text-[9.5px] font-bold uppercase cursor-pointer"
                                >
                                  + ADD PILLAR
                                </button>
                              )}
                              {currentAboutSection.pillars.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveAboutPillar(safeAboutPillarIdx)}
                                  className="px-2.5 py-1 bg-white hover:bg-red-50 text-red-700 border border-red-200 font-space text-[9.5px] font-bold uppercase cursor-pointer"
                                >
                                  REMOVE SELECTED
                                </button>
                              )}
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {currentAboutSection.pillars.map((pillar, idx) => (
                              <button
                                key={`${pillar.id}-${idx}`}
                                type="button"
                                onClick={() => setActiveAboutPillarEditIdx(idx)}
                                className={`px-2.5 py-1 font-space text-[10px] font-bold uppercase border cursor-pointer ${
                                  idx === safeAboutPillarIdx
                                    ? 'bg-primary-container text-white border-primary-container'
                                    : 'bg-white text-[#3F3F46] border-[#D4D4D8]'
                                }`}
                              >
                                {pillar.code || `PILLAR ${idx + 1}`}
                              </button>
                            ))}
                          </div>
                          {activeEditableAboutPillar && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3 bg-white border border-[#E5E7EB]">
                              <div>
                                <label className="block font-space text-[9.5px] font-bold uppercase text-[#52525B] mb-1">
                                  PILLAR CODE
                                </label>
                                <input
                                  type="text"
                                  value={activeEditableAboutPillar.code}
                                  onChange={(e) =>
                                    updateAboutPillarField(
                                      safeAboutPillarIdx,
                                      'code',
                                      e.target.value
                                    )
                                  }
                                  className="w-full px-2.5 py-1.5 border border-[#D4D4D8] font-hanken text-[13px]"
                                />
                              </div>
                              <div>
                                <label className="block font-space text-[9.5px] font-bold uppercase text-[#52525B] mb-1">
                                  PILLAR TITLE
                                </label>
                                <input
                                  type="text"
                                  value={activeEditableAboutPillar.title}
                                  onChange={(e) =>
                                    updateAboutPillarField(
                                      safeAboutPillarIdx,
                                      'title',
                                      e.target.value
                                    )
                                  }
                                  className="w-full px-2.5 py-1.5 border border-[#D4D4D8] font-hanken text-[13px]"
                                />
                              </div>
                              <div className="md:col-span-2">
                                <label className="block font-space text-[9.5px] font-bold uppercase text-[#52525B] mb-1">
                                  PILLAR DESCRIPTION
                                </label>
                                <textarea
                                  rows={2}
                                  value={activeEditableAboutPillar.description}
                                  onChange={(e) =>
                                    updateAboutPillarField(
                                      safeAboutPillarIdx,
                                      'description',
                                      e.target.value
                                    )
                                  }
                                  className="w-full px-2.5 py-1.5 border border-[#D4D4D8] font-hanken text-[13px]"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                );
              })()}

              {/* Social Media Links */}
              {profileSectionSubTab === 'social' && (
              <div className="bg-white border border-[#D4D4D8] p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3">
                  <div>
                    <h2 className="font-anton text-[20px] uppercase text-[#111111] leading-none">
                      SOCIAL MEDIA LINKS
                    </h2>
                    <p className="font-hanken text-[13px] text-[#52525B] mt-1">
                      Connect your official Facebook, Instagram, TikTok, and YouTube pages. Active links appear live in the storefront footer.
                    </p>
                  </div>
                  <span className="px-2.5 py-1 bg-[#F4F4F5] border border-[#D4D4D8] font-space text-[10px] font-bold uppercase text-[#52525B]">
                    STOREFRONT FOOTER &amp; HEADER
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(
                    [
                      {
                        field: 'facebookUrl',
                        label: 'FACEBOOK PAGE URL',
                        placeholder: 'https://www.facebook.com/jmccarmoto055',
                      },
                      {
                        field: 'instagramUrl',
                        label: 'INSTAGRAM PROFILE URL',
                        placeholder: 'https://www.instagram.com/jmccarmoto',
                      },
                      {
                        field: 'tiktokUrl',
                        label: 'TIKTOK PROFILE URL',
                        placeholder: 'https://www.tiktok.com/@jmccarmoto',
                      },
                      {
                        field: 'youtubeUrl',
                        label: 'YOUTUBE CHANNEL URL',
                        placeholder: 'https://www.youtube.com/@jmccarmoto',
                      },
                      {
                        field: 'googleReviewUrl',
                        label: 'GOOGLE REVIEW LINK OR PLACE ID',
                        placeholder: 'Paste Google Place ID (ChIJ...) or writereview URL',
                      },
                    ] as const
                  ).map((social) => {
                    const currentVal = siteProfile[social.field] || '';
                    return (
                      <div key={social.field}>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <label className="block font-space text-[10px] font-bold uppercase text-[#52525B]">
                            {social.label}
                          </label>
                          {currentVal.trim() && (
                            <a
                              href={formatSocialHref(currentVal)}
                              target="_blank"
                              rel="noreferrer"
                              className="font-space text-[10px] font-bold uppercase text-primary-container hover:underline shrink-0"
                            >
                              OPEN ↗
                            </a>
                          )}
                        </div>
                        <input
                          type="text"
                          value={currentVal}
                          onChange={(e) => updateProfileField(social.field, e.target.value)}
                          placeholder={social.placeholder}
                          className="w-full min-h-[44px] px-3 py-2 bg-white border border-[#D4D4D8] font-hanken text-[14px] focus:border-[#111111] focus:outline-none"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
              )}

              {profileSectionSubTab === 'map' && (() => {
                const safeIdx = Math.min(activeMapBranchEditIdx, currentMapLocations.length - 1);
                const activeLoc = currentMapLocations[safeIdx] || currentMapLocations[0];
                const previewEmbedUrl = buildOsmEmbedUrl(
                  activeLoc.lat,
                  activeLoc.lng,
                  activeLoc.zoomDelta
                );

                return (
                  <div className="space-y-5">
                    {/* Live Storefront Showroom Map Preview */}
                    <div className="bg-white border border-[#D4D4D8] overflow-hidden shadow-sm">
                      <div className="px-4 py-2.5 bg-[#18181B] text-white flex flex-wrap items-center justify-between gap-2">
                        <span className="font-space text-[10px] font-bold uppercase tracking-[0.18em]">
                          LIVE STOREFRONT FOOTER MAP PREVIEW
                        </span>
                        <span className="font-space text-[10px] text-emerald-400 uppercase tracking-wider">
                          {currentMapLocations.length} PINNED LOCATION
                          {currentMapLocations.length === 1 ? '' : 'S'}
                        </span>
                      </div>
                      <div className="p-4 sm:p-5 bg-[#FAFAFA] grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                        <div className="lg:col-span-5 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-space font-bold text-[13px] text-[#111111] flex items-center gap-1.5">
                              <span className="w-2 h-2 rounded-full bg-primary-container inline-block" />
                              <span>Showroom Map</span>
                            </span>
                            <div className="flex flex-wrap items-center gap-1">
                              {currentMapLocations.map((loc, idx) => (
                                <button
                                  key={loc.id}
                                  type="button"
                                  onClick={() => {
                                    setActiveMapBranchEditIdx(idx);
                                    setMapCoordPasteInput('');
                                    setMapCoordPasteNotice('');
                                  }}
                                  className={`px-2 py-0.5 font-space text-[10px] font-bold uppercase tracking-wider border transition-colors ${
                                    idx === safeIdx
                                      ? 'bg-[#111111] text-white border-[#111111]'
                                      : 'bg-[#F4F4F5] text-[#3F3F46] border-[#E5E7EB] hover:border-[#111111]'
                                  }`}
                                >
                                  {loc.tabLabel || `BRANCH ${idx + 1}`}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="border border-[#D4D4D8] bg-[#F4F4F5] overflow-hidden">
                            <div className="h-[200px] w-full relative bg-[#E4E4E7]">
                              <iframe
                                title={`${activeLoc.name} Map Preview`}
                                src={previewEmbedUrl}
                                loading="lazy"
                                className="w-full h-full border-0"
                              />
                            </div>
                            <div className="p-2.5 bg-[#FFFFFF] border-t border-[#E5E7EB] flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-space font-bold text-[11px] text-[#111111] truncate">
                                  {activeLoc.name}
                                </p>
                                <p className="font-hanken text-[11px] text-[#52525B] truncate">
                                  {activeLoc.address}
                                </p>
                              </div>
                              <a
                                href={
                                  activeLoc.directionsUrl ||
                                  buildGoogleMapsDirectionsUrl(activeLoc.lat, activeLoc.lng, activeLoc.name)
                                }
                                target="_blank"
                                rel="noreferrer"
                                className="px-2.5 py-1.5 bg-[#111111] hover:bg-primary-container text-white font-space text-[10px] font-bold uppercase tracking-wider shrink-0 transition-colors"
                              >
                                MAP ↗
                              </a>
                            </div>
                          </div>
                        </div>

                        {/* Branch Editor Panel */}
                        <div className="lg:col-span-7 bg-white border border-[#D4D4D8] p-4 sm:p-5 space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3">
                            <div>
                              <h2 className="font-anton text-[20px] uppercase text-[#111111] leading-none">
                                EDIT MAP LOCATION #{safeIdx + 1}
                              </h2>
                              <p className="font-hanken text-[12.5px] text-[#52525B] mt-1">
                                Add, edit, reorder, or remove pinned branches shown on the storefront Showroom Map.
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={handleAddMapLocation}
                              className="min-h-[38px] px-3.5 py-1.5 bg-primary-container hover:bg-[#111111] text-white font-space text-[10px] font-extrabold uppercase tracking-wider transition-colors shrink-0"
                            >
                              + ADD LOCATION
                            </button>
                          </div>

                          {/* Quick Paste Google Maps Link or Lat/Lng */}
                          <div className="bg-[#111111] text-white p-3.5 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-1">
                              <span className="font-space text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1.5">
                                <span className="material-symbols-outlined text-[15px] text-primary-container">
                                  location_on
                                </span>
                                <span>QUICK SET PIN FROM GOOGLE MAPS LINK OR COORDINATES</span>
                              </span>
                            </div>
                            <div className="flex flex-col sm:flex-row gap-2">
                              <input
                                type="text"
                                value={mapCoordPasteInput}
                                onChange={(e) => {
                                  setMapCoordPasteInput(e.target.value);
                                  if (mapCoordPasteNotice) setMapCoordPasteNotice('');
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleExtractMapCoordinates(safeIdx);
                                  }
                                }}
                                placeholder="Paste Google Maps link (...@7.0235,125.5020...) or '7.0235, 125.5020'"
                                className="flex-1 min-w-0 min-h-[40px] px-3 bg-[#18181B] border border-[#3F3F46] text-white placeholder:text-[#71717A] font-space text-[11px] focus:outline-none focus:border-primary-container"
                              />
                              <button
                                type="button"
                                onClick={() => handleExtractMapCoordinates(safeIdx)}
                                className="min-h-[40px] px-4 bg-primary-container hover:bg-white hover:text-[#111111] text-white font-space text-[10.5px] font-extrabold uppercase tracking-wider transition-colors shrink-0"
                              >
                                SET PIN
                              </button>
                            </div>
                            {mapCoordPasteNotice && (
                              <p
                                className={`font-space text-[10px] ${
                                  mapCoordPasteNotice.startsWith('✓')
                                    ? 'text-emerald-400'
                                    : 'text-amber-300'
                                }`}
                              >
                                {mapCoordPasteNotice}
                              </p>
                            )}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            <div>
                              <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                                PILL TAB LABEL *
                              </label>
                              <input
                                type="text"
                                value={activeLoc.tabLabel}
                                onChange={(e) =>
                                  updateMapLocationField(
                                    safeIdx,
                                    'tabLabel',
                                    e.target.value.toUpperCase()
                                  )
                                }
                                placeholder="e.g. TORIL"
                                className="w-full min-h-[42px] px-3 py-2 bg-white border border-[#D4D4D8] font-space text-[12px] font-bold uppercase focus:border-[#111111] focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                                SHOWROOM / BRANCH NAME *
                              </label>
                              <input
                                type="text"
                                value={activeLoc.name}
                                onChange={(e) =>
                                  updateMapLocationField(safeIdx, 'name', e.target.value)
                                }
                                placeholder="e.g. Toril Davao Showroom"
                                className="w-full min-h-[42px] px-3 py-2 bg-white border border-[#D4D4D8] font-hanken text-[13px] focus:border-[#111111] focus:outline-none"
                              />
                            </div>

                            <div className="sm:col-span-2">
                              <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                                BRANCH ADDRESS *
                              </label>
                              <input
                                type="text"
                                value={activeLoc.address}
                                onChange={(e) =>
                                  updateMapLocationField(safeIdx, 'address', e.target.value)
                                }
                                placeholder="e.g. McArthur Highway, Toril, Davao City, Davao del Sur"
                                className="w-full min-h-[42px] px-3 py-2 bg-white border border-[#D4D4D8] font-hanken text-[13px] focus:border-[#111111] focus:outline-none"
                              />
                            </div>

                            <div>
                              <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                                LATITUDE *
                              </label>
                              <input
                                type="number"
                                step="0.0001"
                                value={activeLoc.lat}
                                onChange={(e) => {
                                  const nextLat = parseFloat(e.target.value);
                                  if (Number.isFinite(nextLat)) {
                                    updateMapLocationField(safeIdx, 'lat', nextLat);
                                  }
                                }}
                                className="w-full min-h-[42px] px-3 py-2 bg-white border border-[#D4D4D8] font-space text-[12px] tabular-nums focus:border-[#111111] focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                                LONGITUDE *
                              </label>
                              <input
                                type="number"
                                step="0.0001"
                                value={activeLoc.lng}
                                onChange={(e) => {
                                  const nextLng = parseFloat(e.target.value);
                                  if (Number.isFinite(nextLng)) {
                                    updateMapLocationField(safeIdx, 'lng', nextLng);
                                  }
                                }}
                                className="w-full min-h-[42px] px-3 py-2 bg-white border border-[#D4D4D8] font-space text-[12px] tabular-nums focus:border-[#111111] focus:outline-none"
                              />
                            </div>

                            <div>
                              <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                                MAP ZOOM LEVEL
                              </label>
                              <select
                                value={String(activeLoc.zoomDelta)}
                                onChange={(e) =>
                                  updateMapLocationField(
                                    safeIdx,
                                    'zoomDelta',
                                    Number(e.target.value) || 0.01
                                  )
                                }
                                className="w-full min-h-[42px] px-3 py-2 bg-white border border-[#D4D4D8] font-space text-[12px] font-bold focus:border-[#111111] focus:outline-none"
                              >
                                <option value="0.004">Street Level (Very Close)</option>
                                <option value="0.01">Neighborhood (Default)</option>
                                <option value="0.025">District Overview</option>
                                <option value="0.06">City Wide</option>
                              </select>
                            </div>

                            <div>
                              <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                                GOOGLE MAPS DIRECTIONS LINK
                              </label>
                              <input
                                type="url"
                                value={activeLoc.directionsUrl}
                                onChange={(e) =>
                                  updateMapLocationField(safeIdx, 'directionsUrl', e.target.value)
                                }
                                placeholder="https://www.google.com/maps/..."
                                className="w-full min-h-[42px] px-3 py-2 bg-white border border-[#D4D4D8] font-space text-[11px] focus:border-[#111111] focus:outline-none"
                              />
                            </div>
                          </div>

                          {/* Reorder & Remove Controls */}
                          <div className="pt-3 border-t border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={safeIdx === 0}
                                onClick={() => handleMoveMapLocation(safeIdx, -1)}
                                className="min-h-[36px] px-3 py-1 bg-[#F4F4F5] hover:bg-[#111111] hover:text-white disabled:opacity-40 border border-[#D4D4D8] font-space text-[10px] font-bold uppercase transition-colors"
                              >
                                ← MOVE LEFT
                              </button>
                              <button
                                type="button"
                                disabled={safeIdx >= currentMapLocations.length - 1}
                                onClick={() => handleMoveMapLocation(safeIdx, 1)}
                                className="min-h-[36px] px-3 py-1 bg-[#F4F4F5] hover:bg-[#111111] hover:text-white disabled:opacity-40 border border-[#D4D4D8] font-space text-[10px] font-bold uppercase transition-colors"
                              >
                                MOVE RIGHT →
                              </button>
                            </div>
                            <button
                              type="button"
                              disabled={currentMapLocations.length <= 1}
                              onClick={() => handleRemoveMapLocation(safeIdx)}
                              className="min-h-[36px] px-3 py-1 bg-white hover:bg-primary-container hover:text-white disabled:opacity-40 text-primary-container border border-[#D4D4D8] hover:border-primary-container font-space text-[10px] font-bold uppercase transition-colors"
                            >
                              REMOVE LOCATION
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Sticky/Persistent Form Actions Bar across all Profile Sub-Tabs */}
              <div className="bg-white border border-[#D4D4D8] p-4 sm:p-5 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmResetSiteProfile(true)}
                  className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 bg-white hover:bg-[#F4F4F5] text-[#111111] border border-[#D4D4D8] font-space text-[11px] font-bold uppercase tracking-wider transition-colors"
                >
                  RESET TO JMC CARMOTO DEFAULTS
                </button>

                <button
                  type="submit"
                  disabled={savingProfile}
                  className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 bg-primary-container hover:bg-[#111111] disabled:opacity-60 text-white font-space text-[12px] font-extrabold uppercase tracking-wider transition-colors"
                >
                  {savingProfile ? 'SAVING PROFILE...' : 'SAVE WEBSITE PROFILE'}
                </button>
              </div>
            </form>
            </>
            )}
          </div>
        )}
      </div>

      {/* ==========================================
          MODAL 0: VEHICLE INFORMATION DETAILS MODAL
      =========================================== */}
      {activeViewingProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="vehicle-info-modal-title"
          onClick={() => {
            setModalActionMenuOpen(null);
            setViewingProduct(null);
          }}
          className="fixed inset-0 z-50 bg-black/80 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto no-scrollbar"
        >
          {(() => {
            const item = activeViewingProduct;
            const catMeta =
              PRODUCT_CATEGORY_META[item.categoryKey] ||
              PRODUCT_CATEGORY_META['underbone-clutch'];
            const photos = Array.from(
              new Set(
                [item.image, ...(Array.isArray(item.galleryImages) ? item.galleryImages : [])]
                  .map((u) => String(u || '').trim())
                  .filter(Boolean)
              )
            );
            const safePhotoIdx = photos.length > 0 ? Math.min(viewingPhotoIdx, photos.length - 1) : 0;
            const currentPhoto = photos[safePhotoIdx] || '';

            return (
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  if (modalActionMenuOpen) setModalActionMenuOpen(null);
                }}
                className="bg-[#FFFFFF] text-[#111111] border-2 border-[#111111] shadow-[8px_8px_0px_#111111] max-w-4xl w-full my-0 sm:my-auto max-h-[92dvh] md:h-[min(640px,88dvh)] flex flex-col overflow-hidden"
              >
                {/* Sticky Dark Header */}
                <div className="bg-[#111111] text-white px-4 sm:px-5 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 shrink-0 relative z-20">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        id="vehicle-info-modal-title"
                        className="font-anton text-[18px] sm:text-[20px] uppercase tracking-wide leading-none truncate"
                      >
                        VEHICLE INFORMATION
                      </span>
                      <span className="px-2 py-0.5 bg-white/10 border border-white/20 font-space text-[10px] font-bold uppercase tabular-nums shrink-0">
                        {item.sku}
                      </span>
                    </div>
                    <span className="font-space text-[9.5px] text-[#A1A1AA] uppercase tracking-wider block mt-0.5 truncate">
                      {item.brand} • {catMeta.label}
                    </span>
                  </div>

                  {/* Header Right: Homepage Feature Toggle + 3-Dots Dropdown + Close */}
                  <div className="flex items-center gap-2 shrink-0 ml-auto">
                    <div className="flex items-center gap-1.5 bg-[#18181B] border border-[#27272A] px-2 py-1">
                      <span className="hidden md:inline font-space text-[9px] font-bold uppercase text-[#A1A1AA] tracking-wider whitespace-nowrap">
                        HOMEPAGE FEATURE
                      </span>
                      <button
                        type="button"
                        disabled={togglingNewArrivalId === item.id}
                        onClick={() => void handleToggleNewArrival(item)}
                        title="Toggle Homepage New Arrival Feature"
                        className={`px-2 py-1 border font-space text-[9.5px] font-bold uppercase tracking-wider whitespace-nowrap transition-colors disabled:opacity-50 ${
                          item.isNewArrival !== false
                            ? 'bg-primary-container hover:bg-white hover:text-[#111111] text-white border-primary-container'
                            : 'bg-[#27272A] hover:border-white text-[#D4D4D8] border-[#3F3F46]'
                        }`}
                      >
                        {togglingNewArrivalId === item.id
                          ? '...'
                          : item.isNewArrival !== false
                            ? '★ NEW ARRIVAL'
                            : 'STANDARD'}
                      </button>
                    </div>

                    {/* 3-Dots Action Dropdown */}
                    <div className="relative" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        aria-label="Vehicle actions menu"
                        aria-haspopup="menu"
                        aria-expanded={modalActionMenuOpen === 'info'}
                        onClick={() =>
                          setModalActionMenuOpen((prev) => (prev === 'info' ? null : 'info'))
                        }
                        className={`w-10 h-10 flex items-center justify-center border transition-colors ${
                          modalActionMenuOpen === 'info'
                            ? 'bg-primary-container border-primary-container text-white'
                            : 'bg-[#18181B] hover:bg-primary-container border-[#27272A] text-white'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[20px]">more_vert</span>
                      </button>

                      {modalActionMenuOpen === 'info' && (
                        <div
                          role="menu"
                          className="absolute right-0 top-[calc(100%+6px)] z-50 w-52 bg-[#FFFFFF] text-[#111111] border-2 border-[#111111] shadow-[6px_6px_0px_#111111] divide-y divide-[#E5E7EB]"
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setModalActionMenuOpen(null);
                              setInfoMetaProduct(item);
                            }}
                            className="w-full px-3.5 py-2.5 bg-white hover:bg-[#111111] hover:text-white text-left font-space text-[11px] font-bold uppercase tracking-wider flex items-center gap-2 transition-colors"
                          >
                            <span className="material-symbols-outlined text-[16px]">info</span>
                            <span>INFORMATION</span>
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setModalActionMenuOpen(null);
                              setViewingProduct(null);
                              openEditProductModal(item);
                            }}
                            className="w-full px-3.5 py-2.5 bg-white hover:bg-[#111111] hover:text-white text-left font-space text-[11px] font-bold uppercase tracking-wider flex items-center gap-2 transition-colors"
                          >
                            <span className="material-symbols-outlined text-[16px]">edit</span>
                            <span>EDIT VEHICLE</span>
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setModalActionMenuOpen(null);
                              setViewingProduct(null);
                              handleDeleteProduct(item);
                            }}
                            className="w-full px-3.5 py-2.5 bg-white hover:bg-primary-container hover:text-white text-primary-container text-left font-space text-[11px] font-bold uppercase tracking-wider flex items-center gap-2 transition-colors"
                          >
                            <span className="material-symbols-outlined text-[16px]">delete</span>
                            <span>DELETE VEHICLE</span>
                          </button>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setModalActionMenuOpen(null);
                        setViewingProduct(null);
                      }}
                      className="min-h-[40px] px-3 py-1.5 bg-[#18181B] hover:bg-primary-container border border-[#27272A] text-white font-space text-[11px] font-bold uppercase tracking-wider transition-colors shrink-0"
                    >
                      CLOSE ✕
                    </button>
                  </div>
                </div>

                {/* Responsive Split Body: Full Scroll on Mobile, Right-Side-Only Scroll on Tablet/Desktop */}
                <div className="flex-1 min-h-0 overflow-y-auto md:overflow-hidden grid grid-cols-1 md:grid-cols-12">
                  {/* Left Column: Pinned Photo Gallery (No Upload Label) */}
                  <div className="md:col-span-5 p-4 sm:p-6 md:border-r md:border-[#E5E7EB] space-y-3 md:overflow-y-auto no-scrollbar">
                      <div className="aspect-[4/3] w-full bg-[#F4F4F5] border border-[#D4D4D8] relative overflow-hidden flex items-center justify-center">
                        {currentPhoto && !viewingImageError ? (
                          <img
                            src={currentPhoto}
                            alt={item.name}
                            onError={() => setViewingImageError(true)}
                            className="w-full h-full object-contain p-2 bg-white"
                          />
                        ) : (
                          <div className="flex flex-col items-center justify-center text-center px-4 py-6 text-[#71717A]">
                            <span className="material-symbols-outlined text-[36px] mb-1.5">
                              directions_car
                            </span>
                            <span className="font-space text-[10px] font-bold uppercase">
                              NO PREVIEW AVAILABLE
                            </span>
                          </div>
                        )}

                        {photos.length > 1 && (
                          <>
                            <button
                              type="button"
                              aria-label="Previous photo"
                              onClick={() => {
                                setViewingImageError(false);
                                setViewingPhotoIdx((prev) =>
                                  prev <= 0 ? photos.length - 1 : prev - 1
                                );
                              }}
                              className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-[#111111]/80 hover:bg-primary-container text-white flex items-center justify-center transition-colors"
                            >
                              <span className="material-symbols-outlined text-[18px]">
                                chevron_left
                              </span>
                            </button>
                            <button
                              type="button"
                              aria-label="Next photo"
                              onClick={() => {
                                setViewingImageError(false);
                                setViewingPhotoIdx((prev) =>
                                  prev >= photos.length - 1 ? 0 : prev + 1
                                );
                              }}
                              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-[#111111]/80 hover:bg-primary-container text-white flex items-center justify-center transition-colors"
                            >
                              <span className="material-symbols-outlined text-[18px]">
                                chevron_right
                              </span>
                            </button>
                            <span className="absolute bottom-2 right-2 px-2 py-0.5 bg-[#111111]/85 text-white font-space text-[9.5px] font-bold tabular-nums">
                              {safePhotoIdx + 1} / {photos.length}
                            </span>
                          </>
                        )}
                      </div>

                      {photos.length > 1 && (
                        <div className="grid grid-cols-4 gap-1.5">
                          {photos.map((photoUrl, idx) => (
                            <button
                              key={`${photoUrl}-${idx}`}
                              type="button"
                              onClick={() => {
                                setViewingImageError(false);
                                setViewingPhotoIdx(idx);
                              }}
                              className={`relative aspect-[4/3] bg-white border overflow-hidden ${
                                idx === safePhotoIdx
                                  ? 'border-2 border-primary-container'
                                  : 'border-[#D4D4D8] hover:border-[#111111]'
                              }`}
                            >
                              <img
                                src={photoUrl}
                                alt={`${item.name} photo ${idx + 1}`}
                                className="w-full h-full object-contain p-0.5"
                              />
                            </button>
                          ))}
                        </div>
                      )}
                  </div>

                  {/* Right Column: Independently Scrollable Vehicle Details */}
                  <div className="md:col-span-7 p-4 sm:p-6 pt-0 md:pt-6 space-y-4 min-w-0 md:h-full md:overflow-y-auto">
                      {/* Title & Price Header */}
                      <div className="border-b border-[#E5E7EB] pb-3.5 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-space text-[11px] font-extrabold uppercase text-primary-container tracking-wider">
                            {item.brand}
                          </span>
                          <span className="px-2 py-0.5 bg-[#111111] text-white font-space text-[9.5px] font-bold uppercase tracking-wider">
                            {item.categoryBadge || catMeta.badge}
                          </span>
                        </div>
                        <h3 className="font-anton text-[22px] sm:text-[26px] uppercase text-[#111111] leading-tight break-words">
                          {item.name}
                        </h3>
                        <div className="flex flex-wrap items-baseline justify-between gap-2 pt-1">
                          <span className="font-anton text-[26px] sm:text-[30px] text-primary-container leading-none tabular-nums">
                            {item.price}
                          </span>
                          {item.monthlyPrice && (
                            <span className="px-2.5 py-1 bg-emerald-50 border border-emerald-200 font-space text-[10px] font-bold text-emerald-700 uppercase">
                              ✓ {item.monthlyPrice}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Description / Unit Notes */}
                      <div className="bg-[#FAFAFA] border border-[#E5E7EB] p-3.5">
                        <span className="block font-space text-[9.5px] font-bold uppercase text-[#6B7280] tracking-wider mb-1">
                          DESCRIPTION / UNIT NOTES
                        </span>
                        <p className="font-hanken text-[13px] text-[#27272A] leading-relaxed whitespace-pre-line break-words">
                          {item.description?.trim()
                            ? item.description
                            : 'No additional notes provided for this unit.'}
                        </p>
                      </div>

                      {/* Specifications Chips */}
                      {(() => {
                        const specItems =
                          Array.isArray(item.telemetrySpecs) && item.telemetrySpecs.length > 0
                            ? item.telemetrySpecs
                            : [
                                { label: 'CATEGORY', value: catMeta.label },
                                {
                                  label: 'TRANSMISSION',
                                  value: item.transmissionType || catMeta.defaultTransmission,
                                },
                                {
                                  label: 'ENGINE',
                                  value: item.engineSpec || 'Standard Factory Spec',
                                },
                                { label: 'SKU', value: item.sku || '—' },
                              ];
                        return (
                          <div>
                            <span className="block font-space text-[9.5px] font-bold uppercase text-[#6B7280] tracking-wider mb-1.5">
                              ADDITIONAL SPECIFICATIONS
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {specItems.map((spec, idx) => (
                                <span
                                  key={`${spec.label}-${idx}`}
                                  className="px-2.5 py-1 bg-[#F4F4F5] border border-[#D4D4D8] font-space text-[10px] text-[#111111]"
                                >
                                  <strong className="uppercase text-[#52525B]">{spec.label}:</strong>{' '}
                                  {spec.value}
                                </span>
                              ))}
                            </div>
                          </div>
                        );
                      })()}
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* ==========================================
          MODAL 0B: RECORD & SOURCE INFORMATION MODAL
      =========================================== */}
      {activeInfoMetaProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="record-source-info-title"
          onClick={() => setInfoMetaProduct(null)}
          className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto no-scrollbar"
        >
          {(() => {
            const item = activeInfoMetaProduct;
            const catMeta =
              PRODUCT_CATEGORY_META[item.categoryKey] ||
              PRODUCT_CATEGORY_META['underbone-clutch'];
            const allPhotos = Array.from(
              new Set(
                [item.image, ...(Array.isArray(item.galleryImages) ? item.galleryImages : [])]
                  .map((u) => String(u || '').trim())
                  .filter(Boolean)
              )
            );

            const classifySource = (url: string) => {
              const lower = url.toLowerCase();
              if (/fbcdn\.net|facebook\.com|fb\.com|\/api\/fb-img|fbid=/.test(lower)) {
                return {
                  type: 'fb',
                  label: 'FACEBOOK LINK',
                  badgeClass: 'bg-[#1877F2] text-white border-[#1877F2]',
                };
              }
              if (lower.startsWith('/uploads/') || lower.startsWith('uploads/')) {
                return {
                  type: 'upload',
                  label: 'UPLOADED FILE',
                  badgeClass: 'bg-emerald-600 text-white border-emerald-600',
                };
              }
              if (lower.startsWith('data:image/')) {
                return {
                  type: 'base64',
                  label: 'INLINE BASE64',
                  badgeClass: 'bg-amber-600 text-white border-amber-600',
                };
              }
              if (lower.includes('cloudinary.com')) {
                return {
                  type: 'cloudinary',
                  label: 'CLOUDINARY UPLOAD',
                  badgeClass: 'bg-indigo-600 text-white border-indigo-600',
                };
              }
              return {
                type: 'external',
                label: 'EXTERNAL URL',
                badgeClass: 'bg-[#111111] text-white border-[#111111]',
              };
            };

            const classifiedPhotos = allPhotos.map((url) => ({
              url,
              ...classifySource(url),
            }));
            const uniqueTypes = Array.from(new Set(classifiedPhotos.map((p) => p.type)));
            const overallSource =
              classifiedPhotos.length === 0
                ? {
                    label: 'NO IMAGE ATTACHED',
                    desc: 'No uploaded file or external link is currently attached to this vehicle.',
                    badgeClass: 'bg-[#71717A] text-white',
                  }
                : uniqueTypes.length > 1
                  ? {
                      label: 'MIXED (FB LINKS & UPLOADS)',
                      desc: 'This vehicle combines multiple image sources across its gallery.',
                      badgeClass: 'bg-[#111111] text-white',
                    }
                  : uniqueTypes[0] === 'fb'
                    ? {
                        label: 'FACEBOOK LINK-ONLY',
                        desc: 'Images are served directly via Facebook links (zero local disk storage).',
                        badgeClass: 'bg-[#1877F2] text-white',
                      }
                    : uniqueTypes[0] === 'upload'
                      ? {
                          label: 'UPLOADED TO SERVER (/UPLOADS/)',
                          desc: 'Images were directly uploaded and stored under static /uploads/.',
                          badgeClass: 'bg-emerald-600 text-white',
                        }
                      : uniqueTypes[0] === 'cloudinary'
                        ? {
                            label: 'CLOUDINARY CLOUD UPLOAD',
                            desc: 'Images were uploaded and hosted via Cloudinary CDN.',
                            badgeClass: 'bg-indigo-600 text-white',
                          }
                        : uniqueTypes[0] === 'base64'
                          ? {
                              label: 'INLINE BASE64 BLOB',
                              desc: 'Images are embedded directly inside the database record.',
                              badgeClass: 'bg-amber-600 text-white',
                            }
                          : {
                              label: 'EXTERNAL IMAGE LINK',
                              desc: 'Images are linked from an external web URL.',
                              badgeClass: 'bg-[#111111] text-white',
                            };

            const payloadBytes = new TextEncoder().encode(JSON.stringify(item)).length;

            return (
              <div
                onClick={(e) => e.stopPropagation()}
                className="bg-[#FFFFFF] text-[#111111] border-2 border-[#111111] shadow-[8px_8px_0px_#111111] max-w-2xl w-full my-0 sm:my-auto max-h-[92dvh] flex flex-col overflow-hidden"
              >
                {/* Sticky Dark Header */}
                <div className="bg-[#111111] text-white px-4 sm:px-5 py-3 flex items-center justify-between gap-3 shrink-0">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-[18px] text-primary-container shrink-0">
                        info
                      </span>
                      <span
                        id="record-source-info-title"
                        className="font-anton text-[18px] sm:text-[20px] uppercase tracking-wide leading-none truncate"
                      >
                        RECORD &amp; SOURCE INFORMATION
                      </span>
                    </div>
                    <span className="font-space text-[9.5px] text-[#A1A1AA] uppercase tracking-wider block mt-0.5 truncate">
                      {item.brand} • {item.name} ({item.sku})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInfoMetaProduct(null)}
                    className="min-h-[40px] px-3 py-1.5 bg-[#18181B] hover:bg-primary-container border border-[#27272A] text-white font-space text-[11px] font-bold uppercase tracking-wider transition-colors shrink-0"
                  >
                    CLOSE ✕
                  </button>
                </div>

                {/* Scrollable Body */}
                <div className="overflow-y-auto p-4 sm:p-5 space-y-4">
                  {/* Primary Image Source Banner */}
                  <div className="bg-[#FAFAFA] border border-[#E5E7EB] p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-space text-[9.5px] font-bold uppercase text-[#6B7280] tracking-wider">
                        MEDIA SOURCE TYPE
                      </span>
                      <span
                        className={`px-2.5 py-0.5 font-space text-[10px] font-extrabold uppercase tracking-wider ${overallSource.badgeClass}`}
                      >
                        {overallSource.label}
                      </span>
                    </div>
                    <p className="font-hanken text-[12.5px] text-[#52525B] leading-snug">
                      {overallSource.desc}
                    </p>
                  </div>

                  {/* Record Metadata Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="bg-[#F9FAFB] border border-[#E5E7EB] px-3 py-2.5">
                      <span className="flex items-center gap-1 font-space text-[9px] font-bold uppercase text-[#6B7280] tracking-wider">
                        <span className="material-symbols-outlined text-[13px] text-primary-container">
                          calendar_today
                        </span>
                        <span>DATE UPLOADED</span>
                      </span>
                      <span className="block font-space text-[12px] font-extrabold text-[#111111] tabular-nums mt-1">
                        {formatAdminDateTime(item.createdAt || item.updatedAt)}
                      </span>
                    </div>
                    <div className="bg-[#F9FAFB] border border-[#E5E7EB] px-3 py-2.5">
                      <span className="flex items-center gap-1 font-space text-[9px] font-bold uppercase text-[#6B7280] tracking-wider">
                        <span className="material-symbols-outlined text-[13px] text-[#52525B]">
                          update
                        </span>
                        <span>LAST UPDATED DATE</span>
                      </span>
                      <span className="block font-space text-[12px] font-extrabold text-[#111111] tabular-nums mt-1">
                        {formatAdminDateTime(item.updatedAt || item.createdAt)}
                      </span>
                    </div>
                    <div className="bg-[#F9FAFB] border border-[#E5E7EB] px-3 py-2.5">
                      <span className="block font-space text-[9px] font-bold uppercase text-[#6B7280] tracking-wider">
                        DATABASE RECORD ID
                      </span>
                      <span className="block font-space text-[11px] font-bold text-[#111111] tabular-nums mt-0.5 break-all">
                        {item.id}
                      </span>
                    </div>
                    <div className="bg-[#F9FAFB] border border-[#E5E7EB] px-3 py-2.5">
                      <span className="block font-space text-[9px] font-bold uppercase text-[#6B7280] tracking-wider">
                        SKU &amp; CATEGORY KEY
                      </span>
                      <span className="block font-space text-[11px] font-bold text-[#111111] tabular-nums mt-0.5">
                        {item.sku} • <span className="uppercase text-[#52525B]">{item.categoryKey}</span>
                      </span>
                    </div>
                    <div className="bg-[#F9FAFB] border border-[#E5E7EB] px-3 py-2.5">
                      <span className="block font-space text-[9px] font-bold uppercase text-[#6B7280] tracking-wider">
                        HOMEPAGE FEATURE
                      </span>
                      <span className="block font-space text-[11px] font-bold text-[#111111] mt-0.5">
                        {item.isNewArrival !== false ? '★ FEATURED IN NEW ARRIVALS' : 'STANDARD LISTING'}
                      </span>
                    </div>
                    <div className="bg-[#F9FAFB] border border-[#E5E7EB] px-3 py-2.5">
                      <span className="block font-space text-[9px] font-bold uppercase text-[#6B7280] tracking-wider">
                        RECORD PAYLOAD &amp; PHOTOS
                      </span>
                      <span className="block font-space text-[11px] font-bold text-[#111111] tabular-nums mt-0.5">
                        {formatBytesReadable(payloadBytes)} • {classifiedPhotos.length} PHOTO
                        {classifiedPhotos.length === 1 ? '' : 'S'}
                      </span>
                    </div>
                    <div className="bg-[#F9FAFB] border border-[#E5E7EB] px-3 py-2.5">
                      <span className="block font-space text-[9px] font-bold uppercase text-[#6B7280] tracking-wider">
                        DOCUMENTS / PAPERS
                      </span>
                      <span className="block font-hanken text-[12px] font-semibold text-emerald-700 mt-0.5">
                        {item.monthlyPrice || '—'}
                      </span>
                    </div>
                    <div className="bg-[#F9FAFB] border border-[#E5E7EB] px-3 py-2.5">
                      <span className="block font-space text-[9px] font-bold uppercase text-[#6B7280] tracking-wider">
                        CATEGORY &amp; TRANSMISSION
                      </span>
                      <span className="block font-hanken text-[12px] font-semibold text-[#111111] mt-0.5">
                        {catMeta.label} • {item.transmissionType || catMeta.defaultTransmission}
                      </span>
                    </div>
                  </div>

                  {/* Per-Photo Source Breakdown */}
                  <div className="border border-[#E5E7EB] bg-[#FFFFFF]">
                    <div className="px-3.5 py-2.5 bg-[#F9FAFB] border-b border-[#E5E7EB] flex items-center justify-between gap-2">
                      <span className="font-space text-[10px] font-extrabold uppercase tracking-wider text-[#111111]">
                        ATTACHED IMAGE SOURCES ({classifiedPhotos.length})
                      </span>
                      <span className="font-space text-[9px] font-bold text-[#6B7280] uppercase">
                        LINK / FILE AUDIT
                      </span>
                    </div>
                    {classifiedPhotos.length === 0 ? (
                      <div className="p-4 text-center font-space text-[11px] text-[#71717A] uppercase">
                        NO IMAGES ATTACHED TO THIS RECORD
                      </div>
                    ) : (
                      <div className="divide-y divide-[#E5E7EB]">
                        {classifiedPhotos.map((photo, idx) => (
                          <div
                            key={`${photo.url}-${idx}`}
                            className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              <span className="font-space text-[10px] font-extrabold text-[#71717A] tabular-nums shrink-0">
                                #{idx + 1}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 border font-space text-[9px] font-bold uppercase whitespace-nowrap shrink-0 ${photo.badgeClass}`}
                              >
                                {photo.label}
                              </span>
                              <span
                                title={photo.url}
                                className="font-space text-[10.5px] text-[#3F3F46] truncate min-w-0"
                              >
                                {photo.type === 'base64'
                                  ? `data:image/... (${formatBytesReadable(photo.url.length)})`
                                  : photo.url}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  void navigator.clipboard?.writeText(photo.url);
                                  setCopiedMetaUrl(photo.url);
                                  window.setTimeout(() => {
                                    setCopiedMetaUrl((curr) => (curr === photo.url ? '' : curr));
                                  }, 1800);
                                }}
                                className="px-2 py-1 bg-[#F4F4F5] hover:bg-[#111111] hover:text-white border border-[#D4D4D8] font-space text-[9.5px] font-bold uppercase transition-colors"
                              >
                                {copiedMetaUrl === photo.url ? 'COPIED ✓' : 'COPY'}
                              </button>
                              {photo.type !== 'base64' && (
                                <a
                                  href={photo.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2 py-1 bg-[#111111] hover:bg-primary-container text-white font-space text-[9.5px] font-bold uppercase transition-colors"
                                >
                                  OPEN ↗
                                </a>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Footer */}
                <div className="border-t border-[#E5E7EB] bg-[#FAFAFA] px-4 sm:px-5 py-3 flex justify-end shrink-0 pb-safe">
                  <button
                    type="button"
                    onClick={() => setInfoMetaProduct(null)}
                    className="w-full sm:w-auto min-h-[40px] px-5 py-2 bg-[#111111] hover:bg-primary-container text-white font-space text-[11px] font-extrabold uppercase tracking-wider transition-colors"
                  >
                    DONE
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* ==========================================
          MODAL 1: CREATE / EDIT PRODUCT
      =========================================== */}
      {editingProduct && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => {
            if (modalActionMenuOpen) setModalActionMenuOpen(null);
          }}
          className="fixed inset-0 z-50 bg-black/80 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto no-scrollbar"
        >
          <div
            onPaste={handleProductPhotoPaste}
            onClick={() => {
              if (modalActionMenuOpen) setModalActionMenuOpen(null);
            }}
            className="bg-[#FFFFFF] text-[#111111] border-2 border-[#111111] shadow-[8px_8px_0px_#111111] max-w-4xl w-full my-0 sm:my-auto max-h-[94dvh] overflow-y-auto no-scrollbar pb-safe"
          >
            {/* Sticky Dark Header Bar */}
            <div className="bg-[#111111] text-white px-4 sm:px-5 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sticky top-0 z-20">
              <span className="font-anton text-[18px] sm:text-[20px] uppercase tracking-wide truncate">
                {isNewProduct
                  ? 'ADD NEW VEHICLE / PRODUCT'
                  : `EDIT VEHICLE • ${editingProduct.sku || ''}`}
              </span>

              <div className="flex items-center gap-2 shrink-0 ml-auto">
                {/* Homepage Feature Toggle in Header */}
                <div className="flex items-center gap-1.5 bg-[#18181B] border border-[#27272A] px-2 py-1">
                  <span className="hidden md:inline font-space text-[9px] font-bold uppercase text-[#A1A1AA] tracking-wider whitespace-nowrap">
                    HOMEPAGE FEATURE
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingProduct({
                        ...editingProduct,
                        isNewArrival: editingProduct.isNewArrival === false,
                      })
                    }
                    className={`px-2 py-1 border font-space text-[9.5px] font-bold uppercase tracking-wider whitespace-nowrap transition-colors ${
                      editingProduct.isNewArrival !== false
                        ? 'bg-primary-container hover:bg-white hover:text-[#111111] text-white border-primary-container'
                        : 'bg-[#27272A] hover:border-white text-[#D4D4D8] border-[#3F3F46]'
                    }`}
                  >
                    {editingProduct.isNewArrival !== false ? '★ NEW ARRIVAL' : 'STANDARD'}
                  </button>
                </div>

                {/* 3-Dots Action Dropdown (for existing vehicles) */}
                {!isNewProduct && editingProduct.id && (() => {
                  const matchedProduct = products.find((p) => p.id === editingProduct.id);
                  if (!matchedProduct) return null;
                  return (
                    <div className="relative" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        aria-label="Vehicle actions menu"
                        aria-haspopup="menu"
                        aria-expanded={modalActionMenuOpen === 'edit'}
                        onClick={() =>
                          setModalActionMenuOpen((prev) => (prev === 'edit' ? null : 'edit'))
                        }
                        className={`w-10 h-10 flex items-center justify-center border transition-colors ${
                          modalActionMenuOpen === 'edit'
                            ? 'bg-primary-container border-primary-container text-white'
                            : 'bg-[#18181B] hover:bg-primary-container border-[#27272A] text-white'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[20px]">more_vert</span>
                      </button>

                      {modalActionMenuOpen === 'edit' && (
                        <div
                          role="menu"
                          className="absolute right-0 top-[calc(100%+6px)] z-50 w-52 bg-[#FFFFFF] text-[#111111] border-2 border-[#111111] shadow-[6px_6px_0px_#111111] divide-y divide-[#E5E7EB]"
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setModalActionMenuOpen(null);
                              setInfoMetaProduct(matchedProduct);
                            }}
                            className="w-full px-3.5 py-2.5 bg-white hover:bg-[#111111] hover:text-white text-left font-space text-[11px] font-bold uppercase tracking-wider flex items-center gap-2 transition-colors"
                          >
                            <span className="material-symbols-outlined text-[16px]">info</span>
                            <span>INFORMATION</span>
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => setModalActionMenuOpen(null)}
                            className="w-full px-3.5 py-2.5 bg-[#F4F4F5] text-left font-space text-[11px] font-extrabold uppercase tracking-wider flex items-center justify-between gap-2 text-[#111111]"
                          >
                            <span className="inline-flex items-center gap-2">
                              <span className="material-symbols-outlined text-[16px] text-primary-container">
                                edit
                              </span>
                              <span>EDIT VEHICLE</span>
                            </span>
                            <span className="px-1.5 py-0.5 bg-[#111111] text-white text-[8.5px] font-bold">
                              ACTIVE
                            </span>
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setModalActionMenuOpen(null);
                              setEditingProduct(null);
                              handleDeleteProduct(matchedProduct);
                            }}
                            className="w-full px-3.5 py-2.5 bg-white hover:bg-primary-container hover:text-white text-primary-container text-left font-space text-[11px] font-bold uppercase tracking-wider flex items-center gap-2 transition-colors"
                          >
                            <span className="material-symbols-outlined text-[16px]">delete</span>
                            <span>DELETE VEHICLE</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}

                <button
                  type="button"
                  onClick={() => {
                    setModalActionMenuOpen(null);
                    handleCloseProductModal();
                  }}
                  className="min-h-[40px] px-3 py-1.5 bg-[#18181B] hover:bg-primary-container border border-[#27272A] text-white font-space text-[11px] font-bold uppercase tracking-wider transition-colors shrink-0"
                >
                  CLOSE ✕
                </button>
              </div>
            </div>

            {(() => {
              const activeCatKey = editingProduct.categoryKey || 'underbone-clutch';
              const catMeta =
                PRODUCT_CATEGORY_META[activeCatKey] ?? PRODUCT_CATEGORY_META['underbone-clutch'];
              const numericPrice = Number(editingProduct.numericPrice || 0);
              const formattedPreviewPrice =
                numericPrice > 0
                  ? `₱${numericPrice.toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}`
                  : '₱0.00';
              const previewPapers =
                String(editingProduct.monthlyPrice || '').trim() ||
                'Complete Papers (OR/CR & DOS)';
              const previewBrand =
                (isCreatingBrand && newBrandInput.trim()
                  ? newBrandInput
                  : editingProduct.brand || ''
                )
                  .trim()
                  .toUpperCase() || 'BRAND NAME';

              const allProductPhotos = urlInputs.map((u) => u.trim()).filter(Boolean);
              const activePreviewPhoto =
                allProductPhotos[activePhotoIdx] ||
                allProductPhotos[0] ||
                editingProduct.image ||
                '';
              const activeSlotIdx = (() => {
                if (!activePreviewPhoto) return 0;
                const found = urlInputs.findIndex((u) => u.trim() === activePreviewPhoto);
                return found >= 0 ? found : 0;
              })();

              return (
                <form
                  onSubmit={handleSaveProduct}
                  className="p-5 grid grid-cols-1 md:grid-cols-12 gap-5"
                >
                  {/* Full-Width Quick Import from Facebook Post Link Bar */}
                  <div className="md:col-span-12 bg-[#111111] text-white border border-[#27272A] p-3.5 sm:p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center justify-center w-6 h-6 bg-[#1877F2] text-white font-space text-[12px] font-extrabold">
                          f
                        </span>
                        <span className="font-space text-[11px] font-extrabold uppercase tracking-wider text-white">
                          QUICK IMPORT FROM FACEBOOK POST LINK
                        </span>
                      </div>
                      <span className="font-space text-[9px] uppercase tracking-wider text-[#A1A1AA]">
                        LINK-ONLY MODE • ZERO DISK IMAGE STORAGE
                      </span>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="url"
                        value={fbPostUrlInput}
                        onChange={(e) => {
                          setFbPostUrlInput(e.target.value);
                          if (fbImportError) setFbImportError('');
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleImportFacebookPost();
                          }
                        }}
                        placeholder="Paste public Facebook post link (e.g. https://www.facebook.com/share/p/1Kpmaxi7fe/)"
                        className="flex-1 min-w-0 h-10 px-3 bg-[#18181B] border border-[#3F3F46] text-white placeholder:text-[#71717A] font-space text-[11px] focus:outline-none focus:border-primary-container"
                      />
                      <button
                        type="button"
                        disabled={importingFbPost || !fbPostUrlInput.trim()}
                        onClick={() => void handleImportFacebookPost()}
                        className="h-10 px-5 bg-[#1877F2] hover:bg-primary-container disabled:opacity-50 text-white font-space text-[11px] font-extrabold uppercase tracking-wider transition-colors shrink-0 inline-flex items-center justify-center gap-1.5"
                      >
                        {importingFbPost ? (
                          <>
                            <span className="material-symbols-outlined text-[16px] animate-spin">
                              progress_activity
                            </span>
                            <span>IMPORTING...</span>
                          </>
                        ) : (
                          <>
                            <span className="material-symbols-outlined text-[16px]">
                              download
                            </span>
                            <span>IMPORT FB POST</span>
                          </>
                        )}
                      </button>
                    </div>
                    {fbImportError && (
                      <div className="px-3 py-1.5 bg-red-950/80 border border-red-500/50 text-red-200 font-space text-[10px]">
                        ⚠ {fbImportError}
                      </div>
                    )}
                    {fbImportSuccess && (
                      <div className="px-3 py-1.5 bg-emerald-950/80 border border-emerald-500/50 text-emerald-200 font-space text-[10px]">
                        ✓ {fbImportSuccess}
                      </div>
                    )}
                  </div>

                  {/* Left Column: Photo Uploader & Multi-Link Inputs */}
                  <div className="md:col-span-5 flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <span className="font-space text-[10px] font-bold uppercase text-[#52525B]">
                        VEHICLE PHOTO PREVIEW
                      </span>
                      {allProductPhotos.length > 0 && (
                        <span className="font-space text-[9px] font-bold uppercase text-[#71717A] tabular-nums">
                          {Math.min(activePhotoIdx + 1, allProductPhotos.length)} /{' '}
                          {allProductPhotos.length} PHOTOS
                        </span>
                      )}
                    </div>

                    {/* Interactive 4:3 Vehicle Photo Frame */}
                    <div className="aspect-[4/3] w-full bg-[#F4F4F5] border border-[#D4D4D8] relative overflow-hidden group flex items-center justify-center">
                      {resolvingUrlSlot !== null ? (
                        <div className="flex flex-col items-center justify-center text-center px-5 py-6">
                          <span className="material-symbols-outlined text-[34px] text-primary-container animate-spin mb-2">
                            progress_activity
                          </span>
                          <span className="font-space text-[11px] font-bold uppercase text-[#111111]">
                            IMPORTING IMAGE FROM LINK...
                          </span>
                          <span className="font-hanken text-[12px] text-[#71717A] mt-1">
                            Fetching &amp; saving photo to {siteProfile.siteName || 'JMC CarMoto'} library
                          </span>
                        </div>
                      ) : activePreviewPhoto ? (
                        <>
                          {!imageLoadError ? (
                            <img
                              src={activePreviewPhoto}
                              alt={editingProduct.name || 'Vehicle preview'}
                              onError={() => setImageLoadError(true)}
                              className="w-full h-full object-contain p-3 bg-white"
                            />
                          ) : (
                            <div className="flex flex-col items-center justify-center text-center px-5 py-6">
                              <span className="material-symbols-outlined text-[34px] text-primary-container mb-2">
                                broken_image
                              </span>
                              <span className="font-space text-[11px] font-bold uppercase text-[#111111]">
                                UNABLE TO LOAD IMAGE URL
                              </span>
                              <span className="font-hanken text-[12px] text-[#71717A] mt-1 leading-snug">
                                Click <strong>LOAD</strong> next to the link to import it, press{' '}
                                <strong>Ctrl+V</strong> with a copied image, or upload a file below.
                              </span>
                            </div>
                          )}
                          <div className="absolute top-2 right-2 flex items-center gap-1.5">
                            <label className="cursor-pointer px-2 py-1 bg-[#111111]/85 hover:bg-primary-container text-white font-space text-[9px] font-bold uppercase transition-colors">
                              CHANGE
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => handleProductPhotoFile(e, activeSlotIdx)}
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => {
                                const next = [...urlInputsRef.current];
                                if (activeSlotIdx >= 0 && activeSlotIdx < next.length) {
                                  next[activeSlotIdx] = '';
                                }
                                applyUrlSlots(next);
                              }}
                              className="px-2 py-1 bg-white/95 hover:bg-primary-container text-[#111111] hover:text-white border border-[#D4D4D8] font-space text-[9px] font-bold uppercase transition-colors"
                            >
                              REMOVE
                            </button>
                          </div>
                        </>
                      ) : (
                        <div className="flex flex-col items-center justify-center text-center px-5 py-6">
                          <span className="material-symbols-outlined text-[36px] text-[#71717A] mb-2">
                            add_a_photo
                          </span>
                          <span className="font-space text-[11px] font-bold uppercase text-[#111111]">
                            NO VEHICLE PHOTO SELECTED
                          </span>
                          <span className="font-hanken text-[12px] text-[#71717A] mt-1">
                            Upload a photo, paste any image or Facebook link below, or press{' '}
                            <strong>Ctrl+V</strong> with a copied photo
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Multi-Photo Thumbnail Switcher */}
                    {allProductPhotos.length > 0 && (
                      <div className="grid grid-cols-4 gap-1.5">
                        {allProductPhotos.map((photoUrl, photoIdx) => {
                          const isCurrent = photoIdx === activePhotoIdx;
                          return (
                            <div
                              key={`${photoUrl}-${photoIdx}`}
                              className={`relative border aspect-[4/3] bg-white overflow-hidden cursor-pointer ${
                                isCurrent
                                  ? 'border-2 border-primary-container'
                                  : 'border-[#D4D4D8] hover:border-[#111111]'
                              }`}
                              onClick={() => setActivePhotoIdx(photoIdx)}
                            >
                              <img
                                src={photoUrl}
                                alt={`Photo ${photoIdx + 1}`}
                                className="w-full h-full object-contain p-1"
                              />
                              <span className="absolute bottom-0.5 left-0.5 px-1 bg-black/75 text-white font-space text-[8px] font-bold">
                                #{photoIdx + 1}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Primary Upload Button */}
                    <label className="w-full py-2.5 px-3 bg-[#111111] hover:bg-primary-container text-white font-space text-[11px] font-bold uppercase tracking-wider text-center cursor-pointer transition-colors flex items-center justify-center gap-2">
                      <span className="material-symbols-outlined text-[16px]">upload</span>
                      <span>
                        {uploadingImage ? 'UPLOADING PHOTO...' : 'UPLOAD VEHICLE PHOTO ↑'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleProductPhotoFile(e)}
                      />
                    </label>

                    {/* Multiple Image Link Inputs (Supports Direct URLs & Facebook Photo Links) */}
                    <div className="space-y-2.5">
                      {urlInputs.map((slotVal, idx) => (
                        <div key={`url-slot-${idx}`}>
                          <label className="block font-space text-[9px] font-bold uppercase text-[#6B7280] mb-1">
                            {idx === 0
                              ? 'OR PASTE IMAGE URL 1 (DIRECT OR FACEBOOK PHOTO LINK)'
                              : idx === 1
                              ? 'PASTE ANOTHER IMAGE URL / LINK 2 (OPTIONAL)'
                              : `IMAGE URL / LINK ${idx + 1} (OPTIONAL)`}
                          </label>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              placeholder={
                                idx === 0
                                  ? 'https://www.facebook.com/photo/?fbid=... or https://...'
                                  : 'Paste another photo link (optional)...'
                              }
                              value={slotVal}
                              onChange={(e) => {
                                const next = [...urlInputsRef.current];
                                while (next.length <= idx) next.push('');
                                next[idx] = e.target.value;
                                setUrlResolveError('');
                                applyUrlSlots(next, e.target.value.trim() ? idx : undefined);
                              }}
                              onPaste={(e) => {
                                const hasImgFile = Array.from(e.clipboardData?.files || []).some(
                                  (f) => f.type.startsWith('image/')
                                );
                                if (hasImgFile) return;
                                const pastedText =
                                  e.clipboardData?.getData('text')?.trim() || '';
                                if (/^(https?:\/\/|data:image\/)/i.test(pastedText)) {
                                  e.preventDefault();
                                  const next = [...urlInputsRef.current];
                                  while (next.length <= idx) next.push('');
                                  next[idx] = pastedText;
                                  applyUrlSlots(next, idx);
                                  void handleResolveImageUrl(pastedText, idx);
                                }
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  void handleResolveImageUrl(slotVal, idx);
                                }
                              }}
                              className="flex-1 min-w-0 h-9 px-2.5 border border-[#D4D4D8] font-space text-[11px] focus:outline-none focus:border-primary-container"
                            />
                            <button
                              type="button"
                              disabled={!slotVal.trim() || resolvingUrlSlot === idx}
                              onClick={() => void handleResolveImageUrl(slotVal, idx)}
                              className="h-9 px-2.5 bg-[#111111] hover:bg-primary-container disabled:opacity-40 text-white font-space text-[9px] font-bold uppercase tracking-wider shrink-0 transition-colors"
                            >
                              {resolvingUrlSlot === idx ? '...' : 'LOAD'}
                            </button>
                            {idx >= 2 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const next = urlInputsRef.current.filter((_, i) => i !== idx);
                                  applyUrlSlots(next);
                                }}
                                aria-label={`Remove image link ${idx + 1}`}
                                className="h-9 px-2 border border-[#D4D4D8] hover:border-primary-container hover:text-primary-container font-space text-[10px] font-bold shrink-0"
                              >
                                ✕
                              </button>
                            )}
                          </div>
                        </div>
                      ))}

                      {urlResolveError && (
                        <div className="px-2.5 py-1.5 bg-red-50 border border-red-200 text-red-700 font-space text-[10px]">
                          {urlResolveError}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => applyUrlSlots([...urlInputsRef.current, ''])}
                        className="w-full py-1.5 px-3 border border-dashed border-[#A1A1AA] hover:border-primary-container text-[#52525B] hover:text-primary-container font-space text-[10px] font-bold uppercase tracking-wider transition-colors"
                      >
                        + ADD ANOTHER IMAGE LINK
                      </button>
                    </div>
                  </div>

                  {/* Right Column: Live Summary Card (Top) + Vehicle Details Form */}
                  <div className="md:col-span-7 flex flex-col justify-between gap-4">
                    {/* Live Storefront Card Summary Preview (Top of Form) */}
                    <div className="border border-[#E5E7EB] bg-[#FAFAFA] p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-space text-[9px] font-bold uppercase text-[#6B7280] tracking-wider">
                            LIVE CARD PREVIEW
                          </span>
                          <span className="px-2 py-0.5 bg-[#111111] text-white font-space text-[9px] font-bold uppercase tracking-wider">
                            {editingProduct.categoryBadge || catMeta.badge}
                          </span>
                          {editingProduct.isNewArrival !== false && (
                            <span className="px-2 py-0.5 bg-primary-container text-white font-space text-[9px] font-bold uppercase tracking-wider">
                              ★ NEW ARRIVAL
                            </span>
                          )}
                        </div>
                        <span className="font-space text-[10px] font-bold text-[#71717A] tabular-nums whitespace-nowrap shrink-0">
                          {editingProduct.sku || 'SKU'}
                        </span>
                      </div>

                      <div>
                        <div className="font-space text-[10px] font-bold uppercase text-primary-container">
                          {previewBrand}
                        </div>
                        <div className="font-anton text-[18px] text-[#111111] uppercase leading-tight line-clamp-2">
                          {editingProduct.name?.trim() || 'Vehicle Model Name'}
                        </div>
                      </div>

                      <div className="flex items-baseline justify-between gap-2 pt-1.5 border-t border-[#E5E7EB]">
                        <span className="font-anton text-[20px] text-[#111111] tabular-nums">
                          {formattedPreviewPrice}
                        </span>
                        <span className="font-space text-[10px] font-bold text-emerald-700 uppercase text-right">
                          ✓ {previewPapers}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <span className="px-2 py-0.5 bg-white border border-[#D4D4D8] font-space text-[9px] text-[#3F3F46] truncate max-w-full">
                          {catMeta.label}
                        </span>
                        <span className="px-2 py-0.5 bg-white border border-[#D4D4D8] font-space text-[9px] text-[#3F3F46] truncate max-w-full">
                          {editingProduct.transmissionType || catMeta.defaultTransmission}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                      CATEGORY *
                    </label>
                    <CustomSelect
                      value={editingProduct.categoryKey || 'underbone-clutch'}
                      onChange={(nextVal) => {
                        const nextCat = nextVal as AdminProductItem['categoryKey'];
                        const nextMeta = PRODUCT_CATEGORY_META[nextCat];
                        setEditingProduct({
                          ...editingProduct,
                          categoryKey: nextCat,
                          categoryBadge: nextMeta?.badge || '',
                          transmissionType: nextMeta?.defaultTransmission || 'Manual Transmission',
                        });
                      }}
                      options={(
                        Object.keys(PRODUCT_CATEGORY_META) as Array<
                          AdminProductItem['categoryKey']
                        >
                      ).map((catKey) => ({
                        value: catKey,
                        label: PRODUCT_CATEGORY_META[catKey].label,
                        badge: PRODUCT_CATEGORY_META[catKey].badge,
                      }))}
                      headerTitle="CHOOSE VEHICLE CATEGORY"
                      className="w-full"
                    />
                  </div>

                  <div>
                    <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                      TRANSMISSION TYPE
                    </label>
                    <CustomSelect
                      value={editingProduct.transmissionType || 'Manual Transmission'}
                      onChange={(nextVal) =>
                        setEditingProduct({
                          ...editingProduct,
                          transmissionType: nextVal as AdminProductItem['transmissionType'],
                        })
                      }
                      options={[
                        { value: 'Manual Transmission', label: 'Manual Transmission', badge: 'MANUAL' },
                        { value: 'Semi-Auto Underbone', label: 'Semi-Auto Underbone', badge: 'SEMI-AUTO' },
                        { value: 'Automatic Scooter', label: 'Automatic Scooter', badge: 'SCOOTER' },
                        { value: 'Automatic / CVT Car', label: 'Automatic / CVT Car', badge: 'CVT / AT' },
                        { value: '4x4 Off-Road / AT', label: '4x4 Off-Road / AT', badge: '4X4' },
                      ]}
                      headerTitle="CHOOSE TRANSMISSION TYPE"
                      className="w-full"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-space text-[10px] font-bold uppercase text-[#52525B]">
                        BRAND *
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setIsCreatingBrand((prev) => !prev);
                          setNewBrandInput('');
                        }}
                        className="font-space text-[10px] font-bold uppercase text-primary-container hover:underline"
                      >
                        {isCreatingBrand ? 'SELECT EXISTING' : '+ CREATE BRAND'}
                      </button>
                    </div>
                    {isCreatingBrand ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          autoFocus
                          placeholder="Enter new brand name..."
                          value={newBrandInput}
                          onChange={(e) => setNewBrandInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              void handleCreateBrand();
                            }
                          }}
                          className="flex-1 min-w-0 h-10 px-3 border border-[#D4D4D8] font-space text-[12px] uppercase focus:outline-none focus:border-primary-container"
                        />
                        <button
                          type="button"
                          disabled={savingBrand || !newBrandInput.trim()}
                          onClick={handleCreateBrand}
                          className="h-10 px-3 bg-[#111111] hover:bg-primary-container disabled:opacity-50 text-white font-space text-[11px] font-bold uppercase transition-colors shrink-0"
                        >
                          {savingBrand ? '...' : 'ADD'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsCreatingBrand(false);
                            setNewBrandInput('');
                          }}
                          className="h-10 px-2.5 border border-[#D4D4D8] hover:bg-[#F4F4F5] font-space text-[11px] font-bold"
                          title="Cancel"
                        >
                          ✕
                        </button>
                      </div>
                    ) : (
                      (() => {
                        const normalizedBrand = String(editingProduct.brand || '')
                          .trim()
                          .toUpperCase();
                        const brandOptions = Array.from(
                          new Set([
                            ...brands,
                            ...(normalizedBrand ? [normalizedBrand] : []),
                          ])
                        ).sort();
                        return (
                          <select
                            required
                            value={normalizedBrand || brandOptions[0] || ''}
                            onChange={(e) => {
                              if (e.target.value === '__CREATE_NEW__') {
                                setIsCreatingBrand(true);
                                setNewBrandInput('');
                              } else {
                                setEditingProduct({ ...editingProduct, brand: e.target.value });
                              }
                            }}
                            className="w-full h-10 px-3 border border-[#D4D4D8] bg-white font-space text-[12px] font-bold focus:outline-none focus:border-primary-container"
                          >
                            {brandOptions.map((brandOption) => (
                              <option key={brandOption} value={brandOption}>
                                {brandOption}
                              </option>
                            ))}
                            <option value="__CREATE_NEW__">+ Create New Brand...</option>
                          </select>
                        );
                      })()
                    )}
                  </div>

                  <div>
                    <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                      SKU CODE *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. ML-123456"
                      value={editingProduct.sku || ''}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, sku: e.target.value })
                      }
                      className="w-full h-10 px-3 border border-[#D4D4D8] font-space text-[12px] focus:outline-none focus:border-primary-container"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                      MODEL NAME *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Yamaha Sniper 155R / Honda Civic RS"
                      value={editingProduct.name || ''}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, name: e.target.value })
                      }
                      className="w-full h-10 px-3 border border-[#D4D4D8] font-space text-[12px] focus:outline-none focus:border-primary-container"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-space text-[10px] font-bold uppercase text-[#52525B]">
                        CASH PRICE (PHP) *
                      </label>
                      {Number(editingProduct.numericPrice || 0) > 0 && (
                        <span className="font-space text-[10px] font-bold text-primary-container tabular-nums">
                          ₱{Number(editingProduct.numericPrice).toLocaleString('en-US')}
                        </span>
                      )}
                    </div>
                    <input
                      type="number"
                      required
                      min={1}
                      placeholder="e.g. 125900"
                      value={editingProduct.numericPrice ? editingProduct.numericPrice : ''}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          numericPrice: e.target.value === '' ? 0 : Number(e.target.value),
                        })
                      }
                      className="w-full h-10 px-3 border border-[#D4D4D8] font-space text-[12px] focus:outline-none focus:border-primary-container"
                    />
                  </div>

                  <div>
                    <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                      DOWNPAYMENT / FINANCING OR PAPERS *
                    </label>
                    <input
                      type="text"
                      required
                      list="product-document-presets"
                      placeholder="e.g., DP ₱165K • ₱32,234/mo (4Y) or Complete Papers"
                      value={editingProduct.monthlyPrice || ''}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, monthlyPrice: e.target.value })
                      }
                      className="w-full h-10 px-3 border border-[#D4D4D8] bg-white font-space text-[12px] font-bold text-[#111111] focus:outline-none focus:border-primary-container"
                    />
                    <datalist id="product-document-presets">
                      {PRODUCT_DOCUMENT_OPTIONS.map((docOption) => (
                        <option key={docOption} value={docOption} />
                      ))}
                    </datalist>
                    <p className="font-hanken text-[10.5px] text-[#71717A] mt-1">
                      Type a custom Downpayment / Monthly rate or click the field to pick a Papers preset.
                    </p>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1">
                      DESCRIPTION / UNIT NOTES
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Optional unit description, promo terms, or branch availability..."
                      value={editingProduct.description || ''}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, description: e.target.value })
                      }
                      className="w-full p-3 border border-[#D4D4D8] font-space text-[12px] focus:outline-none focus:border-primary-container resize-none"
                    />
                  </div>

                  {/* Feature in Homepage New Arrivals Toggle */}
                  <div className="sm:col-span-2">
                    <label className="flex items-center justify-between gap-3 p-3 bg-[#FAFAFA] border border-[#D4D4D8] cursor-pointer hover:border-[#111111] transition-colors">
                      <div className="min-w-0">
                        <span className="block font-space text-[11px] font-extrabold uppercase text-[#111111] tracking-wider">
                          FEATURE IN HOMEPAGE NEW ARRIVALS
                        </span>
                        <span className="block font-hanken text-[12px] text-[#52525B] mt-0.5">
                          Show this unit with a NEW ARRIVAL badge at the front of the homepage{' '}
                          {activeCatKey === 'cars' ? 'New Arrival Cars & 4x4' : 'New Arrival Motors'}{' '}
                          carousel.
                        </span>
                      </div>
                      <div className="shrink-0 flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={editingProduct.isNewArrival !== false}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              isNewArrival: e.target.checked,
                            })
                          }
                          className="sr-only peer"
                        />
                        <div className="w-11 h-6 bg-[#D4D4D8] peer-checked:bg-primary-container relative transition-colors">
                          <span
                            className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white transition-transform ${
                              editingProduct.isNewArrival !== false ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </div>
                      </div>
                    </label>
                  </div>
                </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-[#E5E7EB]">
                  <button
                    type="button"
                    onClick={handleCloseProductModal}
                    className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-4 py-2 border border-[#D4D4D8] font-space text-[11px] font-bold uppercase hover:bg-[#F4F4F5] transition-colors"
                  >
                    CANCEL
                  </button>
                  <button
                    type="submit"
                    disabled={savingProduct}
                    className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-6 py-2 bg-primary-container hover:bg-[#111111] text-white font-space text-[11px] font-extrabold uppercase transition-colors"
                  >
                    {savingProduct ? 'SAVING...' : 'SAVE PRODUCT →'}
                  </button>
                </div>
              </div>
            </form>
              );
            })()}
          </div>
        </div>
      )}

      {/* ==========================================
          MODAL 2: CREATE / EDIT HERO SLIDE IMAGE & CROPPER (SQLITE)
      =========================================== */}
      {editingSlide && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/80 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto no-scrollbar"
        >
          <div
            onPaste={(e) => {
              const clipboardFiles = Array.from(e.clipboardData?.files || []);
              let imageFile = clipboardFiles.find((f) => f.type.startsWith('image/'));
              if (!imageFile && e.clipboardData?.items) {
                const imageItem = Array.from(e.clipboardData.items).find((item) =>
                  item.type.startsWith('image/')
                );
                if (imageItem) {
                  imageFile = imageItem.getAsFile() || undefined;
                }
              }
              if (imageFile) {
                e.preventDefault();
                openCropperWithFile(imageFile);
              }
            }}
            className="bg-[#FFFFFF] text-[#111111] border-2 border-[#111111] max-w-4xl w-full p-3.5 sm:p-4 my-0 sm:my-auto max-h-[94dvh] overflow-y-auto no-scrollbar pb-safe shadow-[4px_4px_0px_#111111] sm:shadow-[8px_8px_0px_#111111]"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#E5E7EB] pb-2.5 mb-3">
              <div className="min-w-0">
                <h2 className="font-anton text-[20px] sm:text-[24px] uppercase leading-none">
                  {isNewSlide
                    ? 'ADD HERO SLIDE IMAGE'
                    : `EDIT HERO SLIDE #${editingSlide.sortOrder ?? 1}`}
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowSlideSizeInfo((prev) => !prev)}
                  aria-expanded={showSlideSizeInfo}
                  aria-label="Toggle recommended banner size information"
                  title="Recommended banner size & aspect ratio info"
                  className={`h-11 sm:h-8 px-2.5 border font-space text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1 transition-colors ${
                    showSlideSizeInfo
                      ? 'bg-primary-container text-white border-primary-container'
                      : 'bg-[#F4F4F5] hover:bg-[#111111] text-[#111111] hover:text-white border-[#D4D4D8] hover:border-[#111111]'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">info</span>
                  <span>INFO</span>
                  <span
                    className={`material-symbols-outlined text-[14px] transition-transform duration-200 ${
                      showSlideSizeInfo ? 'rotate-180' : ''
                    }`}
                  >
                    expand_more
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowSlideSizeInfo(false);
                    closeSlideModal();
                  }}
                  className="w-11 h-11 sm:w-8 sm:h-8 shrink-0 bg-[#111111] hover:bg-primary-container text-white font-space text-xs font-bold transition-colors"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* COLLAPSIBLE SLIDE-DOWN HERO SLIDE DIMENSION & RATIO GUIDE */}
            <div
              className={`grid transition-all duration-200 ease-out ${
                showSlideSizeInfo
                  ? 'grid-rows-[1fr] opacity-100 mb-4'
                  : 'grid-rows-[0fr] opacity-0 mb-0 pointer-events-none'
              }`}
            >
              <div className="overflow-hidden">
                <div className="p-3 bg-[#F4F4F5] border-l-4 border-primary-container flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-primary-container text-[18px]">aspect_ratio</span>
                      <span className="font-space text-[11px] font-extrabold uppercase tracking-wider text-[#111111]">
                        RECOMMENDED SIZE: 1440 × 470 PX OR 2880 × 940 PX (2X HD PNG)
                      </span>
                    </div>
                    <p className="font-space text-[10px] text-[#52525B] pl-6 leading-relaxed">
                      The storefront carousel automatically scales to the exact <strong>1440 : 470</strong> aspect ratio (~3.06:1) across laptops and monitors with zero side cut-off. Export as <strong>PNG</strong> at <strong>2880 × 940 px</strong> (or 1440 × 470 px) and use <strong>UPLOAD ORIGINAL (NO CROP)</strong> for sharpest text.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 self-start sm:self-center shrink-0">
                    <span className="bg-[#111111] text-white px-2 py-0.5 font-space text-[9px] font-bold uppercase tracking-wider">
                      RATIO: 1440 : 470
                    </span>
                    <span className="bg-white border border-[#D4D4D8] px-2 py-0.5 font-space text-[9px] font-bold uppercase tracking-wider text-[#111111]">
                      2880 × 940 HD
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {cropSource ? (
              <div className="mb-3">
                <HeroImageCropper
                  imageSrc={cropSource.src}
                  fileName={cropSource.fileName}
                  uploading={uploadingImage}
                  imageFit={editingSlide.imageFit === 'contain' ? 'contain' : 'cover'}
                  imageScale={editingSlide.imageScale ?? 100}
                  imagePosition={editingSlide.imagePosition || 'center center'}
                  onCancel={closeCropper}
                  onUseOriginal={
                    cropSource.originalFile
                      ? async () => {
                          if (!cropSource.originalFile) return;
                          await handleFileUpload(cropSource.originalFile, (url) => {
                            setEditingSlide((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    image: url,
                                    imageFit: prev.imageFit || 'cover',
                                    imagePosition: prev.imagePosition || 'center center',
                                    imageScale: prev.imageScale ?? 100,
                                  }
                                : prev
                            );
                            closeCropper();
                          });
                        }
                      : undefined
                  }
                  onCropComplete={async (croppedFile) => {
                    await handleFileUpload(croppedFile, (url) => {
                      setEditingSlide((prev) =>
                        prev
                          ? {
                              ...prev,
                              image: url,
                              imageFit: prev.imageFit || 'cover',
                              imagePosition: prev.imagePosition || 'center center',
                              imageScale: prev.imageScale ?? 100,
                            }
                          : prev
                      );
                      closeCropper();
                    });
                  }}
                />
              </div>
            ) : (
              <>
                {/* CLEAN LIVE STOREFRONT BANNER PREVIEW */}
                {(() => {
                  const previewFit = editingSlide.imageFit === 'cover' ? 'cover' : 'contain';
                  const previewScale = (Number(editingSlide.imageScale ?? 100) || 100) / 100;
                  const previewPos = editingSlide.imagePosition || 'center center';
                  const hasImage = Boolean(editingSlide.image?.trim());

                  return (
                    <div
                      onDragEnter={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setIsSlideDropActive(true);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setIsSlideDropActive(true);
                      }}
                      onDragLeave={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                          setIsSlideDropActive(false);
                        }
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setIsSlideDropActive(false);
                        const file = e.dataTransfer?.files?.[0];
                        if (file && file.type.startsWith('image/')) {
                          openCropperWithFile(file);
                        }
                      }}
                      onClick={() => {
                        if (!hasImage) {
                          slideFileInputRef.current?.click();
                        }
                      }}
                      className={`mb-3 relative w-full h-[170px] sm:h-[190px] overflow-hidden transition-all duration-200 select-none ${
                        !hasImage ? 'cursor-pointer group' : ''
                      } ${
                        isSlideDropActive
                          ? 'border-2 border-primary-container bg-[#1A0A0D] shadow-[0_0_24px_rgba(220,38,38,0.55)] scale-[1.01]'
                          : hasImage
                          ? 'border border-[#27272A] bg-[#050507]'
                          : 'border-2 border-dashed border-[#D4D4D8] hover:border-primary-container bg-[#0E0E12] hover:bg-[#15151B]'
                      } flex items-center justify-center`}
                    >
                      {hasImage ? (
                        <>
                          {previewFit === 'contain' && (
                            <>
                              <img
                                src={editingSlide.image}
                                alt=""
                                aria-hidden="true"
                                className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl saturate-150 brightness-75 opacity-85 pointer-events-none"
                              />
                              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_50%,rgba(0,0,0,0.08),rgba(0,0,0,0.45)_85%)] pointer-events-none" />
                            </>
                          )}
                          <img
                            src={editingSlide.image}
                            alt="Live Hero Preview"
                            style={{
                              objectPosition: previewPos,
                              transform: `scale(${previewScale})`,
                            }}
                            className={
                              previewFit === 'cover'
                                ? 'relative w-full h-full object-cover pointer-events-none'
                                : 'relative max-h-full h-full w-auto max-w-full object-contain pointer-events-none'
                            }
                          />
                          <span className="absolute top-2 left-2 z-20 bg-black/75 border border-white/20 px-2 py-0.5 font-space text-[8px] font-bold uppercase tracking-widest text-white">
                            LIVE STOREFRONT PREVIEW ({previewFit === 'contain' ? 'FULL IMAGE' : 'COVER FILL'} •{' '}
                            {Math.round(previewScale * 100)}%)
                          </span>

                          {/* Quick Overlay when dragging another file over existing preview */}
                          {isSlideDropActive && (
                            <div className="absolute inset-0 z-30 bg-black/85 flex flex-col items-center justify-center text-center p-4">
                              <span className="material-symbols-outlined text-[48px] text-primary-container animate-bounce">
                                file_upload
                              </span>
                              <div className="font-anton text-[20px] text-white uppercase tracking-wider mt-2">
                                RELEASE TO REPLACE &amp; CROP IMAGE
                              </div>
                              <div className="font-space text-[10px] text-white/70 uppercase tracking-widest mt-1">
                                TARGET: 1440 × 470 PX (~3.06:1)
                              </div>
                            </div>
                          )}
                        </>
                      ) : (
                        /* PROMINENT VISUAL DRAG & DROP ZONE (NO IMAGE SELECTED YET) */
                        <div className="flex flex-col items-center justify-center text-center p-6 space-y-3 pointer-events-none">
                          <div
                            className={`w-14 h-14 rounded-full flex items-center justify-center border transition-all duration-200 ${
                              isSlideDropActive
                                ? 'bg-primary-container text-white border-white scale-110 shadow-[0_0_15px_#DC2626]'
                                : 'bg-white/5 border-white/20 text-primary-container group-hover:scale-110 group-hover:border-primary-container'
                            }`}
                          >
                            <span className="material-symbols-outlined text-[32px]">
                              {isSlideDropActive ? 'download' : 'cloud_upload'}
                            </span>
                          </div>

                          <div>
                            <div className="font-anton text-[19px] sm:text-[22px] text-white uppercase tracking-wider leading-none">
                              {isSlideDropActive
                                ? 'RELEASE TO DROP & CROP IMAGE'
                                : 'DRAG & DROP HERO SLIDE IMAGE HERE'}
                            </div>
                            <div className="font-space text-[11px] text-white/70 uppercase tracking-wider mt-1.5">
                              OR <span className="text-white underline font-bold group-hover:text-primary-container transition-colors">CLICK TO BROWSE FILES</span> • PASTE (CTRL+V) ALSO SUPPORTED
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                            <span className="bg-white/10 border border-white/15 px-2.5 py-0.5 font-space text-[9px] font-bold text-white/90 uppercase tracking-widest">
                              RECOMMENDED: 1440 × 470 PX
                            </span>
                            <span className="bg-white/10 border border-white/15 px-2.5 py-0.5 font-space text-[9px] font-bold text-white/90 uppercase tracking-widest">
                              JPG • PNG • WEBP
                            </span>
                            <span className="bg-primary-container/20 text-primary-container border border-primary-container/40 px-2.5 py-0.5 font-space text-[9px] font-bold uppercase tracking-widest">
                              HEIGHT: 470PX FIXED
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </>
            )}

            <form onSubmit={handleSaveSlide} className="space-y-3">
              {/* Slide Image Upload, Cropper Trigger & Framing Controls */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsSlideDropActive(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                    setIsSlideDropActive(false);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsSlideDropActive(false);
                  const file = e.dataTransfer?.files?.[0];
                  if (file && file.type.startsWith('image/')) {
                    openCropperWithFile(file);
                  }
                }}
                className={`border p-3 space-y-2.5 transition-colors ${
                  isSlideDropActive
                    ? 'border-primary-container bg-primary-container/5'
                    : 'border-[#E5E7EB] bg-[#F9FAFB]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="font-space text-[10px] font-bold uppercase text-[#111111] flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[16px] text-primary-container">upload_file</span>
                    <span>HERO SLIDE IMAGE (DROP, BROWSE, PASTE CTRL+V, OR URL)</span>
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!editingSlide.image?.trim() || Boolean(cropSource)}
                      onClick={() => {
                        if (editingSlide.image?.trim()) {
                          openCropperWithUrl(editingSlide.image.trim());
                        }
                      }}
                      className="min-h-[44px] sm:min-h-0 px-3 py-2 sm:py-1 bg-[#111111] hover:bg-primary-container disabled:opacity-40 disabled:cursor-not-allowed text-white font-space text-[10px] font-bold uppercase transition-colors"
                    >
                      CROP CURRENT IMAGE
                    </button>
                    <label className="cursor-pointer min-h-[44px] sm:min-h-0 flex items-center px-3 py-2 sm:py-1 bg-primary-container hover:bg-[#111111] text-white font-space text-[10px] font-bold uppercase transition-colors">
                      <span className="material-symbols-outlined text-[15px] mr-1">add_photo_alternate</span>
                      <span>{uploadingImage ? 'UPLOADING...' : 'CHOOSE / DRAG FILE ↑'}</span>
                      <input
                        ref={slideFileInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (file) {
                            openCropperWithFile(file);
                          }
                        }}
                      />
                    </label>
                  </div>
                </div>

                {/* Image URL & Preset Library Picker (temporarily commented out)
                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                  {editingSlide.image ? (
                    <img
                      src={editingSlide.image}
                      alt="Slide Preview"
                      className="w-full sm:w-24 h-16 sm:h-10 object-cover bg-[#050507] border border-[#D4D4D8] shrink-0"
                    />
                  ) : (
                    <div className="w-full sm:w-24 h-14 sm:h-10 bg-[#050507] border border-dashed border-[#A1A1AA] shrink-0 flex items-center justify-center font-space text-[9px] text-white/60 uppercase">
                      NO IMAGE
                    </div>
                  )}
                  <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={editingSlide.image || ''}
                      onChange={(e) =>
                        setEditingSlide({ ...editingSlide, image: e.target.value })
                      }
                      placeholder="/uploads/jmc-hero-banner-1.jpg"
                      className="w-full h-9 px-2.5 border border-[#D4D4D8] font-space text-[11px] bg-white"
                    />
                    <select
                      value={editingSlide.image || ''}
                      onChange={(e) =>
                        setEditingSlide({ ...editingSlide, image: e.target.value })
                      }
                      className="w-full h-9 px-2 border border-[#D4D4D8] font-space text-[10px] bg-white"
                    >
                      <option value="">-- Pick from JMC CarMoto Image Library --</option>
                      {PRESET_BIKES_IMAGES.map((imgPath) => (
                        <option key={imgPath} value={imgPath}>
                          {imgPath}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                */}

                {/* Display Customization Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pt-2.5 border-t border-[#E5E7EB]">
                  <div>
                    <label className="block font-space text-[9px] font-bold uppercase text-[#52525B] mb-1">
                      SLIDE ORDER
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={editingSlide.sortOrder ?? 1}
                      onChange={(e) =>
                        setEditingSlide({
                          ...editingSlide,
                          sortOrder: Number(e.target.value) || 1,
                        })
                      }
                      className="w-full h-8 px-2.5 border border-[#D4D4D8] font-space text-[11px] bg-white"
                    />
                  </div>

                  <div>
                    <label className="block font-space text-[9px] font-bold uppercase text-[#52525B] mb-1">
                      IMAGE DISPLAY MODE
                    </label>
                    <select
                      value={editingSlide.imageFit || 'cover'}
                      onChange={(e) =>
                        setEditingSlide({
                          ...editingSlide,
                          imageFit: e.target.value === 'cover' ? 'cover' : 'contain',
                        })
                      }
                      className="w-full h-8 px-2 border border-[#D4D4D8] font-space text-[10px] bg-white"
                    >
                      <option value="cover">Wide Banner Fill (Edge-to-Edge)</option>
                      <option value="contain">Full Image (No Crop • Studio Stage)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-space text-[9px] font-bold uppercase text-[#52525B] mb-1">
                      IMAGE ALIGNMENT
                    </label>
                    <select
                      value={editingSlide.imagePosition || 'center center'}
                      onChange={(e) =>
                        setEditingSlide({ ...editingSlide, imagePosition: e.target.value })
                      }
                      className="w-full h-8 px-2 border border-[#D4D4D8] font-space text-[10px] bg-white"
                    >
                      <option value="center center">Center</option>
                      <option value="center top">Top</option>
                      <option value="center bottom">Bottom</option>
                      <option value="left center">Left</option>
                      <option value="right center">Right</option>
                    </select>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-space text-[9px] font-bold uppercase text-[#52525B]">
                        IMAGE ZOOM ({editingSlide.imageScale ?? 100}%)
                      </label>
                      <button
                        type="button"
                        onClick={() => setEditingSlide({ ...editingSlide, imageScale: 100 })}
                        className="font-space text-[9px] font-bold text-primary-container hover:underline uppercase"
                      >
                        RESET 100%
                      </button>
                    </div>
                    <input
                      type="range"
                      min={70}
                      max={150}
                      step={5}
                      value={editingSlide.imageScale ?? 100}
                      onChange={(e) =>
                        setEditingSlide({
                          ...editingSlide,
                          imageScale: Number(e.target.value),
                        })
                      }
                      className="w-full accent-primary-container cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {isNewSlide && (
                <label className="flex items-center justify-between gap-3 px-3 py-2 bg-[#FAFAFA] border border-[#D4D4D8] cursor-pointer hover:border-[#111111] transition-colors">
                  <div className="min-w-0">
                    <span className="block font-space text-[10.5px] font-extrabold uppercase text-[#111111] tracking-wider">
                      ★ SHOW FIRST ON HOMEPAGE (#1)
                    </span>
                    <span className="block font-hanken text-[11.5px] text-[#52525B] truncate">
                      Highlight this banner as Slide #1 so visitors see it immediately.
                    </span>
                  </div>
                  <div className="shrink-0 flex items-center">
                    <input
                      type="checkbox"
                      checked={editingSlide.sortOrder === 1}
                      onChange={(e) =>
                        setEditingSlide({
                          ...editingSlide,
                          sortOrder: e.target.checked ? 1 : slides.length + 1,
                        })
                      }
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-[#D4D4D8] peer-checked:bg-primary-container relative transition-colors">
                      <span
                        className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white transition-transform ${
                          editingSlide.sortOrder === 1 ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </div>
                  </div>
                </label>
              )}

              <div className="flex flex-col-reverse sm:flex-row sm:justify-between items-center gap-2 pt-3 border-t border-[#E5E7EB]">
                {!isNewSlide && editingSlide.id ? (
                  <button
                    type="button"
                    onClick={() => {
                      const fullSlide = slides.find((s) => s.id === editingSlide.id);
                      if (fullSlide) {
                        handleDeleteSlide(fullSlide);
                      } else {
                        handleDeleteSlide(editingSlide as AdminHeroSlide);
                      }
                    }}
                    className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-4 py-2 border border-red-300 text-red-600 hover:bg-red-50 font-space text-[11px] font-bold uppercase transition-colors"
                  >
                    DELETE SLIDE
                  </button>
                ) : (
                  <div />
                )}
                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={closeSlideModal}
                    className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-4 py-2 border border-[#D4D4D8] font-space text-[11px] font-bold uppercase"
                  >
                    CANCEL
                  </button>
                  <button
                    type="submit"
                    disabled={savingSlide || uploadingImage}
                    className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-6 py-2 bg-primary-container hover:bg-[#111111] text-white font-space text-[11px] font-extrabold uppercase disabled:opacity-50"
                  >
                    {savingSlide ? 'SAVING...' : 'SAVE HERO SLIDE →'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==========================================
          MODAL 2B: PROMO STRIP CARD IMAGE & CROPPER
      =========================================== */}
      {stripImageModalCardIdx !== null && heroStripDraft[stripImageModalCardIdx] && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={closeStripImageModal}
          className="fixed inset-0 z-50 bg-black/80 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto no-scrollbar"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            onPaste={(e) => {
              const clipboardFiles = Array.from(e.clipboardData?.files || []);
              let imageFile = clipboardFiles.find((f) => f.type.startsWith('image/'));
              if (!imageFile && e.clipboardData?.items) {
                const imageItem = Array.from(e.clipboardData.items).find((item) =>
                  item.type.startsWith('image/')
                );
                if (imageItem) {
                  imageFile = imageItem.getAsFile() || undefined;
                }
              }
              if (imageFile) {
                e.preventDefault();
                openStripCropperWithFile(imageFile);
              }
            }}
            className="bg-[#FFFFFF] text-[#111111] border-2 border-[#111111] max-w-3xl w-full p-3.5 sm:p-4 my-0 sm:my-auto max-h-[94dvh] overflow-y-auto no-scrollbar pb-safe shadow-[4px_4px_0px_#111111] sm:shadow-[8px_8px_0px_#111111]"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#E5E7EB] pb-2.5 mb-3">
              <div className="min-w-0">
                <h2 className="font-anton text-[20px] sm:text-[24px] uppercase leading-none">
                  UPLOAD PROMO CARD 0{stripImageModalCardIdx + 1} IMAGE
                </h2>
              </div>
              <button
                type="button"
                onClick={closeStripImageModal}
                className="w-11 h-11 sm:w-8 sm:h-8 shrink-0 bg-[#111111] hover:bg-primary-container text-white font-space text-xs font-bold transition-colors"
              >
                ✕
              </button>
            </div>

            {stripCropSource ? (
              <HeroImageCropper
                imageSrc={stripCropSource.src}
                fileName={stripCropSource.fileName}
                uploading={uploadingImage}
                aspectRatio={720 / 440}
                maxOutputWidth={1440}
                minRecommendedWidth={720}
                title={`CROP & FRAME CARD 0${stripImageModalCardIdx + 1} IMAGE`}
                ratioLabel="720 × 440"
                onCancel={closeStripCropper}
                onUseOriginal={
                  stripCropSource.originalFile
                    ? async () => {
                        if (!stripCropSource.originalFile) return;
                        await handleFileUpload(stripCropSource.originalFile, (url) => {
                          updateHeroStripCardField(stripImageModalCardIdx, 'image', url);
                          closeStripImageModal();
                        });
                      }
                    : undefined
                }
                onCropComplete={async (croppedFile) => {
                  await handleFileUpload(croppedFile, (url) => {
                    updateHeroStripCardField(stripImageModalCardIdx, 'image', url);
                    closeStripImageModal();
                  });
                }}
              />
            ) : (
              <div className="space-y-3">
                <div
                  onDragEnter={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsStripDropActive(true);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsStripDropActive(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                      setIsStripDropActive(false);
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsStripDropActive(false);
                    const file = e.dataTransfer?.files?.[0];
                    if (file && file.type.startsWith('image/')) {
                      openStripCropperWithFile(file);
                    }
                  }}
                  onClick={() => stripFileInputRef.current?.click()}
                  className={`relative w-full h-[210px] sm:h-[235px] overflow-hidden cursor-pointer group flex items-center justify-center transition-all duration-200 select-none ${
                    isStripDropActive
                      ? 'border-2 border-primary-container bg-[#1A0A0D] shadow-[0_0_24px_rgba(220,38,38,0.55)]'
                      : 'border-2 border-dashed border-[#D4D4D8] hover:border-primary-container bg-[#0E0E12] hover:bg-[#15151B]'
                  }`}
                >
                  <div className="flex flex-col items-center justify-center text-center p-5 space-y-2.5 pointer-events-none">
                    <div
                      className={`w-12 h-12 rounded-full flex items-center justify-center border transition-all duration-200 ${
                        isStripDropActive
                          ? 'bg-primary-container text-white border-white scale-110'
                          : 'bg-white/5 border-white/20 text-primary-container group-hover:scale-110 group-hover:border-primary-container'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[28px]">
                        {isStripDropActive ? 'download' : 'cloud_upload'}
                      </span>
                    </div>
                    <div>
                      <div className="font-anton text-[18px] sm:text-[22px] text-white uppercase tracking-wider leading-none">
                        {isStripDropActive
                          ? 'RELEASE TO DROP & CROP IMAGE'
                          : `DRAG & DROP CARD 0${stripImageModalCardIdx + 1} IMAGE HERE`}
                      </div>
                      <div className="font-space text-[10.5px] text-white/70 uppercase tracking-wider mt-1.5">
                        OR <span className="text-white underline font-bold group-hover:text-primary-container">CLICK TO BROWSE FILES</span> • PASTE (CTRL+V) SUPPORTED
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
                      <span className="bg-white/10 border border-white/15 px-2.5 py-0.5 font-space text-[9px] font-bold text-white/90 uppercase tracking-widest">
                        RECOMMENDED: 720 × 440 PX (~16:10)
                      </span>
                      <span className="bg-white/10 border border-white/15 px-2.5 py-0.5 font-space text-[9px] font-bold text-white/90 uppercase tracking-widest">
                        JPG • PNG • WEBP
                      </span>
                    </div>
                  </div>
                </div>

                <input
                  ref={stripFileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) {
                      openStripCropperWithFile(file);
                    }
                  }}
                />

                <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-[#E5E7EB]">
                  <button
                    type="button"
                    disabled={!heroStripDraft[stripImageModalCardIdx]?.image}
                    onClick={() => {
                      const img = heroStripDraft[stripImageModalCardIdx]?.image;
                      if (!img) return;
                      setStripCropSource({
                        src: img,
                        fileName: `promo-card-${stripImageModalCardIdx + 1}.jpg`,
                        isObjectUrl: false,
                      });
                    }}
                    className="w-full sm:w-auto min-h-[40px] px-4 py-2 bg-[#111111] hover:bg-primary-container disabled:opacity-40 text-white font-space text-[10px] font-bold uppercase tracking-wider transition-colors"
                  >
                    CROP CURRENT IMAGE
                  </button>
                  <div className="flex flex-col-reverse sm:flex-row items-center gap-2">
                    <button
                      type="button"
                      onClick={closeStripImageModal}
                      className="w-full sm:w-auto min-h-[40px] px-4 py-2 border border-[#D4D4D8] hover:bg-[#F4F4F5] font-space text-[10.5px] font-bold uppercase transition-colors"
                    >
                      CANCEL
                    </button>
                    <button
                      type="button"
                      onClick={() => stripFileInputRef.current?.click()}
                      className="w-full sm:w-auto min-h-[40px] px-5 py-2 bg-primary-container hover:bg-[#111111] text-white font-space text-[10.5px] font-extrabold uppercase tracking-wider transition-colors"
                    >
                      CHOOSE IMAGE FILE ↑
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==========================================
          MODAL 3: CREATE / EDIT SHORT REEL
      =========================================== */}
      {editingReel && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto no-scrollbar">
          <div className="bg-[#FFFFFF] border-2 border-[#111111] w-full max-w-3xl my-0 sm:my-auto max-h-[94dvh] overflow-y-auto no-scrollbar pb-safe">
            <div className="bg-[#111111] text-white px-4 sm:px-5 py-3 flex items-center justify-between gap-2 sticky top-0 z-10">
              <span className="font-anton text-[18px] sm:text-[20px] uppercase tracking-wide truncate">
                {isNewReel ? 'ADD SOCIAL MEDIA SHORT REEL' : 'EDIT SHORT REEL'}
              </span>
              <button
                type="button"
                onClick={() => setEditingReel(null)}
                className="min-h-[44px] sm:min-h-0 px-2 font-space text-[11px] font-bold uppercase text-[#A1A1AA] hover:text-white shrink-0"
              >
                CLOSE ✕
              </button>
            </div>

            <form onSubmit={handleSaveReel} className="p-5 grid grid-cols-1 md:grid-cols-12 gap-5">
              {/* Left Column: Live 9:16 Preview */}
              <div className="md:col-span-4 flex flex-col gap-2">
                <span className="font-space text-[10px] font-bold uppercase text-[#52525B]">
                  LIVE 9:16 SOCIAL PREVIEW
                </span>
                {(() => {
                  const previewParsed = parseSocialVideoUrl(editingReel.videoUrl || '', true);
                  return (
                    <div className="relative aspect-[9/16] w-full max-w-[240px] mx-auto md:max-w-none bg-[#0D0D0F] rounded-xl overflow-hidden border border-[#27272A]">
                      {previewParsed.isDirectVideo ? (
                        <video
                          src={editingReel.videoUrl}
                          poster={editingReel.posterUrl}
                          autoPlay
                          loop
                          muted
                          playsInline
                          className="w-full h-full object-cover"
                        />
                      ) : previewParsed.embedUrl ? (
                        <iframe
                          src={previewParsed.embedUrl}
                          title={editingReel.title || 'Social Reel Preview'}
                          allow="autoplay; encrypted-media; picture-in-picture"
                          allowFullScreen
                          className="w-full h-full border-0"
                        />
                      ) : (
                        <img
                          src={editingReel.posterUrl || '/bikes/tile-flagship-superbikes.jpg'}
                          alt="Reel poster preview"
                          className="w-full h-full object-cover opacity-80"
                        />
                      )}
                      <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between pointer-events-none">
                        <span className="bg-black/80 text-white font-space text-[9px] font-bold px-2 py-0.5 uppercase border border-white/20">
                          {previewParsed.platformLabel}
                        </span>
                        <span className="bg-primary-container text-white font-space text-[9px] font-bold px-2 py-0.5 uppercase">
                          {`${previewParsed.platformLabel} REEL`}
                        </span>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Right Column: Social Video Link Only */}
              <div className="md:col-span-8 flex flex-col justify-between gap-5">
                <div className="space-y-3">
                  <div>
                    <label className="block font-space text-[10px] font-bold uppercase text-[#52525B] mb-1.5">
                      SOCIAL MEDIA VIDEO LINK (TIKTOK / YOUTUBE SHORTS / IG REELS / FB / MP4) *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="https://www.tiktok.com/@user/video/... or https://youtube.com/shorts/..."
                      value={editingReel.videoUrl || ''}
                      onChange={(e) => setEditingReel({ ...editingReel, videoUrl: e.target.value })}
                      className="w-full h-11 px-3 border border-[#D4D4D8] font-space text-[12px] focus:outline-none focus:border-primary-container"
                    />
                    <span className="block font-space text-[10px] text-[#6B7280] mt-1.5">
                      Detected:{' '}
                      <strong className="text-primary-container">
                        {parseSocialVideoUrl(editingReel.videoUrl || '', true).platformLabel}
                      </strong>{' '}
                      {parseSocialVideoUrl(editingReel.videoUrl || '', true).embedUrl
                        ? '• Embeddable player ready'
                        : '• External link card ready'}
                    </span>
                  </div>
                </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-[#E5E7EB]">
                  <button
                    type="button"
                    onClick={() => setEditingReel(null)}
                    className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-4 py-2 border border-[#D4D4D8] font-space text-[11px] font-bold uppercase"
                  >
                    CANCEL
                  </button>
                  <button
                    type="submit"
                    disabled={savingReel}
                    className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-6 py-2 bg-primary-container hover:bg-[#111111] text-white font-space text-[11px] font-extrabold uppercase"
                  >
                    {savingReel ? 'SAVING...' : 'SAVE REEL →'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==========================================
          MODAL: CONFIRM VEHICLE DELETION (DANGER)
      =========================================== */}
      <ConfirmActionModal
        isOpen={Boolean(confirmDeleteProduct)}
        title="CONFIRM VEHICLE DELETION"
        subtitle="IRREVERSIBLE DATABASE ACTION"
        badge="[PERMANENT REMOVAL]"
        message="Are you sure you want to permanently delete this vehicle from the database? This action will remove the specs, active pricing, photo gallery, and storefront listings immediately."
        variant="danger"
        confirmLabel="DELETE VEHICLE"
        cancelLabel="KEEP IN INVENTORY"
        isProcessing={isDeletingProduct}
        processingLabel="DELETING..."
        itemPreview={
          confirmDeleteProduct
            ? {
                image: confirmDeleteProduct.image,
                title: `${confirmDeleteProduct.brand} ${confirmDeleteProduct.name}`,
                subtitle: `SKU: ${confirmDeleteProduct.sku} • Category: ${confirmDeleteProduct.categoryKey}`,
                detail: confirmDeleteProduct.price,
                badge: confirmDeleteProduct.categoryBadge || 'MOTORSPORT',
              }
            : undefined
        }
        onConfirm={executeDeleteProductConfirmed}
        onCancel={() => !isDeletingProduct && setConfirmDeleteProduct(null)}
      />

      {/* ==========================================
          MODAL: CONFIRM HERO BANNER SLIDE DELETION (DANGER)
      =========================================== */}
      <ConfirmActionModal
        isOpen={Boolean(confirmDeleteSlide)}
        title="CONFIRM HERO BANNER DELETION"
        subtitle="IRREVERSIBLE STOREFRONT ACTION"
        badge="[HERO BANNER REMOVAL]"
        message="Are you sure you want to permanently delete this hero banner slide? This will immediately remove it from the rotating storefront carousel and the database record cannot be recovered."
        variant="danger"
        confirmLabel="DELETE HERO BANNER"
        cancelLabel="KEEP HERO BANNER"
        isProcessing={isDeletingSlide}
        processingLabel="DELETING..."
        itemPreview={
          confirmDeleteSlide
            ? {
                image: confirmDeleteSlide.image,
                title: `Hero Banner Slide #${confirmDeleteSlide.sortOrder ?? 1}`,
                subtitle: `Fit: ${confirmDeleteSlide.imageFit || 'cover'} • Scale: ${confirmDeleteSlide.imageScale ?? 100}%`,
                detail: `Position: ${confirmDeleteSlide.imagePosition || 'center center'}`,
                badge: `SLIDE #${confirmDeleteSlide.sortOrder ?? 1}`,
              }
            : undefined
        }
        onConfirm={executeDeleteSlideConfirmed}
        onCancel={() => !isDeletingSlide && setConfirmDeleteSlide(null)}
      />

      {/* ==========================================
          MODAL: CONFIRM DISCARD UNSAVED PRODUCT EDITS
      =========================================== */}
      <ConfirmActionModal
        isOpen={confirmDiscardProduct}
        title="DISCARD UNSAVED CHANGES?"
        subtitle="UNSAVED FORM EDITS DETECTED"
        badge="[DISCARD CONFIRMATION]"
        message="You have unsaved changes in the vehicle editor. If you discard now, your latest inputs and uploaded photo links will be lost."
        variant="warning"
        confirmLabel="DISCARD & CLOSE"
        cancelLabel="KEEP EDITING"
        onConfirm={() => {
          setEditingProduct(null);
          setConfirmDiscardProduct(false);
        }}
        onCancel={() => setConfirmDiscardProduct(false)}
      />

      {/* ==========================================
          MODAL: CONFIRM RESET WEBSITE PROFILE TO DEFAULTS
      =========================================== */}
      <ConfirmActionModal
        isOpen={confirmResetSiteProfile}
        title="RESET TO JMC CARMOTO DEFAULTS?"
        subtitle="WEBSITE PROFILE, ABOUT SECTION & SOCIAL LINKS"
        badge="[RESET CONFIRMATION]"
        message="This will replace your current logo, branding copy, contact info, Homepage About section, and social media links in the editor with the original JMC CarMoto defaults. Click Save Website Profile afterward to publish."
        variant="warning"
        confirmLabel="YES, RESET TO DEFAULTS"
        cancelLabel="CANCEL"
        onConfirm={() => {
          handleResetSiteProfile();
          setConfirmResetSiteProfile(false);
        }}
        onCancel={() => setConfirmResetSiteProfile(false)}
      />

      {/* ==========================================
          MODAL: MULTI-STEP PROCESS LOADING MODAL
      =========================================== */}
      <ProcessStepLoadingModal
        isOpen={Boolean(activeProcessLoading?.isOpen)}
        title={activeProcessLoading?.title || ''}
        subtitle={activeProcessLoading?.subtitle}
        steps={activeProcessLoading?.steps || []}
        currentStepIndex={activeProcessLoading?.currentStepIndex || 0}
        progressPercent={activeProcessLoading?.progressPercent || 0}
        badge={activeProcessLoading?.badge || 'LIVE DATABASE OPERATION'}
      />

      {/* ==========================================
          MODAL 5: SUCCESSFULLY UPLOADED CONFIRMATION
      =========================================== */}
      {successModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSuccessModal(null);
          }}
          className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
        >
          <div className="bg-[#FFFFFF] text-[#111111] border-2 border-[#111111] w-full max-w-md max-h-[92dvh] flex flex-col shadow-[4px_4px_0px_#10B981] sm:shadow-[8px_8px_0px_#10B981] overflow-hidden">
            <div className="bg-[#111111] text-white px-4 sm:px-5 py-3 flex items-center justify-between shrink-0">
              <span className="font-anton text-[18px] uppercase tracking-wide flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
                UPLOAD COMPLETE
              </span>
              <button
                type="button"
                onClick={() => setSuccessModal(null)}
                className="font-space text-[11px] font-bold uppercase text-[#A1A1AA] hover:text-white"
              >
                CLOSE ✕
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-4 overflow-y-auto">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 shrink-0 bg-emerald-600 text-white flex items-center justify-center border border-[#111111]">
                  <span className="material-symbols-outlined text-[24px]">check_circle</span>
                </div>
                <div className="min-w-0">
                  {successModal.badge && (
                    <span className="inline-block px-2 py-0.5 bg-[#111111] text-white font-space text-[9px] font-bold uppercase tracking-wider mb-1">
                      {successModal.badge}
                    </span>
                  )}
                  <h2 className="font-anton text-[26px] text-[#111111] uppercase leading-none">
                    {successModal.title}
                  </h2>
                  <p className="font-hanken text-[13px] text-[#3F3F46] mt-1.5 leading-snug">
                    {successModal.message}
                  </p>
                </div>
              </div>

              {successModal.detailUrl && (
                <div className="p-3 bg-[#F4F4F5] border border-[#D4D4D8] space-y-1">
                  <span className="block font-space text-[9px] font-bold uppercase tracking-wider text-[#6B7280]">
                    PUBLISHED VIDEO LINK
                  </span>
                  <a
                    href={successModal.detailUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="block font-space text-[11px] font-bold text-primary-container hover:underline truncate"
                    title={successModal.detailUrl}
                  >
                    {successModal.detailUrl}
                  </a>
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-[#E5E7EB]">
                {successModal.type === 'profile' && (
                  <button
                    type="button"
                    onClick={() => {
                      setSuccessModal(null);
                      onExitToStorefront();
                    }}
                    className="px-4 py-2 bg-[#111111] hover:bg-primary-container text-white font-space text-[11px] font-bold uppercase transition-colors"
                  >
                    VIEW LIVE STOREFRONT ↗
                  </button>
                )}
                {(successModal.type === 'reel' || successModal.type === 'product') && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const targetSection =
                          successModal.type === 'reel' ? 'media' : 'products-catalog';
                        setSuccessModal(null);
                        onExitToStorefront();
                        window.setTimeout(() => {
                          document
                            .getElementById(targetSection)
                            ?.scrollIntoView({ behavior: 'smooth' });
                        }, 80);
                      }}
                      className="px-4 py-2 bg-[#111111] hover:bg-primary-container text-white font-space text-[11px] font-bold uppercase transition-colors"
                    >
                      VIEW LIVE ON HOMEPAGE ↗
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const modalType = successModal.type;
                        setSuccessModal(null);
                        if (modalType === 'reel') {
                          openCreateReelModal();
                        } else {
                          openCreateProductModal();
                        }
                      }}
                      className="px-4 py-2 border border-[#111111] hover:bg-[#F4F4F5] font-space text-[11px] font-bold uppercase transition-colors"
                    >
                      {successModal.type === 'reel'
                        ? '+ ADD ANOTHER REEL'
                        : '+ ADD ANOTHER PRODUCT'}
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setSuccessModal(null)}
                  className="min-h-[44px] sm:min-h-0 px-6 py-2 bg-emerald-600 hover:bg-[#111111] text-white font-space text-[11px] font-extrabold uppercase transition-colors"
                >
                  DONE ✓
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
