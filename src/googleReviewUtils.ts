export interface GooglePlaceReviewItem {
  id: string;
  authorName: string;
  authorPhotoUrl: string;
  authorProfileUrl: string;
  rating: number;
  relativeTime: string;
  publishTime: string;
  text: string;
  googleMapsUri: string;
}

export interface GoogleReviewsData {
  configured: boolean;
  source: 'google_places' | 'unconfigured';
  placeId: string;
  placeName: string;
  rating: number;
  userRatingCount: number;
  googleMapsUri: string;
  writeReviewUrl: string;
  fetchedAt: string;
  reviews: GooglePlaceReviewItem[];
  missingConfig?: string[];
  error?: string;
}

export function resolveGoogleReviewHref(
  rawUrl?: string,
  siteName = 'JMC CarMoto',
  userEmail?: string
): string {
  const trimmed = String(rawUrl || '').trim();
  let baseHref = '';

  if (trimmed) {
    if (/^https?:\/\//i.test(trimmed)) {
      baseHref = trimmed;
    } else if (/^[A-Za-z0-9_-]{12,}$/.test(trimmed)) {
      baseHref = `https://search.google.com/local/writereview?placeid=${encodeURIComponent(trimmed)}`;
    } else {
      baseHref = `https://${trimmed}`;
    }
  } else {
    baseHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(siteName || 'JMC CarMoto')}`;
  }

  const cleanEmail = String(userEmail || '').trim().toLowerCase();
  if (cleanEmail && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
    try {
      const parsed = new URL(baseHref);
      if (parsed.hostname.endsWith('google.com')) {
        parsed.searchParams.set('authuser', cleanEmail);
        return parsed.toString();
      }
    } catch {
      // Fall back to baseHref if URL parsing fails
    }
  }

  return baseHref;
}

export function openGoogleReviewPopup(
  rawUrl?: string,
  siteName = 'JMC CarMoto',
  userEmail?: string
): void {
  const href = resolveGoogleReviewHref(rawUrl, siteName, userEmail);
  const screenW = window.screen?.availWidth || window.innerWidth || 1280;
  const screenH = window.screen?.availHeight || window.innerHeight || 800;
  const popupW = Math.min(560, Math.max(360, screenW - 40));
  const popupH = Math.min(720, Math.max(520, screenH - 80));
  const dualScreenLeft = window.screenLeft ?? window.screenX ?? 0;
  const dualScreenTop = window.screenTop ?? window.screenY ?? 0;
  const left = Math.max(0, Math.round(dualScreenLeft + (window.outerWidth - popupW) / 2));
  const top = Math.max(0, Math.round(dualScreenTop + (window.outerHeight - popupH) / 2));

  const features = `popup=yes,width=${popupW},height=${popupH},left=${left},top=${top},resizable=yes,scrollbars=yes`;
  const popup = window.open(href, 'jmcGoogleReviewPopup', features);
  if (popup) {
    popup.focus();
  } else {
    // Graceful fallback if browser blocks popups
    window.open(href, '_blank', 'noopener,noreferrer');
  }
}

export function buildFacebookMessengerUrl(
  facebookUrl?: string,
  prefillMessage?: string
): string {
  let handle = 'jmccarmoto055';
  const raw = String(facebookUrl || '').trim();
  if (raw) {
    try {
      const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
      const parsed = new URL(normalized);
      const segments = parsed.pathname
        .split('/')
        .map((s) => s.trim())
        .filter(Boolean);
      if (segments.length > 0 && !['profile.php', 'pages', 'share', 'reel'].includes(segments[0].toLowerCase())) {
        handle = segments[0];
      } else if (segments[0]?.toLowerCase() === 'profile.php') {
        const idParam = parsed.searchParams.get('id');
        if (idParam) handle = idParam;
      }
    } catch {
      if (/^[a-zA-Z0-9._-]+$/.test(raw)) {
        handle = raw;
      }
    }
  }
  const base = `https://m.me/${encodeURIComponent(handle)}`;
  const cleanMsg = String(prefillMessage || '').trim();
  return cleanMsg ? `${base}?text=${encodeURIComponent(cleanMsg)}` : base;
}
