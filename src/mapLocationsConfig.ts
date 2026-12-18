export interface MapBranchLocation {
  id: string;
  tabLabel: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  zoomDelta: number;
  directionsUrl: string;
}

export function buildOsmEmbedUrl(lat: number, lng: number, zoomDelta = 0.01): string {
  const safeLat = Number.isFinite(lat) ? Math.max(-85, Math.min(85, lat)) : 7.0235;
  const safeLng = Number.isFinite(lng) ? Math.max(-180, Math.min(180, lng)) : 125.502;
  const dLng = Number.isFinite(zoomDelta) && zoomDelta > 0 ? Math.max(0.002, Math.min(0.25, zoomDelta)) : 0.01;
  const dLat = dLng * 0.85;
  const minLng = (safeLng - dLng).toFixed(6);
  const minLat = (safeLat - dLat).toFixed(6);
  const maxLng = (safeLng + dLng).toFixed(6);
  const maxLat = (safeLat + dLat).toFixed(6);
  return `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(
    `${minLng},${minLat},${maxLng},${maxLat}`
  )}&layer=mapnik&marker=${encodeURIComponent(`${safeLat.toFixed(6)},${safeLng.toFixed(6)}`)}`;
}

export function buildGoogleMapsDirectionsUrl(lat: number, lng: number, fallbackQuery?: string): string {
  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${lat.toFixed(6)},${lng.toFixed(6)}`
    )}`;
  }
  const q = (fallbackQuery || 'Toril Davao City').trim();
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

/**
 * Extracts latitude and longitude from:
 * - Plain coordinates: "7.0235, 125.5020"
 * - Google Maps @lat,lng URLs: ".../@7.0235,125.5020,17z..."
 * - Google Maps !3dLAT!4dLNG URLs
 * - Google Maps ?q=lat,lng or ?query=lat,lng URLs
 * - OpenStreetMap #map=zoom/lat/lng or marker=lat,lng URLs
 */
export function parseCoordinatesFromInput(raw: string): { lat: number; lng: number } | null {
  const text = String(raw || '').trim();
  if (!text) return null;

  const isValid = (lat: number, lng: number) =>
    Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

  // 1. Google Maps !3dLAT!4dLNG (most exact pin coordinates in place URLs)
  const bangMatch = text.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/i);
  if (bangMatch) {
    const lat = Number(bangMatch[1]);
    const lng = Number(bangMatch[2]);
    if (isValid(lat, lng)) return { lat, lng };
  }

  // 2. Google Maps @lat,lng
  const atMatch = text.match(/@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
  if (atMatch) {
    const lat = Number(atMatch[1]);
    const lng = Number(atMatch[2]);
    if (isValid(lat, lng)) return { lat, lng };
  }

  // 3. Query param q=lat,lng or query=lat,lng or ll=lat,lng or marker=lat,lng
  const queryMatch = text.match(
    /(?:[?&](?:q|query|ll|center|marker)=)(-?\d+(?:\.\d+)?)(?:%2C|,)\s*(-?\d+(?:\.\d+)?)/i
  );
  if (queryMatch) {
    const lat = Number(queryMatch[1]);
    const lng = Number(queryMatch[2]);
    if (isValid(lat, lng)) return { lat, lng };
  }

  // 4. OpenStreetMap #map=zoom/lat/lng
  const osmMatch = text.match(/#map=\d+(?:\.\d+)?\/(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)/i);
  if (osmMatch) {
    const lat = Number(osmMatch[1]);
    const lng = Number(osmMatch[2]);
    if (isValid(lat, lng)) return { lat, lng };
  }

  // 5. Plain "lat, lng" or "lat lng"
  const plainMatch = text.match(/^(-?\d+(?:\.\d+)?)[,\s]+(-?\d+(?:\.\d+)?)$/);
  if (plainMatch) {
    const lat = Number(plainMatch[1]);
    const lng = Number(plainMatch[2]);
    if (isValid(lat, lng)) return { lat, lng };
  }

  return null;
}

export function createDefaultMapLocations(): MapBranchLocation[] {
  return [
    {
      id: 'toril',
      tabLabel: 'TORIL',
      name: 'Toril Davao Showroom',
      address: 'McArthur Highway, Toril, Davao City, Davao del Sur',
      lat: 7.0235,
      lng: 125.502,
      zoomDelta: 0.01,
      directionsUrl: 'https://www.google.com/maps/search/?api=1&query=Toril+Davao+City',
    },
    {
      id: 'polomolok',
      tabLabel: 'POLOMOLOK',
      name: 'Polomolok Main Lot',
      address: 'National Highway, Polomolok, South Cotabato',
      lat: 6.221,
      lng: 125.062,
      zoomDelta: 0.01,
      directionsUrl: 'https://www.google.com/maps/search/?api=1&query=Polomolok+South+Cotabato',
    },
    {
      id: 'mindanao',
      tabLabel: 'MINDANAO',
      name: 'Mindanao Express Hub',
      address: 'Davao • South Cotabato • Nationwide Enclosed Delivery',
      lat: 6.1164,
      lng: 125.1716,
      zoomDelta: 0.012,
      directionsUrl: 'https://www.google.com/maps/search/?api=1&query=General+Santos+City',
    },
  ];
}

export function normalizeMapLocations(raw: unknown): MapBranchLocation[] {
  const defaults = createDefaultMapLocations();
  if (!Array.isArray(raw) || raw.length === 0) {
    return defaults;
  }

  const normalized: MapBranchLocation[] = [];
  raw.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') return;
    const item = entry as Partial<MapBranchLocation>;
    const fallback = defaults[idx] || defaults[0];
    const latNum = Number(item.lat);
    const lngNum = Number(item.lng);
    const lat = Number.isFinite(latNum) && Math.abs(latNum) <= 90 ? latNum : fallback.lat;
    const lng = Number.isFinite(lngNum) && Math.abs(lngNum) <= 180 ? lngNum : fallback.lng;
    const zoomNum = Number(item.zoomDelta);
    const zoomDelta =
      Number.isFinite(zoomNum) && zoomNum >= 0.002 && zoomNum <= 0.25 ? zoomNum : 0.01;
    const name = typeof item.name === 'string' && item.name.trim() ? item.name.trim() : fallback.name;
    const tabLabel =
      typeof item.tabLabel === 'string' && item.tabLabel.trim()
        ? item.tabLabel.trim().toUpperCase()
        : name.split(/\s+/)[0]?.toUpperCase() || `BRANCH ${idx + 1}`;
    const address =
      typeof item.address === 'string' && item.address.trim() ? item.address.trim() : fallback.address;
    const id =
      typeof item.id === 'string' && item.id.trim()
        ? item.id.trim()
        : `branch-${idx + 1}`;
    const directionsUrl =
      typeof item.directionsUrl === 'string' && item.directionsUrl.trim()
        ? item.directionsUrl.trim()
        : buildGoogleMapsDirectionsUrl(lat, lng, `${name} ${address}`);

    normalized.push({
      id,
      tabLabel,
      name,
      address,
      lat,
      lng,
      zoomDelta,
      directionsUrl,
    });
  });

  return normalized.length > 0 ? normalized : defaults;
}
