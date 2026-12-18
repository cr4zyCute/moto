export interface AboutPillarItem {
  id: string;
  code: string;
  badge: string;
  title: string;
  description: string;
  specLabel: string;
  specValue: string;
  locationTag: string;
  image: string;
  imageCaption: string;
}

export interface AboutStatItem {
  value: string;
  label: string;
}

export interface AboutSectionConfig {
  watermarkText: string;
  headlinePrefix: string;
  headlineStroke: string;
  headlineAccent: string;
  authorizedBrands: string;
  ctaTitle: string;
  ctaSubtitle: string;
  pillars: AboutPillarItem[];
  stats: AboutStatItem[];
}

export function createDefaultAboutSection(
  siteName = 'JMC CARMOTO',
  addressLine = 'Toril, Davao City & Polomolok, South Cotabato',
  aboutDescription = 'JMC CarMoto is Mindanao’s trusted dealership for quality pre-owned cars, 4x4 pickups, SUVs, scooters, underbones, and big bikes. Every unit comes inspected with complete OR/CR papers, free helmet, free full tank, free delivery options, and dealership warranty.'
): AboutSectionConfig {
  const safeName = siteName.trim() || 'JMC CARMOTO';
  const safeAddress = (addressLine.trim() || 'TORIL, DAVAO CITY & POLOMOLOK, SOUTH COTABATO').toUpperCase();
  return {
    watermarkText: 'CARMOTO',
    headlinePrefix: 'AUTHENTIC TRACK & STREET',
    headlineStroke: 'MOTORSPORT',
    headlineAccent: 'AUTHORITY',
    authorizedBrands: 'FEATURED BRANDS: YAMAHA • HONDA • SUZUKI • KAWASAKI • TOYOTA • FORD',
    ctaTitle: `VISIT A ${safeName} SHOWROOM OR LOT`,
    ctaSubtitle:
      'Book a test ride, dyno run, or same-day unit release with our master mechanics.',
    pillars: [
      {
        id: 'heritage',
        code: '01 // OUR STORY',
        badge: 'TRUSTED MULTI-BRAND PRE-OWNED DEALERSHIP',
        title: 'BUILT FOR EVERY FILIPINO RIDER — FROM DAILY COMMUTE TO TRAIL & HIGHWAY',
        description: aboutDescription,
        specLabel: 'CURATED FLEET',
        specValue: 'Cars • 4x4 Pickups • Scooters • Underbones • Big Bikes',
        locationTag: safeAddress,
        image: '/uploads/jmc-about-motor-cb150x-clean.jpg',
        imageCaption: `${safeName} MOTORCYCLE LINEUP • DAVAO & MINDANAO`,
      },
      {
        id: 'dyno-lab',
        code: '02 // INSPECTION & RELEASE',
        badge: 'IN-HOUSE MASTER MECHANICS',
        title: 'INSPECTED PRE-OWNED UNITS, COMPLETE OR/CR & WARRANTY PROTECTION',
        description: `Every ${safeName} unit undergoes mechanical inspection and verification across engine, transmission, brakes, and legal documents. Motorcycle cash releases include free helmet, free full tank, free delivery options, and official dealership warranty.`,
        specLabel: 'SERVICE STANDARD',
        specValue: 'Complete Original OR/CR • Road-Tested • Cash & Financing',
        locationTag: 'FINANCING DESK • COMPLETE OR/CR & DOS ASSISTANCE',
        image: '/uploads/jmc-motor-versys-650.jpg',
        imageCaption: `${safeName} BIG BIKE & QUALITY INSPECTION BAY`,
      },
      {
        id: 'showrooms',
        code: '03 // BUY • SELL • TRADE',
        badge: 'TORIL & POLOMOLOK SHOWROOMS',
        title: 'WE BUY, WE SELL, WE TRADE — SAME-DAY RELEASE & FAST FINANCING',
        description: `Skip the hassle. ${safeName} offers transparent cash deals, 3-year & 4-year financing plans starting at low downpayment, trade-in evaluations for clean units, and direct delivery across Toril, Davao City, Polomolok, and South Cotabato.`,
        specLabel: 'CUSTOMER GUARANTEE',
        specValue: 'Registered Units • Good Condition • Complete Papers',
        locationTag: 'MINDANAO DELIVERIES • NATIONWIDE FINANCING',
        image: '/uploads/jmc-about-car-fj-cruiser-clean.jpg',
        imageCaption: `${safeName} CARS, PICKUPS & 4X4 SHOWROOM LOT`,
      },
    ],
    stats: [
      { value: '14', label: 'NATIONWIDE HUBS' },
      { value: '100%', label: 'VERIFIED & INSPECTED' },
      { value: '25K+', label: 'RIDERS EQUIPPED' },
      { value: '3-YR', label: 'LTO & WARRANTY' },
    ],
  };
}

export function normalizeAboutSection(
  raw: unknown,
  siteName = 'JMC CARMOTO',
  addressLine = 'Toril, Davao City & Polomolok, South Cotabato',
  aboutDescription?: string
): AboutSectionConfig {
  const defaults = createDefaultAboutSection(siteName, addressLine, aboutDescription);
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }
  const obj = raw as Partial<AboutSectionConfig>;

  const rawPillars = Array.isArray(obj.pillars) && obj.pillars.length > 0 ? obj.pillars : defaults.pillars;
  const pillars: AboutPillarItem[] = rawPillars.map((item, idx) => {
    const fallback = defaults.pillars[idx] ?? defaults.pillars[0];
    const p = (item && typeof item === 'object' ? item : {}) as Partial<AboutPillarItem>;
    return {
      id: typeof p.id === 'string' && p.id.trim() ? p.id.trim() : `pillar-${idx + 1}`,
      code: typeof p.code === 'string' ? p.code : fallback.code,
      badge: typeof p.badge === 'string' ? p.badge : fallback.badge,
      title: typeof p.title === 'string' ? p.title : fallback.title,
      description: typeof p.description === 'string' ? p.description : fallback.description,
      specLabel: typeof p.specLabel === 'string' ? p.specLabel : fallback.specLabel,
      specValue: typeof p.specValue === 'string' ? p.specValue : fallback.specValue,
      locationTag: typeof p.locationTag === 'string' ? p.locationTag : fallback.locationTag,
      image: typeof p.image === 'string' ? p.image : fallback.image,
      imageCaption: typeof p.imageCaption === 'string' ? p.imageCaption : fallback.imageCaption,
    };
  });

  const rawStats = Array.isArray(obj.stats) && obj.stats.length > 0 ? obj.stats : defaults.stats;
  const stats: AboutStatItem[] = rawStats.slice(0, 4).map((item, idx) => {
    const fallback = defaults.stats[idx] ?? { value: '0', label: 'STAT' };
    const s = (item && typeof item === 'object' ? item : {}) as Partial<AboutStatItem>;
    return {
      value: typeof s.value === 'string' ? s.value : fallback.value,
      label: typeof s.label === 'string' ? s.label : fallback.label,
    };
  });
  while (stats.length < 4) {
    stats.push(defaults.stats[stats.length] ?? { value: '0', label: 'STAT' });
  }

  return {
    watermarkText: typeof obj.watermarkText === 'string' ? obj.watermarkText : defaults.watermarkText,
    headlinePrefix: typeof obj.headlinePrefix === 'string' ? obj.headlinePrefix : defaults.headlinePrefix,
    headlineStroke: typeof obj.headlineStroke === 'string' ? obj.headlineStroke : defaults.headlineStroke,
    headlineAccent: typeof obj.headlineAccent === 'string' ? obj.headlineAccent : defaults.headlineAccent,
    authorizedBrands:
      typeof obj.authorizedBrands === 'string' ? obj.authorizedBrands : defaults.authorizedBrands,
    ctaTitle: typeof obj.ctaTitle === 'string' ? obj.ctaTitle : defaults.ctaTitle,
    ctaSubtitle: typeof obj.ctaSubtitle === 'string' ? obj.ctaSubtitle : defaults.ctaSubtitle,
    pillars,
    stats,
  };
}
