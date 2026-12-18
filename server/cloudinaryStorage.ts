import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

function loadDotEnv(): Record<string, string> {
  const result: Record<string, string> = {};
  const envPath = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return result;
  try {
    const content = fs.readFileSync(envPath, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eqIdx = line.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = line.slice(0, eqIdx).trim();
      let val = line.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (key && val) result[key] = val;
    }
  } catch {
    // ignore
  }
  return result;
}

function getCloudinaryConfig(): CloudinaryConfig | null {
  const fileEnv = loadDotEnv();
  const cloudinaryUrl = String(
    process.env.CLOUDINARY_URL || fileEnv.CLOUDINARY_URL || ''
  ).trim();
  if (cloudinaryUrl.startsWith('cloudinary://')) {
    try {
      const parsed = new URL(cloudinaryUrl);
      const cloudName = parsed.hostname.trim();
      const apiKey = decodeURIComponent(parsed.username || '').trim();
      const apiSecret = decodeURIComponent(parsed.password || '').trim();
      if (cloudName && apiKey && apiSecret) {
        return { cloudName, apiKey, apiSecret };
      }
    } catch {
      // fall through to individual vars
    }
  }

  const cloudName = String(
    process.env.CLOUDINARY_CLOUD_NAME || fileEnv.CLOUDINARY_CLOUD_NAME || ''
  ).trim();
  const apiKey = String(
    process.env.CLOUDINARY_API_KEY || fileEnv.CLOUDINARY_API_KEY || ''
  ).trim();
  const apiSecret = String(
    process.env.CLOUDINARY_API_SECRET || fileEnv.CLOUDINARY_API_SECRET || ''
  ).trim();

  if (!cloudName || !apiKey || !apiSecret) return null;
  return { cloudName, apiKey, apiSecret };
}

function signCloudinaryParams(params: Record<string, string>, apiSecret: string): string {
  const toSign = Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== '')
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return createHash('sha1').update(`${toSign}${apiSecret}`).digest('hex');
}

export function isCloudinaryConfigured(): boolean {
  return Boolean(getCloudinaryConfig());
}

/**
 * Adds automatic WebP/AVIF format & quality optimization (`f_auto,q_auto`) to a Cloudinary delivery URL.
 */
function optimizeCloudinaryDeliveryUrl(secureUrl: string): string {
  return secureUrl.replace('/image/upload/', '/image/upload/f_auto,q_auto/');
}

export async function uploadBufferToCloudinary(
  buffer: Buffer,
  contentType: string,
  folder = 'jmc-carmoto/products'
): Promise<string> {
  const cfg = getCloudinaryConfig();
  if (!cfg) {
    throw new Error('Cloudinary is not configured.');
  }

  const mime = contentType.toLowerCase().startsWith('image/')
    ? contentType.split(';')[0].trim()
    : 'image/jpeg';
  const dataUri = `data:${mime};base64,${buffer.toString('base64')}`;

  const timestamp = String(Math.floor(Date.now() / 1000));
  const signParams: Record<string, string> = {
    folder,
    timestamp,
  };
  const signature = signCloudinaryParams(signParams, cfg.apiSecret);

  const form = new URLSearchParams();
  form.set('file', dataUri);
  form.set('folder', folder);
  form.set('timestamp', timestamp);
  form.set('api_key', cfg.apiKey);
  form.set('signature', signature);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/upload`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
      signal: AbortSignal.timeout(25000),
    }
  );

  const json = (await res.json()) as {
    secure_url?: string;
    error?: { message?: string };
  };
  if (!res.ok || !json.secure_url) {
    throw new Error(json.error?.message || `Cloudinary upload failed (HTTP ${res.status})`);
  }

  return optimizeCloudinaryDeliveryUrl(json.secure_url);
}

/**
 * Extracts Cloudinary public_id from a delivery URL so deleted products can be cleaned up automatically.
 */
export function extractCloudinaryPublicId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (!parsed.hostname.endsWith('res.cloudinary.com')) return null;
    const match = parsed.pathname.match(/\/image\/upload\/(?:[^/]+,[^/]+\/)?(?:v\d+\/)?(.+)\.[a-z0-9]+$/i);
    return match?.[1] ? decodeURIComponent(match[1]) : null;
  } catch {
    return null;
  }
}

export async function deleteCloudinaryImageByUrl(rawUrl: string): Promise<void> {
  const cfg = getCloudinaryConfig();
  if (!cfg) return;
  const publicId = extractCloudinaryPublicId(rawUrl);
  if (!publicId) return;

  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = signCloudinaryParams({ public_id: publicId, timestamp }, cfg.apiSecret);

  const form = new URLSearchParams();
  form.set('public_id', publicId);
  form.set('timestamp', timestamp);
  form.set('api_key', cfg.apiKey);
  form.set('signature', signature);

  await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/destroy`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
      signal: AbortSignal.timeout(10000),
    }
  ).catch(() => {
    // Non-blocking cleanup
  });
}
