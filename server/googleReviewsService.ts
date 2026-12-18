import fs from 'node:fs';
import path from 'node:path';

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

export interface GoogleReviewsPayload {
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

function readDotEnvFile(): Record<string, string> {
  const result: Record<string, string> = {};
  try {
    const envPath = path.resolve(process.cwd(), '.env');
    if (!fs.existsSync(envPath)) return result;
    const raw = fs.readFileSync(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      result[key] = val;
    }
  } catch {
    // Ignore .env read errors
  }
  return result;
}

function getEnv(key: string): string {
  const fromProc = (process.env[key] || '').trim();
  if (fromProc) return fromProc;
  return (readDotEnvFile()[key] || '').trim();
}

export function extractPlaceIdFromReviewUrl(rawUrl?: string): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  if (!/^https?:\/\//i.test(trimmed) && /^[A-Za-z0-9_-]{12,}$/.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    const paramId = parsed.searchParams.get('placeid') || parsed.searchParams.get('place_id');
    if (paramId && /^[A-Za-z0-9_-]{12,}$/.test(paramId.trim())) {
      return paramId.trim();
    }
  } catch {
    // Ignore invalid URL
  }
  return '';
}

export function getGooglePlacesConfig(siteProfileReviewUrl?: string): {
  apiKey: string;
  placeId: string;
  missing: string[];
} {
  const apiKey = getEnv('GOOGLE_PLACES_API_KEY');
  const placeId =
    getEnv('GOOGLE_PLACE_ID') || extractPlaceIdFromReviewUrl(siteProfileReviewUrl);
  const missing: string[] = [];
  if (!apiKey) missing.push('GOOGLE_PLACES_API_KEY');
  if (!placeId) missing.push('GOOGLE_PLACE_ID');
  return { apiKey, placeId, missing };
}

export async function fetchGooglePlaceReviews(params: {
  apiKey: string;
  placeId: string;
}): Promise<GoogleReviewsPayload> {
  const { apiKey, placeId } = params;
  const endpoint = `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`;

  const response = await fetch(endpoint, {
    method: 'GET',
    headers: {
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': 'displayName,rating,userRatingCount,googleMapsUri,reviews',
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Google Places API error (${response.status}): ${errText.slice(0, 240)}`);
  }

  const data = (await response.json()) as {
    displayName?: { text?: string };
    rating?: number;
    userRatingCount?: number;
    googleMapsUri?: string;
    reviews?: Array<{
      name?: string;
      rating?: number;
      relativePublishTimeDescription?: string;
      publishTime?: string;
      text?: { text?: string };
      originalText?: { text?: string };
      authorAttribution?: {
        displayName?: string;
        uri?: string;
        photoUri?: string;
      };
      googleMapsUri?: string;
    }>;
  };

  const placeName = data.displayName?.text || 'JMC CarMoto';
  const rating = typeof data.rating === 'number' ? Number(data.rating.toFixed(1)) : 0;
  const userRatingCount = Number(data.userRatingCount || 0);
  const googleMapsUri =
    data.googleMapsUri || `https://www.google.com/maps/place/?q=place_id:${encodeURIComponent(placeId)}`;
  const writeReviewUrl = `https://search.google.com/local/writereview?placeid=${encodeURIComponent(placeId)}`;

  const reviews: GooglePlaceReviewItem[] = (Array.isArray(data.reviews) ? data.reviews : []).map(
    (rev, idx) => ({
      id: rev.name || `google-rev-${placeId}-${idx}`,
      authorName: rev.authorAttribution?.displayName || 'Google Reviewer',
      authorPhotoUrl: rev.authorAttribution?.photoUri || '',
      authorProfileUrl: rev.authorAttribution?.uri || '',
      rating: Math.max(1, Math.min(5, Math.round(Number(rev.rating || 5)))),
      relativeTime: rev.relativePublishTimeDescription || '',
      publishTime: rev.publishTime || '',
      text: (rev.text?.text || rev.originalText?.text || '').trim(),
      googleMapsUri: rev.googleMapsUri || googleMapsUri,
    })
  );

  return {
    configured: true,
    source: 'google_places',
    placeId,
    placeName,
    rating,
    userRatingCount,
    googleMapsUri,
    writeReviewUrl,
    fetchedAt: new Date().toISOString(),
    reviews,
  };
}
