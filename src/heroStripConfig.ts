export interface HeroStripCard {
  id: string;
  vehicleType: 'car' | 'motor';
  brand: string;
  badgeText: string;
  badgeBg: string;
  badgeTextColor: string;
  title: string;
  subtitle: string;
  image: string;
  imageAlt: string;
  filterBrand: string;
}

export function createDefaultHeroStripCards(siteName = 'JMC CARMOTO'): HeroStripCard[] {
  const safeName = siteName.trim() || 'JMC CARMOTO';
  return [
    {
      id: 'strip-1',
      vehicleType: 'car',
      brand: 'TOYOTA',
      badgeText: 'TOYOTA • WORLD #1 CAR',
      badgeBg: '#E50012',
      badgeTextColor: '#FFFFFF',
      title: '100% GUARANTEED AUTHENTIC',
      subtitle: 'Direct from factory distributors',
      image: '/uploads/hero-strip-car-toyota.jpg',
      imageAlt: `Toyota flagship car showcase at ${safeName}`,
      filterBrand: 'TOYOTA',
    },
    {
      id: 'strip-2',
      vehicleType: 'motor',
      brand: 'HONDA',
      badgeText: 'HONDA • WORLD #1 MOTOR',
      badgeBg: '#FFFFFF',
      badgeTextColor: '#111111',
      title: 'TRACK-DAY TESTED',
      subtitle: 'Dynojet baseline & safety verified',
      image: '/uploads/hero-strip-motor-honda.jpg',
      imageAlt: `Honda flagship motorcycle showcase at ${safeName}`,
      filterBrand: 'HONDA',
    },
    {
      id: 'strip-3',
      vehicleType: 'car',
      brand: 'VOLKSWAGEN',
      badgeText: 'VOLKSWAGEN • WORLD #2 CAR',
      badgeBg: '#1D4ED8',
      badgeTextColor: '#FFFFFF',
      title: '3-YEAR WARRANTY',
      subtitle: 'Comprehensive factory protection',
      image: '/uploads/hero-strip-car-volkswagen.jpg',
      imageAlt: `Volkswagen flagship car showcase at ${safeName}`,
      filterBrand: 'VOLKSWAGEN',
    },
    {
      id: 'strip-4',
      vehicleType: 'motor',
      brand: 'YAMAHA',
      badgeText: 'YAMAHA • WORLD #2 MOTOR',
      badgeBg: '#0EA5E9',
      badgeTextColor: '#FFFFFF',
      title: 'FREE PRO INSTALLATION',
      subtitle: `At any ${safeName} showroom bay`,
      image: '/uploads/hero-strip-motor-yamaha.jpg',
      imageAlt: `Yamaha flagship motorcycle showcase at ${safeName}`,
      filterBrand: 'YAMAHA',
    },
  ];
}

export function normalizeHeroStripCards(raw: unknown, siteName = 'JMC CARMOTO'): HeroStripCard[] {
  const defaults = createDefaultHeroStripCards(siteName);
  if (!Array.isArray(raw) || raw.length === 0) {
    return defaults;
  }
  return defaults.map((fallback, idx) => {
    const item = (raw[idx] && typeof raw[idx] === 'object' ? raw[idx] : {}) as Partial<HeroStripCard>;
    return {
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : fallback.id,
      vehicleType: item.vehicleType === 'car' || item.vehicleType === 'motor' ? item.vehicleType : fallback.vehicleType,
      brand: typeof item.brand === 'string' ? item.brand : fallback.brand,
      badgeText: typeof item.badgeText === 'string' ? item.badgeText : fallback.badgeText,
      badgeBg: typeof item.badgeBg === 'string' && item.badgeBg.trim() ? item.badgeBg.trim() : fallback.badgeBg,
      badgeTextColor:
        typeof item.badgeTextColor === 'string' && item.badgeTextColor.trim()
          ? item.badgeTextColor.trim()
          : fallback.badgeTextColor,
      title: typeof item.title === 'string' ? item.title : fallback.title,
      subtitle: typeof item.subtitle === 'string' ? item.subtitle : fallback.subtitle,
      image: typeof item.image === 'string' ? item.image : fallback.image,
      imageAlt: typeof item.imageAlt === 'string' ? item.imageAlt : fallback.imageAlt,
      filterBrand: typeof item.filterBrand === 'string' ? item.filterBrand : fallback.filterBrand,
    };
  });
}
