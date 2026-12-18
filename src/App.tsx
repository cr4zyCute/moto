import { useState, useEffect, useCallback, useRef } from 'react';
import { AdminPortal } from './AdminPortal';
import { SearchDropdown, SearchProductItem } from './SearchDropdown';
import { AuthModal } from './AuthModal';
import { ProcessStep, ProcessStepLoadingModal } from './ProcessStepLoadingModal';
import { SteeringWheelLoader } from './SteeringWheelLoader';
import { LostConnectionPage, NotFoundPage } from './StatusPages';
import { ChatBotWidget } from './ChatBotWidget';
import {
  buildFacebookMessengerUrl,
  GoogleReviewsData,
  openGoogleReviewPopup,
} from './googleReviewUtils';
import {
  CustomerAuthResponse,
  CustomerUser,
  RankedSearchProductItem,
  SavedSearchItem,
  SearchSuggestionsResponse,
  UserSearchHistoryItem,
} from './userSessionTypes';
import { ActiveProductSale } from './salePricingTypes';
import {
  FavoritesProfilePage,
  BuyerProfileInfo,
  DEFAULT_BUYER_PROFILE,
} from './FavoritesProfilePage';
import { ReviewsPage, RiderReviewItem } from './ReviewsPage';
import {
  HeroSliderSkeleton,
  HeroPromoStripSkeleton,
  HomepageVehicleRowSkeleton,
  ShortReelsRowSkeleton,
  CatalogSidebarBrandsSkeleton,
  CatalogProductGridSkeleton,
  VehicleDetailPageSkeleton,
} from './StorefrontSkeletons';
import { parseSocialVideoUrl } from './socialVideoUtils';
import {
  AboutSectionConfig,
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
} from './mapLocationsConfig';
import {
  PopupAnnouncementConfig,
  createDefaultPopupAnnouncement,
  normalizePopupAnnouncement,
} from './popupAnnouncementConfig';
import {
  Volume2,
  VolumeX,
  ExternalLink,
  Play,
} from 'lucide-react';

export interface SiteProfile {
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
  copyrightText: string;
  updatedAt?: string;
}

const DEFAULT_SITE_PROFILE: SiteProfile = {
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
  aboutBadge: '[ OFFICIAL DEALERSHIP • TORIL & POLOMOLOK ]',
  aboutDescription:
    'JMC CarMoto is Mindanao’s trusted dealership for quality pre-owned cars, 4x4 pickups, SUVs, scooters, underbones, and big bikes. Every unit comes inspected with complete OR/CR papers, free helmet, free full tank, free delivery options, and dealership warranty.',
  aboutSection: createDefaultAboutSection(),
  heroStripCards: createDefaultHeroStripCards(),
  mapLocations: createDefaultMapLocations(),
  popupAnnouncement: createDefaultPopupAnnouncement(),
  copyrightText:
    '© 2026 JMC CARMOTO. WE BUY, WE SELL & WE TRADE QUALITY CARS & MOTORCYCLES. ALL RIGHTS RESERVED.',
};

function formatExternalUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

interface HeroSlide {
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
}

interface ProductColorway {
  name: string;
  hex: string;
}

interface TelemetrySpecBox {
  label: string;
  value: string;
}

interface NewArrivalMotor {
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
  colorways: ProductColorway[];
  telemetrySpecs: [
    TelemetrySpecBox,
    TelemetrySpecBox,
    TelemetrySpecBox,
    TelemetrySpecBox,
    TelemetrySpecBox,
    TelemetrySpecBox,
  ];
  isNewArrival?: boolean;
  favoriteCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

const GUEST_ID_STORAGE_KEY = 'motolocker_guest_id_v1';

function getOrCreateGuestId(): string {
  try {
    const existing = window.localStorage.getItem(GUEST_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,80}$/.test(existing)) {
      return existing;
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `gst_${crypto.randomUUID().replace(/-/g, '')}`
        : `gst_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
    window.localStorage.setItem(GUEST_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return '';
  }
}

function formatProductDateTime(iso?: string): string {
  if (!iso) return '';
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return '';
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

interface BrandSpotlightConfig {
  id: string;
  brandName: string;
  outlineTitle: string;
  solidTitle: string;
  ctaLabel: string;
  trioImages: [string, string, string];
  trioNames: [string, string, string];
}

const HERO_SLIDES: HeroSlide[] = [
  {
    id: 'slide-1',
    sortOrder: 1,
    categoryKey: 'SALE',
    brandBox: 'JMC CARMOTO • ANNOUNCEMENT',
    bigNumber: 'YEAR-END',
    headlineSuffix: 'SALE 2026',
    badgeText:
      'Big Year-End Showroom Blowout across Toril & Polomolok — Registered motorcycles, big bikes & 4x4 pickups with Free Helmet, Full Tank & Free Delivery.',
    image: '/uploads/jmc-hero-banner-1.jpg',
    imageFit: 'cover',
    imagePosition: 'center center',
    imageScale: 100,
    tier1Label: 'OFFICIAL DEALERSHIP',
    tier1Title: 'JMC CARMOTO',
    tier1MinLabel: 'Motorcycles & Scooters Ready to Ride',
    tier1MinAmount: 'CASH READY',
    tier1Code: 'JMCSALE26',
    tier2Label: 'COMPLETE OR/CR PAPERS',
    tier2Title: 'START AT ₱49K',
    tier2MinLabel: 'Free Helmet • Full Tank • Delivery',
    tier2MinAmount: 'WITH WARRANTY',
    tier2Code: 'JMCFREEBIES',
    dateRange: 'TORIL & POLOMOLOK',
    countdownText: 'free helmet • free full tank • free delivery',
    ctaText: 'Shop Year-End Sale',
    finePrint: '*All units Registered, Good Condition, Complete Papers & With Warranty.',
    watermark: 'SALE',
  },
  {
    id: 'slide-2',
    sortOrder: 2,
    categoryKey: 'CARS & 4X4',
    brandBox: 'FINANCING PROMO',
    bigNumber: 'LOW DP',
    headlineSuffix: 'AT ₱72K',
    badgeText:
      'Drive home a verified pickup, SUV, or sedan with fast-approval 3-year & 4-year financing starting at just ₱72,000 downpayment.',
    image: '/uploads/jmc-hero-banner-2.jpg',
    imageFit: 'cover',
    imagePosition: 'center center',
    imageScale: 100,
    tier1Label: 'AUTO FINANCING',
    tier1Title: 'FAST APPROVAL',
    tier1MinLabel: 'Low Downpayment Starting at',
    tier1MinAmount: 'PHP 72,000 DP',
    tier1Code: 'DP72K',
    tier2Label: '3Y & 4Y INSTALLMENTS',
    tier2Title: 'JMC AUTO LOT',
    tier2MinLabel: 'Same-Day Cash & Financing Release',
    tier2MinAmount: 'COMPLETE PAPERS',
    tier2Code: 'JMCFINANCE',
    dateRange: 'DAILY SHOWROOM',
    countdownText: 'call or message 0926-590-1891',
    ctaText: 'Explore 4-Wheel Deals',
    finePrint: '*Fast approval auto financing & nationwide cash release available.',
    watermark: 'CARMOTO',
  },
  {
    id: 'slide-3',
    sortOrder: 3,
    categoryKey: 'EXCLUSIVES',
    brandBox: 'CLEARANCE DROP',
    bigNumber: '4X4 SUV',
    headlineSuffix: 'CLEARANCE',
    badgeText:
      'Conquer work and weekend trails with JMC CarMoto’s certified 4x4 pickups and SUVs — Toyota Fortuner, Hilux Conquest & Suzuki Jimny.',
    image: '/uploads/jmc-hero-banner-3.jpg',
    imageFit: 'cover',
    imagePosition: 'center center',
    imageScale: 100,
    tier1Label: 'TORIL & POLOMOLOK',
    tier1Title: '4X4 SERIES',
    tier1MinLabel: 'Certified Pickups & Trail SUVs from',
    tier1MinAmount: 'PHP 745,000',
    tier1Code: 'DP112K',
    tier2Label: 'CASH & FINANCING READY',
    tier2Title: 'JMC CARMOTO',
    tier2MinLabel: '3Y & 4Y Installments Starting at',
    tier2MinAmount: 'PHP 112K DP',
    tier2Code: 'JMC4X4',
    dateRange: 'LIMITED CLEARANCE STOCK',
    countdownText: '3Y & 4Y monthly plans • complete papers',
    ctaText: 'Shop 4x4 & SUV Fleet',
    finePrint: '*Subject to bank/in-house approval. Complete OR/CR verified.',
    watermark: '4X4',
  },
  {
    id: 'slide-4',
    sortOrder: 4,
    categoryKey: 'SCOOTERS',
    brandBox: 'CITY RIDE EVENT',
    bigNumber: 'SCOOTER',
    headlineSuffix: 'BLOWOUT',
    badgeText:
      'Fresh low-ODO urban scooters ready for immediate release — Yamaha NMAX V2 ABS, Honda Click 160 & ADV 160 with free helmet & delivery.',
    image: '/uploads/jmc-hero-banner-4.jpg',
    imageFit: 'cover',
    imagePosition: 'center center',
    imageScale: 100,
    tier1Label: 'LOW ODO UNITS',
    tier1Title: 'YAMAHA • HONDA',
    tier1MinLabel: 'Mio Gear, Gravis 125 & Click 160 from',
    tier1MinAmount: 'PHP 49,000',
    tier1Code: 'JMCGEAR49',
    tier2Label: 'FREE HELMET & DELIVERY',
    tier2Title: 'READY TO RIDE',
    tier2MinLabel: 'NMAX V2 & ADV 160 Starting at',
    tier2MinAmount: 'PHP 85,000',
    tier2Code: 'JMCNMX110',
    dateRange: 'TORIL & POLOMOLOK',
    countdownText: 'registered • good condition • free helmet',
    ctaText: 'Shop Scooter Blowout',
    finePrint: '*All units inspected by JMC CarMoto mechanics.',
    watermark: 'SCOOTER',
  },
  {
    id: 'slide-5',
    sortOrder: 5,
    categoryKey: 'SPORTBIKES',
    brandBox: 'TRACK & STREET',
    bigNumber: 'BIG BIKE',
    headlineSuffix: 'VAULT',
    badgeText:
      'Command the highway with inspected big bikes & expressway-legal machines — CBR 500R, Versys 650, CFMoto 300NK & Raider R150.',
    image: '/uploads/jmc-hero-banner-5.jpg',
    imageFit: 'cover',
    imagePosition: 'center center',
    imageScale: 100,
    tier1Label: 'VERIFIED BIG BIKES',
    tier1Title: 'JMC CARMOTO',
    tier1MinLabel: 'Clean Underbones & Big Bikes from',
    tier1MinAmount: 'PHP 159,000',
    tier1Code: 'JMCVRS265',
    tier2Label: 'FULL TANK & WARRANTY',
    tier2Title: 'FREE DELIVERY',
    tier2MinLabel: 'Complete OR/CR Papers &',
    tier2MinAmount: 'CASH READY',
    tier2Code: 'JMC055',
    dateRange: 'LIMITED VAULT UNITS',
    countdownText: '100% complete OR/CR papers & warranty',
    ctaText: 'Shop Big Bike Vault',
    finePrint: '*Visit JMC CarMoto in Toril, Davao City or Polomolok, South Cotabato.',
    watermark: 'VAULT',
  },
];

const NEW_ARRIVAL_MOTORS: NewArrivalMotor[] = [
  {
    "id": "jmc-motor-mio-gear",
    "sku": "YMH-GEAR125-JMC",
    "categoryKey": "scooters",
    "categoryBadge": "AUTOMATIC SCOOTER",
    "transmissionType": "Automatic Scooter",
    "brand": "YAMAHA",
    "name": "Mio Gear 125 - Registered Complete Papers",
    "price": "₱49,000.00",
    "numericPrice": 49000,
    "monthlyPrice": "Complete Papers • Free Helmet & Full Tank",
    "engineSpec": "125cc Blue Core Air-Cooled SOHC 4-Stroke EFI",
    "powerSpec": "9.5 HP • Automatic CVT • Good Condition w/ Warranty",
    "image": "/uploads/jmc-motor-mio-gear.jpg",
    "galleryImages": [
      "/uploads/jmc-motor-mio-gear.jpg"
    ],
    "stockBranches": "IN STOCK • JMC CARMOTO TORIL & POLOMOLOK",
    "voucherCode": "JMCGEAR49",
    "voucherDiscount": "Free Helmet + Free Full Tank + Free Delivery",
    "description": "Verified JMC CarMoto unit: Yamaha Mio Gear 125 in good condition with complete OR/CR papers, active LTO registration, complimentary helmet, free full tank, free delivery, and dealership warranty.",
    "colorways": [
      {
        "name": "Matte Black / Charcoal",
        "hex": "#18181B"
      },
      {
        "name": "Racing Blue",
        "hex": "#1D4ED8"
      }
    ],
    "telemetrySpecs": [
      {
        "label": "ENGINE ARCHITECTURE",
        "value": "125cc Blue Core SOHC Fuel-Injected"
      },
      {
        "label": "MAX OUTPUT",
        "value": "9.5 HP @ 8,000 RPM • 9.6 Nm Torque"
      },
      {
        "label": "TRANSMISSION",
        "value": "V-Belt Automatic CVT"
      },
      {
        "label": "PAPERS & REGISTRATION",
        "value": "Complete Papers (OR/CR) • Registered"
      },
      {
        "label": "DEALER INCLUSIONS",
        "value": "Free Helmet, Full Tank & Free Delivery"
      },
      {
        "label": "CONDITION & WARRANTY",
        "value": "Good Condition • With JMC Warranty"
      }
    ]
  },
  {
    "id": "jmc-motor-mio-gravis-2022",
    "sku": "YMH-GRVS125-2022",
    "categoryKey": "scooters",
    "categoryBadge": "AUTOMATIC SCOOTER",
    "transmissionType": "Automatic Scooter",
    "brand": "YAMAHA",
    "name": "Mio Gravis 125 (2022 Model) - Registered Complete Papers",
    "price": "₱59,000.00",
    "numericPrice": 59000,
    "monthlyPrice": "Complete Papers • Free Helmet & Full Tank",
    "engineSpec": "125cc Blue Core SOHC 4-Stroke Fuel-Injected",
    "powerSpec": "9.4 HP • Automatic CVT • Wide Underseat Compartment",
    "image": "/uploads/jmc-motor-mio-gravis-2022.jpg",
    "galleryImages": [
      "/uploads/jmc-motor-mio-gravis-2022.jpg"
    ],
    "stockBranches": "IN STOCK • JMC CARMOTO TORIL & POLOMOLOK",
    "voucherCode": "JMCGRV59",
    "voucherDiscount": "Free Helmet + Free Full Tank + Free Delivery",
    "description": "Clean 2022 Yamaha Mio Gravis 125 from JMC CarMoto. Registered with complete papers, wide tubeless tires, smart front fuel fill, plus free helmet, free full tank, free delivery, and warranty.",
    "colorways": [
      {
        "name": "Matte Black",
        "hex": "#18181B"
      },
      {
        "name": "Matte Dark Gray",
        "hex": "#4B5563"
      }
    ],
    "telemetrySpecs": [
      {
        "label": "ENGINE ARCHITECTURE",
        "value": "125cc Blue Core SOHC 2-Valve EFI"
      },
      {
        "label": "MODEL YEAR",
        "value": "2022 Model • Inspected Ready to Ride"
      },
      {
        "label": "TRANSMISSION",
        "value": "Automatic CVT Transmission"
      },
      {
        "label": "PAPERS & REGISTRATION",
        "value": "Complete Papers (OR/CR) • Registered"
      },
      {
        "label": "DEALER INCLUSIONS",
        "value": "Free Helmet, Full Tank & Free Delivery"
      },
      {
        "label": "CONDITION & WARRANTY",
        "value": "Good Condition • With JMC Warranty"
      }
    ]
  },
  {
    "id": "jmc-motor-click-160-2023",
    "sku": "HND-CLK160-2023",
    "categoryKey": "scooters",
    "categoryBadge": "SPORT AT SCOOTER",
    "transmissionType": "Automatic Scooter",
    "brand": "HONDA",
    "name": "Click 160 eSP+ (2023 Model) - Complete Papers",
    "price": "₱85,000.00",
    "numericPrice": 85000,
    "monthlyPrice": "Complete Papers • Free Helmet & Full Tank",
    "engineSpec": "157cc 4-Valve eSP+ Liquid-Cooled PGM-FI",
    "powerSpec": "15.4 HP @ 8,500 RPM • Honda Smart Key System",
    "image": "/uploads/jmc-motor-click-160-2023.jpg",
    "galleryImages": [
      "/uploads/jmc-motor-click-160-2023.jpg"
    ],
    "stockBranches": "IN STOCK • JMC CARMOTO TORIL & POLOMOLOK",
    "voucherCode": "JMCCLK85",
    "voucherDiscount": "₱85,000 Cash • Free Helmet, Full Tank & Delivery",
    "description": "2023 Honda Click 160 eSP+ unit at JMC CarMoto. Powered by 157cc 4-valve liquid-cooled PGM-FI engine with complete papers, LTO registered, free helmet, free full tank, free delivery, and warranty.",
    "colorways": [
      {
        "name": "Matte Black Metallic",
        "hex": "#18181B"
      },
      {
        "name": "Crimson Red",
        "hex": "#DC2626"
      }
    ],
    "telemetrySpecs": [
      {
        "label": "ENGINE ARCHITECTURE",
        "value": "157cc 4-Valve eSP+ Liquid-Cooled"
      },
      {
        "label": "MODEL YEAR",
        "value": "2023 Model • Smart Key System"
      },
      {
        "label": "MAX OUTPUT",
        "value": "15.4 HP @ 8,500 RPM • 13.8 Nm"
      },
      {
        "label": "PAPERS & REGISTRATION",
        "value": "Complete Papers • Active Registration"
      },
      {
        "label": "DEALER INCLUSIONS",
        "value": "Free Helmet, Full Tank & Free Delivery"
      },
      {
        "label": "CONDITION & WARRANTY",
        "value": "Good Condition • With JMC Warranty"
      }
    ]
  },
  {
    "id": "jmc-motor-fazzio-125-2023",
    "sku": "YMH-FZZ125-2023",
    "categoryKey": "scooters",
    "categoryBadge": "HYBRID URBAN SCOOTER",
    "transmissionType": "Automatic Scooter",
    "brand": "YAMAHA",
    "name": "Mio Fazzio 125 Blue Core Hybrid (2023 Model)",
    "price": "₱75,000.00",
    "numericPrice": 75000,
    "monthlyPrice": "Complete Papers • Free Helmet & Full Tank",
    "engineSpec": "125cc Blue Core Hybrid SOHC Air-Cooled",
    "powerSpec": "Hybrid Power Assist • Automatic CVT • Y-Connect",
    "image": "/uploads/jmc-motor-fazzio-125-2023.jpg",
    "galleryImages": [
      "/uploads/jmc-motor-fazzio-125-2023.jpg"
    ],
    "stockBranches": "IN STOCK • JMC CARMOTO TORIL & POLOMOLOK",
    "voucherCode": "JMCFZZ75",
    "voucherDiscount": "Free Helmet + Free Full Tank + Free Delivery",
    "description": "Stylish 2023 Yamaha Mio Fazzio 125 Hybrid offered by JMC CarMoto for ₱75,000. Complete papers, registered, good condition, includes free helmet, free full tank, free delivery, and warranty.",
    "colorways": [
      {
        "name": "Cyan / White Classic",
        "hex": "#06B6D4"
      },
      {
        "name": "Matte Black",
        "hex": "#18181B"
      }
    ],
    "telemetrySpecs": [
      {
        "label": "ENGINE ARCHITECTURE",
        "value": "125cc Blue Core Hybrid Fuel-Injected"
      },
      {
        "label": "MODEL YEAR",
        "value": "2023 Model • Stylish Neo-Retro Body"
      },
      {
        "label": "TRANSMISSION",
        "value": "Automatic CVT w/ Hybrid Power Assist"
      },
      {
        "label": "PAPERS & REGISTRATION",
        "value": "Complete Papers • Active Registration"
      },
      {
        "label": "DEALER INCLUSIONS",
        "value": "Free Helmet, Full Tank & Free Delivery"
      },
      {
        "label": "CONDITION & WARRANTY",
        "value": "Good Condition • With JMC Warranty"
      }
    ]
  },
  {
    "id": "jmc-motor-cbr500r-2021",
    "sku": "HND-CBR500R-2021",
    "categoryKey": "superbikes",
    "categoryBadge": "BIG BIKE 500CC",
    "transmissionType": "Manual Transmission",
    "brand": "HONDA",
    "name": "CBR 500R Parallel-Twin ABS (2021 Model • 13K ODO)",
    "price": "₱239,000.00",
    "numericPrice": 239000,
    "monthlyPrice": "13K km ODO • Complete Papers • Registered",
    "engineSpec": "471cc Liquid-Cooled DOHC Parallel-Twin",
    "powerSpec": "47 HP • 6-Speed Slipper Clutch • 13K Odometer",
    "image": "/uploads/jmc-motor-cbr500r-2021.jpg",
    "galleryImages": [
      "/uploads/jmc-motor-cbr500r-2021.jpg"
    ],
    "stockBranches": "IN STOCK • JMC CARMOTO TORIL & POLOMOLOK",
    "voucherCode": "JMCCBR239",
    "voucherDiscount": "Free Helmet + Free Full Tank + Free Delivery",
    "description": "Clean 2021 Honda CBR 500R (13K ODO) available at JMC CarMoto for ₱239,000. Expressway-legal 471cc parallel-twin big bike with complete papers, active registration, free helmet, free full tank, and warranty.",
    "colorways": [
      {
        "name": "Grand Prix Red / HRC",
        "hex": "#DC2626"
      },
      {
        "name": "Matte Gunpowder Black",
        "hex": "#18181B"
      }
    ],
    "telemetrySpecs": [
      {
        "label": "ENGINE ARCHITECTURE",
        "value": "471cc Liquid-Cooled DOHC Parallel-Twin"
      },
      {
        "label": "MODEL YEAR & ODO",
        "value": "2021 Model • 13,000 km Odometer"
      },
      {
        "label": "TRANSMISSION",
        "value": "6-Speed Manual w/ Assist & Slipper Clutch"
      },
      {
        "label": "PAPERS & REGISTRATION",
        "value": "Complete Papers • Registered • 400cc+ Legal"
      },
      {
        "label": "DEALER INCLUSIONS",
        "value": "Free Helmet, Full Tank & Free Delivery"
      },
      {
        "label": "CONDITION & WARRANTY",
        "value": "Good Condition • With JMC Warranty"
      }
    ]
  },
  {
    "id": "jmc-motor-bmw-gs310-2018",
    "sku": "BMW-G310GS-2018",
    "categoryKey": "superbikes",
    "categoryBadge": "ADVENTURE BIG BIKE",
    "transmissionType": "Manual Transmission",
    "brand": "BMW",
    "name": "G310 GS Adventure ABS (2018 Model • 14K ODO)",
    "price": "₱199,000.00",
    "numericPrice": 199000,
    "monthlyPrice": "14K km ODO • Complete Papers • Registered",
    "engineSpec": "313cc Liquid-Cooled DOHC Single Cylinder",
    "powerSpec": "34 HP • 6-Speed Manual • Dual-Channel ABS • 14K ODO",
    "image": "/uploads/jmc-motor-bmw-gs310-2018.jpg",
    "galleryImages": [
      "/uploads/jmc-motor-bmw-gs310-2018.jpg"
    ],
    "stockBranches": "IN STOCK • JMC CARMOTO TORIL & POLOMOLOK",
    "voucherCode": "JMCBMW199",
    "voucherDiscount": "Free Helmet + Free Full Tank + Free Delivery",
    "description": "2018 BMW G310 GS with 14K km mileage at JMC CarMoto. Registered with complete papers, USD front forks, GS adventure ergonomics, complimentary helmet, free full tank, free delivery, and warranty.",
    "colorways": [
      {
        "name": "Racing Red / White",
        "hex": "#DC2626"
      },
      {
        "name": "Cosmic Black",
        "hex": "#18181B"
      }
    ],
    "telemetrySpecs": [
      {
        "label": "ENGINE ARCHITECTURE",
        "value": "313cc DOHC Reverse-Head Single Cylinder"
      },
      {
        "label": "MODEL YEAR & ODO",
        "value": "2018 Model • 14,000 km Odometer"
      },
      {
        "label": "TRANSMISSION",
        "value": "6-Speed Manual Transmission"
      },
      {
        "label": "PAPERS & REGISTRATION",
        "value": "Complete Papers • Registered"
      },
      {
        "label": "DEALER INCLUSIONS",
        "value": "Free Helmet, Full Tank & Free Delivery"
      },
      {
        "label": "CONDITION & WARRANTY",
        "value": "Good Condition • With JMC Warranty"
      }
    ]
  },
  {
    "id": "jmc-motor-vstrom-250-2023",
    "sku": "SZK-VST250-2023",
    "categoryKey": "superbikes",
    "categoryBadge": "ADVENTURE TOURER 250",
    "transmissionType": "Manual Transmission",
    "brand": "SUZUKI",
    "name": "V-Strom 250 SX Oil-Cooled (2023 Model • 8K ODO)",
    "price": "₱159,000.00",
    "numericPrice": 159000,
    "monthlyPrice": "8K km ODO • Complete Papers • Registered",
    "engineSpec": "249cc SEP SOCS Oil-Cooled 4-Valve EFI",
    "powerSpec": "26.5 PS • 6-Speed Manual • ABS • 8K Odometer",
    "image": "/uploads/jmc-motor-vstrom-250-2023.jpg",
    "galleryImages": [
      "/uploads/jmc-motor-vstrom-250-2023.jpg"
    ],
    "stockBranches": "IN STOCK • JMC CARMOTO TORIL & POLOMOLOK",
    "voucherCode": "JMCVST159",
    "voucherDiscount": "Free Helmet + Free Full Tank + Free Delivery",
    "description": "2023 Suzuki V-Strom 250 SX with low 8K km odometer at JMC CarMoto. Complete papers, registered, adventure-ready chassis with free helmet, full tank, delivery, and warranty.",
    "colorways": [
      {
        "name": "Champion Yellow",
        "hex": "#EAB308"
      },
      {
        "name": "Pearl Blaze Orange",
        "hex": "#EA580C"
      }
    ],
    "telemetrySpecs": [
      {
        "label": "ENGINE ARCHITECTURE",
        "value": "249cc SEP Oil-Cooled Single Cylinder"
      },
      {
        "label": "MODEL YEAR & ODO",
        "value": "2023 Model • 8,000 km Odometer"
      },
      {
        "label": "TRANSMISSION",
        "value": "6-Speed Manual Transmission"
      },
      {
        "label": "PAPERS & REGISTRATION",
        "value": "Complete Papers • Registered"
      },
      {
        "label": "DEALER INCLUSIONS",
        "value": "Free Helmet, Full Tank & Free Delivery"
      },
      {
        "label": "CONDITION & WARRANTY",
        "value": "Good Condition • With JMC Warranty"
      }
    ]
  },
  {
    "id": "jmc-motor-winner-x-2024",
    "sku": "HND-WNX150-2024",
    "categoryKey": "underbone-clutch",
    "categoryBadge": "MANUAL UNDERBONE ABS",
    "transmissionType": "Manual Transmission",
    "brand": "HONDA",
    "name": "Winner X 150 ABS (2024 Model • Low ODO)",
    "price": "₱89,000.00",
    "numericPrice": 89000,
    "monthlyPrice": "Low ODO • Complete Papers • Registered",
    "engineSpec": "149.1cc Liquid-Cooled DOHC 4-Valve PGM-FI",
    "powerSpec": "15.4 HP • 6-Speed Slipper Clutch • Front ABS",
    "image": "/uploads/jmc-motor-winner-x-2024.jpg",
    "galleryImages": [
      "/uploads/jmc-motor-winner-x-2024.jpg"
    ],
    "stockBranches": "IN STOCK • JMC CARMOTO TORIL & POLOMOLOK",
    "voucherCode": "JMCWNX89",
    "voucherDiscount": "Free Helmet + Free Full Tank + Free Delivery",
    "description": "Almost-new 2024 Honda Winner X 150 ABS with low odometer reading at JMC CarMoto for ₱89,000. Complete papers, registered, plus free helmet, full tank, delivery, and warranty.",
    "colorways": [
      {
        "name": "Tricolor HRC Racing",
        "hex": "#DC2626"
      },
      {
        "name": "Matte Black / Silver",
        "hex": "#18181B"
      }
    ],
    "telemetrySpecs": [
      {
        "label": "ENGINE ARCHITECTURE",
        "value": "149.1cc Liquid-Cooled DOHC 4V PGM-FI"
      },
      {
        "label": "MODEL YEAR & ODO",
        "value": "2024 Model • Low Odometer"
      },
      {
        "label": "TRANSMISSION",
        "value": "6-Speed Manual Assist & Slipper Clutch"
      },
      {
        "label": "PAPERS & REGISTRATION",
        "value": "Complete Papers • Registered"
      },
      {
        "label": "DEALER INCLUSIONS",
        "value": "Free Helmet, Full Tank & Free Delivery"
      },
      {
        "label": "CONDITION & WARRANTY",
        "value": "Good Condition • With JMC Warranty"
      }
    ]
  },
  {
    "id": "jmc-motor-raider150-2022",
    "sku": "SZK-RDR150-2022",
    "categoryKey": "underbone-clutch",
    "categoryBadge": "HYPER UNDERBONE DOHC",
    "transmissionType": "Manual Transmission",
    "brand": "SUZUKI",
    "name": "Raider R150 Fi DOHC (2022 Model • 10K ODO)",
    "price": "₱85,000.00",
    "numericPrice": 85000,
    "monthlyPrice": "10K km ODO • Complete Papers • Registered",
    "engineSpec": "147.3cc Liquid-Cooled DOHC 4-Valve EFI",
    "powerSpec": "18.4 HP @ 10,000 RPM • 6-Speed Manual • 10K ODO",
    "image": "/uploads/jmc-motor-raider150-2022.jpg",
    "galleryImages": [
      "/uploads/jmc-motor-raider150-2022.jpg"
    ],
    "stockBranches": "IN STOCK • JMC CARMOTO TORIL & POLOMOLOK",
    "voucherCode": "JMCRDR85",
    "voucherDiscount": "Free Helmet + Free Full Tank + Free Delivery",
    "description": "Well-kept 2022 Suzuki Raider R150 Fi with 10K km ODO from JMC CarMoto. Registered with complete papers, DOHC 4-valve liquid-cooled performance, plus free helmet, full tank, free delivery, and warranty.",
    "colorways": [
      {
        "name": "Metallic Matte Black / Red",
        "hex": "#DC2626"
      },
      {
        "name": "Titan Black",
        "hex": "#18181B"
      }
    ],
    "telemetrySpecs": [
      {
        "label": "ENGINE ARCHITECTURE",
        "value": "147.3cc Liquid-Cooled Twin-Cam DOHC"
      },
      {
        "label": "MODEL YEAR & ODO",
        "value": "2022 Model • 10,000 km Odometer"
      },
      {
        "label": "TRANSMISSION",
        "value": "6-Speed Manual Clutch Transmission"
      },
      {
        "label": "PAPERS & REGISTRATION",
        "value": "Complete Papers • Registered"
      },
      {
        "label": "DEALER INCLUSIONS",
        "value": "Free Helmet, Full Tank & Free Delivery"
      },
      {
        "label": "CONDITION & WARRANTY",
        "value": "Good Condition • With JMC Warranty"
      }
    ]
  },
  {
    "id": "jmc-motor-versys-650",
    "sku": "KWK-VRS650-TRG",
    "categoryKey": "superbikes",
    "categoryBadge": "TOURING BIG BIKE 650CC",
    "transmissionType": "Manual Transmission",
    "brand": "KAWASAKI",
    "name": "Versys 650 Touring Edition w/ Hard Panniers",
    "price": "₱265,000.00",
    "numericPrice": 265000,
    "monthlyPrice": "Complete Papers • w/ Side Panniers & Top Box",
    "engineSpec": "649cc Liquid-Cooled DOHC Parallel-Twin EFI",
    "powerSpec": "67 HP • 6-Speed Manual • Full Touring Luggage Setup",
    "image": "/uploads/jmc-motor-versys-650.jpg",
    "galleryImages": [
      "/uploads/jmc-motor-versys-650.jpg"
    ],
    "stockBranches": "IN STOCK • JMC CARMOTO TORIL & POLOMOLOK",
    "voucherCode": "JMCVRS265",
    "voucherDiscount": "Free Helmet + Free Full Tank + Free Delivery",
    "description": "Long-distance touring ready Kawasaki Versys 650 complete with hard side panniers and top box at JMC CarMoto. Registered with complete papers, free helmet, full tank, delivery, and warranty.",
    "colorways": [
      {
        "name": "Metallic Spark Black / Green",
        "hex": "#16A34A"
      },
      {
        "name": "Stealth Touring Black",
        "hex": "#18181B"
      }
    ],
    "telemetrySpecs": [
      {
        "label": "ENGINE ARCHITECTURE",
        "value": "649cc Liquid-Cooled Parallel-Twin DOHC"
      },
      {
        "label": "MAX OUTPUT",
        "value": "67 HP • 61 Nm Torque • Expressway Legal"
      },
      {
        "label": "TRANSMISSION & LUGGAGE",
        "value": "6-Speed Manual • Hard Side Panniers + Top Box"
      },
      {
        "label": "PAPERS & REGISTRATION",
        "value": "Complete Papers • Registered"
      },
      {
        "label": "DEALER INCLUSIONS",
        "value": "Free Helmet, Full Tank & Free Delivery"
      },
      {
        "label": "CONDITION & WARRANTY",
        "value": "Good Condition • With JMC Warranty"
      }
    ]
  },
  {
    "id": "jmc-motor-benelli-evo200-2021",
    "sku": "BNL-MTB200-2021",
    "categoryKey": "underbone-clutch",
    "categoryBadge": "CRUISER MANUAL 200CC",
    "transmissionType": "Manual Transmission",
    "brand": "BENELLI",
    "name": "Motobi 200 Evo EFI Cruiser (2021 Model • 8K ODO)",
    "price": "₱85,000.00",
    "numericPrice": 85000,
    "monthlyPrice": "8K km ODO • Complete Papers • Registered",
    "engineSpec": "197cc Oil-Cooled 4-Stroke SOHC Fuel-Injected",
    "powerSpec": "12.9 HP • 5-Speed Manual Cruiser • 8K Odometer",
    "image": "/uploads/jmc-motor-benelli-evo200-2021.jpg",
    "galleryImages": [
      "/uploads/jmc-motor-benelli-evo200-2021.jpg"
    ],
    "stockBranches": "IN STOCK • JMC CARMOTO TORIL & POLOMOLOK",
    "voucherCode": "JMCBNL85",
    "voucherDiscount": "Free Helmet + Free Full Tank + Free Delivery",
    "description": "Low-mileage 2021 Benelli Motobi 200 Evo EFI (8K ODO) classic cruiser at JMC CarMoto for ₱85,000. Registered with complete papers, free helmet, full tank, free delivery, and warranty.",
    "colorways": [
      {
        "name": "Classic Gloss Black",
        "hex": "#18181B"
      },
      {
        "name": "Graphite Bronze",
        "hex": "#57534E"
      }
    ],
    "telemetrySpecs": [
      {
        "label": "ENGINE ARCHITECTURE",
        "value": "197cc Oil-Cooled SOHC Fuel-Injected"
      },
      {
        "label": "MODEL YEAR & ODO",
        "value": "2021 Model • 8,000 km Odometer"
      },
      {
        "label": "TRANSMISSION",
        "value": "5-Speed Manual Clutch Cruiser"
      },
      {
        "label": "PAPERS & REGISTRATION",
        "value": "Complete Papers • Registered"
      },
      {
        "label": "DEALER INCLUSIONS",
        "value": "Free Helmet, Full Tank & Free Delivery"
      },
      {
        "label": "CONDITION & WARRANTY",
        "value": "Good Condition • With JMC Warranty"
      }
    ]
  },
  {
    "id": "jmc-motor-cfmoto-nk300-2021",
    "sku": "CFM-300NK-2021",
    "categoryKey": "superbikes",
    "categoryBadge": "NAKED SPORT 300CC",
    "transmissionType": "Manual Transmission",
    "brand": "CFMOTO",
    "name": "300NK ABS TFT Display (2021 Model • 10K ODO)",
    "price": "₱89,000.00",
    "numericPrice": 89000,
    "monthlyPrice": "10K km ODO • Complete Papers • Registered",
    "engineSpec": "292.4cc Liquid-Cooled DOHC Single-Cylinder",
    "powerSpec": "27.5 HP • 6-Speed Manual • Continental ABS • 10K ODO",
    "image": "/uploads/jmc-motor-cfmoto-nk300-2021.jpg",
    "galleryImages": [
      "/uploads/jmc-motor-cfmoto-nk300-2021.jpg"
    ],
    "stockBranches": "IN STOCK • JMC CARMOTO TORIL & POLOMOLOK",
    "voucherCode": "JMCNK300",
    "voucherDiscount": "Free Helmet + Free Full Tank + Free Delivery",
    "description": "Aggressive 2021 CFMoto 300NK naked streetfighter (10K ODO) at JMC CarMoto for ₱89,000. Registered with complete papers, full-color TFT dash, ABS brakes, free helmet, full tank, and warranty.",
    "colorways": [
      {
        "name": "Nebula Black / Cyan",
        "hex": "#06B6D4"
      },
      {
        "name": "Titanium Silver",
        "hex": "#52525B"
      }
    ],
    "telemetrySpecs": [
      {
        "label": "ENGINE ARCHITECTURE",
        "value": "292.4cc Liquid-Cooled DOHC Bosch EFI"
      },
      {
        "label": "MODEL YEAR & ODO",
        "value": "2021 Model • 10,000 km Odometer"
      },
      {
        "label": "TRANSMISSION",
        "value": "6-Speed Manual Slipper Clutch"
      },
      {
        "label": "PAPERS & REGISTRATION",
        "value": "Complete Papers • Registered"
      },
      {
        "label": "DEALER INCLUSIONS",
        "value": "Free Helmet, Full Tank & Free Delivery"
      },
      {
        "label": "CONDITION & WARRANTY",
        "value": "Good Condition • With JMC Warranty"
      }
    ]
  },
  {
    "id": "jmc-motor-yamaha-yz250fx",
    "sku": "YMH-YZ250FX-JMC",
    "categoryKey": "superbikes",
    "categoryBadge": "4-STROKE ENDURO DIRTBIKE",
    "transmissionType": "Manual Transmission",
    "brand": "YAMAHA",
    "name": "YZ250FX 4-Stroke Cross-Country Competition Dirtbike",
    "price": "₱295,000.00",
    "numericPrice": 295000,
    "monthlyPrice": "Trail & Competition Ready • With Warranty",
    "engineSpec": "250cc Liquid-Cooled DOHC 4-Valve Titanium 4-Stroke",
    "powerSpec": "YZ Reverse-Head Motor • 6-Speed Wide-Ratio • Electric Start",
    "image": "/uploads/jmc-motor-yamaha-yz250fx.jpg",
    "galleryImages": [
      "/uploads/jmc-motor-yamaha-yz250fx.jpg"
    ],
    "stockBranches": "IN STOCK • JMC CARMOTO TORIL & POLOMOLOK",
    "voucherCode": "JMCYZFX295",
    "voucherDiscount": "Free Helmet + Free Full Tank + Free Delivery",
    "description": "Track and trail weapon Yamaha YZ250FX 4-stroke available at JMC CarMoto for ₱295,000. KYB SSS forks, bilateral beam aluminum frame, good condition, includes free helmet, full tank, free delivery, and warranty.",
    "colorways": [
      {
        "name": "Team Yamaha Racing Blue",
        "hex": "#1D4ED8"
      }
    ],
    "telemetrySpecs": [
      {
        "label": "ENGINE ARCHITECTURE",
        "value": "250cc DOHC 4-Stroke Titanium 4-Valve"
      },
      {
        "label": "STARTING & TUNING",
        "value": "Electric Start • YZ Power Tuner Ready"
      },
      {
        "label": "TRANSMISSION",
        "value": "6-Speed Wide-Ratio Enduro Gearbox"
      },
      {
        "label": "SUSPENSION",
        "value": "KYB Speed-Sensitive System (SSS) Coil Spring"
      },
      {
        "label": "DEALER INCLUSIONS",
        "value": "Free Helmet, Full Tank & Free Delivery"
      },
      {
        "label": "CONDITION & WARRANTY",
        "value": "Good Condition • With JMC Warranty"
      }
    ]
  },
  {
    "id": "jmc-motor-kymco-dollar150",
    "sku": "KYM-DLR150-JMC",
    "categoryKey": "scooters",
    "categoryBadge": "UTILITY SCOOTER • 1K ODO",
    "transmissionType": "Automatic Scooter",
    "brand": "KYMCO",
    "name": "Dollar 150 Utility Scooter (1K km Ultra-Low ODO)",
    "price": "₱99,000.00",
    "numericPrice": 99000,
    "monthlyPrice": "1K km ODO • Complete Papers • Like New",
    "engineSpec": "150cc ISG Quiet-Start 4-Valve Fuel-Injected",
    "powerSpec": "11.5 PS • Automatic CVT • 1,000 km Ultra-Low ODO",
    "image": "/uploads/jmc-motor-kymco-dollar150.jpg",
    "galleryImages": [
      "/uploads/jmc-motor-kymco-dollar150.jpg"
    ],
    "stockBranches": "IN STOCK • JMC CARMOTO TORIL & POLOMOLOK",
    "voucherCode": "JMCKYM99",
    "voucherDiscount": "1K ODO Unit • Free Helmet, Full Tank & Delivery",
    "description": "Practically brand new Kymco Dollar 150 with only 1K km odometer reading at JMC CarMoto for ₱99,000. Heavy-duty utility rack chassis, complete papers, registered, free helmet, full tank, and warranty.",
    "colorways": [
      {
        "name": "Matte Tactical White / Olive",
        "hex": "#D9F99D"
      },
      {
        "name": "Utility Gray",
        "hex": "#52525B"
      }
    ],
    "telemetrySpecs": [
      {
        "label": "ENGINE ARCHITECTURE",
        "value": "150cc ISG 4-Valve Fuel-Injected"
      },
      {
        "label": "ODOMETER READING",
        "value": "1,000 km (1K ODO) • Fresh Unit"
      },
      {
        "label": "TRANSMISSION",
        "value": "Automatic CVT Transmission"
      },
      {
        "label": "PAPERS & REGISTRATION",
        "value": "Complete Papers • Registered"
      },
      {
        "label": "DEALER INCLUSIONS",
        "value": "Free Helmet, Full Tank & Free Delivery"
      },
      {
        "label": "CONDITION & WARRANTY",
        "value": "Good Condition • With JMC Warranty"
      }
    ]
  },
  {
    "id": "jmc-motor-yamaha-yz250",
    "sku": "YMH-YZ250-MX",
    "categoryKey": "superbikes",
    "categoryBadge": "MOTOCROSS OFF-ROAD",
    "transmissionType": "Manual Transmission",
    "brand": "YAMAHA",
    "name": "YZ250 Competition Off-Road Dirtbike",
    "price": "₱279,000.00",
    "numericPrice": 279000,
    "monthlyPrice": "Ready to Ride • Free Helmet & Full Tank",
    "engineSpec": "249cc Liquid-Cooled YPVS Power-Valve Motor",
    "powerSpec": "5-Speed Close-Ratio • Semi-Double Cradle Alloy Frame",
    "image": "/uploads/jmc-motor-yamaha-yz250.jpg",
    "galleryImages": [
      "/uploads/jmc-motor-yamaha-yz250.jpg"
    ],
    "stockBranches": "IN STOCK • JMC CARMOTO TORIL & POLOMOLOK",
    "voucherCode": "JMCYZ279",
    "voucherDiscount": "Free Helmet + Free Full Tank + Free Delivery",
    "description": "Crisp and trail-ready Yamaha YZ250 dirtbike available at JMC CarMoto for ₱279,000. Built with championship aluminum frame, KYB suspension, good condition, free helmet, full tank, free delivery, and warranty.",
    "colorways": [
      {
        "name": "Monster Racing Black / Blue",
        "hex": "#1D4ED8"
      }
    ],
    "telemetrySpecs": [
      {
        "label": "ENGINE ARCHITECTURE",
        "value": "249cc Liquid-Cooled YPVS Competition Motor"
      },
      {
        "label": "CHASSIS",
        "value": "Lightweight Forged Aluminum Semi-Double Cradle"
      },
      {
        "label": "TRANSMISSION",
        "value": "5-Speed Close-Ratio Manual Clutch"
      },
      {
        "label": "SUSPENSION",
        "value": "KYB Fully Adjustable Inverted Forks"
      },
      {
        "label": "DEALER INCLUSIONS",
        "value": "Free Helmet, Full Tank & Free Delivery"
      },
      {
        "label": "CONDITION & WARRANTY",
        "value": "Good Condition • With JMC Warranty"
      }
    ]
  },
  {
    "id": "jmc-motor-nmax-v2-2023",
    "sku": "YMH-NMX155V2-2023",
    "categoryKey": "scooters",
    "categoryBadge": "MAXI SCOOTER ABS",
    "transmissionType": "Automatic Scooter",
    "brand": "YAMAHA",
    "name": "NMAX 155 V2 ABS (2023 Model • 10K ODO)",
    "price": "₱110,000.00",
    "numericPrice": 110000,
    "monthlyPrice": "10K km ODO • Complete Papers • Registered",
    "engineSpec": "155cc Blue Core VVA Liquid-Cooled 4-Valve",
    "powerSpec": "15.4 PS • Dual-Channel ABS + TCS • 10K Odometer",
    "image": "/uploads/jmc-motor-nmax-v2-2023.jpg",
    "galleryImages": [
      "/uploads/jmc-motor-nmax-v2-2023.jpg"
    ],
    "stockBranches": "IN STOCK • JMC CARMOTO TORIL & POLOMOLOK",
    "voucherCode": "JMCNMX110",
    "voucherDiscount": "Free Helmet + Free Full Tank + Free Delivery",
    "description": "Fresh 2023 Yamaha NMAX V2 ABS with only 10K km odometer at JMC CarMoto for ₱110,000. Registered with complete papers, keyless Smart Key, Traction Control, free helmet, full tank, delivery, and warranty.",
    "colorways": [
      {
        "name": "Matte Black / Gold Wheels",
        "hex": "#18181B"
      },
      {
        "name": "Prestige Gray",
        "hex": "#52525B"
      }
    ],
    "telemetrySpecs": [
      {
        "label": "ENGINE ARCHITECTURE",
        "value": "155cc Blue Core SOHC 4-Valve VVA"
      },
      {
        "label": "MODEL YEAR & ODO",
        "value": "2023 Model • 10,000 km Odometer"
      },
      {
        "label": "TRANSMISSION & SAFETY",
        "value": "Automatic CVT • Dual-Channel ABS + TCS"
      },
      {
        "label": "PAPERS & REGISTRATION",
        "value": "Complete Papers • Registered"
      },
      {
        "label": "DEALER INCLUSIONS",
        "value": "Free Helmet, Full Tank & Free Delivery"
      },
      {
        "label": "CONDITION & WARRANTY",
        "value": "Good Condition • With JMC Warranty"
      }
    ]
  },
  {
    "id": "jmc-motor-cb150x-2024",
    "sku": "HND-CB150X-2024",
    "categoryKey": "underbone-clutch",
    "categoryBadge": "ADVENTURE SPORT TOURING",
    "transmissionType": "Manual Transmission",
    "brand": "HONDA",
    "name": "CB150X Adventure (2024 Model • Low ODO)",
    "price": "₱119,000.00",
    "numericPrice": 119000,
    "monthlyPrice": "Low ODO • Complete Papers • Registered",
    "engineSpec": "149cc Liquid-Cooled DOHC 4-Valve PGM-FI",
    "powerSpec": "15.6 PS • 6-Speed Manual • Inverted Showa Forks",
    "image": "/uploads/jmc-motor-cb150x-2024.jpg",
    "galleryImages": [
      "/uploads/jmc-motor-cb150x-2024.jpg"
    ],
    "stockBranches": "IN STOCK • JMC CARMOTO TORIL & POLOMOLOK",
    "voucherCode": "JMCCB119",
    "voucherDiscount": "Free Helmet + Free Full Tank + Free Delivery",
    "description": "Fresh 2024 Honda CB150X low-mileage adventure bike from JMC CarMoto at ₱119,000. Complete papers, registered, upright touring ergonomics, Showa upside-down forks, free helmet, full tank, free delivery, and warranty.",
    "colorways": [
      {
        "name": "Amazon Matte Green / Black",
        "hex": "#3F6212"
      },
      {
        "name": "Volcano Matte Black",
        "hex": "#18181B"
      }
    ],
    "telemetrySpecs": [
      {
        "label": "ENGINE ARCHITECTURE",
        "value": "149cc Liquid-Cooled DOHC 4-Valve PGM-FI"
      },
      {
        "label": "MODEL YEAR & ODO",
        "value": "2024 Model • Low Odometer"
      },
      {
        "label": "TRANSMISSION",
        "value": "6-Speed Manual Transmission"
      },
      {
        "label": "PAPERS & REGISTRATION",
        "value": "Complete Papers • Registered"
      },
      {
        "label": "DEALER INCLUSIONS",
        "value": "Free Helmet, Full Tank & Free Delivery"
      },
      {
        "label": "CONDITION & WARRANTY",
        "value": "Good Condition • With JMC Warranty"
      }
    ]
  }
];

const NEW_ARRIVAL_CARS: NewArrivalMotor[] = [
  {
    "id": "jmc-car-navara-pro4x-2022",
    "sku": "NSN-NVRPRO4X-2022",
    "categoryKey": "cars",
    "categoryBadge": "4X4 OFF-ROAD PICKUP",
    "transmissionType": "4x4 Off-Road / AT",
    "brand": "NISSAN",
    "name": "Navara PRO-4X 4x4 Automatic Transmission (2022 Model)",
    "price": "₱1,095,000.00",
    "numericPrice": 1095000,
    "monthlyPrice": "DP ₱165K • ₱32,234/mo (4Y) • ₱38,767/mo (3Y)",
    "engineSpec": "2.5L YD25DDTi Turbo Intercooled Diesel 4x4",
    "powerSpec": "190 PS • 450 Nm Torque • 7-Speed AT w/ 4WD Lock",
    "image": "/uploads/jmc-car-navara-pro4x-2022.jpg",
    "galleryImages": [
      "/uploads/jmc-car-navara-pro4x-2022.jpg"
    ],
    "stockBranches": "IN STOCK • JMC CARMOTO TORIL & POLOMOLOK",
    "voucherCode": "DP165K",
    "voucherDiscount": "DP ₱165K • ₱32,234/mo (4Y) / ₱38,767/mo (3Y)",
    "description": "2022 Nissan Navara PRO-4X 4x4 AT available in cash or flexible financing at JMC CarMoto. Cash price ₱1,095,000 or ₱165,000 DP (₱38,767/mo for 3 years or ₱32,234/mo for 4 years). Complete clean OR/CR papers.",
    "colorways": [
      {
        "name": "Stealth Gray / Lava Red PRO-4X",
        "hex": "#4B5563"
      },
      {
        "name": "Brilliant Silver",
        "hex": "#9CA3AF"
      }
    ],
    "telemetrySpecs": [
      {
        "label": "ENGINE ARCHITECTURE",
        "value": "2.5L YD25DDTi Variable Turbo Diesel"
      },
      {
        "label": "DOWNPAYMENT OPTION",
        "value": "₱165,000 Downpayment (Financing)"
      },
      {
        "label": "MONTHLY FINANCING",
        "value": "₱38,767/mo (3 Yrs) • ₱32,234/mo (4 Yrs)"
      },
      {
        "label": "DRIVETRAIN",
        "value": "Shift-on-the-Fly 4x4 w/ 7-Speed AT"
      },
      {
        "label": "OFF-ROAD FEATURES",
        "value": "Electronic Locking Rear Diff • 360° Monitor"
      },
      {
        "label": "DOCUMENTS & WARRANTY",
        "value": "Complete Original OR/CR • Dealer Verified"
      }
    ]
  },
  {
    "id": "jmc-car-mg-zs-alpha-2019",
    "sku": "MG-ZSALPHA-2019",
    "categoryKey": "cars",
    "categoryBadge": "PANORAMIC CROSSOVER AT",
    "transmissionType": "Automatic / CVT Car",
    "brand": "MG",
    "name": "ZS Alpha Panoramic Sunroof AT (2019 Model)",
    "price": "₱485,000.00",
    "numericPrice": 485000,
    "monthlyPrice": "DP ₱72K • ₱14,272/mo (4Y) • ₱17,165/mo (3Y)",
    "engineSpec": "1.5L DOHC 16V NSE Major Gasoline",
    "powerSpec": "114 HP • Automatic • Panoramic Skyroof & Push Start",
    "image": "/uploads/jmc-car-mg-zs-alpha-2019.jpg",
    "galleryImages": [
      "/uploads/jmc-car-mg-zs-alpha-2019.jpg"
    ],
    "stockBranches": "IN STOCK • JMC CARMOTO TORIL & POLOMOLOK",
    "voucherCode": "DP72K",
    "voucherDiscount": "DP ₱72K • ₱14,272/mo (4Y) / ₱17,165/mo (3Y)",
    "description": "2019 MG ZS Alpha top-of-the-line crossover with panoramic sunroof at JMC CarMoto. Cash ₱485,000 or ₱72,000 Downpayment (₱17,165/mo 3Y or ₱14,272/mo 4Y). Complete papers and inspected.",
    "colorways": [
      {
        "name": "Laser Blue Metallic",
        "hex": "#1D4ED8"
      },
      {
        "name": "Electro Optic Orange",
        "hex": "#EA580C"
      }
    ],
    "telemetrySpecs": [
      {
        "label": "ENGINE ARCHITECTURE",
        "value": "1.5L DOHC 16V 4-Cylinder Gasoline"
      },
      {
        "label": "DOWNPAYMENT OPTION",
        "value": "₱72,000 Low Downpayment"
      },
      {
        "label": "MONTHLY FINANCING",
        "value": "₱17,165/mo (3 Yrs) • ₱14,272/mo (4 Yrs)"
      },
      {
        "label": "TRANSMISSION",
        "value": "Automatic w/ Tiptronic Manual Mode"
      },
      {
        "label": "CABIN HIGHLIGHT",
        "value": "Full Panoramic Sunroof • Leather Seats"
      },
      {
        "label": "DOCUMENTS & WARRANTY",
        "value": "Complete Papers (OR/CR) • Verified Unit"
      }
    ]
  },
  {
    "id": "jmc-car-montero-gls-2016",
    "sku": "MTS-MNTGLS-2016",
    "categoryKey": "cars",
    "categoryBadge": "7-SEATER DIESEL SUV",
    "transmissionType": "Automatic / CVT Car",
    "brand": "MITSUBISHI",
    "name": "Montero Sport GLS 2.4L Diesel Automatic (2016 Model)",
    "price": "₱745,000.00",
    "numericPrice": 745000,
    "monthlyPrice": "DP ₱112K • ₱21,925/mo (4Y) • ₱26,368/mo (3Y)",
    "engineSpec": "2.4L 4N15 MIVEC Clean Diesel VGT Turbo",
    "powerSpec": "181 PS • 430 Nm • 8-Speed AT w/ Paddle Shifters",
    "image": "/uploads/jmc-car-montero-gls-2016.jpg",
    "galleryImages": [
      "/uploads/jmc-car-montero-gls-2016.jpg"
    ],
    "stockBranches": "IN STOCK • JMC CARMOTO TORIL & POLOMOLOK",
    "voucherCode": "DP112K",
    "voucherDiscount": "DP ₱112K • ₱21,925/mo (4Y) / ₱26,368/mo (3Y)",
    "description": "2016 Mitsubishi Montero Sport GLS Diesel AT available at JMC CarMoto. Cash ₱745,000 or ₱112,000 Downpayment (₱26,368/mo 3Y or ₱21,925/mo 4Y). Well-maintained 7-seater SUV with complete papers.",
    "colorways": [
      {
        "name": "Savanna White",
        "hex": "#F8FAFC"
      },
      {
        "name": "Sterling Silver",
        "hex": "#9CA3AF"
      }
    ],
    "telemetrySpecs": [
      {
        "label": "ENGINE ARCHITECTURE",
        "value": "2.4L 4N15 MIVEC VGT Turbo Diesel"
      },
      {
        "label": "DOWNPAYMENT OPTION",
        "value": "₱112,000 Downpayment"
      },
      {
        "label": "MONTHLY FINANCING",
        "value": "₱26,368/mo (3 Yrs) • ₱21,925/mo (4 Yrs)"
      },
      {
        "label": "TRANSMISSION",
        "value": "8-Speed Automatic w/ Paddle Shifters"
      },
      {
        "label": "CAPACITY",
        "value": "7-Seater Midsize SUV w/ Dual Zone A/C"
      },
      {
        "label": "DOCUMENTS & WARRANTY",
        "value": "Complete Papers (OR/CR) • Verified Unit"
      }
    ]
  },
  {
    "id": "jmc-car-fj-cruiser-2022",
    "sku": "TYT-FJC4X4-2022",
    "categoryKey": "cars",
    "categoryBadge": "4X4 V6 OFF-ROAD SUV",
    "transmissionType": "4x4 Off-Road / AT",
    "brand": "TOYOTA",
    "name": "FJ Cruiser 4.0L V6 4x4 Automatic (2022 Model)",
    "price": "₱1,795,000.00",
    "numericPrice": 1795000,
    "monthlyPrice": "DP ₱270K • ₱52,827/mo (4Y) • ₱63,532/mo (3Y)",
    "engineSpec": "4.0L 1GR-FE Dual VVT-i 24-Valve V6",
    "powerSpec": "268 HP • 380 Nm • Part-Time 4WD w/ A-TRAC",
    "image": "/uploads/jmc-car-fj-cruiser-2022.jpg",
    "galleryImages": [
      "/uploads/jmc-car-fj-cruiser-2022.jpg"
    ],
    "stockBranches": "IN STOCK • JMC CARMOTO TORIL & POLOMOLOK",
    "voucherCode": "DP270K",
    "voucherDiscount": "DP ₱270K • ₱52,827/mo (4Y) / ₱63,532/mo (3Y)",
    "description": "Iconic 2022 Toyota FJ Cruiser 4x4 V6 AT offered by JMC CarMoto. Cash price ₱1,795,000 or ₱270,000 Downpayment (₱63,532/mo 3Y or ₱52,827/mo 4Y). Collector-grade 4x4 SUV with complete papers.",
    "colorways": [
      {
        "name": "Gray / White Roof",
        "hex": "#6B7280"
      },
      {
        "name": "Smoky Blue",
        "hex": "#1E3A8A"
      }
    ],
    "telemetrySpecs": [
      {
        "label": "ENGINE ARCHITECTURE",
        "value": "4.0L 1GR-FE DOHC V6 Gasoline"
      },
      {
        "label": "DOWNPAYMENT OPTION",
        "value": "₱270,000 Downpayment"
      },
      {
        "label": "MONTHLY FINANCING",
        "value": "₱63,532/mo (3 Yrs) • ₱52,827/mo (4 Yrs)"
      },
      {
        "label": "DRIVETRAIN",
        "value": "Part-Time 4WD + Rear Diff Lock + Crawl Control"
      },
      {
        "label": "HORSEPOWER & TORQUE",
        "value": "268 HP @ 5,600 RPM • 380 Nm"
      },
      {
        "label": "DOCUMENTS & WARRANTY",
        "value": "Complete Papers (OR/CR) • Verified Unit"
      }
    ]
  },
  {
    "id": "jmc-car-haval-h6-2026",
    "sku": "HVL-H6HEV-2026",
    "categoryKey": "cars",
    "categoryBadge": "SUPREME HYBRID AT SUV",
    "transmissionType": "Automatic / CVT Car",
    "brand": "HAVAL",
    "name": "H6 Supreme Hybrid Automatic (2026 Model)",
    "price": "₱1,295,000.00",
    "numericPrice": 1295000,
    "monthlyPrice": "DP ₱195K • ₱38,111/mo (4Y) • ₱45,836/mo (3Y)",
    "engineSpec": "1.5L Turbo Dedicated Hybrid (DHT) System",
    "powerSpec": "243 PS Combined • 530 Nm • Coding Exempt Hybrid",
    "image": "/uploads/jmc-car-haval-h6-2026.jpg",
    "galleryImages": [
      "/uploads/jmc-car-haval-h6-2026.jpg"
    ],
    "stockBranches": "IN STOCK • JMC CARMOTO TORIL & POLOMOLOK",
    "voucherCode": "DP195K",
    "voucherDiscount": "DP ₱195K • ₱38,111/mo (4Y) / ₱45,836/mo (3Y)",
    "description": "Late-model 2026 Haval H6 Supreme Hybrid AT at JMC CarMoto. Cash price ₱1,295,000 or ₱195,000 DP (₱45,836/mo 3Y or ₱38,111/mo 4Y). Coding-exempt hybrid SUV loaded with panoramic roof and 360 cameras.",
    "colorways": [
      {
        "name": "Ayres Gray Metallic",
        "hex": "#4B5563"
      },
      {
        "name": "Hamilton White",
        "hex": "#F8FAFC"
      }
    ],
    "telemetrySpecs": [
      {
        "label": "ENGINE ARCHITECTURE",
        "value": "1.5L Turbo DHT Hybrid Powertrain"
      },
      {
        "label": "DOWNPAYMENT OPTION",
        "value": "₱195,000 Downpayment"
      },
      {
        "label": "MONTHLY FINANCING",
        "value": "₱45,836/mo (3 Yrs) • ₱38,111/mo (4 Yrs)"
      },
      {
        "label": "TRANSMISSION",
        "value": "Dedicated Hybrid Transmission (DHT Auto)"
      },
      {
        "label": "SAFETY & TECH",
        "value": "360° Cam • Autonomous Braking • Panorama Roof"
      },
      {
        "label": "DOCUMENTS & WARRANTY",
        "value": "Complete Papers (OR/CR) • Verified Unit"
      }
    ]
  },
  {
    "id": "jmc-car-nissan-juke-2017",
    "sku": "NSN-JUKE16-2017",
    "categoryKey": "cars",
    "categoryBadge": "SPORT SUBCOMPACT CVT",
    "transmissionType": "Automatic / CVT Car",
    "brand": "NISSAN",
    "name": "Juke 1.6L CVT Push Start (2017 Model)",
    "price": "₱495,000.00",
    "numericPrice": 495000,
    "monthlyPrice": "DP ₱75K • ₱14,566/mo (4Y) • ₱17,519/mo (3Y)",
    "engineSpec": "1.6L HR16DE Dual-Injector Inline-4",
    "powerSpec": "116 PS • Xtronic CVT • Intelligent Key Push Start",
    "image": "/uploads/jmc-car-nissan-juke-2017.jpg",
    "galleryImages": [
      "/uploads/jmc-car-nissan-juke-2017.jpg"
    ],
    "stockBranches": "IN STOCK • JMC CARMOTO TORIL & POLOMOLOK",
    "voucherCode": "DP75K",
    "voucherDiscount": "DP ₱75K • ₱14,566/mo (4Y) / ₱17,519/mo (3Y)",
    "description": "Clean 2017 Nissan Juke 1.6L CVT Push Start at JMC CarMoto for ₱495,000 cash or ₱75,000 Downpayment (₱17,519/mo 3Y or ₱14,566/mo 4Y). Complete papers and ready for viewing.",
    "colorways": [
      {
        "name": "Black Obsidian",
        "hex": "#18181B"
      },
      {
        "name": "Red Alert",
        "hex": "#DC2626"
      }
    ],
    "telemetrySpecs": [
      {
        "label": "ENGINE ARCHITECTURE",
        "value": "1.6L HR16DE 16-Valve Inline-4"
      },
      {
        "label": "DOWNPAYMENT OPTION",
        "value": "₱75,000 Low Downpayment"
      },
      {
        "label": "MONTHLY FINANCING",
        "value": "₱17,519/mo (3 Yrs) • ₱14,566/mo (4 Yrs)"
      },
      {
        "label": "TRANSMISSION",
        "value": "Xtronic CVT w/ Normal, Sport & Eco Modes"
      },
      {
        "label": "FEATURES",
        "value": "Push-Button Start • Integrated Control Display"
      },
      {
        "label": "DOCUMENTS & WARRANTY",
        "value": "Complete Papers (OR/CR) • Verified Unit"
      }
    ]
  },
  {
    "id": "jmc-car-ford-transit-2020",
    "sku": "FRD-TRNS15-2020",
    "categoryKey": "cars",
    "categoryBadge": "15-SEATER DIESEL VAN",
    "transmissionType": "Manual Transmission",
    "brand": "FORD",
    "name": "Transit 15-Seater Diesel Manual (2020 Model)",
    "price": "₱1,795,000.00",
    "numericPrice": 1795000,
    "monthlyPrice": "DP ₱270K • ₱52,827/mo (4Y) • ₱63,532/mo (3Y)",
    "engineSpec": "2.2L Duratorq TDCi Turbo Diesel I4",
    "powerSpec": "135 PS • 385 Nm • 6-Speed Manual • High-Roof 15-Seater",
    "image": "/uploads/jmc-car-ford-transit-2020.jpg",
    "galleryImages": [
      "/uploads/jmc-car-ford-transit-2020.jpg"
    ],
    "stockBranches": "IN STOCK • JMC CARMOTO TORIL & POLOMOLOK",
    "voucherCode": "DP270K",
    "voucherDiscount": "DP ₱270K • ₱52,827/mo (4Y) / ₱63,532/mo (3Y)",
    "description": "2020 Ford Transit 15-Seater Diesel Manual van at JMC CarMoto. Ideal for executive shuttle or family travel. Cash ₱1,795,000 or ₱270,000 DP (₱63,532/mo 3Y or ₱52,827/mo 4Y).",
    "colorways": [
      {
        "name": "Frozen White",
        "hex": "#F8FAFC"
      }
    ],
    "telemetrySpecs": [
      {
        "label": "ENGINE ARCHITECTURE",
        "value": "2.2L Duratorq TDCi Intercooled Diesel"
      },
      {
        "label": "DOWNPAYMENT OPTION",
        "value": "₱270,000 Downpayment"
      },
      {
        "label": "MONTHLY FINANCING",
        "value": "₱63,532/mo (3 Yrs) • ₱52,827/mo (4 Yrs)"
      },
      {
        "label": "TRANSMISSION",
        "value": "6-Speed Manual Transmission"
      },
      {
        "label": "CAPACITY",
        "value": "15-Seater High-Roof w/ Rear Climate Ducts"
      },
      {
        "label": "DOCUMENTS & WARRANTY",
        "value": "Complete Papers (OR/CR) • Verified Unit"
      }
    ]
  },
  {
    "id": "jmc-car-hilux-conquest-2020",
    "sku": "TYT-HLXCNQ-2020",
    "categoryKey": "cars",
    "categoryBadge": "CONQUEST DIESEL PICKUP",
    "transmissionType": "4x4 Off-Road / AT",
    "brand": "TOYOTA",
    "name": "Hilux Conquest G 2.4L Diesel (2020 Model)",
    "price": "₱995,000.00",
    "numericPrice": 995000,
    "monthlyPrice": "DP ₱150K • ₱29,282/mo (4Y) • ₱35,217/mo (3Y)",
    "engineSpec": "2.4L 2GD-FTV VNT Turbo Diesel",
    "powerSpec": "150 PS • 400 Nm Torque • Conquest Factory Body Kit",
    "image": "/uploads/jmc-car-hilux-conquest-2020.jpg",
    "galleryImages": [
      "/uploads/jmc-car-hilux-conquest-2020.jpg"
    ],
    "stockBranches": "IN STOCK • JMC CARMOTO TORIL & POLOMOLOK",
    "voucherCode": "DP150K",
    "voucherDiscount": "DP ₱150K • ₱29,282/mo (4Y) / ₱35,217/mo (3Y)",
    "description": "2020 Toyota Hilux Conquest G Diesel available at JMC CarMoto. Cash ₱995,000 or ₱150,000 DP (₱35,217/mo 3Y or ₱29,282/mo 4Y). Clean unit with complete OR/CR papers.",
    "colorways": [
      {
        "name": "Super White II / Black Trim",
        "hex": "#F8FAFC"
      },
      {
        "name": "Attitude Black Mica",
        "hex": "#18181B"
      }
    ],
    "telemetrySpecs": [
      {
        "label": "ENGINE ARCHITECTURE",
        "value": "2.4L 2GD-FTV VNT Intercooled Diesel"
      },
      {
        "label": "DOWNPAYMENT OPTION",
        "value": "₱150,000 Downpayment"
      },
      {
        "label": "MONTHLY FINANCING",
        "value": "₱35,217/mo (3 Yrs) • ₱29,282/mo (4 Yrs)"
      },
      {
        "label": "MODEL & TRIM",
        "value": "2020 Conquest G Sports Bar & Fender Flares"
      },
      {
        "label": "TORQUE & OUTPUT",
        "value": "150 PS • 400 Nm Heavy-Duty Pulling Power"
      },
      {
        "label": "DOCUMENTS & WARRANTY",
        "value": "Complete Papers (OR/CR) • Verified Unit"
      }
    ]
  },
  {
    "id": "jmc-car-navara-vl-2021",
    "sku": "NSN-NVRVL4X4-2021",
    "categoryKey": "cars",
    "categoryBadge": "4X4 MT PUSH START",
    "transmissionType": "4x4 Off-Road / AT",
    "brand": "NISSAN",
    "name": "Navara VL 4x4 Manual Push Start (2021 Model)",
    "price": "₱895,000.00",
    "numericPrice": 895000,
    "monthlyPrice": "DP ₱135K • ₱26,339/mo (4Y) • ₱31,677/mo (3Y)",
    "engineSpec": "2.5L YD25DDTi Turbo Diesel 4x4",
    "powerSpec": "190 PS • 450 Nm • 6-Speed Manual 4WD + Push Start",
    "image": "/uploads/jmc-car-navara-vl-2021.jpg",
    "galleryImages": [
      "/uploads/jmc-car-navara-vl-2021.jpg"
    ],
    "stockBranches": "IN STOCK • JMC CARMOTO TORIL & POLOMOLOK",
    "voucherCode": "DP135K",
    "voucherDiscount": "DP ₱135K • ₱26,339/mo (4Y) / ₱31,677/mo (3Y)",
    "description": "Price-dropped 2021 Nissan Navara VL 4x4 Manual Push Start (from ₱995K down to ₱895,000 cash) at JMC CarMoto. Financing available at ₱135K DP (₱31,677/mo 3Y or ₱26,339/mo 4Y).",
    "colorways": [
      {
        "name": "Savanna Orange / Gunmetal",
        "hex": "#EA580C"
      },
      {
        "name": "Alpine White",
        "hex": "#F8FAFC"
      }
    ],
    "telemetrySpecs": [
      {
        "label": "ENGINE ARCHITECTURE",
        "value": "2.5L YD25DDTi 16-Valve VGS Turbo Diesel"
      },
      {
        "label": "DOWNPAYMENT OPTION",
        "value": "₱135,000 Downpayment"
      },
      {
        "label": "MONTHLY FINANCING",
        "value": "₱31,677/mo (3 Yrs) • ₱26,339/mo (4 Yrs)"
      },
      {
        "label": "DRIVETRAIN",
        "value": "6-Speed Manual Transmission w/ 4x4 Transfer Case"
      },
      {
        "label": "KEY FEATURES",
        "value": "Push-Button Start • Zero Gravity Coil-Spring Rear"
      },
      {
        "label": "DOCUMENTS & WARRANTY",
        "value": "Complete Papers (OR/CR) • Verified Unit"
      }
    ]
  },
  {
    "id": "jmc-car-mazda-bongo-2021",
    "sku": "MZD-BONGO-2021",
    "categoryKey": "cars",
    "categoryBadge": "DOUBLE CAB UTILITY TRUCK",
    "transmissionType": "Manual Transmission",
    "brand": "MAZDA",
    "name": "Bongo Double Cab Drop-Side MT (2021 Model)",
    "price": "₱595,000.00",
    "numericPrice": 595000,
    "monthlyPrice": "DP ₱90K • ₱17,510/mo (4Y) • ₱21,058/mo (3Y)",
    "engineSpec": "2.2L R2 Diesel Crew-Cab Engine",
    "powerSpec": "Manual Transmission • 6-Passenger Double Cab Drop-Side",
    "image": "/uploads/jmc-car-mazda-bongo-2021.jpg",
    "galleryImages": [
      "/uploads/jmc-car-mazda-bongo-2021.jpg"
    ],
    "stockBranches": "IN STOCK • JMC CARMOTO TORIL & POLOMOLOK",
    "voucherCode": "DP90K",
    "voucherDiscount": "DP ₱90K • ₱17,510/mo (4Y) / ₱21,058/mo (3Y)",
    "description": "Work-ready 2021 Mazda Bongo Double Cab Drop-Side Manual truck at JMC CarMoto. Cash ₱595,000 or ₱90,000 Downpayment (₱21,058/mo 3Y or ₱17,510/mo 4Y). Clean chassis with complete papers.",
    "colorways": [
      {
        "name": "Pure White Utility",
        "hex": "#F8FAFC"
      }
    ],
    "telemetrySpecs": [
      {
        "label": "ENGINE ARCHITECTURE",
        "value": "2.2L Heavy-Duty Commercial Diesel"
      },
      {
        "label": "DOWNPAYMENT OPTION",
        "value": "₱90,000 Low Downpayment"
      },
      {
        "label": "MONTHLY FINANCING",
        "value": "₱21,058/mo (3 Yrs) • ₱17,510/mo (4 Yrs)"
      },
      {
        "label": "BODY STYLE",
        "value": "Double Cab 4-Door Crew + Drop-Side Cargo Bed"
      },
      {
        "label": "TRANSMISSION",
        "value": "5-Speed Manual Heavy-Duty Gearbox"
      },
      {
        "label": "DOCUMENTS & WARRANTY",
        "value": "Complete Papers (OR/CR) • Ready to Work"
      }
    ]
  },
  {
    "id": "jmc-car-honda-crv-2019",
    "sku": "HND-CRV19-AT",
    "categoryKey": "cars",
    "categoryBadge": "SUV PUSH START AT",
    "transmissionType": "Automatic / CVT Car",
    "brand": "HONDA",
    "name": "CR-V 2.0L Paddle Shifter Push Start AT (2019 Model)",
    "price": "₱695,000.00",
    "numericPrice": 695000,
    "monthlyPrice": "DP ₱105K • ₱20,453/mo (4Y) • ₱24,598/mo (3Y)",
    "engineSpec": "2.0L SOHC i-VTEC Inline-4 Earth Dreams CVT",
    "powerSpec": "154 PS • Steering Paddle Shifters + Smart Push Start",
    "image": "/uploads/jmc-car-honda-crv-2019.jpg",
    "galleryImages": [
      "/uploads/jmc-car-honda-crv-2019.jpg"
    ],
    "stockBranches": "IN STOCK • JMC CARMOTO TORIL & POLOMOLOK",
    "voucherCode": "DP105K",
    "voucherDiscount": "DP ₱105K • ₱20,453/mo (4Y) / ₱24,598/mo (3Y)",
    "description": "Markdown promo on this 2019 Honda CR-V Automatic with Paddle Shifter & Push Start at JMC CarMoto (₱695,000 cash, reduced from ₱795K). Financing ₱105,000 DP (₱24,598/mo 3Y or ₱20,453/mo 4Y).",
    "colorways": [
      {
        "name": "Modern Steel Gray",
        "hex": "#4B5563"
      },
      {
        "name": "White Orchid Pearl",
        "hex": "#F8FAFC"
      }
    ],
    "telemetrySpecs": [
      {
        "label": "ENGINE ARCHITECTURE",
        "value": "2.0L SOHC i-VTEC 16-Valve Engine"
      },
      {
        "label": "DOWNPAYMENT OPTION",
        "value": "₱105,000 Downpayment"
      },
      {
        "label": "MONTHLY FINANCING",
        "value": "₱24,598/mo (3 Yrs) • ₱20,453/mo (4 Yrs)"
      },
      {
        "label": "TRANSMISSION",
        "value": "Earth Dreams CVT w/ Paddle Shifters"
      },
      {
        "label": "FEATURES",
        "value": "Smart Entry Push Start • Electronic Parking Brake"
      },
      {
        "label": "DOCUMENTS & WARRANTY",
        "value": "Complete Papers (OR/CR) • Verified Unit"
      }
    ]
  },
  {
    "id": "jmc-car-hyundai-santafe-2019",
    "sku": "HYD-SNTF19-CRDI",
    "categoryKey": "cars",
    "categoryBadge": "CRDI DIESEL SUV • 360 CAM",
    "transmissionType": "Automatic / CVT Car",
    "brand": "HYUNDAI",
    "name": "Santa Fe 2.2L CRDi Diesel AT w/ 360 Camera (2019 Model)",
    "price": "₱795,000.00",
    "numericPrice": 795000,
    "monthlyPrice": "DP ₱120K • ₱23,396/mo (4Y) • ₱28,138/mo (3Y)",
    "engineSpec": "2.2L R-Engine CRDi e-VGT Turbo Diesel",
    "powerSpec": "200 PS • 440 Nm • 8-Speed Auto w/ 360 Surround View",
    "image": "/uploads/jmc-car-hyundai-santafe-2019.jpg",
    "galleryImages": [
      "/uploads/jmc-car-hyundai-santafe-2019.jpg"
    ],
    "stockBranches": "IN STOCK • JMC CARMOTO TORIL & POLOMOLOK",
    "voucherCode": "DP120K",
    "voucherDiscount": "DP ₱120K • ₱23,396/mo (4Y) / ₱28,138/mo (3Y)",
    "description": "Premium 2019 Hyundai Santa Fe 2.2L CRDi Diesel Automatic equipped with 360° camera at JMC CarMoto. Cash ₱795,000 or ₱120,000 DP (₱28,138/mo 3Y or ₱23,396/mo 4Y). Complete papers.",
    "colorways": [
      {
        "name": "Phantom Black / Alloy Trim",
        "hex": "#18181B"
      },
      {
        "name": "Glacier White",
        "hex": "#F8FAFC"
      }
    ],
    "telemetrySpecs": [
      {
        "label": "ENGINE ARCHITECTURE",
        "value": "2.2L R-Series CRDi e-VGT Diesel"
      },
      {
        "label": "DOWNPAYMENT OPTION",
        "value": "₱120,000 Downpayment"
      },
      {
        "label": "MONTHLY FINANCING",
        "value": "₱28,138/mo (3 Yrs) • ₱23,396/mo (4 Yrs)"
      },
      {
        "label": "TRANSMISSION",
        "value": "8-Speed SHIFTRONIC Automatic"
      },
      {
        "label": "CAMERA & CABIN",
        "value": "360° Around View Monitor • Leather 7-Seater"
      },
      {
        "label": "DOCUMENTS & WARRANTY",
        "value": "Complete Papers (OR/CR) • Verified Unit"
      }
    ]
  },
  {
    "id": "jmc-car-hilux-conquest-4x4-2018",
    "sku": "TYT-HLX4X4-2018",
    "categoryKey": "cars",
    "categoryBadge": "4X4 CONQUEST MT PICKUP",
    "transmissionType": "4x4 Off-Road / AT",
    "brand": "TOYOTA",
    "name": "Hilux Conquest G 4x4 Manual Transmission (2018 Model)",
    "price": "₱985,000.00",
    "numericPrice": 985000,
    "monthlyPrice": "DP ₱148K • ₱28,987/mo (4Y) • ₱34,863/mo (3Y)",
    "engineSpec": "2.8L 1GD-FTV Turbo Intercooled Diesel 4x4",
    "powerSpec": "177 PS • 420 Nm • 6-Speed iMT Manual w/ Diff Lock",
    "image": "/uploads/jmc-car-hilux-conquest-4x4-2018.jpg",
    "galleryImages": [
      "/uploads/jmc-car-hilux-conquest-4x4-2018.jpg"
    ],
    "stockBranches": "IN STOCK • JMC CARMOTO TORIL & POLOMOLOK",
    "voucherCode": "DP148K",
    "voucherDiscount": "DP ₱148K • ₱28,987/mo (4Y) / ₱34,863/mo (3Y)",
    "description": "True 4x4 2018 Toyota Hilux Conquest G Manual Transmission at JMC CarMoto. Cash ₱985,000 or ₱148,000 DP (₱34,863/mo 3Y or ₱28,987/mo 4Y). Well-kept pickup with complete papers.",
    "colorways": [
      {
        "name": "Attitude Black Mica",
        "hex": "#18181B"
      },
      {
        "name": "Nebula Blue Metallic",
        "hex": "#1E3A8A"
      }
    ],
    "telemetrySpecs": [
      {
        "label": "ENGINE ARCHITECTURE",
        "value": "2.8L 1GD-FTV VNT Turbo Diesel"
      },
      {
        "label": "DOWNPAYMENT OPTION",
        "value": "₱148,000 Downpayment"
      },
      {
        "label": "MONTHLY FINANCING",
        "value": "₱34,863/mo (3 Yrs) • ₱28,987/mo (4 Yrs)"
      },
      {
        "label": "DRIVETRAIN",
        "value": "4x4 Part-Time 4WD w/ 6-Speed Manual"
      },
      {
        "label": "HORSEPOWER & TORQUE",
        "value": "177 PS • 420 Nm Torque"
      },
      {
        "label": "DOCUMENTS & WARRANTY",
        "value": "Complete Papers (OR/CR) • Verified Unit"
      }
    ]
  },
  {
    "id": "jmc-car-fortuner-v-2016",
    "sku": "TYT-FTNV16-AT",
    "categoryKey": "cars",
    "categoryBadge": "7-SEATER V DIESEL AT",
    "transmissionType": "Automatic / CVT Car",
    "brand": "TOYOTA",
    "name": "Fortuner V 2.4L Diesel Automatic (2016 Model)",
    "price": "₱950,000.00",
    "numericPrice": 950000,
    "monthlyPrice": "DP ₱142K • ₱27,958/mo (4Y) • ₱33,625/mo (3Y)",
    "engineSpec": "2.4L 2GD-FTV VNT Turbo Diesel",
    "powerSpec": "150 PS • 400 Nm • 6-Speed Automatic w/ Paddle Shifters",
    "image": "/uploads/jmc-car-fortuner-v-2016.jpg",
    "galleryImages": [
      "/uploads/jmc-car-fortuner-v-2016.jpg"
    ],
    "stockBranches": "IN STOCK • JMC CARMOTO TORIL & POLOMOLOK",
    "voucherCode": "DP142K",
    "voucherDiscount": "DP ₱142K • ₱27,958/mo (4Y) / ₱33,625/mo (3Y)",
    "description": "Clean 2016 Toyota Fortuner V Diesel Automatic SUV at JMC CarMoto. Cash ₱950,000 or ₱142,000 Downpayment (₱33,625/mo 3Y or ₱27,958/mo 4Y). Complete papers and ready for release.",
    "colorways": [
      {
        "name": "White Pearl / Leather Trim",
        "hex": "#F8FAFC"
      },
      {
        "name": "Phantom Brown",
        "hex": "#78350F"
      }
    ],
    "telemetrySpecs": [
      {
        "label": "ENGINE ARCHITECTURE",
        "value": "2.4L 2GD-FTV VNT Turbo Diesel"
      },
      {
        "label": "DOWNPAYMENT OPTION",
        "value": "₱142,000 Downpayment"
      },
      {
        "label": "MONTHLY FINANCING",
        "value": "₱33,625/mo (3 Yrs) • ₱27,958/mo (4 Yrs)"
      },
      {
        "label": "TRANSMISSION",
        "value": "6-Speed Automatic w/ Sequential Shifters"
      },
      {
        "label": "CAPACITY & TRIM",
        "value": "7-Seater V Variant • Smart Key Push Start"
      },
      {
        "label": "DOCUMENTS & WARRANTY",
        "value": "Complete Papers (OR/CR) • Verified Unit"
      }
    ]
  }
];

const CATALOG_PRODUCTS: NewArrivalMotor[] = [
  ...NEW_ARRIVAL_MOTORS,
  ...NEW_ARRIVAL_CARS,
];

const BRAND_SPOTLIGHTS: BrandSpotlightConfig[] = [
  {
    "id": "fleet",
    "brandName": "JMC CARMOTO",
    "outlineTitle": "JMC SHOWR",
    "solidTitle": "OOM FLEET",
    "ctaLabel": "SHOP CARS & MOTORS",
    "trioImages": [
      "/uploads/jmc-car-fj-cruiser-2022.jpg",
      "/uploads/jmc-motor-cb150x-2024.jpg",
      "/uploads/jmc-car-fortuner-v-2016.jpg"
    ],
    "trioNames": [
      "2022 Toyota FJ Cruiser",
      "Honda CB150X 2024",
      "2016 Toyota Fortuner"
    ]
  },
  {
    "id": "yamaha",
    "brandName": "YAMAHA",
    "outlineTitle": "YAMAHA ",
    "solidTitle": "LINEUP",
    "ctaLabel": "SHOP NMAX • FAZZIO • MIO",
    "trioImages": [
      "/uploads/jmc-motor-nmax-v2-2023.jpg",
      "/uploads/jmc-motor-fazzio-125-2023.jpg",
      "/uploads/jmc-motor-mio-gravis-2022.jpg"
    ],
    "trioNames": [
      "NMAX 155 V2 ABS",
      "Mio Fazzio 125",
      "Mio Gravis 125"
    ]
  },
  {
    "id": "honda",
    "brandName": "HONDA",
    "outlineTitle": "HONDA CL",
    "solidTitle": "ASSICS",
    "ctaLabel": "SHOP CBR 500R • CB150X • CLICK",
    "trioImages": [
      "/uploads/jmc-motor-cbr500r-2021.jpg",
      "/uploads/jmc-motor-cb150x-2024.jpg",
      "/uploads/jmc-motor-click-160-2023.jpg"
    ],
    "trioNames": [
      "Honda CBR 500R",
      "Honda CB150X",
      "Honda Click 160"
    ]
  },
  {
    "id": "suzuki",
    "brandName": "SUZUKI",
    "outlineTitle": "SUZUKI S",
    "solidTitle": "PEED & ADV",
    "ctaLabel": "SHOP RAIDER R150 & V-STROM",
    "trioImages": [
      "/uploads/jmc-motor-raider150-2022.jpg",
      "/uploads/jmc-motor-vstrom-250-2023.jpg",
      "/uploads/jmc-motor-winner-x-2024.jpg"
    ],
    "trioNames": [
      "Suzuki Raider R150",
      "Suzuki V-Strom 250",
      "Honda Winner X 150"
    ]
  },
  {
    "id": "kawasaki",
    "brandName": "KAWASAKI",
    "outlineTitle": "KAWASAKI",
    "solidTitle": " TOURING",
    "ctaLabel": "SHOP VERSYS 650 & BIG BIKES",
    "trioImages": [
      "/uploads/jmc-motor-versys-650.jpg",
      "/uploads/jmc-motor-cfmoto-nk300-2021.jpg",
      "/uploads/jmc-motor-benelli-evo200-2021.jpg"
    ],
    "trioNames": [
      "Kawasaki Versys 650",
      "CFMoto 300NK",
      "Benelli TRK / Evo 200"
    ]
  },
  {
    "id": "bmw",
    "brandName": "BMW",
    "outlineTitle": "BMW ADVEN",
    "solidTitle": "TURE GS",
    "ctaLabel": "SHOP BMW G310 GS",
    "trioImages": [
      "/uploads/jmc-motor-bmw-gs310-2018.jpg",
      "/uploads/jmc-motor-versys-650.jpg",
      "/uploads/jmc-motor-cbr500r-2021.jpg"
    ],
    "trioNames": [
      "BMW G310 GS",
      "Kawasaki Versys 650",
      "Honda CBR 500R"
    ]
  }
];

/**
 * High-Precision Studio Cutout Component:
 * Displays transparent cutouts without any white rectangular background boxes.
 * Automatically uses clean transparent PNGs and falls back gracefully.
 */
function MotoCutoutImg({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const isDirectPhoto =
    src.startsWith('/uploads/') || src.startsWith('http://') || src.startsWith('https://');
  const isPngSource =
    isDirectPhoto ||
    src.split('?')[0].toLowerCase().endsWith('.png') ||
    src.startsWith('data:image/png');
  const pngCandidate = src.replace(/\.(jpe?g)$/i, '.png');
  const [cutoutUrl, setCutoutUrl] = useState<string>(isPngSource ? src : pngCandidate);

  useEffect(() => {
    if (isPngSource) {
      setCutoutUrl(src);
      return;
    }

    let cancelled = false;

    // Check if the pre-rendered transparent PNG exists
    const probe = new Image();
    probe.onload = () => {
      if (!cancelled) setCutoutUrl(pngCandidate);
    };
    probe.onerror = () => {
      if (cancelled) return;

      // Fallback: in-browser canvas cutout
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (cancelled) return;
        try {
          const targetW = 540;
          const scale = targetW / img.width;
          const targetH = Math.round(img.height * scale);

          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;

          ctx.drawImage(img, 0, 0, targetW, targetH);
          const imgData = ctx.getImageData(0, 0, targetW, targetH);
          const data = imgData.data;
          const total = targetW * targetH;
          const visited = new Uint8Array(total);
          const queue = new Int32Array(total);
          let head = 0;
          let tail = 0;

          // 1. Seed perimeter pixels for flood-fill
          for (let x = 0; x < targetW; x++) {
            queue[tail++] = x;
            visited[x] = 1;
            const bot = (targetH - 1) * targetW + x;
            queue[tail++] = bot;
            visited[bot] = 1;
          }
          for (let y = 1; y < targetH - 1; y++) {
            const left = y * targetW;
            queue[tail++] = left;
            visited[left] = 1;
            const right = y * targetW + (targetW - 1);
            queue[tail++] = right;
            visited[right] = 1;
          }

          while (head < tail) {
            const idx = queue[head++];
            const p = idx * 4;
            const r = data[p];
            const g = data[p + 1];
            const b = data[p + 2];
            const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
            const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;

            if (minC >= 205 && maxC - minC <= 26) {
              if (minC >= 232) {
                data[p + 3] = 0;
              } else {
                data[p + 3] = Math.round(((232 - minC) / 27) * 255);
              }

              const cx = idx % targetW;
              const cy = (idx / targetW) | 0;

              if (cx > 0) {
                const n = idx - 1;
                if (!visited[n]) {
                  visited[n] = 1;
                  queue[tail++] = n;
                }
              }
              if (cx < targetW - 1) {
                const n = idx + 1;
                if (!visited[n]) {
                  visited[n] = 1;
                  queue[tail++] = n;
                }
              }
              if (cy > 0) {
                const n = idx - targetW;
                if (!visited[n]) {
                  visited[n] = 1;
                  queue[tail++] = n;
                }
              }
              if (cy < targetH - 1) {
                const n = idx + targetW;
                if (!visited[n]) {
                  visited[n] = 1;
                  queue[tail++] = n;
                }
              }
            }
          }

          // 2. Also clear pure studio white (#FAFAFA-#FFFFFF) enclosed inside wheel spokes & mirror stalks
          for (let i = 0; i < total; i++) {
            const p = i * 4;
            if (data[p + 3] > 0) {
              const r = data[p];
              const g = data[p + 1];
              const b = data[p + 2];
              if (r >= 249 && g >= 249 && b >= 249) {
                data[p + 3] = 0;
              }
            }
          }

          ctx.putImageData(imgData, 0, 0);
          setCutoutUrl(canvas.toDataURL('image/png'));
        } catch {
          // Fallback if canvas is tainted / blocked
          setCutoutUrl(src);
        }
      };
      img.onerror = () => {
        if (!cancelled) setCutoutUrl(src);
      };
      img.src = src;
    };
    probe.src = pngCandidate;

    return () => {
      cancelled = true;
    };
  }, [src, pngCandidate, isPngSource]);

  return (
    <img
      src={isDirectPhoto ? src : cutoutUrl}
      alt={alt}
      className={className}
      draggable={false}
    />
  );
}

/**
 * Authentic Monochrome SVG Motorcycle Brand Logos for the Looping Marquee
 */
const MOTO_BRAND_LOGOS: {
  id: string;
  name: string;
  spotlightId: string;
  renderLogo: (colorClass?: string) => React.ReactNode;
}[] = [
  {
    id: 'logo-yamaha',
    name: 'YAMAHA',
    spotlightId: 'yamaha',
    renderLogo: (colorClass = 'text-[#111111]') => (
      <div className={`flex items-center gap-2.5 ${colorClass}`}>
        <svg viewBox="0 0 40 40" className="w-8 h-8 fill-current shrink-0" aria-hidden="true">
          <circle cx="20" cy="20" r="17.5" fill="none" stroke="currentColor" strokeWidth="2.6" />
          <circle cx="20" cy="20" r="13.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
          <path d="M20 4.5 L21.8 18 L20 33.5 L18.2 18 Z" />
          <path d="M6.6 27.7 L19.2 19 L32.2 28.5 L18.2 21.2 Z" />
          <path d="M33.4 27.7 L20.8 19 L7.8 28.5 L21.8 21.2 Z" />
          <circle cx="20" cy="20" r="3.2" />
        </svg>
        <span className="font-anton text-[26px] tracking-[0.06em] leading-none">YAMAHA</span>
      </div>
    ),
  },
  {
    id: 'logo-honda',
    name: 'HONDA',
    spotlightId: 'honda',
    renderLogo: (colorClass = 'text-[#111111]') => (
      <div className={`flex items-center gap-2 ${colorClass}`}>
        <svg viewBox="0 0 48 34" className="w-10 h-7 fill-current shrink-0" aria-hidden="true">
          <path d="M4 26 L16 8 H45 L39 13 H20 L10 26 Z" />
          <path d="M12 27 L21 15 H37 L33 19.5 H23 L16 27 Z" />
          <path d="M19 28 L25 21 H32 L29 25 H24 L21 28 Z" />
        </svg>
        <span className="font-anton text-[26px] tracking-[0.08em] leading-none">HONDA</span>
      </div>
    ),
  },
  {
    id: 'logo-ducati',
    name: 'DUCATI',
    spotlightId: 'ducati',
    renderLogo: (colorClass = 'text-[#111111]') => (
      <div className={`flex items-center gap-2 ${colorClass}`}>
        <svg viewBox="0 0 36 40" className="w-7 h-8 fill-current shrink-0" aria-hidden="true">
          <path
            d="M4 4 H32 C32 21 26 32 18 37 C10 32 4 21 4 4 Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.8"
          />
          <path d="M8 9 H28 L14 31 C11 26 8.5 18 8 9 Z" />
          <path d="M21 10 L29 10 C27.5 19 24 26 19 31 Z" opacity="0.45" />
        </svg>
        <span className="font-anton italic text-[27px] tracking-[0.05em] leading-none">
          DUCATI
        </span>
      </div>
    ),
  },
  {
    id: 'logo-kawasaki',
    name: 'KAWASAKI',
    spotlightId: 'kawasaki',
    renderLogo: (colorClass = 'text-[#111111]') => (
      <div className={`flex items-center gap-2 ${colorClass}`}>
        <svg viewBox="0 0 38 38" className="w-7 h-7 fill-current shrink-0" aria-hidden="true">
          <circle cx="19" cy="19" r="16.5" fill="none" stroke="currentColor" strokeWidth="2.6" />
          <path d="M11 9 H16 V29 H11 Z M16 18 L25 9 H30 L20 19 L30 29 H25 L16 20 Z" />
        </svg>
        <span className="font-anton italic text-[26px] tracking-tight leading-none">
          Kawasaki
        </span>
      </div>
    ),
  },
  {
    id: 'logo-bmw',
    name: 'BMW MOTORRAD',
    spotlightId: 'bmw',
    renderLogo: (colorClass = 'text-[#111111]') => (
      <div className={`flex items-center gap-2.5 ${colorClass}`}>
        <svg viewBox="0 0 40 40" className="w-8 h-8 fill-current shrink-0" aria-hidden="true">
          <circle cx="20" cy="20" r="17.5" fill="none" stroke="currentColor" strokeWidth="2.8" />
          <circle cx="20" cy="20" r="11.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M20 8.5 A11.5 11.5 0 0 1 31.5 20 H20 Z" />
          <path d="M8.5 20 A11.5 11.5 0 0 0 20 31.5 V20 Z" />
        </svg>
        <div className="flex flex-col leading-none">
          <span className="font-space font-extrabold text-[18px] tracking-wider">BMW</span>
          <span className="font-space font-bold text-[8px] tracking-[0.2em]">MOTORRAD</span>
        </div>
      </div>
    ),
  },
  {
    id: 'logo-aprilia',
    name: 'APRILIA',
    spotlightId: 'aprilia',
    renderLogo: (colorClass = 'text-[#111111]') => (
      <div className={`flex items-center ${colorClass}`}>
        <div className="bg-[#111111] text-white px-3.5 py-1">
          <span className="font-space font-extrabold text-[22px] tracking-tight lowercase leading-none">
            aprilia
          </span>
        </div>
      </div>
    ),
  },
  {
    id: 'logo-suzuki',
    name: 'SUZUKI',
    spotlightId: 'suzuki',
    renderLogo: (colorClass = 'text-[#111111]') => (
      <div className={`flex items-center gap-2 ${colorClass}`}>
        <svg viewBox="0 0 36 36" className="w-7 h-7 fill-current shrink-0" aria-hidden="true">
          <path d="M18 2 L33 11 L23 17 L29 21 L18 34 L3 25 L13 19 L7 15 Z" />
        </svg>
        <span className="font-anton italic text-[25px] tracking-wider leading-none">SUZUKI</span>
      </div>
    ),
  },
  {
    id: 'logo-ktm',
    name: 'KTM',
    spotlightId: 'kawasaki',
    renderLogo: (colorClass = 'text-[#111111]') => (
      <div className={`flex flex-col items-center leading-none ${colorClass}`}>
        <span className="font-anton italic text-[30px] tracking-wider">KTM</span>
        <span className="font-space font-bold text-[7px] tracking-[0.22em] uppercase">
          READY TO RACE
        </span>
      </div>
    ),
  },
  {
    id: 'logo-mv-agusta',
    name: 'MV AGUSTA',
    spotlightId: 'ducati',
    renderLogo: (colorClass = 'text-[#111111]') => (
      <div className={`flex items-center gap-2 ${colorClass}`}>
        <svg viewBox="0 0 48 32" className="w-9 h-7 fill-current shrink-0" aria-hidden="true">
          <path d="M2 12 L15 12 L18 17 L6 17 Z M46 12 L33 12 L30 17 L42 17 Z" />
          <circle cx="24" cy="16" r="8.5" fill="none" stroke="currentColor" strokeWidth="2.8" />
          <text x="24" y="19" textAnchor="middle" fontSize="8" fontWeight="bold">
            MV
          </text>
        </svg>
        <span className="font-anton text-[22px] tracking-wider leading-none">MV AGUSTA</span>
      </div>
    ),
  },
  {
    id: 'logo-triumph',
    name: 'TRIUMPH',
    spotlightId: 'bmw',
    renderLogo: (colorClass = 'text-[#111111]') => (
      <div className={`flex items-center gap-2 ${colorClass}`}>
        <svg viewBox="0 0 34 34" className="w-7 h-7 fill-current shrink-0" aria-hidden="true">
          <polygon
            points="4,6 30,6 17,30"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
          />
          <line x1="10" y1="14" x2="24" y2="14" stroke="currentColor" strokeWidth="2.2" />
        </svg>
        <span className="font-anton text-[24px] tracking-[0.08em] leading-none">TRIUMPH</span>
      </div>
    ),
  },
];

interface ShortReelItem {
  id: string;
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
}

const MOTO_SHORT_REELS: ShortReelItem[] = [
  {
    id: 'jmc-reel-9',
    title: 'Motorcycle Road Test & Free Helmet Promo',
    bikeModel: 'JMC CarMoto Verified Unit',
    tag: '#JMCCarMoto #MotorcyclePH #FreeHelmet',
    badge: '505K VIEWS • VIRAL',
    videoUrl: 'https://www.facebook.com/reel/1793665195195318/',
    posterUrl: '/uploads/jmc-reel-9.jpg',
    likes: '18.4k',
    numericLikes: 18400,
    comments: '412',
    shares: '1.2k',
    views: '505K',
    audioTrack: '@jmccarmoto055 • Facebook Reel',
    date: 'JMC CarMoto Reel',
  },
  {
    id: 'jmc-reel-8',
    title: 'Budget Motorcycle Units Lineup — Ready for Release',
    bikeModel: 'JMC CarMoto Showroom Fleet',
    tag: '#JMCCarMoto #BudgetBikes #DavaoMotors',
    badge: '258K VIEWS',
    videoUrl: 'https://www.facebook.com/reel/3602854589872880/',
    posterUrl: '/uploads/jmc-reel-8.jpg',
    likes: '9.6k',
    numericLikes: 9600,
    comments: '284',
    shares: '830',
    views: '258K',
    audioTrack: '@jmccarmoto055 • Facebook Reel',
    date: 'JMC CarMoto Reel',
  },
  {
    id: 'jmc-reel-4',
    title: 'Motorcycle Delivery Unboxing & Reveal at JMC CarMoto',
    bikeModel: 'Door-to-Door Free Delivery',
    tag: '#JMCCarMoto #BikeRelease #CompletePapers',
    badge: '179K VIEWS',
    videoUrl: 'https://www.facebook.com/reel/936690859375101/',
    posterUrl: '/uploads/jmc-reel-4.jpg',
    likes: '6.8k',
    numericLikes: 6800,
    comments: '195',
    shares: '540',
    views: '179K',
    audioTrack: '@jmccarmoto055 • Facebook Reel',
    date: 'JMC CarMoto Reel',
  },
  {
    id: 'jmc-reel-1',
    title: 'Yamaha Sniper / Aerox 2026 Model (8K ODO) Fresh Walkaround',
    bikeModel: 'Yamaha Underbone & Scooter',
    tag: '#YamahaPH #JMCCarMoto #FreshUnits',
    badge: '120K VIEWS',
    videoUrl: 'https://www.facebook.com/reel/2592837341228329/',
    posterUrl: '/uploads/jmc-reel-1.jpg',
    likes: '4.5k',
    numericLikes: 4500,
    comments: '142',
    shares: '310',
    views: '120K',
    audioTrack: '@jmccarmoto055 • Facebook Reel',
    date: 'JMC CarMoto Reel',
  },
  {
    id: 'jmc-reel-3',
    title: 'JMC CarMoto Engine Inspection & Car Delivery Prep',
    bikeModel: '4-Wheel Auto Inspection',
    tag: '#JMCCarMoto #PreOwnedCars #QualityCheck',
    badge: '104K VIEWS',
    videoUrl: 'https://www.facebook.com/reel/1121474317178168/',
    posterUrl: '/uploads/jmc-reel-3.jpg',
    likes: '3.9k',
    numericLikes: 3900,
    comments: '118',
    shares: '275',
    views: '104K',
    audioTrack: '@jmccarmoto055 • Facebook Reel',
    date: 'JMC CarMoto Reel',
  },
  {
    id: 'jmc-reel-2',
    title: 'Kawasaki / Yamaha Naked Big Bike Detail & Wash Bay',
    bikeModel: 'Big Bike Reconditioning',
    tag: '#BigBikePH #Kawasaki #Yamaha #JMCCarMoto',
    badge: '87K VIEWS',
    videoUrl: 'https://www.facebook.com/reel/1450129449841757/',
    posterUrl: '/uploads/jmc-reel-2.jpg',
    likes: '3.2k',
    numericLikes: 3200,
    comments: '96',
    shares: '215',
    views: '87K',
    audioTrack: '@jmccarmoto055 • Facebook Reel',
    date: 'JMC CarMoto Reel',
  },
  {
    id: 'jmc-reel-6',
    title: 'JMC CarMoto Showroom Inventory Walkaround & Team Check',
    bikeModel: 'Toril & Polomolok Lot',
    tag: '#JMCCarMoto055 #ShowroomTour',
    badge: '71K VIEWS',
    videoUrl: 'https://www.facebook.com/reel/28430726036605228/',
    posterUrl: '/uploads/jmc-reel-6.jpg',
    likes: '2.7k',
    numericLikes: 2700,
    comments: '88',
    shares: '190',
    views: '71K',
    audioTrack: '@jmccarmoto055 • Facebook Reel',
    date: 'JMC CarMoto Reel',
  },
  {
    id: 'jmc-reel-5',
    title: 'Toyota Hiace Commuter Van Test Drive & Inspection',
    bikeModel: 'Commercial & Family Van',
    tag: '#ToyotaPH #VanTestDrive #JMCCarMoto',
    badge: '68K VIEWS',
    videoUrl: 'https://www.facebook.com/reel/890498040755346/',
    posterUrl: '/uploads/jmc-reel-5.jpg',
    likes: '2.4k',
    numericLikes: 2400,
    comments: '74',
    shares: '165',
    views: '68K',
    audioTrack: '@jmccarmoto055 • Facebook Reel',
    date: 'JMC CarMoto Reel',
  },
  {
    id: 'jmc-reel-7',
    title: 'Customer Motorcycle Release & Happy Buyer Handover',
    bikeModel: 'Same-Day Unit Release',
    tag: '#SatisfiedBuyer #JMCCarMoto',
    badge: '45K VIEWS',
    videoUrl: 'https://www.facebook.com/reel/1424269252789820/',
    posterUrl: '/uploads/jmc-reel-7.jpg',
    likes: '1.9k',
    numericLikes: 1900,
    comments: '63',
    shares: '122',
    views: '45K',
    audioTrack: '@jmccarmoto055 • Facebook Reel',
    date: 'JMC CarMoto Reel',
  },
  {
    id: 'jmc-reel-10',
    title: 'POV: Nabili Mo Na Yung Pangarap Mo at JMC CarMoto Lot',
    bikeModel: 'Dream Car & Motor Release',
    tag: '#DreamRide #JMCCarMoto #Davao',
    badge: '41K VIEWS',
    videoUrl: 'https://www.facebook.com/reel/1147663454396671/',
    posterUrl: '/uploads/jmc-reel-10.jpg',
    likes: '1.7k',
    numericLikes: 1700,
    comments: '52',
    shares: '98',
    views: '41K',
    audioTrack: '@jmccarmoto055 • Facebook Reel',
    date: 'JMC CarMoto Reel',
  },
];

export function App() {
  // Default to Slide Index 0 ("ARRIVAL 2026" announcement spotlight) on initial load
  const [heroTrackIndex, setHeroTrackIndex] = useState<number>(1);
  const [heroTrackTransition, setHeroTrackTransition] = useState<boolean>(true);
  const [activeNavLabel, setActiveNavLabel] = useState<string>('Home');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [wishlistedIds, setWishlistedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('jmc_saved_vehicle_ids');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.filter((id): id is string => typeof id === 'string');
        }
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  });
  const [buyerProfile, setBuyerProfile] = useState<BuyerProfileInfo>(() => {
    try {
      const raw = localStorage.getItem('jmc_buyer_profile');
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<BuyerProfileInfo>;
        const cleanedLocation =
          parsed.location === 'Cavite / Metro Manila' && !parsed.fullName && !parsed.phone
            ? ''
            : parsed.location ?? '';
        return {
          ...DEFAULT_BUYER_PROFILE,
          ...parsed,
          location: cleanedLocation,
        };
      }
    } catch {
      // Ignore storage errors
    }
    return DEFAULT_BUYER_PROFILE;
  });

  // Real Customer Auth + User-Aware Search State
  const [currentUser, setCurrentUser] = useState<CustomerUser | null>(null);
  const [userCsrfToken, setUserCsrfToken] = useState<string>('');
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [authModalMessage, setAuthModalMessage] = useState<string>('');
  const [trendingSearches, setTrendingSearches] = useState<string[]>([]);
  const [savedSearches, setSavedSearches] = useState<SavedSearchItem[]>([]);
  const [recentSearches, setRecentSearches] = useState<UserSearchHistoryItem[]>(() => {
    try {
      const raw = localStorage.getItem('jmc_recent_searches');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed
            .filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
            .slice(0, 10)
            .map((q, idx) => ({
              id: -(idx + 1),
              query: q,
              resultCount: 0,
              searchedAt: new Date().toISOString(),
            }));
        }
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  });
  const [rankedSearchResults, setRankedSearchResults] = useState<RankedSearchProductItem[] | null>(null);
  const [isSearchingApi, setIsSearchingApi] = useState<boolean>(false);

  const openAuthModal = (mode: 'login' | 'register' = 'login', message = '') => {
    setAuthModalMode(mode);
    setAuthModalMessage(message);
    setIsAuthModalOpen(true);
  };

  useEffect(() => {
    if (currentUser) return; // Signed-in users sync favorites to Turso instead of guest localStorage
    try {
      localStorage.setItem('jmc_saved_vehicle_ids', JSON.stringify(wishlistedIds));
    } catch {
      // Ignore storage errors
    }
  }, [wishlistedIds, currentUser]);

  // Hydrate authenticated customer session & live search suggestions on mount
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [meRes, sugRes] = await Promise.all([
          fetch('/api/auth/me', { credentials: 'same-origin', cache: 'no-store' }),
          fetch('/api/search/suggestions', { credentials: 'same-origin', cache: 'no-store' }),
        ]);
        if (!active) return;

        if (meRes.ok) {
          const meData = (await meRes.json()) as CustomerAuthResponse;
          if (meData.authenticated && meData.user) {
            setCurrentUser(meData.user);
            setUserCsrfToken(meData.csrfToken || '');
            setWishlistedIds(Array.isArray(meData.favorites) ? meData.favorites : []);
            setBuyerProfile({
              fullName: meData.user.fullName || '',
              phone: meData.user.phone || '',
              email: meData.user.email || '',
              location: meData.user.location || '',
              preferredPayment: meData.user.preferredPayment || 'financing',
              notes: meData.user.notes || '',
            });
            if (Array.isArray(meData.recentSearches)) setRecentSearches(meData.recentSearches);
            if (Array.isArray(meData.savedSearches)) setSavedSearches(meData.savedSearches);
          }
        }

        if (sugRes.ok) {
          const sugData = (await sugRes.json()) as SearchSuggestionsResponse;
          if (Array.isArray(sugData.trending) && sugData.trending.length > 0) {
            setTrendingSearches(sugData.trending);
          }
        }
      } catch {
        // Keep graceful offline/local fallback
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Debounced backend ranked search with AbortController
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setRankedSearchResults(null);
      setIsSearchingApi(false);
      return;
    }

    const controller = new AbortController();
    setIsSearchingApi(true);
    const timer = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q: trimmed, limit: '20' });
        const res = await fetch(`/api/search?${params.toString()}`, {
          credentials: 'same-origin',
          signal: controller.signal,
        });
        if (!res.ok) {
          setRankedSearchResults(null);
          return;
        }
        const data = (await res.json()) as { results?: RankedSearchProductItem[] };
        if (Array.isArray(data.results)) {
          setRankedSearchResults(data.results);
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setRankedSearchResults(null);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsSearchingApi(false);
        }
      }
    }, 200);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, currentUser, wishlistedIds]);

  const handleAuthSuccess = (data: CustomerAuthResponse) => {
    if (!data.authenticated || !data.user) return;
    setCurrentUser(data.user);
    setUserCsrfToken(data.csrfToken || '');
    setWishlistedIds(Array.isArray(data.favorites) ? data.favorites : []);
    setBuyerProfile({
      fullName: data.user.fullName || '',
      phone: data.user.phone || '',
      email: data.user.email || '',
      location: data.user.location || '',
      preferredPayment: data.user.preferredPayment || 'financing',
      notes: data.user.notes || '',
    });
    if (Array.isArray(data.recentSearches)) setRecentSearches(data.recentSearches);
    if (Array.isArray(data.savedSearches)) setSavedSearches(data.savedSearches);
    // Clear guest localStorage copies now that they are merged into Turso
    try {
      localStorage.removeItem('jmc_saved_vehicle_ids');
      localStorage.removeItem('jmc_buyer_profile');
      localStorage.removeItem('jmc_recent_searches');
    } catch {
      // Ignore storage errors
    }
  };

  const [logoutLoading, setLogoutLoading] = useState<{
    subtitle?: string;
    steps: ProcessStep[];
    currentStepIndex: number;
    progressPercent: number;
  } | null>(null);

  const handleCustomerLogout = async () => {
    const emailLabel = currentUser?.email || 'Your account';
    setLogoutLoading({
      subtitle: emailLabel,
      steps: [
        { label: 'Revoking encrypted session', detail: 'Invalidating authentication cookie...' },
        { label: 'Clearing local session state', detail: 'Resetting saved device state...' },
        { label: 'Signed out safely', detail: 'Redirecting to storefront...' },
      ],
      currentStepIndex: 0,
      progressPercent: 30,
    });
    try {
      setLogoutLoading((prev) =>
        prev ? { ...prev, currentStepIndex: 1, progressPercent: 68 } : prev
      );
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
    } catch {
      // Ignore network errors on logout
    }
    setLogoutLoading((prev) =>
      prev ? { ...prev, currentStepIndex: 2, progressPercent: 100 } : prev
    );
    await new Promise((r) => window.setTimeout(r, 300));
    setCurrentUser(null);
    setUserCsrfToken('');
    setSavedSearches([]);
    setRecentSearches([]);
    setWishlistedIds([]);
    setBuyerProfile(DEFAULT_BUYER_PROFILE);
    setLogoutLoading(null);
  };

  const handleDeleteCustomerAccount = async () => {
    if (!currentUser) return;
    const res = await fetch('/api/user/account', {
      method: 'DELETE',
      headers: { 'X-CSRF-Token': userCsrfToken },
      credentials: 'same-origin',
    });
    if (res.ok) {
      setCurrentUser(null);
      setUserCsrfToken('');
      setSavedSearches([]);
      setRecentSearches([]);
      setWishlistedIds([]);
      setBuyerProfile(DEFAULT_BUYER_PROFILE);
    }
  };

  const handleSaveBuyerProfile = async (next: BuyerProfileInfo) => {
    setBuyerProfile(next);
    if (currentUser) {
      try {
        const res = await fetch('/api/user/profile', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Token': userCsrfToken,
          },
          credentials: 'same-origin',
          body: JSON.stringify(next),
        });
        if (res.ok) {
          const data = (await res.json()) as { user?: CustomerUser };
          if (data.user) setCurrentUser(data.user);
        }
      } catch {
        // Keep optimistic UI state
      }
    } else {
      try {
        localStorage.setItem('jmc_buyer_profile', JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
    }
  };

  const logCommittedSearch = async (queryText: string, resultCount: number, clickedProductId = '') => {
    const clean = queryText.trim();
    if (clean.length < 2) return;

    if (!currentUser) {
      setRecentSearches((prev) => {
        const filtered = prev.filter((item) => item.query.toLowerCase() !== clean.toLowerCase());
        const nextList: UserSearchHistoryItem[] = [
          {
            id: -Date.now(),
            query: clean,
            resultCount,
            searchedAt: new Date().toISOString(),
          },
          ...filtered,
        ].slice(0, 10);
        try {
          localStorage.setItem(
            'jmc_recent_searches',
            JSON.stringify(nextList.map((i) => i.query))
          );
        } catch {
          // Ignore storage errors
        }
        return nextList;
      });
    }

    try {
      const res = await fetch('/api/search/log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ query: clean, resultCount, clickedProductId }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          authenticated?: boolean;
          recentSearches?: UserSearchHistoryItem[];
          trending?: string[];
        };
        if (data.authenticated && Array.isArray(data.recentSearches)) {
          setRecentSearches(data.recentSearches);
        }
        if (Array.isArray(data.trending) && data.trending.length > 0) {
          setTrendingSearches(data.trending);
        }
      }
    } catch {
      // Non-blocking analytics log
    }
  };

  const handleRemoveRecentSearch = async (item: UserSearchHistoryItem) => {
    if (currentUser && item.id > 0) {
      setRecentSearches((prev) => prev.filter((r) => r.id !== item.id));
      try {
        await fetch(`/api/user/search-history/${item.id}`, {
          method: 'DELETE',
          headers: { 'X-CSRF-Token': userCsrfToken },
          credentials: 'same-origin',
        });
      } catch {
        // Ignore
      }
    } else {
      setRecentSearches((prev) => {
        const next = prev.filter((r) => r.query.toLowerCase() !== item.query.toLowerCase());
        try {
          localStorage.setItem('jmc_recent_searches', JSON.stringify(next.map((i) => i.query)));
        } catch {
          // Ignore
        }
        return next;
      });
    }
  };

  const handleClearRecentSearches = async () => {
    setRecentSearches([]);
    if (currentUser) {
      try {
        await fetch('/api/user/search-history', {
          method: 'DELETE',
          headers: { 'X-CSRF-Token': userCsrfToken },
          credentials: 'same-origin',
        });
      } catch {
        // Ignore
      }
    } else {
      try {
        localStorage.removeItem('jmc_recent_searches');
      } catch {
        // Ignore
      }
    }
  };

  const handleSaveCurrentSearch = async (queryText: string) => {
    const clean = queryText.trim();
    if (!clean) return;
    if (!currentUser) {
      openAuthModal(
        'register',
        `Sign in or create a free account to save "${clean}" and access your saved searches from any device.`
      );
      return;
    }
    try {
      const res = await fetch('/api/user/saved-searches', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': userCsrfToken,
        },
        credentials: 'same-origin',
        body: JSON.stringify({
          label: clean,
          query: clean,
          categoryKey: activeCatalogCategory,
          brand: selectedBrandFilter,
          transmission: selectedTransmissionFilter,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { savedSearches?: SavedSearchItem[] };
        if (Array.isArray(data.savedSearches)) {
          setSavedSearches(data.savedSearches);
        }
      }
    } catch {
      // Ignore
    }
  };

  const handleDeleteSavedSearch = async (id: string) => {
    if (!currentUser) return;
    setSavedSearches((prev) => prev.filter((s) => s.id !== id));
    try {
      await fetch(`/api/user/saved-searches/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { 'X-CSRF-Token': userCsrfToken },
        credentials: 'same-origin',
      });
    } catch {
      // Ignore
    }
  };

  const handleRunSavedSearch = (saved: SavedSearchItem) => {
    setSearchQuery(saved.query || '');
    const allowedCats = [
      'all',
      'new-arrivals',
      'motors',
      'underbone-clutch',
      'scooters',
      'superbikes',
      'cars',
    ] as const;
    type AllowedCat = (typeof allowedCats)[number];
    const cat: AllowedCat = (allowedCats as readonly string[]).includes(saved.categoryKey)
      ? (saved.categoryKey as AllowedCat)
      : 'all';
    navigateToProductsPage(cat);
    if (saved.categoryKey === 'on-sale') {
      setActiveCatalogCategory('on-sale');
    }
    if (saved.brand) setSelectedBrandFilter(saved.brand);
    if (saved.transmission) setSelectedTransmissionFilter(saved.transmission);
    if (saved.query) {
      void logCommittedSearch(saved.query, dbProducts.length);
    }
  };
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [showPromoModal, setShowPromoModal] = useState<boolean>(false);
  const [showAnnouncementPopup, setShowAnnouncementPopup] = useState<boolean>(false);
  const [selectedMotor, setSelectedMotor] = useState<NewArrivalMotor | null>(null);
  const [activeSpotlightId, setActiveSpotlightId] = useState<string>('fleet');
  const [isStickyNav, setIsStickyNav] = useState<boolean>(false);
  const [isSearchDropdownOpen, setIsSearchDropdownOpen] = useState<boolean>(false);
  const desktopSearchRef = useRef<HTMLDivElement | null>(null);
  const mobileSearchRef = useRef<HTMLDivElement | null>(null);

  // Close search dropdown on outside click or Escape key
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      const isInsideDesktop = desktopSearchRef.current?.contains(target);
      const isInsideMobile = mobileSearchRef.current?.contains(target);
      if (!isInsideDesktop && !isInsideMobile) {
        setIsSearchDropdownOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsSearchDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Monitor scroll position with hysteresis deadband so sticky collapse never oscillates on scroll
  useEffect(() => {
    const ENTER_STICKY_Y = 120;
    const EXIT_STICKY_Y = 24;
    let rafId = 0;
    let lastSticky = false;

    const updateStickyState = () => {
      rafId = 0;
      const y = window.scrollY;
      const next = lastSticky ? y >= EXIT_STICKY_Y : y > ENTER_STICKY_Y;
      if (next !== lastSticky) {
        lastSticky = next;
        setIsStickyNav(next);
        if (next) {
          setIsSearchDropdownOpen(false);
        }
      }
    };

    const handleScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(updateStickyState);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    updateStickyState();
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, []);

  // 9:16 Short Reels Slider State (Lining 4 with smooth slide navigation)
  const reelsCarouselRef = useRef<HTMLDivElement | null>(null);
  const [reelsGlobalMuted, setReelsGlobalMuted] = useState<boolean>(true);
  const [activeEmbedReelId, setActiveEmbedReelId] = useState<string | null>(null);
  const [embedReelLoadedId, setEmbedReelLoadedId] = useState<string | null>(null);
  const embedLoadTimerRef = useRef<number | null>(null);

  const handleStartEmbedReel = (reelId: string) => {
    if (embedLoadTimerRef.current !== null) {
      window.clearTimeout(embedLoadTimerRef.current);
      embedLoadTimerRef.current = null;
    }
    setEmbedReelLoadedId(null);
    setActiveEmbedReelId(reelId);
  };

  const handleCloseEmbedReel = () => {
    if (embedLoadTimerRef.current !== null) {
      window.clearTimeout(embedLoadTimerRef.current);
      embedLoadTimerRef.current = null;
    }
    setEmbedReelLoadedId(null);
    setActiveEmbedReelId(null);
  };

  const scrollReelsCarousel = (direction: 'left' | 'right') => {
    if (!reelsCarouselRef.current) return;
    const container = reelsCarouselRef.current;
    const scrollAmount = container.clientWidth * 0.95;
    container.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth',
    });
  };

  // Network / Offline Connection Detection State
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [connectionLostReason, setConnectionLostReason] = useState<'offline' | 'server'>('offline');
  const [isRetryingConnection, setIsRetryingConnection] = useState<boolean>(false);

  // Page Routing State ('home' vs 'products' vs 'product-detail' vs 'about' vs 'favorites' vs 'reviews' vs 'admin' vs 'not-found')
  const validCatalogCategories = [
    'all',
    'on-sale',
    'new-arrivals',
    'motors',
    'underbone-clutch',
    'scooters',
    'superbikes',
    'cars',
  ] as const;
  type CatalogCategoryKey = (typeof validCatalogCategories)[number];

  const resolvePageFromLocation = (
    pathname: string,
    rawHash: string
  ): 'home' | 'products' | 'product-detail' | 'about' | 'favorites' | 'reviews' | 'admin' | 'not-found' => {
    const cleanPath = (pathname || '/').replace(/\/+$/, '') || '/';
    const hash = (rawHash || '').toLowerCase();

    if (cleanPath === '/admin') {
      return 'admin';
    }
    if (cleanPath !== '/' && cleanPath !== '/index.html') {
      return 'not-found';
    }
    if (!hash || hash === '#') {
      return 'home';
    }
    if (hash === '#admin' || hash.startsWith('#admin/')) {
      return 'admin';
    }
    if (hash === '#about' || hash === '#about-us') {
      return 'about';
    }
    if (hash === '#favorites' || hash === '#saved' || hash === '#profile') {
      return 'favorites';
    }
    if (hash === '#reviews' || hash === '#rider-reviews') {
      return 'reviews';
    }
    if (hash === '#products') {
      return 'products';
    }
    if (hash.startsWith('#products/')) {
      const candidate = decodeURIComponent(hash.slice('#products/'.length));
      return (validCatalogCategories as readonly string[]).includes(candidate)
        ? 'products'
        : 'not-found';
    }
    if (hash.startsWith('#vehicle/')) {
      const vehicleId = decodeURIComponent(rawHash.slice('#vehicle/'.length)).trim();
      return vehicleId ? 'product-detail' : 'not-found';
    }
    const validHomeAnchors = [
      '#new-arrivals',
      '#featured-cars',
      '#reels',
      '#short-reels',
      '#contact',
      '#location',
      '#showroom',
    ];
    if (validHomeAnchors.includes(hash)) {
      return 'home';
    }
    return 'not-found';
  };

  const [activePage, setActivePage] = useState<
    'home' | 'products' | 'product-detail' | 'about' | 'favorites' | 'reviews' | 'admin' | 'not-found'
  >(() => resolvePageFromLocation(window.location.pathname, window.location.hash));
  const [previousPageBeforeDetail, setPreviousPageBeforeDetail] = useState<
    'home' | 'products' | 'favorites' | 'reviews'
  >('home');

  // Catalog Page State (Category tabs, Brand filter, Transmission filter, Sort)
  const parseCatalogCategoryFromHash = (rawHash: string): CatalogCategoryKey => {
    const lower = rawHash.toLowerCase();
    if (lower.startsWith('#products/')) {
      const candidate = decodeURIComponent(lower.slice('#products/'.length)) as CatalogCategoryKey;
      if ((validCatalogCategories as readonly string[]).includes(candidate)) {
        return candidate;
      }
    }
    return 'all';
  };
  const [activeCatalogCategory, setActiveCatalogCategory] = useState<CatalogCategoryKey>(() =>
    parseCatalogCategoryFromHash(window.location.hash)
  );

  const isInitialHistorySyncRef = useRef<boolean>(true);
  const isHandlingHistoryPopRef = useRef<boolean>(false);

  // Keep URL hash & browser history synced with Admin, About Us, Products & Vehicle Detail state
  // so refreshing stays on the same page AND browser Back/Forward buttons work properly.
  useEffect(() => {
    if (isHandlingHistoryPopRef.current) {
      isHandlingHistoryPopRef.current = false;
      return;
    }

    const baseUrl = window.location.pathname + window.location.search;
    const rawHash = window.location.hash;
    const hash = rawHash.toLowerCase();
    let targetUrl: string | null = null;

    if (activePage === 'not-found') {
      isInitialHistorySyncRef.current = false;
      return;
    }

    if (activePage === 'admin') {
      if (hash !== '#admin' && !hash.startsWith('#admin/')) {
        targetUrl = `${baseUrl}#admin`;
      }
    } else if (activePage === 'about') {
      if (hash !== '#about-us') {
        targetUrl = `${baseUrl}#about-us`;
      }
    } else if (activePage === 'favorites') {
      if (hash !== '#favorites') {
        targetUrl = `${baseUrl}#favorites`;
      }
    } else if (activePage === 'reviews') {
      if (hash !== '#reviews') {
        targetUrl = `${baseUrl}#reviews`;
      }
    } else if (activePage === 'products') {
      const targetHash =
        activeCatalogCategory === 'all' ? '#products' : `#products/${activeCatalogCategory}`;
      if (hash !== targetHash) {
        targetUrl = `${baseUrl}${targetHash}`;
      }
    } else if (activePage === 'product-detail') {
      if (selectedMotor) {
        const targetHash = `#vehicle/${encodeURIComponent(selectedMotor.id)}`;
        if (rawHash !== targetHash) {
          targetUrl = `${baseUrl}${targetHash}`;
        }
      }
    } else if (
      hash === '#admin' ||
      hash.startsWith('#admin/') ||
      hash === '#about' ||
      hash === '#about-us' ||
      hash === '#favorites' ||
      hash === '#saved' ||
      hash === '#profile' ||
      hash === '#reviews' ||
      hash === '#rider-reviews' ||
      hash === '#products' ||
      hash.startsWith('#products/') ||
      hash.startsWith('#vehicle/')
    ) {
      targetUrl = baseUrl;
    }

    if (targetUrl !== null) {
      if (isInitialHistorySyncRef.current) {
        window.history.replaceState(null, '', targetUrl);
      } else {
        window.history.pushState(null, '', targetUrl);
      }
    }
    isInitialHistorySyncRef.current = false;
  }, [activePage, activeCatalogCategory, selectedMotor]);

  useEffect(() => {
    const syncStateFromUrl = () => {
      const rawHash = window.location.hash;
      const hash = rawHash.toLowerCase();
      isHandlingHistoryPopRef.current = true;
      window.setTimeout(() => {
        isHandlingHistoryPopRef.current = false;
      }, 0);

      const resolvedPage = resolvePageFromLocation(window.location.pathname, rawHash);
      if (resolvedPage === 'not-found') {
        setActivePage('not-found');
      } else if (resolvedPage === 'admin') {
        setActivePage('admin');
      } else if (resolvedPage === 'about') {
        setActivePage('about');
        setActiveNavLabel('About Us');
      } else if (resolvedPage === 'favorites') {
        setActivePage('favorites');
        setActiveNavLabel('Favorites');
      } else if (resolvedPage === 'reviews') {
        setActivePage('reviews');
        setActiveNavLabel('Reviews');
      } else if (resolvedPage === 'products') {
        const cat = parseCatalogCategoryFromHash(rawHash);
        setActiveCatalogCategory(cat);
        setActivePage('products');
        setActiveNavLabel(
          cat === 'new-arrivals'
            ? 'New Arrivals'
            : cat === 'motors'
              ? 'Motor'
              : cat === 'cars'
                ? 'Cars & 4x4'
                : 'All Products'
        );
      } else if (resolvedPage === 'product-detail') {
        const targetId = decodeURIComponent(rawHash.slice('#vehicle/'.length));
        setSelectedMotor((prev) => (prev && prev.id === targetId ? prev : null));
        setActivePage('product-detail');
      } else {
        setActiveNavLabel('Home');
        setActivePage((prev) =>
          prev === 'admin' ||
          prev === 'about' ||
          prev === 'favorites' ||
          prev === 'reviews' ||
          prev === 'products' ||
          prev === 'product-detail' ||
          prev === 'not-found'
            ? 'home'
            : prev
        );
      }
    };
    window.addEventListener('popstate', syncStateFromUrl);
    window.addEventListener('hashchange', syncStateFromUrl);
    return () => {
      window.removeEventListener('popstate', syncStateFromUrl);
      window.removeEventListener('hashchange', syncStateFromUrl);
    };
  }, []);

  // Stitch Mobile & Tablet Responsive Navigation / Filter Drawer State
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState<boolean>(false);
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState<boolean>(false);
  const [isCatalogSortMenuOpen, setIsCatalogSortMenuOpen] = useState<boolean>(false);
  const catalogSortMenuRef = useRef<HTMLDivElement | null>(null);
  const aboutPillarsSliderRef = useRef<HTMLDivElement | null>(null);
  const aboutPagePillarsRef = useRef<HTMLElement | null>(null);
  const aboutPageReachRef = useRef<HTMLElement | null>(null);
  const [aboutPageHeroInView, setAboutPageHeroInView] = useState<boolean>(false);
  const [aboutPagePillarsInView, setAboutPagePillarsInView] = useState<boolean>(false);
  const [aboutPageReachInView, setAboutPageReachInView] = useState<boolean>(false);

  useEffect(() => {
    if (activePage !== 'about') {
      setAboutPageHeroInView(false);
      setAboutPagePillarsInView(false);
      setAboutPageReachInView(false);
      return;
    }
    const raf = window.requestAnimationFrame(() => setAboutPageHeroInView(true));
    if (typeof IntersectionObserver === 'undefined') {
      setAboutPagePillarsInView(true);
      setAboutPageReachInView(true);
      return () => window.cancelAnimationFrame(raf);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          if (entry.target === aboutPagePillarsRef.current) {
            setAboutPagePillarsInView(true);
            observer.unobserve(entry.target);
          } else if (entry.target === aboutPageReachRef.current) {
            setAboutPageReachInView(true);
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08 }
    );
    if (aboutPagePillarsRef.current) observer.observe(aboutPagePillarsRef.current);
    if (aboutPageReachRef.current) observer.observe(aboutPageReachRef.current);
    return () => {
      window.cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [activePage]);

  useEffect(() => {
    if (!isCatalogSortMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (catalogSortMenuRef.current && !catalogSortMenuRef.current.contains(e.target as Node)) {
        setIsCatalogSortMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsCatalogSortMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isCatalogSortMenuOpen]);

  // Live SQLite-Synced Storefront State
  const [dbSlides, setDbSlides] = useState<HeroSlide[]>(HERO_SLIDES);
  const [dbProducts, setDbProducts] = useState<NewArrivalMotor[]>(CATALOG_PRODUCTS);
  const [dbBrands, setDbBrands] = useState<string[]>([
    'YAMAHA',
    'HONDA',
    'SUZUKI',
    'KAWASAKI',
    'BMW',
    'BENELLI',
    'CFMOTO',
    'KYMCO',
    'TOYOTA',
    'MITSUBISHI',
    'NISSAN',
    'FORD',
    'MG',
    'HAVAL',
    'MAZDA',
    'HYUNDAI',
  ]);
  const [dbReels, setDbReels] = useState<ShortReelItem[]>(MOTO_SHORT_REELS);
  const [siteProfile, setSiteProfile] = useState<SiteProfile>(DEFAULT_SITE_PROFILE);

  // Real Live Async Loading States (driven directly by /api/* fetches)
  const [isLoadingProducts, setIsLoadingProducts] = useState<boolean>(true);
  const [isLoadingSlides, setIsLoadingSlides] = useState<boolean>(true);
  const [isLoadingReels, setIsLoadingReels] = useState<boolean>(true);
  const [isLoadingProfile, setIsLoadingProfile] = useState<boolean>(true);
  const [hasLoadedProfileFromDb, setHasLoadedProfileFromDb] = useState<boolean>(false);
  const [isLoadingVehicleDetail, setIsLoadingVehicleDetail] = useState<boolean>(false);

  const syncReqIdsRef = useRef({
    products: 0,
    slides: 0,
    reels: 0,
    profile: 0,
    detail: 0,
  });

  useEffect(() => {
    document.title = `${siteProfile.siteName} | ${siteProfile.tagline}`;
    const favicon = document.getElementById('site-favicon') as HTMLLinkElement | null;
    if (favicon && siteProfile.logoUrl) {
      favicon.href = siteProfile.logoUrl;
    }
  }, [siteProfile.siteName, siteProfile.tagline, siteProfile.logoUrl]);

  const syncStorefrontFromSqlite = useCallback(
    async (options?: {
      showProductsSkeleton?: boolean;
      showSlidesSkeleton?: boolean;
      showReelsSkeleton?: boolean;
      showProfileSkeleton?: boolean;
      targetVehicleId?: string;
      fallbackVehicle?: NewArrivalMotor;
    }) => {
      const prodReqId = ++syncReqIdsRef.current.products;
      const slideReqId = ++syncReqIdsRef.current.slides;
      const reelReqId = ++syncReqIdsRef.current.reels;
      const profileReqId = ++syncReqIdsRef.current.profile;
      const detailReqId = options?.targetVehicleId ? ++syncReqIdsRef.current.detail : 0;

      if (options?.showProductsSkeleton) {
        setIsLoadingProducts(true);
      }
      if (options?.showSlidesSkeleton) {
        setIsLoadingSlides(true);
      }
      if (options?.showReelsSkeleton) {
        setIsLoadingReels(true);
      }
      if (options?.showProfileSkeleton) {
        setIsLoadingProfile(true);
      }
      if (options?.targetVehicleId) {
        setIsLoadingVehicleDetail(true);
      }

      const fetchProducts = (async () => {
        try {
          const prodRes = await fetch('/api/products', { cache: 'no-store' });
          if (prodRes.ok && syncReqIdsRef.current.products === prodReqId) {
            const prodJson = (await prodRes.json()) as {
              products?: NewArrivalMotor[];
              brands?: string[];
            };
            if (Array.isArray(prodJson.products)) {
              setDbProducts(prodJson.products);
              if (options?.targetVehicleId && syncReqIdsRef.current.detail === detailReqId) {
                const matched = prodJson.products.find((p) => p.id === options.targetVehicleId);
                if (matched) {
                  setSelectedMotor(matched);
                } else if (options.fallbackVehicle) {
                  setSelectedMotor(options.fallbackVehicle);
                }
              }
            }
            if (Array.isArray(prodJson.brands)) {
              setDbBrands(prodJson.brands);
            }
          }
        } catch {
          // Fallback to seeded or cached vehicle state if offline
          if (options?.fallbackVehicle && syncReqIdsRef.current.detail === detailReqId) {
            setSelectedMotor(options.fallbackVehicle);
          }
        } finally {
          if (syncReqIdsRef.current.products === prodReqId) {
            setIsLoadingProducts(false);
          }
          if (options?.targetVehicleId && syncReqIdsRef.current.detail === detailReqId) {
            setIsLoadingVehicleDetail(false);
          }
        }
      })();

      const fetchSlides = (async () => {
        try {
          const slideRes = await fetch('/api/hero-slides', { cache: 'no-store' });
          if (slideRes.ok && syncReqIdsRef.current.slides === slideReqId) {
            const slideJson = (await slideRes.json()) as { slides?: HeroSlide[] };
            if (Array.isArray(slideJson.slides)) {
              setDbSlides(slideJson.slides);
            }
          }
        } catch {
          // Fallback to initial seeded state if offline
        } finally {
          if (syncReqIdsRef.current.slides === slideReqId) {
            setIsLoadingSlides(false);
          }
        }
      })();

      const fetchReels = (async () => {
        try {
          const reelRes = await fetch('/api/short-reels', { cache: 'no-store' });
          if (reelRes.ok && syncReqIdsRef.current.reels === reelReqId) {
            const reelJson = (await reelRes.json()) as { reels?: ShortReelItem[] };
            if (Array.isArray(reelJson.reels)) {
              setDbReels(reelJson.reels);
            }
          }
        } catch {
          // Fallback to initial seeded state if offline
        } finally {
          if (syncReqIdsRef.current.reels === reelReqId) {
            setIsLoadingReels(false);
          }
        }
      })();

      const fetchProfile = (async () => {
        try {
          const profileRes = await fetch('/api/site-profile', { cache: 'no-store' });
          if (profileRes.ok && syncReqIdsRef.current.profile === profileReqId) {
            const profJson = (await profileRes.json()) as { profile?: SiteProfile };
            if (profJson.profile && profJson.profile.siteName) {
              setSiteProfile(profJson.profile);
              setHasLoadedProfileFromDb(true);
            }
          }
        } catch {
          // Fallback to initial seeded state if offline
        } finally {
          if (syncReqIdsRef.current.profile === profileReqId) {
            setIsLoadingProfile(false);
          }
        }
      })();

      await Promise.allSettled([fetchProducts, fetchSlides, fetchReels, fetchProfile]);
    },
    []
  );

  useEffect(() => {
    syncStorefrontFromSqlite();
  }, [syncStorefrontFromSqlite]);

  const didMountPageSyncRef = useRef(false);
  useEffect(() => {
    if (!didMountPageSyncRef.current) {
      didMountPageSyncRef.current = true;
      return;
    }
    if (
      activePage === 'home' ||
      activePage === 'about' ||
      activePage === 'favorites' ||
      activePage === 'reviews'
    ) {
      syncStorefrontFromSqlite();
    }
  }, [activePage, syncStorefrontFromSqlite]);

  // Hydrate selectedMotor from #vehicle/<id> hash on direct load or reload
  useEffect(() => {
    if (activePage !== 'product-detail' || isLoadingProducts) return;
    const rawHash = window.location.hash;
    if (rawHash.toLowerCase().startsWith('#vehicle/')) {
      const targetId = decodeURIComponent(rawHash.slice('#vehicle/'.length));
      const matched = dbProducts.find((p) => p.id === targetId);
      if (matched && (!selectedMotor || selectedMotor.id !== matched.id)) {
        setSelectedMotor(matched);
      }
    } else if (!selectedMotor && dbProducts.length > 0) {
      setSelectedMotor(dbProducts[0]);
    }
  }, [activePage, dbProducts, selectedMotor, isLoadingProducts]);

  useEffect(() => {
    let eventSource: EventSource | null = null;
    if (typeof EventSource !== 'undefined') {
      eventSource = new EventSource('/api/events');
      eventSource.onmessage = () => {
        syncStorefrontFromSqlite();
      };
    }

    let broadcastChannel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      broadcastChannel = new BroadcastChannel('jmc_carmoto_live_sync');
      broadcastChannel.onmessage = () => {
        syncStorefrontFromSqlite();
      };
    }

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'jmc_carmoto_db_sync_ts') {
        syncStorefrontFromSqlite();
      }
    };
    const handleFocus = () => {
      syncStorefrontFromSqlite();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncStorefrontFromSqlite();
      }
    };

    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      eventSource?.close();
      broadcastChannel?.close();
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [syncStorefrontFromSqlite]);

  const sortNewestFirst = (a: NewArrivalMotor, b: NewArrivalMotor) => {
    const rawA = a.createdAt || a.updatedAt;
    const rawB = b.createdAt || b.updatedAt;
    const ta = rawA ? Date.parse(rawA) : 0;
    const tb = rawB ? Date.parse(rawB) : 0;
    return (Number.isNaN(tb) ? 0 : tb) - (Number.isNaN(ta) ? 0 : ta);
  };
  const allMotors = dbProducts.filter((p) => p.categoryKey !== 'cars');
  const flaggedMotorArrivals = allMotors
    .filter((p) => p.isNewArrival !== false)
    .sort(sortNewestFirst);
  const dbMotorArrivals =
    flaggedMotorArrivals.length > 0 ? flaggedMotorArrivals : allMotors;

  const allCars = dbProducts.filter((p) => p.categoryKey === 'cars');
  const flaggedCarArrivals = allCars
    .filter((p) => p.isNewArrival !== false)
    .sort(sortNewestFirst);
  const dbCarArrivals = flaggedCarArrivals.length > 0 ? flaggedCarArrivals : allCars;

  // Catalog Filter & Sort State (activeCatalogCategory initialized above from URL hash)
  const [selectedBrandFilter, setSelectedBrandFilter] = useState<string>('ALL');
  const [selectedTransmissionFilter, setSelectedTransmissionFilter] = useState<string>('ALL');
  const [catalogSortBy, setCatalogSortBy] = useState<
    'newest' | 'oldest' | 'price-asc' | 'price-desc' | 'name-asc' | 'name-desc'
  >('newest');

  // Catalog Pagination (Hybrid 12-per-page "Show More" + Numbered Page Jumper)
  const CATALOG_PAGE_SIZE = 12;
  const [catalogPage, setCatalogPage] = useState<number>(1);
  const [catalogVisibleCount, setCatalogVisibleCount] = useState<number>(CATALOG_PAGE_SIZE);

  useEffect(() => {
    setCatalogPage(1);
    setCatalogVisibleCount(CATALOG_PAGE_SIZE);
  }, [
    activeCatalogCategory,
    selectedBrandFilter,
    selectedTransmissionFilter,
    catalogSortBy,
    searchQuery,
  ]);

  // Native View Transitions API Wrapper for Smooth Page & Catalog Morphing
  const transitionView = (updateFn: () => void) => {
    if ('startViewTransition' in document) {
      (document as unknown as { startViewTransition: (fn: () => void) => void }).startViewTransition(updateFn);
    } else {
      updateFn();
    }
  };

  const navigateToProductsPage = (
    category:
      | 'all'
      | 'new-arrivals'
      | 'motors'
      | 'underbone-clutch'
      | 'scooters'
      | 'superbikes'
      | 'cars' = 'all'
  ) => {
    const isEnteringProducts = activePage !== 'products';
    transitionView(() => {
      setActiveCatalogCategory(category);
      setSelectedBrandFilter('ALL');
      setSelectedTransmissionFilter('ALL');
      setActivePage('products');
      setActiveNavLabel(
        category === 'new-arrivals'
          ? 'New Arrivals'
          : category === 'motors'
            ? 'Motor'
            : category === 'cars'
              ? 'Cars & 4x4'
              : 'All Products'
      );
    });
    if (isEnteringProducts) {
      syncStorefrontFromSqlite({ showProductsSkeleton: true });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToProductsWithBrand = (brandName: string) => {
    const isEnteringProducts = activePage !== 'products';
    transitionView(() => {
      setActiveCatalogCategory('all');
      setSelectedBrandFilter(brandName.toUpperCase());
      setSelectedTransmissionFilter('ALL');
      setActivePage('products');
      setActiveNavLabel('All Products');
    });
    if (isEnteringProducts) {
      syncStorefrontFromSqlite({ showProductsSkeleton: true });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToAboutPage = () => {
    transitionView(() => {
      setActivePage('about');
      setActiveNavLabel('About Us');
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToFavoritesPage = () => {
    transitionView(() => {
      setActivePage('favorites');
      setActiveNavLabel('Favorites');
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToReviewsPage = () => {
    transitionView(() => {
      setActivePage('reviews');
      setActiveNavLabel('Reviews');
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToHomePage = (slideIdx?: number, navLabel?: string) => {
    transitionView(() => {
      setActivePage('home');
      if (typeof slideIdx === 'number') {
        setHeroTrackTransition(true);
        setHeroTrackIndex(dbSlides.length > 1 ? slideIdx + 1 : 0);
      }
      if (navLabel) {
        setActiveNavLabel(navLabel);
      }
    });
  };

  // Vehicle Information & Gallery Modal State
  const [modalPerspectiveIdx, setModalPerspectiveIdx] = useState<number>(0);
  const [modalPickupBranch, setModalPickupBranch] = useState<string>(
    'Toril, Davao City Showroom (PRK. 5 Sirawan)'
  );

  // Footer Newsletter & Interactive Showroom Map State
  const [newsletterEmail, setNewsletterEmail] = useState<string>('');
  const [newsletterAgreed, setNewsletterAgreed] = useState<boolean>(false);
  const [newsletterSubmitted, setNewsletterSubmitted] = useState<boolean>(false);
  const [activeFooterMapBranchId, setActiveFooterMapBranchId] = useState<string>('toril');

  // Stitch Verified Rider Telemetry & Showroom Reviews State
  const [activeReviewFilter, setActiveReviewFilter] = useState<
    'all' | 'clutch' | 'scooters' | 'superbikes'
  >('all');
  const [showSellUnitForm, setShowSellUnitForm] = useState<boolean>(false);
  const [sellVehicleType, setSellVehicleType] = useState<'car' | 'motorcycle'>('motorcycle');
  const [sellUnitModel, setSellUnitModel] = useState<string>('');
  const [sellAskingPrice, setSellAskingPrice] = useState<string>('');
  const [sellPaperStatus, setSellPaperStatus] = useState<string>('Complete Original OR/CR');
  const [sellSellerName, setSellSellerName] = useState<string>('');
  const [sellSellerPhone, setSellSellerPhone] = useState<string>('');
  const [sellBranch, setSellBranch] = useState<string>('JMC CARMOTO TORIL BAY (DAVAO)');
  const [sellConditionNotes, setSellConditionNotes] = useState<string>('');
  const [sellSubmittedOffer, setSellSubmittedOffer] = useState<{
    refId: string;
    vehicleType: 'car' | 'motorcycle';
    unitModel: string;
    askingPrice: string;
    paperStatus: string;
    sellerName: string;
    sellerPhone: string;
    branch: string;
  } | null>(null);

  const INITIAL_RIDER_REVIEWS = [
    {
      id: 'rev-raider-150',
      riderName: 'MARCO V.',
      city: 'TORIL, DAVAO CITY',
      category: 'clutch' as const,
      releaseBay: 'RELEASED: JMC CARMOTO TORIL BAY',
      unitSpec: 'Suzuki Raider R150 (2022 Model)',
      telemetryBadge: 'COMPLETE OR/CR • FREE HELMET & FULL TANK',
      quote:
        'Crisp DOHC pull and spotless engine condition upon inspection at JMC CarMoto Toril. They included a free helmet, full tank, and same-day release.',
      inspectLabel: 'INSPECT RAIDER R150',
      motorId: 'jmc-motor-raider150-2022',
      image: '/uploads/jmc-motor-raider150-2022.jpg',
      dateTag: 'LOG #JMC-0551 • VERIFIED BUYER',
    },
    {
      id: 'rev-nmax-v2',
      riderName: 'KENNETH D.',
      city: 'POLOMOLOK, SOUTH COTABATO',
      category: 'scooters' as const,
      releaseBay: 'RELEASED: JMC POLOMOLOK HUB',
      unitSpec: 'Yamaha NMAX 155 V2 ABS (2023 • 10K ODO)',
      telemetryBadge: '10K KM VERIFIED ODO • REGISTERED',
      quote:
        'Only 10K km on the clock with ABS and Smart Key working cleanly. JMC CarMoto handled the complete documents and delivered the unit right on schedule.',
      inspectLabel: 'INSPECT NMAX V2',
      motorId: 'jmc-motor-nmax-v2-2023',
      image: '/uploads/jmc-motor-nmax-v2-2023.jpg',
      dateTag: 'LOG #JMC-0552 • VERIFIED BUYER',
    },
    {
      id: 'rev-cbr-500r',
      riderName: 'JOSHUA R.',
      city: 'DAVAO CITY',
      category: 'superbikes' as const,
      releaseBay: 'RELEASED: JMC BIG BIKE VAULT',
      unitSpec: 'Honda CBR 500R (2021 Model)',
      telemetryBadge: 'PARALLEL TWIN • CLEAN PAPERS & WARRANTY',
      quote:
        'Picked up the 2021 Honda CBR 500R for ₱239,000 cash. Smooth twin-cylinder torque, registered OR/CR, plus free helmet and full tank from the JMC CarMoto crew.',
      inspectLabel: 'INSPECT CBR 500R',
      motorId: 'jmc-motor-cbr500r-2021',
      image: '/uploads/jmc-motor-cbr500r-2021.jpg',
      dateTag: 'LOG #JMC-0553 • VERIFIED BUYER',
    },
    {
      id: 'rev-click-160',
      riderName: 'CARLO M.',
      city: 'DIGOS CITY',
      category: 'scooters' as const,
      releaseBay: 'RELEASED: JMC CARMOTO TORIL BAY',
      unitSpec: 'Honda Click 160 eSP+ (2023 Model)',
      telemetryBadge: 'SMART KEY • COMPLETE OR/CR & DELIVERY',
      quote:
        'Super clean 2023 Click 160 for ₱85,000. JMC CarMoto sent free delivery straight to Digos with complete papers and zero hidden charges.',
      inspectLabel: 'INSPECT CLICK 160',
      motorId: 'jmc-motor-click-160-2023',
      image: '/uploads/jmc-motor-click-160-2023.jpg',
      dateTag: 'LOG #JMC-0554 • VERIFIED BUYER',
    },
    {
      id: 'rev-winner-x',
      riderName: 'RAFAEL T.',
      city: 'GENERAL SANTOS CITY',
      category: 'clutch' as const,
      releaseBay: 'RELEASED: JMC POLOMOLOK HUB',
      unitSpec: 'Honda Winner X 150 (2024 • 7K ODO)',
      telemetryBadge: '7K ODO • ASSIST & SLIPPER CLUTCH',
      quote:
        'Virtually brand-new 2024 Winner X with 7K odometer at ₱89,000. JMC CarMoto included a complimentary helmet, full tank, and dealership warranty.',
      inspectLabel: 'INSPECT WINNER X',
      motorId: 'jmc-motor-winner-x-2024',
      image: '/uploads/jmc-motor-winner-x-2024.jpg',
      dateTag: 'LOG #JMC-0555 • VERIFIED BUYER',
    },
    {
      id: 'rev-versys-650',
      riderName: 'ADRIAN G.',
      city: 'MATINA, DAVAO CITY',
      category: 'superbikes' as const,
      releaseBay: 'RELEASED: JMC BIG BIKE VAULT',
      unitSpec: 'Kawasaki Versys 650 (Complete Papers)',
      telemetryBadge: '649CC TOURING TWIN • EXPRESSWAY LEGAL',
      quote:
        'Ready for long Mindanao rides right off the showroom floor. Clean Versys 650 with complete papers and responsive after-sales support from JMC CarMoto.',
      inspectLabel: 'INSPECT VERSYS 650',
      motorId: 'jmc-motor-versys-650',
      image: '/uploads/jmc-motor-versys-650.jpg',
      dateTag: 'LOG #JMC-0556 • VERIFIED BUYER',
    },
  ];

  const [userSubmittedReviews, setUserSubmittedReviews] = useState<RiderReviewItem[]>(() => {
    try {
      const raw = localStorage.getItem('jmc_user_reviews');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as RiderReviewItem[];
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  });

  const handleAddRiderReview = (review: RiderReviewItem) => {
    setUserSubmittedReviews((prev) => {
      const next = [review, ...prev];
      try {
        localStorage.setItem('jmc_user_reviews', JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
    if (currentUser && userCsrfToken) {
      void fetch('/api/user/reviews', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': userCsrfToken,
        },
        credentials: 'same-origin',
        body: JSON.stringify({
          id: review.id,
          reviewerName: review.riderName,
          vehicleId: review.motorId || '',
          vehicleName: review.unitSpec || 'JMC CarMoto Unit',
          rating: 5,
          headline: review.telemetryBadge || review.releaseBay || 'Verified Buyer Review',
          comment: review.quote,
        }),
      }).catch(() => {});
    }
  };

  const handleDeleteLocalUserReview = (reviewId: string) => {
    setUserSubmittedReviews((prev) => {
      const next = prev.filter((r) => r.id !== reviewId);
      try {
        localStorage.setItem('jmc_user_reviews', JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const allRiderReviews: RiderReviewItem[] = [...userSubmittedReviews, ...INITIAL_RIDER_REVIEWS];
  const [googleReviewsData, setGoogleReviewsData] = useState<GoogleReviewsData | null>(null);

  useEffect(() => {
    let active = true;
    void fetch('/api/google-reviews', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: GoogleReviewsData | null) => {
        if (active && data) setGoogleReviewsData(data);
      })
      .catch(() => {
        // Keep local fallback reviews if offline
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredRiderReviews =
    activeReviewFilter === 'all'
      ? allRiderReviews
      : allRiderReviews.filter((r) => r.category === activeReviewFilter);

  const footerMapBranches = normalizeMapLocations(siteProfile.mapLocations);
  const activeFooterMapLocation =
    footerMapBranches.find((b) => b.id === activeFooterMapBranchId) || footerMapBranches[0];

  const openProductPreviewModal = (product: NewArrivalMotor) => {
    if (
      activePage === 'home' ||
      activePage === 'products' ||
      activePage === 'favorites' ||
      activePage === 'reviews'
    ) {
      setPreviousPageBeforeDetail(activePage);
    }
    transitionView(() => {
      setSelectedMotor(product);
      setModalPerspectiveIdx(0);
      setActivePage('product-detail');
      setActiveNavLabel(product.categoryKey === 'cars' ? 'Cars & 4x4' : 'Motors');
    });
    syncStorefrontFromSqlite({
      targetVehicleId: product.id,
      fallbackVehicle: product,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const filteredCatalogProducts = dbProducts.filter((item) => {
    if (activeCatalogCategory === 'on-sale') {
      if (!item.activeSale) return false;
    } else if (activeCatalogCategory === 'new-arrivals') {
      if (item.isNewArrival === false) return false;
    } else if (activeCatalogCategory === 'motors') {
      if (item.categoryKey === 'cars') return false;
    } else if (activeCatalogCategory !== 'all' && item.categoryKey !== activeCatalogCategory) {
      return false;
    }
    if (selectedBrandFilter !== 'ALL' && item.brand.trim().toUpperCase() !== selectedBrandFilter) {
      return false;
    }
    if (
      selectedTransmissionFilter !== 'ALL' &&
      item.transmissionType !== selectedTransmissionFilter
    ) {
      return false;
    }
    if (searchQuery.trim() !== '') {
      const q = searchQuery.trim().toLowerCase();
      return (
        item.name.toLowerCase().includes(q) ||
        item.brand.toLowerCase().includes(q) ||
        item.engineSpec.toLowerCase().includes(q) ||
        item.categoryBadge.toLowerCase().includes(q) ||
        item.transmissionType.toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q)
      );
    }
    return true;
  }).sort((a, b) => {
    if (catalogSortBy === 'price-asc') return a.numericPrice - b.numericPrice;
    if (catalogSortBy === 'price-desc') return b.numericPrice - a.numericPrice;
    if (catalogSortBy === 'name-asc') return a.name.localeCompare(b.name);
    if (catalogSortBy === 'name-desc') return b.name.localeCompare(a.name);
    if (catalogSortBy === 'oldest') {
      const diff = sortNewestFirst(b, a);
      return diff !== 0 ? diff : dbProducts.indexOf(b) - dbProducts.indexOf(a);
    }
    return sortNewestFirst(a, b);
  });

  const aboutSection = normalizeAboutSection(
    siteProfile.aboutSection,
    siteProfile.siteName,
    siteProfile.addressLine,
    siteProfile.aboutDescription
  );
  const ABOUT_PILLARS = aboutSection.pillars;

  const pointerStartX = useRef<number | null>(null);
  const motorsCarouselRef = useRef<HTMLDivElement | null>(null);
  const carsCarouselRef = useRef<HTMLDivElement | null>(null);
  const newArrivalMotorsSectionRef = useRef<HTMLElement | null>(null);
  const newArrivalCarsSectionRef = useRef<HTMLElement | null>(null);
  const fleetBannerSectionRef = useRef<HTMLElement | null>(null);
  const aboutHomeSectionRef = useRef<HTMLElement | null>(null);
  const reelsSectionRef = useRef<HTMLElement | null>(null);
  const reviewsSectionRef = useRef<HTMLElement | null>(null);
  const footerSectionRef = useRef<HTMLElement | null>(null);
  const [motorsSectionInView, setMotorsSectionInView] = useState<boolean>(false);
  const [carsSectionInView, setCarsSectionInView] = useState<boolean>(false);
  const [fleetBannerInView, setFleetBannerInView] = useState<boolean>(false);
  const [aboutHomeInView, setAboutHomeInView] = useState<boolean>(false);
  const [reelsSectionInView, setReelsSectionInView] = useState<boolean>(false);
  const [reviewsSectionInView, setReviewsSectionInView] = useState<boolean>(false);
  const [footerSectionInView, setFooterSectionInView] = useState<boolean>(false);
  const reviewsCarouselRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (activePage !== 'home') {
      setMotorsSectionInView(false);
      setCarsSectionInView(false);
      setFleetBannerInView(false);
      setAboutHomeInView(false);
      setReelsSectionInView(false);
      setReviewsSectionInView(false);
    }

    const targets = [
      { el: newArrivalMotorsSectionRef.current, setInView: setMotorsSectionInView },
      { el: newArrivalCarsSectionRef.current, setInView: setCarsSectionInView },
      { el: fleetBannerSectionRef.current, setInView: setFleetBannerInView },
      { el: aboutHomeSectionRef.current, setInView: setAboutHomeInView },
      { el: reelsSectionRef.current, setInView: setReelsSectionInView },
      { el: reviewsSectionRef.current, setInView: setReviewsSectionInView },
      { el: footerSectionRef.current, setInView: setFooterSectionInView },
    ].filter((t): t is { el: HTMLElement; setInView: React.Dispatch<React.SetStateAction<boolean>> } =>
      Boolean(t.el)
    );

    if (targets.length === 0) return;

    if (typeof IntersectionObserver === 'undefined') {
      targets.forEach((t) => t.setInView(true));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const match = targets.find((t) => t.el === entry.target);
          if (!match) return;
          if (entry.isIntersecting) {
            match.setInView(true);
          } else {
            match.setInView(false);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -32px 0px' }
    );

    targets.forEach((t) => observer.observe(t.el));
    return () => observer.disconnect();
  }, [activePage]);

  const isInfiniteHeroLoop = dbSlides.length > 1;
  const renderedHeroSlides = isInfiniteHeroLoop
    ? [dbSlides[dbSlides.length - 1], ...dbSlides, dbSlides[0]]
    : dbSlides;
  const displayHeroTrackIndex = isInfiniteHeroLoop
    ? Math.max(0, Math.min(heroTrackIndex, dbSlides.length + 1))
    : 0;
  const currentSlideIndex = isInfiniteHeroLoop
    ? (displayHeroTrackIndex - 1 + dbSlides.length) % dbSlides.length
    : 0;

  const activeSlide = dbSlides[currentSlideIndex] ?? dbSlides[0] ?? HERO_SLIDES[0];
  const currentSpotlight =
    BRAND_SPOTLIGHTS.find((b) => b.id === activeSpotlightId) ?? BRAND_SPOTLIGHTS[0];

  const handleGoToSlide = useCallback(
    (idx: number) => {
      if (dbSlides.length <= 1) {
        setHeroTrackIndex(0);
        return;
      }
      const normalized = ((idx % dbSlides.length) + dbSlides.length) % dbSlides.length;
      setHeroTrackTransition(true);
      setHeroTrackIndex(normalized + 1);
    },
    [dbSlides.length]
  );

  const handleNextSlide = useCallback(() => {
    if (dbSlides.length <= 1) return;
    setHeroTrackTransition(true);
    setHeroTrackIndex((prev) => (prev >= dbSlides.length + 1 ? 1 : prev + 1));
  }, [dbSlides.length]);

  const handlePrevSlide = useCallback(() => {
    if (dbSlides.length <= 1) return;
    setHeroTrackTransition(true);
    setHeroTrackIndex((prev) => (prev <= 0 ? dbSlides.length : prev - 1));
  }, [dbSlides.length]);

  const handleHeroTrackTransitionEnd = useCallback(() => {
    if (!isInfiniteHeroLoop) return;
    if (heroTrackIndex >= dbSlides.length + 1) {
      setHeroTrackTransition(false);
      setHeroTrackIndex(1);
    } else if (heroTrackIndex <= 0) {
      setHeroTrackTransition(false);
      setHeroTrackIndex(dbSlides.length);
    }
  }, [isInfiniteHeroLoop, heroTrackIndex, dbSlides.length]);

  useEffect(() => {
    if (heroTrackTransition) return;
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setHeroTrackTransition(true);
      });
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
    };
  }, [heroTrackTransition]);

  useEffect(() => {
    if (dbSlides.length <= 1) {
      setHeroTrackTransition(false);
      setHeroTrackIndex(0);
    } else if (heroTrackIndex > dbSlides.length + 1) {
      setHeroTrackTransition(false);
      setHeroTrackIndex(1);
    }
  }, [dbSlides.length, heroTrackIndex]);

  useEffect(() => {
    if (
      activePage !== 'home' ||
      dbSlides.length <= 1 ||
      isPaused ||
      showPromoModal ||
      selectedMotor
    ) {
      return;
    }
    const interval = window.setInterval(() => {
      handleNextSlide();
    }, 5000);
    return () => window.clearInterval(interval);
  }, [activePage, dbSlides.length, displayHeroTrackIndex, isPaused, showPromoModal, selectedMotor, handleNextSlide]);

  const popupAnnouncementConfig = normalizePopupAnnouncement(
    siteProfile.popupAnnouncement,
    siteProfile.siteName
  );

  // Trigger Storefront Pop-up Announcement on Homepage ONLY after Turso profile loads and confirms enabled=true
  useEffect(() => {
    const isActuallyLive =
      hasLoadedProfileFromDb &&
      !isLoadingProfile &&
      activePage === 'home' &&
      popupAnnouncementConfig.enabled &&
      Boolean(popupAnnouncementConfig.activeItemId);

    if (!isActuallyLive) {
      setShowAnnouncementPopup(false);
      return;
    }
    const sessionKey = `jmc_popup_dismissed:${popupAnnouncementConfig.id}:${popupAnnouncementConfig.updatedAt || ''}:${popupAnnouncementConfig.image}:${popupAnnouncementConfig.frameImage}:${popupAnnouncementConfig.imageScale}:${popupAnnouncementConfig.imageOffsetX}:${popupAnnouncementConfig.imageOffsetY}:${popupAnnouncementConfig.imageRotate}:${popupAnnouncementConfig.frameScale}:${popupAnnouncementConfig.frameOffsetX}:${popupAnnouncementConfig.frameOffsetY}:${popupAnnouncementConfig.frameRotate}:${popupAnnouncementConfig.framePadding}:${popupAnnouncementConfig.ctaScale}:${popupAnnouncementConfig.ctaOffsetX}:${popupAnnouncementConfig.ctaOffsetY}:${popupAnnouncementConfig.ctaRotate}:${popupAnnouncementConfig.ctaBgColor}:${popupAnnouncementConfig.ctaTextColor}`;
    if (popupAnnouncementConfig.showOncePerSession) {
      try {
        if (sessionStorage.getItem(sessionKey) === '1') return;
      } catch {
        // Ignore sessionStorage errors
      }
    }
    const timer = window.setTimeout(
      () => setShowAnnouncementPopup(true),
      Math.max(0, popupAnnouncementConfig.delaySeconds) * 1000
    );
    return () => window.clearTimeout(timer);
  }, [
    hasLoadedProfileFromDb,
    isLoadingProfile,
    activePage,
    popupAnnouncementConfig.id,
    popupAnnouncementConfig.updatedAt,
    popupAnnouncementConfig.enabled,
    popupAnnouncementConfig.showOncePerSession,
    popupAnnouncementConfig.delaySeconds,
    popupAnnouncementConfig.title,
    popupAnnouncementConfig.image,
    popupAnnouncementConfig.frameImage,
    popupAnnouncementConfig.imageScale,
    popupAnnouncementConfig.imageOffsetX,
    popupAnnouncementConfig.imageOffsetY,
    popupAnnouncementConfig.imageRotate,
    popupAnnouncementConfig.frameScale,
    popupAnnouncementConfig.frameOffsetX,
    popupAnnouncementConfig.frameOffsetY,
    popupAnnouncementConfig.frameRotate,
    popupAnnouncementConfig.framePadding,
    popupAnnouncementConfig.ctaScale,
    popupAnnouncementConfig.ctaOffsetX,
    popupAnnouncementConfig.ctaOffsetY,
    popupAnnouncementConfig.ctaRotate,
    popupAnnouncementConfig.ctaBgColor,
    popupAnnouncementConfig.ctaTextColor,
    popupAnnouncementConfig.message,
  ]);

  const dismissAnnouncementPopup = () => {
    setShowAnnouncementPopup(false);
    if (popupAnnouncementConfig.showOncePerSession) {
      const sessionKey = `jmc_popup_dismissed:${popupAnnouncementConfig.id}:${popupAnnouncementConfig.updatedAt || ''}:${popupAnnouncementConfig.image}:${popupAnnouncementConfig.frameImage}:${popupAnnouncementConfig.imageScale}:${popupAnnouncementConfig.imageOffsetX}:${popupAnnouncementConfig.imageOffsetY}:${popupAnnouncementConfig.imageRotate}:${popupAnnouncementConfig.frameScale}:${popupAnnouncementConfig.frameOffsetX}:${popupAnnouncementConfig.frameOffsetY}:${popupAnnouncementConfig.frameRotate}:${popupAnnouncementConfig.framePadding}:${popupAnnouncementConfig.ctaScale}:${popupAnnouncementConfig.ctaOffsetX}:${popupAnnouncementConfig.ctaOffsetY}:${popupAnnouncementConfig.ctaRotate}:${popupAnnouncementConfig.ctaBgColor}:${popupAnnouncementConfig.ctaTextColor}`;
      try {
        sessionStorage.setItem(sessionKey, '1');
      } catch {
        // Ignore sessionStorage errors
      }
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') handleNextSlide();
      if (e.key === 'ArrowLeft') handlePrevSlide();
      if (e.key === 'Escape') {
        setShowPromoModal(false);
        setShowAnnouncementPopup(false);
        setSelectedMotor(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNextSlide, handlePrevSlide]);

  const handleCopyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    window.setTimeout(() => setCopiedCode(null), 2200);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    pointerStartX.current = e.clientX;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLElement>) => {
    if (pointerStartX.current === null) return;
    const deltaX = e.clientX - pointerStartX.current;
    pointerStartX.current = null;
    if (Math.abs(deltaX) > 45) {
      if (deltaX < 0) {
        handleNextSlide();
      } else {
        handlePrevSlide();
      }
    }
  };

  const guestFavSyncedRef = useRef(false);
  useEffect(() => {
    if (currentUser || guestFavSyncedRef.current || wishlistedIds.length === 0) return;
    const guestId = getOrCreateGuestId();
    if (!guestId) return;
    guestFavSyncedRef.current = true;
    void fetch('/api/guest/favorites/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Guest-Id': guestId },
      credentials: 'same-origin',
      body: JSON.stringify({ guestId, favoriteIds: wishlistedIds }),
    }).catch(() => {
      // Ignore offline sync failure
    });
  }, [currentUser, wishlistedIds]);

  const toggleWishlistMotor = (id: string) => {
    const isCurrentlySaved = wishlistedIds.includes(id);
    const delta = isCurrentlySaved ? -1 : 1;
    setWishlistedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
    setDbProducts((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, favoriteCount: Math.max(0, (item.favoriteCount ?? 0) + delta) }
          : item
      )
    );
    const applyServerCount = (res: Response) => {
      if (!res.ok) return;
      void res
        .json()
        .then((data: { favoriteCount?: number }) => {
          if (typeof data.favoriteCount === 'number') {
            setDbProducts((prev) =>
              prev.map((item) =>
                item.id === id ? { ...item, favoriteCount: data.favoriteCount } : item
              )
            );
          }
        })
        .catch(() => {});
    };
    if (currentUser) {
      void fetch(`/api/user/favorites/${encodeURIComponent(id)}`, {
        method: isCurrentlySaved ? 'DELETE' : 'PUT',
        headers: { 'X-CSRF-Token': userCsrfToken },
        credentials: 'same-origin',
      })
        .then(applyServerCount)
        .catch(() => {
          // Keep optimistic UI state
        });
    } else {
      const guestId = getOrCreateGuestId();
      if (guestId) {
        void fetch(`/api/guest/favorites/${encodeURIComponent(id)}`, {
          method: isCurrentlySaved ? 'DELETE' : 'PUT',
          headers: { 'X-Guest-Id': guestId },
          credentials: 'same-origin',
        })
          .then(applyServerCount)
          .catch(() => {
            // Keep optimistic UI state
          });
      }
    }
  };

  const handleClearFavorites = () => {
    const clearedSet = new Set(wishlistedIds);
    setWishlistedIds([]);
    if (clearedSet.size > 0) {
      setDbProducts((prev) =>
        prev.map((item) =>
          clearedSet.has(item.id)
            ? { ...item, favoriteCount: Math.max(0, (item.favoriteCount ?? 0) - 1) }
            : item
        )
      );
    }
    if (currentUser) {
      void fetch('/api/user/favorites', {
        method: 'DELETE',
        headers: { 'X-CSRF-Token': userCsrfToken },
        credentials: 'same-origin',
      }).catch(() => {
        // Keep optimistic UI state
      });
    } else {
      const guestId = getOrCreateGuestId();
      if (guestId) {
        void fetch('/api/guest/favorites', {
          method: 'DELETE',
          headers: { 'X-Guest-Id': guestId },
          credentials: 'same-origin',
        }).catch(() => {
          // Keep optimistic UI state
        });
      }
    }
  };

  const scrollMotorsCarousel = (direction: 'left' | 'right') => {
    if (!motorsCarouselRef.current) return;
    const scrollAmount = 320;
    motorsCarouselRef.current.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth',
    });
  };

  const scrollReviewsCarousel = (direction: 'left' | 'right') => {
    if (!reviewsCarouselRef.current) return;
    const scrollAmount = 340;
    reviewsCarouselRef.current.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth',
    });
  };

  const scrollCarsCarousel = (direction: 'left' | 'right') => {
    if (!carsCarouselRef.current) return;
    const scrollAmount = 320;
    carsCarouselRef.current.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth',
    });
  };

  const renderSpotlightBrandEmblem = (id: string) => {
    if (id === 'fleet') {
      return (
        <div className="flex items-center gap-2 text-white">
          <img
            src={siteProfile.logoUrl || '/uploads/jmc-carmoto-logo.png'}
            alt={siteProfile.siteName}
            className="w-6 h-6 rounded-full object-cover border border-white/25 bg-white shrink-0"
          />
          <span className="font-space font-extrabold text-[11px] xl:text-[12px] tracking-[0.16em] uppercase leading-none whitespace-nowrap">
            {siteProfile.siteName} • CARS &amp; MOTORS
          </span>
        </div>
      );
    }
    const found = MOTO_BRAND_LOGOS.find((l) => l.spotlightId === id) ?? MOTO_BRAND_LOGOS[0];
    return found.renderLogo('text-white');
  };

  // Real-time offline / online listener & manual connection retry
  useEffect(() => {
    const handleOffline = () => {
      setConnectionLostReason('offline');
      setIsOffline(true);
    };
    const handleOnline = () => {
      setIsOffline(false);
      setIsRetryingConnection(false);
      void syncStorefrontFromSqlite();
    };
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [syncStorefrontFromSqlite]);

  const handleRetryConnection = async () => {
    setIsRetryingConnection(true);
    try {
      const res = await fetch('/api/auth/config', { cache: 'no-store' });
      if (res.ok) {
        setIsOffline(false);
        void syncStorefrontFromSqlite();
      } else {
        setConnectionLostReason('server');
      }
    } catch {
      setConnectionLostReason(navigator.onLine ? 'server' : 'offline');
    } finally {
      window.setTimeout(() => setIsRetryingConnection(false), 350);
    }
  };

  if (isOffline) {
    return (
      <LostConnectionPage
        siteName={siteProfile.siteName}
        logoUrl={siteProfile.logoUrl}
        isRetrying={isRetryingConnection}
        reason={connectionLostReason}
        onRetry={() => void handleRetryConnection()}
        onReload={() => window.location.reload()}
      />
    );
  }

  if (activePage === 'not-found') {
    const requestedPath = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    return (
      <NotFoundPage
        siteName={siteProfile.siteName}
        logoUrl={siteProfile.logoUrl}
        requestedPath={requestedPath}
        onGoHome={() => {
          window.history.pushState(null, '', '/');
          setActiveNavLabel('Home');
          setActivePage('home');
        }}
        onBrowseCatalog={() => {
          window.history.pushState(null, '', '/#products');
          setActiveCatalogCategory('all');
          setActiveNavLabel('All Products');
          setActivePage('products');
        }}
        onGoBack={() => {
          if (window.history.length > 1) {
            window.history.back();
          } else {
            window.history.pushState(null, '', '/');
            setActiveNavLabel('Home');
            setActivePage('home');
          }
        }}
      />
    );
  }

  if (activePage === 'admin') {
    return (
      <AdminPortal
        onExitToStorefront={() => transitionView(() => setActivePage('home'))}
        onDatabaseChanged={syncStorefrontFromSqlite}
      />
    );
  }

  return (
    <div className="min-h-dvh w-full max-w-full overflow-x-clip bg-[#131313] text-[#e5e2e1] flex flex-col">
      {/* ==========================================
          TIER 1: TOP UTILITY BAR (Height: 36px)
      =========================================== */}
      <header className="w-full bg-[#111111] border-b border-[#222222] text-[#FFFFFF] h-[36px] flex items-center select-none z-50">
        <div className="w-full max-w-[1440px] mx-auto px-3 sm:px-6 md:px-10 flex justify-between items-center text-[11px] sm:text-[12px] font-medium gap-2">
          {/* Left: Free Shipping Telemetry Message */}
          <div className="flex items-center gap-1.5 sm:gap-2 tracking-wide font-hanken text-[#F3F4F6] min-w-0">
            <span className="material-symbols-outlined text-[15px] sm:text-[16px] text-primary-container font-semibold shrink-0">
              local_shipping
            </span>
            <span className="truncate">
              {siteProfile.topAnnouncement}
            </span>
          </div>

          {/* Right: Desktop Utility Links */}
          <div className="hidden md:flex items-center gap-3 text-[#D1D5DB] font-hanken text-[11px] tracking-wider uppercase shrink-0">
            {currentUser ? (
              <>
                <button
                  type="button"
                  onClick={navigateToFavoritesPage}
                  className="hover:text-white transition-colors flex items-center gap-1 cursor-pointer uppercase"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
                  <span>{currentUser.fullName || currentUser.email.split('@')[0]}</span>
                </button>
                <span className="text-[#4B5563]">|</span>
                <button
                  type="button"
                  onClick={handleCustomerLogout}
                  className="hover:text-white transition-colors cursor-pointer uppercase"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <a
                  className="hover:text-white transition-colors"
                  href="#login"
                  onClick={(e) => {
                    e.preventDefault();
                    openAuthModal('login');
                  }}
                >
                  Login
                </a>
                <span className="text-[#4B5563]">|</span>
                <a
                  className="hover:text-white transition-colors"
                  href="#register"
                  onClick={(e) => {
                    e.preventDefault();
                    openAuthModal('register');
                  }}
                >
                  Register
                </a>
              </>
            )}
            <span className="text-[#4B5563]">|</span>
            <a
              className="hover:text-white transition-colors flex items-center gap-1"
              href="#dealer"
              onClick={(e) => e.preventDefault()}
            >
              <span className="material-symbols-outlined text-[13px]">location_on</span>
              Dealer Locator
            </a>
            <span className="text-[#4B5563]">|</span>
            <a
              className="hover:text-white transition-colors"
              href="#service"
              onClick={(e) => e.preventDefault()}
            >
              Book Service
            </a>
            <span className="text-[#4B5563]">|</span>
            <a
              className="hover:text-white transition-colors"
              href="#help"
              onClick={(e) => e.preventDefault()}
            >
              Help
            </a>
          </div>
        </div>
      </header>

      {/* ==========================================
          STICKY NAVIGATION BAR (Tiers 2 & 3)
          Sticks seamlessly to the top of the viewport on both Mobile and Desktop
          Shrinks and hides search bar dynamically when sticky
      =========================================== */}
      <div
        className={`sticky top-0 z-50 w-full bg-white transition-shadow duration-200 ${
          isStickyNav ? 'shadow-xl' : 'shadow-md'
        }`}
      >
        {/* ==========================================
            TIER 2: MAIN RETAIL HEADER
            Responsive: 64px Mobile / 76px Desktop (Shrinks to 46px / 50px when Sticky)
        =========================================== */}
        <div className="relative z-30 w-full bg-[#FFFFFF] text-[#111111] border-b border-[#E5E7EB]">
          <div
            className={`w-full max-w-[1440px] mx-auto px-2.5 sm:px-6 md:px-10 flex items-center justify-between gap-2 sm:gap-4 md:gap-6 ${
              isStickyNav ? 'h-[46px] md:h-[50px]' : 'h-[60px] sm:h-[64px] md:h-[76px]'
            }`}
          >
            {/* Brand Logo / Badge Motif */}
            <a
              className="flex items-center gap-1.5 sm:gap-2.5 group focus:outline-none min-w-0 shrink lg:shrink-0"
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                navigateToHomePage(1, 'Sportbikes');
              }}
            >
              {/* Dealership Circular Emblem */}
              <div
                className={`bg-[#111111] rounded-full flex items-center justify-center relative overflow-hidden border border-[#D4D4D8] shadow-sm shrink-0 ${
                  isStickyNav ? 'w-8 h-8 sm:w-9 sm:h-9' : 'w-8 h-8 sm:w-12 sm:h-12'
                }`}
              >
                {siteProfile.logoUrl ? (
                  <img
                    src={siteProfile.logoUrl}
                    alt={`${siteProfile.siteName} Logo`}
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <span className="material-symbols-outlined text-white text-[18px] sm:text-[20px]">
                    sports_motorsports
                  </span>
                )}
              </div>
              <div className="flex flex-col min-w-0">
                <span
                  className={`font-anton tracking-wider leading-none text-[#111111] uppercase truncate ${
                    isStickyNav ? 'text-[17px] sm:text-[22px]' : 'text-[18px] sm:text-[28px]'
                  }`}
                >
                  {siteProfile.siteName}
                </span>
                {!isStickyNav && (
                  <span className="font-space text-[7.5px] sm:text-[9px] font-bold tracking-[0.1em] sm:tracking-[0.25em] text-primary-container leading-none mt-0.5 uppercase truncate">
                    {siteProfile.tagline}
                  </span>
                )}
              </div>
            </a>

            {/* Center Area: Always-Visible Desktop Navigation Menu */}
            <div className="hidden lg:flex flex-1 min-w-0 mx-4 items-center justify-center relative h-full">
              <div className="flex items-center justify-center gap-3 lg:gap-4 xl:gap-6 overflow-x-auto no-scrollbar max-w-full">
                <button
                  type="button"
                  onClick={() => navigateToHomePage(undefined, 'Home')}
                  className={`font-space font-bold text-[11px] lg:text-[12px] tracking-wider border-b-2 py-1 uppercase whitespace-nowrap transition-colors ${
                    activePage === 'home' && activeNavLabel === 'Home'
                      ? 'text-primary-container border-primary-container'
                      : 'text-[#111111] border-transparent hover:text-primary-container hover:border-primary-container'
                  }`}
                >
                  Home
                </button>

                <button
                  type="button"
                  onClick={() => navigateToProductsPage('new-arrivals')}
                  className={`font-space font-bold text-[11px] lg:text-[12px] tracking-wider border-b-2 py-1 uppercase whitespace-nowrap transition-colors ${
                    activePage === 'products' && activeCatalogCategory === 'new-arrivals'
                      ? 'text-primary-container border-primary-container'
                      : 'text-[#111111] border-transparent hover:text-primary-container hover:border-primary-container'
                  }`}
                >
                  New Arrivals
                </button>

                <button
                  type="button"
                  onClick={() => navigateToProductsPage('motors')}
                  className={`font-space font-bold text-[11px] lg:text-[12px] tracking-wider border-b-2 py-1 uppercase whitespace-nowrap transition-colors ${
                    activePage === 'products' && activeCatalogCategory === 'motors'
                      ? 'text-primary-container border-primary-container'
                      : 'text-[#111111] border-transparent hover:text-primary-container hover:border-primary-container'
                  }`}
                >
                  Motor
                </button>

                <button
                  type="button"
                  onClick={() => navigateToProductsPage('cars')}
                  className={`font-space font-bold text-[11px] lg:text-[12px] tracking-wider border-b-2 py-1 uppercase whitespace-nowrap transition-colors ${
                    activePage === 'products' && activeCatalogCategory === 'cars'
                      ? 'text-primary-container border-primary-container'
                      : 'text-[#111111] border-transparent hover:text-primary-container hover:border-primary-container'
                  }`}
                >
                  Cars &amp; 4x4
                </button>

                <button
                  type="button"
                  onClick={() => navigateToProductsPage('all')}
                  className={`font-space font-bold text-[11px] lg:text-[12px] tracking-wider border-b-2 py-1 uppercase whitespace-nowrap transition-colors ${
                    activePage === 'products' &&
                    activeCatalogCategory !== 'new-arrivals' &&
                    activeCatalogCategory !== 'motors' &&
                    activeCatalogCategory !== 'cars'
                      ? 'text-primary-container border-primary-container'
                      : 'text-[#111111] border-transparent hover:text-primary-container hover:border-primary-container'
                  }`}
                >
                  All Products
                </button>

                <a
                  href="#about-us"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToAboutPage();
                  }}
                  className={`font-space font-bold text-[11px] lg:text-[12px] tracking-wider border-b-2 py-1 uppercase whitespace-nowrap transition-colors ${
                    activePage === 'about'
                      ? 'text-primary-container border-primary-container'
                      : 'text-[#111111] border-transparent hover:text-primary-container hover:border-primary-container'
                  }`}
                >
                  About Us
                </a>

                <a
                  href="#reviews"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToReviewsPage();
                  }}
                  className={`font-space font-bold text-[11px] lg:text-[12px] tracking-wider border-b-2 py-1 uppercase whitespace-nowrap transition-colors ${
                    activePage === 'reviews'
                      ? 'text-primary-container border-primary-container'
                      : 'text-[#111111] border-transparent hover:text-primary-container hover:border-primary-container'
                  }`}
                >
                  Reviews
                </a>
              </div>
            </div>

            {/* Right: Action Badges (Mobile Search Toggle, Account, Favorites, Cart, Mobile Hamburger Drawer) */}
            <div
              className={`flex items-center transition-all duration-300 ${
                isStickyNav ? 'gap-1 sm:gap-3 md:gap-4' : 'gap-1.5 sm:gap-5 md:gap-6'
              } shrink-0`}
            >
              {/* Mobile Search Toggle (<640px) - Removed when sticky */}
              {!isStickyNav && (
                <button
                  type="button"
                  onClick={() => setIsMobileSearchOpen((prev) => !prev)}
                  aria-label="Toggle mobile search bar"
                  className="sm:hidden flex items-center justify-center w-8 h-8 border border-[#E5E7EB] text-[#111111] hover:border-[#111111] transition-colors shrink-0"
                >
                  <span className="material-symbols-outlined text-[19px]">
                    {isMobileSearchOpen ? 'close' : 'search'}
                  </span>
                </button>
              )}

              {/* Favorites & Profile Heart Button (Only Heart — Cart/Bag Removed) */}
              <button
                type="button"
                onClick={navigateToFavoritesPage}
                aria-label="Open Favorites and Profile Info"
                className={`flex flex-col items-center justify-center transition-colors group relative moto-btn-tactile p-1 ${
                  activePage === 'favorites'
                    ? 'text-primary-container'
                    : 'text-[#111111] hover:text-primary-container'
                }`}
              >
                <div className="relative">
                  <span
                    className={`material-symbols-outlined transition-all duration-300 ${
                      isStickyNav ? 'text-[22px] sm:text-[23px]' : 'text-[25px] sm:text-[26px]'
                    }`}
                  >
                    {activePage === 'favorites' || wishlistedIds.length > 0
                      ? 'favorite'
                      : 'favorite_border'}
                  </span>
                  {wishlistedIds.length > 0 && (
                    <span
                      className={`absolute bg-primary-container text-white font-space font-bold rounded-full flex items-center justify-center shadow-sm ${
                        isStickyNav
                          ? '-top-1 -right-1.5 text-[9px] w-3.5 h-3.5'
                          : '-top-1.5 -right-2 text-[10px] w-4 h-4'
                      }`}
                    >
                      {wishlistedIds.length}
                    </span>
                  )}
                </div>
                {!isStickyNav && (
                  <span className="font-space text-[10px] font-bold tracking-wider hidden lg:block uppercase mt-0.5">
                    Favorites
                  </span>
                )}
              </button>

              {/* Profile / Account Button (Next to Heart — Opens Favorites & Profile Page) */}
              {(() => {
                const rawDisplayName = (
                  buyerProfile.fullName ||
                  currentUser?.fullName ||
                  currentUser?.email?.split('@')[0] ||
                  ''
                ).trim();
                const nameParts = rawDisplayName.split(/\s+/).filter(Boolean);
                const navUserInitials =
                  nameParts.length === 0
                    ? 'U'
                    : nameParts.length === 1
                      ? nameParts[0].slice(0, 2).toUpperCase()
                      : (nameParts[0][0] + nameParts[nameParts.length - 1][0]).toUpperCase();

                return (
                  <button
                    type="button"
                    onClick={navigateToFavoritesPage}
                    aria-label={currentUser ? `Account: ${currentUser.email}` : 'Open Profile Info'}
                    title={currentUser ? `Signed in as ${rawDisplayName || currentUser.email}` : 'Open Profile Info'}
                    className={`flex flex-col items-center justify-center transition-colors group relative moto-btn-tactile p-1 ${
                      activePage === 'favorites'
                        ? 'text-primary-container'
                        : 'text-[#111111] hover:text-primary-container'
                    }`}
                  >
                    {currentUser ? (
                      <div
                        className={`bg-[#111111] border-2 border-primary-container text-white font-anton tracking-wider flex items-center justify-center leading-none transition-all duration-300 group-hover:bg-primary-container ${
                          isStickyNav
                            ? 'w-6 h-6 text-[11px]'
                            : 'w-7 h-7 sm:w-[30px] sm:h-[30px] text-[13px]'
                        }`}
                      >
                        {navUserInitials}
                      </div>
                    ) : (
                      <span
                        className={`material-symbols-outlined transition-all duration-300 ${
                          isStickyNav ? 'text-[22px] sm:text-[23px]' : 'text-[25px] sm:text-[26px]'
                        }`}
                      >
                        {activePage === 'favorites' ? 'person' : 'person_outline'}
                      </span>
                    )}
                    {!isStickyNav && (
                      <span className="font-space text-[10px] font-bold tracking-wider hidden lg:block uppercase mt-0.5">
                        {currentUser ? 'Account' : 'Profile'}
                      </span>
                    )}
                  </button>
                );
              })()}

              {/* Stitch Mobile & Tablet Tactical Menu Drawer Button (<768px) */}
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen((prev) => !prev)}
                aria-label="Open mobile navigation drawer"
                aria-expanded={isMobileMenuOpen}
                className={`md:hidden bg-[#111111] hover:bg-primary-container text-white flex items-center justify-center transition-all duration-300 moto-btn-tactile shrink-0 ${
                  isStickyNav ? 'w-8 h-8' : 'w-9 h-9'
                }`}
              >
                <span
                  className={`material-symbols-outlined ${
                    isStickyNav ? 'text-[18px]' : 'text-[22px]'
                  }`}
                >
                  {isMobileMenuOpen ? 'close' : 'menu'}
                </span>
              </button>
            </div>
          </div>

          {/* Collapsible Mobile Search Bar (<640px) - Hidden when sticky */}
          {!isStickyNav && isMobileSearchOpen && (
            <div className="sm:hidden px-3 pb-3 pt-1 bg-[#FFFFFF] border-t border-[#F3F4F6] relative" ref={mobileSearchRef}>
              <form
                className="flex items-center w-full"
                onSubmit={(e) => {
                  e.preventDefault();
                  void logCommittedSearch(
                    searchQuery,
                    rankedSearchResults ? rankedSearchResults.length : filteredCatalogProducts.length
                  );
                  setIsMobileSearchOpen(false);
                  setIsSearchDropdownOpen(false);
                  navigateToProductsPage('all');
                }}
                role="search"
              >
                <div className="relative w-full flex items-center">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setIsSearchDropdownOpen(true);
                    }}
                    onFocus={() => setIsSearchDropdownOpen(true)}
                    placeholder="Search product..."
                    className="flex-1 h-10 px-3 pr-16 bg-[#FFFFFF] border border-[#D4D4D8] font-hanken text-[13px] text-[#111111] focus:outline-none focus:border-[#111111]"
                  />
                  {searchQuery.trim() !== '' && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-12 h-10 w-8 text-[#9CA3AF] hover:text-[#111111] flex items-center justify-center cursor-pointer"
                      aria-label="Clear search text"
                    >
                      <span className="material-symbols-outlined text-[16px]">close</span>
                    </button>
                  )}
                  <button
                    type="submit"
                    className="h-10 px-4 bg-[#111111] hover:bg-primary-container text-white font-space text-[11px] font-bold uppercase tracking-wider flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">search</span>
                  </button>
                </div>
              </form>

              {/* Mobile Search Dropdown */}
              <SearchDropdown
                isOpen={isSearchDropdownOpen}
                onClose={() => setIsSearchDropdownOpen(false)}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                products={dbProducts}
                rankedResults={rankedSearchResults}
                isSearching={isSearchingApi}
                trendingTerms={trendingSearches}
                recentSearches={recentSearches}
                savedSearches={savedSearches}
                favoriteIds={wishlistedIds}
                isAuthenticated={Boolean(currentUser)}
                brandLogos={MOTO_BRAND_LOGOS}
                onSelectProduct={(prod: SearchProductItem) => {
                  if (searchQuery.trim().length >= 2) {
                    void logCommittedSearch(
                      searchQuery,
                      rankedSearchResults ? rankedSearchResults.length : 1,
                      prod.id
                    );
                  }
                  const found = dbProducts.find((p) => p.id === prod.id);
                  if (found) openProductPreviewModal(found);
                  setIsMobileSearchOpen(false);
                }}
                onSelectCategory={(cat) => {
                  navigateToProductsPage(cat);
                  setIsMobileSearchOpen(false);
                }}
                onSelectBrand={(brandName) => {
                  navigateToProductsWithBrand(brandName);
                  setIsMobileSearchOpen(false);
                }}
                onSelectPopularSearch={(term) => {
                  setSearchQuery(term);
                  void logCommittedSearch(term, dbProducts.length);
                  navigateToProductsPage('all');
                  setIsSearchDropdownOpen(false);
                  setIsMobileSearchOpen(false);
                }}
                onSelectSavedSearch={(saved) => {
                  handleRunSavedSearch(saved);
                  setIsMobileSearchOpen(false);
                }}
                onRemoveRecentSearch={handleRemoveRecentSearch}
                onClearRecentSearches={handleClearRecentSearches}
                onSaveCurrentSearch={handleSaveCurrentSearch}
                onDeleteSavedSearch={handleDeleteSavedSearch}
                onSelectSale={() => {
                  navigateToHomePage(5, 'SALE');
                  setIsMobileSearchOpen(false);
                }}
                onViewAllResults={() => {
                  void logCommittedSearch(
                    searchQuery,
                    rankedSearchResults ? rankedSearchResults.length : filteredCatalogProducts.length
                  );
                  navigateToProductsPage('all');
                  setIsMobileSearchOpen(false);
                }}
              />
            </div>
          )}
        </div>

      {/* ==========================================
          STITCH MOBILE SLIDE-OUT NAVIGATION DRAWER (<768px)
      =========================================== */}
      {isMobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation Drawer"
          className="fixed inset-0 z-50 md:hidden bg-black/75 flex justify-end"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsMobileMenuOpen(false);
          }}
        >
          <div className="w-[88vw] max-w-[340px] h-[100dvh] bg-[#111111] text-white border-l border-[#27272A] flex flex-col overflow-hidden">
            {/* Fixed Drawer Header (Close button always visible) */}
            <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-4 border-b border-[#27272A] shrink-0 bg-[#111111]">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={siteProfile.logoUrl || '/uploads/jmc-carmoto-logo.png'}
                  alt={siteProfile.siteName}
                  className="w-8 h-8 rounded-full object-cover border border-white/25 bg-white shrink-0"
                />
                <span className="font-anton text-[18px] sm:text-[20px] tracking-wider uppercase truncate">
                  {siteProfile.siteName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(false)}
                aria-label="Close mobile menu"
                className="w-9 h-9 bg-[#18181B] hover:bg-primary-container border border-white/15 flex items-center justify-center text-white shrink-0 transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 sm:px-5 pb-5 flex flex-col justify-between">
              <div>

              {/* Primary Navigation Links */}
              <div className="mt-4 space-y-1.5">
                <p className="font-space text-[10px] font-bold text-[#A1A1AA] uppercase tracking-[0.18em] mb-2">
                  NAVIGATION
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    navigateToHomePage(undefined, 'Home');
                  }}
                  className="w-full px-3.5 py-2.5 bg-[#18181B] hover:bg-primary-container border border-[#27272A] flex items-center justify-between font-space text-[12px] font-bold uppercase tracking-wider transition-colors"
                >
                  <span>HOME</span>
                  <span className="material-symbols-outlined text-[16px]">chevron_right</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    navigateToProductsPage('new-arrivals');
                  }}
                  className="w-full px-3.5 py-2.5 bg-[#18181B] hover:bg-primary-container border border-[#27272A] flex items-center justify-between font-space text-[12px] font-bold uppercase tracking-wider transition-colors"
                >
                  <span>NEW ARRIVALS</span>
                  <span className="material-symbols-outlined text-[16px]">chevron_right</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    navigateToProductsPage('motors');
                  }}
                  className="w-full px-3.5 py-2.5 bg-[#18181B] hover:bg-primary-container border border-[#27272A] flex items-center justify-between font-space text-[12px] font-bold uppercase tracking-wider transition-colors"
                >
                  <span>MOTORCYCLES</span>
                  <span className="material-symbols-outlined text-[16px]">chevron_right</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    navigateToProductsPage('cars');
                  }}
                  className="w-full px-3.5 py-2.5 bg-[#18181B] hover:bg-primary-container border border-[#27272A] flex items-center justify-between font-space text-[12px] font-bold uppercase tracking-wider transition-colors"
                >
                  <span>CARS, SUVS &amp; 4X4 PICKUPS</span>
                  <span className="material-symbols-outlined text-[16px]">chevron_right</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    navigateToProductsPage('all');
                  }}
                  className="w-full px-3.5 py-3 bg-white text-[#111111] flex items-center justify-between font-space text-[12px] font-extrabold uppercase tracking-wider mt-2"
                >
                  <span>ALL PRODUCTS VAULT ({dbProducts.length})</span>
                  <span className="material-symbols-outlined text-[17px]">arrow_forward</span>
                </button>

                <div className="grid grid-cols-2 gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      navigateToAboutPage();
                    }}
                    className="px-3 py-2.5 bg-[#18181B] border border-[#27272A] font-space text-[11px] font-bold uppercase tracking-wider text-center"
                  >
                    ABOUT US
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      navigateToReviewsPage();
                    }}
                    className="px-3 py-2.5 bg-[#18181B] border border-[#27272A] font-space text-[11px] font-bold uppercase tracking-wider text-center"
                  >
                    RIDER REVIEWS
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      navigateToFavoritesPage();
                    }}
                    className="col-span-2 px-3 py-2.5 bg-[#18181B] hover:bg-primary-container border border-white/15 font-space text-[11px] font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors"
                  >
                    <span className="material-symbols-outlined text-[16px] text-primary-container">
                      favorite
                    </span>
                    <span>FAVORITES &amp; PROFILE ({wishlistedIds.length})</span>
                  </button>
                </div>
              </div>
            </div>
            </div>
          </div>
        </div>
      )}

      {/* ==========================================
          TIER 3: MOBILE / TABLET CATEGORY NAVIGATION BAR
          (Desktop menu now sits directly inside Tier 2 header above)
      =========================================== */}
      <nav
        aria-label="Primary categories"
        className="relative z-10 w-full bg-[#FFFFFF] overflow-hidden lg:hidden border-b border-[#E5E7EB]"
      >
        <div className="relative w-full max-w-[1440px] mx-auto">
          <div
            className={`w-full px-4 pr-10 lg:px-8 flex items-center justify-start lg:justify-center gap-4 sm:gap-5 lg:gap-7 select-none overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-px-4 transition-all duration-200 ${
              isStickyNav ? 'h-[38px] sm:h-[40px]' : 'h-[46px] sm:h-[48px]'
            }`}
          >
            <button
              type="button"
              onClick={() => navigateToHomePage(undefined, 'Home')}
              className={`whitespace-nowrap shrink-0 snap-start h-full inline-flex items-center font-space font-bold text-[11px] sm:text-[12px] lg:text-[13px] tracking-wider border-b-2 uppercase transition-all duration-150 ${
                activePage === 'home' && activeNavLabel === 'Home'
                  ? 'text-primary-container border-primary-container'
                  : 'text-[#111111] border-transparent hover:text-primary-container hover:border-primary-container'
              }`}
            >
              Home
            </button>

            <button
              type="button"
              onClick={() => navigateToProductsPage('new-arrivals')}
              className={`whitespace-nowrap shrink-0 snap-start h-full inline-flex items-center font-space font-bold text-[11px] sm:text-[12px] lg:text-[13px] tracking-wider border-b-2 uppercase transition-all duration-150 ${
                activePage === 'products' && activeCatalogCategory === 'new-arrivals'
                  ? 'text-primary-container border-primary-container'
                  : 'text-[#111111] border-transparent hover:text-primary-container hover:border-primary-container'
              }`}
            >
              New Arrivals
            </button>

            <button
              type="button"
              onClick={() => navigateToProductsPage('motors')}
              className={`whitespace-nowrap shrink-0 snap-start h-full inline-flex items-center font-space font-bold text-[11px] sm:text-[12px] lg:text-[13px] tracking-wider border-b-2 uppercase transition-all duration-150 ${
                activePage === 'products' && activeCatalogCategory === 'motors'
                  ? 'text-primary-container border-primary-container'
                  : 'text-[#111111] border-transparent hover:text-primary-container hover:border-primary-container'
              }`}
            >
              Motor
            </button>

            <button
              type="button"
              onClick={() => navigateToProductsPage('cars')}
              className={`whitespace-nowrap shrink-0 snap-start h-full inline-flex items-center font-space font-bold text-[11px] sm:text-[12px] lg:text-[13px] tracking-wider border-b-2 uppercase transition-all duration-150 ${
                activePage === 'products' && activeCatalogCategory === 'cars'
                  ? 'text-primary-container border-primary-container'
                  : 'text-[#111111] border-transparent hover:text-primary-container hover:border-primary-container'
              }`}
            >
              Cars &amp; 4x4
            </button>

            <button
              type="button"
              onClick={() => navigateToProductsPage('all')}
              className={`whitespace-nowrap shrink-0 snap-start h-full inline-flex items-center font-space font-bold text-[11px] sm:text-[12px] lg:text-[13px] tracking-wider border-b-2 uppercase transition-all duration-150 ${
                activePage === 'products' &&
                activeCatalogCategory !== 'new-arrivals' &&
                activeCatalogCategory !== 'motors' &&
                activeCatalogCategory !== 'cars'
                  ? 'text-primary-container border-primary-container'
                  : 'text-[#111111] border-transparent hover:text-primary-container hover:border-primary-container'
              }`}
            >
              All Products
            </button>

            <a
              href="#about-us"
              onClick={(e) => {
                e.preventDefault();
                navigateToAboutPage();
              }}
              className={`whitespace-nowrap shrink-0 snap-start h-full inline-flex items-center font-space font-bold text-[11px] sm:text-[12px] lg:text-[13px] tracking-wider border-b-2 uppercase transition-all duration-150 ${
                activePage === 'about'
                  ? 'text-primary-container border-primary-container'
                  : 'text-[#111111] border-transparent hover:text-primary-container hover:border-primary-container'
              }`}
            >
              About Us
            </a>

            <a
              href="#reviews"
              onClick={(e) => {
                e.preventDefault();
                navigateToReviewsPage();
              }}
              className={`whitespace-nowrap shrink-0 snap-start h-full inline-flex items-center font-space font-bold text-[11px] sm:text-[12px] lg:text-[13px] tracking-wider border-b-2 uppercase transition-all duration-150 ${
                activePage === 'reviews'
                  ? 'text-primary-container border-primary-container'
                  : 'text-[#111111] border-transparent hover:text-primary-container hover:border-primary-container'
              }`}
            >
              Reviews
            </a>
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-white via-white/80 to-transparent lg:hidden"
          />
        </div>
      </nav>
      </div>

      {activePage === 'home' ? (
        <>

      {/* ==========================================
          TIER 4: FULL-WIDTH ANNOUNCEMENT & HIGHLIGHT HERO SLIDER
          (Responsive 1440:470 Aspect Ratio • Zero Cut-Off on Desktop & Laptop)
      =========================================== */}
      <section
        aria-roledescription="carousel"
        aria-label="JMC CarMoto Announcement & Highlight Hero Slider"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        className="relative w-full aspect-[1440/470] min-h-[210px] overflow-hidden bg-[#050507] text-white select-none border-b border-[#27272A] cursor-grab active:cursor-grabbing"
      >
        {/* Left & Right Subtle Studio Controls */}
        {!isLoadingSlides && dbSlides.length > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrevSlide}
              aria-label="Previous Slide"
              className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-30 w-9 h-9 bg-black/45 hover:bg-primary-container text-white/80 hover:text-white border border-white/15 flex items-center justify-center transition-all duration-150 active:scale-95"
            >
              <span className="material-symbols-outlined text-[20px]">chevron_left</span>
            </button>
            <button
              type="button"
              onClick={handleNextSlide}
              aria-label="Next Slide"
              className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-30 w-9 h-9 bg-black/45 hover:bg-primary-container text-white/80 hover:text-white border border-white/15 flex items-center justify-center transition-all duration-150 active:scale-95"
            >
              <span className="material-symbols-outlined text-[20px]">chevron_right</span>
            </button>
          </>
        )}

        {/* HORIZONTAL SLIDING TRACK VIEWPORT */}
        {isLoadingSlides ? (
          <HeroSliderSkeleton />
        ) : dbSlides.length === 0 ? (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center text-center px-6 bg-[#0B0B0F]">
            <span className="material-symbols-outlined text-[40px] text-[#52525B] mb-2">
              photo_library
            </span>
            <p className="font-anton text-[22px] sm:text-[28px] uppercase tracking-wide text-white leading-none">
              NO HERO BANNERS AVAILABLE
            </p>
            <p className="font-hanken text-[12.5px] sm:text-[13px] text-[#A1A1AA] mt-1.5 max-w-md">
              Promotional hero slides will appear here once published in the Admin Portal.
            </p>
          </div>
        ) : (
        <div className="hero-slider-viewport !absolute inset-0 z-20">
          <div
            className="hero-slider-track"
            onTransitionEnd={handleHeroTrackTransitionEnd}
            style={{
              transform: `translate3d(-${displayHeroTrackIndex * 100}%, 0, 0)`,
              transition: heroTrackTransition ? undefined : 'none',
            }}
          >
            {renderedHeroSlides.map((slideItem, idx) => {
              const isSlideActive = idx === displayHeroTrackIndex;
              const isCoverFit = slideItem.imageFit === 'cover';
              const imgScale = (Number(slideItem.imageScale ?? 100) || 100) / 100;
              const imgPos = slideItem.imagePosition || 'center center';

              return (
                <div
                  key={`${slideItem.id}-track-${idx}`}
                  aria-hidden={!isSlideActive}
                  className="hero-slider-slide flex items-center"
                >
                  {/* FULL-HEIGHT IMAGE STAGE (IMAGE-ONLY HERO SLIDE) */}
                  {slideItem.image && (
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 pointer-events-none overflow-hidden bg-[#050507]"
                    >
                      {isCoverFit ? (
                        <img
                          src={slideItem.image}
                          alt={`Hero banner slide ${idx + 1}`}
                          loading={idx === 0 || isSlideActive ? 'eager' : 'lazy'}
                          decoding="async"
                          style={{
                            objectPosition: imgPos,
                            transform: `scale(${imgScale})`,
                          }}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <>
                          {/* Ambient Blurred Color Backdrop from Slide Image */}
                          <img
                            src={slideItem.image}
                            alt=""
                            aria-hidden="true"
                            loading={idx === 0 || isSlideActive ? 'eager' : 'lazy'}
                            decoding="async"
                            className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl saturate-150 brightness-75 opacity-85 pointer-events-none"
                          />
                          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_50%,rgba(0,0,0,0.08),rgba(0,0,0,0.45)_85%)] pointer-events-none" />
                          {/* Full Uncropped Slide Photo Centered Inside 470px Height */}
                          <div className="absolute inset-0 flex items-center justify-center px-4 sm:px-12">
                            <img
                              src={slideItem.image}
                              alt={`Hero banner slide ${idx + 1}`}
                              loading={idx === 0 || isSlideActive ? 'eager' : 'lazy'}
                              decoding="async"
                              style={{
                                objectPosition: imgPos,
                                transform: `scale(${imgScale})`,
                              }}
                              className="max-h-full h-full w-auto max-w-full object-contain shadow-2xl"
                            />
                          </div>
                        </>
                      )}

                      {/* Subtle bottom vignette for pagination dot contrast */}
                      <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/35 to-transparent" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
        )}

        {/* Bottom Center Minimal Circular Pagination Dots */}
        {!isLoadingSlides && dbSlides.length > 0 && (
        <div
          className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2.5"
          role="tablist"
          aria-label="Hero Banner Slides"
        >
          {dbSlides.map((s, idx) => {
            const isCurrent = idx === currentSlideIndex;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={isCurrent}
                aria-label={`Slide ${idx + 1}`}
                onClick={() => handleGoToSlide(idx)}
                className={`rounded-full transition-all duration-300 cursor-pointer ${
                  isCurrent
                    ? 'w-2.5 h-2.5 bg-white shadow-[0_0_8px_rgba(255,255,255,0.75)] scale-110'
                    : 'w-2 h-2 bg-white/40 hover:bg-white/80'
                }`}
              />
            );
          })}
        </div>
        )}
      </section>

      {/* ==========================================
          TIER 5: BOTTOM 4-COLUMN EDGE-TO-EDGE
          VISUAL BRAND PROMO STRIP (Alternating Car & Motor — Editable in Admin Hero Section)
      =========================================== */}
      <section
        aria-label="Featured Global Car and Motorcycle Brands"
        className="w-full bg-[#111111] border-b border-[#27272A] moto-scroll-reveal"
      >
        {isLoadingProfile ? (
          <HeroPromoStripSkeleton />
        ) : (
        <div className="w-full grid grid-cols-2 lg:grid-cols-4 gap-0">
          {normalizeHeroStripCards(siteProfile.heroStripCards, siteProfile.siteName).map(
            (card, idx) => {
              const borderClasses =
                idx === 0
                  ? 'border-r border-b lg:border-b-0 border-[#27272A]'
                  : idx === 1
                    ? 'lg:border-r border-b lg:border-b-0 border-[#27272A]'
                    : idx === 2
                      ? 'border-r border-[#27272A]'
                      : '';
              return (
                <a
                  key={card.id}
                  className={`relative group h-[170px] sm:h-[220px] overflow-hidden ${borderClasses} block focus:outline-none cursor-pointer moto-card-hover`}
                  href={`#${(card.filterBrand || card.brand || card.id).toLowerCase()}`}
                  onClick={(e) => {
                    e.preventDefault();
                    if (card.filterBrand && card.filterBrand.trim()) {
                      navigateToProductsWithBrand(card.filterBrand.trim().toUpperCase());
                    } else if (card.vehicleType === 'car') {
                      navigateToProductsPage('cars');
                    } else {
                      navigateToProductsPage('all');
                    }
                  }}
                >
                  <img
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-500"
                    alt={card.imageAlt || `${card.brand} showcase`}
                    src={card.image}
                  />
                  <div className="absolute inset-0 tile-bottom-scrim transition-colors" />
                  <div className="absolute inset-0 p-3.5 sm:p-5 flex flex-col justify-between z-10">
                    <div>
                      <span
                        style={{
                          backgroundColor: card.badgeBg || '#E50012',
                          color: card.badgeTextColor || '#FFFFFF',
                        }}
                        className="inline-block font-space text-[9px] sm:text-[10px] font-extrabold px-2 sm:px-2.5 py-0.5 tracking-widest uppercase shadow"
                      >
                        {card.badgeText}
                      </span>
                    </div>
                    <div>
                      <h3 className="font-anton text-[18px] sm:text-[22px] md:text-[25px] text-white tracking-wide uppercase leading-tight group-hover:text-primary-container transition-colors drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
                        {card.title}
                      </h3>
                      <p className="font-hanken text-[11px] sm:text-[12px] text-white/90 font-medium flex items-center gap-1 mt-0.5 drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
                        <span className="truncate">{card.subtitle}</span>
                        <span className="material-symbols-outlined text-[13px] sm:text-[14px] group-hover:translate-x-1 transition-transform shrink-0">
                          arrow_forward
                        </span>
                      </p>
                    </div>
                  </div>
                </a>
              );
            }
          )}
        </div>
        )}
      </section>

      {/* ==========================================
          TIER 7: NEW ARRIVAL MOTORS CAROUSEL
          (Studio Motorcycles & Scooters on Pure White + Touch Snap)
      =========================================== */}
      <section
        id="new-arrival-motors"
        ref={newArrivalMotorsSectionRef}
        aria-label="New Arrival Motorcycles"
        className={`w-full bg-[#FFFFFF] text-[#111111] py-8 sm:py-10 border-b border-[#E5E7EB] new-arrival-anim-section ${
          motorsSectionInView ? 'is-in-view' : ''
        }`}
      >
        <div className="w-full max-w-[1440px] mx-auto pl-4 sm:pl-6 md:pl-10 pr-0">
          {/* Section Header Row: 'NEW ARRIVAL MOTORS' Left + 'VIEW ALL PRODUCTS' & '< >' Controls Right */}
          <div className="flex flex-wrap items-center justify-between gap-3 pr-4 sm:pr-6 md:pr-10 mb-5 new-arrival-reveal-header">
            <h2 className="font-space font-extrabold text-[18px] sm:text-[20px] md:text-[22px] tracking-tight text-[#111111] uppercase">
              NEW ARRIVAL MOTORS
            </h2>

            <div className="flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => navigateToProductsPage('all')}
                className="px-3 sm:px-3.5 py-1.5 bg-[#111111] hover:bg-primary-container text-white font-space text-[10px] sm:text-[11px] font-bold uppercase tracking-wider transition-colors moto-btn-tactile"
              >
                VIEW ALL PRODUCTS →
              </button>
              <button
                type="button"
                onClick={() => scrollMotorsCarousel('left')}
                aria-label="Scroll new arrival motors left"
                className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center text-[#111111] hover:text-primary-container transition-colors moto-btn-tactile"
              >
                <span className="material-symbols-outlined text-[24px] sm:text-[26px]">
                  chevron_left
                </span>
              </button>
              <button
                type="button"
                onClick={() => scrollMotorsCarousel('right')}
                aria-label="Scroll new arrival motors right"
                className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center text-[#111111] hover:text-primary-container transition-colors moto-btn-tactile"
              >
                <span className="material-symbols-outlined text-[24px] sm:text-[26px]">
                  chevron_right
                </span>
              </button>
            </div>
          </div>

          {/* Horizontal Scrollable Product Cards Row (Touch Snap on Mobile & Tablet) */}
          {isLoadingProducts ? (
            <HomepageVehicleRowSkeleton variant="motor" count={6} />
          ) : dbMotorArrivals.length === 0 ? (
            <div className="mr-4 sm:mr-6 md:mr-10 py-10 px-6 bg-[#FAFAFA] border border-dashed border-[#D4D4D8] flex flex-col items-center justify-center text-center">
              <span className="material-symbols-outlined text-[36px] text-[#A1A1AA] mb-2">
                two_wheeler
              </span>
              <p className="font-anton text-[20px] sm:text-[22px] uppercase tracking-wide text-[#111111] leading-none">
                NO PRODUCTS AVAILABLE
              </p>
              <p className="font-hanken text-[13px] text-[#6B7280] mt-1.5">
                New arrival motorcycles will appear here once added to inventory.
              </p>
            </div>
          ) : (
          <div
            ref={motorsCarouselRef}
            className="flex items-stretch gap-4 sm:gap-5 overflow-x-auto no-scrollbar pr-4 sm:pr-6 md:pr-10 pt-1 pb-4 scroll-smooth snap-x snap-mandatory"
          >
            {dbMotorArrivals.map((motor, idx) => {
              const isWishlisted = wishlistedIds.includes(motor.id);
              const cardSummary =
                motor.description?.trim() ||
                [motor.brand, motor.engineSpec, motor.powerSpec].filter(Boolean).join(' • ');
              return (
                <article
                  key={motor.id}
                  style={{ '--reveal-delay': `${Math.min(idx, 6) * 65}ms` } as React.CSSProperties}
                  className="w-[232px] sm:w-[264px] shrink-0 snap-start bg-[#FFFFFF] rounded-none p-2.5 border border-[#ECEEF2] shadow-[0_8px_24px_rgba(15,23,42,0.07)] hover:shadow-[0_14px_32px_rgba(15,23,42,0.12)] hover:-translate-y-0.5 transition-all duration-300 flex flex-col group new-arrival-reveal-card"
                >
                  {/* Inset Vehicle Photo Frame with Floating Badge & Circular Heart */}
                  <div className="relative aspect-[1/0.94] w-full rounded-none bg-[#F4F5F7] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => openProductPreviewModal(motor)}
                      className="w-full h-full block focus:outline-none cursor-pointer"
                    >
                      <img
                        src={motor.image}
                        alt={`${motor.brand} ${motor.name}`}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                      />
                    </button>

                    {motor.isNewArrival !== false && (
                      <span className="pointer-events-none absolute top-2.5 left-2.5 z-10 rounded-full bg-primary-container/95 backdrop-blur-sm text-white font-space text-[9px] font-bold px-2.5 py-1 uppercase tracking-wider shadow-sm">
                        NEW ARRIVAL
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleWishlistMotor(motor.id);
                      }}
                      aria-label={`Save ${motor.brand} ${motor.name} to favorites`}
                      title={`${motor.favoriteCount ?? 0} total heart(s)`}
                      className={`absolute top-2.5 right-2.5 z-10 h-9 px-2.5 rounded-full backdrop-blur-md flex items-center justify-center gap-1 transition-all cursor-pointer ${
                        isWishlisted
                          ? 'bg-white/95 text-primary-container shadow-sm'
                          : 'bg-black/35 hover:bg-black/55 text-white'
                      }`}
                    >
                      <span
                        className={
                          isWishlisted
                            ? 'material-symbols-filled text-[18px] text-primary-container'
                            : 'material-symbols-outlined text-[18px]'
                        }
                      >
                        {isWishlisted ? 'favorite' : 'favorite_border'}
                      </span>
                      <span className="font-space text-[11px] font-bold tabular-nums leading-none">
                        {motor.favoriteCount ?? 0}
                      </span>
                    </button>
                  </div>

                  {/* Clean Card Content: Title, 2-Line Description & Bold Price (No Buy Button) */}
                  <div
                    onClick={() => openProductPreviewModal(motor)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openProductPreviewModal(motor);
                      }
                    }}
                    className="px-2.5 pt-3.5 pb-2 flex flex-col flex-1 justify-between cursor-pointer"
                  >
                    <div>
                      <h3 className="font-hanken text-[15px] sm:text-[16px] font-bold text-[#111111] leading-[1.28] line-clamp-1 group-hover:text-primary-container transition-colors">
                        {motor.name}
                      </h3>
                      <p className="font-hanken text-[12px] sm:text-[12.5px] text-[#71717A] leading-[1.45] mt-1.5 line-clamp-2">
                        {cardSummary}
                      </p>
                    </div>

                    {motor.activeSale ? (
                      <div className="mt-3.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-space text-[11px] font-bold text-[#9CA3AF] line-through tabular-nums">
                            {motor.originalPrice || motor.price}
                          </span>
                          <span className="rounded-full px-2 py-0.5 bg-primary-container text-white font-space text-[8.5px] font-extrabold uppercase tracking-wider">
                            {motor.activeSale.badgeText} {motor.activeSale.discountLabel}
                          </span>
                        </div>
                        <p className="font-space font-extrabold text-[16px] sm:text-[17px] text-primary-container mt-0.5 tabular-nums">
                          {motor.price}
                        </p>
                      </div>
                    ) : (
                      <p className="font-space font-bold text-[16px] sm:text-[17px] text-[#111111] mt-3.5 tabular-nums">
                        {motor.price}
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
          )}
        </div>
      </section>

      {/* ==========================================
          TIER 7B: NEW ARRIVAL CARS, SUVS & 4X4 PICKUPS CAROUSEL
          (Honda Civic RS, Suzuki Dzire, Ford Ranger Raptor, Toyota Hilux GR-S, GR Yaris, Montero Sport, Fortuner, City RS, Jimny 5-Door)
      =========================================== */}
      <section
        id="new-arrival-cars"
        ref={newArrivalCarsSectionRef}
        aria-label="New Arrival Cars, SUVs and 4x4 Pickups"
        className={`w-full bg-[#FFFFFF] text-[#111111] py-8 sm:py-10 border-b border-[#E5E7EB] new-arrival-anim-section ${
          carsSectionInView ? 'is-in-view' : ''
        }`}
      >
        <div className="w-full max-w-[1440px] mx-auto pl-4 sm:pl-6 md:pl-10 pr-0">
          {/* Section Header Row: 'NEW ARRIVAL CARS & 4X4' Left + 'VIEW ALL CARS' & '< >' Controls Right */}
          <div className="flex flex-wrap items-center justify-between gap-3 pr-4 sm:pr-6 md:pr-10 mb-5 new-arrival-reveal-header">
            <div className="flex items-center gap-2.5">
              <h2 className="font-space font-extrabold text-[18px] sm:text-[20px] md:text-[22px] tracking-tight text-[#111111] uppercase">
                NEW ARRIVAL CARS &amp; 4X4
              </h2>
              <span className="bg-primary-container text-white font-space text-[10px] font-bold px-2 py-0.5 uppercase tracking-wider">
                PH SHOWROOM FLEET
              </span>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => navigateToProductsPage('cars')}
                className="px-3 sm:px-3.5 py-1.5 bg-[#111111] hover:bg-primary-container text-white font-space text-[10px] sm:text-[11px] font-bold uppercase tracking-wider transition-colors moto-btn-tactile"
              >
                VIEW ALL CARS {!isLoadingProducts ? `(${dbCarArrivals.length}) ` : ''}→
              </button>
              <button
                type="button"
                onClick={() => scrollCarsCarousel('left')}
                aria-label="Scroll new arrival cars left"
                className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center text-[#111111] hover:text-primary-container transition-colors moto-btn-tactile"
              >
                <span className="material-symbols-outlined text-[24px] sm:text-[26px]">
                  chevron_left
                </span>
              </button>
              <button
                type="button"
                onClick={() => scrollCarsCarousel('right')}
                aria-label="Scroll new arrival cars right"
                className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center text-[#111111] hover:text-primary-container transition-colors moto-btn-tactile"
              >
                <span className="material-symbols-outlined text-[24px] sm:text-[26px]">
                  chevron_right
                </span>
              </button>
            </div>
          </div>

          {/* Horizontal Scrollable Car Cards Row */}
          {isLoadingProducts ? (
            <HomepageVehicleRowSkeleton variant="car" count={6} />
          ) : dbCarArrivals.length === 0 ? (
            <div className="mr-4 sm:mr-6 md:mr-10 py-10 px-6 bg-[#FAFAFA] border border-dashed border-[#D4D4D8] flex flex-col items-center justify-center text-center">
              <span className="material-symbols-outlined text-[36px] text-[#A1A1AA] mb-2">
                directions_car
              </span>
              <p className="font-anton text-[20px] sm:text-[22px] uppercase tracking-wide text-[#111111] leading-none">
                NO PRODUCTS AVAILABLE
              </p>
              <p className="font-hanken text-[13px] text-[#6B7280] mt-1.5">
                New arrival cars, SUVs, and 4x4 pickups will appear here once added to inventory.
              </p>
            </div>
          ) : (
          <div
            ref={carsCarouselRef}
            className="flex items-stretch gap-4 sm:gap-5 overflow-x-auto no-scrollbar pr-4 sm:pr-6 md:pr-10 pt-1 pb-4 scroll-smooth snap-x snap-mandatory"
          >
            {dbCarArrivals.map((car, idx) => {
              const isWishlisted = wishlistedIds.includes(car.id);
              const cardSummary =
                car.description?.trim() ||
                [car.brand, car.engineSpec, car.powerSpec].filter(Boolean).join(' • ');
              return (
                <article
                  key={car.id}
                  style={{ '--reveal-delay': `${Math.min(idx, 6) * 65}ms` } as React.CSSProperties}
                  className="w-[232px] sm:w-[264px] shrink-0 snap-start bg-[#FFFFFF] rounded-none p-2.5 border border-[#ECEEF2] shadow-[0_8px_24px_rgba(15,23,42,0.07)] hover:shadow-[0_14px_32px_rgba(15,23,42,0.12)] hover:-translate-y-0.5 transition-all duration-300 flex flex-col group new-arrival-reveal-card"
                >
                  {/* Inset Vehicle Photo Frame with Floating Badge & Circular Heart */}
                  <div className="relative aspect-[1/0.94] w-full rounded-none bg-[#F4F5F7] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => openProductPreviewModal(car)}
                      className="w-full h-full block focus:outline-none cursor-pointer"
                    >
                      <img
                        src={car.image}
                        alt={`${car.brand} ${car.name}`}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                      />
                    </button>

                    <div className="pointer-events-none absolute top-2.5 left-2.5 right-14 z-10 flex items-center gap-1.5 overflow-hidden">
                      {car.isNewArrival !== false && (
                        <span className="rounded-full bg-primary-container/95 backdrop-blur-sm text-white font-space text-[9px] font-bold px-2.5 py-1 uppercase tracking-wider shrink-0 shadow-sm">
                          NEW
                        </span>
                      )}
                      {car.categoryBadge && (
                        <span
                          title={car.categoryBadge}
                          className="rounded-full bg-[#111111]/75 backdrop-blur-sm text-white font-space text-[9px] font-bold px-2.5 py-1 uppercase tracking-wider truncate shadow-sm"
                        >
                          {car.categoryBadge}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleWishlistMotor(car.id);
                      }}
                      aria-label={`Save ${car.brand} ${car.name} to favorites`}
                      title={`${car.favoriteCount ?? 0} total heart(s)`}
                      className={`absolute top-2.5 right-2.5 z-10 h-9 px-2.5 rounded-full backdrop-blur-md flex items-center justify-center gap-1 transition-all cursor-pointer ${
                        isWishlisted
                          ? 'bg-white/95 text-primary-container shadow-sm'
                          : 'bg-black/35 hover:bg-black/55 text-white'
                      }`}
                    >
                      <span
                        className={
                          isWishlisted
                            ? 'material-symbols-filled text-[18px] text-primary-container'
                            : 'material-symbols-outlined text-[18px]'
                        }
                      >
                        {isWishlisted ? 'favorite' : 'favorite_border'}
                      </span>
                      <span className="font-space text-[11px] font-bold tabular-nums leading-none">
                        {car.favoriteCount ?? 0}
                      </span>
                    </button>
                  </div>

                  {/* Clean Card Content: Title, 2-Line Description & Bold Price (No Buy Button) */}
                  <div
                    onClick={() => openProductPreviewModal(car)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openProductPreviewModal(car);
                      }
                    }}
                    className="px-2.5 pt-3.5 pb-2 flex flex-col flex-1 justify-between cursor-pointer"
                  >
                    <div>
                      <h3 className="font-hanken text-[15px] sm:text-[16px] font-bold text-[#111111] leading-[1.28] line-clamp-1 group-hover:text-primary-container transition-colors">
                        {car.name}
                      </h3>
                      <p className="font-hanken text-[12px] sm:text-[12.5px] text-[#71717A] leading-[1.45] mt-1.5 line-clamp-2">
                        {cardSummary}
                      </p>
                    </div>

                    {car.activeSale ? (
                      <div className="mt-3.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-space text-[11px] font-bold text-[#9CA3AF] line-through tabular-nums">
                            {car.originalPrice || car.price}
                          </span>
                          <span className="rounded-full px-2 py-0.5 bg-primary-container text-white font-space text-[8.5px] font-extrabold uppercase tracking-wider">
                            {car.activeSale.badgeText} {car.activeSale.discountLabel}
                          </span>
                        </div>
                        <p className="font-space font-extrabold text-[16px] sm:text-[17px] text-primary-container mt-0.5 tabular-nums">
                          {car.price}
                        </p>
                      </div>
                    ) : (
                      <p className="font-space font-bold text-[16px] sm:text-[17px] text-[#111111] mt-3.5 tabular-nums">
                        {car.price}
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
          )}
        </div>
      </section>

      {/* ==========================================
          TIER 8: ALL-TIME CLASSICS RECTANGLE BANNER
          (Combined Lineup: Ford Raptor, Suzuki Dzire, Honda Click 160,
           Honda ADV 160, Yamaha NMAX 155, Honda Civic RS & Toyota Fortuner
           Overlapping the Top & Bottom Edges of the Thin Blue Strip on All Screens!)
          + SMOOTHLY LOOPING MOTORCYCLE BRAND MARQUEE
      =========================================== */}
      <section
        ref={fleetBannerSectionRef}
        aria-label="All-Time Classics Overlapping Fleet Lineup and Brand Marquee"
        className={`w-full max-w-full overflow-x-clip bg-white pt-10 sm:pt-14 pb-0 fleet-anim-section ${
          fleetBannerInView ? 'is-in-view' : ''
        }`}
      >
        {/* METALLIC RECTANGLE BANNER (overflow-visible so the Cars & Scooters break out above & below on mobile & desktop!) */}
        <div className="relative w-full brand-spotlight-banner overflow-visible select-none z-20">
          <div aria-hidden="true" className="fleet-sheen-bar" />
          <div className="w-full max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 xl:px-8 h-[72px] sm:h-[104px] lg:h-[116px] xl:h-[136px] flex items-center justify-center lg:justify-between gap-3 lg:gap-4 xl:gap-6 overflow-visible">
            {/* Left: Compact Stacked Brand Badge + 'ALL-TIME CLASSICS' Lockup (Desktop Only) */}
            <div className="hidden lg:flex flex-col items-start justify-center gap-1.5 shrink-0 z-30 fleet-anim-left">
              <div className={currentSpotlight.id === 'fleet' ? '' : 'scale-[0.72] origin-left -my-1'}>
                {renderSpotlightBrandEmblem(currentSpotlight.id)}
              </div>

              <div className="font-anton text-[26px] xl:text-[32px] tracking-wider uppercase leading-none flex items-center whitespace-nowrap">
                <span className="text-stroke-white">{currentSpotlight.outlineTitle}</span>
                <span className="text-white">{currentSpotlight.solidTitle}</span>
              </div>
            </div>

            {/* Center: Combined Cars & Scooters Lineup (Ford Raptor, Suzuki Dzire, Click 160, ADV 160, NMAX 155, Civic RS, Fortuner)
                Fits cleanly inside its flex slot on desktop so labels never overlap, while breaking out vertically! */}
            <div className="relative flex items-center justify-center w-full lg:w-auto lg:flex-1 min-w-0 max-w-[540px] sm:max-w-[740px] lg:max-w-[760px] xl:max-w-[940px] h-[118px] sm:h-[168px] lg:h-[185px] xl:h-[228px] -my-6 sm:-my-8 lg:-my-9 xl:-my-12 scale-100 z-20 pointer-events-auto fleet-anim-center">
              <MotoCutoutImg
                src="/bikes/all-time-fleet-lineup.png?v=2"
                alt="Ford Ranger Raptor, Suzuki Dzire, Honda Click 160, Honda ADV 160, Yamaha NMAX 155, Honda Civic RS, and Toyota Fortuner Lineup"
                className="w-full h-full object-contain floating-moto-cutout select-none pointer-events-none"
              />

              {/* Interactive Clickable Hotspots Over Each Vehicle in the Lineup */}
              <div className="absolute inset-0 grid grid-cols-7 z-40">
                <button
                  type="button"
                  onClick={() =>
                    openProductPreviewModal(
                      CATALOG_PRODUCTS.find((p) => p.id === 'jmc-car-fj-cruiser-2022') ??
                        CATALOG_PRODUCTS[0]
                    )
                  }
                  title="Inspect 2022 Toyota FJ Cruiser 4x4 A/T"
                  aria-label="Inspect 2022 Toyota FJ Cruiser 4x4 A/T"
                  className="h-full w-full cursor-pointer focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    openProductPreviewModal(
                      CATALOG_PRODUCTS.find((p) => p.id === 'jmc-car-mg-zs-alpha-2019') ??
                        CATALOG_PRODUCTS[0]
                    )
                  }
                  title="Inspect 2019 MG ZS Alpha Style A/T"
                  aria-label="Inspect 2019 MG ZS Alpha Style A/T"
                  className="h-full w-full cursor-pointer focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    openProductPreviewModal(
                      CATALOG_PRODUCTS.find((p) => p.id === 'jmc-motor-click-160-2023') ??
                        CATALOG_PRODUCTS[0]
                    )
                  }
                  title="Inspect Honda Click 160 (2023)"
                  aria-label="Inspect Honda Click 160 (2023)"
                  className="h-full w-full cursor-pointer focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    openProductPreviewModal(
                      CATALOG_PRODUCTS.find((p) => p.id === 'jmc-motor-cb150x-2024') ??
                        CATALOG_PRODUCTS[0]
                    )
                  }
                  title="Inspect Honda CB150X (2024)"
                  aria-label="Inspect Honda CB150X (2024)"
                  className="h-full w-full cursor-pointer focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    openProductPreviewModal(
                      CATALOG_PRODUCTS.find((p) => p.id === 'jmc-motor-nmax-v2-2023') ??
                        CATALOG_PRODUCTS[0]
                    )
                  }
                  title="Inspect Yamaha NMAX V2 (2023)"
                  aria-label="Inspect Yamaha NMAX V2 (2023)"
                  className="h-full w-full cursor-pointer focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    openProductPreviewModal(
                      CATALOG_PRODUCTS.find((p) => p.id === 'jmc-car-honda-crv-2019') ??
                        CATALOG_PRODUCTS[0]
                    )
                  }
                  title="Inspect 2019 Honda CR-V 1.6L Turbo Diesel A/T"
                  aria-label="Inspect 2019 Honda CR-V 1.6L Turbo Diesel A/T"
                  className="h-full w-full cursor-pointer focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    openProductPreviewModal(
                      CATALOG_PRODUCTS.find((p) => p.id === 'jmc-car-fortuner-v-2016') ??
                        CATALOG_PRODUCTS[0]
                    )
                  }
                  title="Inspect 2016 Toyota Fortuner V 2.5L DSL A/T"
                  aria-label="Inspect 2016 Toyota Fortuner V 2.5L DSL A/T"
                  className="h-full w-full cursor-pointer focus:outline-none"
                />
              </div>
            </div>

            {/* Right: White Outlined Rectangular CTA Button (Desktop Only) */}
            <div className="hidden lg:flex justify-end shrink-0 z-30 fleet-anim-right">
              <button
                type="button"
                onClick={() => navigateToProductsPage('all')}
                className="px-4 xl:px-5 py-2.5 border-2 border-white text-white font-space font-extrabold text-[10px] xl:text-[12px] tracking-widest uppercase hover:bg-primary-container hover:border-primary-container hover:text-white transition-colors whitespace-nowrap"
              >
                {currentSpotlight.ctaLabel}
              </button>
            </div>
          </div>
        </div>

        {/* BOTTOM HALF: Smoothly Looping Infinite Motorcycle Brand Logo Marquee Strip */}
        <div
          aria-label="Official Motorcycle Brands Looping Marquee"
          className="moto-logo-marquee-viewport border-b border-[#E5E7EB] pt-12 sm:pt-14 pb-5 relative z-10"
        >
          <div className="moto-logo-marquee-track">
            {[0, 1].map((loopPass) => (
              <div
                key={loopPass}
                aria-hidden={loopPass === 1}
                className="flex items-center gap-14 sm:gap-20 px-7 sm:px-10 shrink-0"
              >
                {MOTO_BRAND_LOGOS.map((brand) => {
                  const isActiveSpotlight = activeSpotlightId === brand.spotlightId;
                  return (
                    <button
                      key={`${loopPass}-${brand.id}`}
                      type="button"
                      onClick={() => setActiveSpotlightId(brand.spotlightId)}
                      title={`Spotlight ${brand.name} lineup`}
                      className={`group transition-transform duration-200 hover:scale-105 focus:outline-none ${
                        isActiveSpotlight ? 'opacity-100' : 'opacity-85 hover:opacity-100'
                      }`}
                    >
                      {brand.renderLogo(
                        isActiveSpotlight
                          ? 'text-[#111111]'
                          : 'text-[#111111] group-hover:text-primary-container transition-colors'
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </section>
      </>
      ) : activePage === 'products' ? (
      <section
        id="products-catalog"
        aria-label={`${siteProfile.siteName} All Products and Categories Vault Page`}
        className="w-full bg-[#F8FAFC] text-[#111111] border-b border-[#E5E7EB]"
      >
        {/* Top Breadcrumb & Back-to-Home Navigation Bar */}
        <div className="w-full bg-[#111111] border-b border-[#27272A]">
          <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 md:px-10 py-3 flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigateToHomePage(1, 'Sportbikes')}
              aria-label="Back to Home"
              title="Back to Home"
              className="w-8 h-8 shrink-0 inline-flex items-center justify-center bg-white/10 hover:bg-primary-container text-white transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">arrow_back</span>
            </button>

            <div className="flex items-center gap-2 font-space text-[10px] sm:text-[11px] font-bold tracking-[0.14em] uppercase min-w-0">
              <button
                type="button"
                onClick={() => navigateToHomePage(1, 'Sportbikes')}
                className="text-[#A1A1AA] hover:text-white transition-colors shrink-0"
              >
                HOME SHOWROOM
              </button>
              <span className="text-[#52525B]">/</span>
              <span className="text-primary-container truncate">ALL PRODUCTS &amp; CATEGORIES</span>
            </div>
          </div>
        </div>
        {/* Main 12-Column Catalog Body: Left Filter Sidebar (3 cols) + Right Product Grid (9 cols) */}
        <div className="w-full max-w-[1440px] mx-auto px-3 sm:px-6 md:px-10 py-5 sm:py-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Mobile/Tablet Left Drawer Backdrop */}
          {isMobileFilterOpen && (
            <div
              aria-hidden="true"
              onClick={() => setIsMobileFilterOpen(false)}
              className="fixed inset-0 z-[85] bg-black/60 backdrop-blur-[1px] lg:hidden"
            />
          )}

          {/* LEFT TECHNICAL FILTER SIDEBAR (Left Slide-In Drawer on Mobile/Tablet, Always Visible on Desktop) */}
          <aside
            aria-label="Catalog Technical Filters"
            className={`${
              isMobileFilterOpen
                ? 'fixed inset-y-0 left-0 z-[90] w-[86vw] max-w-[330px] overflow-y-auto shadow-2xl border-r-2 border-[#111111] block'
                : 'hidden'
            } lg:static lg:inset-auto lg:z-auto lg:w-auto lg:max-w-none lg:overflow-visible lg:shadow-none lg:border lg:border-[#E5E7EB] lg:block lg:col-span-3 bg-[#FFFFFF] p-5 space-y-6`}
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px] text-primary-container">
                  tune
                </span>
                <h3 className="font-space font-extrabold text-[13px] tracking-[0.12em] uppercase text-[#111111]">
                  FILTER TELEMETRY
                </h3>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setActiveCatalogCategory('all');
                    setSelectedBrandFilter('ALL');
                    setSelectedTransmissionFilter('ALL');
                    setCatalogSortBy('newest');
                    setSearchQuery('');
                  }}
                  className="font-space text-[11px] font-bold text-primary-container hover:underline uppercase tracking-wider"
                >
                  Reset All
                </button>
                <button
                  type="button"
                  onClick={() => setIsMobileFilterOpen(false)}
                  aria-label="Close filter sidebar"
                  className="lg:hidden w-8 h-8 bg-[#111111] hover:bg-primary-container text-white flex items-center justify-center transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px]">close</span>
                </button>
              </div>
            </div>

            {/* Filter Group 0: Product Category */}
            <div>
              <p className="font-space font-bold text-[11px] tracking-[0.14em] text-[#6B7280] uppercase mb-2.5">
                PRODUCT CATEGORY
              </p>
              <div className="space-y-1.5">
                {[
                  { id: 'all', label: 'ALL UNITS', count: dbProducts.length },
                  {
                    id: 'new-arrivals',
                    label: 'NEW ARRIVALS',
                    count: dbProducts.filter((p) => p.isNewArrival !== false).length,
                  },
                  {
                    id: 'motors',
                    label: 'ALL MOTORCYCLES',
                    count: dbProducts.filter((p) => p.categoryKey !== 'cars').length,
                  },
                  {
                    id: 'on-sale',
                    label: '🔥 ON SALE / PROMO',
                    count: dbProducts.filter((p) => Boolean(p.activeSale)).length,
                  },
                  {
                    id: 'underbone-clutch',
                    label: 'MANUAL TRANSMISSION & UNDERBONE',
                    count: dbProducts.filter((p) => p.categoryKey === 'underbone-clutch')
                      .length,
                  },
                  {
                    id: 'scooters',
                    label: 'SCOOTERS & MAXI',
                    count: dbProducts.filter((p) => p.categoryKey === 'scooters').length,
                  },
                  {
                    id: 'superbikes',
                    label: 'TRACK SUPERBIKES',
                    count: dbProducts.filter((p) => p.categoryKey === 'superbikes').length,
                  },
                  {
                    id: 'cars',
                    label: 'CARS, SUVS & 4X4 PICKUPS',
                    count: dbProducts.filter((p) => p.categoryKey === 'cars').length,
                  },
                ].map((cat) => {
                  const isActive = activeCatalogCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() =>
                        setActiveCatalogCategory(
                          cat.id as
                            | 'all'
                            | 'on-sale'
                            | 'new-arrivals'
                            | 'motors'
                            | 'underbone-clutch'
                            | 'scooters'
                            | 'superbikes'
                            | 'cars'
                        )
                      }
                      className={`w-full flex items-center justify-between px-3 py-2 text-left font-space text-[11px] font-bold uppercase tracking-wider border transition-colors ${
                        isActive
                          ? 'bg-[#111111] text-white border-[#111111]'
                          : 'bg-[#F9FAFB] text-[#111111] border-[#E5E7EB] hover:border-[#111111]'
                      }`}
                    >
                      <span>{cat.label}</span>
                      <span
                        className={`px-1.5 py-0.5 text-[10px] tabular-nums ${
                          isActive
                            ? 'bg-primary-container text-white'
                            : 'bg-[#E5E7EB] text-[#111111]'
                        }`}
                      >
                        {isLoadingProducts ? (
                          <span className="inline-block w-4 h-3 align-middle skeleton-light" />
                        ) : (
                          cat.count
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Filter Group 1: Brand Selection */}
            <div className="border-t border-[#E5E7EB] pt-5">
              <p className="font-space font-bold text-[11px] tracking-[0.14em] text-[#6B7280] uppercase mb-2.5">
                FACTORY BRAND
              </p>
              {isLoadingProducts ? (
                <CatalogSidebarBrandsSkeleton count={7} />
              ) : (
              <div className="space-y-1.5">
                {(() => {
                  const legacyGearBrands = new Set([
                    'MOTO LOCKER LAB',
                    'AKRA / JDM LAB',
                    'OVERLAND LOCKER',
                  ]);
                  const dynamicBrands = Array.from(
                    new Set([
                      ...dbBrands.map((b) => b.trim().toUpperCase()),
                      ...dbProducts.map((p) => p.brand.trim().toUpperCase()),
                    ])
                  )
                    .filter((b) => b && !legacyGearBrands.has(b))
                    .sort();
                  return ['ALL', ...dynamicBrands].map((brandName) => {
                    const isChecked = selectedBrandFilter === brandName;
                    const brandCount =
                      brandName === 'ALL'
                        ? dbProducts.length
                        : dbProducts.filter(
                            (p) => p.brand.trim().toUpperCase() === brandName
                          ).length;
                    return (
                      <button
                        key={brandName}
                        type="button"
                        onClick={() => setSelectedBrandFilter(brandName)}
                        className={`w-full flex items-center justify-between px-3 py-2 text-left font-space text-[12px] font-semibold uppercase tracking-wider border transition-colors ${
                          isChecked
                            ? 'bg-[#111111] text-white border-[#111111]'
                            : 'bg-[#F9FAFB] text-[#111111] border-[#E5E7EB] hover:border-[#111111]'
                        }`}
                      >
                        <span>
                          {brandName === 'ALL' ? 'ALL BRANDS' : brandName}{' '}
                          <span className="text-[10px] opacity-60 tabular-nums">
                            ({brandCount})
                          </span>
                        </span>
                        <span
                          className={`w-3.5 h-3.5 border flex items-center justify-center ${
                            isChecked
                              ? 'bg-primary-container border-primary-container'
                              : 'border-[#9CA3AF] bg-white'
                          }`}
                        >
                          {isChecked && <span className="w-1.5 h-1.5 bg-white block" />}
                        </span>
                      </button>
                    );
                  });
                })()}
              </div>
              )}
            </div>

            {/* Filter Group 2: Transmission / Architecture */}
            <div className="border-t border-[#E5E7EB] pt-5">
              <p className="font-space font-bold text-[11px] tracking-[0.14em] text-[#6B7280] uppercase mb-2.5">
                TRANSMISSION / TYPE
              </p>
              <div className="space-y-1.5">
                {[
                  { value: 'ALL', label: 'ALL ARCHITECTURES' },
                  { value: 'Manual Transmission', label: '6-SPEED MANUAL TRANSMISSION' },
                  { value: 'Semi-Auto Underbone', label: 'SEMI-AUTO UNDERBONE' },
                  { value: 'Automatic Scooter', label: 'CVT AUTOMATIC SCOOTER' },
                  { value: 'Automatic / CVT Car', label: 'AUTOMATIC / CVT SEDAN & HATCH' },
                  { value: '4x4 Off-Road / AT', label: '4X4 OFF-ROAD SUV & PICKUP' },
                ].map((trans) => {
                  const isChecked = selectedTransmissionFilter === trans.value;
                  return (
                    <button
                      key={trans.value}
                      type="button"
                      onClick={() => setSelectedTransmissionFilter(trans.value)}
                      className={`w-full flex items-center justify-between px-3 py-2 text-left font-space text-[11px] font-bold uppercase tracking-wider border transition-colors ${
                        isChecked
                          ? 'bg-primary-container text-white border-primary-container'
                          : 'bg-[#F9FAFB] text-[#111111] border-[#E5E7EB] hover:border-[#111111]'
                      }`}
                    >
                      <span>{trans.label}</span>
                      <span className="text-[10px]">●</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mobile Drawer Sticky Apply Button */}
            <div className="lg:hidden sticky bottom-0 pt-3 pb-1 bg-[#FFFFFF] border-t border-[#E5E7EB]">
              <button
                type="button"
                onClick={() => setIsMobileFilterOpen(false)}
                className="w-full py-3 bg-[#111111] hover:bg-primary-container text-white font-space text-[11px] font-extrabold uppercase tracking-widest transition-colors"
              >
                SHOW {filteredCatalogProducts.length} MATCHING UNITS
              </button>
            </div>
          </aside>

          {/* RIGHT 3-COLUMN STUDIO PRODUCT CATALOG GRID */}
          <div className="lg:col-span-9">
            {/* Dedicated All Products Search Bar + Left Filter Trigger (Mobile) + Sort Icon Dropdown */}
            <div className="mb-3.5 sm:mb-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsMobileFilterOpen(true)}
                aria-label="Open Filter Telemetry sidebar"
                title="Filter Telemetry"
                className={`lg:hidden h-[46px] w-[46px] shrink-0 flex items-center justify-center border transition-colors cursor-pointer ${
                  activeCatalogCategory !== 'all' ||
                  selectedBrandFilter !== 'ALL' ||
                  selectedTransmissionFilter !== 'ALL'
                    ? 'bg-primary-container text-white border-primary-container'
                    : 'bg-[#FFFFFF] text-[#111111] border-[#D4D4D8] hover:border-[#111111]'
                }`}
              >
                <span className="material-symbols-outlined text-[20px]">tune</span>
              </button>

            <form
              className="flex-1 min-w-0"
              onSubmit={(e) => {
                e.preventDefault();
                void logCommittedSearch(
                  searchQuery,
                  rankedSearchResults ? rankedSearchResults.length : filteredCatalogProducts.length
                );
                setIsSearchDropdownOpen(false);
              }}
              role="search"
            >
              <div className="relative w-full" ref={desktopSearchRef}>
                <label htmlFor="all-products-search" className="sr-only">
                  Search motorcycles, cars, brands, or SKU
                </label>
                <input
                  id="all-products-search"
                  className="w-full h-[46px] bg-[#FFFFFF] text-[#111111] placeholder-[#6B7280] text-[14px] font-hanken pl-4 pr-24 rounded-none border border-[#D4D4D8] focus:outline-none focus:border-[#111111] transition-all"
                  placeholder="Search motorcycles, cars, brand, or model..."
                  type="text"
                  value={searchQuery}
                  onFocus={() => setIsSearchDropdownOpen(true)}
                  onClick={() => setIsSearchDropdownOpen(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setIsSearchDropdownOpen(true);
                  }}
                  autoComplete="off"
                />
                {searchQuery.trim() !== '' && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-12 top-0 h-[46px] w-9 text-[#9CA3AF] hover:text-[#111111] flex items-center justify-center transition-colors cursor-pointer"
                    aria-label="Clear search text"
                  >
                    <span className="material-symbols-outlined text-[18px]">close</span>
                  </button>
                )}
                <button
                  aria-label="Search products"
                  className="absolute right-0 top-0 h-[46px] w-[48px] bg-[#111111] hover:bg-primary-container text-white flex items-center justify-center transition-colors duration-150 cursor-pointer"
                  type="submit"
                >
                  <span className="material-symbols-outlined text-[20px]">search</span>
                </button>

                <SearchDropdown
                  isOpen={isSearchDropdownOpen}
                  onClose={() => setIsSearchDropdownOpen(false)}
                  searchQuery={searchQuery}
                  setSearchQuery={setSearchQuery}
                  products={dbProducts}
                  rankedResults={rankedSearchResults}
                  isSearching={isSearchingApi}
                  trendingTerms={trendingSearches}
                  recentSearches={recentSearches}
                  savedSearches={savedSearches}
                  favoriteIds={wishlistedIds}
                  isAuthenticated={Boolean(currentUser)}
                  brandLogos={MOTO_BRAND_LOGOS}
                  onSelectProduct={(prod: SearchProductItem) => {
                    if (searchQuery.trim().length >= 2) {
                      void logCommittedSearch(
                        searchQuery,
                        rankedSearchResults ? rankedSearchResults.length : 1,
                        prod.id
                      );
                    }
                    const found = dbProducts.find((p) => p.id === prod.id);
                    if (found) openProductPreviewModal(found);
                  }}
                  onSelectCategory={(cat) => navigateToProductsPage(cat)}
                  onSelectBrand={(brandName) => navigateToProductsWithBrand(brandName)}
                  onSelectPopularSearch={(term) => {
                    setSearchQuery(term);
                    void logCommittedSearch(term, dbProducts.length);
                    setIsSearchDropdownOpen(false);
                  }}
                  onSelectSavedSearch={handleRunSavedSearch}
                  onRemoveRecentSearch={handleRemoveRecentSearch}
                  onClearRecentSearches={handleClearRecentSearches}
                  onSaveCurrentSearch={handleSaveCurrentSearch}
                  onDeleteSavedSearch={handleDeleteSavedSearch}
                  onSelectSale={() => navigateToHomePage(5, 'SALE')}
                  onViewAllResults={() => {
                    void logCommittedSearch(
                      searchQuery,
                      rankedSearchResults ? rankedSearchResults.length : filteredCatalogProducts.length
                    );
                    setIsSearchDropdownOpen(false);
                  }}
                />
              </div>
            </form>

            {/* Sort Icon Dropdown Next to Search Bar */}
            <div ref={catalogSortMenuRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setIsCatalogSortMenuOpen((prev) => !prev)}
                aria-label="Sort products"
                aria-expanded={isCatalogSortMenuOpen}
                aria-haspopup="menu"
                title="Sort Inventory"
                className={`h-[46px] w-[46px] flex items-center justify-center border transition-colors cursor-pointer ${
                  isCatalogSortMenuOpen || catalogSortBy !== 'newest'
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-[#FFFFFF] text-[#111111] border-[#D4D4D8] hover:border-[#111111]'
                }`}
              >
                <span className="material-symbols-outlined text-[20px]">swap_vert</span>
              </button>

              {isCatalogSortMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-1.5 w-56 bg-[#FFFFFF] border-2 border-[#111111] shadow-[6px_6px_0px_#111111] z-40 py-1"
                >
                  <div className="px-3.5 py-2 border-b border-[#E5E7EB] font-space text-[9.5px] font-extrabold uppercase tracking-widest text-[#71717A]">
                    SORT INVENTORY BY
                  </div>
                  {(
                    [
                      { value: 'newest', label: 'NEWEST FIRST' },
                      { value: 'oldest', label: 'OLDEST FIRST' },
                      { value: 'price-asc', label: 'PRICE: LOW TO HIGH (₱)' },
                      { value: 'price-desc', label: 'PRICE: HIGH TO LOW (₱)' },
                      { value: 'name-asc', label: 'NAME: A → Z' },
                      { value: 'name-desc', label: 'NAME: Z → A' },
                    ] as const
                  ).map((opt) => {
                    const isSelected = catalogSortBy === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="menuitemradio"
                        aria-checked={isSelected}
                        onClick={() => {
                          setCatalogSortBy(opt.value);
                          setIsCatalogSortMenuOpen(false);
                        }}
                        className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 font-space text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#111111] text-white'
                            : 'text-[#111111] hover:bg-[#F4F4F5]'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {isSelected && (
                          <span className="material-symbols-outlined text-[15px] text-primary-container">
                            check
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            </div>

            {/* Active Filter Status Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FFFFFF] border border-[#E5E7EB] px-3.5 sm:px-5 py-2.5 sm:py-3 mb-4 sm:mb-5">
              <div className="flex flex-wrap items-center gap-2">
                {isLoadingProducts ? (
                  <div className="h-4 w-56 skeleton-light" aria-label="Loading inventory count" />
                ) : (
                <span className="font-space font-extrabold text-[11px] sm:text-[12px] uppercase tracking-wider text-[#111111] tabular-nums">
                  SHOWING {filteredCatalogProducts.length} OF {dbProducts.length} HOMOLOGATED
                  ITEMS
                </span>
                )}
                {selectedBrandFilter !== 'ALL' && (
                  <span className="bg-[#111111] text-white font-space text-[10px] font-bold px-2.5 py-1 uppercase tracking-wider">
                    BRAND: {selectedBrandFilter}
                  </span>
                )}
                {selectedTransmissionFilter !== 'ALL' && (
                  <span className="bg-primary-container text-white font-space text-[10px] font-bold px-2.5 py-1 uppercase tracking-wider">
                    {selectedTransmissionFilter}
                  </span>
                )}
              </div>
            </div>

            {isLoadingProducts ? (
              <CatalogProductGridSkeleton count={6} />
            ) : filteredCatalogProducts.length === 0 ? (
              <div className="bg-[#FFFFFF] border border-[#E5E7EB] p-12 text-center">
                <p className="font-anton text-[28px] text-[#111111] uppercase tracking-wide">
                  NO MATCHING VEHICLES FOUND
                </p>
                <p className="font-hanken text-[14px] text-[#6B7280] mt-2">
                  Try clearing your brand, category, or search filters to view all {siteProfile.siteName} inventory units.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveCatalogCategory('all');
                    setSelectedBrandFilter('ALL');
                    setSelectedTransmissionFilter('ALL');
                    setSearchQuery('');
                  }}
                  className="mt-5 px-6 py-2.5 bg-[#111111] hover:bg-primary-container text-white font-anton text-[15px] tracking-wider uppercase transition-colors"
                >
                  SHOW ALL VEHICLES
                </button>
              </div>
            ) : (() => {
              const totalFiltered = filteredCatalogProducts.length;
              const totalPages = Math.max(1, Math.ceil(totalFiltered / CATALOG_PAGE_SIZE));
              const safePage = Math.min(catalogPage, totalPages);
              const isPagedJump = safePage > 1;
              const startIdx = isPagedJump ? (safePage - 1) * CATALOG_PAGE_SIZE : 0;
              const endIdx = isPagedJump
                ? Math.min(totalFiltered, safePage * CATALOG_PAGE_SIZE)
                : Math.min(totalFiltered, catalogVisibleCount);
              const visibleProducts = filteredCatalogProducts.slice(startIdx, endIdx);
              const remainingCount = Math.max(0, totalFiltered - endIdx);
              const progressPct =
                totalFiltered > 0 ? Math.min(100, Math.round((endIdx / totalFiltered) * 100)) : 100;

              const handleJumpCatalogPage = (nextPage: number) => {
                const clamped = Math.max(1, Math.min(totalPages, nextPage));
                setCatalogPage(clamped);
                setCatalogVisibleCount(CATALOG_PAGE_SIZE);
                document
                  .getElementById('products-catalog')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              };

              return (
              <>
              <div className="grid grid-cols-2 xl:grid-cols-3 gap-2.5 sm:gap-5">
                {visibleProducts.map((product) => {
                  const isWishlisted = wishlistedIds.includes(product.id);
                  const cardSummary =
                    product.description?.trim() ||
                    [product.brand, product.engineSpec, product.powerSpec].filter(Boolean).join(' • ');
                  return (
                    <article
                      key={product.id}
                      className="bg-[#FFFFFF] rounded-none p-2 sm:p-3 border border-[#ECEEF2] shadow-[0_8px_24px_rgba(15,23,42,0.07)] hover:shadow-[0_14px_32px_rgba(15,23,42,0.12)] hover:-translate-y-0.5 transition-all duration-300 flex flex-col group"
                    >
                      {/* Inset Vehicle Photo Frame with Floating Badge & Circular Heart */}
                      <div className="relative aspect-[1/0.94] w-full rounded-none bg-[#F4F5F7] overflow-hidden">
                        <button
                          type="button"
                          onClick={() => openProductPreviewModal(product)}
                          className="w-full h-full block focus:outline-none cursor-pointer"
                        >
                          <img
                            src={product.image}
                            alt={`${product.brand} ${product.name}`}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                          />
                        </button>

                        {product.categoryBadge && (
                          <span
                            title={product.categoryBadge}
                            className="pointer-events-none absolute top-2 left-2 sm:top-3 sm:left-3 max-w-[calc(100%-44px)] sm:max-w-[calc(100%-64px)] z-10 rounded-full bg-[#111111]/75 backdrop-blur-sm text-white font-space text-[7.5px] sm:text-[9px] font-bold px-2 py-0.5 sm:px-2.5 sm:py-1 tracking-[0.08em] sm:tracking-[0.12em] uppercase truncate shadow-sm"
                          >
                            {product.categoryBadge}
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleWishlistMotor(product.id);
                          }}
                          aria-label={`Save ${product.brand} ${product.name} to favorites`}
                          title={`${product.favoriteCount ?? 0} total heart(s)`}
                          className={`absolute top-2 right-2 sm:top-3 sm:right-3 z-10 h-7 sm:h-9 px-2 sm:px-2.5 rounded-full backdrop-blur-md flex items-center justify-center gap-1 transition-all cursor-pointer ${
                            isWishlisted
                              ? 'bg-white/95 text-primary-container shadow-sm'
                              : 'bg-black/35 hover:bg-black/55 text-white'
                          }`}
                        >
                          <span
                            className={
                              isWishlisted
                                ? 'material-symbols-filled text-[15px] sm:text-[18px] text-primary-container'
                                : 'material-symbols-outlined text-[15px] sm:text-[18px]'
                            }
                          >
                            {isWishlisted ? 'favorite' : 'favorite_border'}
                          </span>
                          <span className="font-space text-[10px] sm:text-[11px] font-bold tabular-nums leading-none">
                            {product.favoriteCount ?? 0}
                          </span>
                        </button>
                      </div>

                      {/* Clean Card Content: Title, 2-Line Description & Bold Price (No Buy Button) */}
                      <div
                        onClick={() => openProductPreviewModal(product)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            openProductPreviewModal(product);
                          }
                        }}
                        className="px-1.5 sm:px-2.5 pt-2.5 sm:pt-4 pb-1.5 sm:pb-2 flex-1 flex flex-col justify-between cursor-pointer"
                      >
                        <div>
                          <h3 className="font-hanken text-[13px] sm:text-[17px] font-bold text-[#111111] leading-[1.25] line-clamp-1 group-hover:text-primary-container transition-colors">
                            {product.name}
                          </h3>
                          <p className="font-hanken text-[11px] sm:text-[13px] text-[#71717A] leading-[1.4] mt-1 sm:mt-1.5 line-clamp-2">
                            {cardSummary}
                          </p>
                        </div>

                        <div className="mt-2.5 sm:mt-4">
                          {product.activeSale ? (
                            <>
                              <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap mb-1">
                                <span className="rounded-full px-1.5 sm:px-2 py-0.5 bg-primary-container text-white font-space text-[8px] sm:text-[9px] font-extrabold uppercase tracking-wider">
                                  {product.activeSale.badgeText} • {product.activeSale.discountLabel}
                                </span>
                                <span className="font-space text-[10px] sm:text-[11px] font-bold text-[#9CA3AF] line-through tabular-nums">
                                  {product.originalPrice || product.price}
                                </span>
                              </div>
                              <span className="font-space font-extrabold text-[14px] sm:text-[18px] text-primary-container tabular-nums block leading-none">
                                {product.price}
                              </span>
                            </>
                          ) : (
                            <span className="font-space font-bold text-[14px] sm:text-[18px] text-[#111111] tabular-nums block leading-none">
                              {product.price}
                            </span>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Hybrid Pagination Footer: Progress Bar + Show More + Numbered Page Jumper */}
              {totalFiltered > CATALOG_PAGE_SIZE && (
                <div className="mt-7 sm:mt-9 pt-6 border-t border-[#E5E7EB] flex flex-col items-center gap-4">
                  {/* Progress Counter & Bar */}
                  <div className="flex flex-col items-center gap-2 w-full max-w-xs">
                    <span className="font-space text-[10.5px] sm:text-[11px] font-bold uppercase tracking-wider text-[#52525B] tabular-nums">
                      {isPagedJump
                        ? `SHOWING ${startIdx + 1}–${endIdx} OF ${totalFiltered} VEHICLES`
                        : `SHOWING ${endIdx} OF ${totalFiltered} VEHICLES`}
                    </span>
                    <div className="w-full h-1.5 bg-[#E5E7EB] overflow-hidden">
                      <div
                        className="h-full bg-primary-container transition-all duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Primary Show More Button (or Collapse Back to Top) */}
                  {!isPagedJump && remainingCount > 0 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setCatalogVisibleCount((prev) =>
                          Math.min(totalFiltered, prev + CATALOG_PAGE_SIZE)
                        )
                      }
                      className="min-w-[230px] px-6 py-3 bg-[#111111] hover:bg-primary-container text-white font-space text-[11px] sm:text-[12px] font-extrabold uppercase tracking-[0.14em] transition-colors cursor-pointer flex items-center justify-center gap-2 moto-btn-tactile"
                    >
                      <span>
                        SHOW MORE (+{Math.min(CATALOG_PAGE_SIZE, remainingCount)})
                      </span>
                      <span className="material-symbols-outlined text-[17px]">expand_more</span>
                    </button>
                  ) : !isPagedJump && endIdx > CATALOG_PAGE_SIZE ? (
                    <button
                      type="button"
                      onClick={() => {
                        setCatalogVisibleCount(CATALOG_PAGE_SIZE);
                        document
                          .getElementById('products-catalog')
                          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                      className="px-5 py-2.5 bg-white hover:bg-[#111111] text-[#111111] hover:text-white border border-[#111111] font-space text-[10.5px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                      <span className="material-symbols-outlined text-[16px]">expand_less</span>
                      <span>SHOW LESS</span>
                    </button>
                  ) : null}

                  {/* Compact Numbered Page Jumper */}
                  {totalPages > 1 && (
                    <nav
                      aria-label="Catalog pagination"
                      className="flex items-center justify-center gap-1.5 flex-wrap"
                    >
                      <button
                        type="button"
                        disabled={safePage <= 1}
                        onClick={() => handleJumpCatalogPage(safePage - 1)}
                        aria-label="Previous page"
                        className="w-9 h-9 bg-white hover:bg-[#111111] hover:text-white disabled:opacity-35 disabled:cursor-not-allowed border border-[#D4D4D8] text-[#111111] flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[18px]">chevron_left</span>
                      </button>

                      {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => {
                        const isCurrentPage =
                          isPagedJump
                            ? pageNum === safePage
                            : pageNum === 1 && endIdx <= CATALOG_PAGE_SIZE;
                        return (
                          <button
                            key={pageNum}
                            type="button"
                            onClick={() => handleJumpCatalogPage(pageNum)}
                            aria-current={isCurrentPage ? 'page' : undefined}
                            className={`min-w-[36px] h-9 px-2.5 font-space text-[11px] font-extrabold border transition-colors cursor-pointer tabular-nums ${
                              isCurrentPage
                                ? 'bg-primary-container text-white border-primary-container'
                                : 'bg-white hover:bg-[#111111] hover:text-white text-[#111111] border-[#D4D4D8]'
                            }`}
                          >
                            {pageNum}
                          </button>
                        );
                      })}

                      <button
                        type="button"
                        disabled={safePage >= totalPages}
                        onClick={() => handleJumpCatalogPage(safePage + 1)}
                        aria-label="Next page"
                        className="w-9 h-9 bg-white hover:bg-[#111111] hover:text-white disabled:opacity-35 disabled:cursor-not-allowed border border-[#D4D4D8] text-[#111111] flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[18px]">chevron_right</span>
                      </button>
                    </nav>
                  )}
                </div>
              )}
              </>
              );
            })()}
          </div>
        </div>
      </section>
      ) : activePage === 'product-detail' ? (
        (() => {
          if (isLoadingProducts || isLoadingVehicleDetail) {
            return <VehicleDetailPageSkeleton />;
          }
          const rawDetailHash = window.location.hash;
          const hashVehicleId = rawDetailHash.toLowerCase().startsWith('#vehicle/')
            ? decodeURIComponent(rawDetailHash.slice('#vehicle/'.length))
            : null;
          const detailVehicle =
            selectedMotor ||
            (hashVehicleId
              ? dbProducts.find((p) => p.id === hashVehicleId) || null
              : dbProducts[0] || null);
          if (!detailVehicle) {
            return (
              <section className="w-full bg-[#FFFFFF] py-16 px-4 sm:px-6 md:px-10">
                <div className="max-w-[1440px] mx-auto bg-[#FAFAFA] border border-dashed border-[#D4D4D8] py-14 px-6 flex flex-col items-center justify-center text-center">
                  <span className="material-symbols-outlined text-[40px] text-[#A1A1AA] mb-2">
                    directions_car
                  </span>
                  <h1 className="font-anton text-[26px] uppercase text-[#111111]">
                    VEHICLE NOT FOUND
                  </h1>
                  <p className="font-hanken text-[13px] text-[#6B7280] mt-1.5">
                    This vehicle may have been removed or sold.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigateToHomePage(undefined, 'Home')}
                    className="mt-4 px-5 py-2.5 bg-[#111111] hover:bg-primary-container text-white font-space text-[11px] font-extrabold uppercase tracking-wider transition-colors"
                  >
                    ← BACK TO HOME
                  </button>
                </div>
              </section>
            );
          }

          const pageGallery = Array.from(
            new Set([detailVehicle.image, ...(detailVehicle.galleryImages || [])].filter(Boolean))
          );
          const hasGallery = pageGallery.length > 1;
          const safeGalleryIdx =
            pageGallery.length > 0 ? modalPerspectiveIdx % pageGallery.length : 0;
          const activeGallerySrc =
            pageGallery[safeGalleryIdx] || pageGallery[0] || detailVehicle.image;
          const isWishlisted = wishlistedIds.includes(detailVehicle.id);
          const isCarUnit = detailVehicle.categoryKey === 'cars';
          const normalizeToken = (val?: string) => (val || '').trim().toLowerCase();
          const extractTypeKeywords = (val?: string) =>
            new Set(
              normalizeToken(val)
                .split(/[^a-z0-9]+/)
                .filter((token) => token.length >= 2)
            );
          const targetBrand = normalizeToken(detailVehicle.brand);
          const targetBadge = normalizeToken(detailVehicle.categoryBadge);
          const targetTypeTokens = extractTypeKeywords(
            `${detailVehicle.categoryBadge} ${detailVehicle.transmissionType}`
          );
          const targetPrice = Math.max(detailVehicle.numericPrice || 0, 1);

          const scoredRelatedCandidates = dbProducts
            .filter(
              (p) =>
                p.id !== detailVehicle.id &&
                (isCarUnit ? p.categoryKey === 'cars' : p.categoryKey !== 'cars')
            )
            .map((p) => {
              let similarityScore = 0;
              const sameBrand = Boolean(targetBrand && normalizeToken(p.brand) === targetBrand);
              const sameCategoryKey = p.categoryKey === detailVehicle.categoryKey;
              const sameCategoryBadge = Boolean(
                targetBadge && normalizeToken(p.categoryBadge) === targetBadge
              );
              const sameTransmission = p.transmissionType === detailVehicle.transmissionType;

              if (sameBrand) similarityScore += 50;
              if (sameCategoryKey) similarityScore += 35;
              if (sameCategoryBadge) similarityScore += 30;
              if (sameTransmission) similarityScore += 20;

              const candidateTokens = extractTypeKeywords(
                `${p.categoryBadge} ${p.transmissionType}`
              );
              let sharedTokenCount = 0;
              targetTypeTokens.forEach((token) => {
                if (candidateTokens.has(token)) sharedTokenCount += 1;
              });
              if (sharedTokenCount > 0) {
                similarityScore += Math.min(sharedTokenCount * 5, 15);
              }

              const priceRatioDiff = Math.abs((p.numericPrice || 0) - targetPrice) / targetPrice;
              const priceClosenessBonus = Math.max(0, 10 - priceRatioDiff * 10);

              return {
                unit: p,
                score: similarityScore + priceClosenessBonus,
                hasDirectMatch: sameBrand || sameCategoryKey || sameCategoryBadge || sameTransmission,
              };
            })
            .sort((a, b) => b.score - a.score);

          const relatedUnits = scoredRelatedCandidates.slice(0, 4).map((entry) => entry.unit);
          const hasDirectSimilarMatches = scoredRelatedCandidates
            .slice(0, 4)
            .some((entry) => entry.hasDirectMatch);

          return (
            <section
              key={detailVehicle.id}
              aria-labelledby="vehicle-detail-page-title"
              className="w-full bg-[#FFFFFF] text-[#111111] border-b border-[#E5E7EB]"
            >
              {/* Top Breadcrumb & Back Bar */}
              <div className="w-full bg-[#FAFAFA] border-b border-[#E5E7EB] detail-bar-enter">
                <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 md:px-10 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 font-space text-[10px] sm:text-[11px] font-bold tracking-[0.12em] uppercase min-w-0">
                    <button
                      type="button"
                      onClick={() => {
                        if (previousPageBeforeDetail === 'products') {
                          navigateToProductsPage(isCarUnit ? 'cars' : 'motors');
                        } else if (previousPageBeforeDetail === 'favorites') {
                          navigateToFavoritesPage();
                        } else if (previousPageBeforeDetail === 'reviews') {
                          navigateToReviewsPage();
                        } else {
                          navigateToHomePage(undefined, 'Home');
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#111111] hover:bg-primary-container text-white transition-colors shrink-0"
                    >
                      <span className="material-symbols-outlined text-[14px]">arrow_back</span>
                      <span>
                        {previousPageBeforeDetail === 'products'
                          ? 'BACK TO PRODUCTS'
                          : previousPageBeforeDetail === 'favorites'
                            ? 'BACK TO FAVORITES'
                            : previousPageBeforeDetail === 'reviews'
                              ? 'BACK TO REVIEWS'
                              : 'BACK TO HOME'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateToHomePage(undefined, 'Home')}
                      className="hidden sm:inline text-[#6B7280] hover:text-[#111111] transition-colors"
                    >
                      HOME
                    </button>
                    <span className="hidden sm:inline text-[#D4D4D8]">/</span>
                    <button
                      type="button"
                      onClick={() => navigateToProductsPage(isCarUnit ? 'cars' : 'motors')}
                      className="hidden sm:inline text-[#6B7280] hover:text-[#111111] transition-colors"
                    >
                      {isCarUnit ? 'CARS & 4X4' : 'MOTORS'}
                    </button>
                    <span className="hidden sm:inline text-[#D4D4D8]">/</span>
                    <span className="text-primary-container truncate max-w-[200px] sm:max-w-[340px]">
                      {detailVehicle.name}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="hidden md:inline-block font-space text-[10px] font-bold text-[#52525B] bg-white border border-[#D4D4D8] px-2.5 py-1 tabular-nums">
                      SKU: {detailVehicle.sku}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleWishlistMotor(detailVehicle.id)}
                      aria-label={`Save ${detailVehicle.name} to favorites`}
                      className={`hidden lg:flex h-8 px-3 border font-space text-[10px] font-bold uppercase tracking-wider transition-colors items-center gap-1.5 ${
                        isWishlisted
                          ? 'bg-red-50 border-primary-container text-primary-container'
                          : 'bg-[#FFFFFF] hover:bg-[#F4F4F5] border-[#D4D4D8] text-[#111111]'
                      }`}
                    >
                      <span
                        className={
                          isWishlisted
                            ? 'material-symbols-filled text-[16px] text-primary-container'
                            : 'material-symbols-outlined text-[16px]'
                        }
                      >
                        {isWishlisted ? 'favorite' : 'favorite_border'}
                      </span>
                      <span>{isWishlisted ? 'SAVED' : 'SAVE'}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Main 2-Column Full Vehicle Detail Layout */}
              <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 md:px-10 py-6 sm:py-8 lg:py-10">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
                  {/* LEFT COLUMN (6 Cols): Large Photo Gallery + Thumbnails + Showroom Selector */}
                  <div className="lg:col-span-6 space-y-4 lg:sticky lg:top-[110px]">
                    <div className="relative aspect-square max-h-[600px] w-full bg-[#111111] border border-[#E5E7EB] overflow-hidden flex items-center justify-center detail-gallery-enter">
                      <img
                        key={activeGallerySrc}
                        src={activeGallerySrc}
                        alt={detailVehicle.name}
                        className="relative z-10 w-full h-full object-contain object-center detail-photo-swap"
                      />

                      {/* Top Badges & Mobile Heart Overlay */}
                      <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between gap-2 pointer-events-none">
                        <span className="bg-primary-container text-white font-space text-[10px] font-extrabold px-2.5 py-1 tracking-[0.14em] uppercase shadow-sm">
                          {detailVehicle.categoryBadge}
                        </span>
                        <div className="flex items-center gap-2 pointer-events-auto">
                          {hasGallery && (
                            <span className="bg-[#111111]/90 text-white font-space text-[10px] font-bold px-2.5 py-1 tabular-nums pointer-events-none">
                              {safeGalleryIdx + 1} / {pageGallery.length} PHOTOS
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => toggleWishlistMotor(detailVehicle.id)}
                            aria-label={`Save ${detailVehicle.name} to favorites`}
                            className={`lg:hidden w-9 h-9 rounded-full backdrop-blur-md flex items-center justify-center transition-all cursor-pointer ${
                              isWishlisted
                                ? 'bg-white/95 text-primary-container shadow-sm'
                                : 'bg-black/35 hover:bg-black/55 text-white'
                            }`}
                          >
                            <span
                              className={
                                isWishlisted
                                  ? 'material-symbols-filled text-[20px] text-primary-container'
                                  : 'material-symbols-outlined text-[20px]'
                              }
                            >
                              {isWishlisted ? 'favorite' : 'favorite_border'}
                            </span>
                          </button>
                        </div>
                      </div>

                      {/* Prev / Next Gallery Arrows */}
                      {hasGallery && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setModalPerspectiveIdx(
                                (safeGalleryIdx - 1 + pageGallery.length) % pageGallery.length
                              )
                            }
                            aria-label="Previous vehicle photo"
                            className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 bg-[#111111]/80 hover:bg-primary-container text-white flex items-center justify-center transition-colors"
                          >
                            <span className="material-symbols-outlined text-[20px]">chevron_left</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setModalPerspectiveIdx((safeGalleryIdx + 1) % pageGallery.length)
                            }
                            aria-label="Next vehicle photo"
                            className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 bg-[#111111]/80 hover:bg-primary-container text-white flex items-center justify-center transition-colors"
                          >
                            <span className="material-symbols-outlined text-[20px]">chevron_right</span>
                          </button>
                        </>
                      )}

                      {/* Bottom Dealership Verification Strip */}
                      <div className="absolute bottom-0 inset-x-0 z-20 bg-gradient-to-t from-black/85 via-black/55 to-transparent px-4 pt-6 pb-2.5 flex items-center justify-between gap-2 text-[9px] font-space font-bold tracking-[0.12em] uppercase">
                        <span className="text-emerald-400 flex items-center gap-1">
                          <span className="material-symbols-outlined text-[13px]">verified</span>
                          INSPECTED DEALERSHIP UNIT
                        </span>
                        <span className="text-white/90 hidden sm:inline">COMPLETE OR/CR PAPERS</span>
                      </div>
                    </div>

                    {/* Horizontal Thumbnail Strip */}
                    {hasGallery && (
                      <div
                        style={{ '--detail-delay': '120ms' } as React.CSSProperties}
                        className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar detail-stagger-item"
                      >
                        {pageGallery.map((imgUrl, idx) => {
                          const isActiveThumb = safeGalleryIdx === idx;
                          return (
                            <button
                              key={`${imgUrl}-${idx}`}
                              type="button"
                              onClick={() => setModalPerspectiveIdx(idx)}
                              aria-label={`View photo ${idx + 1}`}
                              className={`relative w-20 h-14 shrink-0 bg-white border overflow-hidden transition-all ${
                                isActiveThumb
                                  ? 'border-2 border-primary-container ring-2 ring-primary-container/20 opacity-100'
                                  : 'border-[#D4D4D8] opacity-70 hover:opacity-100 hover:border-[#111111]'
                              }`}
                            >
                              <img
                                src={imgUrl}
                                alt={`${detailVehicle.name} view ${idx + 1}`}
                                className="w-full h-full object-cover"
                              />
                              <span className="absolute bottom-0.5 right-0.5 px-1 bg-[#111111]/85 text-white font-space text-[8px] font-bold tabular-nums">
                                {idx + 1}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* RIGHT COLUMN (6 Cols): Full Title, Price, CTAs, Full Description & Key Specs */}
                  <div className="lg:col-span-6 space-y-5">
                    <div
                      style={{ '--detail-delay': '50ms' } as React.CSSProperties}
                      className="detail-stagger-item"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-space text-[11px] font-extrabold tracking-[0.16em] text-primary-container uppercase">
                          {detailVehicle.brand} • {detailVehicle.transmissionType}
                        </span>
                        <span className="inline-flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 font-space text-[9.5px] font-bold text-emerald-700 uppercase tracking-wider">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                          READY FOR RELEASE
                        </span>
                      </div>

                      <h1
                        id="vehicle-detail-page-title"
                        className="font-anton text-[28px] sm:text-[36px] lg:text-[40px] uppercase tracking-[0.02em] leading-[1.03] text-[#111111] mt-1.5"
                      >
                        {detailVehicle.name}
                      </h1>

                      {(detailVehicle.createdAt || detailVehicle.updatedAt) && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-2 font-space text-[10px] text-[#52525B] uppercase tracking-wider">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-[#F4F4F5] border border-[#E5E7EB] font-bold text-[#111111] tabular-nums">
                            <span className="material-symbols-outlined text-[14px] text-primary-container">
                              schedule
                            </span>
                            UPLOADED:{' '}
                            {formatProductDateTime(
                              detailVehicle.createdAt || detailVehicle.updatedAt
                            )}
                          </span>
                          {detailVehicle.updatedAt &&
                            detailVehicle.createdAt &&
                            detailVehicle.updatedAt !== detailVehicle.createdAt && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-[#FAFAFA] border border-[#E5E7EB] text-[#71717A] tabular-nums">
                                UPDATED: {formatProductDateTime(detailVehicle.updatedAt)}
                              </span>
                            )}
                        </div>
                      )}
                    </div>

                    {/* Price & Papers Card */}
                    <div
                      style={{ '--detail-delay': '115ms' } as React.CSSProperties}
                      className="bg-[#FAFAFA] border border-[#E5E7EB] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 detail-stagger-item"
                    >
                      <div>
                        <span className="font-space text-[9.5px] font-bold tracking-[0.14em] text-[#6B7280] uppercase block">
                          {detailVehicle.activeSale ? 'PROMO SALE PRICE' : 'CASH / UNIT PRICE'}
                        </span>
                        {detailVehicle.activeSale ? (
                          <div className="mt-1 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="px-2 py-0.5 bg-primary-container text-white font-space text-[10px] font-extrabold uppercase tracking-wider">
                                {detailVehicle.activeSale.badgeText} • {detailVehicle.activeSale.discountLabel}
                              </span>
                              <span className="font-space text-[13px] font-bold text-[#71717A] line-through tabular-nums">
                                {detailVehicle.originalPrice || detailVehicle.price}
                              </span>
                            </div>
                            <span className="font-anton text-[32px] sm:text-[38px] text-primary-container leading-none tabular-nums block">
                              {detailVehicle.price}
                            </span>
                            <span className="font-space text-[10.5px] font-extrabold text-emerald-700 uppercase tracking-wider block">
                              YOU SAVE ₱{detailVehicle.activeSale.savingsAmount.toLocaleString('en-US')} (
                              {detailVehicle.activeSale.savingsPercent}% OFF)
                            </span>
                          </div>
                        ) : (
                          <span className="font-anton text-[32px] sm:text-[38px] text-[#111111] leading-none tabular-nums block mt-1">
                            {detailVehicle.price}
                          </span>
                        )}
                      </div>

                      <div className="bg-emerald-50 border border-emerald-200 px-3 py-2 self-start sm:self-center">
                        <span className="font-space text-[8.5px] font-bold tracking-[0.14em] text-emerald-800/80 uppercase block">
                          PAPERS &amp; STATUS
                        </span>
                        <span className="font-space text-[11px] font-extrabold text-emerald-700 uppercase tracking-wider mt-0.5 block">
                          ✓ {detailVehicle.monthlyPrice}
                        </span>
                      </div>
                    </div>

                    {/* Primary Action Buttons */}
                    <div
                      style={{ '--detail-delay': '175ms' } as React.CSSProperties}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 detail-stagger-item"
                    >
                      <button
                        type="button"
                        onClick={() => toggleWishlistMotor(detailVehicle.id)}
                        className={`sm:col-span-7 h-12 px-5 text-white font-anton text-[16px] sm:text-[18px] tracking-[0.06em] uppercase transition-colors flex items-center justify-center gap-2 shadow-sm moto-btn-tactile ${
                          isWishlisted
                            ? 'bg-[#111111] hover:bg-primary-container'
                            : 'bg-primary-container hover:bg-[#111111]'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[20px]">
                          {isWishlisted ? 'favorite' : 'favorite_border'}
                        </span>
                        <span>
                          {isWishlisted
                            ? `SAVED TO FAVORITES — ${detailVehicle.price}`
                            : `SAVE TO FAVORITES — ${detailVehicle.price}`}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowPromoModal(true)}
                        className="sm:col-span-5 h-12 px-4 bg-[#FFFFFF] hover:bg-[#111111] text-[#111111] hover:text-white border-2 border-[#111111] font-space text-[11px] font-extrabold uppercase tracking-[0.12em] transition-colors flex items-center justify-center gap-1.5 moto-btn-tactile cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[18px]">calendar_month</span>
                        <span>BOOK VIEWING</span>
                      </button>

                      <a
                        href={buildFacebookMessengerUrl(
                          siteProfile.facebookUrl,
                          `Hi ${siteProfile.siteName || 'JMC CarMoto'}! I'm inquiring from your website about the ${detailVehicle.brand} ${detailVehicle.name} (${detailVehicle.price}, SKU: ${detailVehicle.sku}). Is it still available?`
                        )}
                        target="_blank"
                        rel="noreferrer"
                        className="sm:col-span-12 h-11 px-4 bg-[#0084FF] hover:bg-[#006EDC] text-white font-space text-[11px] font-extrabold uppercase tracking-[0.14em] transition-colors flex items-center justify-center gap-2 moto-btn-tactile"
                      >
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                          <path d="M12 2C6.477 2 2 6.145 2 11.259c0 2.913 1.454 5.512 3.726 7.21V22l3.405-1.869c.909.252 1.871.388 2.869.388 5.523 0 10-4.145 10-9.259S17.523 2 12 2zm1.003 12.463-2.546-2.715-4.968 2.715 5.465-5.802 2.61 2.715 4.904-2.715-5.465 5.802z" />
                        </svg>
                        <span>INQUIRE ABOUT THIS UNIT ON MESSENGER</span>
                        <span className="material-symbols-outlined text-[16px]">north_east</span>
                      </a>
                    </div>

                    {/* Full Unit Details & Description Box */}
                    {detailVehicle.description?.trim() && (
                      <div
                        style={{ '--detail-delay': '230ms' } as React.CSSProperties}
                        className="bg-[#FAFAFA] border border-[#E5E7EB] p-4 detail-stagger-item"
                      >
                        <div className="flex items-center justify-between gap-2 mb-2 pb-1.5 border-b border-[#E5E7EB]">
                          <span className="font-space text-[10px] font-extrabold tracking-[0.15em] text-[#111111] uppercase flex items-center gap-1.5">
                            <span className="material-symbols-outlined text-[15px] text-primary-container">
                              article
                            </span>
                            UNIT DETAILS &amp; DESCRIPTION
                          </span>
                          <span className="font-space text-[9px] font-bold text-[#71717A] uppercase">
                            BUY • SELL • TRADE
                          </span>
                        </div>
                        <p className="font-hanken text-[14px] text-[#27272A] leading-relaxed whitespace-pre-line">
                          {detailVehicle.description}
                        </p>
                      </div>
                    )}

                    {/* Key Specifications Grid */}
                    <div
                      style={{ '--detail-delay': '275ms' } as React.CSSProperties}
                      className="detail-stagger-item"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-space text-[10px] font-extrabold tracking-[0.15em] text-[#52525B] uppercase">
                          KEY SPECIFICATIONS
                        </span>
                        <span className="font-space text-[9.5px] font-bold text-[#71717A] uppercase tabular-nums">
                          SKU: {detailVehicle.sku}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {detailVehicle.telemetrySpecs.map((spec, idx) => (
                          <div
                            key={`${spec.label}-${idx}`}
                            style={{ '--detail-delay': `${300 + Math.min(idx, 8) * 35}ms` } as React.CSSProperties}
                            className="bg-[#FAFAFA] border border-[#E5E7EB] px-3 py-2 flex flex-col justify-between detail-spec-card"
                          >
                            <span className="font-space text-[8.5px] font-bold tracking-[0.12em] text-[#6B7280] uppercase truncate">
                              {spec.label}
                            </span>
                            <strong className="font-space text-[11px] font-bold text-[#111111] mt-0.5 tabular-nums block leading-tight">
                              {spec.value}
                            </strong>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Related Vehicles Strip (Similar Brand & Type) */}
                {relatedUnits.length > 0 && (
                  <div
                    style={{ '--detail-delay': '340ms' } as React.CSSProperties}
                    className="mt-12 pt-8 border-t border-[#E5E7EB] detail-stagger-item"
                  >
                    <div className="flex items-end justify-between gap-3 mb-5">
                      <div>
                        <h2 className="font-anton text-[22px] sm:text-[26px] uppercase tracking-wide text-[#111111] leading-none">
                          {hasDirectSimilarMatches ? 'SIMILAR' : 'MORE'}{' '}
                          {isCarUnit ? 'CARS & 4X4' : 'MOTORCYCLES'} IN SHOWROOM
                        </h2>
                        {hasDirectSimilarMatches && (
                          <p className="font-space text-[10px] sm:text-[11px] font-bold tracking-[0.12em] text-[#71717A] uppercase mt-1.5">
                            MATCHING {detailVehicle.brand}
                            {detailVehicle.categoryBadge ? ` • ${detailVehicle.categoryBadge}` : ''}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => navigateToProductsPage(isCarUnit ? 'cars' : 'motors')}
                        className="px-3.5 py-2 bg-[#111111] hover:bg-primary-container text-white font-space text-[10px] font-extrabold uppercase tracking-wider transition-colors shrink-0 moto-btn-tactile"
                      >
                        VIEW ALL →
                      </button>
                    </div>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-5">
                      {relatedUnits.map((unit, idx) => {
                        const isRelatedWishlisted = wishlistedIds.includes(unit.id);
                        const relatedSummary =
                          unit.description?.trim() ||
                          [unit.brand, unit.engineSpec, unit.powerSpec].filter(Boolean).join(' • ');
                        return (
                          <article
                            key={unit.id}
                            style={{ '--detail-delay': `${380 + idx * 65}ms` } as React.CSSProperties}
                            className="bg-[#FFFFFF] rounded-none p-2 sm:p-2.5 border border-[#ECEEF2] shadow-[0_8px_24px_rgba(15,23,42,0.07)] hover:shadow-[0_14px_32px_rgba(15,23,42,0.12)] hover:-translate-y-0.5 transition-all duration-300 flex flex-col group detail-stagger-item"
                          >
                            {/* Inset Vehicle Photo Frame with Floating Badge & Circular Heart */}
                            <div className="relative aspect-[1/0.94] w-full rounded-none bg-[#F4F5F7] overflow-hidden">
                              <button
                                type="button"
                                onClick={() => openProductPreviewModal(unit)}
                                className="w-full h-full block focus:outline-none cursor-pointer"
                              >
                                <img
                                  src={unit.image}
                                  alt={`${unit.brand} ${unit.name}`}
                                  loading="lazy"
                                  decoding="async"
                                  className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                                />
                              </button>

                              {unit.categoryBadge && (
                                <span
                                  title={unit.categoryBadge}
                                  className="pointer-events-none absolute top-2 left-2 sm:top-2.5 sm:left-2.5 max-w-[calc(100%-44px)] sm:max-w-[calc(100%-60px)] z-10 rounded-full bg-[#111111]/75 backdrop-blur-sm text-white font-space text-[7.5px] sm:text-[9px] font-bold px-2 py-0.5 sm:px-2.5 sm:py-1 uppercase tracking-wider truncate shadow-sm"
                                >
                                  {unit.categoryBadge}
                                </span>
                              )}

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleWishlistMotor(unit.id);
                                }}
                                aria-label={`Save ${unit.brand} ${unit.name} to favorites`}
                                title={`${unit.favoriteCount ?? 0} total heart(s)`}
                                className={`absolute top-2 right-2 sm:top-2.5 sm:right-2.5 z-10 h-7 sm:h-9 px-2 sm:px-2.5 rounded-full backdrop-blur-md flex items-center justify-center gap-1 transition-all cursor-pointer ${
                                  isRelatedWishlisted
                                    ? 'bg-white/95 text-primary-container shadow-sm'
                                    : 'bg-black/35 hover:bg-black/55 text-white'
                                }`}
                              >
                                <span
                                  className={
                                    isRelatedWishlisted
                                      ? 'material-symbols-filled text-[15px] sm:text-[18px] text-primary-container'
                                      : 'material-symbols-outlined text-[15px] sm:text-[18px]'
                                  }
                                >
                                  {isRelatedWishlisted ? 'favorite' : 'favorite_border'}
                                </span>
                                <span className="font-space text-[10px] sm:text-[11px] font-bold tabular-nums leading-none">
                                  {unit.favoriteCount ?? 0}
                                </span>
                              </button>
                            </div>

                            {/* Clean Card Content: Title, 2-Line Description & Bold Price */}
                            <div
                              onClick={() => openProductPreviewModal(unit)}
                              role="button"
                              tabIndex={0}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  openProductPreviewModal(unit);
                                }
                              }}
                              className="px-1.5 sm:px-2.5 pt-2.5 sm:pt-3.5 pb-1.5 sm:pb-2 flex flex-col flex-1 justify-between cursor-pointer"
                            >
                              <div>
                                <h3 className="font-hanken text-[13px] sm:text-[16px] font-bold text-[#111111] leading-[1.25] line-clamp-1 group-hover:text-primary-container transition-colors">
                                  {unit.name}
                                </h3>
                                <p className="font-hanken text-[11px] sm:text-[12.5px] text-[#71717A] leading-[1.4] mt-1 sm:mt-1.5 line-clamp-2">
                                  {relatedSummary}
                                </p>
                              </div>

                              {unit.activeSale ? (
                                <div className="mt-2.5 sm:mt-3.5">
                                  <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap">
                                    <span className="font-space text-[10px] sm:text-[11px] font-bold text-[#9CA3AF] line-through tabular-nums">
                                      {unit.originalPrice || unit.price}
                                    </span>
                                    <span className="rounded-full px-1.5 sm:px-2 py-0.5 bg-primary-container text-white font-space text-[8px] sm:text-[8.5px] font-extrabold uppercase tracking-wider">
                                      {unit.activeSale.badgeText} {unit.activeSale.discountLabel}
                                    </span>
                                  </div>
                                  <p className="font-space font-extrabold text-[14px] sm:text-[17px] text-primary-container mt-0.5 tabular-nums">
                                    {unit.price}
                                  </p>
                                </div>
                              ) : (
                                <p className="font-space font-bold text-[14px] sm:text-[17px] text-[#111111] mt-2.5 sm:mt-3.5 tabular-nums">
                                  {unit.price}
                                </p>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </section>
          );
        })()
      ) : activePage === 'about' ? (() => {
        const pillarLeft = ABOUT_PILLARS[0];
        const pillarCenter = ABOUT_PILLARS[1] ?? ABOUT_PILLARS[0];
        const pillarRight = ABOUT_PILLARS[2] ?? ABOUT_PILLARS[0];
        const topLeftStat = aboutSection.stats[1] ?? aboutSection.stats[0];
        const bottomRightStat = aboutSection.stats[2] ?? aboutSection.stats[0];
        const introSubtitle =
          siteProfile.aboutDescription?.trim() ||
          pillarLeft?.description ||
          aboutSection.ctaSubtitle;
        const telHref = siteProfile.contactPhone
          ? `tel:${siteProfile.contactPhone.replace(/[^+\d]/g, '')}`
          : undefined;
        const mailHref = siteProfile.contactEmail ? `mailto:${siteProfile.contactEmail}` : undefined;

        return (
          <div className="w-full carbon-speed-banner text-white border-b border-[#27272A]">
            {/* Top Breadcrumb & Quick Actions Bar */}
            <div className="w-full bg-[#0B0B0D]/95 border-b border-[#27272A]">
              <div className="w-full max-w-[1180px] mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 font-space text-[10px] sm:text-[11px] font-bold tracking-[0.14em] uppercase">
                  <button
                    type="button"
                    onClick={() => navigateToHomePage(undefined, 'Home')}
                    className="text-[#A1A1AA] hover:text-white transition-colors"
                  >
                    HOME SHOWROOM
                  </button>
                  <span className="text-[#52525B]">/</span>
                  <span className="text-primary-container">ABOUT US</span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      document.getElementById('about-reach-us')?.scrollIntoView({ behavior: 'smooth' })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-primary-container hover:bg-[#B91C1C] text-white font-space text-[10px] sm:text-[11px] font-bold uppercase tracking-wider transition-colors"
                  >
                    <span className="material-symbols-outlined text-[15px]">call</span>
                    <span>REACH US</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateToHomePage(undefined, 'Home')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/10 hover:bg-white hover:text-[#111111] text-white font-space text-[10px] sm:text-[11px] font-bold uppercase tracking-wider transition-colors"
                  >
                    <span className="material-symbols-outlined text-[15px]">arrow_back</span>
                    <span>BACK TO HOME</span>
                  </button>
                </div>
              </div>
            </div>

            {/* SECTION 1: Centered About Header + Signature 3-Column Bento Grid */}
            <section
              aria-label={`About ${siteProfile.siteName}`}
              className={`w-full py-12 sm:py-16 lg:py-20 overflow-hidden about-anim-section new-arrival-anim-section ${
                aboutPageHeroInView ? 'is-in-view' : ''
              }`}
            >
              <div className="w-full max-w-[1180px] mx-auto px-4 sm:px-6 lg:px-8">
                {/* Centered Hero Header + Quick Engagement Actions */}
                <div className="text-center max-w-[740px] mx-auto mb-10 sm:mb-12 about-anim-header">
                  <div className="inline-flex flex-wrap items-center justify-center gap-2 mb-4">
                    <span className="rounded-full bg-primary-container/15 border border-primary-container/40 text-primary-container font-space text-[10px] sm:text-[11px] font-bold px-3 py-1 uppercase tracking-[0.16em]">
                      {siteProfile.tagline || 'WE BUY • WE SELL • WE TRADE'}
                    </span>
                    {siteProfile.aboutBadge && (
                      <span className="font-space text-[10px] sm:text-[11px] font-semibold tracking-[0.14em] text-[#A1A1AA] uppercase">
                        {siteProfile.aboutBadge}
                      </span>
                    )}
                  </div>

                  <h1 className="font-space font-bold text-[36px] sm:text-[46px] lg:text-[54px] tracking-[-0.03em] text-white leading-[1.06]">
                    About {siteProfile.siteName}
                  </h1>
                  <p className="font-hanken text-[14.5px] sm:text-[16px] text-[#A1A1AA] leading-[1.65] mt-4">
                    {introSubtitle}
                  </p>

                  {/* Immediate Engagement Actions (Single Horizontal Row, Centered) */}
                  <div className="flex flex-nowrap sm:flex-wrap items-center justify-center gap-2 sm:gap-3 mt-6 overflow-x-auto no-scrollbar pb-1">
                    <button
                      type="button"
                      onClick={() => setShowPromoModal(true)}
                      className="inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-5 py-2.5 sm:py-3 rounded-[10px] sm:rounded-[12px] bg-primary-container hover:bg-[#B91C1C] text-white font-space text-[10.5px] sm:text-[12px] font-bold uppercase tracking-[0.08em] sm:tracking-[0.1em] transition-colors moto-btn-tactile whitespace-nowrap shrink-0"
                    >
                      <span className="material-symbols-outlined text-[15px] sm:text-[17px]">calendar_month</span>
                      <span>Book a Visit</span>
                    </button>
                    {telHref && (
                      <a
                        href={telHref}
                        className="inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-[10px] sm:rounded-[12px] bg-transparent hover:bg-white/10 text-[#D4D4D8] hover:text-white border border-white/15 font-space text-[10.5px] sm:text-[12px] font-bold tracking-[0.05em] transition-colors tabular-nums whitespace-nowrap shrink-0"
                      >
                        <span className="material-symbols-outlined text-[15px] sm:text-[17px] text-primary-container">
                          call
                        </span>
                        <span>{siteProfile.contactPhone}</span>
                      </a>
                    )}
                  </div>
                </div>

                {/* Responsive Bento Grid: Compact 2-Column Bento on Mobile/Tablet, Asymmetric 3-Column Bento on Desktop */}
                {ABOUT_PILLARS.length > 0 && (
                  <div className="grid grid-cols-2 lg:grid-cols-3 lg:grid-rows-[minmax(0,36fr)_minmax(0,28fr)_minmax(0,36fr)] gap-3 sm:gap-4 lg:gap-5 lg:h-[500px] xl:h-[530px]">
                    {/* Brand Logo Showcase (Top Banner on Mobile/Tablet, Full-Height Center on Desktop) */}
                    <div className="relative order-1 lg:order-none col-span-2 lg:col-span-1 lg:col-start-2 lg:row-start-1 lg:row-span-3 rounded-none overflow-hidden bg-gradient-to-b from-[#1E1E24] via-[#141418] to-[#0E0E11] border border-white/10 min-w-0 min-h-0 h-[155px] sm:h-[190px] lg:h-full flex items-center justify-center p-4 sm:p-6 lg:p-8 about-anim-center-pop">
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute w-[48%] lg:w-[78%] aspect-square rounded-full bg-primary-container/20 blur-3xl"
                      />
                      <img
                        src={siteProfile.logoUrl || '/uploads/jmc-carmoto-logo.png'}
                        alt={`${siteProfile.siteName} logo`}
                        loading="lazy"
                        decoding="async"
                        className="relative z-10 h-[112px] sm:h-[140px] w-auto lg:h-auto lg:w-[72%] lg:max-w-[290px] lg:max-h-[82%] object-contain drop-shadow-[0_18px_38px_rgba(0,0,0,0.65)] transition-transform duration-500 hover:scale-[1.04]"
                      />
                    </div>

                    {/* Dark Stat Card (Row 2 Left on Mobile/Tablet, Top-Left on Desktop) */}
                    {topLeftStat && (
                      <div className="order-2 lg:order-none col-span-1 lg:col-start-1 lg:row-start-1 lg:row-span-1 rounded-none bg-[#1A1A1F] border border-white/10 text-white p-4 sm:p-5 lg:p-6 flex flex-col justify-between min-h-[124px] lg:min-h-0 min-w-0 about-anim-left">
                        <span className="font-space font-bold text-[28px] sm:text-[36px] lg:text-[42px] leading-none tracking-[-0.03em] text-white tabular-nums">
                          {topLeftStat.value}
                        </span>
                        <p className="font-hanken text-[11.5px] sm:text-[13px] text-[#A1A1AA] leading-[1.4] mt-3 sm:mt-4 line-clamp-3 lg:line-clamp-2">
                          <span className="font-semibold text-white">{topLeftStat.label}</span>
                          {pillarCenter?.specValue ? ` — ${pillarCenter.specValue}` : ''}
                        </p>
                      </div>
                    )}

                    {/* Crimson Accent Stat Card (Row 2 Right on Mobile/Tablet, Bottom-Right on Desktop) */}
                    {bottomRightStat && (
                      <div className="order-3 lg:order-none col-span-1 lg:col-start-3 lg:row-start-3 lg:row-span-1 rounded-none bg-primary-container border border-white/15 text-white p-4 sm:p-5 lg:p-6 flex flex-col justify-between min-h-[124px] lg:min-h-0 min-w-0 about-anim-right">
                        <span className="font-space font-bold text-[28px] sm:text-[36px] lg:text-[42px] leading-none tracking-[-0.03em] text-white tabular-nums">
                          {bottomRightStat.value}
                        </span>
                        <p className="font-hanken text-[11.5px] sm:text-[13px] text-white/85 leading-[1.4] mt-3 sm:mt-4 line-clamp-3 lg:line-clamp-2">
                          <span className="font-semibold text-white">
                            {bottomRightStat.label}
                          </span>
                          {pillarRight?.specValue ? ` — ${pillarRight.specValue}` : ''}
                        </p>
                      </div>
                    )}

                    {/* Left Showcase Photo (Row 3 Left on Mobile/Tablet, Bottom-Left on Desktop) */}
                    {pillarLeft && (
                      <div className="relative order-4 lg:order-none col-span-1 lg:col-start-1 lg:row-start-2 lg:row-span-2 rounded-none overflow-hidden bg-[#18181C] border border-white/10 aspect-[4/3] lg:aspect-auto lg:h-full min-w-0 min-h-0 about-anim-left">
                        <img
                          src={pillarLeft.image}
                          alt={pillarLeft.imageCaption || pillarLeft.title}
                          loading="lazy"
                          decoding="async"
                          className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.03]"
                        />
                      </div>
                    )}

                    {/* Right Showcase Photo (Row 3 Right on Mobile/Tablet, Top-Right on Desktop) */}
                    {pillarRight && (
                      <div className="relative order-5 lg:order-none col-span-1 lg:col-start-3 lg:row-start-1 lg:row-span-2 rounded-none overflow-hidden bg-[#18181C] border border-white/10 aspect-[4/3] lg:aspect-auto lg:h-full min-w-0 min-h-0 about-anim-right">
                        <img
                          src={pillarRight.image}
                          alt={pillarRight.imageCaption || pillarRight.title}
                          loading="lazy"
                          decoding="async"
                          className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.03]"
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* Complete 4-Metric Strip */}
                {aboutSection.stats.length > 0 && (
                  <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                    {aboutSection.stats.map((stat, idx) => (
                      <div
                        key={`about-page-stat-${stat.label}-${idx}`}
                        style={{ '--reveal-delay': `${180 + idx * 65}ms` } as React.CSSProperties}
                        className="rounded-none bg-[#141418]/90 border border-white/10 px-5 py-4 flex flex-col justify-center new-arrival-reveal-card"
                      >
                        <span className="font-space font-bold text-[26px] sm:text-[30px] text-white leading-none tracking-[-0.03em] tabular-nums">
                          {stat.value}
                        </span>
                        <span className="font-space text-[10px] sm:text-[11px] font-bold tracking-[0.14em] text-primary-container uppercase mt-1.5">
                          {stat.label}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Editorial Split Intro Row */}
                <div className="mt-12 sm:mt-14 pt-10 sm:pt-12 border-t border-white/10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
                  <div
                    style={{ '--about-delay': '220ms' } as React.CSSProperties}
                    className="lg:col-span-5 min-w-0 about-anim-left"
                  >
                    <h2 className="font-space font-bold text-[24px] sm:text-[28px] lg:text-[32px] leading-[1.16] tracking-[-0.025em] text-white">
                      <span className="block">{aboutSection.headlinePrefix}</span>
                      <span className="block text-[#A1A1AA] mt-0.5">
                        {aboutSection.headlineStroke}{' '}
                        <span className="text-primary-container">
                          {aboutSection.headlineAccent}
                        </span>
                      </span>
                    </h2>
                    {aboutSection.authorizedBrands.trim() && (
                      <p className="font-space text-[10px] sm:text-[11px] font-bold tracking-[0.14em] text-[#71717A] uppercase mt-4">
                        {aboutSection.authorizedBrands}
                      </p>
                    )}
                  </div>

                  <div
                    style={{ '--about-delay': '260ms' } as React.CSSProperties}
                    className="lg:col-span-6 lg:col-start-7 space-y-4 min-w-0 font-hanken text-[14.5px] sm:text-[15.5px] text-[#A1A1AA] leading-[1.7] about-anim-right"
                  >
                    {pillarCenter?.description && <p>{pillarCenter.description}</p>}
                    {pillarRight?.description &&
                      pillarRight.description !== pillarCenter?.description && (
                        <p>{pillarRight.description}</p>
                      )}
                  </div>
                </div>
              </div>
            </section>

            {/* SECTION 2: Full Dealership Pillars (All Pillars Visible at a Glance) */}
            {ABOUT_PILLARS.length > 0 && (
              <section
                ref={aboutPagePillarsRef}
                aria-label={`${siteProfile.siteName} Core Pillars`}
                className={`w-full py-12 sm:py-16 border-t border-white/10 bg-[#0D0D10]/70 overflow-hidden new-arrival-anim-section ${
                  aboutPagePillarsInView ? 'is-in-view' : ''
                }`}
              >
                <div className="w-full max-w-[1180px] mx-auto px-4 sm:px-6 lg:px-8">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 sm:mb-10 new-arrival-reveal-header">
                    <div>
                      <span className="font-space text-[10px] sm:text-[11px] font-bold tracking-[0.16em] text-primary-container uppercase block">
                        HOW WE SERVE EVERY RIDER &amp; DRIVER
                      </span>
                      <h2 className="font-space font-bold text-[26px] sm:text-[32px] tracking-[-0.025em] text-white leading-[1.12] mt-1.5">
                        Our Story, Inspection &amp; Promise
                      </h2>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-3">
                      <button
                        type="button"
                        onClick={() => navigateToProductsPage('all')}
                        className="inline-flex items-center gap-1.5 font-space text-[11px] font-bold uppercase tracking-[0.12em] text-[#D4D4D8] hover:text-primary-container transition-colors"
                      >
                        <span>EXPLORE FULL INVENTORY</span>
                        <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                      </button>

                      {/* Mobile/Tablet Left & Right Slider Controls */}
                      <div className="flex md:hidden items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          aria-label="Slide pillars left"
                          onClick={() =>
                            aboutPillarsSliderRef.current?.scrollBy({
                              left: -300,
                              behavior: 'smooth',
                            })
                          }
                          className="w-9 h-9 bg-[#1A1A1F] hover:bg-primary-container text-white border border-white/15 flex items-center justify-center transition-colors"
                        >
                          <span className="material-symbols-outlined text-[18px]">chevron_left</span>
                        </button>
                        <button
                          type="button"
                          aria-label="Slide pillars right"
                          onClick={() =>
                            aboutPillarsSliderRef.current?.scrollBy({
                              left: 300,
                              behavior: 'smooth',
                            })
                          }
                          className="w-9 h-9 bg-[#1A1A1F] hover:bg-primary-container text-white border border-white/15 flex items-center justify-center transition-colors"
                        >
                          <span className="material-symbols-outlined text-[18px]">chevron_right</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <div
                    ref={aboutPillarsSliderRef}
                    className="flex md:grid md:grid-cols-3 gap-4 md:gap-5 overflow-x-auto md:overflow-visible snap-x snap-mandatory no-scrollbar pb-2 md:pb-0 -mx-4 px-4 md:mx-0 md:px-0"
                  >
                    {ABOUT_PILLARS.map((pillar, idx) => (
                      <article
                        key={`full-pillar-${pillar.id}`}
                        style={{ '--reveal-delay': `${idx * 85}ms` } as React.CSSProperties}
                        className="w-[84vw] max-w-[330px] md:w-auto md:max-w-none shrink-0 snap-start rounded-none bg-[#16161B] border border-white/10 overflow-hidden flex flex-col justify-between moto-card-hover new-arrival-reveal-card"
                      >
                        <div>
                          <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#18181C] border-b border-white/10">
                            <img
                              src={pillar.image}
                              alt={pillar.imageCaption || pillar.title}
                              loading="lazy"
                              decoding="async"
                              className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.03]"
                            />
                          </div>

                          <div className="p-5 sm:p-6">
                            <div className="flex items-center justify-between gap-2 mb-3">
                              <span className="rounded-md bg-primary-container/15 text-primary-container font-space text-[10px] font-bold px-2.5 py-1 tracking-[0.12em] uppercase">
                                {pillar.badge}
                              </span>
                              <span className="font-space text-[10px] font-semibold text-[#71717A] tracking-[0.1em] uppercase shrink-0">
                                {pillar.code}
                              </span>
                            </div>

                            <h3 className="font-space font-bold text-[17px] sm:text-[18px] text-white leading-[1.3] tracking-[-0.015em]">
                              {pillar.title}
                            </h3>

                            <p className="font-hanken text-[13.5px] text-[#A1A1AA] leading-[1.6] mt-3">
                              {pillar.description}
                            </p>
                          </div>
                        </div>

                        <div className="px-5 sm:px-6 py-4 bg-[#121216] border-t border-white/10 space-y-1.5">
                          <span className="font-space text-[9.5px] font-bold tracking-[0.14em] text-[#71717A] uppercase block">
                            {pillar.specLabel}
                          </span>
                          <p className="font-space text-[12px] font-semibold text-white leading-snug">
                            {pillar.specValue}
                          </p>
                          <div className="flex items-center gap-1.5 pt-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-primary-container shrink-0" />
                            <span className="font-space text-[10px] font-medium tracking-[0.08em] text-[#A1A1AA] uppercase">
                              {pillar.locationTag}
                            </span>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {/* SECTION 3: Easy-to-Reach Showroom & Direct Engagement Hub */}
            <section
              id="about-reach-us"
              ref={aboutPageReachRef}
              aria-label={`Reach ${siteProfile.siteName}`}
              className={`w-full py-12 sm:py-16 border-t border-white/10 scroll-mt-[52px] overflow-hidden about-anim-section ${
                aboutPageReachInView ? 'is-in-view' : ''
              }`}
            >
              <div className="w-full max-w-[1180px] mx-auto px-4 sm:px-6 lg:px-8">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch">
                  {/* Left: 4 Quick-Reach Dealership Cards (Compact 2x2 Grid on Mobile & Desktop — No Vertical Stacking) */}
                  <div className="lg:col-span-7 grid grid-cols-2 gap-2.5 sm:gap-4 about-anim-left">
                    <div className="rounded-none bg-[#16161B] border border-white/10 p-3.5 sm:p-6 flex flex-col justify-between gap-2.5 sm:gap-3">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-space text-[8.5px] sm:text-[10px] font-bold uppercase tracking-[0.1em] sm:tracking-[0.16em] text-primary-container truncate">
                          01 // BRANCHES
                        </span>
                        <span className="material-symbols-outlined text-[17px] sm:text-[20px] text-[#71717A] shrink-0">
                          location_on
                        </span>
                      </div>
                      <div>
                        <h3 className="font-space font-bold text-[14px] sm:text-[18px] text-white leading-tight">
                          Toril &amp; Polomolok Lots
                        </h3>
                        <p className="font-hanken text-[11.5px] sm:text-[13px] text-[#A1A1AA] mt-1 sm:mt-1.5 leading-snug sm:leading-relaxed">
                          {siteProfile.addressLine}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-none bg-[#16161B] border border-white/10 p-3.5 sm:p-6 flex flex-col justify-between gap-2.5 sm:gap-3">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-space text-[8.5px] sm:text-[10px] font-bold uppercase tracking-[0.1em] sm:tracking-[0.16em] text-primary-container truncate">
                          02 // HOTLINE
                        </span>
                        <span className="material-symbols-outlined text-[17px] sm:text-[20px] text-[#71717A] shrink-0">
                          call
                        </span>
                      </div>
                      <div>
                        {telHref ? (
                          <a
                            href={telHref}
                            className="font-space font-bold text-[13px] sm:text-[18px] text-white hover:text-primary-container transition-colors leading-tight tabular-nums inline-block break-words"
                          >
                            {siteProfile.contactPhone}
                          </a>
                        ) : (
                          <p className="font-space font-bold text-[13px] sm:text-[18px] text-white leading-tight tabular-nums break-words">
                            {siteProfile.contactPhone}
                          </p>
                        )}
                        <p className="font-hanken text-[11.5px] sm:text-[13px] text-[#A1A1AA] mt-1 sm:mt-1.5 leading-snug sm:leading-relaxed">
                          {siteProfile.operationalHours}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-none bg-[#16161B] border border-white/10 p-3.5 sm:p-6 flex flex-col justify-between gap-2.5 sm:gap-3">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-space text-[8.5px] sm:text-[10px] font-bold uppercase tracking-[0.1em] sm:tracking-[0.16em] text-primary-container truncate">
                          03 // PAPERWORK
                        </span>
                        <span className="material-symbols-outlined text-[17px] sm:text-[20px] text-[#71717A] shrink-0">
                          verified
                        </span>
                      </div>
                      <div>
                        <h3 className="font-space font-bold text-[14px] sm:text-[18px] text-white leading-tight">
                          Complete OR/CR &amp; DOS
                        </h3>
                        <p className="font-hanken text-[11.5px] sm:text-[13px] text-[#A1A1AA] mt-1 sm:mt-1.5 leading-snug sm:leading-relaxed">
                          Every car and motorcycle is LTO-verified with clean registration and deed of sale.
                        </p>
                      </div>
                    </div>

                    <div className="rounded-none bg-[#16161B] border border-white/10 p-3.5 sm:p-6 flex flex-col justify-between gap-2.5 sm:gap-3">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-space text-[8.5px] sm:text-[10px] font-bold uppercase tracking-[0.1em] sm:tracking-[0.16em] text-primary-container truncate">
                          04 // PERKS
                        </span>
                        <span className="material-symbols-outlined text-[17px] sm:text-[20px] text-[#71717A] shrink-0">
                          local_shipping
                        </span>
                      </div>
                      <div>
                        <h3 className="font-space font-bold text-[14px] sm:text-[18px] text-white leading-tight">
                          Free Helmet &amp; Delivery
                        </h3>
                        <p className="font-hanken text-[11.5px] sm:text-[13px] text-[#A1A1AA] mt-1 sm:mt-1.5 leading-snug sm:leading-relaxed">
                          Cash, financing, swap/trade-in, and door-to-door Mindanao delivery available daily.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Right: High-Contrast Direct Engagement CTA Card */}
                  <div
                    style={{ '--about-delay': '120ms' } as React.CSSProperties}
                    className="lg:col-span-5 rounded-none bg-primary-container border border-white/15 p-6 sm:p-8 flex flex-col justify-between gap-6 about-anim-right"
                  >
                    <div>
                      <span className="inline-block rounded-full bg-black/25 px-3 py-1 font-space text-[10px] font-bold uppercase tracking-[0.16em] text-white/95">
                        READY TO RIDE OR DRIVE?
                      </span>
                      <h2 className="font-space font-bold text-[24px] sm:text-[28px] text-white leading-[1.15] tracking-[-0.02em] mt-4">
                        {aboutSection.ctaTitle}
                      </h2>
                      <p className="font-hanken text-[14px] sm:text-[15px] text-white/90 leading-[1.6] mt-3">
                        {aboutSection.ctaSubtitle}
                      </p>
                    </div>

                    <div className="space-y-2.5">
                      <button
                        type="button"
                        onClick={() => setShowPromoModal(true)}
                        className="w-full py-3.5 px-5 rounded-[12px] bg-white hover:bg-[#111111] text-[#111111] hover:text-white font-space text-[12px] font-bold uppercase tracking-[0.12em] transition-colors inline-flex items-center justify-center gap-2 moto-btn-tactile"
                      >
                        <span className="material-symbols-outlined text-[18px]">calendar_month</span>
                        <span>Book a Visit / Test Ride</span>
                      </button>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => navigateToProductsPage('all')}
                          className="py-3 px-4 rounded-[12px] bg-black/25 hover:bg-black/45 text-white border border-white/20 font-space text-[11px] font-bold uppercase tracking-[0.1em] transition-colors inline-flex items-center justify-center gap-1.5"
                        >
                          <span>All Vehicles</span>
                          <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                        </button>

                        {siteProfile.facebookUrl ? (
                          <a
                            href={siteProfile.facebookUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="py-3 px-4 rounded-[12px] bg-black/25 hover:bg-black/45 text-white border border-white/20 font-space text-[11px] font-bold uppercase tracking-[0.1em] transition-colors inline-flex items-center justify-center gap-1.5"
                          >
                            <span>Message on FB</span>
                            <span className="material-symbols-outlined text-[16px]">arrow_outward</span>
                          </a>
                        ) : mailHref ? (
                          <a
                            href={mailHref}
                            className="py-3 px-4 rounded-[12px] bg-black/25 hover:bg-black/45 text-white border border-white/20 font-space text-[11px] font-bold uppercase tracking-[0.1em] transition-colors inline-flex items-center justify-center gap-1.5"
                          >
                            <span>Email Us</span>
                            <span className="material-symbols-outlined text-[16px]">mail</span>
                          </a>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </div>
        );
      })() : null}

      {activePage === 'favorites' && (
        <FavoritesProfilePage
          savedVehicles={wishlistedIds
            .map((id) => dbProducts.find((p) => p.id === id))
            .filter((p): p is NewArrivalMotor => Boolean(p))
            .map((p) => ({
              id: p.id,
              name: p.name,
              brand: p.brand,
              category: p.categoryBadge,
              vehicleType: p.categoryKey === 'cars' ? ('car' as const) : ('motor' as const),
              price: p.price,
              originalPrice: p.originalPrice,
              activeSale: p.activeSale ?? null,
              monthlyPrice: p.monthlyPrice,
              year: p.engineSpec,
              mileage: p.powerSpec,
              transmission: p.transmissionType,
              image: p.image,
              badge: p.categoryBadge,
              statusTag: p.stockBranches,
            }))}
          buyerProfile={buyerProfile}
          siteProfile={{
            siteName: siteProfile.siteName,
            tagline: siteProfile.tagline,
            logoUrl: siteProfile.logoUrl,
            phone: siteProfile.contactPhone,
            email: siteProfile.contactEmail,
            addressLine: siteProfile.addressLine,
            facebookUrl: siteProfile.facebookUrl,
            googleReviewUrl: siteProfile.googleReviewUrl,
          }}
          currentUser={currentUser}
          userCsrfToken={userCsrfToken}
          allShowroomVehicles={dbProducts.map((p) => ({
            id: p.id,
            name: p.name,
            image: p.image,
          }))}
          localSubmittedReviews={userSubmittedReviews.map((r) => ({
            id: r.id,
            reviewerName: r.riderName,
            vehicleId: r.motorId || '',
            vehicleName: r.unitSpec || 'JMC CarMoto Unit',
            rating: 5,
            headline: r.telemetryBadge || r.releaseBay || 'Verified Buyer Review',
            comment: r.quote,
            createdAt: r.dateTag || '',
          }))}
          onDeleteLocalReview={handleDeleteLocalUserReview}
          onOpenReviewsPage={navigateToReviewsPage}
          recentSearches={recentSearches}
          savedSearches={savedSearches}
          onOpenAuthModal={(mode) => openAuthModal(mode)}
          onLogout={handleCustomerLogout}
          onDeleteAccount={handleDeleteCustomerAccount}
          onRunSearchQuery={(q) => {
            setSearchQuery(q);
            navigateToProductsPage('all');
            void logCommittedSearch(q, dbProducts.length);
          }}
          onRunSavedSearch={handleRunSavedSearch}
          onDeleteSavedSearch={handleDeleteSavedSearch}
          onRemoveRecentSearch={handleRemoveRecentSearch}
          onClearRecentSearches={handleClearRecentSearches}
          onSaveBuyerProfile={handleSaveBuyerProfile}
          onToggleFavorite={toggleWishlistMotor}
          onClearFavorites={handleClearFavorites}
          onViewVehicle={(id) => {
            const found = dbProducts.find((p) => p.id === id);
            if (found) openProductPreviewModal(found);
          }}
          onBrowseCatalog={(cat) => navigateToProductsPage(cat)}
          onBackHome={() => navigateToHomePage(undefined, 'Home')}
          onBookViewing={() => setShowPromoModal(true)}
        />
      )}

      {activePage === 'reviews' && (
        <ReviewsPage
          siteName={siteProfile.siteName}
          googleReviewUrl={siteProfile.googleReviewUrl}
          googleReviewsData={googleReviewsData}
          userEmail={currentUser?.email || buyerProfile.email}
          reviews={allRiderReviews}
          onInspectMotor={(motorId) => {
            const matched =
              dbProducts.find((m) => m.id === motorId) ||
              CATALOG_PRODUCTS.find((m) => m.id === motorId);
            if (matched) {
              openProductPreviewModal(matched);
            } else {
              navigateToProductsPage('all');
            }
          }}
          onAddReview={handleAddRiderReview}
          onBackHome={() => navigateToHomePage(undefined, 'Home')}
          onBookViewing={() => setShowPromoModal(true)}
        />
      )}

      {activePage === 'home' && (() => {
        const pillarLeft = ABOUT_PILLARS[0];
        const pillarCenter = ABOUT_PILLARS[1] ?? ABOUT_PILLARS[0];
        const pillarRight = ABOUT_PILLARS[2] ?? ABOUT_PILLARS[0];
        const topLeftStat = aboutSection.stats[1] ?? aboutSection.stats[0];
        const bottomRightStat = aboutSection.stats[2] ?? aboutSection.stats[0];
        const introSubtitle =
          siteProfile.aboutDescription?.trim() ||
          pillarLeft?.description ||
          aboutSection.ctaSubtitle;

        return (
          <section
            id="about-us"
            ref={aboutHomeSectionRef}
            aria-label={`About ${siteProfile.siteName}`}
            className={`relative w-full carbon-speed-banner text-white border-t border-b border-[#27272A] py-12 sm:py-14 lg:py-6 lg:h-[calc(100vh-52px)] lg:min-h-[680px] lg:max-h-[860px] lg:flex lg:flex-col lg:justify-center scroll-mt-[52px] overflow-hidden about-anim-section ${
              aboutHomeInView ? 'is-in-view' : ''
            }`}
          >
            <div className="w-full max-w-[1180px] mx-auto px-4 sm:px-6 lg:px-8 lg:h-full lg:flex lg:flex-col lg:justify-between">
              {/* Centered Top Section Header */}
              <div className="text-center max-w-[660px] mx-auto mb-7 sm:mb-9 lg:mb-4 shrink-0 about-anim-header">
                <h2 className="font-space font-bold text-[32px] sm:text-[38px] lg:text-[40px] tracking-[-0.025em] text-white leading-[1.06]">
                  About Us
                </h2>
                <p className="font-hanken text-[13.5px] sm:text-[14px] text-[#A1A1AA] leading-[1.5] mt-2 lg:line-clamp-2">
                  {introSubtitle}
                </p>
              </div>

              {ABOUT_PILLARS.length === 0 ? (
                <div className="py-12 px-6 bg-[#141417] rounded-none border border-dashed border-white/20 flex flex-col items-center justify-center text-center">
                  <span className="material-symbols-outlined text-[38px] text-[#71717A] mb-2">
                    storefront
                  </span>
                  <p className="font-space font-bold text-[20px] sm:text-[24px] uppercase tracking-tight text-white leading-none">
                    No About Information Available
                  </p>
                  <p className="font-hanken text-[13px] text-[#A1A1AA] mt-2 max-w-md">
                    Dealership story, showroom pillars, and highlights will appear here once configured in the Admin Portal.
                  </p>
                </div>
              ) : (
                <>
                  {/* Responsive Bento Grid: Compact 2-Column Bento on Mobile/Tablet, Asymmetric 3-Column Bento on Desktop */}
                  <div className="grid grid-cols-2 lg:grid-cols-3 lg:grid-rows-[minmax(0,36fr)_minmax(0,28fr)_minmax(0,36fr)] gap-3 sm:gap-4 lg:gap-5 lg:flex-1 lg:min-h-[320px] lg:max-h-[440px]">
                    {/* Brand Logo Showcase (Top Banner on Mobile/Tablet, Full-Height Center on Desktop) */}
                    <div className="relative order-1 lg:order-none col-span-2 lg:col-span-1 lg:col-start-2 lg:row-start-1 lg:row-span-3 rounded-none overflow-hidden bg-gradient-to-b from-[#1E1E24] via-[#141418] to-[#0E0E11] border border-white/10 min-w-0 min-h-0 h-[150px] sm:h-[185px] lg:h-full about-anim-center-pop flex items-center justify-center p-4 sm:p-6 lg:p-8">
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute w-[48%] lg:w-[78%] aspect-square rounded-full bg-primary-container/20 blur-3xl"
                      />
                      <img
                        src={siteProfile.logoUrl || '/uploads/jmc-carmoto-logo.png'}
                        alt={`${siteProfile.siteName} logo`}
                        loading="lazy"
                        decoding="async"
                        className="relative z-10 h-[108px] sm:h-[136px] w-auto lg:h-auto lg:w-[72%] lg:max-w-[290px] lg:max-h-[82%] object-contain drop-shadow-[0_18px_38px_rgba(0,0,0,0.65)] transition-transform duration-500 hover:scale-[1.04]"
                      />
                    </div>

                    {/* Dark Stat Card (Row 2 Left on Mobile/Tablet, Top-Left on Desktop) */}
                    {topLeftStat && (
                      <div className="order-2 lg:order-none col-span-1 lg:col-start-1 lg:row-start-1 lg:row-span-1 rounded-none bg-[#1A1A1F] border border-white/10 text-white p-4 sm:p-5 lg:p-4 xl:p-5 flex flex-col justify-between min-h-[118px] lg:min-h-0 min-w-0 about-anim-left">
                        <span className="font-space font-bold text-[28px] sm:text-[34px] lg:text-[34px] xl:text-[38px] leading-none tracking-[-0.03em] text-white tabular-nums">
                          {topLeftStat.value}
                        </span>
                        <p className="font-hanken text-[11.5px] sm:text-[12.5px] text-[#A1A1AA] leading-[1.4] mt-2.5 lg:mt-2 line-clamp-3 lg:line-clamp-2">
                          <span className="font-semibold text-white">{topLeftStat.label}</span>
                          {pillarCenter?.specValue ? ` — ${pillarCenter.specValue}` : ''}
                        </p>
                      </div>
                    )}

                    {/* Crimson Accent Stat Card (Row 2 Right on Mobile/Tablet, Bottom-Right on Desktop) */}
                    {bottomRightStat && (
                      <div className="order-3 lg:order-none col-span-1 lg:col-start-3 lg:row-start-3 lg:row-span-1 rounded-none bg-primary-container border border-white/15 text-white p-4 sm:p-5 lg:p-4 xl:p-5 flex flex-col justify-between min-h-[118px] lg:min-h-0 min-w-0 about-anim-right">
                        <span className="font-space font-bold text-[28px] sm:text-[34px] lg:text-[34px] xl:text-[38px] leading-none tracking-[-0.03em] text-white tabular-nums">
                          {bottomRightStat.value}
                        </span>
                        <p className="font-hanken text-[11.5px] sm:text-[12.5px] text-white/85 leading-[1.4] mt-2.5 lg:mt-2 line-clamp-3 lg:line-clamp-2">
                          <span className="font-semibold text-white">
                            {bottomRightStat.label}
                          </span>
                          {pillarRight?.specValue ? ` — ${pillarRight.specValue}` : ''}
                        </p>
                      </div>
                    )}

                    {/* Left Showcase Photo (Row 3 Left on Mobile/Tablet, Bottom-Left on Desktop) */}
                    {pillarLeft && (
                      <div className="relative order-4 lg:order-none col-span-1 lg:col-start-1 lg:row-start-2 lg:row-span-2 rounded-none overflow-hidden bg-[#18181C] border border-white/10 aspect-[4/3] lg:aspect-auto lg:h-full min-w-0 min-h-0 about-anim-left">
                        <img
                          src={pillarLeft.image}
                          alt={pillarLeft.imageCaption || pillarLeft.title}
                          loading="lazy"
                          decoding="async"
                          className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.03]"
                        />
                      </div>
                    )}

                    {/* Right Showcase Photo (Row 3 Right on Mobile/Tablet, Top-Right on Desktop) */}
                    {pillarRight && (
                      <div className="relative order-5 lg:order-none col-span-1 lg:col-start-3 lg:row-start-1 lg:row-span-2 rounded-none overflow-hidden bg-[#18181C] border border-white/10 aspect-[4/3] lg:aspect-auto lg:h-full min-w-0 min-h-0 about-anim-right">
                        <img
                          src={pillarRight.image}
                          alt={pillarRight.imageCaption || pillarRight.title}
                          loading="lazy"
                          decoding="async"
                          className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-500 hover:scale-[1.03]"
                        />
                      </div>
                    )}
                  </div>

                  {/* Bottom Split Editorial Row */}
                  <div className="mt-8 sm:mt-10 lg:mt-5 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-start shrink-0">
                    <div
                      style={{ '--about-delay': '200ms' } as React.CSSProperties}
                      className="lg:col-span-5 min-w-0 about-anim-left"
                    >
                      <h3 className="font-space font-bold text-[22px] sm:text-[24px] lg:text-[24px] xl:text-[26px] leading-[1.15] tracking-[-0.025em] text-white">
                        <span className="block">{aboutSection.headlinePrefix}</span>
                        <span className="block text-[#A1A1AA] mt-0.5">
                          {aboutSection.headlineStroke}{' '}
                          <span className="text-primary-container">
                            {aboutSection.headlineAccent}
                          </span>
                        </span>
                      </h3>
                    </div>

                    <div
                      style={{ '--about-delay': '240ms' } as React.CSSProperties}
                      className="lg:col-span-6 lg:col-start-7 space-y-3 lg:space-y-2.5 min-w-0 font-hanken text-[13.5px] sm:text-[14px] lg:text-[13px] xl:text-[13.5px] text-[#A1A1AA] leading-[1.55] about-anim-right"
                    >
                      {pillarCenter?.description && <p>{pillarCenter.description}</p>}
                      {pillarRight?.description &&
                        pillarRight.description !== pillarCenter?.description && (
                          <p>{pillarRight.description}</p>
                        )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </section>
        );
      })()}

      {/* ==========================================
          TIER 9: 9:16 VERTICAL SHORT REELS SLIDER
          (4 Reels in a Row on Desktop + Slide for More)
      =========================================== */}
      {activePage === 'home' && (
      <section
        id="media"
        ref={reelsSectionRef}
        aria-label={`${siteProfile.siteName} 9:16 Short Reels & Video Media Feed`}
        className={`relative w-full bg-[#0D0D0F] border-b border-[#27272A] scroll-mt-[52px] min-h-[calc(100vh-52px)] lg:h-[calc(100vh-52px)] py-5 md:py-6 flex flex-col justify-center text-white overflow-hidden new-arrival-anim-section ${
          reelsSectionInView ? 'is-in-view' : ''
        }`}
      >
        <div className="relative z-10 w-full max-w-[1440px] h-full mx-auto px-4 sm:px-6 md:px-10 flex flex-col justify-center">
          {/* Section Header: Title Lockup Left + Sliding Controls Right */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-3.5 border-b border-white/10 mb-4 new-arrival-reveal-header">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="bg-primary-container text-white font-space text-[10px] font-bold px-2.5 py-1 uppercase tracking-[0.18em]">
                  JMC CARMOTO // SHORTS &amp; REELS
                </span>
                <span className="font-space text-[10px] sm:text-[11px] font-bold tracking-[0.16em] text-[#D4D4D8] uppercase">
                  [ 9:16 VERTICAL SHORT REELS • @JMCCARMOTO055 ]
                </span>
              </div>
              <h2 className="font-anton text-[28px] sm:text-[34px] lg:text-[40px] uppercase tracking-wide leading-none mt-2">
                OFFICIAL <span className="text-stroke-white">JMC CARMOTO</span>{' '}
                <span className="text-primary-container">SHORT REELS</span>
              </h2>
            </div>

            {/* Slider Controls & Social Pill */}
            <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
              <a
                href="https://www.facebook.com/jmccarmoto055/reels/"
                target="_blank"
                rel="noreferrer"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1A1A20] hover:bg-white hover:text-black text-white font-space text-[11px] font-bold uppercase tracking-wider border border-white/15 transition-colors rounded-sm moto-btn-tactile"
              >
                <span>FB REELS</span>
                <span className="material-symbols-outlined text-[14px]">arrow_outward</span>
              </a>

              <a
                href="https://www.facebook.com/jmccarmoto055"
                target="_blank"
                rel="noreferrer"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1A1A20] hover:bg-primary-container text-white font-space text-[11px] font-bold uppercase tracking-wider border border-white/15 transition-colors rounded-sm moto-btn-tactile"
              >
                <span>FACEBOOK PAGE</span>
                <span className="material-symbols-outlined text-[14px]">arrow_outward</span>
              </a>

              {/* Prev / Next Slide Arrow Buttons */}
              <div className="flex items-center gap-2 ml-1">
                <button
                  type="button"
                  onClick={() => scrollReelsCarousel('left')}
                  aria-label="Slide reels left"
                  className="w-10 h-10 rounded-full bg-[#18181E] hover:bg-primary-container text-white border border-white/20 flex items-center justify-center transition-all duration-200 active:scale-95 shadow-md moto-btn-tactile"
                >
                  <span className="material-symbols-outlined text-[22px]">chevron_left</span>
                </button>
                <button
                  type="button"
                  onClick={() => scrollReelsCarousel('right')}
                  aria-label="Slide reels right"
                  className="w-10 h-10 rounded-full bg-[#18181E] hover:bg-primary-container text-white border border-white/20 flex items-center justify-center transition-all duration-200 active:scale-95 shadow-md moto-btn-tactile"
                >
                  <span className="material-symbols-outlined text-[22px]">chevron_right</span>
                </button>
              </div>
            </div>
          </div>

          {/* 9:16 REELS SLIDING CAROUSEL: LINING 4 ON DESKTOP + SLIDE IF MORE */}
          {isLoadingReels ? (
            <ShortReelsRowSkeleton count={4} />
          ) : (
          <div
            ref={reelsCarouselRef}
            className="flex gap-4 sm:gap-5 overflow-x-auto no-scrollbar scroll-smooth snap-x snap-mandatory py-2 -mx-2 px-2"
          >
            {dbReels.length === 0 ? (
              <div className="w-full py-12 text-center border border-white/10 rounded-xl bg-[#141417]">
                <p className="font-space text-[12px] uppercase tracking-widest text-[#A1A1AA]">
                  NO SHORT REELS PUBLISHED YET. ADD SOCIAL MEDIA REELS IN ADMIN CONSOLE.
                </p>
              </div>
            ) : (
              dbReels.map((reel, idx) => {
                const parsedVideo = parseSocialVideoUrl(reel.videoUrl, reelsGlobalMuted);
                const isEmbedActive = activeEmbedReelId === reel.id && Boolean(parsedVideo.embedUrl);

                return (
                  <div
                    key={reel.id}
                    style={{ '--reveal-delay': `${Math.min(idx, 5) * 75}ms` } as React.CSSProperties}
                    className="h-[calc(100vh-200px)] min-h-[340px] max-h-[520px] aspect-[9/16] w-auto shrink-0 snap-start relative rounded-[18px] overflow-hidden border border-[#27272A] hover:border-primary-container bg-black shadow-[0_12px_36px_rgba(0,0,0,0.85)] group transition-all duration-300 flex flex-col justify-between select-none moto-card-hover new-arrival-reveal-card"
                  >
                    {/* Background Video / Interactive Facebook Reel Embed / Poster Card */}
                    {parsedVideo.isDirectVideo ? (
                      <video
                        src={reel.videoUrl}
                        poster={reel.posterUrl}
                        preload="metadata"
                        autoPlay
                        loop
                        muted={reelsGlobalMuted}
                        playsInline
                        className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
                      />
                    ) : isEmbedActive && parsedVideo.embedUrl ? (
                      <>
                        <iframe
                          src={parsedVideo.embedUrl}
                          title={reel.title}
                          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                          allowFullScreen
                          onLoad={() => {
                            if (embedLoadTimerRef.current !== null) {
                              window.clearTimeout(embedLoadTimerRef.current);
                            }
                            embedLoadTimerRef.current = window.setTimeout(() => {
                              setEmbedReelLoadedId(reel.id);
                              embedLoadTimerRef.current = null;
                            }, 350);
                          }}
                          className="absolute inset-0 w-full h-full border-0 bg-black z-10"
                        />
                        <div
                          className={`absolute inset-0 z-[15] flex items-center justify-center bg-[#09090B] transition-opacity duration-300 ${
                            embedReelLoadedId === reel.id
                              ? 'opacity-0 pointer-events-none'
                              : 'opacity-100'
                          }`}
                        >
                          <img
                            src={reel.posterUrl || '/uploads/jmc-reel-1.jpg'}
                            alt=""
                            aria-hidden="true"
                            className="absolute inset-0 w-full h-full object-cover object-center opacity-25 blur-[4px] scale-105"
                          />
                          <div className="relative z-10">
                            <SteeringWheelLoader size={112} label="LOADING REEL..." />
                          </div>
                        </div>
                      </>
                    ) : (
                      <>
                        <img
                          src={reel.posterUrl || '/uploads/jmc-reel-1.jpg'}
                          alt={reel.title}
                          loading="lazy"
                          decoding="async"
                          className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
                        />
                        {parsedVideo.embedUrl ? (
                          <button
                            type="button"
                            onClick={() => handleStartEmbedReel(reel.id)}
                            aria-label={`Play ${reel.title}`}
                            className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 pointer-events-auto cursor-pointer"
                          >
                            <div className="w-14 h-14 rounded-full bg-primary-container/90 hover:bg-primary-container text-white flex items-center justify-center shadow-xl border border-white/30 transition-transform group-hover:scale-110">
                              <Play className="w-6 h-6 fill-white ml-0.5" />
                            </div>
                            <span className="px-3 py-1 bg-black/80 border border-white/25 rounded-full font-space text-[10px] font-bold uppercase tracking-wider text-white">
                              PLAY REEL
                            </span>
                          </button>
                        ) : (
                          <a
                            href={reel.videoUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 pointer-events-auto"
                          >
                            <div className="w-14 h-14 rounded-full bg-primary-container/90 hover:bg-primary-container text-white flex items-center justify-center shadow-xl border border-white/30 transition-transform hover:scale-110">
                              <Play className="w-6 h-6 fill-white ml-0.5" />
                            </div>
                            <span className="px-3 py-1 bg-black/80 border border-white/25 rounded-full font-space text-[10px] font-bold uppercase tracking-wider text-white">
                              WATCH VIDEO
                            </span>
                          </a>
                        )}
                      </>
                    )}

                    {/* TOP BAR: Controls */}
                    <div className="relative z-20 p-3 flex items-center justify-end gap-2 pointer-events-none">
                      <div className="flex items-center gap-1.5 shrink-0 pointer-events-auto">
                        {isEmbedActive && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCloseEmbedReel();
                            }}
                            className="px-2 h-7 rounded-full bg-black/85 hover:bg-primary-container text-white border border-white/25 flex items-center gap-1 font-space text-[9px] font-bold uppercase tracking-wider transition-colors shadow cursor-pointer"
                            title="Close embedded reel"
                          >
                            <span className="material-symbols-outlined text-[13px]">close</span>
                            <span>POSTER</span>
                          </button>
                        )}
                        {!parsedVideo.isDirectVideo && (
                          <a
                            href={reel.videoUrl}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="w-7 h-7 rounded-full bg-black/75 hover:bg-primary-container text-white border border-white/20 flex items-center justify-center transition-colors shadow"
                            title={`Open on ${parsedVideo.platformLabel}`}
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        {parsedVideo.isDirectVideo && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setReelsGlobalMuted(!reelsGlobalMuted);
                            }}
                            className="w-7 h-7 rounded-full bg-black/75 hover:bg-black text-white border border-white/20 flex items-center justify-center transition-colors shadow"
                            title={reelsGlobalMuted ? 'Unmute audio' : 'Mute audio'}
                          >
                            {reelsGlobalMuted ? (
                              <VolumeX className="w-3.5 h-3.5" />
                            ) : (
                              <Volume2 className="w-3.5 h-3.5 text-primary-container" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* BOTTOM OVERLAY: Reel Caption & @JMCCARMOTO055 Metadata */}
                    {!isEmbedActive && (
                      <div className="relative z-20 p-3.5 bg-gradient-to-t from-black/75 via-black/35 to-transparent pointer-events-none">
                        <span className="inline-block font-space text-[9px] font-bold tracking-[0.14em] uppercase text-primary-container mb-1">
                          {(reel.audioTrack || '@jmccarmoto055').replace(/\s*•\s*Facebook Reel/i, '')}
                        </span>
                        <h3 className="font-anton text-[16px] leading-tight uppercase text-white line-clamp-2 drop-shadow">
                          {reel.title}
                        </h3>
                        <p className="font-inter text-[11px] text-[#D4D4D8] truncate mt-1">
                          {reel.bikeModel}
                        </p>
                        <div className="mt-2 flex items-center justify-between text-[10px] font-space font-bold uppercase tracking-wider text-[#A1A1AA]">
                          <span>{reel.views} VIEWS</span>
                          <span>{reel.likes} LIKES</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
          )}
        </div>
      </section>
      )}

      {/* ==========================================
          TIER 9.5: STITCH VERIFIED RIDER TELEMETRY
          & SHOWROOM REVIEWS SECTION (NEXT TO ABOUT US)
      =========================================== */}
      {activePage === 'home' && (
      <section
        id="rider-reviews"
        ref={reviewsSectionRef}
        aria-label="Verified Rider Telemetry and Showroom Reviews"
        className={`w-full py-10 sm:py-14 md:py-20 bg-[#FFFFFF] text-[#121215] border-b border-[#E5E7EB] relative overflow-hidden new-arrival-anim-section ${
          reviewsSectionInView ? 'is-in-view' : ''
        }`}
      >
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 md:px-10">
          {/* HEADER & AGGREGATE TELEMETRY SUMMARY BOX (FROM STITCH DESIGN) */}
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-6 sm:gap-8 mb-8 sm:mb-10 pb-6 sm:pb-8 border-b-2 border-[#121215]/10 new-arrival-reveal-header">
            {/* Left Title Lockup */}
            <div className="space-y-3 max-w-2xl min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="bg-primary-container text-[#FFFFFF] font-space text-[10px] sm:text-[11px] font-bold px-2.5 sm:px-3 py-1 uppercase tracking-[0.14em]">
                  {siteProfile.siteName} // VERIFIED RIDER LOGS
                </span>
                <span className="border border-[#121215]/30 text-[#121215] font-space text-[10px] sm:text-[11px] font-semibold px-2.5 sm:px-3 py-1 uppercase tracking-[0.1em] bg-[#121215]/5 tabular-nums">
                  [ 2,840+ LTO-REGISTERED RELEASES ]
                </span>
              </div>

              <h2 className="font-anton text-[30px] sm:text-[46px] lg:text-[56px] uppercase text-[#121215] leading-[0.95] tracking-[0.02em]">
                RIDER TELEMETRY &amp;{' '}
                <span className="text-stroke-red">SHOWROOM</span>{' '}
                <span className="text-primary-container">REVIEWS</span>
              </h2>
            </div>

            {/* Right Ticket-Notch Rating Summary Box Matching Stitch Screen */}
            <div className="bg-[#121215] text-[#FFFFFF] p-4 sm:p-6 md:p-7 relative w-full lg:w-auto lg:min-w-[420px] border border-[#27272A] shadow-[4px_4px_0px_#DC2626] sm:shadow-[8px_8px_0px_#DC2626]">
              {/* Signature Red Ticket Notches */}
              <span
                aria-hidden="true"
                className="hidden sm:block w-3.5 h-3.5 rounded-full bg-primary-container absolute -left-[8px] top-1/2 -translate-y-1/2 shadow-[0_0_10px_rgba(220,38,38,0.9)]"
              />
              <span
                aria-hidden="true"
                className="hidden sm:block w-3.5 h-3.5 rounded-full bg-primary-container absolute -right-[8px] top-1/2 -translate-y-1/2 shadow-[0_0_10px_rgba(220,38,38,0.9)]"
              />

              <div className="absolute top-0 left-4 sm:left-6 -translate-y-1/2 bg-primary-container text-[#FFFFFF] px-2.5 sm:px-3 py-0.5 text-[9.5px] sm:text-[10px] font-space font-bold uppercase tracking-[0.16em]">
                LIVE TELEMETRY FEED
              </div>

              <div className="flex items-center justify-between gap-4 sm:gap-6 mb-4 sm:mb-5 pt-1">
                <div>
                  <div className="font-anton text-[34px] sm:text-[46px] text-[#FFFFFF] leading-none tracking-tight tabular-nums">
                    4.96{' '}
                    <span className="text-[13px] sm:text-[15px] font-space font-bold text-[#A1A1AA]">/ 5.0</span>
                  </div>
                  <div
                    className="flex items-center gap-0.5 sm:gap-1 text-primary-container mt-1.5"
                    aria-label="5 out of 5 stars"
                  >
                    {[0, 1, 2, 3, 4].map((starIdx) => (
                      <span
                        key={starIdx}
                        className="material-symbols-filled text-[16px] sm:text-[18px] text-primary-container"
                      >
                        star
                      </span>
                    ))}
                  </div>
                </div>

                <div className="text-right">
                  <div className="font-anton text-[26px] sm:text-[34px] text-primary-container leading-none tabular-nums">
                    99.4%
                  </div>
                  <div className="font-space text-[9px] sm:text-[10px] font-bold text-[#D4D4D8] uppercase tracking-[0.12em] mt-1">
                    Same-Day Release Satisfaction
                  </div>
                </div>
              </div>

              {/* Interactive Category Filter Tabs Inside Summary Box */}
              <div
                role="tablist"
                aria-label="Filter verified rider reviews by motorcycle class"
                className="flex flex-wrap gap-1.5 pt-3.5 border-t border-[#27272A]"
              >
                {(
                  [
                    { id: 'all', label: 'ALL LOGS' },
                    { id: 'clutch', label: 'CLUTCH & UNDERBONE' },
                    { id: 'scooters', label: 'SCOOTERS' },
                    { id: 'superbikes', label: 'SUPERBIKES & DYNO' },
                  ] as const
                ).map((tab) => {
                  const isSelected = activeReviewFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      role="tab"
                      type="button"
                      aria-selected={isSelected}
                      onClick={() => setActiveReviewFilter(tab.id)}
                      className={`px-2.5 sm:px-3 py-1.5 font-space text-[9.5px] sm:text-[10px] font-bold uppercase tracking-[0.1em] transition-colors moto-btn-tactile ${
                        isSelected
                          ? 'bg-primary-container text-[#FFFFFF]'
                          : 'bg-[#18181B] text-[#D4D4D8] hover:bg-[#27272A] hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Slider Action Bar (Matches New Arrivals Controls: View All Reviews + < > Arrows on Responsive) */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4 sm:mb-5">
            {googleReviewsData?.configured && googleReviewsData.reviews.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#111111] text-white font-space text-[10.5px] font-extrabold uppercase tracking-wider">
                  <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
                    <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
                    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
                  </svg>
                  <span>
                    {googleReviewsData.rating.toFixed(1)} ★ • {googleReviewsData.userRatingCount}{' '}
                    GOOGLE REVIEWS
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    openGoogleReviewPopup(
                      googleReviewsData.writeReviewUrl || siteProfile.googleReviewUrl,
                      siteProfile.siteName,
                      currentUser?.email || buyerProfile.email
                    )
                  }
                  className="px-2.5 py-1 bg-white hover:bg-[#F4F4F5] border border-[#111111] text-[#111111] font-space text-[10px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer"
                >
                  + LEAVE A GOOGLE REVIEW
                </button>
              </div>
            ) : (
              <span className="font-space text-[11px] sm:text-[12px] font-extrabold uppercase tracking-wider text-[#52525B]">
                SHOWING {filteredRiderReviews.length} VERIFIED REVIEWS
              </span>
            )}
            <div className="flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={navigateToReviewsPage}
                className="px-3 sm:px-3.5 py-1.5 bg-[#111111] hover:bg-primary-container text-white font-space text-[10px] sm:text-[11px] font-bold uppercase tracking-wider transition-colors moto-btn-tactile cursor-pointer"
              >
                VIEW ALL REVIEWS →
              </button>
              <button
                type="button"
                onClick={() => scrollReviewsCarousel('left')}
                aria-label="Scroll rider reviews left"
                className="lg:hidden w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center text-[#111111] hover:text-primary-container border border-[#E5E7EB] transition-colors moto-btn-tactile"
              >
                <span className="material-symbols-outlined text-[22px] sm:text-[24px]">
                  chevron_left
                </span>
              </button>
              <button
                type="button"
                onClick={() => scrollReviewsCarousel('right')}
                aria-label="Scroll rider reviews right"
                className="lg:hidden w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center text-[#111111] hover:text-primary-container border border-[#E5E7EB] transition-colors moto-btn-tactile"
              >
                <span className="material-symbols-outlined text-[22px] sm:text-[24px]">
                  chevron_right
                </span>
              </button>
            </div>
          </div>

          {/* VERIFIED RIDER REVIEW SLIDER (Live Google Reviews when configured; showroom fallback otherwise) */}
          {googleReviewsData?.configured && googleReviewsData.reviews.length > 0 ? (
            <div
              ref={reviewsCarouselRef}
              className="flex items-stretch gap-4 overflow-x-auto no-scrollbar pb-3 scroll-smooth snap-x snap-mandatory lg:grid lg:grid-cols-3 lg:gap-7 lg:overflow-visible lg:pb-0"
            >
              {googleReviewsData.reviews.map((gRev, idx) => (
                <article
                  key={gRev.id}
                  style={{ '--reveal-delay': `${Math.min(idx, 5) * 80}ms` } as React.CSSProperties}
                  className="w-[276px] sm:w-[330px] md:w-[360px] lg:w-auto shrink-0 snap-start bg-[#F8F9FA] border border-[#121215]/20 flex flex-col justify-between hover:border-primary-container transition-all duration-200 group shadow-[4px_4px_0px_#121215] moto-card-hover new-arrival-reveal-card"
                >
                  <div>
                    <div className="bg-[#FFFFFF] border-b border-[#121215]/15 px-5 py-3 flex flex-wrap items-center justify-between gap-2">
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

                    <div className="p-6 space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {gRev.authorPhotoUrl ? (
                            <img
                              src={gRev.authorPhotoUrl}
                              alt={gRev.authorName}
                              referrerPolicy="no-referrer"
                              className="w-10 h-10 rounded-full object-cover border border-[#E5E7EB] shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-[#111111] text-white font-space text-[13px] font-bold flex items-center justify-center shrink-0">
                              {gRev.authorName.slice(0, 1).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <h3 className="font-anton text-[20px] text-[#121215] uppercase tracking-wide leading-none truncate">
                              {gRev.authorName}
                            </h3>
                            <p className="font-space text-[10px] font-bold text-primary-container uppercase tracking-[0.14em] mt-1">
                              GOOGLE MAPS REVIEW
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
                              className={`material-symbols-filled text-[16px] ${
                                s <= gRev.rating ? 'text-primary-container' : 'text-[#D4D4D8]'
                              }`}
                            >
                              star
                            </span>
                          ))}
                        </div>
                      </div>

                      <p className="font-hanken text-[14px] text-[#27272A] leading-relaxed">
                        {gRev.text ? `“${gRev.text}”` : 'Rated JMC CarMoto on Google Maps.'}
                      </p>
                    </div>
                  </div>

                  <a
                    href={gRev.googleMapsUri}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full bg-[#121215] text-[#FFFFFF] px-5 py-3.5 flex items-center justify-between group-hover:bg-primary-container transition-colors text-left"
                  >
                    <span className="font-space text-[11px] font-extrabold uppercase tracking-[0.14em]">
                      VIEW ON GOOGLE MAPS
                    </span>
                    <span className="material-symbols-outlined text-[18px]">north_east</span>
                  </a>
                </article>
              ))}
            </div>
          ) : filteredRiderReviews.length === 0 ? (
            <div className="py-12 px-6 bg-[#FAFAFA] border border-dashed border-[#D4D4D8] flex flex-col items-center justify-center text-center">
              <span className="material-symbols-outlined text-[38px] text-[#A1A1AA] mb-2">
                rate_review
              </span>
              <p className="font-anton text-[22px] sm:text-[26px] uppercase tracking-wide text-[#111111] leading-none">
                NO REVIEWS AVAILABLE
              </p>
              <p className="font-hanken text-[13px] text-[#6B7280] mt-1.5 max-w-md">
                Verified rider reviews and showroom dispatches will appear here once published.
              </p>
            </div>
          ) : (
          <div
            ref={reviewsCarouselRef}
            className="flex items-stretch gap-4 overflow-x-auto no-scrollbar pb-3 scroll-smooth snap-x snap-mandatory lg:grid lg:grid-cols-3 lg:gap-7 lg:overflow-visible lg:pb-0"
          >
            {filteredRiderReviews.map((review, idx) => {
              const matchedMotor =
                dbProducts.find((m) => m.id === review.motorId) ??
                CATALOG_PRODUCTS.find((m) => m.id === review.motorId) ??
                NEW_ARRIVAL_MOTORS[0];
              return (
                <article
                  key={review.id}
                  style={{ '--reveal-delay': `${Math.min(idx, 5) * 80}ms` } as React.CSSProperties}
                  className="w-[276px] sm:w-[330px] md:w-[360px] lg:w-auto shrink-0 snap-start bg-[#F8F9FA] border border-[#121215]/20 flex flex-col justify-between hover:border-primary-container transition-all duration-200 group shadow-[4px_4px_0px_#121215] moto-card-hover new-arrival-reveal-card"
                >
                  <div>
                    {/* Compact Verified Release Header Strip */}
                    <div className="bg-[#FFFFFF] border-b border-[#121215]/15 px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="bg-primary-container text-[#FFFFFF] px-2.5 py-1 font-space text-[9.5px] font-bold uppercase tracking-[0.12em]">
                        {review.releaseBay}
                      </span>
                      <span className="bg-[#121215] text-white font-space text-[9px] font-bold px-2 py-0.5 uppercase tracking-wider tabular-nums">
                        {review.dateTag}
                      </span>
                    </div>

                    {/* Review Card Content Body */}
                    <div className="p-6 space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <h3 className="font-anton text-[22px] text-[#121215] uppercase tracking-wide leading-none">
                            {review.riderName}
                          </h3>
                          <p className="font-space text-[11px] font-bold text-primary-container uppercase tracking-[0.14em] mt-1">
                            {review.city}
                          </p>
                        </div>

                        <div
                          className="flex items-center gap-0.5 text-primary-container"
                          aria-label="5 out of 5 stars"
                        >
                          {[0, 1, 2, 3, 4].map((s) => (
                            <span
                              key={s}
                              className="material-symbols-filled text-[16px] text-primary-container"
                            >
                              star
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Verified Unit Spec Callout Box */}
                      <div className="bg-[#121215]/[0.04] p-3 border-l-2 border-primary-container">
                        <div className="font-space text-[10px] font-bold text-[#52525B] uppercase tracking-wider">
                          Verified Unit Spec:
                        </div>
                        <div className="font-space text-[12px] text-[#121215] uppercase font-extrabold mt-0.5">
                          {review.unitSpec}
                        </div>
                        <div className="font-space text-[10px] font-bold text-primary-container mt-1 uppercase tracking-wider">
                          {review.telemetryBadge}
                        </div>
                      </div>

                      <p className="font-hanken text-[14px] text-[#27272A] leading-relaxed">
                        &ldquo;{review.quote}&rdquo;
                      </p>
                    </div>
                  </div>

                  {/* Bottom Spec Strip Button — Opens the Telemetry Preview Modal for that Machine */}
                  <button
                    type="button"
                    onClick={() => openProductPreviewModal(matchedMotor)}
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
              );
            })}
          </div>
          )}

          {/* BOTTOM CALLOUT ACTION BAR & SELL YOUR CAR / MOTORCYCLE APPRAISAL DRAWER */}
          <div className="mt-12 bg-[#121215] text-[#FFFFFF] p-6 sm:p-10 border border-[#27272A]">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="space-y-1.5">
                <div className="text-primary-container font-space text-[11px] font-bold uppercase tracking-[0.2em]">
                  [ WE BUY CARS &amp; MOTORCYCLES • FAST CASH APPRAISAL ]
                </div>
                <h3 className="font-anton text-[26px] sm:text-[32px] uppercase tracking-wide leading-tight">
                  SELLING YOUR CAR OR MOTORCYCLE? WE BUY CLEAN UNITS FOR INSTANT CASH OR TRADE-IN
                </h3>
                <p className="font-hanken text-[13px] text-[#A1A1AA]">
                  Accepting registered cars, 4x4 pickups, SUVs, scooters, underbones, and big bikes — fast evaluation &amp; same-day payout in Toril &amp; Polomolok.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowSellUnitForm((prev) => !prev);
                  if (sellSubmittedOffer) setSellSubmittedOffer(null);
                }}
                className="bg-primary-container hover:bg-[#B91C1C] text-[#FFFFFF] font-anton text-[18px] px-7 py-3.5 uppercase tracking-wider transition-all shadow-[4px_4px_0px_#FFFFFF] shrink-0"
              >
                {showSellUnitForm ? 'CLOSE SELL FORM ×' : 'SELL YOUR UNIT ↗'}
              </button>
            </div>

            {showSellUnitForm && (
              <div className="mt-8 pt-6 border-t border-white/15">
                {sellSubmittedOffer ? (
                  <div className="bg-[#18181B] border border-primary-container/60 p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                    <div className="space-y-2">
                      <div className="font-space text-[11px] font-bold uppercase tracking-[0.2em] text-primary-container">
                        [ APPRAISAL REQUEST RECEIVED • REF #{sellSubmittedOffer.refId} ]
                      </div>
                      <h4 className="font-anton text-[22px] uppercase tracking-wide text-white">
                        THANK YOU, {sellSubmittedOffer.sellerName}! WE ARE REVIEWING YOUR{' '}
                        {sellSubmittedOffer.vehicleType === 'car' ? 'CAR' : 'MOTORCYCLE'} OFFER.
                      </h4>
                      <p className="font-hanken text-[13px] text-[#D4D4D8]">
                        Unit: <span className="font-bold text-white">{sellSubmittedOffer.unitModel}</span> •
                        Asking: <span className="font-bold text-white">{sellSubmittedOffer.askingPrice}</span> •
                        Papers: <span className="font-bold text-white">{sellSubmittedOffer.paperStatus}</span> •
                        Branch: <span className="font-bold text-white">{sellSubmittedOffer.branch}</span>
                      </p>
                      <p className="font-hanken text-[12px] text-[#A1A1AA]">
                        Our buying team will reach out to <span className="text-white font-semibold">{sellSubmittedOffer.sellerPhone}</span>. For urgent cash offers, call{' '}
                        <a href="tel:09765907044" className="text-primary-container font-bold underline">
                          0976-590-7044
                        </a>{' '}
                        or message us on{' '}
                        <a
                          href={
                            formatExternalUrl(siteProfile.facebookUrl) ||
                            'https://www.facebook.com/jmccarmoto055'
                          }
                          target="_blank"
                          rel="noreferrer"
                          className="text-primary-container font-bold underline"
                        >
                          Facebook Messenger
                        </a>.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSellSubmittedOffer(null)}
                      className="bg-[#FFFFFF] hover:bg-primary-container text-[#121215] hover:text-white font-anton text-[15px] px-5 py-3 uppercase tracking-wider transition-colors shrink-0"
                    >
                      SUBMIT ANOTHER UNIT →
                    </button>
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!sellUnitModel.trim() || !sellSellerName.trim() || !sellSellerPhone.trim()) return;
                      const refId = `JMC-BUY-${Math.floor(1000 + Math.random() * 9000)}`;
                      setSellSubmittedOffer({
                        refId,
                        vehicleType: sellVehicleType,
                        unitModel: sellUnitModel.trim().toUpperCase(),
                        askingPrice: sellAskingPrice.trim() || 'OPEN FOR APPRAISAL',
                        paperStatus: sellPaperStatus,
                        sellerName: sellSellerName.trim().toUpperCase(),
                        sellerPhone: sellSellerPhone.trim(),
                        branch: sellBranch,
                      });
                      setSellUnitModel('');
                      setSellAskingPrice('');
                      setSellSellerName('');
                      setSellSellerPhone('');
                      setSellConditionNotes('');
                    }}
                    className="grid grid-cols-1 md:grid-cols-12 gap-4"
                  >
                    <div className="md:col-span-3">
                      <label className="block font-space text-[10px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1.5">
                        UNIT TYPE (WE BUY BOTH)
                      </label>
                      <select
                        value={sellVehicleType}
                        onChange={(e) => setSellVehicleType(e.target.value as 'car' | 'motorcycle')}
                        className="w-full h-11 px-3 bg-[#18181B] border border-[#3F3F46] font-space text-[12px] font-bold text-white uppercase focus:outline-none focus:border-primary-container"
                      >
                        <option value="motorcycle">MOTORCYCLE / SCOOTER / BIG BIKE</option>
                        <option value="car">CAR / SUV / 4X4 PICKUP</option>
                      </select>
                    </div>

                    <div className="md:col-span-4">
                      <label className="block font-space text-[10px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1.5">
                        YEAR, MAKE &amp; MODEL
                      </label>
                      <input
                        type="text"
                        required
                        value={sellUnitModel}
                        onChange={(e) => setSellUnitModel(e.target.value)}
                        placeholder={
                          sellVehicleType === 'car'
                            ? 'e.g. 2022 Toyota Hilux Conquest 4x4'
                            : 'e.g. 2023 Yamaha NMAX 155 ABS'
                        }
                        className="w-full h-11 px-3.5 bg-[#18181B] border border-[#3F3F46] font-space text-[12px] text-white placeholder-[#71717A] focus:outline-none focus:border-primary-container"
                      />
                    </div>

                    <div className="md:col-span-2">
                      <label className="block font-space text-[10px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1.5">
                        ASKING PRICE (₱)
                      </label>
                      <input
                        type="text"
                        value={sellAskingPrice}
                        onChange={(e) => setSellAskingPrice(e.target.value)}
                        placeholder="e.g. ₱115,000"
                        className="w-full h-11 px-3.5 bg-[#18181B] border border-[#3F3F46] font-space text-[12px] text-white placeholder-[#71717A] focus:outline-none focus:border-primary-container"
                      />
                    </div>

                    <div className="md:col-span-3">
                      <label className="block font-space text-[10px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1.5">
                        OR / CR PAPERS STATUS
                      </label>
                      <select
                        value={sellPaperStatus}
                        onChange={(e) => setSellPaperStatus(e.target.value)}
                        className="w-full h-11 px-3 bg-[#18181B] border border-[#3F3F46] font-space text-[12px] font-bold text-white uppercase focus:outline-none focus:border-primary-container"
                      >
                        <option value="Complete Original OR/CR">COMPLETE ORIGINAL OR/CR</option>
                        <option value="Open Deed of Sale + Original OR/CR">OPEN DEED OF SALE + OR/CR</option>
                        <option value="Encumbered / Bank Balance">ENCUMBERED / ASSUME BALANCE</option>
                      </select>
                    </div>

                    <div className="md:col-span-3">
                      <label className="block font-space text-[10px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1.5">
                        YOUR NAME
                      </label>
                      <input
                        type="text"
                        required
                        value={sellSellerName}
                        onChange={(e) => setSellSellerName(e.target.value)}
                        placeholder="e.g. Juan Dela Cruz"
                        className="w-full h-11 px-3.5 bg-[#18181B] border border-[#3F3F46] font-space text-[12px] text-white placeholder-[#71717A] focus:outline-none focus:border-primary-container"
                      />
                    </div>

                    <div className="md:col-span-3">
                      <label className="block font-space text-[10px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1.5">
                        MOBILE NUMBER
                      </label>
                      <input
                        type="tel"
                        required
                        value={sellSellerPhone}
                        onChange={(e) => setSellSellerPhone(e.target.value)}
                        placeholder="e.g. 0917-123-4567"
                        className="w-full h-11 px-3.5 bg-[#18181B] border border-[#3F3F46] font-space text-[12px] text-white placeholder-[#71717A] focus:outline-none focus:border-primary-container"
                      />
                    </div>

                    <div className="md:col-span-3">
                      <label className="block font-space text-[10px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1.5">
                        INSPECTION LOCATION
                      </label>
                      <select
                        value={sellBranch}
                        onChange={(e) => setSellBranch(e.target.value)}
                        className="w-full h-11 px-3 bg-[#18181B] border border-[#3F3F46] font-space text-[12px] font-bold text-white uppercase focus:outline-none focus:border-primary-container"
                      >
                        <option value="JMC CARMOTO TORIL BAY (DAVAO)">TORIL SHOWROOM (DAVAO)</option>
                        <option value="JMC CARMOTO POLOMOLOK HUB">POLOMOLOK HUB (SOUTH COT.)</option>
                        <option value="HOME / MEETUP APPRAISAL">HOME / MEETUP APPRAISAL</option>
                      </select>
                    </div>

                    <div className="md:col-span-3">
                      <label className="block font-space text-[10px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1.5">
                        MILEAGE &amp; CONDITION NOTES
                      </label>
                      <input
                        type="text"
                        value={sellConditionNotes}
                        onChange={(e) => setSellConditionNotes(e.target.value)}
                        placeholder="e.g. 12k km, all stock, first owner"
                        className="w-full h-11 px-3.5 bg-[#18181B] border border-[#3F3F46] font-hanken text-[13px] text-white placeholder-[#71717A] focus:outline-none focus:border-primary-container"
                      />
                    </div>

                    <div className="md:col-span-12 flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
                      <div className="font-space text-[11px] text-[#A1A1AA] uppercase tracking-wider">
                        CASH PAYOUT OR TRADE-IN AVAILABLE • DIRECT CALL:{' '}
                        <a href="tel:09765907044" className="text-white font-bold hover:text-primary-container">
                          0976-590-7044
                        </a>
                      </div>
                      <button
                        type="submit"
                        className="h-11 px-8 bg-[#FFFFFF] hover:bg-primary-container text-[#121215] hover:text-white font-anton text-[16px] uppercase tracking-wider transition-colors shrink-0"
                      >
                        SUBMIT UNIT FOR APPRAISAL →
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      </section>
      )}

      {/* ==========================================
          TIER 10: MULTI-SECTION FOOTER WITH 6 SERVICE TILES,
          NEWSLETTER & RIGHT-SIDE INTERACTIVE SHOWROOM MAP
      =========================================== */}
      <footer
        ref={footerSectionRef}
        className={`w-full bg-[#FFFFFF] text-[#111111] border-t border-[#E5E7EB] mt-auto new-arrival-anim-section ${
          footerSectionInView ? 'is-in-view' : ''
        }`}
      >
        <div className="w-full max-w-[1440px] mx-auto px-6 md:px-10 pt-10 pb-12">
          {/* TOP ROW: 4 Dealership Assurance & Quick-Action Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 pb-10 border-b border-[#E5E7EB]">
            {[
              {
                label: 'Book a Showroom Visit',
                sublabel: 'Inspect units & test ride in Toril or Polomolok',
                action: () => setShowPromoModal(true),
                icon: 'calendar_month',
              },
              {
                label: 'Showroom Locations',
                sublabel: 'Toril, Davao City & Polomolok, South Cotabato',
                action: () => {
                  const mapEl = document.getElementById('footer-showroom-map');
                  mapEl?.scrollIntoView({ behavior: 'smooth' });
                },
                icon: 'location_on',
              },
              {
                label: 'Buy • Sell • Trade-In',
                sublabel: 'Cash deals, unit swaps & 3–4 yr financing',
                action: () => setShowPromoModal(true),
                icon: 'swap_horiz',
              },
              {
                label: 'Complete OR/CR & Warranty',
                sublabel: 'Road-tested units with papers & freebies',
                action: () => navigateToAboutPage(),
                icon: 'verified_user',
              },
            ].map((tile, idx) => (
              <button
                key={tile.label}
                type="button"
                onClick={tile.action}
                style={{ '--reveal-delay': `${idx * 55}ms` } as React.CSSProperties}
                className="bg-[#111114] hover:bg-[#18181D] text-white border border-[#27272A] hover:border-primary-container transition-colors p-4 flex items-center gap-3.5 text-left group new-arrival-reveal-card"
              >
                <div className="w-11 h-11 shrink-0 bg-primary-container/15 border border-primary-container/35 text-primary-container group-hover:bg-primary-container group-hover:text-white flex items-center justify-center transition-colors">
                  <span className="material-symbols-outlined text-[22px]">{tile.icon}</span>
                </div>
                <div className="min-w-0">
                  <span className="block font-space text-[12px] font-bold uppercase tracking-wider text-white">
                    {tile.label}
                  </span>
                  <span className="block font-hanken text-[12px] text-[#A1A1AA] leading-snug mt-0.5 line-clamp-2">
                    {tile.sublabel}
                  </span>
                </div>
              </button>
            ))}
          </div>

          {/* MAIN FOOTER CONTENT GRID: Contact Us + About + Customer Service + Newsletter + Right Side Map */}
          <div
            style={{ '--reveal-delay': '140ms' } as React.CSSProperties}
            className="pt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-6 items-start new-arrival-reveal-header"
          >
            {/* Column 1: Contact Us (2 cols) */}
            <div className="lg:col-span-2 space-y-4">
              <h3 className="font-space font-bold text-[13px] text-[#111111]">Contact Us</h3>

              <div className="space-y-1">
                <p className="font-space font-bold text-[12px] text-[#111111]">Operational Hours</p>
                <p className="font-hanken text-[13px] text-[#3F3F46] leading-relaxed">
                  {siteProfile.operationalHours}
                </p>
                <p className="font-hanken text-[12px] text-[#52525B] leading-snug">
                  {siteProfile.addressLine}
                </p>
              </div>

              <div className="space-y-1 pt-1">
                <p className="font-space font-bold text-[12px] text-[#111111]">Customer Service</p>
                <p className="font-hanken text-[13px] text-[#3F3F46]">
                  Email:{' '}
                  <a
                    href={`mailto:${siteProfile.contactEmail}`}
                    className="underline hover:text-primary-container transition-colors"
                  >
                    {siteProfile.contactEmail}
                  </a>
                </p>
                <p className="font-hanken text-[13px] text-[#3F3F46] tabular-nums">
                  Hotlines: {siteProfile.contactPhone}
                </p>
              </div>
            </div>

            {/* Column 2: Dealership (2 cols) */}
            <div className="lg:col-span-2 space-y-3">
              <h3 className="font-space font-bold text-[13px] text-[#111111]">Dealership</h3>
              <ul className="space-y-2.5 font-hanken text-[13px] text-[#3F3F46]">
                <li>
                  <button
                    type="button"
                    onClick={() => navigateToAboutPage()}
                    className="hover:text-primary-container transition-colors"
                  >
                    About {siteProfile.siteName}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigateToProductsPage('motors')}
                    className="hover:text-primary-container transition-colors"
                  >
                    Browse Motorcycles
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigateToProductsPage('cars')}
                    className="hover:text-primary-container transition-colors"
                  >
                    Browse Cars &amp; 4x4
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigateToReviewsPage()}
                    className="hover:text-primary-container transition-colors"
                  >
                    Verified Buyer Reviews
                  </button>
                </li>
              </ul>
            </div>

            {/* Column 3: Buyer Services (2 cols) */}
            <div className="lg:col-span-2 space-y-3">
              <h3 className="font-space font-bold text-[13px] text-[#111111]">Buyer Services</h3>
              <ul className="space-y-2.5 font-hanken text-[13px] text-[#3F3F46]">
                <li>
                  <button
                    type="button"
                    onClick={() => setShowPromoModal(true)}
                    className="hover:text-primary-container transition-colors"
                  >
                    Financing &amp; Installments
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setShowPromoModal(true)}
                    className="hover:text-primary-container transition-colors"
                  >
                    Trade-In &amp; Swap Appraisal
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigateToAboutPage()}
                    className="hover:text-primary-container transition-colors"
                  >
                    OR/CR &amp; Warranty Info
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setShowPromoModal(true)}
                    className="hover:text-primary-container transition-colors"
                  >
                    Book a Showroom Visit
                  </button>
                </li>
              </ul>
            </div>

            {/* Column 4: Follow Us Social Icons (1 col) */}
            <div className="lg:col-span-1 space-y-3.5">
              <h3 className="font-space font-bold text-[13px] text-[#111111]">
                Follow Us
              </h3>

              {/* Circular Black Social Media Icons */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                {(
                  [
                    {
                      name: 'Facebook',
                      url: siteProfile.facebookUrl,
                      path: 'M13.5 22v-8.2h2.8l.4-3.2h-3.2V8.5c0-.9.3-1.6 1.6-1.6h1.7V4.1c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.3H7.3v3.2h2.8V22h3.4z',
                    },
                    {
                      name: 'Instagram',
                      url: siteProfile.instagramUrl,
                      path: 'M12 7.3a4.7 4.7 0 1 0 0 9.4 4.7 4.7 0 0 0 0-9.4zm0 7.7a3 3 0 1 1 0-6 3 3 0 0 1 0 6zm6-7.9a1.1 1.1 0 1 1-2.2 0 1.1 1.1 0 0 1 2.2 0zM21.9 7.2c-.1-1.5-.4-2.8-1.5-3.9-1.1-1.1-2.4-1.4-3.9-1.5-1.5-.1-6.1-.1-7.6 0-1.5.1-2.8.4-3.9 1.5-1.1 1.1-1.4 2.4-1.5 3.9-.1 1.5-.1 6.1 0 7.6.1 1.5.4 2.8 1.5 3.9 1.1 1.1 2.4 1.4 3.9 1.5 1.5.1 6.1.1 7.6 0 1.5-.1 2.8-.4 3.9-1.5 1.1-1.1 1.4-2.4 1.5-3.9.1-1.5.1-6.1 0-7.6zm-2 9.3c-.3.8-.9 1.4-1.7 1.7-1.2.5-4 .4-5.3.4s-4.1.1-5.3-.4c-.8-.3-1.4-.9-1.7-1.7-.5-1.2-.4-4-.4-5.3s-.1-4.1.4-5.3c.3-.8.9-1.4 1.7-1.7 1.2-.5 4-.4 5.3-.4s4.1-.1 5.3.4c.8.3 1.4.9 1.7 1.7.5 1.2.4 4 .4 5.3s.1 4.1-.4 5.3z',
                    },
                    {
                      name: 'TikTok',
                      url: siteProfile.tiktokUrl,
                      path: 'M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64c.29 0 .58.04.86.12V9.4a6.33 6.33 0 0 0-.86-.06A6.34 6.34 0 0 0 3.14 15.7a6.34 6.34 0 0 0 10.82 4.48c1.14-1.15 1.85-2.73 1.85-4.48V8.76a8.26 8.26 0 0 0 4.78 1.52V6.84c-.34 0-.68-.05-1-.15z',
                    },
                    {
                      name: 'YouTube',
                      url: siteProfile.youtubeUrl,
                      path: 'M21.58 7.19a2.75 2.75 0 0 0-1.94-1.94C17.93 4.8 12 4.8 12 4.8s-5.93 0-7.64.45A2.75 2.75 0 0 0 2.42 7.19 28.8 28.8 0 0 0 2 12a28.8 28.8 0 0 0 .42 4.81 2.75 2.75 0 0 0 1.94 1.94c1.71.45 7.64.45 7.64.45s5.93 0 7.64-.45a2.75 2.75 0 0 0 1.94-1.94A28.8 28.8 0 0 0 22 12a28.8 28.8 0 0 0-.42-4.81zM10 15.2V8.8l5.5 3.2-5.5 3.2z',
                    },
                  ] as const
                )
                  .filter((item) => Boolean(item.url?.trim()))
                  .map((item) => (
                    <a
                      key={item.name}
                      href={formatExternalUrl(item.url)}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`${siteProfile.siteName} ${item.name}`}
                      title={`${siteProfile.siteName} ${item.name}`}
                      className="w-9 h-9 rounded-full bg-[#111111] hover:bg-primary-container text-white flex items-center justify-center transition-colors"
                    >
                      <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                        <path d={item.path} />
                      </svg>
                    </a>
                  ))}
              </div>
            </div>

            {/* Column 5 (Right Side): Interactive Showroom & Dyno Hub Map (5 cols) */}
            <div id="footer-showroom-map" className="lg:col-span-5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-space font-bold text-[13px] text-[#111111] flex items-center gap-1.5 shrink-0">
                  <span className="w-2 h-2 rounded-full bg-primary-container inline-block" />
                  <span>Showroom Map</span>
                </h3>

                {/* Interactive Branch Switcher Pills */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {footerMapBranches.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setActiveFooterMapBranchId(b.id)}
                      className={`px-2.5 py-1 font-space text-[10px] font-bold uppercase tracking-wider border transition-colors cursor-pointer ${
                        activeFooterMapLocation.id === b.id
                          ? 'bg-[#111111] text-white border-[#111111]'
                          : 'bg-[#F4F4F5] text-[#3F3F46] border-[#E5E7EB] hover:border-[#111111]'
                      }`}
                    >
                      {b.tabLabel}
                    </button>
                  ))}
                </div>
              </div>

              <div className="border border-[#D4D4D8] bg-[#F4F4F5] overflow-hidden">
                <div className="h-[230px] sm:h-[260px] w-full relative bg-[#E4E4E7]">
                  <iframe
                    title={`${siteProfile.siteName} ${activeFooterMapLocation.name} Map`}
                    src={buildOsmEmbedUrl(
                      activeFooterMapLocation.lat,
                      activeFooterMapLocation.lng,
                      activeFooterMapLocation.zoomDelta
                    )}
                    loading="lazy"
                    className="w-full h-full border-0"
                  />
                </div>
                <div className="p-2.5 bg-[#FFFFFF] border-t border-[#E5E7EB] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-space font-bold text-[11px] text-[#111111] truncate">
                      {activeFooterMapLocation.name}
                    </p>
                    <p className="font-hanken text-[11px] text-[#52525B] truncate">
                      {activeFooterMapLocation.address}
                    </p>
                  </div>
                  <a
                    href={
                      activeFooterMapLocation.directionsUrl ||
                      buildGoogleMapsDirectionsUrl(
                        activeFooterMapLocation.lat,
                        activeFooterMapLocation.lng,
                        activeFooterMapLocation.name
                      )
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
          </div>
        </div>

        {/* BOTTOM DARK SIGNATURE COPYRIGHT BAR */}
        <div className="w-full bg-[#111111] text-white border-t border-[#27272A]">
          <div className="w-full max-w-[1440px] mx-auto px-6 md:px-10 py-5 flex flex-col sm:flex-row justify-between items-center gap-4">
            <div className="flex flex-col sm:flex-row items-center gap-3">
              {siteProfile.logoUrl && (
                <img
                  src={siteProfile.logoUrl}
                  alt={siteProfile.siteName}
                  className="w-8 h-8 rounded-full object-cover border border-white/25 bg-white shrink-0"
                />
              )}
              <span className="font-anton text-[22px] leading-none tracking-widest text-white uppercase">
                {siteProfile.siteName}
              </span>
              <span className="font-space text-[11px] tracking-[0.05em] text-[#A1A1AA] text-center sm:text-left">
                {siteProfile.copyrightText}
              </span>
            </div>

            <div className="flex flex-wrap justify-center items-center gap-x-5 gap-y-1">
              {['SHOWROOM LOCATIONS', 'INSPECTION STANDARDS', 'FINANCING GUIDE', 'TERMS & PRIVACY'].map(
                (link) => (
                  <a
                    key={link}
                    href={`#${link.toLowerCase().replace(/\s+/g, '-')}`}
                    onClick={(e) => {
                      e.preventDefault();
                      setShowPromoModal(true);
                    }}
                    className="text-[#A1A1AA] hover:text-white uppercase tracking-wider font-space text-[10px] font-semibold transition-colors"
                  >
                    {link}
                  </a>
                )
              )}
            </div>
          </div>
        </div>
      </footer>



      {/* ==========================================
          ADMIN-CONFIGURED HOMEPAGE POP-UP ANNOUNCEMENT MODAL (CLEAN IMAGE OVERLAY)
      =========================================== */}
      {showAnnouncementPopup &&
        hasLoadedProfileFromDb &&
        popupAnnouncementConfig.enabled &&
        Boolean(popupAnnouncementConfig.activeItemId) && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="storefront-popup-announcement-title"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) dismissAnnouncementPopup();
          }}
        >
          {popupAnnouncementConfig.image ? (
            <div
              className={`w-full moto-modal-spring ${
                popupAnnouncementConfig.frameImage ? 'max-w-[540px]' : 'max-w-[460px]'
              }`}
            >
            <div
              style={
                popupAnnouncementConfig.frameImage
                  ? {
                      padding: `${((popupAnnouncementConfig.framePadding / 480) * 100).toFixed(2)}%`,
                    }
                  : undefined
              }
              className="relative w-full flex items-center justify-center"
            >
              <h2 id="storefront-popup-announcement-title" className="sr-only">
                {popupAnnouncementConfig.title}
              </h2>

              {/* Inner Poster Container (Fully Uncovered Inside the Outer Wreath Frame) */}
              <div className="relative z-20 w-full overflow-hidden rounded-xl shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
                {/* Full Edge-to-Edge Poster Image with Admin Scale/Position */}
                <img
                  src={popupAnnouncementConfig.image}
                  alt={popupAnnouncementConfig.title}
                  style={{
                    transform: `translate(${popupAnnouncementConfig.imageOffsetX}%, ${popupAnnouncementConfig.imageOffsetY}%) scale(${popupAnnouncementConfig.imageScale / 100}) rotate(${popupAnnouncementConfig.imageRotate || 0}deg)`,
                  }}
                  className="w-full h-auto max-h-[68dvh] object-contain block transition-transform duration-150"
                />
              </div>

              {/* Transparent Festive Wreath Frame Positioned OUTSIDE Around the Poster */}
              {popupAnnouncementConfig.frameImage && (
                <img
                  src={popupAnnouncementConfig.frameImage}
                  alt=""
                  aria-hidden="true"
                  style={{
                    transform: `translate(${popupAnnouncementConfig.frameOffsetX}%, ${popupAnnouncementConfig.frameOffsetY}%) scale(${popupAnnouncementConfig.frameScale / 100}) rotate(${popupAnnouncementConfig.frameRotate || 0}deg)`,
                  }}
                  className="pointer-events-none select-none absolute inset-0 w-full h-full object-fill z-30 drop-shadow-[0_14px_28px_rgba(0,0,0,0.7)] transition-transform duration-150"
                />
              )}

              {/* Floating Top-Right Close Button (Always Above Frame) */}
              <button
                type="button"
                onClick={dismissAnnouncementPopup}
                aria-label="Close announcement popup"
                className={`absolute z-40 w-9 h-9 rounded-full bg-black/80 hover:bg-primary-container text-white border border-white/40 flex items-center justify-center shadow-xl transition-colors ${
                  popupAnnouncementConfig.frameImage ? 'top-3 right-3 sm:top-4 sm:right-4' : 'top-2.5 right-2.5'
                }`}
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>

              {/* Floating CTA Button (Free-Positioned Anywhere on Pop-Up, 1:1 with Canvas Editor) */}
              {popupAnnouncementConfig.ctaAction !== 'none' && popupAnnouncementConfig.ctaLabel && (
                <button
                  type="button"
                  style={{
                    left: `${50 + popupAnnouncementConfig.ctaOffsetX}%`,
                    top: `${82 + popupAnnouncementConfig.ctaOffsetY}%`,
                    transform: `translate(-50%, -50%) scale(${popupAnnouncementConfig.ctaScale / 100}) rotate(${popupAnnouncementConfig.ctaRotate || 0}deg)`,
                    backgroundColor: popupAnnouncementConfig.ctaBgColor || '#DC2626',
                    color: popupAnnouncementConfig.ctaTextColor || '#FFFFFF',
                  }}
                  onClick={() => {
                    dismissAnnouncementPopup();
                    if (popupAnnouncementConfig.ctaAction === 'products') {
                      navigateToProductsPage('all');
                    } else if (popupAnnouncementConfig.ctaAction === 'cars') {
                      navigateToProductsPage('cars');
                    } else if (popupAnnouncementConfig.ctaAction === 'motors') {
                      navigateToProductsPage('motors');
                    } else if (popupAnnouncementConfig.ctaAction === 'about') {
                      navigateToAboutPage();
                    } else if (
                      popupAnnouncementConfig.ctaAction === 'external' &&
                      popupAnnouncementConfig.ctaUrl
                    ) {
                      window.open(
                        formatExternalUrl(popupAnnouncementConfig.ctaUrl),
                        '_blank',
                        'noopener,noreferrer'
                      );
                    }
                  }}
                  className="absolute z-40 min-h-[40px] px-7 py-2 hover:brightness-110 border border-white/40 font-space text-[12px] font-extrabold uppercase tracking-widest shadow-[0_8px_24px_rgba(0,0,0,0.75)] whitespace-nowrap transition-all"
                >
                  {popupAnnouncementConfig.ctaLabel} →
                </button>
              )}
            </div>
            </div>
          ) : (
            <div className="relative bg-[#161618] border border-white/25 max-w-md w-full max-h-[90dvh] flex flex-col overflow-hidden text-white shadow-2xl moto-modal-spring p-5 sm:p-6">
              <button
                type="button"
                onClick={dismissAnnouncementPopup}
                aria-label="Close announcement popup"
                className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/10 hover:bg-primary-container text-white flex items-center justify-center transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
              {popupAnnouncementConfig.badge && (
                <span className="inline-block self-start bg-primary-container text-white font-space text-[9px] font-extrabold px-2 py-0.5 tracking-widest uppercase">
                  {popupAnnouncementConfig.badge}
                </span>
              )}
              <h2
                id="storefront-popup-announcement-title"
                className="font-anton text-[24px] uppercase tracking-wide mt-2 pr-8 leading-tight"
              >
                {popupAnnouncementConfig.title}
              </h2>
              <p className="font-hanken text-[14px] text-[#E4E4E7] leading-relaxed whitespace-pre-line mt-3 overflow-y-auto">
                {popupAnnouncementConfig.message}
              </p>
              {popupAnnouncementConfig.ctaAction !== 'none' && popupAnnouncementConfig.ctaLabel && (
                <div className="mt-5 flex justify-center">
                  <button
                    type="button"
                    onClick={() => {
                      dismissAnnouncementPopup();
                      if (popupAnnouncementConfig.ctaAction === 'products') {
                        navigateToProductsPage('all');
                      } else if (popupAnnouncementConfig.ctaAction === 'cars') {
                        navigateToProductsPage('cars');
                      } else if (popupAnnouncementConfig.ctaAction === 'motors') {
                        navigateToProductsPage('motors');
                      } else if (popupAnnouncementConfig.ctaAction === 'about') {
                        navigateToAboutPage();
                      } else if (
                        popupAnnouncementConfig.ctaAction === 'external' &&
                        popupAnnouncementConfig.ctaUrl
                      ) {
                        window.open(
                          formatExternalUrl(popupAnnouncementConfig.ctaUrl),
                          '_blank',
                          'noopener,noreferrer'
                        );
                      }
                    }}
                    className="min-h-[40px] px-7 py-2 bg-primary-container hover:bg-white hover:text-[#111111] text-white font-space text-[11px] font-extrabold uppercase tracking-wider transition-colors"
                  >
                    {popupAnnouncementConfig.ctaLabel} →
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==========================================
          PROMO VOUCHER & DEALER ALLOCATION MODAL
      =========================================== */}
      {showPromoModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="moto-modal-title"
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowPromoModal(false);
          }}
        >
          <div className="bg-[#161618] border border-white/25 max-w-lg w-full max-h-[90dvh] flex flex-col overflow-hidden text-white shadow-2xl moto-modal-spring">
            {/* Fixed Modal Header (Close button always visible & accessible) */}
            <div className="flex items-start justify-between gap-3 p-4 sm:p-6 pb-3 sm:pb-4 border-b border-white/15 shrink-0">
              <div className="min-w-0">
                <span className="inline-block bg-primary-container text-white font-space text-[10px] font-bold px-2.5 py-0.5 tracking-widest uppercase">
                  {activeSlide.badgeText}
                </span>
                <h2
                  id="moto-modal-title"
                  className="font-anton text-[22px] sm:text-3xl uppercase tracking-wide mt-2 leading-tight break-words"
                >
                  {activeSlide.brandBox} — {activeSlide.bigNumber} {activeSlide.headlineSuffix}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowPromoModal(false)}
                aria-label="Close modal"
                className="w-9 h-9 flex items-center justify-center text-gray-300 hover:text-white hover:bg-white/10 border border-white/15 shrink-0 transition-colors"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {/* Scrollable Modal Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:px-6 sm:py-4 space-y-3 text-sm font-hanken">
              <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 bg-white/5 p-3">
                <div className="min-w-0">
                  <p className="font-space text-[11px] text-gray-400 uppercase">
                    {activeSlide.tier1Label}
                  </p>
                  <p className="font-anton text-lg sm:text-xl tracking-wide">{activeSlide.tier1Title}</p>
                  <p className="text-xs text-gray-300">
                    {activeSlide.tier1MinLabel} <strong>{activeSlide.tier1MinAmount}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyCode(activeSlide.tier1Code)}
                  className="w-full sm:w-auto min-h-[40px] px-3.5 py-2 bg-white text-[#111111] font-space text-xs font-bold uppercase tracking-wider hover:bg-primary-container hover:text-white transition-colors shrink-0"
                >
                  {copiedCode === activeSlide.tier1Code ? 'Copied!' : activeSlide.tier1Code}
                </button>
              </div>

              <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 bg-white/5 p-3">
                <div className="min-w-0">
                  <p className="font-space text-[11px] text-gray-400 uppercase">
                    {activeSlide.tier2Label}
                  </p>
                  <p className="font-anton text-lg sm:text-xl tracking-wide">{activeSlide.tier2Title}</p>
                  <p className="text-xs text-gray-300">
                    {activeSlide.tier2MinLabel} <strong>{activeSlide.tier2MinAmount}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyCode(activeSlide.tier2Code)}
                  className="w-full sm:w-auto min-h-[40px] px-3.5 py-2 bg-white text-[#111111] font-space text-xs font-bold uppercase tracking-wider hover:bg-primary-container hover:text-white transition-colors shrink-0"
                >
                  {copiedCode === activeSlide.tier2Code ? 'Copied!' : activeSlide.tier2Code}
                </button>
              </div>
            </div>

            {/* Fixed Modal Footer */}
            <div className="p-4 sm:p-6 pt-3 sm:pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-3 text-xs text-gray-400 shrink-0">
              <span className="leading-snug">Valid {activeSlide.dateRange} ({activeSlide.countdownText})</span>
              <button
                type="button"
                onClick={() => setShowPromoModal(false)}
                className="min-h-[40px] px-5 py-2 bg-primary-container hover:bg-white hover:text-[#111111] text-white font-space font-bold uppercase tracking-wider transition-colors shrink-0"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
      <AuthModal
        isOpen={isAuthModalOpen}
        initialMode={authModalMode}
        contextMessage={authModalMessage}
        guestMergePayload={{
          guestFavoriteIds: wishlistedIds,
          guestRecentSearches: recentSearches.map((r) => r.query),
          guestBuyerProfile: buyerProfile,
          guestId: getOrCreateGuestId(),
        }}
        onClose={() => setIsAuthModalOpen(false)}
        onAuthSuccess={handleAuthSuccess}
      />
      {logoutLoading && (
        <ProcessStepLoadingModal
          isOpen
          badge="ACCOUNT SECURITY"
          title="SIGNING OUT"
          subtitle={logoutLoading.subtitle}
          steps={logoutLoading.steps}
          currentStepIndex={logoutLoading.currentStepIndex}
          progressPercent={logoutLoading.progressPercent}
        />
      )}
      <ChatBotWidget
        vehicles={dbProducts.map((p) => ({
          id: p.id,
          brand: p.brand,
          name: p.name,
          price: p.price,
          numericPrice: p.numericPrice,
          categoryKey: p.categoryKey,
          categoryBadge: p.categoryBadge,
          image: p.image,
          isNewArrival: p.isNewArrival,
          hasActiveSale: Boolean(p.activeSale),
        }))}
        siteInfo={{
          siteName: siteProfile.siteName,
          contactPhone: siteProfile.contactPhone,
          contactEmail: siteProfile.contactEmail,
          operationalHours: siteProfile.operationalHours,
          addressLine: siteProfile.addressLine,
          facebookUrl: siteProfile.facebookUrl,
          googleReviewUrl: siteProfile.googleReviewUrl,
        }}
        userEmail={currentUser?.email || buyerProfile.email}
        isSignedIn={Boolean(currentUser)}
        onSelectVehicle={(vehicleId) => {
          const matched =
            dbProducts.find((m) => m.id === vehicleId) ||
            CATALOG_PRODUCTS.find((m) => m.id === vehicleId);
          if (matched) openProductPreviewModal(matched);
        }}
        onSearchCatalog={(query) => {
          setCatalogSearchQuery(query);
          navigateToProductsPage('all');
        }}
        onBrowseCategory={(cat) => navigateToProductsPage(cat)}
        onOpenAuth={(mode) => openAuthModal(mode)}
        onOpenFavorites={() => navigateToFavoritesPage()}
        onOpenBookVisit={() => setShowPromoModal(true)}
        onScrollToMap={() => {
          const el = document.getElementById('footer-showroom-map');
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          } else {
            transitionView(() => setActivePage('home'));
            window.setTimeout(() => {
              document
                .getElementById('footer-showroom-map')
                ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }, 350);
          }
        }}
      />
    </div>
  );
}

export default App;
