import { DatabaseSync } from 'node:sqlite';
import { createHash, createPublicKey, randomBytes, randomInt, scryptSync, timingSafeEqual, verify as cryptoVerify } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';
import { normalizeAboutSection } from '../src/aboutSectionConfig.ts';
import { normalizeHeroStripCards } from '../src/heroStripConfig.ts';
import { normalizeMapLocations } from '../src/mapLocationsConfig.ts';
import { normalizePopupAnnouncement } from '../src/popupAnnouncementConfig.ts';
import {
  fetchLiveTursoAnalytics,
  fetchUploadedAssetFromTurso,
  getTursoSyncStatus,
  initTursoCloudSync,
  isTursoConfigured,
  saveUploadedAssetToTurso,
  scheduleTursoSync,
  syncTablesToTursoNow,
} from './tursoSync.ts';
import {
  deleteCloudinaryImageByUrl,
  isCloudinaryConfigured,
  uploadBufferToCloudinary,
} from './cloudinaryStorage.ts';
import {
  getAdminOwnerEmail,
  getEmailProviderStatus,
  maskEmailAddress,
  sendOtpEmail,
  sendPasswordChangedEmail,
  type OtpEmailPurpose,
} from './emailService.ts';
import {
  fetchGooglePlaceReviews,
  getGooglePlacesConfig,
  type GoogleReviewsPayload,
} from './googleReviewsService.ts';

const USE_TURSO_CLOUD_ONLY = isTursoConfigured();
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'motolocker.sqlite');
const UPLOADS_DIR = path.resolve(process.cwd(), 'public', 'uploads');

if (!USE_TURSO_CLOUD_ONLY && !fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// When Turso Cloud is configured, run pure in-memory cache hydrated directly from Turso Cloud (zero local SQLite file!)
const db = new DatabaseSync(USE_TURSO_CLOUD_ONLY ? ':memory:' : DB_PATH);
if (!USE_TURSO_CLOUD_ONLY) {
  db.exec('PRAGMA journal_mode = WAL;');
}
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA busy_timeout = 5000;');

// ==========================================
// 1. SQLITE SCHEMA DEFINITION
// ==========================================
db.exec(`
  CREATE TABLE IF NOT EXISTS admin_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password_salt TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'SUPER_ADMIN',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admin_sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    username TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    ip_address TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES admin_users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    sku TEXT NOT NULL,
    category_key TEXT NOT NULL,
    category_badge TEXT NOT NULL,
    transmission_type TEXT NOT NULL,
    brand TEXT NOT NULL,
    name TEXT NOT NULL,
    price TEXT NOT NULL,
    numeric_price INTEGER NOT NULL,
    monthly_price TEXT NOT NULL,
    engine_spec TEXT NOT NULL,
    power_spec TEXT NOT NULL,
    image TEXT NOT NULL,
    stock_branches TEXT NOT NULL,
    voucher_code TEXT NOT NULL,
    voucher_discount TEXT NOT NULL,
    description TEXT NOT NULL,
    colorways_json TEXT NOT NULL,
    telemetry_specs_json TEXT NOT NULL,
    gallery_images_json TEXT NOT NULL DEFAULT '[]',
    is_new_arrival INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS brands (
    name TEXT PRIMARY KEY,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS hero_slides (
    id TEXT PRIMARY KEY,
    sort_order INTEGER NOT NULL DEFAULT 1,
    category_key TEXT NOT NULL,
    brand_box TEXT NOT NULL,
    big_number TEXT NOT NULL,
    headline_suffix TEXT NOT NULL,
    badge_text TEXT NOT NULL,
    image TEXT NOT NULL,
    tier1_label TEXT NOT NULL,
    tier1_title TEXT NOT NULL,
    tier1_min_label TEXT NOT NULL,
    tier1_min_amount TEXT NOT NULL,
    tier1_code TEXT NOT NULL,
    tier2_label TEXT NOT NULL,
    tier2_title TEXT NOT NULL,
    tier2_min_label TEXT NOT NULL,
    tier2_min_amount TEXT NOT NULL,
    tier2_code TEXT NOT NULL,
    date_range TEXT NOT NULL,
    countdown_text TEXT NOT NULL,
    cta_text TEXT NOT NULL,
    fine_print TEXT NOT NULL,
    watermark TEXT NOT NULL,
    image_fit TEXT NOT NULL DEFAULT 'contain',
    image_position TEXT NOT NULL DEFAULT 'center center',
    image_scale INTEGER NOT NULL DEFAULT 100,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS short_reels (
    id TEXT PRIMARY KEY,
    sort_order INTEGER NOT NULL DEFAULT 1,
    title TEXT NOT NULL,
    bike_model TEXT NOT NULL,
    tag TEXT NOT NULL,
    badge TEXT NOT NULL,
    video_url TEXT NOT NULL,
    poster_url TEXT NOT NULL,
    likes TEXT NOT NULL,
    numeric_likes INTEGER NOT NULL DEFAULT 0,
    comments TEXT NOT NULL,
    shares TEXT NOT NULL,
    views TEXT NOT NULL,
    audio_track TEXT NOT NULL,
    date_label TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    actor TEXT NOT NULL,
    action TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id TEXT NOT NULL,
    summary TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS site_profile (
    id TEXT PRIMARY KEY,
    site_name TEXT NOT NULL,
    tagline TEXT NOT NULL,
    logo_url TEXT NOT NULL,
    top_announcement TEXT NOT NULL,
    contact_phone TEXT NOT NULL,
    contact_email TEXT NOT NULL,
    operational_hours TEXT NOT NULL,
    address_line TEXT NOT NULL,
    facebook_url TEXT NOT NULL,
    instagram_url TEXT NOT NULL DEFAULT '',
    tiktok_url TEXT NOT NULL DEFAULT '',
    youtube_url TEXT NOT NULL DEFAULT '',
    google_review_url TEXT NOT NULL DEFAULT '',
    about_badge TEXT NOT NULL,
    about_description TEXT NOT NULL,
    about_section_json TEXT NOT NULL DEFAULT '',
    hero_strip_json TEXT NOT NULL DEFAULT '',
    map_locations_json TEXT NOT NULL DEFAULT '',
    popup_announcement_json TEXT NOT NULL DEFAULT '',
    copyright_text TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS kpi_snapshots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    total_products INTEGER NOT NULL,
    total_slides INTEGER NOT NULL,
    total_inventory_value REAL NOT NULL,
    total_reels INTEGER NOT NULL,
    label TEXT NOT NULL DEFAULT '',
    recorded_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sale_campaigns (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    badge_text TEXT NOT NULL DEFAULT 'ON SALE',
    description TEXT NOT NULL DEFAULT '',
    default_discount_type TEXT NOT NULL DEFAULT 'percent',
    default_discount_value REAL NOT NULL DEFAULT 0,
    default_promo_downpayment TEXT NOT NULL DEFAULT '',
    is_active INTEGER NOT NULL DEFAULT 0,
    starts_at TEXT NOT NULL DEFAULT '',
    ends_at TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sale_campaign_items (
    id TEXT PRIMARY KEY,
    campaign_id TEXT NOT NULL,
    product_id TEXT NOT NULL,
    override_type TEXT NOT NULL DEFAULT 'inherit',
    override_value REAL NOT NULL DEFAULT 0,
    promo_downpayment TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(campaign_id, product_id),
    FOREIGN KEY (campaign_id) REFERENCES sale_campaigns(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS customer_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    password_salt TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    auth_provider TEXT NOT NULL DEFAULT 'local',
    google_sub TEXT NOT NULL DEFAULT '',
    full_name TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    location TEXT NOT NULL DEFAULT '',
    preferred_payment TEXT NOT NULL DEFAULT 'financing',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    last_login_at TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS customer_sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    email TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    ip_address TEXT NOT NULL,
    csrf_token TEXT NOT NULL DEFAULT '',
    user_agent_hash TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES customer_users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS customer_email_otps (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL,
    purpose TEXT NOT NULL,
    code_salt TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 5,
    consumed_at TEXT NOT NULL DEFAULT '',
    ip_address TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_customer_email_otps_lookup
    ON customer_email_otps(email, purpose, id DESC);

  CREATE TABLE IF NOT EXISTS user_favorites (
    user_id INTEGER NOT NULL,
    product_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (user_id, product_id),
    FOREIGN KEY (user_id) REFERENCES customer_users(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS guest_favorites (
    guest_id TEXT NOT NULL,
    product_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (guest_id, product_id),
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_guest_favorites_product_id
    ON guest_favorites(product_id);

  CREATE TABLE IF NOT EXISTS google_reviews_cache (
    place_id TEXT PRIMARY KEY,
    payload_json TEXT NOT NULL,
    fetched_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS user_search_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    query TEXT NOT NULL,
    normalized_query TEXT NOT NULL,
    result_count INTEGER NOT NULL DEFAULT 0,
    searched_at TEXT NOT NULL,
    UNIQUE(user_id, normalized_query),
    FOREIGN KEY (user_id) REFERENCES customer_users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS user_saved_searches (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    label TEXT NOT NULL,
    query TEXT NOT NULL DEFAULT '',
    category_key TEXT NOT NULL DEFAULT 'all',
    brand TEXT NOT NULL DEFAULT 'ALL',
    transmission TEXT NOT NULL DEFAULT 'ALL',
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES customer_users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS user_bookings (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    reference_code TEXT NOT NULL,
    vehicle_id TEXT NOT NULL DEFAULT '',
    vehicle_name TEXT NOT NULL DEFAULT 'Showroom Visit',
    vehicle_image TEXT NOT NULL DEFAULT '',
    branch TEXT NOT NULL DEFAULT 'Toril, Davao City',
    preferred_date TEXT NOT NULL DEFAULT '',
    preferred_time TEXT NOT NULL DEFAULT 'Morning (9:00 AM - 12:00 PM)',
    purpose TEXT NOT NULL DEFAULT 'Unit Viewing & Inspection',
    notes TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'CONFIRMED',
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES customer_users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS user_reviews (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    reviewer_name TEXT NOT NULL DEFAULT '',
    vehicle_id TEXT NOT NULL DEFAULT '',
    vehicle_name TEXT NOT NULL DEFAULT '',
    rating INTEGER NOT NULL DEFAULT 5,
    headline TEXT NOT NULL DEFAULT '',
    comment TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES customer_users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS search_analytics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    normalized_query TEXT NOT NULL,
    display_query TEXT NOT NULL,
    result_count INTEGER NOT NULL DEFAULT 0,
    clicked_product_id TEXT NOT NULL DEFAULT '',
    is_authenticated INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_customer_sessions_expires ON customer_sessions(expires_at);
  CREATE INDEX IF NOT EXISTS idx_user_search_history_user ON user_search_history(user_id, searched_at DESC);
  CREATE INDEX IF NOT EXISTS idx_user_saved_searches_user ON user_saved_searches(user_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_user_bookings_user ON user_bookings(user_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_user_reviews_user ON user_reviews(user_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_search_analytics_query ON search_analytics(normalized_query, created_at DESC);
`);

const saleCampCols = db.prepare('PRAGMA table_info(sale_campaigns)').all() as Array<{ name: string }>;
if (!saleCampCols.some((c) => c.name === 'default_promo_downpayment')) {
  db.exec("ALTER TABLE sale_campaigns ADD COLUMN default_promo_downpayment TEXT NOT NULL DEFAULT '';");
}
const saleItemCols = db.prepare('PRAGMA table_info(sale_campaign_items)').all() as Array<{
  name: string;
}>;
if (!saleItemCols.some((c) => c.name === 'promo_downpayment')) {
  db.exec("ALTER TABLE sale_campaign_items ADD COLUMN promo_downpayment TEXT NOT NULL DEFAULT '';");
}

const productCols = db.prepare('PRAGMA table_info(products)').all() as Array<{ name: string }>;
if (!productCols.some((c) => c.name === 'gallery_images_json')) {
  db.exec("ALTER TABLE products ADD COLUMN gallery_images_json TEXT NOT NULL DEFAULT '[]';");
}
if (!productCols.some((c) => c.name === 'is_new_arrival')) {
  db.exec('ALTER TABLE products ADD COLUMN is_new_arrival INTEGER NOT NULL DEFAULT 1;');
}
if (!productCols.some((c) => c.name === 'created_at')) {
  db.exec("ALTER TABLE products ADD COLUMN created_at TEXT NOT NULL DEFAULT '';");
}
db.exec("UPDATE products SET created_at = updated_at WHERE created_at = '' OR created_at IS NULL;");

const slideCols = db.prepare('PRAGMA table_info(hero_slides)').all() as Array<{ name: string }>;
if (!slideCols.some((c) => c.name === 'image_fit')) {
  db.exec("ALTER TABLE hero_slides ADD COLUMN image_fit TEXT NOT NULL DEFAULT 'contain';");
}
if (!slideCols.some((c) => c.name === 'image_position')) {
  db.exec("ALTER TABLE hero_slides ADD COLUMN image_position TEXT NOT NULL DEFAULT 'center center';");
}
if (!slideCols.some((c) => c.name === 'image_scale')) {
  db.exec('ALTER TABLE hero_slides ADD COLUMN image_scale INTEGER NOT NULL DEFAULT 100;');
}

const siteProfileCols = db.prepare('PRAGMA table_info(site_profile)').all() as Array<{ name: string }>;
if (!siteProfileCols.some((c) => c.name === 'instagram_url')) {
  db.exec("ALTER TABLE site_profile ADD COLUMN instagram_url TEXT NOT NULL DEFAULT '';");
}
if (!siteProfileCols.some((c) => c.name === 'tiktok_url')) {
  db.exec("ALTER TABLE site_profile ADD COLUMN tiktok_url TEXT NOT NULL DEFAULT '';");
}
if (!siteProfileCols.some((c) => c.name === 'youtube_url')) {
  db.exec("ALTER TABLE site_profile ADD COLUMN youtube_url TEXT NOT NULL DEFAULT '';");
}
if (!siteProfileCols.some((c) => c.name === 'google_review_url')) {
  db.exec("ALTER TABLE site_profile ADD COLUMN google_review_url TEXT NOT NULL DEFAULT '';");
}
if (!siteProfileCols.some((c) => c.name === 'about_section_json')) {
  db.exec("ALTER TABLE site_profile ADD COLUMN about_section_json TEXT NOT NULL DEFAULT '';");
}
if (!siteProfileCols.some((c) => c.name === 'hero_strip_json')) {
  db.exec("ALTER TABLE site_profile ADD COLUMN hero_strip_json TEXT NOT NULL DEFAULT '';");
}
if (!siteProfileCols.some((c) => c.name === 'map_locations_json')) {
  db.exec("ALTER TABLE site_profile ADD COLUMN map_locations_json TEXT NOT NULL DEFAULT '';");
}
if (!siteProfileCols.some((c) => c.name === 'popup_announcement_json')) {
  db.exec("ALTER TABLE site_profile ADD COLUMN popup_announcement_json TEXT NOT NULL DEFAULT '';");
}
if (!siteProfileCols.some((c) => c.name === 'new_arrival_expiry_days')) {
  db.exec('ALTER TABLE site_profile ADD COLUMN new_arrival_expiry_days INTEGER NOT NULL DEFAULT 0;');
}

const adminSessionCols = db.prepare('PRAGMA table_info(admin_sessions)').all() as Array<{
  name: string;
}>;
if (!adminSessionCols.some((c) => c.name === 'csrf_token')) {
  db.exec("ALTER TABLE admin_sessions ADD COLUMN csrf_token TEXT NOT NULL DEFAULT '';");
}
if (!adminSessionCols.some((c) => c.name === 'user_agent_hash')) {
  db.exec("ALTER TABLE admin_sessions ADD COLUMN user_agent_hash TEXT NOT NULL DEFAULT '';");
}

const customerUserCols = db.prepare('PRAGMA table_info(customer_users)').all() as Array<{
  name: string;
}>;
if (!customerUserCols.some((c) => c.name === 'google_sub')) {
  db.exec("ALTER TABLE customer_users ADD COLUMN google_sub TEXT NOT NULL DEFAULT '';");
}
db.exec(
  "CREATE UNIQUE INDEX IF NOT EXISTS idx_customer_users_google_sub ON customer_users(google_sub) WHERE google_sub <> '';"
);

function hashSha256(val: string): string {
  return createHash('sha256').update(val).digest('hex');
}

function hashPassword(password: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex ?? randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

const DUMMY_PASSWORD_SALT = randomBytes(16).toString('hex');
const DUMMY_PASSWORD_HASH = scryptSync('dummy-timing-guard', DUMMY_PASSWORD_SALT, 64).toString('hex');

function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  const derived = scryptSync(password, salt, 64);
  const expected = Buffer.from(storedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return timingSafeEqual(derived, expected);
}

const sseClients = new Set<ServerResponse>();

interface KpiSnapshotPoint {
  totalProducts: number;
  totalSlides: number;
  totalInventoryValue: number;
  totalReels: number;
  label: string;
  recordedAt: string;
}

function getCurrentKpiMetrics() {
  const productRow = db
    .prepare(
      `SELECT COUNT(*) AS totalProducts, COALESCE(SUM(numeric_price), 0) AS totalInventoryValue FROM products`
    )
    .get() as { totalProducts: number; totalInventoryValue: number };
  const slideRow = db.prepare('SELECT COUNT(*) AS totalSlides FROM hero_slides').get() as {
    totalSlides: number;
  };
  const reelRow = db.prepare('SELECT COUNT(*) AS totalReels FROM short_reels').get() as {
    totalReels: number;
  };
  return {
    totalProducts: productRow.totalProducts,
    totalSlides: slideRow.totalSlides,
    totalInventoryValue: productRow.totalInventoryValue,
    totalReels: reelRow.totalReels,
  };
}

function recordKpiSnapshot(label = 'Live Update'): KpiSnapshotPoint {
  const m = getCurrentKpiMetrics();
  const recordedAt = new Date().toISOString();
  db.prepare(
    `INSERT INTO kpi_snapshots (total_products, total_slides, total_inventory_value, total_reels, label, recorded_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(m.totalProducts, m.totalSlides, m.totalInventoryValue, m.totalReels, label, recordedAt);

  // Keep latest 120 snapshots to keep SQLite compact
  db.prepare(
    `DELETE FROM kpi_snapshots WHERE id NOT IN (SELECT id FROM kpi_snapshots ORDER BY id DESC LIMIT 120)`
  ).run();

  return {
    ...m,
    label,
    recordedAt,
  };
}

function ensureKpiSnapshotsSeeded() {
  // Remove any previously synthesized mockup rows so charts strictly reflect real database history
  db.prepare(
    `DELETE FROM kpi_snapshots WHERE label LIKE 'Catalog Snapshot #%' OR label IN ('Admin session started', 'Admin session ended')`
  ).run();

  const row = db.prepare('SELECT COUNT(*) AS cnt FROM kpi_snapshots').get() as { cnt: number };
  if (row.cnt >= 1) return;

  recordKpiSnapshot('Database Baseline');
}

function logAudit(
  actor: string,
  action: string,
  targetType: string,
  targetId: string,
  summary: string
) {
  const nowIso = new Date().toISOString();
  const stmt = db.prepare(`
    INSERT INTO audit_logs (actor, action, target_type, target_id, summary, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  stmt.run(actor, action, targetType, targetId, summary, nowIso);

  const currentMetrics = getCurrentKpiMetrics();
  const latestSnap = db
    .prepare(
      `SELECT total_products AS totalProducts, total_slides AS totalSlides, total_inventory_value AS totalInventoryValue, total_reels AS totalReels
       FROM kpi_snapshots ORDER BY id DESC LIMIT 1`
    )
    .get() as
    | {
        totalProducts: number;
        totalSlides: number;
        totalInventoryValue: number;
        totalReels: number;
      }
    | undefined;

  const isKpiTarget =
    targetType === 'products' || targetType === 'hero_slides' || targetType === 'short_reels';
  const metricsChanged =
    !latestSnap ||
    latestSnap.totalProducts !== currentMetrics.totalProducts ||
    latestSnap.totalSlides !== currentMetrics.totalSlides ||
    latestSnap.totalInventoryValue !== currentMetrics.totalInventoryValue ||
    latestSnap.totalReels !== currentMetrics.totalReels;

  let recordedAt = nowIso;
  if (isKpiTarget || metricsChanged) {
    const snapshot = recordKpiSnapshot(summary);
    recordedAt = snapshot.recordedAt;
  }

  // Replicate changed tables to Turso LibSQL Cloud asynchronously over TLS
  const syncTargets: Array<
    'admin_users' | 'products' | 'brands' | 'hero_slides' | 'short_reels' | 'site_profile' | 'audit_logs' | 'kpi_snapshots'
  > = ['audit_logs'];
  if (isKpiTarget || metricsChanged) syncTargets.push('kpi_snapshots');
  if (targetType === 'products') {
    syncTargets.push('products', 'brands');
  } else if (targetType === 'brands') {
    syncTargets.push('brands');
  } else if (targetType === 'hero_slides') {
    syncTargets.push('hero_slides');
  } else if (targetType === 'short_reels') {
    syncTargets.push('short_reels');
  } else if (targetType === 'site_profile' || targetType === 'hero_strip') {
    syncTargets.push('site_profile');
  } else if (targetType === 'admin_users') {
    syncTargets.push('admin_users');
  }
  scheduleTursoSync(syncTargets);

  const eventPayload = `data: ${JSON.stringify({
    type: 'db_changed',
    action,
    targetType,
    targetId,
    kpiUpdated: isKpiTarget || metricsChanged,
    metrics: currentMetrics,
    recordedAt,
    ts: Date.now(),
  })}\n\n`;
  for (const client of sseClients) {
    try {
      if (!client.writableEnded) {
        client.write(eventPayload);
      } else {
        sseClients.delete(client);
      }
    } catch {
      sseClients.delete(client);
    }
  }
}

// ==========================================
// 2. INITIAL DATABASE SEEDING (IF EMPTY)
// ==========================================
function seedDatabaseIfNeeded() {
  const explicitEnvAdminPassword = String(process.env.MOTO_ADMIN_PASSWORD || '').trim();
  const targetAdminPassword = explicitEnvAdminPassword || 'admin';
  const adminRow = db
    .prepare('SELECT id, password_salt, password_hash FROM admin_users WHERE username = ?')
    .get('admin') as
    | { id: number; password_salt: string; password_hash: string }
    | undefined;

  if (!adminRow) {
    const { salt, hash } = hashPassword(targetAdminPassword);
    db.prepare(
      'INSERT OR IGNORE INTO admin_users (username, password_salt, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run('admin', salt, hash, 'SUPER_ADMIN', new Date().toISOString());
    logAudit('SYSTEM', 'INIT_ADMIN', 'admin_users', 'admin', 'Initialized primary SQLite admin user');
  } else if (
    explicitEnvAdminPassword &&
    !verifyPassword(explicitEnvAdminPassword, adminRow.password_salt, adminRow.password_hash)
  ) {
    const { salt, hash } = hashPassword(explicitEnvAdminPassword);
    db.prepare(
      'UPDATE admin_users SET password_salt = ?, password_hash = ? WHERE id = ?'
    ).run(salt, hash, adminRow.id);
    db.prepare('DELETE FROM admin_sessions WHERE user_id = ?').run(adminRow.id);
    logAudit('SYSTEM', 'UPDATE_ADMIN_PASSWORD', 'admin_users', 'admin', 'Updated admin credentials and rotated sessions');
  }

  const now = new Date().toISOString();

  const siteProfileCountRow = db.prepare('SELECT COUNT(*) AS cnt FROM site_profile').get() as {
    cnt: number;
  };
  const legacyProfileExists = db
    .prepare("SELECT COUNT(*) AS cnt FROM site_profile WHERE site_name LIKE '%MOTO LOCKER%'")
    .get() as { cnt: number };
  if (Number(siteProfileCountRow.cnt) === 0 || Number(legacyProfileExists.cnt) > 0) {
    db.prepare(
      `INSERT OR REPLACE INTO site_profile (
        id, site_name, tagline, logo_url, top_announcement, contact_phone, contact_email,
        operational_hours, address_line, facebook_url, about_badge, about_description,
        copyright_text, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      'main',
      'JMC CARMOTO',
      'WE BUY • WE SELL • WE TRADE',
      '/uploads/jmc-carmoto-logo.png',
      'We Buy / We Sell / We Trade • Registered Cars & Motorcycles in Toril & Polomolok — Call 0976-590-7044!',
      '0976-590-7044 / 0926-590-1891',
      'jmccarmoto055@gmail.com',
      'Monday - Sunday, 8:00 AM - 7:00 PM PHT',
      'Toril, Davao City & Polomolok, South Cotabato',
      'https://www.facebook.com/jmccarmoto055',
      '[ OFFICIAL DEALERSHIP • TORIL & POLOMOLOK ]',
      'JMC CarMoto is Mindanao’s trusted dealership for quality pre-owned cars, 4x4 pickups, SUVs, scooters, underbones, and big bikes. Every unit comes inspected with complete OR/CR papers, free helmet, free full tank, free delivery options, and dealership warranty.',
      '© 2026 JMC CARMOTO. WE BUY, WE SELL & WE TRADE QUALITY CARS & MOTORCYCLES. ALL RIGHTS RESERVED.',
      now
    );
  }

  const initialSlides = [
    {
      id: 'slide-1',
      sort_order: 1,
      category_key: 'SALE',
      brand_box: 'JMC CARMOTO • ANNOUNCEMENT',
      big_number: 'YEAR-END',
      headline_suffix: 'SALE 2026',
      badge_text:
        'Big Year-End Showroom Blowout across Toril & Polomolok — Registered motorcycles, big bikes & 4x4 pickups with Free Helmet, Full Tank & Free Delivery.',
      image: '/uploads/jmc-hero-banner-1.jpg',
      image_fit: 'cover',
      image_position: 'center center',
      image_scale: 100,
      tier1_label: 'OFFICIAL DEALERSHIP',
      tier1_title: 'JMC CARMOTO',
      tier1_min_label: 'Motorcycles & Scooters Ready to Ride',
      tier1_min_amount: 'CASH READY',
      tier1_code: 'JMCSALE26',
      tier2_label: 'COMPLETE OR/CR PAPERS',
      tier2_title: 'START AT ₱49K',
      tier2_min_label: 'Free Helmet • Full Tank • Delivery',
      tier2_min_amount: 'WITH WARRANTY',
      tier2_code: 'JMCFREEBIES',
      date_range: 'TORIL & POLOMOLOK',
      countdown_text: 'free helmet • free full tank • free delivery',
      cta_text: 'Shop Year-End Sale',
      fine_print: '*All units Registered, Good Condition, Complete Papers & With Warranty.',
      watermark: 'SALE',
    },
    {
      id: 'slide-2',
      sort_order: 2,
      category_key: 'CARS & 4X4',
      brand_box: 'FINANCING PROMO',
      big_number: 'LOW DP',
      headline_suffix: 'AT ₱72K',
      badge_text:
        'Drive home a verified pickup, SUV, or sedan with fast-approval 3-year & 4-year financing starting at just ₱72,000 downpayment.',
      image: '/uploads/jmc-hero-banner-2.jpg',
      image_fit: 'cover',
      image_position: 'center center',
      image_scale: 100,
      tier1_label: 'AUTO FINANCING',
      tier1_title: 'FAST APPROVAL',
      tier1_min_label: 'Low Downpayment Starting at',
      tier1_min_amount: 'PHP 72,000 DP',
      tier1_code: 'DP72K',
      tier2_label: '3Y & 4Y INSTALLMENTS',
      tier2_title: 'JMC AUTO LOT',
      tier2_min_label: 'Same-Day Cash & Financing Release',
      tier2_min_amount: 'COMPLETE PAPERS',
      tier2_code: 'JMCFINANCE',
      date_range: 'DAILY SHOWROOM',
      countdown_text: 'call or message 0926-590-1891',
      cta_text: 'Explore 4-Wheel Deals',
      fine_print: '*Fast approval auto financing & nationwide cash release available.',
      watermark: 'CARMOTO',
    },
    {
      id: 'slide-3',
      sort_order: 3,
      category_key: 'EXCLUSIVES',
      brand_box: 'CLEARANCE DROP',
      big_number: '4X4 SUV',
      headline_suffix: 'CLEARANCE',
      badge_text:
        'Conquer work and weekend trails with JMC CarMoto’s certified 4x4 pickups and SUVs — Toyota Fortuner, Hilux Conquest & Suzuki Jimny.',
      image: '/uploads/jmc-hero-banner-3.jpg',
      image_fit: 'cover',
      image_position: 'center center',
      image_scale: 100,
      tier1_label: 'TORIL & POLOMOLOK',
      tier1_title: '4X4 SERIES',
      tier1_min_label: 'Certified Pickups & Trail SUVs from',
      tier1_min_amount: 'PHP 745,000',
      tier1_code: 'DP112K',
      tier2_label: 'CASH & FINANCING READY',
      tier2_title: 'JMC CARMOTO',
      tier2_min_label: '3Y & 4Y Installments Starting at',
      tier2_min_amount: 'PHP 112K DP',
      tier2_code: 'JMC4X4',
      date_range: 'LIMITED CLEARANCE STOCK',
      countdown_text: '3Y & 4Y monthly plans • complete papers',
      cta_text: 'Shop 4x4 & SUV Fleet',
      fine_print: '*Subject to bank/in-house approval. Complete OR/CR verified.',
      watermark: '4X4',
    },
    {
      id: 'slide-4',
      sort_order: 4,
      category_key: 'SCOOTERS',
      brand_box: 'CITY RIDE EVENT',
      big_number: 'SCOOTER',
      headline_suffix: 'BLOWOUT',
      badge_text:
        'Fresh low-ODO urban scooters ready for immediate release — Yamaha NMAX V2 ABS, Honda Click 160 & ADV 160 with free helmet & delivery.',
      image: '/uploads/jmc-hero-banner-4.jpg',
      image_fit: 'cover',
      image_position: 'center center',
      image_scale: 100,
      tier1_label: 'LOW ODO UNITS',
      tier1_title: 'YAMAHA • HONDA',
      tier1_min_label: 'Mio Gear, Gravis 125 & Click 160 from',
      tier1_min_amount: 'PHP 49,000',
      tier1_code: 'JMCGEAR49',
      tier2_label: 'FREE HELMET & DELIVERY',
      tier2_title: 'READY TO RIDE',
      tier2_min_label: 'NMAX V2 & ADV 160 Starting at',
      tier2_min_amount: 'PHP 85,000',
      tier2_code: 'JMCNMX110',
      date_range: 'TORIL & POLOMOLOK',
      countdown_text: 'registered • good condition • free helmet',
      cta_text: 'Shop Scooter Blowout',
      fine_print: '*All units inspected by JMC CarMoto mechanics.',
      watermark: 'SCOOTER',
    },
    {
      id: 'slide-5',
      sort_order: 5,
      category_key: 'SPORTBIKES',
      brand_box: 'TRACK & STREET',
      big_number: 'BIG BIKE',
      headline_suffix: 'VAULT',
      badge_text:
        'Command the highway with inspected big bikes & expressway-legal machines — CBR 500R, Versys 650, CFMoto 300NK & Raider R150.',
      image: '/uploads/jmc-hero-banner-5.jpg',
      image_fit: 'cover',
      image_position: 'center center',
      image_scale: 100,
      tier1_label: 'VERIFIED BIG BIKES',
      tier1_title: 'JMC CARMOTO',
      tier1_min_label: 'Clean Underbones & Big Bikes from',
      tier1_min_amount: 'PHP 159,000',
      tier1_code: 'JMCVRS265',
      tier2_label: 'FULL TANK & WARRANTY',
      tier2_title: 'FREE DELIVERY',
      tier2_min_label: 'Complete OR/CR Papers &',
      tier2_min_amount: 'CASH READY',
      tier2_code: 'JMC055',
      date_range: 'LIMITED VAULT UNITS',
      countdown_text: '100% complete OR/CR papers & warranty',
      cta_text: 'Shop Big Bike Vault',
      fine_print: '*Visit JMC CarMoto in Toril, Davao City or Polomolok, South Cotabato.',
      watermark: 'VAULT',
    },
  ];

  const upsertSlide = db.prepare(`
    INSERT OR REPLACE INTO hero_slides (
      id, sort_order, category_key, brand_box, big_number, headline_suffix, badge_text, image,
      tier1_label, tier1_title, tier1_min_label, tier1_min_amount, tier1_code,
      tier2_label, tier2_title, tier2_min_label, tier2_min_amount, tier2_code,
      date_range, countdown_text, cta_text, fine_print, watermark,
      image_fit, image_position, image_scale, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const legacySlideExists = db
    .prepare(
      "SELECT COUNT(*) AS cnt FROM hero_slides WHERE image LIKE '/bikes/%' OR image LIKE '/uploads/jmc-motor-%' OR image LIKE '/uploads/jmc-car-%' OR brand_box = 'Moto Locker' OR badge_text LIKE '[%'"
    )
    .get() as { cnt: number };
  const slideCountRow = db.prepare('SELECT COUNT(*) AS cnt FROM hero_slides').get() as { cnt: number };

  if (Number(slideCountRow.cnt) === 0 || Number(legacySlideExists.cnt) > 0) {
    db.prepare("DELETE FROM hero_slides WHERE id IN ('slide-1', 'slide-2', 'slide-3', 'slide-4', 'slide-5', 'slide-6')").run();
    for (const s of initialSlides) {
      upsertSlide.run(
        s.id,
        s.sort_order,
        s.category_key,
        s.brand_box,
        s.big_number,
        s.headline_suffix,
        s.badge_text,
        s.image,
        s.tier1_label,
        s.tier1_title,
        s.tier1_min_label,
        s.tier1_min_amount,
        s.tier1_code,
        s.tier2_label,
        s.tier2_title,
        s.tier2_min_label,
        s.tier2_min_amount,
        s.tier2_code,
        s.date_range,
        s.countdown_text,
        s.cta_text,
        s.fine_print,
        s.watermark,
        s.image_fit,
        s.image_position,
        s.image_scale,
        now
      );
    }
  }

  // Purge all legacy mock product IDs and seeded mock items
  db.prepare(`
    DELETE FROM products WHERE id IN (
      'motor-yamaha-sniper155',
      'motor-suzuki-raider150',
      'motor-suzuki-smash115',
      'motor-honda-click160',
      'motor-honda-adv160',
      'motor-yamaha-nmax155',
      'motor-ducati-v4',
      'motor-yamaha-r1m',
      'motor-kawasaki-klx150',
      'motor-kawasaki-barako175',
      'car-honda-civic',
      'car-suzuki-dzire',
      'car-ford-raptor',
      'car-toyota-hilux',
      'car-toyota-gryaris',
      'car-mitsubishi-montero',
      'car-toyota-fortuner',
      'car-honda-city',
      'car-suzuki-jimny'
    ) OR id LIKE 'seed-gear-%' OR category_key = 'helmets-gear' OR id LIKE 'gear-%' OR image LIKE '/bikes/%' OR image LIKE '/cars/%'
  `).run();

  const initialProducts = [
    {
      id: 'jmc-motor-mio-gear',
      sku: 'YMH-GEAR125-JMC',
      category_key: 'scooters',
      category_badge: 'AUTOMATIC SCOOTER',
      transmission_type: 'Automatic Scooter',
      brand: 'YAMAHA',
      name: 'Mio Gear 125 - Registered Complete Papers',
      price: '₱49,000.00',
      numeric_price: 49000,
      monthly_price: 'Complete Papers • Free Helmet & Full Tank',
      engine_spec: '125cc Blue Core Air-Cooled SOHC 4-Stroke EFI',
      power_spec: '9.5 HP • Automatic CVT • Good Condition w/ Warranty',
      image: '/uploads/jmc-motor-mio-gear.jpg',
      stock_branches: 'IN STOCK • JMC CARMOTO TORIL & POLOMOLOK',
      voucher_code: 'JMCGEAR49',
      voucher_discount: 'Free Helmet + Free Full Tank + Free Delivery',
      description:
        'Verified JMC CarMoto unit: Yamaha Mio Gear 125 in good condition with complete OR/CR papers, active LTO registration, complimentary helmet, free full tank, free delivery, and dealership warranty.',
      colorways: [
        { name: 'Matte Black / Charcoal', hex: '#18181B' },
        { name: 'Racing Blue', hex: '#1D4ED8' },
      ],
      telemetrySpecs: [
        { label: 'ENGINE ARCHITECTURE', value: '125cc Blue Core SOHC Fuel-Injected' },
        { label: 'MAX OUTPUT', value: '9.5 HP @ 8,000 RPM • 9.6 Nm Torque' },
        { label: 'TRANSMISSION', value: 'V-Belt Automatic CVT' },
        { label: 'PAPERS & REGISTRATION', value: 'Complete Papers (OR/CR) • Registered' },
        { label: 'DEALER INCLUSIONS', value: 'Free Helmet, Full Tank & Free Delivery' },
        { label: 'CONDITION & WARRANTY', value: 'Good Condition • With JMC Warranty' },
      ],
    },
    {
      id: 'jmc-motor-mio-gravis-2022',
      sku: 'YMH-GRVS125-2022',
      category_key: 'scooters',
      category_badge: 'AUTOMATIC SCOOTER',
      transmission_type: 'Automatic Scooter',
      brand: 'YAMAHA',
      name: 'Mio Gravis 125 (2022 Model) - Registered Complete Papers',
      price: '₱59,000.00',
      numeric_price: 59000,
      monthly_price: 'Complete Papers • Free Helmet & Full Tank',
      engine_spec: '125cc Blue Core SOHC 4-Stroke Fuel-Injected',
      power_spec: '9.4 HP • Automatic CVT • Wide Underseat Compartment',
      image: '/uploads/jmc-motor-mio-gravis-2022.jpg',
      stock_branches: 'IN STOCK • JMC CARMOTO TORIL & POLOMOLOK',
      voucher_code: 'JMCGRV59',
      voucher_discount: 'Free Helmet + Free Full Tank + Free Delivery',
      description:
        'Clean 2022 Yamaha Mio Gravis 125 from JMC CarMoto. Registered with complete papers, wide tubeless tires, smart front fuel fill, plus free helmet, free full tank, free delivery, and warranty.',
      colorways: [
        { name: 'Matte Black', hex: '#18181B' },
        { name: 'Matte Dark Gray', hex: '#4B5563' },
      ],
      telemetrySpecs: [
        { label: 'ENGINE ARCHITECTURE', value: '125cc Blue Core SOHC 2-Valve EFI' },
        { label: 'MODEL YEAR', value: '2022 Model • Inspected Ready to Ride' },
        { label: 'TRANSMISSION', value: 'Automatic CVT Transmission' },
        { label: 'PAPERS & REGISTRATION', value: 'Complete Papers (OR/CR) • Registered' },
        { label: 'DEALER INCLUSIONS', value: 'Free Helmet, Full Tank & Free Delivery' },
        { label: 'CONDITION & WARRANTY', value: 'Good Condition • With JMC Warranty' },
      ],
    },
    {
      id: 'jmc-motor-click-160-2023',
      sku: 'HND-CLK160-2023',
      category_key: 'scooters',
      category_badge: 'SPORT AT SCOOTER',
      transmission_type: 'Automatic Scooter',
      brand: 'HONDA',
      name: 'Click 160 eSP+ (2023 Model) - Complete Papers',
      price: '₱85,000.00',
      numeric_price: 85000,
      monthly_price: 'Complete Papers • Free Helmet & Full Tank',
      engine_spec: '157cc 4-Valve eSP+ Liquid-Cooled PGM-FI',
      power_spec: '15.4 HP @ 8,500 RPM • Honda Smart Key System',
      image: '/uploads/jmc-motor-click-160-2023.jpg',
      stock_branches: 'IN STOCK • JMC CARMOTO TORIL & POLOMOLOK',
      voucher_code: 'JMCCLK85',
      voucher_discount: '₱85,000 Cash • Free Helmet, Full Tank & Delivery',
      description:
        '2023 Honda Click 160 eSP+ unit at JMC CarMoto. Powered by 157cc 4-valve liquid-cooled PGM-FI engine with complete papers, LTO registered, free helmet, free full tank, free delivery, and warranty.',
      colorways: [
        { name: 'Matte Black Metallic', hex: '#18181B' },
        { name: 'Crimson Red', hex: '#DC2626' },
      ],
      telemetrySpecs: [
        { label: 'ENGINE ARCHITECTURE', value: '157cc 4-Valve eSP+ Liquid-Cooled' },
        { label: 'MODEL YEAR', value: '2023 Model • Smart Key System' },
        { label: 'MAX OUTPUT', value: '15.4 HP @ 8,500 RPM • 13.8 Nm' },
        { label: 'PAPERS & REGISTRATION', value: 'Complete Papers • Active Registration' },
        { label: 'DEALER INCLUSIONS', value: 'Free Helmet, Full Tank & Free Delivery' },
        { label: 'CONDITION & WARRANTY', value: 'Good Condition • With JMC Warranty' },
      ],
    },
    {
      id: 'jmc-motor-fazzio-125-2023',
      sku: 'YMH-FZZ125-2023',
      category_key: 'scooters',
      category_badge: 'HYBRID URBAN SCOOTER',
      transmission_type: 'Automatic Scooter',
      brand: 'YAMAHA',
      name: 'Mio Fazzio 125 Blue Core Hybrid (2023 Model)',
      price: '₱75,000.00',
      numeric_price: 75000,
      monthly_price: 'Complete Papers • Free Helmet & Full Tank',
      engine_spec: '125cc Blue Core Hybrid SOHC Air-Cooled',
      power_spec: 'Hybrid Power Assist • Automatic CVT • Y-Connect',
      image: '/uploads/jmc-motor-fazzio-125-2023.jpg',
      stock_branches: 'IN STOCK • JMC CARMOTO TORIL & POLOMOLOK',
      voucher_code: 'JMCFZZ75',
      voucher_discount: 'Free Helmet + Free Full Tank + Free Delivery',
      description:
        'Stylish 2023 Yamaha Mio Fazzio 125 Hybrid offered by JMC CarMoto for ₱75,000. Complete papers, registered, good condition, includes free helmet, free full tank, free delivery, and warranty.',
      colorways: [
        { name: 'Cyan / White Classic', hex: '#06B6D4' },
        { name: 'Matte Black', hex: '#18181B' },
      ],
      telemetrySpecs: [
        { label: 'ENGINE ARCHITECTURE', value: '125cc Blue Core Hybrid Fuel-Injected' },
        { label: 'MODEL YEAR', value: '2023 Model • Stylish Neo-Retro Body' },
        { label: 'TRANSMISSION', value: 'Automatic CVT w/ Hybrid Power Assist' },
        { label: 'PAPERS & REGISTRATION', value: 'Complete Papers • Active Registration' },
        { label: 'DEALER INCLUSIONS', value: 'Free Helmet, Full Tank & Free Delivery' },
        { label: 'CONDITION & WARRANTY', value: 'Good Condition • With JMC Warranty' },
      ],
    },
    {
      id: 'jmc-motor-cbr500r-2021',
      sku: 'HND-CBR500R-2021',
      category_key: 'superbikes',
      category_badge: 'BIG BIKE 500CC',
      transmission_type: 'Manual Transmission',
      brand: 'HONDA',
      name: 'CBR 500R Parallel-Twin ABS (2021 Model • 13K ODO)',
      price: '₱239,000.00',
      numeric_price: 239000,
      monthly_price: '13K km ODO • Complete Papers • Registered',
      engine_spec: '471cc Liquid-Cooled DOHC Parallel-Twin',
      power_spec: '47 HP • 6-Speed Slipper Clutch • 13K Odometer',
      image: '/uploads/jmc-motor-cbr500r-2021.jpg',
      stock_branches: 'IN STOCK • JMC CARMOTO TORIL & POLOMOLOK',
      voucher_code: 'JMCCBR239',
      voucher_discount: 'Free Helmet + Free Full Tank + Free Delivery',
      description:
        'Clean 2021 Honda CBR 500R (13K ODO) available at JMC CarMoto for ₱239,000. Expressway-legal 471cc parallel-twin big bike with complete papers, active registration, free helmet, free full tank, and warranty.',
      colorways: [
        { name: 'Grand Prix Red / HRC', hex: '#DC2626' },
        { name: 'Matte Gunpowder Black', hex: '#18181B' },
      ],
      telemetrySpecs: [
        { label: 'ENGINE ARCHITECTURE', value: '471cc Liquid-Cooled DOHC Parallel-Twin' },
        { label: 'MODEL YEAR & ODO', value: '2021 Model • 13,000 km Odometer' },
        { label: 'TRANSMISSION', value: '6-Speed Manual w/ Assist & Slipper Clutch' },
        { label: 'PAPERS & REGISTRATION', value: 'Complete Papers • Registered • 400cc+ Legal' },
        { label: 'DEALER INCLUSIONS', value: 'Free Helmet, Full Tank & Free Delivery' },
        { label: 'CONDITION & WARRANTY', value: 'Good Condition • With JMC Warranty' },
      ],
    },
    {
      id: 'jmc-motor-bmw-gs310-2018',
      sku: 'BMW-G310GS-2018',
      category_key: 'superbikes',
      category_badge: 'ADVENTURE BIG BIKE',
      transmission_type: 'Manual Transmission',
      brand: 'BMW',
      name: 'G310 GS Adventure ABS (2018 Model • 14K ODO)',
      price: '₱199,000.00',
      numeric_price: 199000,
      monthly_price: '14K km ODO • Complete Papers • Registered',
      engine_spec: '313cc Liquid-Cooled DOHC Single Cylinder',
      power_spec: '34 HP • 6-Speed Manual • Dual-Channel ABS • 14K ODO',
      image: '/uploads/jmc-motor-bmw-gs310-2018.jpg',
      stock_branches: 'IN STOCK • JMC CARMOTO TORIL & POLOMOLOK',
      voucher_code: 'JMCBMW199',
      voucher_discount: 'Free Helmet + Free Full Tank + Free Delivery',
      description:
        '2018 BMW G310 GS with 14K km mileage at JMC CarMoto. Registered with complete papers, USD front forks, GS adventure ergonomics, complimentary helmet, free full tank, free delivery, and warranty.',
      colorways: [
        { name: 'Racing Red / White', hex: '#DC2626' },
        { name: 'Cosmic Black', hex: '#18181B' },
      ],
      telemetrySpecs: [
        { label: 'ENGINE ARCHITECTURE', value: '313cc DOHC Reverse-Head Single Cylinder' },
        { label: 'MODEL YEAR & ODO', value: '2018 Model • 14,000 km Odometer' },
        { label: 'TRANSMISSION', value: '6-Speed Manual Transmission' },
        { label: 'PAPERS & REGISTRATION', value: 'Complete Papers • Registered' },
        { label: 'DEALER INCLUSIONS', value: 'Free Helmet, Full Tank & Free Delivery' },
        { label: 'CONDITION & WARRANTY', value: 'Good Condition • With JMC Warranty' },
      ],
    },
    {
      id: 'jmc-motor-vstrom-250-2023',
      sku: 'SZK-VST250-2023',
      category_key: 'superbikes',
      category_badge: 'ADVENTURE TOURER 250',
      transmission_type: 'Manual Transmission',
      brand: 'SUZUKI',
      name: 'V-Strom 250 SX Oil-Cooled (2023 Model • 8K ODO)',
      price: '₱159,000.00',
      numeric_price: 159000,
      monthly_price: '8K km ODO • Complete Papers • Registered',
      engine_spec: '249cc SEP SOCS Oil-Cooled 4-Valve EFI',
      power_spec: '26.5 PS • 6-Speed Manual • ABS • 8K Odometer',
      image: '/uploads/jmc-motor-vstrom-250-2023.jpg',
      stock_branches: 'IN STOCK • JMC CARMOTO TORIL & POLOMOLOK',
      voucher_code: 'JMCVST159',
      voucher_discount: 'Free Helmet + Free Full Tank + Free Delivery',
      description:
        '2023 Suzuki V-Strom 250 SX with low 8K km odometer at JMC CarMoto. Complete papers, registered, adventure-ready chassis with free helmet, full tank, delivery, and warranty.',
      colorways: [
        { name: 'Champion Yellow', hex: '#EAB308' },
        { name: 'Pearl Blaze Orange', hex: '#EA580C' },
      ],
      telemetrySpecs: [
        { label: 'ENGINE ARCHITECTURE', value: '249cc SEP Oil-Cooled Single Cylinder' },
        { label: 'MODEL YEAR & ODO', value: '2023 Model • 8,000 km Odometer' },
        { label: 'TRANSMISSION', value: '6-Speed Manual Transmission' },
        { label: 'PAPERS & REGISTRATION', value: 'Complete Papers • Registered' },
        { label: 'DEALER INCLUSIONS', value: 'Free Helmet, Full Tank & Free Delivery' },
        { label: 'CONDITION & WARRANTY', value: 'Good Condition • With JMC Warranty' },
      ],
    },
    {
      id: 'jmc-motor-winner-x-2024',
      sku: 'HND-WNX150-2024',
      category_key: 'underbone-clutch',
      category_badge: 'MANUAL UNDERBONE ABS',
      transmission_type: 'Manual Transmission',
      brand: 'HONDA',
      name: 'Winner X 150 ABS (2024 Model • Low ODO)',
      price: '₱89,000.00',
      numeric_price: 89000,
      monthly_price: 'Low ODO • Complete Papers • Registered',
      engine_spec: '149.1cc Liquid-Cooled DOHC 4-Valve PGM-FI',
      power_spec: '15.4 HP • 6-Speed Slipper Clutch • Front ABS',
      image: '/uploads/jmc-motor-winner-x-2024.jpg',
      stock_branches: 'IN STOCK • JMC CARMOTO TORIL & POLOMOLOK',
      voucher_code: 'JMCWNX89',
      voucher_discount: 'Free Helmet + Free Full Tank + Free Delivery',
      description:
        'Almost-new 2024 Honda Winner X 150 ABS with low odometer reading at JMC CarMoto for ₱89,000. Complete papers, registered, plus free helmet, full tank, delivery, and warranty.',
      colorways: [
        { name: 'Tricolor HRC Racing', hex: '#DC2626' },
        { name: 'Matte Black / Silver', hex: '#18181B' },
      ],
      telemetrySpecs: [
        { label: 'ENGINE ARCHITECTURE', value: '149.1cc Liquid-Cooled DOHC 4V PGM-FI' },
        { label: 'MODEL YEAR & ODO', value: '2024 Model • Low Odometer' },
        { label: 'TRANSMISSION', value: '6-Speed Manual Assist & Slipper Clutch' },
        { label: 'PAPERS & REGISTRATION', value: 'Complete Papers • Registered' },
        { label: 'DEALER INCLUSIONS', value: 'Free Helmet, Full Tank & Free Delivery' },
        { label: 'CONDITION & WARRANTY', value: 'Good Condition • With JMC Warranty' },
      ],
    },
    {
      id: 'jmc-motor-raider150-2022',
      sku: 'SZK-RDR150-2022',
      category_key: 'underbone-clutch',
      category_badge: 'HYPER UNDERBONE DOHC',
      transmission_type: 'Manual Transmission',
      brand: 'SUZUKI',
      name: 'Raider R150 Fi DOHC (2022 Model • 10K ODO)',
      price: '₱85,000.00',
      numeric_price: 85000,
      monthly_price: '10K km ODO • Complete Papers • Registered',
      engine_spec: '147.3cc Liquid-Cooled DOHC 4-Valve EFI',
      power_spec: '18.4 HP @ 10,000 RPM • 6-Speed Manual • 10K ODO',
      image: '/uploads/jmc-motor-raider150-2022.jpg',
      stock_branches: 'IN STOCK • JMC CARMOTO TORIL & POLOMOLOK',
      voucher_code: 'JMCRDR85',
      voucher_discount: 'Free Helmet + Free Full Tank + Free Delivery',
      description:
        'Well-kept 2022 Suzuki Raider R150 Fi with 10K km ODO from JMC CarMoto. Registered with complete papers, DOHC 4-valve liquid-cooled performance, plus free helmet, full tank, free delivery, and warranty.',
      colorways: [
        { name: 'Metallic Matte Black / Red', hex: '#DC2626' },
        { name: 'Titan Black', hex: '#18181B' },
      ],
      telemetrySpecs: [
        { label: 'ENGINE ARCHITECTURE', value: '147.3cc Liquid-Cooled Twin-Cam DOHC' },
        { label: 'MODEL YEAR & ODO', value: '2022 Model • 10,000 km Odometer' },
        { label: 'TRANSMISSION', value: '6-Speed Manual Clutch Transmission' },
        { label: 'PAPERS & REGISTRATION', value: 'Complete Papers • Registered' },
        { label: 'DEALER INCLUSIONS', value: 'Free Helmet, Full Tank & Free Delivery' },
        { label: 'CONDITION & WARRANTY', value: 'Good Condition • With JMC Warranty' },
      ],
    },
    {
      id: 'jmc-motor-versys-650',
      sku: 'KWK-VRS650-TRG',
      category_key: 'superbikes',
      category_badge: 'TOURING BIG BIKE 650CC',
      transmission_type: 'Manual Transmission',
      brand: 'KAWASAKI',
      name: 'Versys 650 Touring Edition w/ Hard Panniers',
      price: '₱265,000.00',
      numeric_price: 265000,
      monthly_price: 'Complete Papers • w/ Side Panniers & Top Box',
      engine_spec: '649cc Liquid-Cooled DOHC Parallel-Twin EFI',
      power_spec: '67 HP • 6-Speed Manual • Full Touring Luggage Setup',
      image: '/uploads/jmc-motor-versys-650.jpg',
      stock_branches: 'IN STOCK • JMC CARMOTO TORIL & POLOMOLOK',
      voucher_code: 'JMCVRS265',
      voucher_discount: 'Free Helmet + Free Full Tank + Free Delivery',
      description:
        'Long-distance touring ready Kawasaki Versys 650 complete with hard side panniers and top box at JMC CarMoto. Registered with complete papers, free helmet, full tank, delivery, and warranty.',
      colorways: [
        { name: 'Metallic Spark Black / Green', hex: '#16A34A' },
        { name: 'Stealth Touring Black', hex: '#18181B' },
      ],
      telemetrySpecs: [
        { label: 'ENGINE ARCHITECTURE', value: '649cc Liquid-Cooled Parallel-Twin DOHC' },
        { label: 'MAX OUTPUT', value: '67 HP • 61 Nm Torque • Expressway Legal' },
        { label: 'TRANSMISSION & LUGGAGE', value: '6-Speed Manual • Hard Side Panniers + Top Box' },
        { label: 'PAPERS & REGISTRATION', value: 'Complete Papers • Registered' },
        { label: 'DEALER INCLUSIONS', value: 'Free Helmet, Full Tank & Free Delivery' },
        { label: 'CONDITION & WARRANTY', value: 'Good Condition • With JMC Warranty' },
      ],
    },
    {
      id: 'jmc-motor-benelli-evo200-2021',
      sku: 'BNL-MTB200-2021',
      category_key: 'underbone-clutch',
      category_badge: 'CRUISER MANUAL 200CC',
      transmission_type: 'Manual Transmission',
      brand: 'BENELLI',
      name: 'Motobi 200 Evo EFI Cruiser (2021 Model • 8K ODO)',
      price: '₱85,000.00',
      numeric_price: 85000,
      monthly_price: '8K km ODO • Complete Papers • Registered',
      engine_spec: '197cc Oil-Cooled 4-Stroke SOHC Fuel-Injected',
      power_spec: '12.9 HP • 5-Speed Manual Cruiser • 8K Odometer',
      image: '/uploads/jmc-motor-benelli-evo200-2021.jpg',
      stock_branches: 'IN STOCK • JMC CARMOTO TORIL & POLOMOLOK',
      voucher_code: 'JMCBNL85',
      voucher_discount: 'Free Helmet + Free Full Tank + Free Delivery',
      description:
        'Low-mileage 2021 Benelli Motobi 200 Evo EFI (8K ODO) classic cruiser at JMC CarMoto for ₱85,000. Registered with complete papers, free helmet, full tank, free delivery, and warranty.',
      colorways: [
        { name: 'Classic Gloss Black', hex: '#18181B' },
        { name: 'Graphite Bronze', hex: '#57534E' },
      ],
      telemetrySpecs: [
        { label: 'ENGINE ARCHITECTURE', value: '197cc Oil-Cooled SOHC Fuel-Injected' },
        { label: 'MODEL YEAR & ODO', value: '2021 Model • 8,000 km Odometer' },
        { label: 'TRANSMISSION', value: '5-Speed Manual Clutch Cruiser' },
        { label: 'PAPERS & REGISTRATION', value: 'Complete Papers • Registered' },
        { label: 'DEALER INCLUSIONS', value: 'Free Helmet, Full Tank & Free Delivery' },
        { label: 'CONDITION & WARRANTY', value: 'Good Condition • With JMC Warranty' },
      ],
    },
    {
      id: 'jmc-motor-cfmoto-nk300-2021',
      sku: 'CFM-300NK-2021',
      category_key: 'superbikes',
      category_badge: 'NAKED SPORT 300CC',
      transmission_type: 'Manual Transmission',
      brand: 'CFMOTO',
      name: '300NK ABS TFT Display (2021 Model • 10K ODO)',
      price: '₱89,000.00',
      numeric_price: 89000,
      monthly_price: '10K km ODO • Complete Papers • Registered',
      engine_spec: '292.4cc Liquid-Cooled DOHC Single-Cylinder',
      power_spec: '27.5 HP • 6-Speed Manual • Continental ABS • 10K ODO',
      image: '/uploads/jmc-motor-cfmoto-nk300-2021.jpg',
      stock_branches: 'IN STOCK • JMC CARMOTO TORIL & POLOMOLOK',
      voucher_code: 'JMCNK300',
      voucher_discount: 'Free Helmet + Free Full Tank + Free Delivery',
      description:
        'Aggressive 2021 CFMoto 300NK naked streetfighter (10K ODO) at JMC CarMoto for ₱89,000. Registered with complete papers, full-color TFT dash, ABS brakes, free helmet, full tank, and warranty.',
      colorways: [
        { name: 'Nebula Black / Cyan', hex: '#06B6D4' },
        { name: 'Titanium Silver', hex: '#52525B' },
      ],
      telemetrySpecs: [
        { label: 'ENGINE ARCHITECTURE', value: '292.4cc Liquid-Cooled DOHC Bosch EFI' },
        { label: 'MODEL YEAR & ODO', value: '2021 Model • 10,000 km Odometer' },
        { label: 'TRANSMISSION', value: '6-Speed Manual Slipper Clutch' },
        { label: 'PAPERS & REGISTRATION', value: 'Complete Papers • Registered' },
        { label: 'DEALER INCLUSIONS', value: 'Free Helmet, Full Tank & Free Delivery' },
        { label: 'CONDITION & WARRANTY', value: 'Good Condition • With JMC Warranty' },
      ],
    },
    {
      id: 'jmc-motor-yamaha-yz250fx',
      sku: 'YMH-YZ250FX-JMC',
      category_key: 'superbikes',
      category_badge: '4-STROKE ENDURO DIRTBIKE',
      transmission_type: 'Manual Transmission',
      brand: 'YAMAHA',
      name: 'YZ250FX 4-Stroke Cross-Country Competition Dirtbike',
      price: '₱295,000.00',
      numeric_price: 295000,
      monthly_price: 'Trail & Competition Ready • With Warranty',
      engine_spec: '250cc Liquid-Cooled DOHC 4-Valve Titanium 4-Stroke',
      power_spec: 'YZ Reverse-Head Motor • 6-Speed Wide-Ratio • Electric Start',
      image: '/uploads/jmc-motor-yamaha-yz250fx.jpg',
      stock_branches: 'IN STOCK • JMC CARMOTO TORIL & POLOMOLOK',
      voucher_code: 'JMCYZFX295',
      voucher_discount: 'Free Helmet + Free Full Tank + Free Delivery',
      description:
        'Track and trail weapon Yamaha YZ250FX 4-stroke available at JMC CarMoto for ₱295,000. KYB SSS forks, bilateral beam aluminum frame, good condition, includes free helmet, full tank, free delivery, and warranty.',
      colorways: [
        { name: 'Team Yamaha Racing Blue', hex: '#1D4ED8' },
      ],
      telemetrySpecs: [
        { label: 'ENGINE ARCHITECTURE', value: '250cc DOHC 4-Stroke Titanium 4-Valve' },
        { label: 'STARTING & TUNING', value: 'Electric Start • YZ Power Tuner Ready' },
        { label: 'TRANSMISSION', value: '6-Speed Wide-Ratio Enduro Gearbox' },
        { label: 'SUSPENSION', value: 'KYB Speed-Sensitive System (SSS) Coil Spring' },
        { label: 'DEALER INCLUSIONS', value: 'Free Helmet, Full Tank & Free Delivery' },
        { label: 'CONDITION & WARRANTY', value: 'Good Condition • With JMC Warranty' },
      ],
    },
    {
      id: 'jmc-motor-kymco-dollar150',
      sku: 'KYM-DLR150-JMC',
      category_key: 'scooters',
      category_badge: 'UTILITY SCOOTER • 1K ODO',
      transmission_type: 'Automatic Scooter',
      brand: 'KYMCO',
      name: 'Dollar 150 Utility Scooter (1K km Ultra-Low ODO)',
      price: '₱99,000.00',
      numeric_price: 99000,
      monthly_price: '1K km ODO • Complete Papers • Like New',
      engine_spec: '150cc ISG Quiet-Start 4-Valve Fuel-Injected',
      power_spec: '11.5 PS • Automatic CVT • 1,000 km Ultra-Low ODO',
      image: '/uploads/jmc-motor-kymco-dollar150.jpg',
      stock_branches: 'IN STOCK • JMC CARMOTO TORIL & POLOMOLOK',
      voucher_code: 'JMCKYM99',
      voucher_discount: '1K ODO Unit • Free Helmet, Full Tank & Delivery',
      description:
        'Practically brand new Kymco Dollar 150 with only 1K km odometer reading at JMC CarMoto for ₱99,000. Heavy-duty utility rack chassis, complete papers, registered, free helmet, full tank, and warranty.',
      colorways: [
        { name: 'Matte Tactical White / Olive', hex: '#D9F99D' },
        { name: 'Utility Gray', hex: '#52525B' },
      ],
      telemetrySpecs: [
        { label: 'ENGINE ARCHITECTURE', value: '150cc ISG 4-Valve Fuel-Injected' },
        { label: 'ODOMETER READING', value: '1,000 km (1K ODO) • Fresh Unit' },
        { label: 'TRANSMISSION', value: 'Automatic CVT Transmission' },
        { label: 'PAPERS & REGISTRATION', value: 'Complete Papers • Registered' },
        { label: 'DEALER INCLUSIONS', value: 'Free Helmet, Full Tank & Free Delivery' },
        { label: 'CONDITION & WARRANTY', value: 'Good Condition • With JMC Warranty' },
      ],
    },
    {
      id: 'jmc-motor-yamaha-yz250',
      sku: 'YMH-YZ250-MX',
      category_key: 'superbikes',
      category_badge: 'MOTOCROSS OFF-ROAD',
      transmission_type: 'Manual Transmission',
      brand: 'YAMAHA',
      name: 'YZ250 Competition Off-Road Dirtbike',
      price: '₱279,000.00',
      numeric_price: 279000,
      monthly_price: 'Ready to Ride • Free Helmet & Full Tank',
      engine_spec: '249cc Liquid-Cooled YPVS Power-Valve Motor',
      power_spec: '5-Speed Close-Ratio • Semi-Double Cradle Alloy Frame',
      image: '/uploads/jmc-motor-yamaha-yz250.jpg',
      stock_branches: 'IN STOCK • JMC CARMOTO TORIL & POLOMOLOK',
      voucher_code: 'JMCYZ279',
      voucher_discount: 'Free Helmet + Free Full Tank + Free Delivery',
      description:
        'Crisp and trail-ready Yamaha YZ250 dirtbike available at JMC CarMoto for ₱279,000. Built with championship aluminum frame, KYB suspension, good condition, free helmet, full tank, free delivery, and warranty.',
      colorways: [
        { name: 'Monster Racing Black / Blue', hex: '#1D4ED8' },
      ],
      telemetrySpecs: [
        { label: 'ENGINE ARCHITECTURE', value: '249cc Liquid-Cooled YPVS Competition Motor' },
        { label: 'CHASSIS', value: 'Lightweight Forged Aluminum Semi-Double Cradle' },
        { label: 'TRANSMISSION', value: '5-Speed Close-Ratio Manual Clutch' },
        { label: 'SUSPENSION', value: 'KYB Fully Adjustable Inverted Forks' },
        { label: 'DEALER INCLUSIONS', value: 'Free Helmet, Full Tank & Free Delivery' },
        { label: 'CONDITION & WARRANTY', value: 'Good Condition • With JMC Warranty' },
      ],
    },
    {
      id: 'jmc-motor-nmax-v2-2023',
      sku: 'YMH-NMX155V2-2023',
      category_key: 'scooters',
      category_badge: 'MAXI SCOOTER ABS',
      transmission_type: 'Automatic Scooter',
      brand: 'YAMAHA',
      name: 'NMAX 155 V2 ABS (2023 Model • 10K ODO)',
      price: '₱110,000.00',
      numeric_price: 110000,
      monthly_price: '10K km ODO • Complete Papers • Registered',
      engine_spec: '155cc Blue Core VVA Liquid-Cooled 4-Valve',
      power_spec: '15.4 PS • Dual-Channel ABS + TCS • 10K Odometer',
      image: '/uploads/jmc-motor-nmax-v2-2023.jpg',
      stock_branches: 'IN STOCK • JMC CARMOTO TORIL & POLOMOLOK',
      voucher_code: 'JMCNMX110',
      voucher_discount: 'Free Helmet + Free Full Tank + Free Delivery',
      description:
        'Fresh 2023 Yamaha NMAX V2 ABS with only 10K km odometer at JMC CarMoto for ₱110,000. Registered with complete papers, keyless Smart Key, Traction Control, free helmet, full tank, delivery, and warranty.',
      colorways: [
        { name: 'Matte Black / Gold Wheels', hex: '#18181B' },
        { name: 'Prestige Gray', hex: '#52525B' },
      ],
      telemetrySpecs: [
        { label: 'ENGINE ARCHITECTURE', value: '155cc Blue Core SOHC 4-Valve VVA' },
        { label: 'MODEL YEAR & ODO', value: '2023 Model • 10,000 km Odometer' },
        { label: 'TRANSMISSION & SAFETY', value: 'Automatic CVT • Dual-Channel ABS + TCS' },
        { label: 'PAPERS & REGISTRATION', value: 'Complete Papers • Registered' },
        { label: 'DEALER INCLUSIONS', value: 'Free Helmet, Full Tank & Free Delivery' },
        { label: 'CONDITION & WARRANTY', value: 'Good Condition • With JMC Warranty' },
      ],
    },
    {
      id: 'jmc-motor-cb150x-2024',
      sku: 'HND-CB150X-2024',
      category_key: 'underbone-clutch',
      category_badge: 'ADVENTURE SPORT TOURING',
      transmission_type: 'Manual Transmission',
      brand: 'HONDA',
      name: 'CB150X Adventure (2024 Model • Low ODO)',
      price: '₱119,000.00',
      numeric_price: 119000,
      monthly_price: 'Low ODO • Complete Papers • Registered',
      engine_spec: '149cc Liquid-Cooled DOHC 4-Valve PGM-FI',
      power_spec: '15.6 PS • 6-Speed Manual • Inverted Showa Forks',
      image: '/uploads/jmc-motor-cb150x-2024.jpg',
      stock_branches: 'IN STOCK • JMC CARMOTO TORIL & POLOMOLOK',
      voucher_code: 'JMCCB119',
      voucher_discount: 'Free Helmet + Free Full Tank + Free Delivery',
      description:
        'Fresh 2024 Honda CB150X low-mileage adventure bike from JMC CarMoto at ₱119,000. Complete papers, registered, upright touring ergonomics, Showa upside-down forks, free helmet, full tank, free delivery, and warranty.',
      colorways: [
        { name: 'Amazon Matte Green / Black', hex: '#3F6212' },
        { name: 'Volcano Matte Black', hex: '#18181B' },
      ],
      telemetrySpecs: [
        { label: 'ENGINE ARCHITECTURE', value: '149cc Liquid-Cooled DOHC 4-Valve PGM-FI' },
        { label: 'MODEL YEAR & ODO', value: '2024 Model • Low Odometer' },
        { label: 'TRANSMISSION', value: '6-Speed Manual Transmission' },
        { label: 'PAPERS & REGISTRATION', value: 'Complete Papers • Registered' },
        { label: 'DEALER INCLUSIONS', value: 'Free Helmet, Full Tank & Free Delivery' },
        { label: 'CONDITION & WARRANTY', value: 'Good Condition • With JMC Warranty' },
      ],
    },
  ];

  const initialCarProducts = [
    {
      id: 'jmc-car-navara-pro4x-2022',
      sku: 'NSN-NVRPRO4X-2022',
      category_key: 'cars',
      category_badge: '4X4 OFF-ROAD PICKUP',
      transmission_type: '4x4 Off-Road / AT',
      brand: 'NISSAN',
      name: 'Navara PRO-4X 4x4 Automatic Transmission (2022 Model)',
      price: '₱1,095,000.00',
      numeric_price: 1095000,
      monthly_price: 'DP ₱165K • ₱32,234/mo (4Y) • ₱38,767/mo (3Y)',
      engine_spec: '2.5L YD25DDTi Turbo Intercooled Diesel 4x4',
      power_spec: '190 PS • 450 Nm Torque • 7-Speed AT w/ 4WD Lock',
      image: '/uploads/jmc-car-navara-pro4x-2022.jpg',
      stock_branches: 'IN STOCK • JMC CARMOTO TORIL & POLOMOLOK',
      voucher_code: 'DP165K',
      voucher_discount: 'DP ₱165K • ₱32,234/mo (4Y) / ₱38,767/mo (3Y)',
      description:
        '2022 Nissan Navara PRO-4X 4x4 AT available in cash or flexible financing at JMC CarMoto. Cash price ₱1,095,000 or ₱165,000 DP (₱38,767/mo for 3 years or ₱32,234/mo for 4 years). Complete clean OR/CR papers.',
      colorways: [
        { name: 'Stealth Gray / Lava Red PRO-4X', hex: '#4B5563' },
        { name: 'Brilliant Silver', hex: '#9CA3AF' },
      ],
      telemetrySpecs: [
        { label: 'ENGINE ARCHITECTURE', value: '2.5L YD25DDTi Variable Turbo Diesel' },
        { label: 'DOWNPAYMENT OPTION', value: '₱165,000 Downpayment (Financing)' },
        { label: 'MONTHLY FINANCING', value: '₱38,767/mo (3 Yrs) • ₱32,234/mo (4 Yrs)' },
        { label: 'DRIVETRAIN', value: 'Shift-on-the-Fly 4x4 w/ 7-Speed AT' },
        { label: 'OFF-ROAD FEATURES', value: 'Electronic Locking Rear Diff • 360° Monitor' },
        { label: 'DOCUMENTS & WARRANTY', value: 'Complete Original OR/CR • Dealer Verified' },
      ],
    },
    {
      id: 'jmc-car-mg-zs-alpha-2019',
      sku: 'MG-ZSALPHA-2019',
      category_key: 'cars',
      category_badge: 'PANORAMIC CROSSOVER AT',
      transmission_type: 'Automatic / CVT Car',
      brand: 'MG',
      name: 'ZS Alpha Panoramic Sunroof AT (2019 Model)',
      price: '₱485,000.00',
      numeric_price: 485000,
      monthly_price: 'DP ₱72K • ₱14,272/mo (4Y) • ₱17,165/mo (3Y)',
      engine_spec: '1.5L DOHC 16V NSE Major Gasoline',
      power_spec: '114 HP • Automatic • Panoramic Skyroof & Push Start',
      image: '/uploads/jmc-car-mg-zs-alpha-2019.jpg',
      stock_branches: 'IN STOCK • JMC CARMOTO TORIL & POLOMOLOK',
      voucher_code: 'DP72K',
      voucher_discount: 'DP ₱72K • ₱14,272/mo (4Y) / ₱17,165/mo (3Y)',
      description:
        '2019 MG ZS Alpha top-of-the-line crossover with panoramic sunroof at JMC CarMoto. Cash ₱485,000 or ₱72,000 Downpayment (₱17,165/mo 3Y or ₱14,272/mo 4Y). Complete papers and inspected.',
      colorways: [
        { name: 'Laser Blue Metallic', hex: '#1D4ED8' },
        { name: 'Electro Optic Orange', hex: '#EA580C' },
      ],
      telemetrySpecs: [
        { label: 'ENGINE ARCHITECTURE', value: '1.5L DOHC 16V 4-Cylinder Gasoline' },
        { label: 'DOWNPAYMENT OPTION', value: '₱72,000 Low Downpayment' },
        { label: 'MONTHLY FINANCING', value: '₱17,165/mo (3 Yrs) • ₱14,272/mo (4 Yrs)' },
        { label: 'TRANSMISSION', value: 'Automatic w/ Tiptronic Manual Mode' },
        { label: 'CABIN HIGHLIGHT', value: 'Full Panoramic Sunroof • Leather Seats' },
        { label: 'DOCUMENTS & WARRANTY', value: 'Complete Papers (OR/CR) • Verified Unit' },
      ],
    },
    {
      id: 'jmc-car-montero-gls-2016',
      sku: 'MTS-MNTGLS-2016',
      category_key: 'cars',
      category_badge: '7-SEATER DIESEL SUV',
      transmission_type: 'Automatic / CVT Car',
      brand: 'MITSUBISHI',
      name: 'Montero Sport GLS 2.4L Diesel Automatic (2016 Model)',
      price: '₱745,000.00',
      numeric_price: 745000,
      monthly_price: 'DP ₱112K • ₱21,925/mo (4Y) • ₱26,368/mo (3Y)',
      engine_spec: '2.4L 4N15 MIVEC Clean Diesel VGT Turbo',
      power_spec: '181 PS • 430 Nm • 8-Speed AT w/ Paddle Shifters',
      image: '/uploads/jmc-car-montero-gls-2016.jpg',
      stock_branches: 'IN STOCK • JMC CARMOTO TORIL & POLOMOLOK',
      voucher_code: 'DP112K',
      voucher_discount: 'DP ₱112K • ₱21,925/mo (4Y) / ₱26,368/mo (3Y)',
      description:
        '2016 Mitsubishi Montero Sport GLS Diesel AT available at JMC CarMoto. Cash ₱745,000 or ₱112,000 Downpayment (₱26,368/mo 3Y or ₱21,925/mo 4Y). Well-maintained 7-seater SUV with complete papers.',
      colorways: [
        { name: 'Savanna White', hex: '#F8FAFC' },
        { name: 'Sterling Silver', hex: '#9CA3AF' },
      ],
      telemetrySpecs: [
        { label: 'ENGINE ARCHITECTURE', value: '2.4L 4N15 MIVEC VGT Turbo Diesel' },
        { label: 'DOWNPAYMENT OPTION', value: '₱112,000 Downpayment' },
        { label: 'MONTHLY FINANCING', value: '₱26,368/mo (3 Yrs) • ₱21,925/mo (4 Yrs)' },
        { label: 'TRANSMISSION', value: '8-Speed Automatic w/ Paddle Shifters' },
        { label: 'CAPACITY', value: '7-Seater Midsize SUV w/ Dual Zone A/C' },
        { label: 'DOCUMENTS & WARRANTY', value: 'Complete Papers (OR/CR) • Verified Unit' },
      ],
    },
    {
      id: 'jmc-car-fj-cruiser-2022',
      sku: 'TYT-FJC4X4-2022',
      category_key: 'cars',
      category_badge: '4X4 V6 OFF-ROAD SUV',
      transmission_type: '4x4 Off-Road / AT',
      brand: 'TOYOTA',
      name: 'FJ Cruiser 4.0L V6 4x4 Automatic (2022 Model)',
      price: '₱1,795,000.00',
      numeric_price: 1795000,
      monthly_price: 'DP ₱270K • ₱52,827/mo (4Y) • ₱63,532/mo (3Y)',
      engine_spec: '4.0L 1GR-FE Dual VVT-i 24-Valve V6',
      power_spec: '268 HP • 380 Nm • Part-Time 4WD w/ A-TRAC',
      image: '/uploads/jmc-car-fj-cruiser-2022.jpg',
      stock_branches: 'IN STOCK • JMC CARMOTO TORIL & POLOMOLOK',
      voucher_code: 'DP270K',
      voucher_discount: 'DP ₱270K • ₱52,827/mo (4Y) / ₱63,532/mo (3Y)',
      description:
        'Iconic 2022 Toyota FJ Cruiser 4x4 V6 AT offered by JMC CarMoto. Cash price ₱1,795,000 or ₱270,000 Downpayment (₱63,532/mo 3Y or ₱52,827/mo 4Y). Collector-grade 4x4 SUV with complete papers.',
      colorways: [
        { name: 'Gray / White Roof', hex: '#6B7280' },
        { name: 'Smoky Blue', hex: '#1E3A8A' },
      ],
      telemetrySpecs: [
        { label: 'ENGINE ARCHITECTURE', value: '4.0L 1GR-FE DOHC V6 Gasoline' },
        { label: 'DOWNPAYMENT OPTION', value: '₱270,000 Downpayment' },
        { label: 'MONTHLY FINANCING', value: '₱63,532/mo (3 Yrs) • ₱52,827/mo (4 Yrs)' },
        { label: 'DRIVETRAIN', value: 'Part-Time 4WD + Rear Diff Lock + Crawl Control' },
        { label: 'HORSEPOWER & TORQUE', value: '268 HP @ 5,600 RPM • 380 Nm' },
        { label: 'DOCUMENTS & WARRANTY', value: 'Complete Papers (OR/CR) • Verified Unit' },
      ],
    },
    {
      id: 'jmc-car-haval-h6-2026',
      sku: 'HVL-H6HEV-2026',
      category_key: 'cars',
      category_badge: 'SUPREME HYBRID AT SUV',
      transmission_type: 'Automatic / CVT Car',
      brand: 'HAVAL',
      name: 'H6 Supreme Hybrid Automatic (2026 Model)',
      price: '₱1,295,000.00',
      numeric_price: 1295000,
      monthly_price: 'DP ₱195K • ₱38,111/mo (4Y) • ₱45,836/mo (3Y)',
      engine_spec: '1.5L Turbo Dedicated Hybrid (DHT) System',
      power_spec: '243 PS Combined • 530 Nm • Coding Exempt Hybrid',
      image: '/uploads/jmc-car-haval-h6-2026.jpg',
      stock_branches: 'IN STOCK • JMC CARMOTO TORIL & POLOMOLOK',
      voucher_code: 'DP195K',
      voucher_discount: 'DP ₱195K • ₱38,111/mo (4Y) / ₱45,836/mo (3Y)',
      description:
        'Late-model 2026 Haval H6 Supreme Hybrid AT at JMC CarMoto. Cash price ₱1,295,000 or ₱195,000 DP (₱45,836/mo 3Y or ₱38,111/mo 4Y). Coding-exempt hybrid SUV loaded with panoramic roof and 360 cameras.',
      colorways: [
        { name: 'Ayres Gray Metallic', hex: '#4B5563' },
        { name: 'Hamilton White', hex: '#F8FAFC' },
      ],
      telemetrySpecs: [
        { label: 'ENGINE ARCHITECTURE', value: '1.5L Turbo DHT Hybrid Powertrain' },
        { label: 'DOWNPAYMENT OPTION', value: '₱195,000 Downpayment' },
        { label: 'MONTHLY FINANCING', value: '₱45,836/mo (3 Yrs) • ₱38,111/mo (4 Yrs)' },
        { label: 'TRANSMISSION', value: 'Dedicated Hybrid Transmission (DHT Auto)' },
        { label: 'SAFETY & TECH', value: '360° Cam • Autonomous Braking • Panorama Roof' },
        { label: 'DOCUMENTS & WARRANTY', value: 'Complete Papers (OR/CR) • Verified Unit' },
      ],
    },
    {
      id: 'jmc-car-nissan-juke-2017',
      sku: 'NSN-JUKE16-2017',
      category_key: 'cars',
      category_badge: 'SPORT SUBCOMPACT CVT',
      transmission_type: 'Automatic / CVT Car',
      brand: 'NISSAN',
      name: 'Juke 1.6L CVT Push Start (2017 Model)',
      price: '₱495,000.00',
      numeric_price: 495000,
      monthly_price: 'DP ₱75K • ₱14,566/mo (4Y) • ₱17,519/mo (3Y)',
      engine_spec: '1.6L HR16DE Dual-Injector Inline-4',
      power_spec: '116 PS • Xtronic CVT • Intelligent Key Push Start',
      image: '/uploads/jmc-car-nissan-juke-2017.jpg',
      stock_branches: 'IN STOCK • JMC CARMOTO TORIL & POLOMOLOK',
      voucher_code: 'DP75K',
      voucher_discount: 'DP ₱75K • ₱14,566/mo (4Y) / ₱17,519/mo (3Y)',
      description:
        'Clean 2017 Nissan Juke 1.6L CVT Push Start at JMC CarMoto for ₱495,000 cash or ₱75,000 Downpayment (₱17,519/mo 3Y or ₱14,566/mo 4Y). Complete papers and ready for viewing.',
      colorways: [
        { name: 'Black Obsidian', hex: '#18181B' },
        { name: 'Red Alert', hex: '#DC2626' },
      ],
      telemetrySpecs: [
        { label: 'ENGINE ARCHITECTURE', value: '1.6L HR16DE 16-Valve Inline-4' },
        { label: 'DOWNPAYMENT OPTION', value: '₱75,000 Low Downpayment' },
        { label: 'MONTHLY FINANCING', value: '₱17,519/mo (3 Yrs) • ₱14,566/mo (4 Yrs)' },
        { label: 'TRANSMISSION', value: 'Xtronic CVT w/ Normal, Sport & Eco Modes' },
        { label: 'FEATURES', value: 'Push-Button Start • Integrated Control Display' },
        { label: 'DOCUMENTS & WARRANTY', value: 'Complete Papers (OR/CR) • Verified Unit' },
      ],
    },
    {
      id: 'jmc-car-ford-transit-2020',
      sku: 'FRD-TRNS15-2020',
      category_key: 'cars',
      category_badge: '15-SEATER DIESEL VAN',
      transmission_type: 'Manual Transmission',
      brand: 'FORD',
      name: 'Transit 15-Seater Diesel Manual (2020 Model)',
      price: '₱1,795,000.00',
      numeric_price: 1795000,
      monthly_price: 'DP ₱270K • ₱52,827/mo (4Y) • ₱63,532/mo (3Y)',
      engine_spec: '2.2L Duratorq TDCi Turbo Diesel I4',
      power_spec: '135 PS • 385 Nm • 6-Speed Manual • High-Roof 15-Seater',
      image: '/uploads/jmc-car-ford-transit-2020.jpg',
      stock_branches: 'IN STOCK • JMC CARMOTO TORIL & POLOMOLOK',
      voucher_code: 'DP270K',
      voucher_discount: 'DP ₱270K • ₱52,827/mo (4Y) / ₱63,532/mo (3Y)',
      description:
        '2020 Ford Transit 15-Seater Diesel Manual van at JMC CarMoto. Ideal for executive shuttle or family travel. Cash ₱1,795,000 or ₱270,000 DP (₱63,532/mo 3Y or ₱52,827/mo 4Y).',
      colorways: [
        { name: 'Frozen White', hex: '#F8FAFC' },
      ],
      telemetrySpecs: [
        { label: 'ENGINE ARCHITECTURE', value: '2.2L Duratorq TDCi Intercooled Diesel' },
        { label: 'DOWNPAYMENT OPTION', value: '₱270,000 Downpayment' },
        { label: 'MONTHLY FINANCING', value: '₱63,532/mo (3 Yrs) • ₱52,827/mo (4 Yrs)' },
        { label: 'TRANSMISSION', value: '6-Speed Manual Transmission' },
        { label: 'CAPACITY', value: '15-Seater High-Roof w/ Rear Climate Ducts' },
        { label: 'DOCUMENTS & WARRANTY', value: 'Complete Papers (OR/CR) • Verified Unit' },
      ],
    },
    {
      id: 'jmc-car-hilux-conquest-2020',
      sku: 'TYT-HLXCNQ-2020',
      category_key: 'cars',
      category_badge: 'CONQUEST DIESEL PICKUP',
      transmission_type: '4x4 Off-Road / AT',
      brand: 'TOYOTA',
      name: 'Hilux Conquest G 2.4L Diesel (2020 Model)',
      price: '₱995,000.00',
      numeric_price: 995000,
      monthly_price: 'DP ₱150K • ₱29,282/mo (4Y) • ₱35,217/mo (3Y)',
      engine_spec: '2.4L 2GD-FTV VNT Turbo Diesel',
      power_spec: '150 PS • 400 Nm Torque • Conquest Factory Body Kit',
      image: '/uploads/jmc-car-hilux-conquest-2020.jpg',
      stock_branches: 'IN STOCK • JMC CARMOTO TORIL & POLOMOLOK',
      voucher_code: 'DP150K',
      voucher_discount: 'DP ₱150K • ₱29,282/mo (4Y) / ₱35,217/mo (3Y)',
      description:
        '2020 Toyota Hilux Conquest G Diesel available at JMC CarMoto. Cash ₱995,000 or ₱150,000 DP (₱35,217/mo 3Y or ₱29,282/mo 4Y). Clean unit with complete OR/CR papers.',
      colorways: [
        { name: 'Super White II / Black Trim', hex: '#F8FAFC' },
        { name: 'Attitude Black Mica', hex: '#18181B' },
      ],
      telemetrySpecs: [
        { label: 'ENGINE ARCHITECTURE', value: '2.4L 2GD-FTV VNT Intercooled Diesel' },
        { label: 'DOWNPAYMENT OPTION', value: '₱150,000 Downpayment' },
        { label: 'MONTHLY FINANCING', value: '₱35,217/mo (3 Yrs) • ₱29,282/mo (4 Yrs)' },
        { label: 'MODEL & TRIM', value: '2020 Conquest G Sports Bar & Fender Flares' },
        { label: 'TORQUE & OUTPUT', value: '150 PS • 400 Nm Heavy-Duty Pulling Power' },
        { label: 'DOCUMENTS & WARRANTY', value: 'Complete Papers (OR/CR) • Verified Unit' },
      ],
    },
    {
      id: 'jmc-car-navara-vl-2021',
      sku: 'NSN-NVRVL4X4-2021',
      category_key: 'cars',
      category_badge: '4X4 MT PUSH START',
      transmission_type: '4x4 Off-Road / AT',
      brand: 'NISSAN',
      name: 'Navara VL 4x4 Manual Push Start (2021 Model)',
      price: '₱895,000.00',
      numeric_price: 895000,
      monthly_price: 'DP ₱135K • ₱26,339/mo (4Y) • ₱31,677/mo (3Y)',
      engine_spec: '2.5L YD25DDTi Turbo Diesel 4x4',
      power_spec: '190 PS • 450 Nm • 6-Speed Manual 4WD + Push Start',
      image: '/uploads/jmc-car-navara-vl-2021.jpg',
      stock_branches: 'IN STOCK • JMC CARMOTO TORIL & POLOMOLOK',
      voucher_code: 'DP135K',
      voucher_discount: 'DP ₱135K • ₱26,339/mo (4Y) / ₱31,677/mo (3Y)',
      description:
        'Price-dropped 2021 Nissan Navara VL 4x4 Manual Push Start (from ₱995K down to ₱895,000 cash) at JMC CarMoto. Financing available at ₱135K DP (₱31,677/mo 3Y or ₱26,339/mo 4Y).',
      colorways: [
        { name: 'Savanna Orange / Gunmetal', hex: '#EA580C' },
        { name: 'Alpine White', hex: '#F8FAFC' },
      ],
      telemetrySpecs: [
        { label: 'ENGINE ARCHITECTURE', value: '2.5L YD25DDTi 16-Valve VGS Turbo Diesel' },
        { label: 'DOWNPAYMENT OPTION', value: '₱135,000 Downpayment' },
        { label: 'MONTHLY FINANCING', value: '₱31,677/mo (3 Yrs) • ₱26,339/mo (4 Yrs)' },
        { label: 'DRIVETRAIN', value: '6-Speed Manual Transmission w/ 4x4 Transfer Case' },
        { label: 'KEY FEATURES', value: 'Push-Button Start • Zero Gravity Coil-Spring Rear' },
        { label: 'DOCUMENTS & WARRANTY', value: 'Complete Papers (OR/CR) • Verified Unit' },
      ],
    },
    {
      id: 'jmc-car-mazda-bongo-2021',
      sku: 'MZD-BONGO-2021',
      category_key: 'cars',
      category_badge: 'DOUBLE CAB UTILITY TRUCK',
      transmission_type: 'Manual Transmission',
      brand: 'MAZDA',
      name: 'Bongo Double Cab Drop-Side MT (2021 Model)',
      price: '₱595,000.00',
      numeric_price: 595000,
      monthly_price: 'DP ₱90K • ₱17,510/mo (4Y) • ₱21,058/mo (3Y)',
      engine_spec: '2.2L R2 Diesel Crew-Cab Engine',
      power_spec: 'Manual Transmission • 6-Passenger Double Cab Drop-Side',
      image: '/uploads/jmc-car-mazda-bongo-2021.jpg',
      stock_branches: 'IN STOCK • JMC CARMOTO TORIL & POLOMOLOK',
      voucher_code: 'DP90K',
      voucher_discount: 'DP ₱90K • ₱17,510/mo (4Y) / ₱21,058/mo (3Y)',
      description:
        'Work-ready 2021 Mazda Bongo Double Cab Drop-Side Manual truck at JMC CarMoto. Cash ₱595,000 or ₱90,000 Downpayment (₱21,058/mo 3Y or ₱17,510/mo 4Y). Clean chassis with complete papers.',
      colorways: [
        { name: 'Pure White Utility', hex: '#F8FAFC' },
      ],
      telemetrySpecs: [
        { label: 'ENGINE ARCHITECTURE', value: '2.2L Heavy-Duty Commercial Diesel' },
        { label: 'DOWNPAYMENT OPTION', value: '₱90,000 Low Downpayment' },
        { label: 'MONTHLY FINANCING', value: '₱21,058/mo (3 Yrs) • ₱17,510/mo (4 Yrs)' },
        { label: 'BODY STYLE', value: 'Double Cab 4-Door Crew + Drop-Side Cargo Bed' },
        { label: 'TRANSMISSION', value: '5-Speed Manual Heavy-Duty Gearbox' },
        { label: 'DOCUMENTS & WARRANTY', value: 'Complete Papers (OR/CR) • Ready to Work' },
      ],
    },
    {
      id: 'jmc-car-honda-crv-2019',
      sku: 'HND-CRV19-AT',
      category_key: 'cars',
      category_badge: 'SUV PUSH START AT',
      transmission_type: 'Automatic / CVT Car',
      brand: 'HONDA',
      name: 'CR-V 2.0L Paddle Shifter Push Start AT (2019 Model)',
      price: '₱695,000.00',
      numeric_price: 695000,
      monthly_price: 'DP ₱105K • ₱20,453/mo (4Y) • ₱24,598/mo (3Y)',
      engine_spec: '2.0L SOHC i-VTEC Inline-4 Earth Dreams CVT',
      power_spec: '154 PS • Steering Paddle Shifters + Smart Push Start',
      image: '/uploads/jmc-car-honda-crv-2019.jpg',
      stock_branches: 'IN STOCK • JMC CARMOTO TORIL & POLOMOLOK',
      voucher_code: 'DP105K',
      voucher_discount: 'DP ₱105K • ₱20,453/mo (4Y) / ₱24,598/mo (3Y)',
      description:
        'Markdown promo on this 2019 Honda CR-V Automatic with Paddle Shifter & Push Start at JMC CarMoto (₱695,000 cash, reduced from ₱795K). Financing ₱105,000 DP (₱24,598/mo 3Y or ₱20,453/mo 4Y).',
      colorways: [
        { name: 'Modern Steel Gray', hex: '#4B5563' },
        { name: 'White Orchid Pearl', hex: '#F8FAFC' },
      ],
      telemetrySpecs: [
        { label: 'ENGINE ARCHITECTURE', value: '2.0L SOHC i-VTEC 16-Valve Engine' },
        { label: 'DOWNPAYMENT OPTION', value: '₱105,000 Downpayment' },
        { label: 'MONTHLY FINANCING', value: '₱24,598/mo (3 Yrs) • ₱20,453/mo (4 Yrs)' },
        { label: 'TRANSMISSION', value: 'Earth Dreams CVT w/ Paddle Shifters' },
        { label: 'FEATURES', value: 'Smart Entry Push Start • Electronic Parking Brake' },
        { label: 'DOCUMENTS & WARRANTY', value: 'Complete Papers (OR/CR) • Verified Unit' },
      ],
    },
    {
      id: 'jmc-car-hyundai-santafe-2019',
      sku: 'HYD-SNTF19-CRDI',
      category_key: 'cars',
      category_badge: 'CRDI DIESEL SUV • 360 CAM',
      transmission_type: 'Automatic / CVT Car',
      brand: 'HYUNDAI',
      name: 'Santa Fe 2.2L CRDi Diesel AT w/ 360 Camera (2019 Model)',
      price: '₱795,000.00',
      numeric_price: 795000,
      monthly_price: 'DP ₱120K • ₱23,396/mo (4Y) • ₱28,138/mo (3Y)',
      engine_spec: '2.2L R-Engine CRDi e-VGT Turbo Diesel',
      power_spec: '200 PS • 440 Nm • 8-Speed Auto w/ 360 Surround View',
      image: '/uploads/jmc-car-hyundai-santafe-2019.jpg',
      stock_branches: 'IN STOCK • JMC CARMOTO TORIL & POLOMOLOK',
      voucher_code: 'DP120K',
      voucher_discount: 'DP ₱120K • ₱23,396/mo (4Y) / ₱28,138/mo (3Y)',
      description:
        'Premium 2019 Hyundai Santa Fe 2.2L CRDi Diesel Automatic equipped with 360° camera at JMC CarMoto. Cash ₱795,000 or ₱120,000 DP (₱28,138/mo 3Y or ₱23,396/mo 4Y). Complete papers.',
      colorways: [
        { name: 'Phantom Black / Alloy Trim', hex: '#18181B' },
        { name: 'Glacier White', hex: '#F8FAFC' },
      ],
      telemetrySpecs: [
        { label: 'ENGINE ARCHITECTURE', value: '2.2L R-Series CRDi e-VGT Diesel' },
        { label: 'DOWNPAYMENT OPTION', value: '₱120,000 Downpayment' },
        { label: 'MONTHLY FINANCING', value: '₱28,138/mo (3 Yrs) • ₱23,396/mo (4 Yrs)' },
        { label: 'TRANSMISSION', value: '8-Speed SHIFTRONIC Automatic' },
        { label: 'CAMERA & CABIN', value: '360° Around View Monitor • Leather 7-Seater' },
        { label: 'DOCUMENTS & WARRANTY', value: 'Complete Papers (OR/CR) • Verified Unit' },
      ],
    },
    {
      id: 'jmc-car-hilux-conquest-4x4-2018',
      sku: 'TYT-HLX4X4-2018',
      category_key: 'cars',
      category_badge: '4X4 CONQUEST MT PICKUP',
      transmission_type: '4x4 Off-Road / AT',
      brand: 'TOYOTA',
      name: 'Hilux Conquest G 4x4 Manual Transmission (2018 Model)',
      price: '₱985,000.00',
      numeric_price: 985000,
      monthly_price: 'DP ₱148K • ₱28,987/mo (4Y) • ₱34,863/mo (3Y)',
      engine_spec: '2.8L 1GD-FTV Turbo Intercooled Diesel 4x4',
      power_spec: '177 PS • 420 Nm • 6-Speed iMT Manual w/ Diff Lock',
      image: '/uploads/jmc-car-hilux-conquest-4x4-2018.jpg',
      stock_branches: 'IN STOCK • JMC CARMOTO TORIL & POLOMOLOK',
      voucher_code: 'DP148K',
      voucher_discount: 'DP ₱148K • ₱28,987/mo (4Y) / ₱34,863/mo (3Y)',
      description:
        'True 4x4 2018 Toyota Hilux Conquest G Manual Transmission at JMC CarMoto. Cash ₱985,000 or ₱148,000 DP (₱34,863/mo 3Y or ₱28,987/mo 4Y). Well-kept pickup with complete papers.',
      colorways: [
        { name: 'Attitude Black Mica', hex: '#18181B' },
        { name: 'Nebula Blue Metallic', hex: '#1E3A8A' },
      ],
      telemetrySpecs: [
        { label: 'ENGINE ARCHITECTURE', value: '2.8L 1GD-FTV VNT Turbo Diesel' },
        { label: 'DOWNPAYMENT OPTION', value: '₱148,000 Downpayment' },
        { label: 'MONTHLY FINANCING', value: '₱34,863/mo (3 Yrs) • ₱28,987/mo (4 Yrs)' },
        { label: 'DRIVETRAIN', value: '4x4 Part-Time 4WD w/ 6-Speed Manual' },
        { label: 'HORSEPOWER & TORQUE', value: '177 PS • 420 Nm Torque' },
        { label: 'DOCUMENTS & WARRANTY', value: 'Complete Papers (OR/CR) • Verified Unit' },
      ],
    },
    {
      id: 'jmc-car-fortuner-v-2016',
      sku: 'TYT-FTNV16-AT',
      category_key: 'cars',
      category_badge: '7-SEATER V DIESEL AT',
      transmission_type: 'Automatic / CVT Car',
      brand: 'TOYOTA',
      name: 'Fortuner V 2.4L Diesel Automatic (2016 Model)',
      price: '₱950,000.00',
      numeric_price: 950000,
      monthly_price: 'DP ₱142K • ₱27,958/mo (4Y) • ₱33,625/mo (3Y)',
      engine_spec: '2.4L 2GD-FTV VNT Turbo Diesel',
      power_spec: '150 PS • 400 Nm • 6-Speed Automatic w/ Paddle Shifters',
      image: '/uploads/jmc-car-fortuner-v-2016.jpg',
      stock_branches: 'IN STOCK • JMC CARMOTO TORIL & POLOMOLOK',
      voucher_code: 'DP142K',
      voucher_discount: 'DP ₱142K • ₱27,958/mo (4Y) / ₱33,625/mo (3Y)',
      description:
        'Clean 2016 Toyota Fortuner V Diesel Automatic SUV at JMC CarMoto. Cash ₱950,000 or ₱142,000 Downpayment (₱33,625/mo 3Y or ₱27,958/mo 4Y). Complete papers and ready for release.',
      colorways: [
        { name: 'White Pearl / Leather Trim', hex: '#F8FAFC' },
        { name: 'Phantom Brown', hex: '#78350F' },
      ],
      telemetrySpecs: [
        { label: 'ENGINE ARCHITECTURE', value: '2.4L 2GD-FTV VNT Turbo Diesel' },
        { label: 'DOWNPAYMENT OPTION', value: '₱142,000 Downpayment' },
        { label: 'MONTHLY FINANCING', value: '₱33,625/mo (3 Yrs) • ₱27,958/mo (4 Yrs)' },
        { label: 'TRANSMISSION', value: '6-Speed Automatic w/ Sequential Shifters' },
        { label: 'CAPACITY & TRIM', value: '7-Seater V Variant • Smart Key Push Start' },
        { label: 'DOCUMENTS & WARRANTY', value: 'Complete Papers (OR/CR) • Verified Unit' },
      ],
    },
  ];

  const seedBaseMs = Date.parse('2026-11-10T08:00:00.000Z');
  const insertSeedProduct = db.prepare(`
    INSERT OR IGNORE INTO products (
      id, sku, category_key, category_badge, transmission_type, brand, name,
      price, numeric_price, monthly_price, engine_spec, power_spec, image,
      stock_branches, voucher_code, voucher_discount, description,
      colorways_json, telemetry_specs_json, gallery_images_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const allSeededCatalog = [...initialProducts, ...initialCarProducts];
  const fixLegacySeedTs = db.prepare(
    `UPDATE products
     SET created_at = ?, updated_at = CASE WHEN updated_at = created_at THEN ? ELSE updated_at END
     WHERE id = ? AND (created_at = '' OR created_at IS NULL OR created_at >= '2026-12-03T13:10:00.000Z')`
  );

  allSeededCatalog.forEach((item, idx) => {
    const seedIso = new Date(seedBaseMs + idx * 1000).toISOString();
    insertSeedProduct.run(
      item.id,
      item.sku,
      item.category_key,
      item.category_badge,
      item.transmission_type,
      item.brand,
      item.name,
      item.price,
      item.numeric_price,
      item.monthly_price,
      item.engine_spec,
      item.power_spec,
      item.image,
      item.stock_branches,
      item.voucher_code,
      item.voucher_discount,
      item.description,
      JSON.stringify(item.colorways),
      JSON.stringify(item.telemetrySpecs),
      JSON.stringify([item.image]),
      seedIso,
      seedIso
    );
    fixLegacySeedTs.run(seedIso, seedIso, item.id);
  });

  // Remove old placeholder short reels and seed the 10 real JMC CarMoto Facebook Reels
  db.prepare(
    "DELETE FROM short_reels WHERE id IN ('reel-1', 'reel-2', 'reel-3', 'reel-4', 'reel-5', 'reel-6', 'reel-7', 'reel-8', 'reel-1794640820788', 'reel-1794641124724') OR title LIKE 'Moto Locker%'"
  ).run();

  const jmcReels = [
    {
      id: 'jmc-reel-9',
      sort_order: 1,
      title: 'Motorcycle Road Test & Free Helmet Promo',
      bike_model: 'JMC CarMoto Verified Unit',
      tag: '#JMCCarMoto #MotorcyclePH #FreeHelmet',
      badge: '505K VIEWS • VIRAL',
      video_url: 'https://www.facebook.com/reel/1793665195195318/',
      poster_url: '/uploads/jmc-reel-9.jpg',
      likes: '18.4k',
      numeric_likes: 18400,
      comments: '412',
      shares: '1.2k',
      views: '505K',
      audio_track: '@jmccarmoto055 • Facebook Reel',
      date_label: 'JMC CarMoto Reel',
    },
    {
      id: 'jmc-reel-8',
      sort_order: 2,
      title: 'Budget Motorcycle Units Lineup — Ready for Release',
      bike_model: 'JMC CarMoto Showroom Fleet',
      tag: '#JMCCarMoto #BudgetBikes #DavaoMotors',
      badge: '258K VIEWS',
      video_url: 'https://www.facebook.com/reel/3602854589872880/',
      poster_url: '/uploads/jmc-reel-8.jpg',
      likes: '9.6k',
      numeric_likes: 9600,
      comments: '284',
      shares: '830',
      views: '258K',
      audio_track: '@jmccarmoto055 • Facebook Reel',
      date_label: 'JMC CarMoto Reel',
    },
    {
      id: 'jmc-reel-4',
      sort_order: 3,
      title: 'Motorcycle Delivery Unboxing & Reveal at JMC CarMoto',
      bike_model: 'Door-to-Door Free Delivery',
      tag: '#JMCCarMoto #BikeRelease #CompletePapers',
      badge: '179K VIEWS',
      video_url: 'https://www.facebook.com/reel/936690859375101/',
      poster_url: '/uploads/jmc-reel-4.jpg',
      likes: '6.8k',
      numeric_likes: 6800,
      comments: '195',
      shares: '540',
      views: '179K',
      audio_track: '@jmccarmoto055 • Facebook Reel',
      date_label: 'JMC CarMoto Reel',
    },
    {
      id: 'jmc-reel-1',
      sort_order: 4,
      title: 'Yamaha Sniper / Aerox 2026 Model (8K ODO) Fresh Walkaround',
      bike_model: 'Yamaha Underbone & Scooter',
      tag: '#YamahaPH #JMCCarMoto #FreshUnits',
      badge: '120K VIEWS',
      video_url: 'https://www.facebook.com/reel/2592837341228329/',
      poster_url: '/uploads/jmc-reel-1.jpg',
      likes: '4.5k',
      numeric_likes: 4500,
      comments: '142',
      shares: '310',
      views: '120K',
      audio_track: '@jmccarmoto055 • Facebook Reel',
      date_label: 'JMC CarMoto Reel',
    },
    {
      id: 'jmc-reel-3',
      sort_order: 5,
      title: 'JMC CarMoto Engine Inspection & Car Delivery Prep',
      bike_model: '4-Wheel Auto Inspection',
      tag: '#JMCCarMoto #PreOwnedCars #QualityCheck',
      badge: '104K VIEWS',
      video_url: 'https://www.facebook.com/reel/1121474317178168/',
      poster_url: '/uploads/jmc-reel-3.jpg',
      likes: '3.9k',
      numeric_likes: 3900,
      comments: '118',
      shares: '275',
      views: '104K',
      audio_track: '@jmccarmoto055 • Facebook Reel',
      date_label: 'JMC CarMoto Reel',
    },
    {
      id: 'jmc-reel-2',
      sort_order: 6,
      title: 'Kawasaki / Yamaha Naked Big Bike Detail & Wash Bay',
      bike_model: 'Big Bike Reconditioning',
      tag: '#BigBikePH #Kawasaki #Yamaha #JMCCarMoto',
      badge: '87K VIEWS',
      video_url: 'https://www.facebook.com/reel/1450129449841757/',
      poster_url: '/uploads/jmc-reel-2.jpg',
      likes: '3.2k',
      numeric_likes: 3200,
      comments: '96',
      shares: '215',
      views: '87K',
      audio_track: '@jmccarmoto055 • Facebook Reel',
      date_label: 'JMC CarMoto Reel',
    },
    {
      id: 'jmc-reel-6',
      sort_order: 7,
      title: 'JMC CarMoto Showroom Inventory Walkaround & Team Check',
      bike_model: 'Toril & Polomolok Lot',
      tag: '#JMCCarMoto055 #ShowroomTour',
      badge: '71K VIEWS',
      video_url: 'https://www.facebook.com/reel/28430726036605228/',
      poster_url: '/uploads/jmc-reel-6.jpg',
      likes: '2.7k',
      numeric_likes: 2700,
      comments: '88',
      shares: '190',
      views: '71K',
      audio_track: '@jmccarmoto055 • Facebook Reel',
      date_label: 'JMC CarMoto Reel',
    },
    {
      id: 'jmc-reel-5',
      sort_order: 8,
      title: 'Toyota Hiace Commuter Van Test Drive & Inspection',
      bike_model: 'Commercial & Family Van',
      tag: '#ToyotaPH #VanTestDrive #JMCCarMoto',
      badge: '68K VIEWS',
      video_url: 'https://www.facebook.com/reel/890498040755346/',
      poster_url: '/uploads/jmc-reel-5.jpg',
      likes: '2.4k',
      numeric_likes: 2400,
      comments: '74',
      shares: '165',
      views: '68K',
      audio_track: '@jmccarmoto055 • Facebook Reel',
      date_label: 'JMC CarMoto Reel',
    },
    {
      id: 'jmc-reel-7',
      sort_order: 9,
      title: 'Customer Motorcycle Release & Happy Buyer Handover',
      bike_model: 'Same-Day Unit Release',
      tag: '#SatisfiedBuyer #JMCCarMoto',
      badge: '45K VIEWS',
      video_url: 'https://www.facebook.com/reel/1424269252789820/',
      poster_url: '/uploads/jmc-reel-7.jpg',
      likes: '1.9k',
      numeric_likes: 1900,
      comments: '63',
      shares: '122',
      views: '45K',
      audio_track: '@jmccarmoto055 • Facebook Reel',
      date_label: 'JMC CarMoto Reel',
    },
    {
      id: 'jmc-reel-10',
      sort_order: 10,
      title: 'POV: Nabili Mo Na Yung Pangarap Mo at JMC CarMoto Lot',
      bike_model: 'Dream Car & Motor Release',
      tag: '#DreamRide #JMCCarMoto #Davao',
      badge: '41K VIEWS',
      video_url: 'https://www.facebook.com/reel/1147663454396671/',
      poster_url: '/uploads/jmc-reel-10.jpg',
      likes: '1.7k',
      numeric_likes: 1700,
      comments: '52',
      shares: '98',
      views: '41K',
      audio_track: '@jmccarmoto055 • Facebook Reel',
      date_label: 'JMC CarMoto Reel',
    },
  ];

  const upsertReel = db.prepare(`
    INSERT OR REPLACE INTO short_reels (
      id, sort_order, title, bike_model, tag, badge, video_url, poster_url,
      likes, numeric_likes, comments, shares, views, audio_track, date_label, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const r of jmcReels) {
    upsertReel.run(
      r.id,
      r.sort_order,
      r.title,
      r.bike_model,
      r.tag,
      r.badge,
      r.video_url,
      r.poster_url,
      r.likes,
      r.numeric_likes,
      r.comments,
      r.shares,
      r.views,
      r.audio_track,
      r.date_label,
      now
    );
  }

  // Migrate legacy "Manual Clutch" labels to "Manual Transmission"
  db.prepare(
    "UPDATE products SET transmission_type = 'Manual Transmission' WHERE transmission_type = 'Manual Clutch'"
  ).run();
  db.prepare(
    "UPDATE products SET category_badge = REPLACE(category_badge, 'MANUAL CLUTCH', 'MANUAL TRANSMISSION') WHERE category_badge LIKE '%MANUAL CLUTCH%'"
  ).run();
  db.prepare(
    "UPDATE products SET power_spec = REPLACE(power_spec, 'Manual Clutch', 'Manual Transmission') WHERE power_spec LIKE '%Manual Clutch%'"
  ).run();

  // Seed JMC CarMoto vehicle brands & sync any custom product brands
  const brandNow = new Date().toISOString();
  const defaultBrands = [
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
  ];
  const insertBrandStmt = db.prepare(
    'INSERT OR IGNORE INTO brands (name, created_at) VALUES (?, ?)'
  );
  for (const b of defaultBrands) {
    insertBrandStmt.run(b, brandNow);
  }
  db.prepare(
    "INSERT OR IGNORE INTO brands (name, created_at) SELECT DISTINCT UPPER(TRIM(brand)), ? FROM products WHERE TRIM(brand) != ''"
  ).run(brandNow);
  db.prepare(
    "DELETE FROM brands WHERE name IN ('MOTO LOCKER LAB', 'AKRA / JDM LAB', 'OVERLAND LOCKER', 'DUCATI', 'ISUZU') AND name NOT IN (SELECT DISTINCT UPPER(TRIM(brand)) FROM products)"
  ).run();
}

const tursoReadyPromise: Promise<void> = USE_TURSO_CLOUD_ONLY
  ? initTursoCloudSync(db).then((st) => {
      const prodCount = (
        db.prepare('SELECT COUNT(*) AS cnt FROM products').get() as { cnt: number }
      ).cnt;
      const adminCount = (
        db.prepare('SELECT COUNT(*) AS cnt FROM admin_users').get() as { cnt: number }
      ).cnt;
      if (prodCount === 0) {
        seedDatabaseIfNeeded();
        scheduleTursoSync();
      } else if (adminCount === 0) {
        seedDatabaseIfNeeded();
        scheduleTursoSync(['admin_users', 'audit_logs']);
        console.log('[Turso] Seeded missing admin_users account and scheduled sync');
      }
      if (st.connected) {
        console.log(`[Turso] Cloud-only mode active over TLS (${st.host}) — ${prodCount} products loaded`);
      } else if (st.lastError) {
        console.warn(`[Turso] Cloud connection error: ${st.lastError}`);
      }
    })
  : (seedDatabaseIfNeeded(), Promise.resolve());

// ==========================================
// 3. HELPER UTILITIES & AUTH MIDDLEWARE
// ==========================================
const LOGIN_MAX_ATTEMPTS = 5;
const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15-minute lockout window
const ADMIN_RATE_MAX = 120;
const ADMIN_RATE_WINDOW_MS = 60 * 1000;
const SESSION_TTL_MS = 4 * 60 * 60 * 1000; // 4-hour session lifetime
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const adminRateLimits = new Map<string, { count: number; resetAt: number }>();

function getClientIp(req: IncomingMessage): string {
  return String(req.socket.remoteAddress || '127.0.0.1');
}

function getUserAgentHash(req: IncomingMessage): string {
  return hashSha256(String(req.headers['user-agent'] || 'unknown')).slice(0, 32);
}

function isSameOriginRequest(req: IncomingMessage): boolean {
  const host = String(req.headers.host || '').toLowerCase();
  const forwardedHost = String(req.headers['x-forwarded-host'] || '')
    .split(',')[0]
    ?.trim()
    .toLowerCase();
  const extraAllowedHosts = String(
    process.env.ALLOWED_ORIGIN_HOSTS || 'jmc-carmoto.pages.dev'
  )
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
  const allowedHosts = new Set([host, forwardedHost, ...extraAllowedHosts].filter(Boolean));
  if (allowedHosts.size === 0) return false;
  const origin = String(req.headers.origin || '').trim();
  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      return (
        allowedHosts.has(originHost) ||
        originHost.endsWith('.jmc-carmoto.pages.dev')
      );
    } catch {
      return false;
    }
  }
  const referer = String(req.headers.referer || '').trim();
  if (referer) {
    try {
      const refHost = new URL(referer).host.toLowerCase();
      return (
        allowedHosts.has(refHost) ||
        refHost.endsWith('.jmc-carmoto.pages.dev')
      );
    } catch {
      return false;
    }
  }
  return true;
}

function isPrivateOrBlockedHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    h === 'localhost' ||
    h === '0.0.0.0' ||
    h === '::1' ||
    h.endsWith('.localhost') ||
    h.endsWith('.local') ||
    h.endsWith('.internal')
  ) {
    return true;
  }
  if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h)) {
    return true;
  }
  const m172 = h.match(/^172\.(\d+)\./);
  if (m172 && Number(m172[1]) >= 16 && Number(m172[1]) <= 31) {
    return true;
  }
  if (/^(fc|fd|fe80)/i.test(h)) {
    return true;
  }
  return false;
}

function verifyImageMagicBytes(buf: Buffer): 'png' | 'jpg' | 'webp' | 'gif' | null {
  if (buf.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  // GIF: GIF87a / GIF89a
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) return 'gif';
  // WEBP: RIFF....WEBP
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return 'webp';
  }
  return null;
}

function sanitizeParsedJson(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sanitizeParsedJson);
  }
  if (value && typeof value === 'object') {
    const clean: Record<string, unknown> = Object.create(null);
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      clean[k] = sanitizeParsedJson(v);
    }
    return clean;
  }
  return value;
}

function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let raw = '';
    let settled = false;
    req.on('data', (chunk) => {
      if (settled) return;
      raw += chunk;
      if (raw.length > 24 * 1024 * 1024) {
        settled = true;
        req.destroy();
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      if (!raw) {
        resolve({});
        return;
      }
      try {
        const parsed = sanitizeParsedJson(JSON.parse(raw));
        resolve(
          parsed && typeof parsed === 'object' && !Array.isArray(parsed)
            ? (parsed as Record<string, unknown>)
            : {}
        );
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', (err) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    });
  });
}

function sendJson(res: ServerResponse, status: number, payload: unknown, extraHeaders?: Record<string, string>) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store, no-cache, must-revalidate, private',
    Pragma: 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'same-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Cross-Origin-Resource-Policy': 'same-origin',
    ...extraHeaders,
  });
  res.end(JSON.stringify(payload));
}

function getSessionFromRequest(req: IncomingMessage): {
  token: string;
  user_id: number;
  username: string;
  csrf_token: string;
} | null {
  let token = '';
  if (req.headers.cookie) {
    const parts = req.headers.cookie.split(';');
    for (const part of parts) {
      const idx = part.indexOf('=');
      if (idx === -1) continue;
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      if (k === 'ml_admin_session' && v) {
        try {
          token = decodeURIComponent(v);
        } catch {
          return null;
        }
        break;
      }
    }
  }
  if (!token) {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    }
  }
  if (!token || !/^[a-f0-9]{64}$/i.test(token)) return null;

  const nowMs = Date.now();
  db.prepare('DELETE FROM admin_sessions WHERE expires_at <= ?').run(nowMs);

  const tokenHash = hashSha256(token);
  const row = db
    .prepare(
      'SELECT token, user_id, username, expires_at, ip_address, csrf_token, user_agent_hash FROM admin_sessions WHERE token = ?'
    )
    .get(tokenHash) as
    | {
        token: string;
        user_id: number;
        username: string;
        expires_at: number;
        ip_address: string;
        csrf_token: string;
        user_agent_hash: string;
      }
    | undefined;

  if (!row || row.expires_at <= nowMs) return null;

  // Bind session to client User-Agent to prevent cross-device cookie/token replay
  const reqUaHash = getUserAgentHash(req);
  if (row.user_agent_hash && row.user_agent_hash !== reqUaHash) {
    return null;
  }

  return {
    token: row.token,
    user_id: row.user_id,
    username: row.username,
    csrf_token: String(row.csrf_token || ''),
  };
}

// ==========================================
// 3B. CUSTOMER AUTH & SEARCH SECURITY HELPERS
// ==========================================
const CUSTOMER_SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14-day customer session
const CUSTOMER_AUTH_MAX_ATTEMPTS = 10;
const CUSTOMER_AUTH_WINDOW_MS = 15 * 60 * 1000;
const SEARCH_RATE_MAX = 120;
const SEARCH_RATE_WINDOW_MS = 60 * 1000;
const customerAuthAttempts = new Map<string, { count: number; resetAt: number }>();
const searchRateLimits = new Map<string, { count: number; resetAt: number }>();

const DEFAULT_TRENDING_SEARCHES = [
  'Navara Pro-4X',
  'FJ Cruiser',
  'Click 160',
  'NMAX V2',
  'CBR 500R',
  'Hilux Conquest',
  'Montero Sport',
  'Raider R150',
];

function isSecureRequest(req: IncomingMessage): boolean {
  const xfProto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  if (xfProto.split(',')[0]?.trim() === 'https') return true;
  return Boolean((req.socket as { encrypted?: boolean }).encrypted);
}

function buildAdminSessionCookie(req: IncomingMessage, rawToken: string, maxAgeSec: number): string {
  const secureAttr = isSecureRequest(req) ? '; Secure' : '';
  return `ml_admin_session=${encodeURIComponent(rawToken)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAgeSec}${secureAttr}`;
}

function buildCustomerSessionCookie(req: IncomingMessage, rawToken: string, maxAgeSec: number): string {
  const secureAttr = isSecureRequest(req) ? '; Secure' : '';
  return `ml_user_session=${encodeURIComponent(rawToken)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${secureAttr}`;
}

function readEnvValueFromDisk(key: string): string {
  const envVal = String(process.env[key] || '').trim();
  if (envVal) return envVal;
  try {
    const envPath = path.resolve(process.cwd(), '.env');
    if (!fs.existsSync(envPath)) return '';
    const content = fs.readFileSync(envPath, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eqIdx = line.indexOf('=');
      if (eqIdx <= 0) continue;
      if (line.slice(0, eqIdx).trim() === key) {
        let val = line.slice(eqIdx + 1).trim();
        if (
          (val.startsWith('"') && val.endsWith('"')) ||
          (val.startsWith("'") && val.endsWith("'"))
        ) {
          val = val.slice(1, -1);
        }
        return val.trim();
      }
    }
  } catch {
    // Ignore .env read errors
  }
  return '';
}

function getGoogleClientId(): string {
  return readEnvValueFromDisk('GOOGLE_CLIENT_ID');
}

interface GoogleJwk {
  kid: string;
  kty: string;
  alg?: string;
  use?: string;
  n: string;
  e: string;
}

let cachedGoogleJwks: { keys: GoogleJwk[]; expiresAt: number } | null = null;

async function fetchGoogleJwks(forceRefresh = false): Promise<GoogleJwk[]> {
  const now = Date.now();
  if (!forceRefresh && cachedGoogleJwks && cachedGoogleJwks.expiresAt > now) {
    return cachedGoogleJwks.keys;
  }
  const res = await fetch('https://www.googleapis.com/oauth2/v3/certs', {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error('Failed to fetch Google signing keys.');
  }
  const cc = res.headers.get('cache-control') || '';
  const maxAgeMatch = cc.match(/max-age=(\d+)/i);
  const ttlMs = maxAgeMatch ? Math.max(300, Math.min(86400, Number(maxAgeMatch[1]))) * 1000 : 3600 * 1000;
  const json = (await res.json()) as { keys?: GoogleJwk[] };
  const keys = Array.isArray(json.keys) ? json.keys : [];
  cachedGoogleJwks = { keys, expiresAt: now + ttlMs };
  return keys;
}

function base64UrlToBuffer(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64');
}

async function verifyGoogleIdToken(
  credential: string,
  expectedClientId: string
): Promise<{ sub: string; email: string; name: string }> {
  const parts = credential.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid Google ID token format.');
  }
  const [headerB64, payloadB64, signatureB64] = parts;
  const header = JSON.parse(base64UrlToBuffer(headerB64).toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported Google token signing algorithm.');
  }

  let keys = await fetchGoogleJwks(false);
  let jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk) {
    keys = await fetchGoogleJwks(true);
    jwk = keys.find((k) => k.kid === header.kid);
  }
  if (!jwk) {
    throw new Error('Google signing key not recognized.');
  }

  const publicKey = createPublicKey({
    key: { kty: jwk.kty, n: jwk.n, e: jwk.e },
    format: 'jwk',
  });
  const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, 'utf8');
  const signature = base64UrlToBuffer(signatureB64);
  const validSig = cryptoVerify('RSA-SHA256', signingInput, publicKey, signature);
  if (!validSig) {
    throw new Error('Google token signature verification failed.');
  }

  const payload = JSON.parse(base64UrlToBuffer(payloadB64).toString('utf8')) as {
    iss?: string;
    aud?: string;
    exp?: number;
    nbf?: number;
    sub?: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
  };

  const validIssuer =
    payload.iss === 'https://accounts.google.com' || payload.iss === 'accounts.google.com';
  if (!validIssuer) {
    throw new Error('Invalid Google token issuer.');
  }
  if (payload.aud !== expectedClientId) {
    throw new Error('Google token audience mismatch.');
  }
  const nowSec = Math.floor(Date.now() / 1000);
  if (!payload.exp || payload.exp < nowSec - 30) {
    throw new Error('Google token has expired. Please try again.');
  }
  if (payload.nbf && payload.nbf > nowSec + 60) {
    throw new Error('Google token is not valid yet.');
  }
  if (payload.email_verified !== true) {
    throw new Error('Your Google account email must be verified to sign in.');
  }
  const sub = sanitizePlainText(payload.sub, 128);
  const email = normalizeEmail(payload.email);
  if (!sub || !isValidEmail(email)) {
    throw new Error('Incomplete Google account identity.');
  }
  return {
    sub,
    email,
    name: sanitizePlainText(payload.name, 100),
  };
}

function checkRateLimit(
  bucketMap: Map<string, { count: number; resetAt: number }>,
  key: string,
  max: number,
  windowMs: number
): { allowed: boolean; retrySec: number } {
  const now = Date.now();
  if (bucketMap.size > 5000) {
    for (const [k, v] of bucketMap.entries()) {
      if (v.resetAt <= now) bucketMap.delete(k);
    }
  }
  const existing = bucketMap.get(key);
  if (existing && existing.resetAt > now) {
    if (existing.count >= max) {
      return { allowed: false, retrySec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)) };
    }
    existing.count += 1;
    return { allowed: true, retrySec: 0 };
  }
  bucketMap.set(key, { count: 1, resetAt: now + windowMs });
  return { allowed: true, retrySec: 0 };
}

function sanitizePlainText(value: unknown, maxLen: number): string {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function normalizeEmail(raw: unknown): string {
  return sanitizePlainText(raw, 120).toLowerCase();
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function isStrongPassword(password: string): boolean {
  return password.length >= 8 && password.length <= 128 && /[^A-Za-z0-9\s]/.test(password);
}

const PASSWORD_POLICY_ERROR =
  'Password must be at least 8 characters and include at least 1 special character (e.g. !@#$%^&*).';

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
const OTP_MAX_ATTEMPTS = 5;
const PASSWORD_RESET_TOKEN_TTL_MS = 10 * 60 * 1000; // 10 minutes

const passwordResetTokens = new Map<string, { email: string; expiresAt: number }>();

function issuePasswordResetToken(email: string): string {
  const now = Date.now();
  for (const [tokenHash, entry] of passwordResetTokens.entries()) {
    if (entry.expiresAt <= now || entry.email === email) {
      passwordResetTokens.delete(tokenHash);
    }
  }
  const rawToken = randomBytes(32).toString('hex');
  passwordResetTokens.set(hashSha256(rawToken), {
    email,
    expiresAt: now + PASSWORD_RESET_TOKEN_TTL_MS,
  });
  return rawToken;
}

const adminResetTokens = new Map<string, { username: string; ownerEmail: string; expiresAt: number }>();
let geminiChatCooldownUntil = 0;

function resolveAdminOwnerEmail(): string {
  const fromEnv = normalizeEmail(getAdminOwnerEmail());
  if (fromEnv && isValidEmail(fromEnv)) return fromEnv;
  try {
    const row = db
      .prepare('SELECT contact_email FROM site_profile LIMIT 1')
      .get() as { contact_email?: string } | undefined;
    const fromProfile = normalizeEmail(row?.contact_email || '');
    if (fromProfile && isValidEmail(fromProfile)) return fromProfile;
  } catch {
    // Ignore DB read errors
  }
  return '';
}

function issueAdminResetToken(username: string, ownerEmail: string): string {
  const now = Date.now();
  for (const [tokenHash, entry] of adminResetTokens.entries()) {
    if (entry.expiresAt <= now || entry.username === username) {
      adminResetTokens.delete(tokenHash);
    }
  }
  const rawToken = randomBytes(32).toString('hex');
  adminResetTokens.set(hashSha256(rawToken), {
    username,
    ownerEmail,
    expiresAt: now + PASSWORD_RESET_TOKEN_TTL_MS,
  });
  return rawToken;
}

function consumeAdminResetToken(
  rawToken: unknown
): { username: string; ownerEmail: string } | null {
  const tokenStr = String(rawToken || '').trim();
  if (!tokenStr) return null;
  const tokenHash = hashSha256(tokenStr);
  const entry = adminResetTokens.get(tokenHash);
  if (!entry) return null;
  adminResetTokens.delete(tokenHash);
  if (entry.expiresAt <= Date.now()) return null;
  return { username: entry.username, ownerEmail: entry.ownerEmail };
}

function consumePasswordResetToken(email: string, rawToken: unknown): boolean {
  const tokenStr = String(rawToken || '').trim();
  if (!tokenStr) return false;
  const tokenHash = hashSha256(tokenStr);
  const entry = passwordResetTokens.get(tokenHash);
  if (!entry) return false;
  passwordResetTokens.delete(tokenHash);
  if (entry.expiresAt <= Date.now()) return false;
  return entry.email === email;
}

function generateOtpCode(): string {
  return String(randomInt(0, 1000000)).padStart(6, '0');
}

function hashOtpCode(code: string, salt: string): string {
  return createHash('sha256').update(`${salt}:${code}`).digest('hex');
}

function getOtpCooldownRemainingSec(email: string, purpose: OtpEmailPurpose): number {
  const latest = db
    .prepare(
      `SELECT created_at FROM customer_email_otps
       WHERE email = ? AND purpose = ? AND consumed_at = ''
       ORDER BY id DESC LIMIT 1`
    )
    .get(email, purpose) as { created_at: string } | undefined;
  if (!latest?.created_at) return 0;
  const createdMs = Date.parse(latest.created_at);
  if (!Number.isFinite(createdMs)) return 0;
  const elapsed = Date.now() - createdMs;
  if (elapsed >= OTP_RESEND_COOLDOWN_MS) return 0;
  return Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsed) / 1000);
}

function createEmailOtpRecord(
  email: string,
  purpose: OtpEmailPurpose,
  ipAddress: string
): { id: number; code: string } {
  const nowIso = new Date().toISOString();
  const expiresAt = Date.now() + OTP_TTL_MS;
  const code = generateOtpCode();
  const salt = randomBytes(16).toString('hex');
  const codeHash = hashOtpCode(code, salt);

  // Invalidate any older unconsumed codes for this email & purpose
  db.prepare(
    `UPDATE customer_email_otps
     SET consumed_at = ?
     WHERE email = ? AND purpose = ? AND consumed_at = ''`
  ).run(`superseded:${nowIso}`, email, purpose);

  // Clean up expired records older than 24h
  db.prepare(`DELETE FROM customer_email_otps WHERE expires_at < ?`).run(
    Date.now() - 24 * 60 * 60 * 1000
  );

  const insertRes = db
    .prepare(
      `INSERT INTO customer_email_otps (
        email, purpose, code_salt, code_hash, expires_at, attempts, max_attempts, consumed_at, ip_address, created_at
      ) VALUES (?, ?, ?, ?, ?, 0, ?, '', ?, ?)`
    )
    .run(email, purpose, salt, codeHash, expiresAt, OTP_MAX_ATTEMPTS, ipAddress, nowIso);

  return { id: Number(insertRes.lastInsertRowid), code };
}

function verifyAndConsumeEmailOtp(
  email: string,
  purpose: OtpEmailPurpose,
  rawCode: unknown
): { ok: true } | { ok: false; error: string; status: number } {
  const code = String(rawCode ?? '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(code)) {
    return {
      ok: false,
      status: 400,
      error: 'Please enter the 6-digit verification code sent to your email.',
    };
  }

  const row = db
    .prepare(
      `SELECT id, code_salt, code_hash, expires_at, attempts, max_attempts
       FROM customer_email_otps
       WHERE email = ? AND purpose = ? AND consumed_at = ''
       ORDER BY id DESC LIMIT 1`
    )
    .get(email, purpose) as
    | {
        id: number;
        code_salt: string;
        code_hash: string;
        expires_at: number;
        attempts: number;
        max_attempts: number;
      }
    | undefined;

  if (!row) {
    return {
      ok: false,
      status: 400,
      error: 'No active verification code found for this email. Please request a new code.',
    };
  }

  if (row.expires_at <= Date.now()) {
    db.prepare(`UPDATE customer_email_otps SET consumed_at = ? WHERE id = ?`).run(
      `expired:${new Date().toISOString()}`,
      row.id
    );
    return {
      ok: false,
      status: 400,
      error: 'Your verification code has expired. Please request a new code.',
    };
  }

  if (row.attempts >= row.max_attempts) {
    return {
      ok: false,
      status: 429,
      error: 'Too many incorrect code attempts. Please request a new verification code.',
    };
  }

  const expectedBuf = Buffer.from(row.code_hash, 'hex');
  const providedBuf = Buffer.from(hashOtpCode(code, row.code_salt), 'hex');
  const matched =
    expectedBuf.length === providedBuf.length && timingSafeEqual(expectedBuf, providedBuf);

  if (!matched) {
    const nextAttempts = row.attempts + 1;
    db.prepare(`UPDATE customer_email_otps SET attempts = ? WHERE id = ?`).run(
      nextAttempts,
      row.id
    );
    const remaining = Math.max(0, row.max_attempts - nextAttempts);
    return {
      ok: false,
      status: 400,
      error:
        remaining > 0
          ? `Incorrect verification code. ${remaining} attempt(s) remaining.`
          : 'Too many incorrect code attempts. Please request a new verification code.',
    };
  }

  db.prepare(`UPDATE customer_email_otps SET consumed_at = ? WHERE id = ?`).run(
    new Date().toISOString(),
    row.id
  );
  return { ok: true };
}

function normalizeSearchQuery(raw: unknown): string {
  return sanitizePlainText(raw, 100).toLowerCase();
}

function getCustomerSessionFromRequest(req: IncomingMessage): {
  token: string;
  user_id: number;
  email: string;
  csrf_token: string;
} | null {
  let token = '';
  if (req.headers.cookie) {
    const parts = req.headers.cookie.split(';');
    for (const part of parts) {
      const idx = part.indexOf('=');
      if (idx === -1) continue;
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      if (k === 'ml_user_session' && v) {
        try {
          token = decodeURIComponent(v);
        } catch {
          return null;
        }
        break;
      }
    }
  }
  if (!token || !/^[a-f0-9]{64}$/i.test(token)) return null;

  const nowMs = Date.now();
  db.prepare('DELETE FROM customer_sessions WHERE expires_at <= ?').run(nowMs);

  const tokenHash = hashSha256(token);
  const row = db
    .prepare(
      'SELECT token, user_id, email, expires_at, csrf_token, user_agent_hash FROM customer_sessions WHERE token = ?'
    )
    .get(tokenHash) as
    | {
        token: string;
        user_id: number;
        email: string;
        expires_at: number;
        csrf_token: string;
        user_agent_hash: string;
      }
    | undefined;

  if (!row || row.expires_at <= nowMs) return null;

  const reqUaHash = getUserAgentHash(req);
  if (row.user_agent_hash && row.user_agent_hash !== reqUaHash) {
    return null;
  }

  return {
    token: row.token,
    user_id: row.user_id,
    email: row.email,
    csrf_token: String(row.csrf_token || ''),
  };
}

function verifyCsrfTokenHeader(req: IncomingMessage, expectedCsrf: string): boolean {
  const headerToken = String(req.headers['x-csrf-token'] || '').trim();
  if (!headerToken || !expectedCsrf || headerToken.length !== expectedCsrf.length) {
    return false;
  }
  try {
    return timingSafeEqual(Buffer.from(headerToken, 'utf8'), Buffer.from(expectedCsrf, 'utf8'));
  } catch {
    return false;
  }
}

function requireCustomerSession(
  req: IncomingMessage,
  res: ServerResponse,
  requireCsrf: boolean
): { token: string; user_id: number; email: string; csrf_token: string } | null {
  if (requireCsrf && !isSameOriginRequest(req)) {
    sendJson(res, 403, { error: 'Forbidden cross-origin request.' });
    return null;
  }
  const session = getCustomerSessionFromRequest(req);
  if (!session) {
    sendJson(res, 401, { error: 'Please sign in to continue.' });
    return null;
  }
  if (requireCsrf && !verifyCsrfTokenHeader(req, session.csrf_token)) {
    sendJson(res, 403, { error: 'Invalid or missing CSRF token.' });
    return null;
  }
  return session;
}

function loadCustomerBundle(userId: number) {
  const userRow = db
    .prepare(
      'SELECT id, email, auth_provider, full_name, phone, location, preferred_payment, notes, created_at, updated_at, last_login_at FROM customer_users WHERE id = ?'
    )
    .get(userId) as
    | {
        id: number;
        email: string;
        auth_provider: string;
        full_name: string;
        phone: string;
        location: string;
        preferred_payment: string;
        notes: string;
        created_at: string;
        updated_at: string;
        last_login_at: string;
      }
    | undefined;

  if (!userRow) return null;

  const favRows = db
    .prepare('SELECT product_id FROM user_favorites WHERE user_id = ? ORDER BY created_at DESC')
    .all(userId) as Array<{ product_id: string }>;

  const historyRows = db
    .prepare(
      'SELECT id, query, result_count, searched_at FROM user_search_history WHERE user_id = ? ORDER BY searched_at DESC LIMIT 12'
    )
    .all(userId) as Array<{ id: number; query: string; result_count: number; searched_at: string }>;

  const savedSearchRows = db
    .prepare(
      'SELECT id, label, query, category_key, brand, transmission, created_at FROM user_saved_searches WHERE user_id = ? ORDER BY created_at DESC LIMIT 20'
    )
    .all(userId) as Array<{
    id: string;
    label: string;
    query: string;
    category_key: string;
    brand: string;
    transmission: string;
    created_at: string;
  }>;

  const preferredPayment =
    userRow.preferred_payment === 'cash' ||
    userRow.preferred_payment === 'installment' ||
    userRow.preferred_payment === 'financing'
      ? userRow.preferred_payment
      : 'financing';

  return {
    user: {
      id: userRow.id,
      email: userRow.email,
      authProvider: userRow.auth_provider,
      fullName: userRow.full_name,
      phone: userRow.phone,
      location: userRow.location,
      preferredPayment,
      notes: userRow.notes,
      createdAt: userRow.created_at,
      lastLoginAt: userRow.last_login_at,
    },
    favorites: favRows.map((r) => String(r.product_id)),
    recentSearches: historyRows.map((r) => ({
      id: Number(r.id),
      query: String(r.query),
      resultCount: Number(r.result_count || 0),
      searchedAt: String(r.searched_at),
    })),
    savedSearches: savedSearchRows.map((r) => ({
      id: String(r.id),
      label: String(r.label),
      query: String(r.query),
      categoryKey: String(r.category_key),
      brand: String(r.brand),
      transmission: String(r.transmission),
      createdAt: String(r.created_at),
    })),
  };
}

function normalizeGuestId(raw: unknown): string {
  const cleaned = String(raw ?? '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  return cleaned.length >= 8 ? cleaned : '';
}

function getProductHeartCountsMap(): Map<
  string,
  { userHearts: number; guestHearts: number; totalHearts: number }
> {
  const counts = new Map<
    string,
    { userHearts: number; guestHearts: number; totalHearts: number }
  >();
  const userRows = db
    .prepare('SELECT product_id, COUNT(*) AS cnt FROM user_favorites GROUP BY product_id')
    .all() as Array<{ product_id: string; cnt: number }>;
  for (const row of userRows) {
    const pid = String(row.product_id);
    const cnt = Number(row.cnt) || 0;
    counts.set(pid, { userHearts: cnt, guestHearts: 0, totalHearts: cnt });
  }
  const guestRows = db
    .prepare('SELECT product_id, COUNT(*) AS cnt FROM guest_favorites GROUP BY product_id')
    .all() as Array<{ product_id: string; cnt: number }>;
  for (const row of guestRows) {
    const pid = String(row.product_id);
    const cnt = Number(row.cnt) || 0;
    const prev = counts.get(pid) || { userHearts: 0, guestHearts: 0, totalHearts: 0 };
    prev.guestHearts = cnt;
    prev.totalHearts = prev.userHearts + cnt;
    counts.set(pid, prev);
  }
  return counts;
}

function getSingleProductTotalHearts(productId: string): number {
  const userCnt = Number(
    (
      db
        .prepare('SELECT COUNT(*) AS cnt FROM user_favorites WHERE product_id = ?')
        .get(productId) as { cnt: number } | undefined
    )?.cnt || 0
  );
  const guestCnt = Number(
    (
      db
        .prepare('SELECT COUNT(*) AS cnt FROM guest_favorites WHERE product_id = ?')
        .get(productId) as { cnt: number } | undefined
    )?.cnt || 0
  );
  return userCnt + guestCnt;
}

function mergeGuestDataIntoAccount(
  userId: number,
  guestData: {
    favoriteIds?: unknown;
    recentSearches?: unknown;
    buyerProfile?: unknown;
    guestId?: unknown;
  }
): Array<'customer_users' | 'user_favorites' | 'user_search_history'> {
  const dirtyTables = new Set<'customer_users' | 'user_favorites' | 'user_search_history'>();
  const nowIso = new Date().toISOString();

  if (Array.isArray(guestData.favoriteIds)) {
    const uniqueIds = Array.from(
      new Set(
        guestData.favoriteIds
          .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
          .map((id) => id.trim().slice(0, 120))
      )
    ).slice(0, 50);

    for (const productId of uniqueIds) {
      const exists = db.prepare('SELECT id FROM products WHERE id = ?').get(productId);
      if (exists) {
        db.prepare(
          'INSERT OR IGNORE INTO user_favorites (user_id, product_id, created_at) VALUES (?, ?, ?)'
        ).run(userId, productId, nowIso);
        dirtyTables.add('user_favorites');
      }
    }
  }

  // Clear anonymous guest_favorites rows for this browser once merged into user_favorites (avoids double-counting)
  const guestId = normalizeGuestId(guestData.guestId);
  if (guestId) {
    const delRes = db.prepare('DELETE FROM guest_favorites WHERE guest_id = ?').run(guestId);
    if (Number(delRes.changes || 0) > 0) {
      scheduleTursoSync(['guest_favorites']);
    }
  }

  if (Array.isArray(guestData.recentSearches)) {
    const queries = guestData.recentSearches
      .filter((q): q is string => typeof q === 'string' && q.trim().length >= 2)
      .map((q) => sanitizePlainText(q, 100))
      .slice(0, 10);

    for (const q of queries) {
      const norm = normalizeSearchQuery(q);
      if (!norm) continue;
      db.prepare(
        `INSERT INTO user_search_history (user_id, query, normalized_query, result_count, searched_at)
         VALUES (?, ?, ?, 0, ?)
         ON CONFLICT(user_id, normalized_query) DO UPDATE SET
           query = excluded.query,
           searched_at = CASE WHEN excluded.searched_at > user_search_history.searched_at THEN excluded.searched_at ELSE user_search_history.searched_at END`
      ).run(userId, q, norm, nowIso);
      dirtyTables.add('user_search_history');
    }
  }

  if (guestData.buyerProfile && typeof guestData.buyerProfile === 'object') {
    const bp = guestData.buyerProfile as Record<string, unknown>;
    const current = db
      .prepare('SELECT full_name, phone, location, preferred_payment, notes FROM customer_users WHERE id = ?')
      .get(userId) as
      | {
          full_name: string;
          phone: string;
          location: string;
          preferred_payment: string;
          notes: string;
        }
      | undefined;

    if (current) {
      const nextFullName = current.full_name || sanitizePlainText(bp.fullName, 100);
      const nextPhone = current.phone || sanitizePlainText(bp.phone, 40);
      const nextLocation =
        current.location && current.location !== 'Cavite / Metro Manila'
          ? current.location
          : sanitizePlainText(bp.location, 120) || (current.location === 'Cavite / Metro Manila' ? '' : current.location);
      const rawPay = String(bp.preferredPayment || '');
      const nextPay =
        rawPay === 'cash' || rawPay === 'financing' || rawPay === 'installment'
          ? rawPay
          : current.preferred_payment;
      const nextNotes = current.notes || sanitizePlainText(bp.notes, 400);

      if (
        nextFullName !== current.full_name ||
        nextPhone !== current.phone ||
        nextLocation !== current.location ||
        nextPay !== current.preferred_payment ||
        nextNotes !== current.notes
      ) {
        db.prepare(
          'UPDATE customer_users SET full_name = ?, phone = ?, location = ?, preferred_payment = ?, notes = ?, updated_at = ? WHERE id = ?'
        ).run(nextFullName, nextPhone, nextLocation, nextPay, nextNotes, nowIso, userId);
        dirtyTables.add('customer_users');
      }
    }
  }

  return Array.from(dirtyTables);
}

function getTrendingSearches(limit = 8): string[] {
  const cutoffIso = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const rows = db
    .prepare(
      `SELECT display_query, COUNT(*) as cnt
       FROM search_analytics
       WHERE created_at >= ? AND result_count > 0 AND LENGTH(normalized_query) >= 2
       GROUP BY normalized_query
       ORDER BY cnt DESC, MAX(created_at) DESC
       LIMIT ?`
    )
    .all(cutoffIso, limit) as Array<{ display_query: string; cnt: number }>;

  const merged: string[] = [];
  const seen = new Set<string>();
  for (const r of rows) {
    const label = sanitizePlainText(r.display_query, 60);
    const norm = label.toLowerCase();
    if (label && !seen.has(norm)) {
      seen.add(norm);
      merged.push(label);
    }
  }
  for (const fallback of DEFAULT_TRENDING_SEARCHES) {
    if (merged.length >= limit) break;
    const norm = fallback.toLowerCase();
    if (!seen.has(norm)) {
      seen.add(norm);
      merged.push(fallback);
    }
  }
  return merged;
}

function scoreProductForSearch(
  item: {
    name: string;
    brand: string;
    engineSpec: string;
    categoryBadge: string;
    transmissionType: string;
    sku: string;
    description: string;
  },
  normalizedQuery: string,
  tokens: string[]
): number {
  if (!normalizedQuery) return 1;
  const name = item.name.toLowerCase();
  const brand = item.brand.toLowerCase();
  const engine = item.engineSpec.toLowerCase();
  const badge = item.categoryBadge.toLowerCase();
  const trans = item.transmissionType.toLowerCase();
  const sku = item.sku.toLowerCase();
  const desc = (item.description || '').toLowerCase();
  const combined = `${name} ${brand} ${engine} ${badge} ${trans} ${sku} ${desc}`;

  let score = 0;
  if (name === normalizedQuery) score += 140;
  else if (name.startsWith(normalizedQuery)) score += 90;
  else if (name.includes(normalizedQuery)) score += 55;

  if (brand === normalizedQuery) score += 80;
  else if (brand.startsWith(normalizedQuery)) score += 50;
  else if (brand.includes(normalizedQuery)) score += 30;

  if (sku === normalizedQuery) score += 100;
  else if (sku.includes(normalizedQuery)) score += 40;

  if (engine.includes(normalizedQuery)) score += 25;
  if (badge.includes(normalizedQuery)) score += 20;
  if (trans.includes(normalizedQuery)) score += 18;
  if (desc.includes(normalizedQuery)) score += 10;

  if (tokens.length > 1) {
    let matchedTokens = 0;
    for (const tok of tokens) {
      if (combined.includes(tok)) {
        matchedTokens += 1;
        if (name.includes(tok)) score += 14;
        if (brand.includes(tok)) score += 12;
      }
    }
    if (matchedTokens === tokens.length) {
      score += 40;
    } else if (score === 0 && matchedTokens >= Math.ceil(tokens.length * 0.6)) {
      score += matchedTokens * 8;
    }
  }

  return score;
}

const FB_CRAWLER_UA = 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)';
const CHROME_BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

function extFromImageMime(contentType: string): string {
  const lower = contentType.toLowerCase();
  if (lower.includes('png')) return 'png';
  if (lower.includes('webp')) return 'webp';
  if (lower.includes('gif')) return 'gif';
  return 'jpg';
}

async function saveImageBuffer(buf: Buffer, contentType: string, prefix: string): Promise<string> {
  if (buf.length < 100) {
    throw new Error('Fetched image file was empty or invalid.');
  }
  if (buf.length > 8 * 1024 * 1024) {
    throw new Error('Image exceeds 8MB limit.');
  }
  const ext = extFromImageMime(contentType);
  const finalName = `${prefix}-${Date.now()}-${randomBytes(3).toString('hex')}.${ext}`;
  const targetPath = path.join(UPLOADS_DIR, finalName);
  fs.writeFileSync(targetPath, buf);
  await saveUploadedAssetToTurso(finalName, contentType || `image/${ext}`, buf);
  return `/uploads/${finalName}`;
}

function decodeHtmlUrlEntities(raw: string): string {
  return raw
    .replace(/&amp;/gi, '&')
    .replace(/&#0*39;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/&#x2F;/gi, '/')
    .replace(/&#x3D;/gi, '=')
    .replace(/&#x3A;/gi, ':');
}

function extractMetaImageUrl(html: string): string | null {
  const patterns = [
    /<meta[^>]+property=["']og:image(?::secure_url)?["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image(?::secure_url)?["']/i,
    /<meta[^>]+name=["']twitter:image(?::src)?["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image(?::src)?["']/i,
  ];
  for (const re of patterns) {
    const match = html.match(re);
    if (match?.[1]) {
      return decodeHtmlUrlEntities(match[1].trim());
    }
  }
  return null;
}

function extractFacebookMediaId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    if (!host.includes('facebook.com') && !host.includes('fb.com') && !host.includes('fb.watch')) {
      return null;
    }
    const queryId =
      parsed.searchParams.get('fbid') ||
      parsed.searchParams.get('media_id') ||
      parsed.searchParams.get('story_fbid');
    if (queryId && /^\d{8,}$/.test(queryId)) {
      return queryId;
    }
    const pathMatch = parsed.pathname.match(/\/(?:photos|photo|reel|videos)\/(?:[^/]+\/)?(\d{8,})/i);
    if (pathMatch?.[1]) {
      return pathMatch[1];
    }
  } catch {
    return null;
  }
  return null;
}

async function fetchWithFallbackUA(targetUrl: string): Promise<Response> {
  const first = await fetch(targetUrl, {
    headers: { 'User-Agent': FB_CRAWLER_UA, Accept: 'image/*,text/html,*/*;q=0.8' },
    redirect: 'follow',
    signal: AbortSignal.timeout(12000),
  });
  if (first.ok) return first;

  const isFacebook = /facebook\.com|fbcdn\.net|fbsbx\.com|fb\.com/i.test(targetUrl);
  if (!isFacebook && (first.status === 400 || first.status === 403 || first.status === 406)) {
    return fetch(targetUrl, {
      headers: { 'User-Agent': CHROME_BROWSER_UA, Accept: 'image/*,text/html,*/*;q=0.8' },
      redirect: 'follow',
      signal: AbortSignal.timeout(12000),
    });
  }
  return first;
}

async function tryFetchAndSaveImage(imageUrl: string, prefix: string): Promise<string | null> {
  const res = await fetchWithFallbackUA(imageUrl);
  const contentType = String(res.headers.get('content-type') || '');
  if (!res.ok || !contentType.toLowerCase().startsWith('image/')) {
    return null;
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length <= 100) return null;
  return await saveImageBuffer(buf, contentType, prefix);
}

async function resolveAndSaveRemoteImage(rawUrl: string): Promise<{ url: string; resolved: boolean }> {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    throw new Error('Image URL is required.');
  }
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/bikes/') || trimmed.startsWith('/cars/')) {
    return { url: trimmed, resolved: false };
  }

  const dataMatch = trimmed.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,(.+)$/i);
  if (dataMatch) {
    const buf = Buffer.from(dataMatch[2], 'base64');
    return { url: await saveImageBuffer(buf, dataMatch[1], 'paste'), resolved: true };
  }

  if (!/^https?:\/\//i.test(trimmed)) {
    throw new Error('URL must start with https://, http://, /uploads/, or data:image/.');
  }

  let parsedRemote: URL;
  try {
    parsedRemote = new URL(trimmed);
  } catch {
    throw new Error('Invalid image URL.');
  }
  if (isPrivateOrBlockedHost(parsedRemote.hostname)) {
    throw new Error('Private or local network URLs are not allowed.');
  }

  // Strategy A: Facebook Photo / Media ID -> lookaside crawler image endpoint
  const fbMediaId = extractFacebookMediaId(trimmed);
  if (fbMediaId) {
    const lookasideUrl = `https://lookaside.fbsbx.com/lookaside/crawler/media/?media_id=${encodeURIComponent(fbMediaId)}`;
    const savedFb = await tryFetchAndSaveImage(lookasideUrl, 'fb');
    if (savedFb) {
      return { url: savedFb, resolved: true };
    }
  }

  // Strategy B: Direct image fetch or HTML og:image / twitter:image extraction
  const res = await fetchWithFallbackUA(trimmed);
  const contentType = String(res.headers.get('content-type') || '').toLowerCase();
  if (res.ok && contentType.startsWith('image/')) {
    const buf = Buffer.from(await res.arrayBuffer());
    return { url: await saveImageBuffer(buf, contentType, 'url'), resolved: true };
  }

  if (res.ok && contentType.includes('text/html')) {
    const html = await res.text();
    const metaImg = extractMetaImageUrl(html);
    if (metaImg) {
      const resolvedMetaUrl = new URL(metaImg, trimmed).toString();
      const savedOg = await tryFetchAndSaveImage(resolvedMetaUrl, 'og');
      if (savedOg) {
        return { url: savedOg, resolved: true };
      }
    }
  }

  throw new Error('Could not extract a valid image from that URL.');
}

function decodeHtmlTextEntities(raw: string): string {
  return String(raw || '')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const cp = parseInt(hex, 16);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : '';
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const cp = parseInt(dec, 10);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : '';
    })
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#039;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&nbsp;/gi, ' ');
}

function extractMetaTagContent(html: string, keys: string[]): string | null {
  for (const key of keys) {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const patterns = [
      new RegExp(`<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([\\s\\S]*?)["']`, 'i'),
      new RegExp(`<meta[^>]+content=["']([\\s\\S]*?)["'][^>]+(?:property|name)=["']${escaped}["']`, 'i'),
    ];
    for (const re of patterns) {
      const match = html.match(re);
      if (match?.[1]?.trim()) {
        return decodeHtmlTextEntities(match[1].trim());
      }
    }
  }
  return null;
}

function parseFacebookPostVehicle(caption: string, fallbackTitle: string) {
  const cleanCaption = String(caption || '').replace(/\r\n/g, '\n').trim();
  const lines = cleanCaption
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  // 1. Model Name: first meaningful line stripped of decorative emojis/symbols
  const rawFirstLine = lines[0] || fallbackTitle || 'Facebook Imported Vehicle';
  const name = rawFirstLine
    .replace(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}\s•\-–—*#🔥⚡📌✅💥🚨]+/gu, '')
    .replace(/[\p{Emoji_Presentation}\p{Extended_Pictographic}\s•\-–—*#🔥⚡📌✅💥🚨]+$/gu, '')
    .trim()
    .slice(0, 120) || rawFirstLine.slice(0, 120);

  const upperText = `${name}\n${cleanCaption}`.toUpperCase();

  // 2. Brand detection: ALWAYS check model title (name) first, then full caption, avoiding false positives like "Davao City" -> Honda City
  const brandMatchers: Array<[string, RegExp]> = [
    ['SUZUKI', /\b(SUZUKI|RAIDER|SMASH|BURGMAN|GIXXER|AVENIS|V-STROM|GSX|SKYDRIVE|ERTIGA|JIMNY|SWIFT|DZIRE|S-PRESSO)\b/i],
    ['YAMAHA', /\b(YAMAHA|MIO|NMAX|AEROX|SNIPER|FAZZIO|PG-1|PG1|XMAX|R15|R3|MT-03|MT-07|MT-09|MT-15|XSR|YZF|VEGA|SIGHT|GRAVIS|SOUL)\b/i],
    ['HONDA', /\b(HONDA|CLICK|PCX|ADV\s?150|ADV\s?160|BEAT|WAVE|XRM|RS\s?125|RS\s?150|WINNER|SUPRA|CBR|CRF|CB\s?500|CB\s?650|REBEL|GENIO|DIO|CIVIC|CR-V|CRV|HONDA\s+CITY|BRIO|BR-V|HR-V|JAZZ|MOBILIO)\b/i],
    ['KAWASAKI', /\b(KAWASAKI|NINJA|VERSYS|ROUSER|BARAKO|KLX|DOMINAR|Z400|Z650|Z900|VULCAN|W175|CT100|CT125|FURY)\b/i],
    ['TOYOTA', /\b(TOYOTA|HILUX|FORTUNER|VIOS|WIGO|INNOVA|FJ\s?CRUISER|RAIZE|VELOZ|AVANZA|RUSH|HIACE|LAND\s?CRUISER|COROLLA|ALTIS|YARIS|CAMRY|RAV4|CONQUEST)\b/i],
    ['MITSUBISHI', /\b(MITSUBISHI|MONTERO|STRADA|TRITON|XPANDER|MIRAGE|L300|PAJERO|LANCER|ASX|OUTLANDER)\b/i],
    ['NISSAN', /\b(NISSAN|NAVARA|TERRA|ALMERA|KICKS|URVAN|PATROL|LIVINA|JUKE|CALIBER|PRO-4X)\b/i],
    ['FORD', /\b(FORD|RANGER|EVEREST|RAPTOR|TERRITORY|ECOSPORT|EXPLORER|MUSTANG|WILDTRAK|TRANSIT)\b/i],
    ['ISUZU', /\b(ISUZU|D-MAX|DMAX|MU-X|MUX|CROSSWIND|TRAVIZ)\b/i],
    ['BMW', /\b(BMW|G310|S1000|R1250|F850|F900)\b/i],
    ['DUCATI', /\b(DUCATI|PANIGALE|MONSTER|MULTISTRADA|SCRAMBLER|DIAVEL|HYPERMOTARD)\b/i],
    ['KTM', /\b(KTM|DUKE|RC\s?200|RC\s?390|ADVENTURE\s?390)\b/i],
    ['TRIUMPH', /\b(TRIUMPH|BONNEVILLE|TRIDENT|TIGER|STREET\s?TRIPLE|SPEED\s?TRIPLE)\b/i],
    ['APRILIA', /\b(APRILIA|RS\s?660|RSV4|TUONO|SR\s?GT)\b/i],
    ['CFMOTO', /\b(CFMOTO|CF\s?MOTO|450SR|450NK|450MT|300SR|300NK|650MT|800MT)\b/i],
    ['VESPA', /\b(VESPA|PRIMAVERA|SPRINT|GTS)\b/i],
    ['MG', /\b(MG\s?ZS|MG\s?5|MG\s?GT|MG\s?RX5|MG\s?HS)\b/i],
    ['HAVAL', /\b(HAVAL|JOLION|H6)\b/i],
    ['VOLKSWAGEN', /\b(VOLKSWAGEN|VW|T-CROSS|SANTANA|LAVIDA|LAMANDO|GOLF|JETTA)\b/i],
    ['HYUNDAI', /\b(HYUNDAI|ACCENT|TUCSON|STARGAZER|CRETA|SANTA\s?FE|REINA|ELANTRA|STAREX)\b/i],
    ['KIA', /\b(KIA|SOLUTO|STONIC|SELTOS|SONET|CARNIVAL|PICANTO|SPORTAGE)\b/i],
    ['SUZUKI', /\b(BLADE)\b/i],
  ];

  const upperTitle = name.toUpperCase();
  let brand = 'JMC';
  for (const [brandName, regex] of brandMatchers) {
    if (regex.test(upperTitle)) {
      brand = brandName;
      break;
    }
  }
  if (brand === 'JMC') {
    for (const [brandName, regex] of brandMatchers) {
      if (regex.test(upperText)) {
        brand = brandName;
        break;
      }
    }
  }

  // 3. Price extraction (supports ₱99K, P99k, 99K only, ₱125,000, PHP 1,250,000, ₱1.25M)
  let numericPrice = 0;
  const millionMatch = cleanCaption.match(/(?:₱|PHP|P\s?)\s*(\d+(?:\.\d+)?)\s*M\b/i);
  const kMatch = cleanCaption.match(/(?:₱|PHP|P\s?)?\s*(\d{2,4}(?:\.\d+)?)\s*K\b/i);
  const fullPesoMatch = cleanCaption.match(/(?:₱|PHP|P)\s*([1-9]\d{0,2}(?:,\d{3})+|\d{5,8})(?:\.\d{2})?/i);

  if (millionMatch?.[1]) {
    numericPrice = Math.round(parseFloat(millionMatch[1]) * 1_000_000);
  } else if (fullPesoMatch?.[1]) {
    numericPrice = parseInt(fullPesoMatch[1].replace(/,/g, ''), 10) || 0;
  } else if (kMatch?.[1]) {
    const val = parseFloat(kMatch[1]);
    // Avoid matching odometer like "7K ODO" — require price symbol or >= 15K and not followed by ODO
    const afterIdx = (kMatch.index ?? 0) + kMatch[0].length;
    const afterSnippet = cleanCaption.slice(afterIdx, afterIdx + 12).toUpperCase();
    if (!/\bODO\b/.test(afterSnippet) && (val >= 15 || /(?:₱|PHP|P)/i.test(kMatch[0]))) {
      numericPrice = Math.round(val * 1000);
    }
  }
  // Fallback scan across all "K" tokens in case first K token was "7K ODO"
  if (numericPrice === 0) {
    const allK = [...cleanCaption.matchAll(/(?:₱|PHP|P\s?)?\s*(\d{2,4}(?:\.\d+)?)\s*K\b/gi)];
    for (const m of allK) {
      const afterIdx = (m.index ?? 0) + m[0].length;
      const afterSnippet = cleanCaption.slice(afterIdx, afterIdx + 12).toUpperCase();
      if (/\bODO\b|\bKM\b|\bMILEAGE\b/.test(afterSnippet)) continue;
      const val = parseFloat(m[1]);
      if (val >= 15) {
        numericPrice = Math.round(val * 1000);
        break;
      }
    }
  }

  // 4. Category & Transmission inference
  let categoryKey: 'underbone-clutch' | 'scooters' | 'superbikes' | 'cars' = 'underbone-clutch';
  let transmissionType:
    | 'Manual Transmission'
    | 'Semi-Auto Underbone'
    | 'Automatic Scooter'
    | 'Automatic / CVT Car'
    | '4x4 Off-Road / AT' = 'Manual Transmission';

  if (
    /\b(HILUX|FORTUNER|MONTERO|NAVARA|TERRA|STRADA|TRITON|RANGER|EVEREST|RAPTOR|D-MAX|DMAX|MU-X|FJ\s?CRUISER|4X4|PICKUP|SUV|SEDAN|CIVIC|VIOS|WIGO|INNOVA|XPANDER|MIRAGE|MG\s?ZS|HAVAL|AVANZA|VELOZ|RAIZE|CAR|AUTO\s?A\/T)\b/i.test(
      upperText
    )
  ) {
    categoryKey = 'cars';
    transmissionType = /\b(4X4|HILUX|NAVARA|RAPTOR|FJ\s?CRUISER|CONQUEST|WILDTRAK|PRO-4X|D-MAX)\b/i.test(
      upperText
    )
      ? '4x4 Off-Road / AT'
      : 'Automatic / CVT Car';
  } else if (
    /\b(BIG\s?BIKE|CBR|NINJA|VERSYS|G310|GSX-R|GSX-S|MT-07|MT-09|DUCATI|PANIGALE|Z400|Z650|Z900|400CC|500CC|650CC|1000CC|450SR|450NK|450MT|TRIUMPH|APRILIA)\b/i.test(
      upperText
    )
  ) {
    categoryKey = 'superbikes';
    transmissionType = 'Manual Transmission';
  } else if (
    /\b(MIO|CLICK|NMAX|AEROX|PCX|ADV\s?150|ADV\s?160|BEAT|FAZZIO|BURGMAN|VESPA|GENIO|DIO|GRAVIS|XMAX|AVENIS|SKYDRIVE|SCOOTER)\b/i.test(
      upperText
    )
  ) {
    categoryKey = 'scooters';
    transmissionType = 'Automatic Scooter';
  } else if (/\b(XRM|WAVE|SMASH|VEGA|SIGHT|PG-1|PG1)\b/i.test(upperText)) {
    categoryKey = 'underbone-clutch';
    transmissionType = 'Semi-Auto Underbone';
  }

  // 5. Papers / Documents status
  let monthlyPrice = 'Complete Papers (OR/CR & DOS)';
  if (/\bREGISTERED\b/i.test(upperText) && /\bCOMPLETE\s+PAPERS?\b/i.test(upperText)) {
    monthlyPrice = 'Complete Papers • LTO Registered';
  } else if (/\bOPEN\s+DOS\b|\bDEED\s+OF\s+SALE\b/i.test(upperText)) {
    monthlyPrice = 'Open Deed of Sale • Complete OR/CR';
  } else if (/\bORIGINAL\s+OR\/?CR\b/i.test(upperText)) {
    monthlyPrice = 'Complete Original OR/CR';
  }

  return {
    name,
    brand,
    numericPrice,
    categoryKey,
    transmissionType,
    monthlyPrice,
    description: cleanCaption,
  };
}

function extractFacebookBrowserPhotos(html: string, maxPhotos = 60): string[] {
  const collectMatches = (source: string, patterns: RegExp[]): string[] => {
    const found: string[] = [];
    for (const re of patterns) {
      for (const match of source.matchAll(re)) {
        if (!match[1]) continue;
        const clean = match[1]
          .replace(/\\\//g, '/')
          .replace(/\\u0025/g, '%')
          .replace(/&amp;/g, '&');
        if (
          /p50x50|s50x50|p40x40|s40x40|p32x32|p64x64|p100x100|p160x160|s160x160|cp0_dst-jpg_p|emoji|rsrc\.php/i.test(
            clean
          )
        ) {
          continue;
        }
        found.push(clean);
      }
    }
    return found;
  };

  // Prefer the target post's all_subattachments / media attachment block first so we never pull other feed posts
  const subAttachIdx = html.indexOf('"all_subattachments"');
  const scopedSlice =
    subAttachIdx >= 0 ? html.slice(subAttachIdx, subAttachIdx + 450000) : html;

  const strictPatterns = [
    /"(?:viewer_image|photo_image|image)":\{"(?:height":\d+,"width":\d+,)?"uri":"(https?:\\\/\\\/scontent[^"]+)"/g,
  ];
  let candidates = collectMatches(scopedSlice, strictPatterns);
  if (candidates.length === 0 && subAttachIdx >= 0) {
    candidates = collectMatches(html, strictPatterns);
  }
  if (candidates.length === 0) {
    candidates = collectMatches(scopedSlice, [
      /"uri":"(https?:\\\/\\\/scontent[^"]+)"(?:,"width":\d+,"height":\d+|,"height":\d+,"width":\d+)/g,
    ]);
  }

  // Deduplicate by base filename (pathname) so we don't save multiple sizes of the same photo
  const seenKeys = new Set<string>();
  const unique: string[] = [];
  for (const imgUrl of candidates) {
    try {
      const parsed = new URL(imgUrl);
      const key = parsed.pathname.split('/').pop() || parsed.pathname;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      unique.push(imgUrl);
      if (unique.length >= maxPhotos) break;
    } catch {
      if (!seenKeys.has(imgUrl)) {
        seenKeys.add(imgUrl);
        unique.push(imgUrl);
        if (unique.length >= maxPhotos) break;
      }
    }
  }
  return unique;
}

function extractFacebookFullCaption(html: string, ogHint = ''): string | null {
  const matches = [...html.matchAll(/"message":\{"text":"((?:[^"\\]|\\.)*)"/g)];
  const decodedList: string[] = [];
  for (const m of matches) {
    if (!m[1]) continue;
    try {
      const decoded = String(JSON.parse(`"${m[1]}"`) || '').trim();
      if (decoded) decodedList.push(decoded);
    } catch {
      // ignore malformed match
    }
  }
  if (decodedList.length === 0) return null;

  // If we have an og:description hint from the target post, prefer the message that matches its opening text
  const normalizedHint = ogHint
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 30)
    .toLowerCase();
  if (normalizedHint.length >= 6) {
    const matched = decodedList.find((txt) =>
      txt.replace(/\s+/g, ' ').trim().toLowerCase().startsWith(normalizedHint.slice(0, 18))
    );
    if (matched) return matched;
  }

  // Otherwise return the first post message (the primary target post, never an unrelated timeline post)
  return decodedList[0];
}

const FB_POST_CACHE_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours RAM cache
const fbPostPhotoCache = new Map<string, { photoUrls: string[]; expiresAt: number }>();
const fbPostInFlight = new Map<string, Promise<string[]>>();

function validateFacebookPostUrl(rawUrl: string): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) {
    throw new Error('Please enter a valid Facebook post URL starting with https://');
  }
  const parsedUrl = new URL(trimmed);
  const host = parsedUrl.hostname.toLowerCase();
  const isAllowedFbHost =
    host === 'facebook.com' ||
    host.endsWith('.facebook.com') ||
    host === 'fb.com' ||
    host.endsWith('.fb.com') ||
    host === 'fb.watch' ||
    host.endsWith('.fb.watch') ||
    host === 'fb.me' ||
    host.endsWith('.fb.me');
  if (!isAllowedFbHost) {
    throw new Error('URL must be a Facebook post link (facebook.com / fb.com / fb.watch / fb.me).');
  }
  return trimmed;
}

async function fetchFacebookGraphAlbumPhotos(
  canonicalUrl: string,
  maxPhotos = 60
): Promise<{ caption: string; photoUrls: string[]; photoCaptions: string[] } | null> {
  const token = readEnvValueFromDisk('FB_PAGE_ACCESS_TOKEN');
  if (!token) return null;

  try {
    const parsed = new URL(canonicalUrl);
    const storyFbid = parsed.searchParams.get('story_fbid') || '';
    const pageIdParam = parsed.searchParams.get('id') || readEnvValueFromDisk('FB_PAGE_ID');
    const pathMatch = parsed.pathname.match(/\/posts\/([^/?#]+)/i);
    const rawPostId = storyFbid || (pathMatch ? pathMatch[1] : '');
    if (!rawPostId) return null;

    const candidateGraphIds = [
      pageIdParam && !rawPostId.includes('_') ? `${pageIdParam}_${rawPostId}` : rawPostId,
      rawPostId,
    ].filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx);

    for (const graphId of candidateGraphIds) {
      const apiUrl =
        `https://graph.facebook.com/v21.0/${encodeURIComponent(graphId)}` +
        `?fields=message,attachments{media{image{src}},description,title,subattachments.limit(${Math.min(
          maxPhotos,
          100
        )}){media{image{src}},description,title}}&access_token=${encodeURIComponent(token)}`;
      const res = await fetch(apiUrl, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) continue;
      const json = (await res.json()) as {
        message?: string;
        attachments?: {
          data?: Array<{
            media?: { image?: { src?: string } };
            description?: string;
            title?: string;
            subattachments?: {
              data?: Array<{
                media?: { image?: { src?: string } };
                description?: string;
                title?: string;
              }>;
            };
          }>;
        };
      };
      const photoUrls: string[] = [];
      const photoCaptions: string[] = [];
      for (const att of json.attachments?.data || []) {
        const subs = att.subattachments?.data || [];
        if (subs.length > 0) {
          for (const sub of subs) {
            const src = String(sub.media?.image?.src || '').trim();
            if (src) {
              photoUrls.push(src);
              photoCaptions.push(String(sub.description || sub.title || '').trim());
            }
            if (photoUrls.length >= maxPhotos) break;
          }
        } else {
          const src = String(att.media?.image?.src || '').trim();
          if (src) {
            photoUrls.push(src);
            photoCaptions.push(String(att.description || att.title || '').trim());
          }
        }
        if (photoUrls.length >= maxPhotos) break;
      }
      if (photoUrls.length > 0) {
        return {
          caption: String(json.message || '').trim(),
          photoUrls,
          photoCaptions,
        };
      }
    }
  } catch {
    // Fall back to public HTML extraction
  }
  return null;
}

async function fetchFacebookPostMetadata(rawUrl: string): Promise<{
  canonicalUrl: string;
  ogTitle: string;
  fullCaption: string;
  photoUrls: string[];
  photoCaptions?: string[];
  usedGraphApi?: boolean;
}> {
  const trimmed = validateFacebookPostUrl(rawUrl);
  let canonicalUrl = trimmed;
  let ogTitle = '';
  let fullCaption = '';
  let photoUrls: string[] = [];
  let photoCaptions: string[] = [];
  let usedGraphApi = false;

  // Pass 0 (Optional): Official Meta Graph API when FB_PAGE_ACCESS_TOKEN is configured (fetches 50-100+ album photos!)
  if (readEnvValueFromDisk('FB_PAGE_ACCESS_TOKEN')) {
    const graphResult = await fetchFacebookGraphAlbumPhotos(trimmed, 60);
    if (graphResult && graphResult.photoUrls.length > 0) {
      photoUrls = graphResult.photoUrls;
      photoCaptions = graphResult.photoCaptions;
      fullCaption = graphResult.caption;
      usedGraphApi = true;
    }
  }

  // Pass 1: Desktop Chrome fetch — extracts ALL album/post photos + full untruncated caption
  if (!usedGraphApi) try {
    const browserRes = await fetch(trimmed, {
      headers: {
        'User-Agent': CHROME_BROWSER_UA,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none',
        'Upgrade-Insecure-Requests': '1',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(15000),
    });
    if (browserRes.ok) {
      const browserHtml = await browserRes.text();
      canonicalUrl = extractMetaTagContent(browserHtml, ['og:url']) || browserRes.url || canonicalUrl;
      ogTitle = extractMetaTagContent(browserHtml, ['og:title', 'twitter:title']) || ogTitle;
      const ogDescHint =
        extractMetaTagContent(browserHtml, ['og:description', 'twitter:description', 'description']) ||
        '';
      fullCaption = extractFacebookFullCaption(browserHtml, ogDescHint) || ogDescHint;
      photoUrls = extractFacebookBrowserPhotos(browserHtml);
    }
  } catch {
    // Fallback to crawler pass below
  }

  // Pass 2: Facebook Crawler UA fallback if Pass 1 missed caption or photos
  if (!fullCaption || photoUrls.length === 0) {
    const crawlerRes = await fetch(trimmed, {
      headers: {
        'User-Agent': FB_CRAWLER_UA,
        Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(15000),
    });
    if (!crawlerRes.ok && !fullCaption && photoUrls.length === 0) {
      throw new Error(
        `Facebook returned HTTP ${crawlerRes.status}. Make sure the post is set to Public.`
      );
    }
    if (crawlerRes.ok) {
      const crawlerHtml = await crawlerRes.text();
      canonicalUrl =
        extractMetaTagContent(crawlerHtml, ['og:url']) || crawlerRes.url || canonicalUrl;
      if (!ogTitle) {
        ogTitle = extractMetaTagContent(crawlerHtml, ['og:title', 'twitter:title']) || '';
      }
      if (!fullCaption) {
        fullCaption =
          extractMetaTagContent(crawlerHtml, ['og:description', 'twitter:description', 'description']) ||
          '';
      }
      if (photoUrls.length === 0) {
        const ogImage = extractMetaImageUrl(crawlerHtml);
        if (ogImage) {
          photoUrls.push(new URL(ogImage, canonicalUrl).toString());
        }
      }
    }
  }

  if (photoUrls.length > 0) {
    fbPostPhotoCache.set(trimmed, {
      photoUrls,
      expiresAt: Date.now() + FB_POST_CACHE_TTL_MS,
    });
  }

  return { canonicalUrl, ogTitle, fullCaption, photoUrls, photoCaptions, usedGraphApi };
}

async function getCachedFacebookPhotoUrls(postUrl: string, forceRefresh = false): Promise<string[]> {
  const cleanUrl = validateFacebookPostUrl(postUrl);
  if (!forceRefresh) {
    const cached = fbPostPhotoCache.get(cleanUrl);
    if (cached && cached.expiresAt > Date.now() && cached.photoUrls.length > 0) {
      return cached.photoUrls;
    }
  } else {
    fbPostPhotoCache.delete(cleanUrl);
  }

  const existingPromise = fbPostInFlight.get(cleanUrl);
  if (existingPromise) {
    return existingPromise;
  }

  const promise = fetchFacebookPostMetadata(cleanUrl)
    .then((meta) => meta.photoUrls)
    .finally(() => {
      fbPostInFlight.delete(cleanUrl);
    });

  fbPostInFlight.set(cleanUrl, promise);
  return promise;
}

interface BulkVehicleDraft {
  draftId: string;
  photoIndex: number;
  selected: boolean;
  brand: string;
  name: string;
  categoryKey: 'underbone-clutch' | 'scooters' | 'superbikes' | 'cars';
  categoryBadge: string;
  transmissionType:
    | 'Manual Transmission'
    | 'Semi-Auto Underbone'
    | 'Automatic Scooter'
    | 'Automatic / CVT Car'
    | '4x4 Off-Road / AT';
  numericPrice: number;
  monthlyPrice: string;
  engineSpec: string;
  powerSpec: string;
  description: string;
  image: string;
  visionExtracted: boolean;
}

const VALID_BULK_CATEGORY_KEYS = new Set<BulkVehicleDraft['categoryKey']>([
  'underbone-clutch',
  'scooters',
  'superbikes',
  'cars',
]);
const VALID_BULK_TRANSMISSIONS = new Set<BulkVehicleDraft['transmissionType']>([
  'Manual Transmission',
  'Semi-Auto Underbone',
  'Automatic Scooter',
  'Automatic / CVT Car',
  '4x4 Off-Road / AT',
]);

async function extractVehicleFlyerWithGemini(
  imageBuffer: Buffer,
  contentType: string,
  fallbackCaption: string
): Promise<Partial<BulkVehicleDraft> | null> {
  const apiKey = readEnvValueFromDisk('GEMINI_API_KEY');
  if (!apiKey || imageBuffer.length < 100) return null;

  const mimeType = contentType.split(';')[0].trim() || 'image/jpeg';
  const prompt = [
    'You are reading a single vehicle dealership flyer photo from JMC CarMoto (Philippines).',
    'Extract the vehicle details printed on the image into strict JSON (no markdown, no code fences) with these exact keys:',
    '{',
    '  "brand": "UPPERCASE brand e.g. NISSAN, MAZDA, FORD, TOYOTA, MITSUBISHI, MG, HONDA, YAMAHA, SUZUKI, KAWASAKI",',
    '  "name": "Clean vehicle title with year & variant e.g. NISSAN TERRA VE 2024 4X2 or YAMAHA NMAX V2 2023",',
    '  "categoryKey": "one of: cars | scooters | underbone-clutch | superbikes",',
    '  "categoryBadge": "short uppercase badge e.g. SUV, 4X4 PICKUP, SEDAN, AUTOMATIC SCOOTER, UNDERBONE, BIG BIKE",',
    '  "transmissionType": "one of: Automatic / CVT Car | 4x4 Off-Road / AT | Automatic Scooter | Semi-Auto Underbone | Manual Transmission",',
    '  "numericPrice": 1195000,',
    '  "monthlyPrice": "short financing/DP summary from flyer e.g. ₱195,000 DP • ₱40,000/mo (4 Yrs) or Complete Papers (OR/CR & DOS)",',
    '  "engineSpec": "short spec e.g. 4x2 Diesel • 30K ODO or 155cc Fuel-Injected",',
    '  "powerSpec": "short highlight e.g. Automatic Transmission • Open for Swap or Financing",',
    '  "description": "1-3 concise sentences summarizing all readable details from the flyer (model, year, odometer, price, DP, monthly, swap/warranty)."',
    '}',
    'If a price is written like 579K, convert it to 579000. If not readable, use 0 for numericPrice.',
    fallbackCaption ? `Optional caption context: ${fallbackCaption.slice(0, 300)}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                {
                  inlineData: {
                    mimeType,
                    data: imageBuffer.toString('base64'),
                  },
                },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.1,
          },
        }),
        signal: AbortSignal.timeout(25000),
      }
    );

    if (!res.ok) return null;
    const payload = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = String(payload.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
    if (!rawText) return null;
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleaned) as Record<string, unknown>;

    const catRaw = String(parsed.categoryKey || '').trim() as BulkVehicleDraft['categoryKey'];
    const categoryKey: BulkVehicleDraft['categoryKey'] = VALID_BULK_CATEGORY_KEYS.has(catRaw)
      ? catRaw
      : 'cars';
    const txRaw = String(parsed.transmissionType || '').trim() as BulkVehicleDraft['transmissionType'];
    const transmissionType: BulkVehicleDraft['transmissionType'] = VALID_BULK_TRANSMISSIONS.has(
      txRaw
    )
      ? txRaw
      : categoryKey === 'cars'
        ? 'Automatic / CVT Car'
        : categoryKey === 'scooters'
          ? 'Automatic Scooter'
          : 'Manual Transmission';

    const numPrice = Math.max(0, Math.round(Number(parsed.numericPrice) || 0));
    return {
      brand: String(parsed.brand || 'JMC').trim().toUpperCase().slice(0, 32),
      name: String(parsed.name || '').trim().slice(0, 90),
      categoryKey,
      categoryBadge: String(parsed.categoryBadge || (categoryKey === 'cars' ? 'CAR / SUV' : 'MOTORCYCLE'))
        .trim()
        .toUpperCase()
        .slice(0, 32),
      transmissionType,
      numericPrice: numPrice,
      monthlyPrice: String(parsed.monthlyPrice || 'Complete Papers (OR/CR & DOS)').trim().slice(0, 90),
      engineSpec: String(parsed.engineSpec || (categoryKey === 'cars' ? 'Pre-Owned Inspected Unit' : 'Inspected Motorcycle')).trim().slice(0, 80),
      powerSpec: String(parsed.powerSpec || 'Complete OR/CR • Ready for Release').trim().slice(0, 80),
      description: String(parsed.description || '').trim().slice(0, 600),
      visionExtracted: true,
    };
  } catch {
    return null;
  }
}

async function importFacebookAlbum(
  rawUrl: string,
  options?: { maxItems?: number; useVision?: boolean }
) {
  const trimmed = validateFacebookPostUrl(rawUrl);
  const meta = await fetchFacebookPostMetadata(trimmed);
  if (meta.photoUrls.length === 0) {
    throw new Error(
      'No vehicle photos could be extracted from this Facebook link. Make sure the post is Public and try again.'
    );
  }

  const maxItems = Math.max(1, Math.min(60, Number(options?.maxItems || 40)));
  const slicedPhotos = meta.photoUrls.slice(0, maxItems);
  const useCloudinary = isCloudinaryConfigured();
  const hasGeminiKey = Boolean(readEnvValueFromDisk('GEMINI_API_KEY'));
  const shouldUseVision = options?.useVision !== false && hasGeminiKey;
  const fallbackParsed = parseFacebookPostVehicle(meta.fullCaption, meta.ogTitle);

  const drafts: BulkVehicleDraft[] = new Array(slicedPhotos.length);
  const concurrency = 4;
  let cursor = 0;

  const worker = async () => {
    while (cursor < slicedPhotos.length) {
      const idx = cursor++;
      const fbImgUrl = slicedPhotos[idx];
      const itemCaption = meta.photoCaptions?.[idx] || '';
      let finalImageUrl = `/api/fb-photo?post=${encodeURIComponent(trimmed)}&i=${idx}`;
      let imgBuffer: Buffer | null = null;
      let imgContentType = 'image/jpeg';

      // Download image buffer once so it can be persisted permanently (Cloudinary or Turso-backed /uploads)
      try {
        const imgRes = await fetch(fbImgUrl, {
          headers: {
            'User-Agent': CHROME_BROWSER_UA,
            Accept: 'image/avif,image/webp,image/*,*/*;q=0.8',
          },
          redirect: 'follow',
          signal: AbortSignal.timeout(15000),
        });
        if (imgRes.ok) {
          imgContentType = String(imgRes.headers.get('content-type') || 'image/jpeg');
          const buf = Buffer.from(await imgRes.arrayBuffer());
          if (buf.length >= 100) {
            imgBuffer = buf;
          }
        }
      } catch {
        // Keep /api/fb-photo proxy fallback
      }

      if (useCloudinary && imgBuffer) {
        try {
          finalImageUrl = await uploadBufferToCloudinary(
            imgBuffer,
            imgContentType,
            'jmc-carmoto/products'
          );
        } catch {
          // Keep /api/fb-photo proxy fallback
        }
      } else if (imgBuffer) {
        try {
          finalImageUrl = await saveImageBuffer(imgBuffer, imgContentType, 'fb');
        } catch {
          // Keep /api/fb-photo proxy fallback
        }
      }

      const visionResult =
        shouldUseVision && imgBuffer
          ? await extractVehicleFlyerWithGemini(imgBuffer, imgContentType, itemCaption || meta.fullCaption)
          : null;

      const captionParsed = itemCaption ? parseFacebookPostVehicle(itemCaption, '') : null;
      const fallbackCat = (captionParsed?.categoryKey ||
        fallbackParsed.categoryKey ||
        'cars') as BulkVehicleDraft['categoryKey'];
      const fallbackTx = (captionParsed?.transmissionType ||
        fallbackParsed.transmissionType ||
        (fallbackCat === 'cars' ? 'Automatic / CVT Car' : 'Manual Transmission')) as BulkVehicleDraft['transmissionType'];

      drafts[idx] = {
        draftId: `fb-draft-${Date.now()}-${idx}`,
        photoIndex: idx,
        selected: true,
        brand: visionResult?.brand || captionParsed?.brand || fallbackParsed.brand || 'JMC',
        name:
          visionResult?.name ||
          captionParsed?.name ||
          `Showroom Unit #${idx + 1}`,
        categoryKey: visionResult?.categoryKey || fallbackCat,
        categoryBadge:
          visionResult?.categoryBadge ||
          (fallbackCat === 'cars' ? 'CAR / SUV' : 'MOTORCYCLE'),
        transmissionType: visionResult?.transmissionType || fallbackTx,
        numericPrice:
          visionResult?.numericPrice ??
          captionParsed?.numericPrice ??
          0,
        monthlyPrice:
          visionResult?.monthlyPrice ||
          captionParsed?.monthlyPrice ||
          'Complete Papers (OR/CR & DOS)',
        engineSpec:
          visionResult?.engineSpec ||
          (fallbackCat === 'cars' ? 'Inspected Pre-Owned Car / SUV' : 'Inspected Pre-Owned Motorcycle'),
        powerSpec:
          visionResult?.powerSpec || 'Complete OR/CR • Ready for Release',
        description:
          visionResult?.description ||
          itemCaption ||
          meta.fullCaption ||
          'Inspected pre-owned unit from JMC CarMoto.',
        image: finalImageUrl,
        visionExtracted: Boolean(visionResult?.visionExtracted),
      };
    }
  };

  await Promise.all(Array.from({ length: Math.min(concurrency, slicedPhotos.length) }, () => worker()));

  const warningParts: string[] = [];
  if (!meta.usedGraphApi && slicedPhotos.length <= 12) {
    warningParts.push(
      'Public Facebook HTML only exposes the first batch of photos from large 50+ photo albums. Add a free FB_PAGE_ACCESS_TOKEN in .env to fetch all 50–100+ photos at once.'
    );
  }
  if (!hasGeminiKey) {
    warningParts.push(
      'GEMINI_API_KEY is not set in .env — flyer text was not auto-read. You can edit each vehicle below or add a free Gemini API key for automatic OCR.'
    );
  }

  return {
    drafts,
    totalFound: meta.photoUrls.length,
    usedGraphApi: Boolean(meta.usedGraphApi),
    usedVisionAi: drafts.some((d) => d.visionExtracted),
    permanentCdn: useCloudinary,
    linkOnly: !useCloudinary,
    canonicalUrl: meta.canonicalUrl,
    sourceUrl: trimmed,
    postCaption: meta.fullCaption,
    warning: warningParts.join(' '),
  };
}

async function importFacebookPost(rawUrl: string) {
  const trimmed = validateFacebookPostUrl(rawUrl);
  const meta = await fetchFacebookPostMetadata(trimmed);

  if (!meta.fullCaption && meta.photoUrls.length === 0) {
    throw new Error(
      'Could not read post details from this Facebook link. Ensure the post is Public and try again.'
    );
  }

  // Permanent Cloudinary CDN mode when configured (downloads FB photos once -> permanent WebP CDN URLs!)
  const useCloudinary = isCloudinaryConfigured();
  const slicedPhotos = meta.photoUrls.slice(0, 12);
  let finalImages: string[];

  if (slicedPhotos.length > 0) {
    finalImages = await Promise.all(
      slicedPhotos.map(async (fbImgUrl, idx) => {
        try {
          const imgRes = await fetch(fbImgUrl, {
            headers: {
              'User-Agent': CHROME_BROWSER_UA,
              Accept: 'image/avif,image/webp,image/*,*/*;q=0.8',
            },
            redirect: 'follow',
            signal: AbortSignal.timeout(15000),
          });
          if (!imgRes.ok) {
            return `/api/fb-photo?post=${encodeURIComponent(trimmed)}&i=${idx}`;
          }
          const contentType = String(imgRes.headers.get('content-type') || 'image/jpeg');
          const buf = Buffer.from(await imgRes.arrayBuffer());
          if (buf.length < 100) {
            return `/api/fb-photo?post=${encodeURIComponent(trimmed)}&i=${idx}`;
          }
          if (useCloudinary) {
            return await uploadBufferToCloudinary(buf, contentType, 'jmc-carmoto/products');
          }
          return await saveImageBuffer(buf, contentType, 'fb');
        } catch {
          return `/api/fb-photo?post=${encodeURIComponent(trimmed)}&i=${idx}`;
        }
      })
    );
  } else {
    finalImages = [];
  }

  const parsed = parseFacebookPostVehicle(meta.fullCaption, meta.ogTitle);

  return {
    ...parsed,
    image: finalImages[0] || '',
    galleryImages: finalImages.slice(1),
    images: finalImages,
    linkOnly: !useCloudinary,
    permanentCdn: useCloudinary,
    canonicalUrl: meta.canonicalUrl,
    sourceUrl: trimmed,
    ogTitle: meta.ogTitle,
  };
}

async function normalizeImageEntry(rawUrl: string): Promise<string> {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  // Permanent Cloudinary CDN URLs stay as-is (never re-downloaded to local disk)
  if (/^https:\/\/res\.cloudinary\.com\//i.test(trimmed)) {
    return trimmed;
  }
  if (/^(https?:\/\/|data:image\/)/i.test(trimmed)) {
    try {
      const result = await resolveAndSaveRemoteImage(trimmed);
      return result.url;
    } catch {
      return trimmed;
    }
  }
  return trimmed;
}

async function normalizeProductImages(
  rawPrimary: string,
  rawGallery: unknown
): Promise<{ image: string; galleryImages: string[] }> {
  const resolvedPrimary = await normalizeImageEntry(rawPrimary);
  const rawList = Array.isArray(rawGallery) ? rawGallery : [];
  const resolvedExtras: string[] = [];
  for (const item of rawList) {
    const clean = await normalizeImageEntry(String(item || ''));
    if (clean && clean !== resolvedPrimary && !resolvedExtras.includes(clean)) {
      resolvedExtras.push(clean);
    }
  }
  return { image: resolvedPrimary, galleryImages: resolvedExtras };
}

function mapProductRow(row: Record<string, unknown>) {
  let colorways = [];
  let telemetrySpecs = [];
  let galleryImages: string[] = [];
  try {
    colorways = JSON.parse(String(row.colorways_json || '[]'));
  } catch {
    colorways = [{ name: 'Factory Black', hex: '#18181B' }];
  }
  try {
    telemetrySpecs = JSON.parse(String(row.telemetry_specs_json || '[]'));
  } catch {
    telemetrySpecs = [];
  }
  try {
    const parsedGallery = JSON.parse(String(row.gallery_images_json || '[]'));
    if (Array.isArray(parsedGallery)) {
      galleryImages = parsedGallery
        .map((item) => String(item || '').trim())
        .filter((item) => Boolean(item));
    }
  } catch {
    galleryImages = [];
  }
  while (telemetrySpecs.length < 6) {
    telemetrySpecs.push({ label: `SPEC 0${telemetrySpecs.length + 1}`, value: 'Factory Standard' });
  }
  return {
    id: String(row.id),
    sku: String(row.sku),
    categoryKey: String(row.category_key),
    categoryBadge: String(row.category_badge),
    transmissionType: String(row.transmission_type),
    brand: String(row.brand),
    name: String(row.name),
    price: String(row.price),
    numericPrice: Number(row.numeric_price),
    monthlyPrice: String(row.monthly_price),
    engineSpec: String(row.engine_spec),
    powerSpec: String(row.power_spec),
    image: String(row.image),
    galleryImages,
    stockBranches: String(row.stock_branches),
    voucherCode: String(row.voucher_code),
    voucherDiscount: String(row.voucher_discount),
    description: String(row.description),
    colorways,
    telemetrySpecs: telemetrySpecs.slice(0, 6),
    isNewArrival:
      row.is_new_arrival === undefined || row.is_new_arrival === null
        ? true
        : Number(row.is_new_arrival) !== 0,
    createdAt: String(row.created_at || row.updated_at || ''),
    updatedAt: String(row.updated_at || ''),
  };
}

interface ServerActiveSale {
  campaignId: string;
  campaignName: string;
  badgeText: string;
  salePrice: string;
  saleNumericPrice: number;
  savingsAmount: number;
  savingsPercent: number;
  discountLabel: string;
  promoDownpayment: string;
  endsAt: string;
}

function formatPhpCurrencyServer(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `₱${safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function computeSaleCampaignStatusServer(
  isActive: boolean,
  startsAt: string,
  endsAt: string,
  nowMs: number = Date.now()
): 'live' | 'scheduled' | 'paused' | 'expired' {
  if (!isActive) return 'paused';
  const startsMs = startsAt ? Date.parse(startsAt) : Number.NaN;
  const endsMs = endsAt ? Date.parse(endsAt) : Number.NaN;
  if (!Number.isNaN(endsMs) && nowMs > endsMs) return 'expired';
  if (!Number.isNaN(startsMs) && nowMs < startsMs) return 'scheduled';
  return 'live';
}

function computeCandidateSalePriceServer(
  basePrice: number,
  defaultType: string,
  defaultVal: number,
  overrideType: string,
  overrideVal: number
): { saleNumericPrice: number; discountLabel: string } | null {
  const base = Math.round(basePrice);
  if (!Number.isFinite(base) || base <= 0) return null;

  const mode = overrideType || 'inherit';
  const val = mode === 'inherit' ? Number(defaultVal || 0) : Number(overrideVal || 0);
  let computed = base;
  let isPercentMode = false;

  if (mode === 'inherit') {
    if (defaultType === 'percent') {
      computed = Math.round(base * (1 - val / 100));
      isPercentMode = true;
    } else {
      computed = Math.round(base - val);
    }
  } else if (mode === 'percent') {
    computed = Math.round(base * (1 - val / 100));
    isPercentMode = true;
  } else if (mode === 'fixed_off') {
    computed = Math.round(base - val);
  } else if (mode === 'exact_price') {
    computed = Math.round(val);
  }

  if (!Number.isFinite(computed) || computed <= 0 || computed >= base) {
    return null;
  }

  const savingsAmount = base - computed;
  const savingsPercent = Math.max(1, Math.round((savingsAmount / base) * 100));
  const discountLabel = isPercentMode
    ? `-${savingsPercent}%`
    : `SAVE ₱${savingsAmount.toLocaleString('en-US')}`;

  return { saleNumericPrice: computed, discountLabel };
}

function resolvePromoDownpaymentServer(regularMonthlyPrice: string, encodedRule: string): string {
  const s = String(encodedRule || '').trim();
  if (!s) return '';
  let mode: 'percent' | 'fixed_off' | 'custom_text' = 'custom_text';
  let val = 0;
  if (s.startsWith('__DP_PCT__:')) {
    mode = 'percent';
    val = Math.max(0, Math.min(100, Number(s.slice('__DP_PCT__:'.length)) || 0));
    if (val <= 0) return '';
  } else if (s.startsWith('__DP_FIXED__:')) {
    mode = 'fixed_off';
    val = Math.max(0, Number(s.slice('__DP_FIXED__:'.length)) || 0);
    if (val <= 0) return '';
  } else {
    return s;
  }

  const baseText = String(regularMonthlyPrice || '');
  const dpMatch = baseText.match(/\b(DP\s*₱?\s*)([\d,]+(?:\.\d+)?)\s*([Kk])?/i);
  if (!dpMatch) return '';

  const rawNum = parseFloat(dpMatch[2].replace(/,/g, ''));
  if (!Number.isFinite(rawNum) || rawNum <= 0) return '';
  const hadK = Boolean(dpMatch[3]);
  const dpPesos = hadK ? Math.round(rawNum * 1000) : Math.round(rawNum);
  const nextDp =
    mode === 'percent'
      ? Math.max(0, Math.round(dpPesos * (1 - val / 100)))
      : Math.max(0, Math.round(dpPesos - val));

  const formattedDp =
    nextDp === 0
      ? 'ZERO DP'
      : hadK && nextDp % 1000 === 0
      ? `DP ₱${(nextDp / 1000).toLocaleString('en-US')}K`
      : `DP ₱${nextDp.toLocaleString('en-US')}`;

  return baseText.replace(dpMatch[0], formattedDp);
}

function resolveActiveSalesMap(nowMs: number = Date.now()): Map<string, ServerActiveSale> {
  const result = new Map<string, ServerActiveSale>();
  const campaigns = db
    .prepare('SELECT * FROM sale_campaigns WHERE is_active = 1')
    .all() as Array<Record<string, unknown>>;
  if (campaigns.length === 0) return result;

  const liveCampaigns = new Map<string, Record<string, unknown>>();
  for (const c of campaigns) {
    const status = computeSaleCampaignStatusServer(
      Number(c.is_active) !== 0,
      String(c.starts_at || ''),
      String(c.ends_at || ''),
      nowMs
    );
    if (status === 'live') {
      liveCampaigns.set(String(c.id), c);
    }
  }
  if (liveCampaigns.size === 0) return result;

  const productBaseMap = new Map<string, { numericPrice: number; monthlyPrice: string }>();
  const productRows = db
    .prepare('SELECT id, numeric_price, monthly_price FROM products')
    .all() as Array<{ id: string; numeric_price: number; monthly_price: string }>;
  for (const p of productRows) {
    productBaseMap.set(String(p.id), {
      numericPrice: Number(p.numeric_price),
      monthlyPrice: String(p.monthly_price || ''),
    });
  }

  const items = db
    .prepare('SELECT * FROM sale_campaign_items')
    .all() as Array<Record<string, unknown>>;

  for (const item of items) {
    const campaignId = String(item.campaign_id);
    const campaign = liveCampaigns.get(campaignId);
    if (!campaign) continue;

    const productId = String(item.product_id);
    const baseInfo = productBaseMap.get(productId);
    if (!baseInfo) continue;
    const basePrice = baseInfo.numericPrice;

    const candidate = computeCandidateSalePriceServer(
      basePrice,
      String(campaign.default_discount_type || 'percent'),
      Number(campaign.default_discount_value || 0),
      String(item.override_type || 'inherit'),
      Number(item.override_value || 0)
    );
    const rawDpRule =
      String(item.promo_downpayment || '').trim() ||
      String(campaign.default_promo_downpayment || '').trim();
    const promoDownpayment = resolvePromoDownpaymentServer(baseInfo.monthlyPrice, rawDpRule);
    if (!candidate && !promoDownpayment) continue;

    const effectiveSaleNum = candidate ? candidate.saleNumericPrice : basePrice;
    const existing = result.get(productId);
    // Best-Discount-Wins: keep the single lowest valid sale price
    if (!existing || effectiveSaleNum < existing.saleNumericPrice) {
      const savingsAmount = Math.max(0, basePrice - effectiveSaleNum);
      const savingsPercent =
        savingsAmount > 0 ? Math.max(1, Math.round((savingsAmount / basePrice) * 100)) : 0;
      result.set(productId, {
        campaignId,
        campaignName: String(campaign.name || 'Sale'),
        badgeText: String(campaign.badge_text || 'ON SALE'),
        salePrice: formatPhpCurrencyServer(effectiveSaleNum),
        saleNumericPrice: effectiveSaleNum,
        savingsAmount,
        savingsPercent,
        discountLabel: candidate ? candidate.discountLabel : promoDownpayment,
        promoDownpayment,
        endsAt: String(campaign.ends_at || ''),
      });
    }
  }

  return result;
}

function listAllSaleCampaigns() {
  const nowMs = Date.now();
  const campaigns = db
    .prepare('SELECT * FROM sale_campaigns ORDER BY is_active DESC, updated_at DESC')
    .all() as Array<Record<string, unknown>>;
  const allItems = db
    .prepare('SELECT * FROM sale_campaign_items ORDER BY created_at ASC')
    .all() as Array<Record<string, unknown>>;

  const itemsByCampaign = new Map<string, Array<Record<string, unknown>>>();
  for (const it of allItems) {
    const cid = String(it.campaign_id);
    const list = itemsByCampaign.get(cid) || [];
    list.push({
      id: String(it.id),
      campaignId: cid,
      productId: String(it.product_id),
      overrideType: String(it.override_type || 'inherit'),
      overrideValue: Number(it.override_value || 0),
      promoDownpayment: String(it.promo_downpayment || ''),
      createdAt: String(it.created_at || ''),
      updatedAt: String(it.updated_at || ''),
    });
    itemsByCampaign.set(cid, list);
  }

  return campaigns.map((c) => {
    const id = String(c.id);
    const isActive = Number(c.is_active) !== 0;
    const startsAt = String(c.starts_at || '');
    const endsAt = String(c.ends_at || '');
    const items = itemsByCampaign.get(id) || [];
    return {
      id,
      name: String(c.name || ''),
      badgeText: String(c.badge_text || 'ON SALE'),
      description: String(c.description || ''),
      defaultDiscountType:
        String(c.default_discount_type) === 'fixed_off' ? 'fixed_off' : 'percent',
      defaultDiscountValue: Number(c.default_discount_value || 0),
      defaultPromoDownpayment: String(c.default_promo_downpayment || ''),
      isActive,
      startsAt,
      endsAt,
      status: computeSaleCampaignStatusServer(isActive, startsAt, endsAt, nowMs),
      itemCount: items.length,
      items,
      createdAt: String(c.created_at || ''),
      updatedAt: String(c.updated_at || ''),
    };
  });
}

function mapSlideRow(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    sortOrder: Number(row.sort_order ?? 1),
    categoryKey: String(row.category_key),
    brandBox: String(row.brand_box),
    bigNumber: String(row.big_number),
    headlineSuffix: String(row.headline_suffix),
    badgeText: String(row.badge_text),
    image: String(row.image),
    imageFit: (String(row.image_fit || 'cover') === 'contain' ? 'contain' : 'cover') as 'contain' | 'cover',
    imagePosition: String(row.image_position || 'center center'),
    imageScale: Number(row.image_scale || 100),
    tier1Label: String(row.tier1_label),
    tier1Title: String(row.tier1_title),
    tier1MinLabel: String(row.tier1_min_label),
    tier1MinAmount: String(row.tier1_min_amount),
    tier1Code: String(row.tier1_code),
    tier2Label: String(row.tier2_label),
    tier2Title: String(row.tier2_title),
    tier2MinLabel: String(row.tier2_min_label),
    tier2MinAmount: String(row.tier2_min_amount),
    tier2Code: String(row.tier2_code),
    dateRange: String(row.date_range),
    countdownText: String(row.countdown_text),
    ctaText: String(row.cta_text),
    finePrint: String(row.fine_print),
    watermark: String(row.watermark),
    updatedAt: String(row.updated_at || ''),
  };
}

function mapReelRow(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    sortOrder: Number(row.sort_order ?? 1),
    title: String(row.title),
    bikeModel: String(row.bike_model),
    tag: String(row.tag),
    badge: String(row.badge),
    videoUrl: String(row.video_url),
    posterUrl: String(row.poster_url),
    likes: String(row.likes),
    numericLikes: Number(row.numeric_likes ?? 0),
    comments: String(row.comments),
    shares: String(row.shares),
    views: String(row.views),
    audioTrack: String(row.audio_track),
    date: String(row.date_label),
    updatedAt: String(row.updated_at || ''),
  };
}

function mapSiteProfileRow(row: Record<string, unknown>) {
  const siteName = String(row.site_name || 'JMC CARMOTO');
  const addressLine = String(row.address_line || 'Toril, Davao City & Polomolok, South Cotabato');
  const aboutDescription = String(
    row.about_description ||
      'JMC CarMoto is Mindanao’s trusted dealership for quality pre-owned cars, 4x4 pickups, SUVs, scooters, underbones, and big bikes. Every unit comes inspected with complete OR/CR papers, free helmet, free full tank, free delivery options, and dealership warranty.'
  );
  let parsedAboutSection: unknown = undefined;
  if (typeof row.about_section_json === 'string' && row.about_section_json.trim()) {
    try {
      parsedAboutSection = JSON.parse(row.about_section_json);
    } catch {
      parsedAboutSection = undefined;
    }
  }
  const aboutSection = normalizeAboutSection(
    parsedAboutSection,
    siteName,
    addressLine,
    aboutDescription
  );
  let parsedHeroStrip: unknown = undefined;
  if (typeof row.hero_strip_json === 'string' && row.hero_strip_json.trim()) {
    try {
      parsedHeroStrip = JSON.parse(row.hero_strip_json);
    } catch {
      parsedHeroStrip = undefined;
    }
  }
  const heroStripCards = normalizeHeroStripCards(parsedHeroStrip, siteName);
  let parsedMapLocations: unknown = undefined;
  if (typeof row.map_locations_json === 'string' && row.map_locations_json.trim()) {
    try {
      parsedMapLocations = JSON.parse(row.map_locations_json);
    } catch {
      parsedMapLocations = undefined;
    }
  }
  const mapLocations = normalizeMapLocations(parsedMapLocations);
  let parsedPopupAnnouncement: unknown = undefined;
  if (typeof row.popup_announcement_json === 'string' && row.popup_announcement_json.trim()) {
    try {
      parsedPopupAnnouncement = JSON.parse(row.popup_announcement_json);
    } catch {
      parsedPopupAnnouncement = undefined;
    }
  }
  const popupAnnouncement = normalizePopupAnnouncement(parsedPopupAnnouncement, siteName);

  return {
    id: String(row.id || 'main'),
    siteName,
    tagline: String(row.tagline || 'WE BUY • WE SELL • WE TRADE'),
    logoUrl: String(row.logo_url || '/uploads/jmc-carmoto-logo.png'),
    topAnnouncement: String(
      row.top_announcement ||
        'We Buy / We Sell / We Trade • Registered Cars & Motorcycles in Toril & Polomolok — Call 0976-590-7044!'
    ),
    contactPhone: String(row.contact_phone || '0976-590-7044 / 0926-590-1891'),
    contactEmail: String(row.contact_email || 'jmccarmoto055@gmail.com'),
    operationalHours: String(row.operational_hours || 'Monday - Sunday, 8:00 AM - 7:00 PM PHT'),
    addressLine,
    facebookUrl:
      row.facebook_url !== undefined && row.facebook_url !== null
        ? String(row.facebook_url)
        : 'https://www.facebook.com/jmccarmoto055',
    instagramUrl: String(row.instagram_url || ''),
    tiktokUrl: String(row.tiktok_url || ''),
    youtubeUrl: String(row.youtube_url || ''),
    googleReviewUrl: String(row.google_review_url || ''),
    aboutBadge: String(row.about_badge || '[ OFFICIAL DEALERSHIP • TORIL & POLOMOLOK ]'),
    aboutDescription,
    aboutSection,
    heroStripCards,
    mapLocations,
    popupAnnouncement,
    newArrivalExpiryDays: Math.max(0, Math.round(Number(row.new_arrival_expiry_days || 0))),
    copyrightText: String(
      row.copyright_text ||
        '© 2026 JMC CARMOTO. WE BUY, WE SELL & WE TRADE QUALITY CARS & MOTORCYCLES. ALL RIGHTS RESERVED.'
    ),
    updatedAt: String(row.updated_at || ''),
  };
}

function runNewArrivalAutoExpiry(overrideDays?: number): number {
  let days = overrideDays;
  if (days === undefined) {
    const profileRow = db
      .prepare("SELECT new_arrival_expiry_days FROM site_profile WHERE id = 'main'")
      .get() as { new_arrival_expiry_days?: number } | undefined;
    days = Math.max(0, Math.round(Number(profileRow?.new_arrival_expiry_days || 0)));
  }
  if (!Number.isFinite(days) || days <= 0) return 0;

  const cutoffMs = Date.now() - days * 24 * 60 * 60 * 1000;
  const rows = db
    .prepare('SELECT id, created_at, updated_at FROM products WHERE is_new_arrival != 0')
    .all() as Array<{ id: string; created_at: string; updated_at: string }>;

  const expiredIds: string[] = [];
  for (const r of rows) {
    const iso = String(r.created_at || r.updated_at || '').trim();
    const ts = iso ? Date.parse(iso) : Number.NaN;
    if (!Number.isNaN(ts) && ts < cutoffMs) {
      expiredIds.push(String(r.id));
    }
  }
  if (expiredIds.length === 0) return 0;

  const updateStmt = db.prepare('UPDATE products SET is_new_arrival = 0 WHERE id = ?');
  db.exec('BEGIN');
  try {
    for (const pid of expiredIds) {
      updateStmt.run(pid);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return expiredIds.length;
}

// ==========================================
// 4. VITE SERVER API MIDDLEWARE
// ==========================================
export async function handleApiRequest(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
  await tursoReadyPromise;
  const urlObj = new URL(req.url || '/', 'http://localhost');
  const pathname = urlObj.pathname;
  const method = (req.method || 'GET').toUpperCase();

  if (pathname === '/api/fb-photo' && (method === 'GET' || method === 'HEAD')) {
    const postUrl = String(urlObj.searchParams.get('post') || '').trim();
    const indexRaw = Number.parseInt(String(urlObj.searchParams.get('i') || '0'), 10);
    const photoIndex = Number.isFinite(indexRaw) && indexRaw >= 0 ? indexRaw : 0;

    if (!postUrl) {
      sendJson(res, 400, { error: 'Missing post URL parameter.' });
      return true;
    }

    const fetchImageStream = async (imgUrl: string) =>
      fetch(imgUrl, {
        headers: {
          'User-Agent': CHROME_BROWSER_UA,
          Accept: 'image/avif,image/webp,image/*,*/*;q=0.8',
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(15000),
      });

    try {
      let photoUrls = await getCachedFacebookPhotoUrls(postUrl, false);
      let targetUrl = photoUrls[photoIndex] || photoUrls[0];
      if (!targetUrl) {
        sendJson(res, 404, { error: 'Photo not found in Facebook post.' });
        return true;
      }

      let imgRes = await fetchImageStream(targetUrl);
      // Auto-refresh cache once if Facebook's signed URL expired (403/404/410)
      if (!imgRes.ok && (imgRes.status === 403 || imgRes.status === 404 || imgRes.status === 410)) {
        photoUrls = await getCachedFacebookPhotoUrls(postUrl, true);
        targetUrl = photoUrls[photoIndex] || photoUrls[0];
        if (targetUrl) {
          imgRes = await fetchImageStream(targetUrl);
        }
      }

      if (!imgRes.ok) {
        sendJson(res, 502, { error: `Upstream Facebook image returned HTTP ${imgRes.status}` });
        return true;
      }

      const contentType = String(imgRes.headers.get('content-type') || 'image/jpeg');
      const buf = Buffer.from(await imgRes.arrayBuffer());
      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Length': String(buf.length),
        'Cache-Control': 'public, max-age=3600',
      });
      res.end(method === 'HEAD' ? undefined : buf);
      return true;
    } catch (err) {
      sendJson(res, 502, {
        error: err instanceof Error ? err.message : 'Failed to load Facebook post photo.',
      });
      return true;
    }
  }

  if (pathname.startsWith('/uploads/') && (method === 'GET' || method === 'HEAD')) {
    const safeName = path.basename(decodeURIComponent(pathname.slice('/uploads/'.length)));
    const filePath = path.join(UPLOADS_DIR, safeName);
    if (safeName && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      const ext = path.extname(safeName).toLowerCase();
      const mimeMap: Record<string, string> = {
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.webp': 'image/webp',
        '.gif': 'image/gif',
      };
      const contentType = mimeMap[ext] || 'application/octet-stream';
      const buf = fs.readFileSync(filePath);
      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Length': String(buf.length),
        'Cache-Control': 'public, max-age=31536000, immutable',
      });
      res.end(method === 'HEAD' ? undefined : buf);
      return true;
    }
    if (safeName) {
      const restored = await fetchUploadedAssetFromTurso(safeName);
      if (restored) {
        try {
          fs.writeFileSync(filePath, restored.buffer);
        } catch {
          // Non-fatal cache write failure
        }
        res.writeHead(200, {
          'Content-Type': restored.mimeType || 'application/octet-stream',
          'Content-Length': String(restored.buffer.length),
          'Cache-Control': 'public, max-age=31536000, immutable',
        });
        res.end(method === 'HEAD' ? undefined : restored.buffer);
        return true;
      }
    }
  }

  if (!pathname.startsWith('/api/')) {
    return false;
  }

  try {
    // ------------------------------------------
    // REAL-TIME SSE: GET /api/events
    // ------------------------------------------
    if (pathname === '/api/events' && method === 'GET') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-store',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      });
      res.write(': connected\n\n');
      sseClients.add(res);
      req.on('close', () => {
        sseClients.delete(res);
      });
      return true;
    }

    // ------------------------------------------
    // ADMIN OWNER RECOVERY:
    // GET  /api/admin/forgot-password/config
    // POST /api/admin/forgot-password/request
    // POST /api/admin/forgot-password/verify
    // POST /api/admin/forgot-password/reset
    // ------------------------------------------
    if (pathname === '/api/admin/forgot-password/config' && method === 'GET') {
      const ownerEmail = resolveAdminOwnerEmail();
      sendJson(res, 200, {
        enabled: Boolean(ownerEmail),
        maskedEmail: ownerEmail ? maskEmailAddress(ownerEmail) : '',
      });
      return true;
    }

    if (pathname === '/api/admin/forgot-password/request' && method === 'POST') {
      if (!isSameOriginRequest(req)) {
        sendJson(res, 403, { error: 'Forbidden cross-origin request.' });
        return true;
      }
      const ip = getClientIp(req);
      const rate = checkRateLimit(
        customerAuthAttempts,
        `admin_otp_req:${ip}`,
        CUSTOMER_AUTH_MAX_ATTEMPTS,
        CUSTOMER_AUTH_WINDOW_MS
      );
      if (!rate.allowed) {
        sendJson(
          res,
          429,
          { error: `Too many admin recovery requests. Try again in ${Math.ceil(rate.retrySec / 60)} minute(s).` },
          { 'Retry-After': String(rate.retrySec) }
        );
        return true;
      }

      const ownerEmail = resolveAdminOwnerEmail();
      if (!ownerEmail) {
        sendJson(res, 503, {
          error: 'Owner email is not configured on the server. Set ADMIN_OWNER_EMAIL or SMTP_USER in .env.',
        });
        return true;
      }

      const cooldownSec = getOtpCooldownRemainingSec(ownerEmail, 'admin_reset_password');
      if (cooldownSec > 0) {
        sendJson(
          res,
          429,
          {
            error: `Please wait ${cooldownSec}s before requesting another admin reset code.`,
            retryAfterSec: cooldownSec,
          },
          { 'Retry-After': String(cooldownSec) }
        );
        return true;
      }

      const otpRecord = createEmailOtpRecord(ownerEmail, 'admin_reset_password', ip);
      const delivery = await sendOtpEmail({
        to: ownerEmail,
        code: otpRecord.code,
        purpose: 'admin_reset_password',
        recipientName: 'Owner',
        expiresInMinutes: Math.round(OTP_TTL_MS / 60000),
      });

      if (!delivery.delivered) {
        db.prepare('DELETE FROM customer_email_otps WHERE id = ?').run(otpRecord.id);
        sendJson(res, 502, {
          error: delivery.error || 'Could not send admin recovery OTP email right now.',
        });
        return true;
      }

      const maskedEmail = maskEmailAddress(ownerEmail);
      sendJson(res, 200, {
        sent: true,
        maskedEmail,
        cooldownSeconds: Math.round(OTP_RESEND_COOLDOWN_MS / 1000),
        expiresInMinutes: Math.round(OTP_TTL_MS / 60000),
        message: `A 6-digit admin recovery code has been sent directly to the owner email (${maskedEmail}).`,
      });
      return true;
    }

    if (pathname === '/api/admin/forgot-password/verify' && method === 'POST') {
      if (!isSameOriginRequest(req)) {
        sendJson(res, 403, { error: 'Forbidden cross-origin request.' });
        return true;
      }
      const ip = getClientIp(req);
      const rate = checkRateLimit(
        customerAuthAttempts,
        `admin_otp_verify:${ip}`,
        CUSTOMER_AUTH_MAX_ATTEMPTS,
        CUSTOMER_AUTH_WINDOW_MS
      );
      if (!rate.allowed) {
        sendJson(
          res,
          429,
          { error: `Too many verification attempts. Try again in ${Math.ceil(rate.retrySec / 60)} minute(s).` },
          { 'Retry-After': String(rate.retrySec) }
        );
        return true;
      }

      const ownerEmail = resolveAdminOwnerEmail();
      if (!ownerEmail) {
        sendJson(res, 503, { error: 'Owner email is not configured on the server.' });
        return true;
      }

      const body = await readJsonBody(req);
      const otpCheck = verifyAndConsumeEmailOtp(ownerEmail, 'admin_reset_password', body.otpCode);
      if (!otpCheck.ok) {
        sendJson(res, otpCheck.status, { error: otpCheck.error });
        return true;
      }

      const resetToken = issueAdminResetToken('admin', ownerEmail);
      sendJson(res, 200, {
        verified: true,
        resetToken,
        expiresInMinutes: Math.round(PASSWORD_RESET_TOKEN_TTL_MS / 60000),
        message: 'Owner OTP verified! Set your new Admin Console password below.',
      });
      return true;
    }

    if (pathname === '/api/admin/forgot-password/reset' && method === 'POST') {
      if (!isSameOriginRequest(req)) {
        sendJson(res, 403, { error: 'Forbidden cross-origin request.' });
        return true;
      }
      const ip = getClientIp(req);
      const rate = checkRateLimit(
        customerAuthAttempts,
        `admin_pw_reset:${ip}`,
        CUSTOMER_AUTH_MAX_ATTEMPTS,
        CUSTOMER_AUTH_WINDOW_MS
      );
      if (!rate.allowed) {
        sendJson(
          res,
          429,
          { error: `Too many password reset attempts. Try again in ${Math.ceil(rate.retrySec / 60)} minute(s).` },
          { 'Retry-After': String(rate.retrySec) }
        );
        return true;
      }

      const body = await readJsonBody(req);
      const newPassword = String(body.newPassword || '');
      if (!isStrongPassword(newPassword)) {
        sendJson(res, 400, { error: PASSWORD_POLICY_ERROR });
        return true;
      }

      const tokenInfo = consumeAdminResetToken(body.resetToken);
      if (!tokenInfo) {
        sendJson(res, 400, {
          error: 'Your admin reset session expired or is invalid. Please request a new OTP code.',
        });
        return true;
      }

      const adminRow = db
        .prepare('SELECT id, username FROM admin_users WHERE username = ?')
        .get(tokenInfo.username) as { id: number; username: string } | undefined;

      if (!adminRow) {
        sendJson(res, 404, { error: 'Admin account not found.' });
        return true;
      }

      const { salt, hash } = hashPassword(newPassword);
      db.prepare('UPDATE admin_users SET password_salt = ?, password_hash = ? WHERE id = ?').run(
        salt,
        hash,
        adminRow.id
      );
      // Revoke all existing admin sessions
      db.prepare('DELETE FROM admin_sessions WHERE user_id = ?').run(adminRow.id);
      logAudit(
        adminRow.username,
        'ADMIN_PASSWORD_RESET',
        'admin_users',
        adminRow.username,
        `Admin password reset via owner email OTP (${maskEmailAddress(tokenInfo.ownerEmail)})`
      );
      scheduleTursoSync(['admin_users', 'audit_logs']);

      void sendPasswordChangedEmail({
        to: tokenInfo.ownerEmail,
        recipientName: 'Admin Owner',
      }).catch(() => {});

      sendJson(res, 200, {
        success: true,
        message: 'Admin password updated successfully. You can now sign in with your new password.',
      });
      return true;
    }

    // ------------------------------------------
    // AUTH: POST /api/admin/login
    // ------------------------------------------
    if (pathname === '/api/admin/login' && method === 'POST') {
      if (!isSameOriginRequest(req)) {
        sendJson(res, 403, { error: 'Forbidden cross-origin request.' });
        return true;
      }

      const ip = getClientIp(req);
      const now = Date.now();
      const attempt = loginAttempts.get(ip);
      if (attempt && attempt.resetAt > now && attempt.count >= LOGIN_MAX_ATTEMPTS) {
        const retrySec = Math.max(1, Math.ceil((attempt.resetAt - now) / 1000));
        sendJson(
          res,
          429,
          { error: `Too many failed attempts. Try again in ${Math.ceil(retrySec / 60)} minute(s).` },
          { 'Retry-After': String(retrySec) }
        );
        return true;
      }

      const body = await readJsonBody(req);
      const username = String(body.username || '').trim().slice(0, 64);
      const password = String(body.password || '').slice(0, 128);

      const userRow = db
        .prepare(
          'SELECT id, username, password_salt, password_hash, role FROM admin_users WHERE username = ?'
        )
        .get(username) as
        | {
            id: number;
            username: string;
            password_salt: string;
            password_hash: string;
            role: string;
          }
        | undefined;

      // Constant-time password verification even if username does not exist
      const validPassword = userRow
        ? verifyPassword(password, userRow.password_salt, userRow.password_hash)
        : (verifyPassword(password, DUMMY_PASSWORD_SALT, DUMMY_PASSWORD_HASH), false);

      if (!userRow || !validPassword) {
        const currentCount = attempt && attempt.resetAt > now ? attempt.count + 1 : 1;
        loginAttempts.set(ip, { count: currentCount, resetAt: now + LOGIN_WINDOW_MS });
        logAudit(username || 'UNKNOWN', 'LOGIN_FAILED', 'admin_users', username || 'none', `Failed login from ${ip}`);
        sendJson(res, 401, { error: 'Invalid credentials.' });
        return true;
      }

      loginAttempts.delete(ip);
      const rawToken = randomBytes(32).toString('hex');
      const tokenHash = hashSha256(rawToken);
      const csrfToken = randomBytes(32).toString('hex');
      const uaHash = getUserAgentHash(req);
      const expiresAt = now + SESSION_TTL_MS;

      // Keep at most 3 concurrent sessions per admin user
      db.prepare(
        `DELETE FROM admin_sessions WHERE user_id = ? AND token NOT IN (
          SELECT token FROM admin_sessions WHERE user_id = ? ORDER BY created_at DESC LIMIT 2
        )`
      ).run(userRow.id, userRow.id);

      db.prepare(
        'INSERT INTO admin_sessions (token, user_id, username, expires_at, ip_address, csrf_token, user_agent_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(tokenHash, userRow.id, userRow.username, expiresAt, ip, csrfToken, uaHash, new Date().toISOString());

      logAudit(userRow.username, 'LOGIN_SUCCESS', 'admin_sessions', tokenHash.slice(0, 8), 'Admin session started');

      const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
      sendJson(
        res,
        200,
        {
          authenticated: true,
          csrfToken,
          user: { username: userRow.username, role: userRow.role },
          expiresAt,
        },
        {
          'Set-Cookie': buildAdminSessionCookie(req, rawToken, maxAgeSec),
        }
      );
      return true;
    }

    // ------------------------------------------
    // AUTH: POST /api/admin/logout
    // ------------------------------------------
    if (pathname === '/api/admin/logout' && method === 'POST') {
      if (!isSameOriginRequest(req)) {
        sendJson(res, 403, { error: 'Forbidden cross-origin request.' });
        return true;
      }
      const session = getSessionFromRequest(req);
      if (session) {
        db.prepare('DELETE FROM admin_sessions WHERE token = ?').run(session.token);
        logAudit(session.username, 'LOGOUT', 'admin_sessions', session.token.slice(0, 8), 'Admin logged out');
      }
      sendJson(
        res,
        200,
        { ok: true },
        {
          'Set-Cookie': buildAdminSessionCookie(req, '', 0),
        }
      );
      return true;
    }

    // ------------------------------------------
    // AUTH: GET /api/admin/session
    // ------------------------------------------
    if (pathname === '/api/admin/session' && method === 'GET') {
      const session = getSessionFromRequest(req);
      if (!session) {
        sendJson(res, 401, { authenticated: false });
        return true;
      }
      sendJson(res, 200, {
        authenticated: true,
        csrfToken: session.csrf_token,
        user: { username: session.username, role: 'SUPER_ADMIN' },
      });
      return true;
    }

    // ------------------------------------------
    // CUSTOMER AUTH: GET /api/auth/config
    // ------------------------------------------
    if (pathname === '/api/auth/config' && method === 'GET') {
      const googleClientId = getGoogleClientId();
      const emailStatus = getEmailProviderStatus();
      sendJson(res, 200, {
        googleEnabled: Boolean(googleClientId),
        googleClientId: googleClientId || '',
        emailOtpEnabled: true,
        emailProviderConfigured: emailStatus.configured,
      });
      return true;
    }

    // ------------------------------------------
    // CUSTOMER AUTH: POST /api/auth/otp/request
    // ------------------------------------------
    if (pathname === '/api/auth/otp/request' && method === 'POST') {
      if (!isSameOriginRequest(req)) {
        sendJson(res, 403, { error: 'Forbidden cross-origin request.' });
        return true;
      }
      const ip = getClientIp(req);
      const rate = checkRateLimit(
        customerAuthAttempts,
        `otp_req:${ip}`,
        CUSTOMER_AUTH_MAX_ATTEMPTS,
        CUSTOMER_AUTH_WINDOW_MS
      );
      if (!rate.allowed) {
        sendJson(
          res,
          429,
          { error: `Too many OTP requests. Try again in ${Math.ceil(rate.retrySec / 60)} minute(s).` },
          { 'Retry-After': String(rate.retrySec) }
        );
        return true;
      }

      const body = await readJsonBody(req);
      const email = normalizeEmail(body.email);
      const rawPurpose = String(body.purpose || '').trim();
      const purpose: OtpEmailPurpose | null =
        rawPurpose === 'register' || rawPurpose === 'reset_password' ? rawPurpose : null;
      const fullName = sanitizePlainText(body.fullName, 100);

      if (!isValidEmail(email)) {
        sendJson(res, 400, { error: 'Please enter a valid email address.' });
        return true;
      }
      if (!purpose) {
        sendJson(res, 400, { error: 'Invalid OTP purpose.' });
        return true;
      }

      const cooldownSec = getOtpCooldownRemainingSec(email, purpose);
      if (cooldownSec > 0) {
        sendJson(
          res,
          429,
          {
            error: `Please wait ${cooldownSec}s before requesting another verification code.`,
            retryAfterSec: cooldownSec,
          },
          { 'Retry-After': String(cooldownSec) }
        );
        return true;
      }

      const existingUser = db
        .prepare('SELECT id, full_name FROM customer_users WHERE email = ?')
        .get(email) as { id: number; full_name: string } | undefined;

      if (purpose === 'register' && existingUser) {
        sendJson(res, 409, {
          error: 'An account with this email already exists. Please sign in or use Forgot Password.',
        });
        return true;
      }

      if (purpose === 'reset_password' && !existingUser) {
        sendJson(res, 404, {
          error:
            'No account found with this email address. Please check your email or create a new account.',
        });
        return true;
      }

      const otpRecord = createEmailOtpRecord(email, purpose, ip);
      const delivery = await sendOtpEmail({
        to: email,
        code: otpRecord.code,
        purpose,
        recipientName: purpose === 'reset_password' ? existingUser?.full_name : fullName,
        expiresInMinutes: Math.round(OTP_TTL_MS / 60000),
      });

      if (!delivery.delivered) {
        db.prepare('DELETE FROM customer_email_otps WHERE id = ?').run(otpRecord.id);
        sendJson(res, 502, {
          error:
            delivery.error ||
            'Could not send verification email right now. Please check email server settings and try again.',
        });
        return true;
      }

      sendJson(res, 200, {
        sent: true,
        expiresInMinutes: Math.round(OTP_TTL_MS / 60000),
        cooldownSeconds: Math.round(OTP_RESEND_COOLDOWN_MS / 1000),
        devConsoleFallback: delivery.provider === 'dev_console',
        message:
          delivery.provider === 'dev_console'
            ? 'Dev mode: Email provider not configured in .env yet — check the server terminal for your 6-digit code.'
            : purpose === 'register'
              ? 'A 6-digit verification code has been sent to your email.'
              : 'A 6-digit password reset code has been sent to your email.',
      });
      return true;
    }

    // ------------------------------------------
    // CUSTOMER AUTH: POST /api/auth/otp/verify
    // ------------------------------------------
    if (pathname === '/api/auth/otp/verify' && method === 'POST') {
      if (!isSameOriginRequest(req)) {
        sendJson(res, 403, { error: 'Forbidden cross-origin request.' });
        return true;
      }
      const ip = getClientIp(req);
      const rate = checkRateLimit(
        customerAuthAttempts,
        `otp_verify:${ip}`,
        CUSTOMER_AUTH_MAX_ATTEMPTS,
        CUSTOMER_AUTH_WINDOW_MS
      );
      if (!rate.allowed) {
        sendJson(
          res,
          429,
          { error: `Too many verification attempts. Try again in ${Math.ceil(rate.retrySec / 60)} minute(s).` },
          { 'Retry-After': String(rate.retrySec) }
        );
        return true;
      }

      const body = await readJsonBody(req);
      const email = normalizeEmail(body.email);
      const rawPurpose = String(body.purpose || 'reset_password').trim();
      const purpose: OtpEmailPurpose | null =
        rawPurpose === 'reset_password' || rawPurpose === 'register' ? rawPurpose : null;

      if (!isValidEmail(email)) {
        sendJson(res, 400, { error: 'Please enter a valid email address.' });
        return true;
      }
      if (!purpose) {
        sendJson(res, 400, { error: 'Invalid OTP purpose.' });
        return true;
      }

      const otpCheck = verifyAndConsumeEmailOtp(email, purpose, body.otpCode);
      if (!otpCheck.ok) {
        sendJson(res, otpCheck.status, { error: otpCheck.error });
        return true;
      }

      if (purpose === 'reset_password') {
        const resetToken = issuePasswordResetToken(email);
        sendJson(res, 200, {
          verified: true,
          resetToken,
          expiresInMinutes: Math.round(PASSWORD_RESET_TOKEN_TTL_MS / 60000),
          message: 'Code verified! You can now set your new password.',
        });
        return true;
      }

      sendJson(res, 200, { verified: true });
      return true;
    }

    // ------------------------------------------
    // CUSTOMER AUTH: POST /api/auth/password-reset
    // ------------------------------------------
    if (pathname === '/api/auth/password-reset' && method === 'POST') {
      if (!isSameOriginRequest(req)) {
        sendJson(res, 403, { error: 'Forbidden cross-origin request.' });
        return true;
      }
      const ip = getClientIp(req);
      const rate = checkRateLimit(
        customerAuthAttempts,
        `pw_reset:${ip}`,
        CUSTOMER_AUTH_MAX_ATTEMPTS,
        CUSTOMER_AUTH_WINDOW_MS
      );
      if (!rate.allowed) {
        sendJson(
          res,
          429,
          { error: `Too many password reset attempts. Try again in ${Math.ceil(rate.retrySec / 60)} minute(s).` },
          { 'Retry-After': String(rate.retrySec) }
        );
        return true;
      }

      const body = await readJsonBody(req);
      const email = normalizeEmail(body.email);
      const newPassword = String(body.newPassword || '');

      if (!isValidEmail(email)) {
        sendJson(res, 400, { error: 'Please enter a valid email address.' });
        return true;
      }
      if (!isStrongPassword(newPassword)) {
        sendJson(res, 400, { error: PASSWORD_POLICY_ERROR });
        return true;
      }

      // Accept either verified resetToken from Step 2 (/api/auth/otp/verify) or direct otpCode
      if (body.resetToken) {
        if (!consumePasswordResetToken(email, body.resetToken)) {
          sendJson(res, 400, {
            error: 'Your password reset session expired or is invalid. Please request a new OTP code.',
          });
          return true;
        }
      } else {
        const otpCheck = verifyAndConsumeEmailOtp(email, 'reset_password', body.otpCode);
        if (!otpCheck.ok) {
          sendJson(res, otpCheck.status, { error: otpCheck.error });
          return true;
        }
      }

      const existingUser = db
        .prepare('SELECT id, full_name FROM customer_users WHERE email = ?')
        .get(email) as { id: number; full_name: string } | undefined;

      if (!existingUser) {
        sendJson(res, 404, { error: 'Account not found for this email address.' });
        return true;
      }

      const { salt, hash } = hashPassword(newPassword);
      const nowIso = new Date().toISOString();
      db.prepare(
        `UPDATE customer_users
         SET password_salt = ?, password_hash = ?, updated_at = ?
         WHERE id = ?`
      ).run(salt, hash, nowIso, existingUser.id);

      // Revoke all existing sessions for security after password reset
      db.prepare('DELETE FROM customer_sessions WHERE user_id = ?').run(existingUser.id);

      scheduleTursoSync(['customer_users']);

      // Fire-and-forget security confirmation email
      void sendPasswordChangedEmail({
        to: email,
        recipientName: existingUser.full_name || undefined,
      }).catch(() => {});

      sendJson(res, 200, {
        success: true,
        message: 'Your password has been updated. You can now sign in with your new password.',
      });
      return true;
    }

    // ------------------------------------------
    // CUSTOMER AUTH: POST /api/auth/google
    // ------------------------------------------
    if (pathname === '/api/auth/google' && method === 'POST') {
      if (!isSameOriginRequest(req)) {
        sendJson(res, 403, { error: 'Forbidden cross-origin request.' });
        return true;
      }
      const googleClientId = getGoogleClientId();
      if (!googleClientId) {
        sendJson(res, 503, { error: 'Google Sign-In is not configured on this server yet.' });
        return true;
      }

      const ip = getClientIp(req);
      const rate = checkRateLimit(customerAuthAttempts, `google:${ip}`, CUSTOMER_AUTH_MAX_ATTEMPTS, CUSTOMER_AUTH_WINDOW_MS);
      if (!rate.allowed) {
        sendJson(
          res,
          429,
          { error: `Too many sign-in attempts. Try again in ${Math.ceil(rate.retrySec / 60)} minute(s).` },
          { 'Retry-After': String(rate.retrySec) }
        );
        return true;
      }

      const body = await readJsonBody(req);
      const credential = String(body.credential || '').trim();
      if (!credential || credential.length > 8192) {
        sendJson(res, 400, { error: 'Missing or invalid Google credential.' });
        return true;
      }

      let googleIdentity: { sub: string; email: string; name: string };
      try {
        googleIdentity = await verifyGoogleIdToken(credential, googleClientId);
      } catch (verifyErr) {
        const msg = verifyErr instanceof Error ? verifyErr.message : 'Google sign-in verification failed.';
        sendJson(res, 401, { error: msg });
        return true;
      }

      const nowIso = new Date().toISOString();
      let existingUser = db
        .prepare('SELECT id, email, full_name, google_sub FROM customer_users WHERE google_sub = ?')
        .get(googleIdentity.sub) as
        | { id: number; email: string; full_name: string; google_sub: string }
        | undefined;

      if (!existingUser) {
        existingUser = db
          .prepare('SELECT id, email, full_name, google_sub FROM customer_users WHERE email = ?')
          .get(googleIdentity.email) as
          | { id: number; email: string; full_name: string; google_sub: string }
          | undefined;
      }

      let userId: number;
      if (existingUser) {
        userId = existingUser.id;
        const nextName = existingUser.full_name || googleIdentity.name;
        db.prepare(
          'UPDATE customer_users SET google_sub = ?, full_name = ?, last_login_at = ?, updated_at = ? WHERE id = ?'
        ).run(googleIdentity.sub, nextName, nowIso, nowIso, userId);
      } else {
        const suppliedPassword = String(body.password || '');
        const skipPassword = Boolean(body.skipPassword);
        if (!suppliedPassword && !skipPassword) {
          sendJson(res, 200, {
            authenticated: false,
            needsPasswordSetup: true,
            pendingGoogleProfile: {
              email: googleIdentity.email,
              name: googleIdentity.name,
            },
          });
          return true;
        }
        if (suppliedPassword && !isStrongPassword(suppliedPassword)) {
          sendJson(res, 400, { error: PASSWORD_POLICY_ERROR });
          return true;
        }
        const secretToHash = suppliedPassword || randomBytes(48).toString('hex');
        const { salt, hash } = hashPassword(secretToHash);
        const suppliedPhone = sanitizePlainText(body.phone, 40);
        const suppliedFullName = sanitizePlainText(body.fullName, 100) || googleIdentity.name;
        const insertRes = db
          .prepare(
            `INSERT INTO customer_users (
              email, password_salt, password_hash, auth_provider, google_sub, full_name, phone, location, preferred_payment, notes, created_at, updated_at, last_login_at
            ) VALUES (?, ?, ?, 'google', ?, ?, ?, '', 'financing', '', ?, ?, ?)`
          )
          .run(
            googleIdentity.email,
            salt,
            hash,
            googleIdentity.sub,
            suppliedFullName,
            suppliedPhone,
            nowIso,
            nowIso,
            nowIso
          );
        userId = Number(insertRes.lastInsertRowid);
      }

      const mergedTables = mergeGuestDataIntoAccount(userId, {
        favoriteIds: body.guestFavoriteIds,
        recentSearches: body.guestRecentSearches,
        buyerProfile: body.guestBuyerProfile,
        guestId: body.guestId,
      });

      const rawToken = randomBytes(32).toString('hex');
      const tokenHash = hashSha256(rawToken);
      const csrfToken = randomBytes(32).toString('hex');
      const uaHash = getUserAgentHash(req);
      const expiresAt = Date.now() + CUSTOMER_SESSION_TTL_MS;

      db.prepare(
        `DELETE FROM customer_sessions WHERE user_id = ? AND token NOT IN (
          SELECT token FROM customer_sessions WHERE user_id = ? ORDER BY created_at DESC LIMIT 4
        )`
      ).run(userId, userId);

      db.prepare(
        'INSERT INTO customer_sessions (token, user_id, email, expires_at, ip_address, csrf_token, user_agent_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(tokenHash, userId, googleIdentity.email, expiresAt, ip, csrfToken, uaHash, nowIso);

      const syncSet = new Set<'customer_users' | 'user_favorites' | 'user_search_history'>([
        'customer_users',
        ...mergedTables,
      ]);
      scheduleTursoSync(Array.from(syncSet));

      const bundle = loadCustomerBundle(userId);
      const maxAgeSec = Math.floor(CUSTOMER_SESSION_TTL_MS / 1000);
      sendJson(
        res,
        200,
        {
          authenticated: true,
          csrfToken,
          ...bundle,
        },
        {
          'Set-Cookie': buildCustomerSessionCookie(req, rawToken, maxAgeSec),
        }
      );
      return true;
    }

    // ------------------------------------------
    // CUSTOMER ACCOUNT DELETION: DELETE /api/user/account
    // ------------------------------------------
    if (pathname === '/api/user/account' && method === 'DELETE') {
      const session = requireCustomerSession(req, res, true);
      if (!session) return true;

      db.exec('BEGIN');
      try {
        db.prepare('DELETE FROM customer_sessions WHERE user_id = ?').run(session.user_id);
        db.prepare('DELETE FROM user_favorites WHERE user_id = ?').run(session.user_id);
        db.prepare('DELETE FROM user_search_history WHERE user_id = ?').run(session.user_id);
        db.prepare('DELETE FROM user_saved_searches WHERE user_id = ?').run(session.user_id);
        db.prepare('DELETE FROM customer_users WHERE id = ?').run(session.user_id);
        db.exec('COMMIT');
      } catch (txErr) {
        db.exec('ROLLBACK');
        throw txErr;
      }

      scheduleTursoSync([
        'customer_users',
        'user_favorites',
        'user_search_history',
        'user_saved_searches',
      ]);

      sendJson(
        res,
        200,
        { ok: true },
        {
          'Set-Cookie': buildCustomerSessionCookie(req, '', 0),
        }
      );
      return true;
    }

    // ------------------------------------------
    // CUSTOMER AUTH: POST /api/auth/register
    // ------------------------------------------
    if (pathname === '/api/auth/register' && method === 'POST') {
      if (!isSameOriginRequest(req)) {
        sendJson(res, 403, { error: 'Forbidden cross-origin request.' });
        return true;
      }
      const ip = getClientIp(req);
      const rate = checkRateLimit(customerAuthAttempts, `reg:${ip}`, CUSTOMER_AUTH_MAX_ATTEMPTS, CUSTOMER_AUTH_WINDOW_MS);
      if (!rate.allowed) {
        sendJson(
          res,
          429,
          { error: `Too many registration attempts. Try again in ${Math.ceil(rate.retrySec / 60)} minute(s).` },
          { 'Retry-After': String(rate.retrySec) }
        );
        return true;
      }

      const body = await readJsonBody(req);
      const email = normalizeEmail(body.email);
      const password = String(body.password || '');
      const fullName = sanitizePlainText(body.fullName, 100);
      const phone = sanitizePlainText(body.phone, 40);

      if (!isValidEmail(email)) {
        sendJson(res, 400, { error: 'Please enter a valid email address.' });
        return true;
      }
      if (!isStrongPassword(password)) {
        sendJson(res, 400, { error: PASSWORD_POLICY_ERROR });
        return true;
      }

      const existing = db.prepare('SELECT id FROM customer_users WHERE email = ?').get(email);
      if (existing) {
        sendJson(res, 409, { error: 'An account with this email already exists. Please sign in.' });
        return true;
      }

      // Require real email ownership verification via 6-digit OTP
      const otpCheck = verifyAndConsumeEmailOtp(email, 'register', body.otpCode);
      if (!otpCheck.ok) {
        sendJson(res, otpCheck.status, { error: otpCheck.error });
        return true;
      }

      const { salt, hash } = hashPassword(password);
      const nowIso = new Date().toISOString();
      const insertRes = db
        .prepare(
          `INSERT INTO customer_users (
            email, password_salt, password_hash, auth_provider, full_name, phone, location, preferred_payment, notes, created_at, updated_at, last_login_at
          ) VALUES (?, ?, ?, 'local', ?, ?, '', 'financing', '', ?, ?, ?)`
        )
        .run(email, salt, hash, fullName, phone, nowIso, nowIso, nowIso);

      const userId = Number(insertRes.lastInsertRowid);
      const mergedTables = mergeGuestDataIntoAccount(userId, {
        favoriteIds: body.guestFavoriteIds,
        recentSearches: body.guestRecentSearches,
        buyerProfile: body.guestBuyerProfile,
        guestId: body.guestId,
      });

      const rawToken = randomBytes(32).toString('hex');
      const tokenHash = hashSha256(rawToken);
      const csrfToken = randomBytes(32).toString('hex');
      const uaHash = getUserAgentHash(req);
      const expiresAt = Date.now() + CUSTOMER_SESSION_TTL_MS;

      db.prepare(
        'INSERT INTO customer_sessions (token, user_id, email, expires_at, ip_address, csrf_token, user_agent_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(tokenHash, userId, email, expiresAt, ip, csrfToken, uaHash, nowIso);

      const syncSet = new Set<
        'customer_users' | 'user_favorites' | 'user_search_history'
      >(['customer_users', ...mergedTables]);
      scheduleTursoSync(Array.from(syncSet));

      const bundle = loadCustomerBundle(userId);
      const maxAgeSec = Math.floor(CUSTOMER_SESSION_TTL_MS / 1000);
      sendJson(
        res,
        201,
        {
          authenticated: true,
          csrfToken,
          ...bundle,
        },
        {
          'Set-Cookie': buildCustomerSessionCookie(req, rawToken, maxAgeSec),
        }
      );
      return true;
    }

    // ------------------------------------------
    // CUSTOMER AUTH: POST /api/auth/login
    // ------------------------------------------
    if (pathname === '/api/auth/login' && method === 'POST') {
      if (!isSameOriginRequest(req)) {
        sendJson(res, 403, { error: 'Forbidden cross-origin request.' });
        return true;
      }
      const ip = getClientIp(req);
      const rate = checkRateLimit(customerAuthAttempts, `login:${ip}`, CUSTOMER_AUTH_MAX_ATTEMPTS, CUSTOMER_AUTH_WINDOW_MS);
      if (!rate.allowed) {
        sendJson(
          res,
          429,
          { error: `Too many sign-in attempts. Try again in ${Math.ceil(rate.retrySec / 60)} minute(s).` },
          { 'Retry-After': String(rate.retrySec) }
        );
        return true;
      }

      const body = await readJsonBody(req);
      const email = normalizeEmail(body.email);
      const password = String(body.password || '').slice(0, 128);

      const userRow = db
        .prepare('SELECT id, email, password_salt, password_hash FROM customer_users WHERE email = ?')
        .get(email) as
        | { id: number; email: string; password_salt: string; password_hash: string }
        | undefined;

      // Constant-time password verification even if email does not exist
      const validPassword = userRow
        ? verifyPassword(password, userRow.password_salt, userRow.password_hash)
        : (verifyPassword(password, DUMMY_PASSWORD_SALT, DUMMY_PASSWORD_HASH), false);

      if (!userRow || !validPassword) {
        sendJson(res, 401, { error: 'Invalid email or password.' });
        return true;
      }

      customerAuthAttempts.delete(`login:${ip}`);
      const nowIso = new Date().toISOString();
      db.prepare('UPDATE customer_users SET last_login_at = ? WHERE id = ?').run(nowIso, userRow.id);

      const mergedTables = mergeGuestDataIntoAccount(userRow.id, {
        favoriteIds: body.guestFavoriteIds,
        recentSearches: body.guestRecentSearches,
        buyerProfile: body.guestBuyerProfile,
        guestId: body.guestId,
      });

      const rawToken = randomBytes(32).toString('hex');
      const tokenHash = hashSha256(rawToken);
      const csrfToken = randomBytes(32).toString('hex');
      const uaHash = getUserAgentHash(req);
      const expiresAt = Date.now() + CUSTOMER_SESSION_TTL_MS;

      // Keep at most 5 concurrent sessions per customer
      db.prepare(
        `DELETE FROM customer_sessions WHERE user_id = ? AND token NOT IN (
          SELECT token FROM customer_sessions WHERE user_id = ? ORDER BY created_at DESC LIMIT 4
        )`
      ).run(userRow.id, userRow.id);

      db.prepare(
        'INSERT INTO customer_sessions (token, user_id, email, expires_at, ip_address, csrf_token, user_agent_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(tokenHash, userRow.id, userRow.email, expiresAt, ip, csrfToken, uaHash, nowIso);

      const syncSet = new Set<
        'customer_users' | 'user_favorites' | 'user_search_history'
      >(['customer_users', ...mergedTables]);
      scheduleTursoSync(Array.from(syncSet));

      const bundle = loadCustomerBundle(userRow.id);
      const maxAgeSec = Math.floor(CUSTOMER_SESSION_TTL_MS / 1000);
      sendJson(
        res,
        200,
        {
          authenticated: true,
          csrfToken,
          ...bundle,
        },
        {
          'Set-Cookie': buildCustomerSessionCookie(req, rawToken, maxAgeSec),
        }
      );
      return true;
    }

    // ------------------------------------------
    // CUSTOMER AUTH: POST /api/auth/logout
    // ------------------------------------------
    if (pathname === '/api/auth/logout' && method === 'POST') {
      if (!isSameOriginRequest(req)) {
        sendJson(res, 403, { error: 'Forbidden cross-origin request.' });
        return true;
      }
      const session = getCustomerSessionFromRequest(req);
      if (session) {
        db.prepare('DELETE FROM customer_sessions WHERE token = ?').run(session.token);
      }
      sendJson(
        res,
        200,
        { ok: true },
        {
          'Set-Cookie': buildCustomerSessionCookie(req, '', 0),
        }
      );
      return true;
    }

    // ------------------------------------------
    // CUSTOMER AUTH: GET /api/auth/me
    // ------------------------------------------
    if (pathname === '/api/auth/me' && method === 'GET') {
      const session = getCustomerSessionFromRequest(req);
      if (!session) {
        sendJson(res, 200, { authenticated: false });
        return true;
      }
      const bundle = loadCustomerBundle(session.user_id);
      if (!bundle) {
        sendJson(res, 200, { authenticated: false });
        return true;
      }
      sendJson(res, 200, {
        authenticated: true,
        csrfToken: session.csrf_token,
        ...bundle,
      });
      return true;
    }

    // ------------------------------------------
    // CUSTOMER PROFILE: PUT /api/user/profile
    // ------------------------------------------
    if (pathname === '/api/user/profile' && method === 'PUT') {
      const session = requireCustomerSession(req, res, true);
      if (!session) return true;

      const body = await readJsonBody(req);
      const fullName = sanitizePlainText(body.fullName, 100);
      const phone = sanitizePlainText(body.phone, 40);
      const location = sanitizePlainText(body.location, 120);
      const rawPay = String(body.preferredPayment || 'financing');
      const preferredPayment =
        rawPay === 'cash' || rawPay === 'installment' || rawPay === 'financing'
          ? rawPay
          : 'financing';
      const notes = sanitizePlainText(body.notes, 400);
      const nowIso = new Date().toISOString();

      db.prepare(
        'UPDATE customer_users SET full_name = ?, phone = ?, location = ?, preferred_payment = ?, notes = ?, updated_at = ? WHERE id = ?'
      ).run(fullName, phone, location, preferredPayment, notes, nowIso, session.user_id);

      scheduleTursoSync(['customer_users']);
      const bundle = loadCustomerBundle(session.user_id);
      sendJson(res, 200, { ok: true, user: bundle?.user });
      return true;
    }

    // ------------------------------------------
    // CUSTOMER BOOKING HISTORY: GET/POST /api/user/bookings & PATCH /api/user/bookings/:id
    // ------------------------------------------
    if (pathname === '/api/user/bookings' && method === 'GET') {
      const session = requireCustomerSession(req, res, false);
      if (!session) return true;
      const rows = db
        .prepare('SELECT * FROM user_bookings WHERE user_id = ? ORDER BY created_at DESC')
        .all(session.user_id) as Array<Record<string, unknown>>;
      const bookings = rows.map((r) => ({
        id: String(r.id),
        referenceCode: String(r.reference_code || ''),
        vehicleId: String(r.vehicle_id || ''),
        vehicleName: String(r.vehicle_name || 'Showroom Visit'),
        vehicleImage: String(r.vehicle_image || ''),
        branch: String(r.branch || 'Toril, Davao City'),
        preferredDate: String(r.preferred_date || ''),
        preferredTime: String(r.preferred_time || ''),
        purpose: String(r.purpose || 'Unit Viewing & Inspection'),
        notes: String(r.notes || ''),
        status: String(r.status || 'CONFIRMED'),
        createdAt: String(r.created_at || ''),
      }));
      sendJson(res, 200, { bookings });
      return true;
    }

    if (pathname === '/api/user/bookings' && method === 'POST') {
      const session = requireCustomerSession(req, res, true);
      if (!session) return true;
      const body = await readJsonBody(req);
      const id = `bk-${Date.now()}-${randomBytes(3).toString('hex')}`;
      const referenceCode = `JMC-BK-${String(Date.now()).slice(-6)}`;
      const vehicleId = sanitizePlainText(body.vehicleId, 80);
      const vehicleName = sanitizePlainText(body.vehicleName, 120) || 'General Showroom Visit';
      const vehicleImage = String(body.vehicleImage || '').trim().slice(0, 400);
      const branch = sanitizePlainText(body.branch, 120) || 'Toril, Davao City';
      const preferredDate = sanitizePlainText(body.preferredDate, 40);
      const preferredTime =
        sanitizePlainText(body.preferredTime, 60) || 'Morning (9:00 AM - 12:00 PM)';
      const purpose = sanitizePlainText(body.purpose, 80) || 'Unit Viewing & Inspection';
      const notes = sanitizePlainText(body.notes, 400);
      const nowIso = new Date().toISOString();

      if (!preferredDate) {
        sendJson(res, 400, { error: 'Please choose a preferred visit date.' });
        return true;
      }

      db.prepare(
        `INSERT INTO user_bookings (
          id, user_id, reference_code, vehicle_id, vehicle_name, vehicle_image,
          branch, preferred_date, preferred_time, purpose, notes, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'CONFIRMED', ?)`
      ).run(
        id,
        session.user_id,
        referenceCode,
        vehicleId,
        vehicleName,
        vehicleImage,
        branch,
        preferredDate,
        preferredTime,
        purpose,
        notes,
        nowIso
      );

      sendJson(res, 201, {
        booking: {
          id,
          referenceCode,
          vehicleId,
          vehicleName,
          vehicleImage,
          branch,
          preferredDate,
          preferredTime,
          purpose,
          notes,
          status: 'CONFIRMED',
          createdAt: nowIso,
        },
      });
      return true;
    }

    if (pathname.startsWith('/api/user/bookings/') && method === 'PATCH') {
      const session = requireCustomerSession(req, res, true);
      if (!session) return true;
      const bookingId = decodeURIComponent(pathname.slice('/api/user/bookings/'.length));
      const body = await readJsonBody(req);
      const nextStatus = String(body.status || 'CANCELLED').toUpperCase();
      if (!['CONFIRMED', 'PENDING', 'CANCELLED', 'COMPLETED'].includes(nextStatus)) {
        sendJson(res, 400, { error: 'Invalid booking status.' });
        return true;
      }
      db.prepare('UPDATE user_bookings SET status = ? WHERE id = ? AND user_id = ?').run(
        nextStatus,
        bookingId,
        session.user_id
      );
      sendJson(res, 200, { ok: true, id: bookingId, status: nextStatus });
      return true;
    }

    // ------------------------------------------
    // CUSTOMER REVIEW HISTORY: GET/POST /api/user/reviews & DELETE /api/user/reviews/:id
    // ------------------------------------------
    if (pathname === '/api/user/reviews' && method === 'GET') {
      const session = requireCustomerSession(req, res, false);
      if (!session) return true;
      const rows = db
        .prepare('SELECT * FROM user_reviews WHERE user_id = ? ORDER BY created_at DESC')
        .all(session.user_id) as Array<Record<string, unknown>>;
      const reviews = rows.map((r) => ({
        id: String(r.id),
        reviewerName: String(r.reviewer_name || ''),
        vehicleId: String(r.vehicle_id || ''),
        vehicleName: String(r.vehicle_name || ''),
        rating: Number(r.rating || 5),
        headline: String(r.headline || ''),
        comment: String(r.comment || ''),
        createdAt: String(r.created_at || ''),
      }));
      sendJson(res, 200, { reviews });
      return true;
    }

    if (pathname === '/api/user/reviews' && method === 'POST') {
      const session = requireCustomerSession(req, res, true);
      if (!session) return true;
      const body = await readJsonBody(req);
      const id = sanitizePlainText(body.id, 80) || `rev-${Date.now()}-${randomBytes(3).toString('hex')}`;
      const reviewerName = sanitizePlainText(body.reviewerName, 100) || session.email;
      const vehicleId = sanitizePlainText(body.vehicleId, 80);
      const vehicleName = sanitizePlainText(body.vehicleName, 120) || 'JMC CarMoto Unit';
      const rating = Math.max(1, Math.min(5, Math.round(Number(body.rating || 5))));
      const headline = sanitizePlainText(body.headline, 140) || 'Verified Buyer Review';
      const comment = sanitizePlainText(body.comment, 1000);
      const nowIso = new Date().toISOString();

      db.prepare(
        `INSERT OR REPLACE INTO user_reviews (
          id, user_id, reviewer_name, vehicle_id, vehicle_name, rating, headline, comment, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(id, session.user_id, reviewerName, vehicleId, vehicleName, rating, headline, comment, nowIso);

      sendJson(res, 201, {
        review: {
          id,
          reviewerName,
          vehicleId,
          vehicleName,
          rating,
          headline,
          comment,
          createdAt: nowIso,
        },
      });
      return true;
    }

    if (pathname.startsWith('/api/user/reviews/') && method === 'DELETE') {
      const session = requireCustomerSession(req, res, true);
      if (!session) return true;
      const reviewId = decodeURIComponent(pathname.slice('/api/user/reviews/'.length));
      db.prepare('DELETE FROM user_reviews WHERE id = ? AND user_id = ?').run(
        reviewId,
        session.user_id
      );
      sendJson(res, 200, { ok: true, id: reviewId });
      return true;
    }

    // ------------------------------------------
    // CUSTOMER FAVORITES: PUT/DELETE /api/user/favorites/:productId & DELETE /api/user/favorites
    // ------------------------------------------
    if (pathname === '/api/user/favorites' && method === 'DELETE') {
      const session = requireCustomerSession(req, res, true);
      if (!session) return true;
      db.prepare('DELETE FROM user_favorites WHERE user_id = ?').run(session.user_id);
      scheduleTursoSync(['user_favorites']);
      sendJson(res, 200, { ok: true, favorites: [] });
      return true;
    }

    if (pathname.startsWith('/api/user/favorites/') && (method === 'PUT' || method === 'DELETE')) {
      const session = requireCustomerSession(req, res, true);
      if (!session) return true;
      const productId = decodeURIComponent(pathname.slice('/api/user/favorites/'.length)).trim().slice(0, 120);
      if (!productId) {
        sendJson(res, 400, { error: 'Invalid product ID.' });
        return true;
      }

      if (method === 'PUT') {
        const exists = db.prepare('SELECT id FROM products WHERE id = ?').get(productId);
        if (!exists) {
          sendJson(res, 404, { error: 'Product not found.' });
          return true;
        }
        db.prepare(
          'INSERT OR IGNORE INTO user_favorites (user_id, product_id, created_at) VALUES (?, ?, ?)'
        ).run(session.user_id, productId, new Date().toISOString());
      } else {
        db.prepare('DELETE FROM user_favorites WHERE user_id = ? AND product_id = ?').run(
          session.user_id,
          productId
        );
      }
      scheduleTursoSync(['user_favorites']);
      const favRows = db
        .prepare('SELECT product_id FROM user_favorites WHERE user_id = ? ORDER BY created_at DESC')
        .all(session.user_id) as Array<{ product_id: string }>;
      sendJson(res, 200, {
        ok: true,
        favorites: favRows.map((r) => String(r.product_id)),
        productId,
        favoriteCount: getSingleProductTotalHearts(productId),
      });
      return true;
    }

    // ------------------------------------------
    // GUEST (NON-LOGGED-IN) FAVORITES:
    // PUT/DELETE /api/guest/favorites/:productId, DELETE /api/guest/favorites, POST /api/guest/favorites/sync
    // ------------------------------------------
    if (pathname === '/api/guest/favorites/sync' && method === 'POST') {
      if (!isSameOriginRequest(req)) {
        sendJson(res, 403, { error: 'Forbidden cross-origin request.' });
        return true;
      }
      const body = await readJsonBody(req);
      const guestId = normalizeGuestId(body.guestId || req.headers['x-guest-id']);
      if (!guestId) {
        sendJson(res, 400, { error: 'Invalid guest identifier.' });
        return true;
      }
      const rawIds = Array.isArray(body.favoriteIds) ? body.favoriteIds : [];
      const uniqueIds = Array.from(
        new Set(
          rawIds
            .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
            .map((id) => id.trim().slice(0, 120))
        )
      ).slice(0, 50);
      const nowIso = new Date().toISOString();
      let inserted = 0;
      for (const productId of uniqueIds) {
        const exists = db.prepare('SELECT id FROM products WHERE id = ?').get(productId);
        if (exists) {
          const resIns = db
            .prepare(
              'INSERT OR IGNORE INTO guest_favorites (guest_id, product_id, created_at) VALUES (?, ?, ?)'
            )
            .run(guestId, productId, nowIso);
          if (Number(resIns.changes || 0) > 0) inserted++;
        }
      }
      if (inserted > 0) {
        scheduleTursoSync(['guest_favorites']);
      }
      sendJson(res, 200, { ok: true, synced: inserted });
      return true;
    }

    if (pathname === '/api/guest/favorites' && method === 'DELETE') {
      if (!isSameOriginRequest(req)) {
        sendJson(res, 403, { error: 'Forbidden cross-origin request.' });
        return true;
      }
      const guestId = normalizeGuestId(req.headers['x-guest-id']);
      if (!guestId) {
        sendJson(res, 400, { error: 'Invalid guest identifier.' });
        return true;
      }
      db.prepare('DELETE FROM guest_favorites WHERE guest_id = ?').run(guestId);
      scheduleTursoSync(['guest_favorites']);
      sendJson(res, 200, { ok: true });
      return true;
    }

    if (pathname.startsWith('/api/guest/favorites/') && (method === 'PUT' || method === 'DELETE')) {
      if (!isSameOriginRequest(req)) {
        sendJson(res, 403, { error: 'Forbidden cross-origin request.' });
        return true;
      }
      const guestId = normalizeGuestId(req.headers['x-guest-id']);
      const productId = decodeURIComponent(pathname.slice('/api/guest/favorites/'.length))
        .trim()
        .slice(0, 120);
      if (!guestId || !productId) {
        sendJson(res, 400, { error: 'Invalid guest or product ID.' });
        return true;
      }
      if (method === 'PUT') {
        const exists = db.prepare('SELECT id FROM products WHERE id = ?').get(productId);
        if (!exists) {
          sendJson(res, 404, { error: 'Product not found.' });
          return true;
        }
        db.prepare(
          'INSERT OR IGNORE INTO guest_favorites (guest_id, product_id, created_at) VALUES (?, ?, ?)'
        ).run(guestId, productId, new Date().toISOString());
      } else {
        db.prepare('DELETE FROM guest_favorites WHERE guest_id = ? AND product_id = ?').run(
          guestId,
          productId
        );
      }
      scheduleTursoSync(['guest_favorites']);
      sendJson(res, 200, {
        ok: true,
        productId,
        favoriteCount: getSingleProductTotalHearts(productId),
      });
      return true;
    }

    // ------------------------------------------
    // CUSTOMER SEARCH HISTORY: DELETE /api/user/search-history(/:id)
    // ------------------------------------------
    if (pathname === '/api/user/search-history' && method === 'DELETE') {
      const session = requireCustomerSession(req, res, true);
      if (!session) return true;
      db.prepare('DELETE FROM user_search_history WHERE user_id = ?').run(session.user_id);
      scheduleTursoSync(['user_search_history']);
      sendJson(res, 200, { ok: true, recentSearches: [] });
      return true;
    }

    if (pathname.startsWith('/api/user/search-history/') && method === 'DELETE') {
      const session = requireCustomerSession(req, res, true);
      if (!session) return true;
      const idNum = Number(pathname.slice('/api/user/search-history/'.length));
      if (!Number.isInteger(idNum) || idNum <= 0) {
        sendJson(res, 400, { error: 'Invalid search history ID.' });
        return true;
      }
      // Strictly scoped to session.user_id so users can never delete another user's history
      db.prepare('DELETE FROM user_search_history WHERE id = ? AND user_id = ?').run(
        idNum,
        session.user_id
      );
      scheduleTursoSync(['user_search_history']);
      const bundle = loadCustomerBundle(session.user_id);
      sendJson(res, 200, { ok: true, recentSearches: bundle?.recentSearches || [] });
      return true;
    }

    // ------------------------------------------
    // CUSTOMER SAVED SEARCHES: POST /api/user/saved-searches & DELETE /api/user/saved-searches/:id
    // ------------------------------------------
    if (pathname === '/api/user/saved-searches' && method === 'POST') {
      const session = requireCustomerSession(req, res, true);
      if (!session) return true;
      const body = await readJsonBody(req);
      const query = sanitizePlainText(body.query, 100);
      const categoryKey = sanitizePlainText(body.categoryKey || 'all', 40) || 'all';
      const brand = sanitizePlainText(body.brand || 'ALL', 60) || 'ALL';
      const transmission = sanitizePlainText(body.transmission || 'ALL', 40) || 'ALL';
      const label =
        sanitizePlainText(body.label, 80) ||
        [query, brand !== 'ALL' ? brand : '', categoryKey !== 'all' ? categoryKey : '']
          .filter(Boolean)
          .join(' • ') ||
        'Saved Search';

      if (!query && categoryKey === 'all' && brand === 'ALL' && transmission === 'ALL') {
        sendJson(res, 400, { error: 'Enter a search query or filter before saving.' });
        return true;
      }

      const id = `ss_${randomBytes(8).toString('hex')}`;
      const nowIso = new Date().toISOString();
      db.prepare(
        'INSERT INTO user_saved_searches (id, user_id, label, query, category_key, brand, transmission, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(id, session.user_id, label, query, categoryKey, brand, transmission, nowIso);

      scheduleTursoSync(['user_saved_searches']);
      const bundle = loadCustomerBundle(session.user_id);
      sendJson(res, 201, { ok: true, id, savedSearches: bundle?.savedSearches || [] });
      return true;
    }

    if (pathname.startsWith('/api/user/saved-searches/') && method === 'DELETE') {
      const session = requireCustomerSession(req, res, true);
      if (!session) return true;
      const id = decodeURIComponent(pathname.slice('/api/user/saved-searches/'.length)).trim().slice(0, 80);
      if (!id) {
        sendJson(res, 400, { error: 'Invalid saved search ID.' });
        return true;
      }
      db.prepare('DELETE FROM user_saved_searches WHERE id = ? AND user_id = ?').run(id, session.user_id);
      scheduleTursoSync(['user_saved_searches']);
      const bundle = loadCustomerBundle(session.user_id);
      sendJson(res, 200, { ok: true, savedSearches: bundle?.savedSearches || [] });
      return true;
    }

    // ------------------------------------------
    // USER-AWARE SEARCH: GET /api/search
    // ------------------------------------------
    if (pathname === '/api/search' && method === 'GET') {
      const ip = getClientIp(req);
      const rate = checkRateLimit(searchRateLimits, `search:${ip}`, SEARCH_RATE_MAX, SEARCH_RATE_WINDOW_MS);
      if (!rate.allowed) {
        sendJson(res, 429, { error: 'Search rate limit exceeded. Please slow down.' }, { 'Retry-After': String(rate.retrySec) });
        return true;
      }

      const qRaw = sanitizePlainText(urlObj.searchParams.get('q') || '', 100);
      const normalizedQuery = qRaw.toLowerCase();
      const tokens = normalizedQuery.split(/\s+/).filter((t) => t.length >= 2);
      const category = sanitizePlainText(urlObj.searchParams.get('category') || 'all', 40).toLowerCase();
      const brandFilter = sanitizePlainText(urlObj.searchParams.get('brand') || 'ALL', 60).toUpperCase();
      const transmissionFilter = sanitizePlainText(urlObj.searchParams.get('transmission') || 'ALL', 40);
      const onSaleOnly = urlObj.searchParams.get('onSale') === 'true';
      const minPrice = Number(urlObj.searchParams.get('minPrice') || 0);
      const maxPrice = Number(urlObj.searchParams.get('maxPrice') || 0);
      const sort = sanitizePlainText(urlObj.searchParams.get('sort') || 'relevance', 24);
      const limit = Math.min(50, Math.max(1, Number(urlObj.searchParams.get('limit') || 24)));

      const customerSession = getCustomerSessionFromRequest(req);
      const userFavSet = new Set<string>();
      if (customerSession) {
        const favRows = db
          .prepare('SELECT product_id FROM user_favorites WHERE user_id = ?')
          .all(customerSession.user_id) as Array<{ product_id: string }>;
        for (const r of favRows) userFavSet.add(String(r.product_id));
      }

      const rows = db
        .prepare("SELECT * FROM products ORDER BY COALESCE(NULLIF(created_at, ''), updated_at) DESC, rowid DESC")
        .all() as Array<Record<string, unknown>>;
      const activeSalesMap = resolveActiveSalesMap();

      const scored: Array<{ score: number; product: Record<string, unknown> }> = [];
      for (const row of rows) {
        const mapped = mapProductRow(row);
        const activeSale = activeSalesMap.get(mapped.id) || null;
        const effectiveNumericPrice = activeSale ? activeSale.saleNumericPrice : mapped.numericPrice;

        if (category === 'on-sale' && !activeSale) continue;
        if (category === 'new-arrivals' && mapped.isNewArrival === false) continue;
        if (category === 'motors' && mapped.categoryKey === 'cars') continue;
        if (
          category !== 'all' &&
          category !== 'on-sale' &&
          category !== 'new-arrivals' &&
          category !== 'motors' &&
          mapped.categoryKey !== category
        ) {
          continue;
        }
        if (brandFilter !== 'ALL' && mapped.brand.trim().toUpperCase() !== brandFilter) continue;
        if (transmissionFilter !== 'ALL' && mapped.transmissionType !== transmissionFilter) continue;
        if (onSaleOnly && !activeSale) continue;
        if (Number.isFinite(minPrice) && minPrice > 0 && effectiveNumericPrice < minPrice) continue;
        if (Number.isFinite(maxPrice) && maxPrice > 0 && effectiveNumericPrice > maxPrice) continue;

        const score = scoreProductForSearch(mapped, normalizedQuery, tokens);
        if (normalizedQuery && score <= 0) continue;

        scored.push({
          score,
          product: {
            ...mapped,
            originalPrice: mapped.price,
            originalNumericPrice: mapped.numericPrice,
            originalMonthlyPrice: mapped.monthlyPrice,
            price: activeSale ? activeSale.salePrice : mapped.price,
            numericPrice: effectiveNumericPrice,
            monthlyPrice:
              activeSale && activeSale.promoDownpayment
                ? activeSale.promoDownpayment
                : mapped.monthlyPrice,
            activeSale,
            isFavorited: userFavSet.has(mapped.id),
            relevanceScore: score,
          },
        });
      }

      scored.sort((a, b) => {
        if (sort === 'price-asc') {
          return Number(a.product.numericPrice || 0) - Number(b.product.numericPrice || 0);
        }
        if (sort === 'price-desc') {
          return Number(b.product.numericPrice || 0) - Number(a.product.numericPrice || 0);
        }
        if (b.score !== a.score) return b.score - a.score;
        return 0;
      });

      sendJson(res, 200, {
        query: qRaw,
        total: scored.length,
        authenticated: Boolean(customerSession),
        results: scored.slice(0, limit).map((s) => s.product),
      });
      return true;
    }

    // ------------------------------------------
    // USER-AWARE SEARCH: GET /api/search/suggestions
    // ------------------------------------------
    if (pathname === '/api/search/suggestions' && method === 'GET') {
      const trending = getTrendingSearches(8);
      const customerSession = getCustomerSessionFromRequest(req);
      if (!customerSession) {
        sendJson(res, 200, {
          authenticated: false,
          trending,
          recentSearches: [],
          savedSearches: [],
        });
        return true;
      }
      const bundle = loadCustomerBundle(customerSession.user_id);
      sendJson(res, 200, {
        authenticated: true,
        trending,
        recentSearches: bundle?.recentSearches || [],
        savedSearches: bundle?.savedSearches || [],
      });
      return true;
    }

    // ------------------------------------------
    // USER-AWARE SEARCH: POST /api/search/log
    // ------------------------------------------
    if (pathname === '/api/search/log' && method === 'POST') {
      if (!isSameOriginRequest(req)) {
        sendJson(res, 403, { error: 'Forbidden cross-origin request.' });
        return true;
      }
      const ip = getClientIp(req);
      const rate = checkRateLimit(searchRateLimits, `log:${ip}`, SEARCH_RATE_MAX, SEARCH_RATE_WINDOW_MS);
      if (!rate.allowed) {
        sendJson(res, 429, { error: 'Rate limit exceeded.' }, { 'Retry-After': String(rate.retrySec) });
        return true;
      }

      const body = await readJsonBody(req);
      const displayQuery = sanitizePlainText(body.query, 100);
      const normalizedQuery = normalizeSearchQuery(displayQuery);
      const resultCount = Math.max(0, Math.min(10000, Math.floor(Number(body.resultCount || 0))));
      const clickedProductId = sanitizePlainText(body.clickedProductId, 120);

      if (normalizedQuery.length < 2) {
        sendJson(res, 200, { ok: true });
        return true;
      }

      const customerSession = getCustomerSessionFromRequest(req);
      const nowIso = new Date().toISOString();

      db.prepare(
        'INSERT INTO search_analytics (normalized_query, display_query, result_count, clicked_product_id, is_authenticated, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(
        normalizedQuery,
        displayQuery,
        resultCount,
        clickedProductId,
        customerSession ? 1 : 0,
        nowIso
      );

      const syncTables: Array<'search_analytics' | 'user_search_history'> = ['search_analytics'];
      let recentSearches: Array<{ id: number; query: string; resultCount: number; searchedAt: string }> = [];

      if (customerSession) {
        db.prepare(
          `INSERT INTO user_search_history (user_id, query, normalized_query, result_count, searched_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(user_id, normalized_query) DO UPDATE SET
             query = excluded.query,
             result_count = excluded.result_count,
             searched_at = excluded.searched_at`
        ).run(customerSession.user_id, displayQuery, normalizedQuery, resultCount, nowIso);

        // Retain latest 12 searches per user
        db.prepare(
          `DELETE FROM user_search_history WHERE user_id = ? AND id NOT IN (
            SELECT id FROM user_search_history WHERE user_id = ? ORDER BY searched_at DESC LIMIT 12
          )`
        ).run(customerSession.user_id, customerSession.user_id);

        syncTables.push('user_search_history');
        const bundle = loadCustomerBundle(customerSession.user_id);
        recentSearches = bundle?.recentSearches || [];
      }

      scheduleTursoSync(syncTables);
      sendJson(res, 200, {
        ok: true,
        authenticated: Boolean(customerSession),
        recentSearches,
        trending: getTrendingSearches(8),
      });
      return true;
    }

    // ------------------------------------------
    // PUBLIC AI ASSISTANT: POST /api/chat (Multilingual Gemini Flash + Live Inventory)
    // ------------------------------------------
    if (pathname === '/api/chat' && method === 'POST') {
      if (!isSameOriginRequest(req)) {
        sendJson(res, 403, { error: 'Forbidden cross-origin request.' });
        return true;
      }
      const ip = getClientIp(req);
      const rate = checkRateLimit(customerAuthAttempts, `chat:${ip}`, 30, 10 * 60 * 1000);
      if (!rate.allowed) {
        // Seamlessly fall back to built-in website bot when per-IP AI limit is reached
        sendJson(res, 200, { aiAvailable: false, fallbackReason: 'rate_limit' });
        return true;
      }

      if (Date.now() < geminiChatCooldownUntil) {
        // Fast-path fallback to built-in website bot during Gemini quota cooldown
        sendJson(res, 200, { aiAvailable: false, fallbackReason: 'quota_cooldown' });
        return true;
      }

      const apiKey = readEnvValueFromDisk('GEMINI_API_KEY');
      if (!apiKey) {
        sendJson(res, 200, { aiAvailable: false });
        return true;
      }

      const body = await readJsonBody(req);
      const userMessage = sanitizePlainText(body.message, 400);
      if (!userMessage) {
        sendJson(res, 400, { error: 'Message is required.' });
        return true;
      }

      const rawHistory = Array.isArray(body.history) ? body.history.slice(-6) : [];
      const historyLines = rawHistory
        .map((h: unknown) => {
          if (!h || typeof h !== 'object') return '';
          const rec = h as { sender?: string; text?: string };
          const speaker = rec.sender === 'user' ? 'Customer' : 'Assistant';
          const txt = sanitizePlainText(rec.text, 220);
          return txt ? `${speaker}: ${txt}` : '';
        })
        .filter(Boolean)
        .join('\n');

      const siteRow = db.prepare('SELECT * FROM site_profile WHERE id = ?').get('main') as
        | Record<string, unknown>
        | undefined;
      const siteName = String(siteRow?.site_name || 'JMC CarMoto');
      const hours = String(siteRow?.operational_hours || 'Monday - Sunday, 8:00 AM - 7:00 PM PHT');
      const address = String(
        siteRow?.address_line || 'Toril, Davao City & Polomolok, South Cotabato'
      );
      const phone = String(siteRow?.contact_phone || '0976-590-7044 / 0926-590-1891');
      const email = String(siteRow?.contact_email || 'jmccarmoto055@gmail.com');

      const activeSalesMap = resolveActiveSalesMap();
      const prodRows = db
        .prepare(
          "SELECT id, brand, name, price, numeric_price, category_key, is_new_arrival FROM products ORDER BY COALESCE(NULLIF(created_at, ''), updated_at) DESC LIMIT 60"
        )
        .all() as Array<Record<string, unknown>>;

      const validIdSet = new Set<string>();
      const inventorySummary = prodRows
        .map((r) => {
          const id = String(r.id || '');
          validIdSet.add(id);
          const sale = activeSalesMap.get(id);
          const displayPrice = sale ? `${sale.salePrice} (ON SALE)` : String(r.price || '');
          return `- id:${id} | ${r.brand} ${r.name} | ${displayPrice} | cat:${r.category_key}${Number(r.is_new_arrival ?? 1) !== 0 ? ' | NEW' : ''}`;
        })
        .join('\n');

      const systemPrompt = `You are the helpful, friendly official website assistant for ${siteName} (we buy, sell, and trade quality cars, 4x4 pickups, motorcycles, scooters, underbones, and big bikes in Davao / Toril & Polomolok, Mindanao, Philippines).

LANGUAGE RULE (CRITICAL):
- ALWAYS reply in the EXACT same language the customer uses: Filipino/Tagalog, Taglish, Bisaya/Cebuano, or English!
- Keep replies concise (2-4 short sentences max), warm, and practical.

SHOWROOM INFO:
- Address: ${address}
- Hours: ${hours}
- Hotlines: ${phone}
- Email: ${email}
- Website Features:
  * Forgot Password: Click Profile icon -> Sign In -> "Forgot password?" -> Enter registered email -> Enter 6-digit OTP emailed to them -> Set new password (8+ chars with 1 special char).
  * Create Account: Click Profile icon -> Create Account -> Continue with Google OR enter real email + password + agree to Terms & Conditions + verify 6-digit OTP email.
  * Favorites/Hearts: Tap heart on any vehicle to save; auto-syncs to account.
  * Trade-In / Swap / Showroom Viewing: Customers can book a showroom visit or message JMC CarMoto directly on Facebook Messenger.
  * Google Reviews: Customers can leave a real Google Review via the Review on Google button.

LIVE INVENTORY (ONLY recommend units from this exact list, NEVER invent vehicles or prices):
${inventorySummary || '(No units loaded)'}

Return STRICT JSON with this exact schema:
{
  "reply": "Your concise reply in the user's language",
  "matchedVehicleIds": ["up to 4 exact ids from LIVE INVENTORY if user asked about vehicles/prices/sales/categories, else []"],
  "suggestedAction": "one of: none | forgot_password | register | map | book_visit | messenger | favorites | google_review | on_sale | new_arrivals | browse_motors | browse_cars"
}`;

      const userPrompt = historyLines
        ? `Recent conversation:\n${historyLines}\n\nCustomer: ${userMessage}`
        : `Customer: ${userMessage}`;

      const geminiModels = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-2.5-flash'];
      let parsedAi: {
        reply?: string;
        matchedVehicleIds?: unknown;
        suggestedAction?: string;
      } | null = null;

      for (const modelName of geminiModels) {
        try {
          const geminiRes = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey)}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                systemInstruction: { parts: [{ text: systemPrompt }] },
                contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
                generationConfig: {
                  temperature: 0.35,
                  maxOutputTokens: 450,
                  responseMimeType: 'application/json',
                },
              }),
            }
          );
          if (!geminiRes.ok) {
            if (geminiRes.status === 429 || geminiRes.status === 403) {
              geminiChatCooldownUntil = Date.now() + 5 * 60 * 1000;
              break;
            }
            continue;
          }
          const geminiJson = (await geminiRes.json()) as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          };
          const rawText = geminiJson.candidates?.[0]?.content?.parts?.[0]?.text || '';
          if (!rawText) continue;
          const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
          parsedAi = JSON.parse(cleaned) as {
            reply?: string;
            matchedVehicleIds?: unknown;
            suggestedAction?: string;
          };
          if (parsedAi?.reply) break;
        } catch {
          // Try next model or fall back gracefully
        }
      }

      if (!parsedAi?.reply) {
        sendJson(res, 200, { aiAvailable: false });
        return true;
      }

      const matchedVehicleIds = Array.isArray(parsedAi.matchedVehicleIds)
        ? parsedAi.matchedVehicleIds
            .filter((id): id is string => typeof id === 'string' && validIdSet.has(id))
            .slice(0, 4)
        : [];

      sendJson(res, 200, {
        aiAvailable: true,
        reply: String(parsedAi.reply).trim(),
        matchedVehicleIds,
        suggestedAction: String(parsedAi.suggestedAction || 'none'),
      });
      return true;
    }

    // ------------------------------------------
    // PUBLIC READ: GET /api/google-reviews (12h cached Google Places API)
    // ------------------------------------------
    if (pathname === '/api/google-reviews' && method === 'GET') {
      const GOOGLE_REVIEWS_CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours (~60 API calls/month = $0 free tier)
      const siteProfileRow = db
        .prepare('SELECT google_review_url FROM site_profile WHERE id = ?')
        .get('main') as { google_review_url?: string } | undefined;

      const cfg = getGooglePlacesConfig(siteProfileRow?.google_review_url);
      if (!cfg.apiKey || !cfg.placeId) {
        sendJson(res, 200, {
          configured: false,
          source: 'unconfigured',
          placeId: cfg.placeId,
          placeName: 'JMC CarMoto',
          rating: 0,
          userRatingCount: 0,
          googleMapsUri: '',
          writeReviewUrl: siteProfileRow?.google_review_url || '',
          fetchedAt: '',
          reviews: [],
          missingConfig: cfg.missing,
        } satisfies GoogleReviewsPayload);
        return true;
      }

      const forceRefresh =
        urlObj.searchParams.get('refresh') === '1' && Boolean(getSessionFromRequest(req));

      const cachedRow = db
        .prepare('SELECT payload_json, fetched_at FROM google_reviews_cache WHERE place_id = ?')
        .get(cfg.placeId) as { payload_json: string; fetched_at: number } | undefined;

      if (
        !forceRefresh &&
        cachedRow &&
        Date.now() - Number(cachedRow.fetched_at || 0) < GOOGLE_REVIEWS_CACHE_TTL_MS
      ) {
        try {
          const parsedPayload = JSON.parse(cachedRow.payload_json) as GoogleReviewsPayload;
          sendJson(res, 200, parsedPayload);
          return true;
        } catch {
          // Fall through to live refresh if cache JSON is corrupted
        }
      }

      try {
        const freshPayload = await fetchGooglePlaceReviews({
          apiKey: cfg.apiKey,
          placeId: cfg.placeId,
        });
        db.prepare(
          'INSERT OR REPLACE INTO google_reviews_cache (place_id, payload_json, fetched_at) VALUES (?, ?, ?)'
        ).run(cfg.placeId, JSON.stringify(freshPayload), Date.now());
        sendJson(res, 200, freshPayload);
        return true;
      } catch (err) {
        // Serve stale cache gracefully if Google API temporarily fails
        if (cachedRow) {
          try {
            const stalePayload = JSON.parse(cachedRow.payload_json) as GoogleReviewsPayload;
            sendJson(res, 200, stalePayload);
            return true;
          } catch {
            // Fall through
          }
        }
        sendJson(res, 200, {
          configured: false,
          source: 'unconfigured',
          placeId: cfg.placeId,
          placeName: 'JMC CarMoto',
          rating: 0,
          userRatingCount: 0,
          googleMapsUri: '',
          writeReviewUrl: `https://search.google.com/local/writereview?placeid=${encodeURIComponent(cfg.placeId)}`,
          fetchedAt: '',
          reviews: [],
          error: err instanceof Error ? err.message : 'Failed to fetch Google Reviews.',
        } satisfies GoogleReviewsPayload);
        return true;
      }
    }

    // ------------------------------------------
    // PUBLIC & ADMIN READ: GET /api/products
    // ------------------------------------------
    if (pathname === '/api/products' && method === 'GET') {
      const autoExpiredCount = runNewArrivalAutoExpiry();
      if (autoExpiredCount > 0) {
        scheduleTursoSync(['products']);
      }
      const rows = db
        .prepare(
          "SELECT * FROM products ORDER BY COALESCE(NULLIF(created_at, ''), updated_at) DESC, rowid DESC"
        )
        .all() as Array<Record<string, unknown>>;
      const brandRows = db.prepare('SELECT name FROM brands ORDER BY name ASC').all() as Array<{
        name: string;
      }>;
      const activeSalesMap = resolveActiveSalesMap();
      const heartCountsMap = getProductHeartCountsMap();
      const isAdminCaller = Boolean(getSessionFromRequest(req));
      const enrichedProducts = rows.map((row) => {
        const mapped = mapProductRow(row);
        const activeSale = activeSalesMap.get(mapped.id) || null;
        const heartStats = heartCountsMap.get(mapped.id) || {
          userHearts: 0,
          guestHearts: 0,
          totalHearts: 0,
        };
        return {
          ...mapped,
          originalPrice: mapped.price,
          originalNumericPrice: mapped.numericPrice,
          originalMonthlyPrice: mapped.monthlyPrice,
          price: activeSale ? activeSale.salePrice : mapped.price,
          numericPrice: activeSale ? activeSale.saleNumericPrice : mapped.numericPrice,
          monthlyPrice:
            activeSale && activeSale.promoDownpayment
              ? activeSale.promoDownpayment
              : mapped.monthlyPrice,
          activeSale,
          favoriteCount: heartStats.totalHearts,
          ...(isAdminCaller
            ? {
                userFavoriteCount: heartStats.userHearts,
                guestFavoriteCount: heartStats.guestHearts,
              }
            : {}),
        };
      });
      sendJson(res, 200, {
        products: enrichedProducts,
        brands: brandRows.map((r) => String(r.name)),
      });
      return true;
    }

    // ------------------------------------------
    // PUBLIC & ADMIN READ: GET /api/hero-slides
    // ------------------------------------------
    if (pathname === '/api/hero-slides' && method === 'GET') {
      const rows = db
        .prepare('SELECT * FROM hero_slides ORDER BY sort_order ASC, rowid ASC')
        .all() as Array<Record<string, unknown>>;
      sendJson(res, 200, { slides: rows.map(mapSlideRow) });
      return true;
    }

    // ------------------------------------------
    // PUBLIC & ADMIN READ: GET /api/short-reels
    // ------------------------------------------
    if (pathname === '/api/short-reels' && method === 'GET') {
      const rows = db
        .prepare('SELECT * FROM short_reels ORDER BY sort_order ASC, rowid ASC')
        .all() as Array<Record<string, unknown>>;
      sendJson(res, 200, { reels: rows.map(mapReelRow) });
      return true;
    }

    // ------------------------------------------
    // PUBLIC & ADMIN READ: GET /api/site-profile
    // ------------------------------------------
    if (pathname === '/api/site-profile' && method === 'GET') {
      const row = db
        .prepare("SELECT * FROM site_profile WHERE id = 'main'")
        .get() as Record<string, unknown> | undefined;
      sendJson(res, 200, { profile: mapSiteProfileRow(row || {}) });
      return true;
    }

    // ==========================================
    // PROTECTED ADMIN ENDPOINTS BELOW
    // ==========================================
    const adminIp = getClientIp(req);
    const rateNow = Date.now();
    const rateEntry = adminRateLimits.get(adminIp);
    if (rateEntry && rateEntry.resetAt > rateNow) {
      if (rateEntry.count >= ADMIN_RATE_MAX) {
        sendJson(res, 429, { error: 'Rate limit exceeded. Please slow down.' });
        return true;
      }
      rateEntry.count += 1;
    } else {
      adminRateLimits.set(adminIp, { count: 1, resetAt: rateNow + ADMIN_RATE_WINDOW_MS });
    }

    const session = getSessionFromRequest(req);
    if (!session) {
      sendJson(res, 401, { error: 'Unauthorized. Valid admin session required.' });
      return true;
    }

    // Same-Origin + Synchronizer CSRF Token enforcement on all mutating admin requests
    if (method !== 'GET' && method !== 'HEAD') {
      if (!isSameOriginRequest(req)) {
        sendJson(res, 403, { error: 'Forbidden cross-origin request.' });
        return true;
      }
      const reqCsrf = String(req.headers['x-csrf-token'] || '');
      const expectedCsrf = session.csrf_token;
      const csrfValid =
        Boolean(expectedCsrf) &&
        reqCsrf.length === expectedCsrf.length &&
        timingSafeEqual(Buffer.from(reqCsrf), Buffer.from(expectedCsrf));
      if (!csrfValid) {
        sendJson(res, 403, { error: 'Invalid or missing CSRF security token.' });
        return true;
      }
    }

    // ------------------------------------------
    // DASHBOARD TELEMETRY: GET /api/admin/dashboard
    // ------------------------------------------
    if (pathname === '/api/admin/dashboard' && method === 'GET') {
      const productStats = db
        .prepare(
          `SELECT
            COUNT(*) AS totalProducts,
            COALESCE(SUM(numeric_price), 0) AS totalInventoryValue,
            COALESCE(AVG(numeric_price), 0) AS avgPrice,
            COALESCE(MIN(numeric_price), 0) AS minPrice,
            COALESCE(MAX(numeric_price), 0) AS maxPrice
          FROM products`
        )
        .get() as {
        totalProducts: number;
        totalInventoryValue: number;
        avgPrice: number;
        minPrice: number;
        maxPrice: number;
      };

      const slideStats = db
        .prepare('SELECT COUNT(*) AS totalSlides FROM hero_slides')
        .get() as { totalSlides: number };

      const reelStats = db
        .prepare('SELECT COUNT(*) AS totalReels FROM short_reels')
        .get() as { totalReels: number };

      const sessionStats = db
        .prepare('SELECT COUNT(*) AS activeSessions FROM admin_sessions WHERE expires_at > ?')
        .get(Date.now()) as { activeSessions: number };

      const categoryBreakdown = db
        .prepare(
          `SELECT
            category_key AS categoryKey,
            COUNT(*) AS count,
            COALESCE(SUM(numeric_price), 0) AS totalValue
          FROM products
          GROUP BY category_key
          ORDER BY count DESC`
        )
        .all() as Array<{ categoryKey: string; count: number; totalValue: number }>;

      const brandBreakdown = db
        .prepare(
          `SELECT
            brand,
            COUNT(*) AS count,
            COALESCE(SUM(numeric_price), 0) AS totalValue
          FROM products
          GROUP BY brand
          ORDER BY count DESC`
        )
        .all() as Array<{ brand: string; count: number; totalValue: number }>;

      const recentAudits = db
        .prepare(
          'SELECT id, actor, action, target_type AS targetType, target_id AS targetId, summary, created_at AS createdAt FROM audit_logs ORDER BY id DESC LIMIT 15'
        )
        .all();

      ensureKpiSnapshotsSeeded();
      const rawSnapshots = db
        .prepare(
          `SELECT
            total_products AS totalProducts,
            total_slides AS totalSlides,
            total_inventory_value AS totalInventoryValue,
            total_reels AS totalReels,
            label,
            recorded_at AS recordedAt
          FROM kpi_snapshots
          ORDER BY id DESC
          LIMIT 24`
        )
        .all() as unknown as KpiSnapshotPoint[];
      const telemetrySeries = rawSnapshots.reverse();

      const sqliteVersionRow = db
        .prepare('SELECT sqlite_version() AS version')
        .get() as { version: string };

      const tursoAnalytics = await fetchLiveTursoAnalytics();
      const dbFileSizeBytes = USE_TURSO_CLOUD_ONLY
        ? tursoAnalytics.dbSizeBytes
        : fs.existsSync(DB_PATH)
          ? fs.statSync(DB_PATH).size
          : 0;

      const tursoStatus = getTursoSyncStatus();
      sendJson(res, 200, {
        database: {
          engine: USE_TURSO_CLOUD_ONLY
            ? `Turso LibSQL Cloud (TLS)`
            : `SQLite ${sqliteVersionRow.version} (WAL)`,
          filePath: USE_TURSO_CLOUD_ONLY
            ? `libsql://${tursoStatus.host}`
            : 'data/motolocker.sqlite',
          fileSizeBytes: dbFileSizeBytes,
          activeSessions: sessionStats.activeSessions,
          turso: {
            enabled: tursoStatus.enabled,
            connected: tursoStatus.connected,
            host: tursoStatus.host,
            lastSyncAt: tursoStatus.lastSyncAt,
          },
        },
        tursoAnalytics,
        metrics: {
          totalProducts: productStats.totalProducts,
          totalSlides: slideStats.totalSlides,
          totalReels: reelStats.totalReels,
          totalInventoryValue: productStats.totalInventoryValue,
          avgPrice: Math.round(productStats.avgPrice),
          minPrice: productStats.minPrice,
          maxPrice: productStats.maxPrice,
        },
        telemetrySeries,
        categoryBreakdown,
        brandBreakdown,
        recentAudits,
      });
      return true;
    }

    // ------------------------------------------
    // IMAGE UPLOAD: POST /api/admin/upload
    // ------------------------------------------
    if (pathname === '/api/admin/upload' && method === 'POST') {
      const body = await readJsonBody(req);
      const filename = String(body.filename || 'upload.jpg').replace(/[^a-zA-Z0-9._-]/g, '_');
      const dataUrl = String(body.dataUrl || '');

      const match = dataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,(.+)$/i);
      if (!match) {
        sendJson(res, 400, { error: 'Invalid image format. Use PNG, GIF, JPG, or WEBP.' });
        return true;
      }

      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length > 16 * 1024 * 1024) {
        sendJson(res, 400, { error: 'Image exceeds 16MB limit.' });
        return true;
      }

      const detectedExt = verifyImageMagicBytes(buffer);
      if (!detectedExt) {
        sendJson(res, 400, { error: 'Invalid or corrupted image file signature.' });
        return true;
      }

      const safeBase = filename.replace(/\.[^.]+$/, '').slice(0, 48) || 'upload';
      const finalName = `${Date.now()}-${randomBytes(4).toString('hex')}-${safeBase}.${detectedExt}`;

      let publicUrl: string;
      if (isCloudinaryConfigured()) {
        publicUrl = await uploadBufferToCloudinary(buffer, match[1], 'jmc-carmoto/uploads');
      } else {
        const targetPath = path.join(UPLOADS_DIR, finalName);
        fs.writeFileSync(targetPath, buffer);
        await saveUploadedAssetToTurso(finalName, match[1], buffer);
        publicUrl = `/uploads/${finalName}`;
      }

      logAudit(session.username, 'UPLOAD_IMAGE', 'uploads', finalName, `Uploaded ${finalName} (${buffer.length} bytes)`);
      sendJson(res, 201, { url: publicUrl, sizeBytes: buffer.length });
      return true;
    }

    // ------------------------------------------
    // IMAGE URL RESOLVER: POST /api/admin/resolve-image
    // ------------------------------------------
    if (pathname === '/api/admin/resolve-image' && method === 'POST') {
      const body = await readJsonBody(req);
      const rawUrl = String(body.url || '').trim();
      const result = await resolveAndSaveRemoteImage(rawUrl);
      if (result.resolved) {
        logAudit(
          session.username,
          'RESOLVE_IMAGE_URL',
          'uploads',
          path.basename(result.url),
          `Imported image from URL (${rawUrl.slice(0, 60)})`
        );
      }
      sendJson(res, 200, { url: result.url, resolved: result.resolved });
      return true;
    }

    // ------------------------------------------
    // FACEBOOK POST IMPORTER: POST /api/admin/import-facebook-post
    // ------------------------------------------
    if (pathname === '/api/admin/import-facebook-post' && method === 'POST') {
      const body = await readJsonBody(req);
      const rawUrl = String(body.url || '').trim();
      const imported = await importFacebookPost(rawUrl);
      logAudit(
        session.username,
        'IMPORT_FB_POST',
        'products',
        imported.name.slice(0, 48),
        `Imported vehicle draft from Facebook post (${rawUrl.slice(0, 60)})`
      );
      sendJson(res, 200, imported);
      return true;
    }

    // ------------------------------------------
    // BULK MULTI-VEHICLE FACEBOOK ALBUM IMPORTER: POST /api/admin/import-facebook-album
    // ------------------------------------------
    if (pathname === '/api/admin/import-facebook-album' && method === 'POST') {
      const body = await readJsonBody(req);
      const rawUrl = String(body.url || '').trim();
      const maxItems = body.maxItems ? Number(body.maxItems) : 40;
      const useVision = body.useVision !== false;
      const result = await importFacebookAlbum(rawUrl, { maxItems, useVision });
      logAudit(
        session.username,
        'SCAN_FB_ALBUM',
        'products',
        `${result.drafts.length} units`,
        `Scanned Facebook album (${result.drafts.length} vehicle drafts, vision=${result.usedVisionAi}, graph=${result.usedGraphApi})`
      );
      sendJson(res, 200, result);
      return true;
    }

    // ------------------------------------------
    // BULK CREATE PRODUCTS: POST /api/admin/products/bulk
    // ------------------------------------------
    if (pathname === '/api/admin/products/bulk' && method === 'POST') {
      const body = await readJsonBody(req);
      const items = Array.isArray(body.products) ? body.products : [];
      if (items.length === 0) {
        sendJson(res, 400, { error: 'No vehicles selected to publish.' });
        return true;
      }

      const createdProducts: Array<ReturnType<typeof mapProductRow>> = [];
      const baseTs = Date.now();
      const now = new Date().toISOString();

      for (let i = 0; i < items.length; i++) {
        const raw = (items[i] && typeof items[i] === 'object'
          ? items[i]
          : {}) as Record<string, unknown>;
        const name = String(raw.name || '').trim();
        if (!name) continue;

        const id = `unit-${baseTs}-${i}`;
        const brand = String(raw.brand || 'JMC').trim().toUpperCase();
        const sku = `JMC-${String(baseTs + i).slice(-6)}`;
        const categoryKey = String(raw.categoryKey || 'cars').trim();
        const categoryBadge = String(
          raw.categoryBadge || (categoryKey === 'cars' ? 'CAR / SUV' : 'MOTORCYCLE')
        )
          .trim()
          .toUpperCase();
        const transmissionType = String(
          raw.transmissionType ||
            (categoryKey === 'cars' ? 'Automatic / CVT Car' : 'Manual Transmission')
        ).trim();
        const numericPrice = Math.max(0, Number(raw.numericPrice || 0));
        const price = `₱${numericPrice.toLocaleString('en-US', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}`;
        const monthlyPrice =
          String(raw.monthlyPrice || '').trim() || 'Complete Papers (OR/CR & DOS)';
        const engineSpec =
          String(raw.engineSpec || '').trim() ||
          (categoryKey === 'cars' ? 'Inspected Pre-Owned Unit' : 'Inspected Motorcycle');
        const powerSpec =
          String(raw.powerSpec || '').trim() || 'Complete OR/CR • Ready for Release';
        const image =
          String(raw.image || '').trim() || '/uploads/jmc-motor-raider150-2022.jpg';
        const stockBranches = 'IN STOCK • TORIL & POLOMOLOK';
        const voucherCode = 'JMCCASH';
        const voucherDiscount = 'Free Helmet • Full Tank • Warranty';
        const description = String(raw.description || `${brand} ${name}`).trim();
        const isNewArrival = raw.isNewArrival === false ? 0 : 1;

        const defaultColorways = [
          { name: 'Showroom Finish', hex: '#18181B' },
          { name: 'Crimson Accent', hex: '#DC2626' },
        ];
        const defaultTelemetry = [
          { label: 'ENGINE / SPEC', value: engineSpec },
          { label: 'HIGHLIGHT', value: powerSpec },
          { label: 'TRANSMISSION', value: transmissionType },
          { label: 'SHOWROOM', value: stockBranches },
          { label: 'FINANCING / TERMS', value: monthlyPrice },
          { label: 'UNIT SKU', value: sku },
        ];

        if (brand) {
          db.prepare('INSERT OR IGNORE INTO brands (name, created_at) VALUES (?, ?)').run(
            brand,
            now
          );
        }
        db.prepare(
          `INSERT INTO products (
            id, sku, category_key, category_badge, transmission_type, brand, name,
            price, numeric_price, monthly_price, engine_spec, power_spec, image,
            stock_branches, voucher_code, voucher_discount, description,
            colorways_json, telemetry_specs_json, gallery_images_json, is_new_arrival, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          id,
          sku,
          categoryKey,
          categoryBadge,
          transmissionType,
          brand,
          name,
          price,
          numericPrice,
          monthlyPrice,
          engineSpec,
          powerSpec,
          image,
          stockBranches,
          voucherCode,
          voucherDiscount,
          description,
          JSON.stringify(defaultColorways),
          JSON.stringify(defaultTelemetry),
          JSON.stringify([]),
          isNewArrival,
          now,
          now
        );

        const inserted = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as Record<
          string,
          unknown
        >;
        if (inserted) {
          createdProducts.push(mapProductRow(inserted));
        }
      }

      if (createdProducts.length === 0) {
        sendJson(res, 400, { error: 'No valid vehicles with a title were provided.' });
        return true;
      }

      logAudit(
        session.username,
        'BULK_CREATE_PRODUCTS',
        'products',
        `${createdProducts.length} units`,
        `Bulk published ${createdProducts.length} individual units from Facebook album`
      );
      await syncTablesToTursoNow(db, ['products', 'brands']);
      sendJson(res, 201, {
        createdCount: createdProducts.length,
        products: createdProducts,
      });
      return true;
    }

    // ------------------------------------------
    // USER MANAGEMENT: GET /api/admin/users
    // ------------------------------------------
    if (pathname === '/api/admin/users' && method === 'GET') {
      const nowMs = Date.now();
      const customerRows = db
        .prepare(
          `SELECT
            c.id,
            c.email,
            c.auth_provider,
            c.full_name,
            c.phone,
            c.location,
            c.preferred_payment,
            c.notes,
            c.created_at,
            c.updated_at,
            c.last_login_at,
            (SELECT COUNT(*) FROM user_favorites f WHERE f.user_id = c.id) AS favorites_count,
            (SELECT COUNT(*) FROM user_saved_searches s WHERE s.user_id = c.id) AS saved_searches_count,
            (SELECT COUNT(*) FROM customer_sessions cs WHERE cs.user_id = c.id AND cs.expires_at > ?) AS active_sessions_count
          FROM customer_users c
          ORDER BY c.created_at DESC`
        )
        .all(nowMs) as Array<Record<string, unknown>>;

      const adminRows = db
        .prepare(
          `SELECT
            a.id,
            a.username,
            a.role,
            a.created_at,
            (SELECT COUNT(*) FROM admin_sessions s WHERE s.user_id = a.id AND s.expires_at > ?) AS active_sessions_count
          FROM admin_users a
          ORDER BY a.id ASC`
        )
        .all(nowMs) as Array<Record<string, unknown>>;

      const favoriteProductRows = db
        .prepare(
          `SELECT
            f.user_id,
            f.created_at AS saved_at,
            p.id,
            p.brand,
            p.name,
            p.sku,
            p.price,
            p.image,
            p.category_key
          FROM user_favorites f
          INNER JOIN products p ON p.id = f.product_id
          ORDER BY f.created_at DESC`
        )
        .all() as Array<Record<string, unknown>>;

      const favoritesByUserId = new Map<
        number,
        Array<{
          id: string;
          brand: string;
          name: string;
          sku: string;
          price: string;
          image: string;
          categoryKey: string;
          savedAt: string;
        }>
      >();
      for (const fav of favoriteProductRows) {
        const uid = Number(fav.user_id);
        const list = favoritesByUserId.get(uid) || [];
        list.push({
          id: String(fav.id || ''),
          brand: String(fav.brand || ''),
          name: String(fav.name || ''),
          sku: String(fav.sku || ''),
          price: String(fav.price || ''),
          image: String(fav.image || ''),
          categoryKey: String(fav.category_key || ''),
          savedAt: String(fav.saved_at || ''),
        });
        favoritesByUserId.set(uid, list);
      }

      const customers = customerRows.map((r) => {
        const uid = Number(r.id);
        const favoriteProducts = favoritesByUserId.get(uid) || [];
        return {
          id: uid,
          email: String(r.email || ''),
          authProvider: String(r.auth_provider || 'local'),
          fullName: String(r.full_name || ''),
          phone: String(r.phone || ''),
          location: String(r.location || ''),
          preferredPayment: String(r.preferred_payment || 'financing'),
          notes: String(r.notes || ''),
          createdAt: String(r.created_at || ''),
          updatedAt: String(r.updated_at || ''),
          lastLoginAt: String(r.last_login_at || ''),
          favoritesCount: Number(r.favorites_count || 0),
          favoriteProducts,
          savedSearchesCount: Number(r.saved_searches_count || 0),
          activeSessionsCount: Number(r.active_sessions_count || 0),
        };
      });

      const admins = adminRows.map((r) => ({
        id: Number(r.id),
        username: String(r.username || ''),
        role: String(r.role || 'SUPER_ADMIN'),
        createdAt: String(r.created_at || ''),
        activeSessionsCount: Number(r.active_sessions_count || 0),
        isCurrentAdmin: String(r.username || '') === session.username,
      }));

      sendJson(res, 200, {
        customers,
        admins,
        stats: {
          totalCustomers: customers.length,
          googleCustomers: customers.filter((c) => c.authProvider === 'google').length,
          localCustomers: customers.filter((c) => c.authProvider !== 'google').length,
          activeCustomerSessions: customers.reduce((sum, c) => sum + c.activeSessionsCount, 0),
          totalAdmins: admins.length,
        },
      });
      return true;
    }

    // ------------------------------------------
    // USER MANAGEMENT: UPDATE CUSTOMER PUT /api/admin/users/customers/:id
    // ------------------------------------------
    if (pathname.startsWith('/api/admin/users/customers/') && method === 'PUT') {
      const id = Number.parseInt(
        decodeURIComponent(pathname.slice('/api/admin/users/customers/'.length)),
        10
      );
      if (!Number.isFinite(id) || id <= 0) {
        sendJson(res, 400, { error: 'Invalid customer ID.' });
        return true;
      }
      const existing = db
        .prepare('SELECT id, email, auth_provider FROM customer_users WHERE id = ?')
        .get(id) as { id: number; email: string; auth_provider: string } | undefined;
      if (!existing) {
        sendJson(res, 404, { error: 'Customer account not found.' });
        return true;
      }

      const body = await readJsonBody(req);
      const fullName = String(body.fullName ?? '').trim().slice(0, 120);
      const phone = String(body.phone ?? '').trim().slice(0, 50);
      const location = String(body.location ?? '').trim().slice(0, 140);
      const preferredPayment = ['cash', 'financing', 'trade-in'].includes(
        String(body.preferredPayment || '')
      )
        ? String(body.preferredPayment)
        : 'financing';
      const notes = String(body.notes ?? '').trim().slice(0, 500);
      const newPassword = String(body.newPassword || '');
      const now = new Date().toISOString();

      if (newPassword) {
        if (!isStrongPassword(newPassword)) {
          sendJson(res, 400, { error: PASSWORD_POLICY_ERROR });
          return true;
        }
        const hashed = hashPassword(newPassword);
        db.prepare(
          `UPDATE customer_users
           SET full_name = ?, phone = ?, location = ?, preferred_payment = ?, notes = ?,
               password_salt = ?, password_hash = ?, updated_at = ?
           WHERE id = ?`
        ).run(fullName, phone, location, preferredPayment, notes, hashed.salt, hashed.hash, now, id);
        db.prepare('DELETE FROM customer_sessions WHERE user_id = ?').run(id);
      } else {
        db.prepare(
          `UPDATE customer_users
           SET full_name = ?, phone = ?, location = ?, preferred_payment = ?, notes = ?, updated_at = ?
           WHERE id = ?`
        ).run(fullName, phone, location, preferredPayment, notes, now, id);
      }

      logAudit(
        session.username,
        'UPDATE_CUSTOMER_USER',
        'customer_users',
        String(id),
        `Updated customer ${existing.email}${newPassword ? ' (password reset)' : ''}`
      );
      await syncTablesToTursoNow(db, ['customer_users']);
      sendJson(res, 200, { updated: true, id });
      return true;
    }

    // ------------------------------------------
    // USER MANAGEMENT: REVOKE CUSTOMER SESSIONS POST /api/admin/users/customers/:id/revoke-sessions
    // ------------------------------------------
    if (
      pathname.startsWith('/api/admin/users/customers/') &&
      pathname.endsWith('/revoke-sessions') &&
      method === 'POST'
    ) {
      const idStr = decodeURIComponent(
        pathname.slice('/api/admin/users/customers/'.length, -'/revoke-sessions'.length)
      );
      const id = Number.parseInt(idStr, 10);
      if (!Number.isFinite(id) || id <= 0) {
        sendJson(res, 400, { error: 'Invalid customer ID.' });
        return true;
      }
      const existing = db.prepare('SELECT id, email FROM customer_users WHERE id = ?').get(id) as
        | { id: number; email: string }
        | undefined;
      if (!existing) {
        sendJson(res, 404, { error: 'Customer account not found.' });
        return true;
      }
      db.prepare('DELETE FROM customer_sessions WHERE user_id = ?').run(id);
      logAudit(
        session.username,
        'REVOKE_CUSTOMER_SESSIONS',
        'customer_users',
        String(id),
        `Revoked all active sessions for ${existing.email}`
      );
      sendJson(res, 200, { revoked: true, id });
      return true;
    }

    // ------------------------------------------
    // USER MANAGEMENT: DELETE CUSTOMER DELETE /api/admin/users/customers/:id
    // ------------------------------------------
    if (pathname.startsWith('/api/admin/users/customers/') && method === 'DELETE') {
      const id = Number.parseInt(
        decodeURIComponent(pathname.slice('/api/admin/users/customers/'.length)),
        10
      );
      if (!Number.isFinite(id) || id <= 0) {
        sendJson(res, 400, { error: 'Invalid customer ID.' });
        return true;
      }
      const existing = db.prepare('SELECT id, email FROM customer_users WHERE id = ?').get(id) as
        | { id: number; email: string }
        | undefined;
      if (!existing) {
        sendJson(res, 404, { error: 'Customer account not found.' });
        return true;
      }

      db.prepare('DELETE FROM customer_sessions WHERE user_id = ?').run(id);
      db.prepare('DELETE FROM user_favorites WHERE user_id = ?').run(id);
      db.prepare('DELETE FROM user_search_history WHERE user_id = ?').run(id);
      db.prepare('DELETE FROM user_saved_searches WHERE user_id = ?').run(id);
      db.prepare('DELETE FROM customer_users WHERE id = ?').run(id);

      logAudit(
        session.username,
        'DELETE_CUSTOMER_USER',
        'customer_users',
        String(id),
        `Deleted customer account ${existing.email}`
      );
      await syncTablesToTursoNow(db, ['customer_users', 'user_favorites', 'user_search_history']);
      sendJson(res, 200, { deleted: true, id });
      return true;
    }

    // ------------------------------------------
    // USER MANAGEMENT: CREATE ADMIN POST /api/admin/users/admins
    // ------------------------------------------
    if (pathname === '/api/admin/users/admins' && method === 'POST') {
      const body = await readJsonBody(req);
      const username = String(body.username || '')
        .trim()
        .toLowerCase();
      const password = String(body.password || '');
      const role = ['SUPER_ADMIN', 'MANAGER', 'STAFF'].includes(String(body.role || ''))
        ? String(body.role)
        : 'STAFF';

      if (!username || !/^[a-z0-9._-]{3,32}$/.test(username)) {
        sendJson(res, 400, {
          error: 'Username must be 3–32 characters (letters, numbers, dots, underscores, or hyphens).',
        });
        return true;
      }
      if (!isStrongPassword(password)) {
        sendJson(res, 400, { error: PASSWORD_POLICY_ERROR });
        return true;
      }

      const duplicate = db.prepare('SELECT id FROM admin_users WHERE username = ?').get(username);
      if (duplicate) {
        sendJson(res, 409, { error: `Admin username "${username}" already exists.` });
        return true;
      }

      const hashed = hashPassword(password);
      const now = new Date().toISOString();
      const info = db
        .prepare(
          'INSERT INTO admin_users (username, password_salt, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)'
        )
        .run(username, hashed.salt, hashed.hash, role, now);

      logAudit(
        session.username,
        'CREATE_ADMIN_USER',
        'admin_users',
        String(info.lastInsertRowid),
        `Created admin account "${username}" (${role})`
      );
      sendJson(res, 201, {
        admin: {
          id: Number(info.lastInsertRowid),
          username,
          role,
          createdAt: now,
          activeSessionsCount: 0,
          isCurrentAdmin: false,
        },
      });
      return true;
    }

    // ------------------------------------------
    // USER MANAGEMENT: UPDATE ADMIN PUT /api/admin/users/admins/:id
    // ------------------------------------------
    if (pathname.startsWith('/api/admin/users/admins/') && method === 'PUT') {
      const id = Number.parseInt(
        decodeURIComponent(pathname.slice('/api/admin/users/admins/'.length)),
        10
      );
      if (!Number.isFinite(id) || id <= 0) {
        sendJson(res, 400, { error: 'Invalid admin ID.' });
        return true;
      }
      const existing = db
        .prepare('SELECT id, username, role FROM admin_users WHERE id = ?')
        .get(id) as { id: number; username: string; role: string } | undefined;
      if (!existing) {
        sendJson(res, 404, { error: 'Admin account not found.' });
        return true;
      }

      const body = await readJsonBody(req);
      const role = ['SUPER_ADMIN', 'MANAGER', 'STAFF'].includes(String(body.role || ''))
        ? String(body.role)
        : existing.role;
      const newPassword = String(body.newPassword || '');

      if (newPassword) {
        if (!isStrongPassword(newPassword)) {
          sendJson(res, 400, { error: PASSWORD_POLICY_ERROR });
          return true;
        }
        const hashed = hashPassword(newPassword);
        db.prepare(
          'UPDATE admin_users SET role = ?, password_salt = ?, password_hash = ? WHERE id = ?'
        ).run(role, hashed.salt, hashed.hash, id);
        if (existing.username !== session.username) {
          db.prepare('DELETE FROM admin_sessions WHERE user_id = ?').run(id);
        }
      } else {
        db.prepare('UPDATE admin_users SET role = ? WHERE id = ?').run(role, id);
      }

      logAudit(
        session.username,
        'UPDATE_ADMIN_USER',
        'admin_users',
        String(id),
        `Updated admin "${existing.username}" (role=${role}${newPassword ? ', password reset' : ''})`
      );
      sendJson(res, 200, { updated: true, id, role });
      return true;
    }

    // ------------------------------------------
    // USER MANAGEMENT: DELETE ADMIN DELETE /api/admin/users/admins/:id
    // ------------------------------------------
    if (pathname.startsWith('/api/admin/users/admins/') && method === 'DELETE') {
      const id = Number.parseInt(
        decodeURIComponent(pathname.slice('/api/admin/users/admins/'.length)),
        10
      );
      if (!Number.isFinite(id) || id <= 0) {
        sendJson(res, 400, { error: 'Invalid admin ID.' });
        return true;
      }
      const existing = db
        .prepare('SELECT id, username FROM admin_users WHERE id = ?')
        .get(id) as { id: number; username: string } | undefined;
      if (!existing) {
        sendJson(res, 404, { error: 'Admin account not found.' });
        return true;
      }
      if (existing.username === session.username) {
        sendJson(res, 400, { error: 'You cannot delete the currently signed-in admin account.' });
        return true;
      }
      const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM admin_users').get() as {
        cnt: number;
      };
      if (Number(countRow?.cnt || 0) <= 1) {
        sendJson(res, 400, { error: 'Cannot delete the last remaining admin account.' });
        return true;
      }

      db.prepare('DELETE FROM admin_sessions WHERE user_id = ?').run(id);
      db.prepare('DELETE FROM admin_users WHERE id = ?').run(id);
      logAudit(
        session.username,
        'DELETE_ADMIN_USER',
        'admin_users',
        String(id),
        `Deleted admin account "${existing.username}"`
      );
      sendJson(res, 200, { deleted: true, id });
      return true;
    }

    // ------------------------------------------
    // BRANDS CRUD: POST /api/brands
    // ------------------------------------------
    if (pathname === '/api/brands' && method === 'POST') {
      const body = await readJsonBody(req);
      const brandName = String(body.name || '').trim().toUpperCase();
      if (!brandName) {
        sendJson(res, 400, { error: 'Brand name is required.' });
        return true;
      }

      const now = new Date().toISOString();
      db.prepare('INSERT OR IGNORE INTO brands (name, created_at) VALUES (?, ?)').run(
        brandName,
        now
      );
      logAudit(session.username, 'CREATE_BRAND', 'brands', brandName, `Added brand ${brandName}`);

      const brandRows = db.prepare('SELECT name FROM brands ORDER BY name ASC').all() as Array<{
        name: string;
      }>;
      sendJson(res, 201, {
        brand: brandName,
        brands: brandRows.map((r) => String(r.name)),
      });
      return true;
    }

    // ------------------------------------------
    // PRODUCTS CRUD: POST /api/products
    // ------------------------------------------
    if (pathname === '/api/products' && method === 'POST') {
      const body = await readJsonBody(req);
      const id = String(body.id || `motor-${Date.now()}`).trim();
      const brand = String(body.brand || 'YAMAHA').trim().toUpperCase();
      const name = String(body.name || '').trim();
      const sku = String(body.sku || `ML-${Date.now().toString().slice(-6)}`).trim().toUpperCase();
      const categoryKey = String(body.categoryKey || 'underbone-clutch').trim();
      const categoryBadge = String(body.categoryBadge || 'FACTORY UNIT').trim().toUpperCase();
      const transmissionType = String(body.transmissionType || 'Manual Transmission').trim();
      const numericPrice = Math.max(0, Number(body.numericPrice || 0));
      const price =
        String(body.price || '').trim() ||
        `₱${numericPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      const monthlyPrice =
        String(body.monthlyPrice || '').trim() ||
        'Complete Papers (OR/CR & DOS)';
      const engineSpec = String(body.engineSpec || '155cc Liquid-Cooled 4V').trim();
      const powerSpec = String(body.powerSpec || '17.7 HP • 6-Speed').trim();
      const normalizedImages = await normalizeProductImages(
        String(body.image || '').trim(),
        body.galleryImages
      );
      const image = normalizedImages.image || '/uploads/jmc-motor-raider150-2022.jpg';
      const galleryImages = normalizedImages.galleryImages;
      const stockBranches = String(body.stockBranches || 'IN STOCK • BGC FLAGSHIP').trim().toUpperCase();
      const voucherCode = String(body.voucherCode || 'TRACK15K').trim().toUpperCase();
      const voucherDiscount = String(body.voucherDiscount || '₱15,000 Promo Voucher').trim();
      const description = String(body.description || `${brand} ${name}`).trim();

      if (!name) {
        sendJson(res, 400, { error: 'Product name is required.' });
        return true;
      }

      const defaultColorways = Array.isArray(body.colorways) && body.colorways.length > 0
        ? body.colorways
        : [
            { name: 'Factory Black', hex: '#18181B' },
            { name: 'Track Crimson', hex: '#DC2626' },
          ];

      const defaultTelemetry = Array.isArray(body.telemetrySpecs) && body.telemetrySpecs.length === 6
        ? body.telemetrySpecs
        : [
            { label: 'ENGINE ARCHITECTURE', value: engineSpec },
            { label: 'POWER & TORQUE', value: powerSpec },
            { label: 'TRANSMISSION', value: transmissionType },
            { label: 'STOCK ALLOCATION', value: stockBranches },
            { label: 'PROMO VOUCHER', value: voucherCode },
            { label: 'HOMOLOGATION SKU', value: sku },
          ];

      const isNewArrival = body.isNewArrival === undefined ? 1 : body.isNewArrival ? 1 : 0;
      const now = new Date().toISOString();
      if (brand) {
        db.prepare('INSERT OR IGNORE INTO brands (name, created_at) VALUES (?, ?)').run(brand, now);
      }
      db.prepare(
        `INSERT INTO products (
          id, sku, category_key, category_badge, transmission_type, brand, name,
          price, numeric_price, monthly_price, engine_spec, power_spec, image,
          stock_branches, voucher_code, voucher_discount, description,
          colorways_json, telemetry_specs_json, gallery_images_json, is_new_arrival, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        sku,
        categoryKey,
        categoryBadge,
        transmissionType,
        brand,
        name,
        price,
        numericPrice,
        monthlyPrice,
        engineSpec,
        powerSpec,
        image,
        stockBranches,
        voucherCode,
        voucherDiscount,
        description,
        JSON.stringify(defaultColorways),
        JSON.stringify(defaultTelemetry),
        JSON.stringify(galleryImages),
        isNewArrival,
        now,
        now
      );

      logAudit(
        session.username,
        'CREATE_PRODUCT',
        'products',
        id,
        `Created ${isNewArrival ? 'New Arrival ' : ''}${brand} ${name} (${price})`
      );
      await syncTablesToTursoNow(db, ['products', 'brands']);
      const inserted = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as Record<
        string,
        unknown
      >;
      sendJson(res, 201, { product: mapProductRow(inserted) });
      return true;
    }

    // ------------------------------------------
    // PRODUCTS QUICK TOGGLE: PATCH /api/products/:id/new-arrival
    // ------------------------------------------
    if (
      pathname.startsWith('/api/products/') &&
      pathname.endsWith('/new-arrival') &&
      method === 'PATCH'
    ) {
      const id = decodeURIComponent(
        pathname.slice('/api/products/'.length, -'/new-arrival'.length)
      );
      const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as
        | Record<string, unknown>
        | undefined;
      if (!existing) {
        sendJson(res, 404, { error: 'Product not found.' });
        return true;
      }
      const body = await readJsonBody(req);
      const nextFlag =
        body.isNewArrival !== undefined
          ? body.isNewArrival
            ? 1
            : 0
          : Number(existing.is_new_arrival ?? 1) !== 0
            ? 0
            : 1;
      const now = new Date().toISOString();
      db.prepare('UPDATE products SET is_new_arrival = ?, updated_at = ? WHERE id = ?').run(
        nextFlag,
        now,
        id
      );
      logAudit(
        session.username,
        'UPDATE_PRODUCT',
        'products',
        id,
        `${nextFlag ? 'Featured' : 'Removed'} ${String(existing.brand)} ${String(existing.name)} ${nextFlag ? 'in' : 'from'} New Arrivals`
      );
      const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as Record<
        string,
        unknown
      >;
      sendJson(res, 200, { product: mapProductRow(updated) });
      return true;
    }

    // ------------------------------------------
    // PRODUCTS CRUD: PUT /api/products/:id
    // ------------------------------------------
    if (pathname.startsWith('/api/products/') && method === 'PUT') {
      const id = decodeURIComponent(pathname.slice('/api/products/'.length));
      const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as
        | Record<string, unknown>
        | undefined;
      if (!existing) {
        sendJson(res, 404, { error: 'Product not found.' });
        return true;
      }

      const body = await readJsonBody(req);
      const brand = String(body.brand ?? existing.brand).trim().toUpperCase();
      const name = String(body.name ?? existing.name).trim();
      const sku = String(body.sku ?? existing.sku).trim().toUpperCase();
      const categoryKey = String(body.categoryKey ?? existing.category_key).trim();
      const categoryBadge = String(body.categoryBadge ?? existing.category_badge).trim().toUpperCase();
      const transmissionType = String(body.transmissionType ?? existing.transmission_type).trim();
      const numericPrice = Math.max(0, Number(body.numericPrice ?? existing.numeric_price));
      const price =
        String(body.price ?? '').trim() ||
        `₱${numericPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      const monthlyPrice =
        String(body.monthlyPrice ?? existing.monthly_price).trim() ||
        'Complete Papers (OR/CR & DOS)';
      const engineSpec = String(body.engineSpec ?? existing.engine_spec).trim();
      const powerSpec = String(body.powerSpec ?? existing.power_spec).trim();
      const existingGallery = (() => {
        try {
          const parsed = JSON.parse(String(existing.gallery_images_json || '[]'));
          return Array.isArray(parsed) ? parsed : [];
        } catch {
          return [];
        }
      })();
      const normalizedImages = await normalizeProductImages(
        String(body.image ?? existing.image).trim(),
        body.galleryImages !== undefined ? body.galleryImages : existingGallery
      );
      const image = normalizedImages.image || String(existing.image || '');
      const galleryImages = normalizedImages.galleryImages;
      const stockBranches = String(body.stockBranches ?? existing.stock_branches).trim().toUpperCase();
      const voucherCode = String(body.voucherCode ?? existing.voucher_code).trim().toUpperCase();
      const voucherDiscount = String(body.voucherDiscount ?? existing.voucher_discount).trim();
      const description = String(body.description ?? existing.description).trim();
      const isNewArrival =
        body.isNewArrival === undefined
          ? existing.is_new_arrival === undefined || existing.is_new_arrival === null
            ? 1
            : Number(existing.is_new_arrival) !== 0
              ? 1
              : 0
          : body.isNewArrival
            ? 1
            : 0;

      const now = new Date().toISOString();
      if (brand) {
        db.prepare('INSERT OR IGNORE INTO brands (name, created_at) VALUES (?, ?)').run(brand, now);
      }
      db.prepare(
        `UPDATE products SET
          sku = ?, category_key = ?, category_badge = ?, transmission_type = ?,
          brand = ?, name = ?, price = ?, numeric_price = ?, monthly_price = ?,
          engine_spec = ?, power_spec = ?, image = ?, stock_branches = ?,
          voucher_code = ?, voucher_discount = ?, description = ?, gallery_images_json = ?,
          is_new_arrival = ?, updated_at = ?
        WHERE id = ?`
      ).run(
        sku,
        categoryKey,
        categoryBadge,
        transmissionType,
        brand,
        name,
        price,
        numericPrice,
        monthlyPrice,
        engineSpec,
        powerSpec,
        image,
        stockBranches,
        voucherCode,
        voucherDiscount,
        description,
        JSON.stringify(galleryImages),
        isNewArrival,
        now,
        id
      );

      logAudit(session.username, 'UPDATE_PRODUCT', 'products', id, `Updated ${brand} ${name} (${price})`);
      await syncTablesToTursoNow(db, ['products', 'brands']);
      const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as Record<
        string,
        unknown
      >;
      sendJson(res, 200, { product: mapProductRow(updated) });
      return true;
    }

    // ------------------------------------------
    // PRODUCTS CRUD: DELETE /api/products/:id
    // ------------------------------------------
    if (pathname.startsWith('/api/products/') && method === 'DELETE') {
      const id = decodeURIComponent(pathname.slice('/api/products/'.length));
      const existing = db
        .prepare('SELECT brand, name, image, gallery_images_json FROM products WHERE id = ?')
        .get(id) as
        | { brand: string; name: string; image: string; gallery_images_json: string }
        | undefined;
      if (!existing) {
        sendJson(res, 404, { error: 'Product not found.' });
        return true;
      }

      db.prepare('DELETE FROM products WHERE id = ?').run(id);
      if (isCloudinaryConfigured()) {
        const urlsToClean: string[] = [];
        if (existing.image) urlsToClean.push(existing.image);
        try {
          const parsedGallery = JSON.parse(existing.gallery_images_json || '[]');
          if (Array.isArray(parsedGallery)) {
            for (const g of parsedGallery) {
              if (typeof g === 'string' && g) urlsToClean.push(g);
            }
          }
        } catch {
          // ignore malformed JSON
        }
        for (const u of urlsToClean) {
          void deleteCloudinaryImageByUrl(u);
        }
      }
      logAudit(
        session.username,
        'DELETE_PRODUCT',
        'products',
        id,
        `Deleted ${existing.brand} ${existing.name}`
      );
      await syncTablesToTursoNow(db, ['products', 'brands', 'sale_campaign_items']);
      sendJson(res, 200, { deletedId: id });
      return true;
    }

    // ------------------------------------------
    // HERO SLIDES CRUD: POST /api/hero-slides
    // ------------------------------------------
    if (pathname === '/api/hero-slides' && method === 'POST') {
      const body = await readJsonBody(req);
      const id = String(body.id || `slide-${Date.now()}`).trim();
      const makeFirst = Boolean(body.makeFirst);
      const maxOrderRow = db
        .prepare('SELECT COALESCE(MAX(sort_order), 0) AS maxOrd FROM hero_slides')
        .get() as { maxOrd: number };
      let sortOrder = Number(body.sortOrder ?? (makeFirst ? 1 : maxOrderRow.maxOrd + 1));
      if (!Number.isFinite(sortOrder) || sortOrder < 1) {
        sortOrder = makeFirst ? 1 : maxOrderRow.maxOrd + 1;
      }
      if (makeFirst || sortOrder === 1) {
        db.prepare('UPDATE hero_slides SET sort_order = sort_order + 1').run();
        sortOrder = 1;
      }
      const categoryKey = String(body.categoryKey || 'NEW ARRIVALS').trim().toUpperCase();
      const brandBox = String(body.brandBox || 'JMC CARMOTO').trim();
      const bigNumber = String(body.bigNumber || 'FEATURED').trim().toUpperCase();
      const headlineSuffix = String(body.headlineSuffix || '2026').trim().toUpperCase();
      const badgeText = String(
        body.badgeText ||
          'Celebrate the ride with JMC CarMoto — Registered, Complete Papers & Ready to Ride.'
      ).trim();
      const image = String(body.image || '/uploads/jmc-hero-banner-1.jpg').trim();
      const imageFit = String(body.imageFit || 'cover').trim() === 'contain' ? 'contain' : 'cover';
      const imagePosition = String(body.imagePosition || 'center center').trim() || 'center center';
      const rawScale = Number(body.imageScale ?? 100);
      const imageScale = Number.isFinite(rawScale) ? Math.min(200, Math.max(50, Math.round(rawScale))) : 100;
      const tier1Label = String(body.tier1Label || 'OFFICIAL DEALERSHIP').trim();
      const tier1Title = String(body.tier1Title || 'JMC CARMOTO').trim();
      const tier1MinLabel = String(body.tier1MinLabel || 'Selected Units & Big Bikes').trim();
      const tier1MinAmount = String(body.tier1MinAmount || 'CASH READY').trim();
      const tier1Code = String(body.tier1Code || 'JMCMOTO').trim().toUpperCase();
      const tier2Label = String(body.tier2Label || 'FREE HELMET & FULL TANK').trim();
      const tier2Title = String(body.tier2Title || 'COMPLETE PAPERS').trim();
      const tier2MinLabel = String(body.tier2MinLabel || 'Nationwide Financing Available').trim();
      const tier2MinAmount = String(body.tier2MinAmount || 'WITH WARRANTY').trim();
      const tier2Code = String(body.tier2Code || 'JMC2026').trim().toUpperCase();
      const dateRange = String(body.dateRange || 'TORIL & POLOMOLOK').trim();
      const countdownText = String(body.countdownText || 'ready for release').trim();
      const ctaText = String(body.ctaText || 'Shop Featured Collection').trim();
      const finePrint = String(
        body.finePrint || '*All units Registered, Good Condition, Complete Papers & With Warranty.'
      ).trim();
      const watermark = String(body.watermark || 'CARMOTO').trim().toUpperCase();

      const now = new Date().toISOString();
      db.prepare(
        `INSERT INTO hero_slides (
          id, sort_order, category_key, brand_box, big_number, headline_suffix, badge_text, image,
          tier1_label, tier1_title, tier1_min_label, tier1_min_amount, tier1_code,
          tier2_label, tier2_title, tier2_min_label, tier2_min_amount, tier2_code,
          date_range, countdown_text, cta_text, fine_print, watermark,
          image_fit, image_position, image_scale, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        sortOrder,
        categoryKey,
        brandBox,
        bigNumber,
        headlineSuffix,
        badgeText,
        image,
        tier1Label,
        tier1Title,
        tier1MinLabel,
        tier1MinAmount,
        tier1Code,
        tier2Label,
        tier2Title,
        tier2MinLabel,
        tier2MinAmount,
        tier2Code,
        dateRange,
        countdownText,
        ctaText,
        finePrint,
        watermark,
        imageFit,
        imagePosition,
        imageScale,
        now
      );

      logAudit(
        session.username,
        'CREATE_SLIDE',
        'hero_slides',
        id,
        `Created slide ${bigNumber} ${headlineSuffix}`
      );
      await syncTablesToTursoNow(db, ['hero_slides']);
      const inserted = db.prepare('SELECT * FROM hero_slides WHERE id = ?').get(id) as Record<
        string,
        unknown
      >;
      sendJson(res, 201, { slide: mapSlideRow(inserted) });
      return true;
    }

    // ------------------------------------------
    // HERO SLIDES REORDER: PUT /api/hero-slides/reorder
    // ------------------------------------------
    if (pathname === '/api/hero-slides/reorder' && method === 'PUT') {
      const body = await readJsonBody(req);
      const orderedIds = Array.isArray(body.orderedIds)
        ? body.orderedIds.map((v: unknown) => String(v).trim()).filter(Boolean)
        : [];
      if (orderedIds.length === 0) {
        sendJson(res, 400, { error: 'orderedIds array is required.' });
        return true;
      }
      const now = new Date().toISOString();
      const updateStmt = db.prepare(
        'UPDATE hero_slides SET sort_order = ?, updated_at = ? WHERE id = ?'
      );
      orderedIds.forEach((slideId: string, idx: number) => {
        updateStmt.run(idx + 1, now, slideId);
      });

      // Ensure any remaining slides not in orderedIds stay cleanly ordered after
      const allRows = db
        .prepare('SELECT id FROM hero_slides ORDER BY sort_order ASC, rowid ASC')
        .all() as Array<{ id: string }>;
      allRows.forEach((r, idx) => {
        updateStmt.run(idx + 1, now, r.id);
      });

      logAudit(
        session.username,
        'REORDER_SLIDES',
        'hero_slides',
        orderedIds[0] || 'main',
        `Updated hero banner display order (${orderedIds.length} slides)`
      );
      await syncTablesToTursoNow(db, ['hero_slides']);
      const rows = db
        .prepare('SELECT * FROM hero_slides ORDER BY sort_order ASC, rowid ASC')
        .all() as Array<Record<string, unknown>>;
      sendJson(res, 200, { slides: rows.map(mapSlideRow) });
      return true;
    }

    // ------------------------------------------
    // HERO SLIDES CRUD: PUT /api/hero-slides/:id
    // ------------------------------------------
    if (pathname.startsWith('/api/hero-slides/') && method === 'PUT') {
      const id = decodeURIComponent(pathname.slice('/api/hero-slides/'.length));
      const existing = db.prepare('SELECT * FROM hero_slides WHERE id = ?').get(id) as
        | Record<string, unknown>
        | undefined;
      if (!existing) {
        sendJson(res, 404, { error: 'Hero slide not found.' });
        return true;
      }

      const body = await readJsonBody(req);
      const sortOrder = Number(body.sortOrder ?? existing.sort_order);
      const categoryKey = String(body.categoryKey ?? existing.category_key).trim().toUpperCase();
      const brandBox = String(body.brandBox ?? existing.brand_box).trim();
      const bigNumber = String(body.bigNumber ?? existing.big_number).trim().toUpperCase();
      const headlineSuffix = String(body.headlineSuffix ?? existing.headline_suffix).trim().toUpperCase();
      const badgeText = String(body.badgeText ?? existing.badge_text).trim();
      const image = String(body.image ?? existing.image).trim();
      const imageFit =
        String(body.imageFit ?? existing.image_fit ?? 'contain').trim() === 'cover'
          ? 'cover'
          : 'contain';
      const imagePosition =
        String(body.imagePosition ?? existing.image_position ?? 'center center').trim() ||
        'center center';
      const rawScale = Number(body.imageScale ?? existing.image_scale ?? 100);
      const imageScale = Number.isFinite(rawScale) ? Math.min(200, Math.max(50, Math.round(rawScale))) : 100;
      const tier1Label = String(body.tier1Label ?? existing.tier1_label).trim();
      const tier1Title = String(body.tier1Title ?? existing.tier1_title).trim();
      const tier1MinLabel = String(body.tier1MinLabel ?? existing.tier1_min_label).trim();
      const tier1MinAmount = String(body.tier1MinAmount ?? existing.tier1_min_amount).trim();
      const tier1Code = String(body.tier1Code ?? existing.tier1_code).trim().toUpperCase();
      const tier2Label = String(body.tier2Label ?? existing.tier2_label).trim();
      const tier2Title = String(body.tier2Title ?? existing.tier2_title).trim();
      const tier2MinLabel = String(body.tier2MinLabel ?? existing.tier2_min_label).trim();
      const tier2MinAmount = String(body.tier2MinAmount ?? existing.tier2_min_amount).trim();
      const tier2Code = String(body.tier2Code ?? existing.tier2_code).trim().toUpperCase();
      const dateRange = String(body.dateRange ?? existing.date_range).trim();
      const countdownText = String(body.countdownText ?? existing.countdown_text).trim();
      const ctaText = String(body.ctaText ?? existing.cta_text).trim();
      const finePrint = String(body.finePrint ?? existing.fine_print).trim();
      const watermark = String(body.watermark ?? existing.watermark).trim().toUpperCase();

      const now = new Date().toISOString();
      db.prepare(
        `UPDATE hero_slides SET
          sort_order = ?, category_key = ?, brand_box = ?, big_number = ?, headline_suffix = ?,
          badge_text = ?, image = ?, tier1_label = ?, tier1_title = ?, tier1_min_label = ?,
          tier1_min_amount = ?, tier1_code = ?, tier2_label = ?, tier2_title = ?,
          tier2_min_label = ?, tier2_min_amount = ?, tier2_code = ?, date_range = ?,
          countdown_text = ?, cta_text = ?, fine_print = ?, watermark = ?,
          image_fit = ?, image_position = ?, image_scale = ?, updated_at = ?
        WHERE id = ?`
      ).run(
        sortOrder,
        categoryKey,
        brandBox,
        bigNumber,
        headlineSuffix,
        badgeText,
        image,
        tier1Label,
        tier1Title,
        tier1MinLabel,
        tier1MinAmount,
        tier1Code,
        tier2Label,
        tier2Title,
        tier2MinLabel,
        tier2MinAmount,
        tier2Code,
        dateRange,
        countdownText,
        ctaText,
        finePrint,
        watermark,
        imageFit,
        imagePosition,
        imageScale,
        now,
        id
      );

      logAudit(
        session.username,
        'UPDATE_SLIDE',
        'hero_slides',
        id,
        `Updated slide ${bigNumber} ${headlineSuffix}`
      );
      await syncTablesToTursoNow(db, ['hero_slides']);
      const updated = db.prepare('SELECT * FROM hero_slides WHERE id = ?').get(id) as Record<
        string,
        unknown
      >;
      sendJson(res, 200, { slide: mapSlideRow(updated) });
      return true;
    }

    // ------------------------------------------
    // HERO SLIDES CRUD: DELETE /api/hero-slides/:id
    // ------------------------------------------
    if (pathname.startsWith('/api/hero-slides/') && method === 'DELETE') {
      const id = decodeURIComponent(pathname.slice('/api/hero-slides/'.length));
      const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM hero_slides').get() as {
        cnt: number;
      };
      if (countRow.cnt <= 1) {
        sendJson(res, 400, { error: 'Cannot delete the last remaining hero slide.' });
        return true;
      }

      const existing = db
        .prepare('SELECT big_number, headline_suffix FROM hero_slides WHERE id = ?')
        .get(id) as { big_number: string; headline_suffix: string } | undefined;
      if (!existing) {
        sendJson(res, 404, { error: 'Hero slide not found.' });
        return true;
      }

      db.prepare('DELETE FROM hero_slides WHERE id = ?').run(id);
      logAudit(
        session.username,
        'DELETE_SLIDE',
        'hero_slides',
        id,
        `Deleted slide ${existing.big_number} ${existing.headline_suffix}`
      );
      await syncTablesToTursoNow(db, ['hero_slides']);
      sendJson(res, 200, { deletedId: id });
      return true;
    }

    // ------------------------------------------
    // SHORT REELS CRUD: POST /api/short-reels
    // ------------------------------------------
    if (pathname === '/api/short-reels' && method === 'POST') {
      const body = await readJsonBody(req);
      const id = String(body.id || `reel-${Date.now()}`).trim();
      const videoUrl = String(body.videoUrl || '').trim();
      const title = String(body.title || '').trim() || 'Moto Locker Official Reel';

      if (!videoUrl) {
        sendJson(res, 400, { error: 'Social media video URL is required.' });
        return true;
      }

      const maxOrderRow = db
        .prepare('SELECT COALESCE(MAX(sort_order), 0) AS maxOrd FROM short_reels')
        .get() as { maxOrd: number };
      const sortOrder = Number(body.sortOrder ?? maxOrderRow.maxOrd + 1);
      const bikeModel = String(body.bikeModel || 'Moto Locker Feature').trim();
      const tag = String(body.tag || '#MotoLockerPH #ShortReels').trim();
      const badge = String(body.badge || 'SOCIAL REEL').trim().toUpperCase();
      const posterUrl = String(body.posterUrl || '/uploads/jmc-reel-1.jpg').trim();
      const numericLikes = Number(body.numericLikes ?? 1200) || 1200;
      const likes = String(body.likes || '1.2k').trim();
      const comments = String(body.comments || '48').trim();
      const shares = String(body.shares || '120').trim();
      const views = String(body.views || '12.5K').trim();
      const audioTrack = String(body.audioTrack || 'Original Social Audio 🎵').trim();
      const dateLabel = String(body.date || 'Just now').trim();

      const now = new Date().toISOString();
      db.prepare(
        `INSERT INTO short_reels (
          id, sort_order, title, bike_model, tag, badge, video_url, poster_url,
          likes, numeric_likes, comments, shares, views, audio_track, date_label, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        sortOrder,
        title,
        bikeModel,
        tag,
        badge,
        videoUrl,
        posterUrl,
        likes,
        numericLikes,
        comments,
        shares,
        views,
        audioTrack,
        dateLabel,
        now
      );

      logAudit(
        session.username,
        'CREATE_REEL',
        'short_reels',
        id,
        `Added short reel "${title.slice(0, 45)}"`
      );
      await syncTablesToTursoNow(db, ['short_reels']);
      const inserted = db.prepare('SELECT * FROM short_reels WHERE id = ?').get(id) as Record<
        string,
        unknown
      >;
      sendJson(res, 201, { reel: mapReelRow(inserted) });
      return true;
    }

    // ------------------------------------------
    // SHORT REELS CRUD: PUT /api/short-reels/:id
    // ------------------------------------------
    if (pathname.startsWith('/api/short-reels/') && method === 'PUT') {
      const id = decodeURIComponent(pathname.slice('/api/short-reels/'.length));
      const existing = db.prepare('SELECT * FROM short_reels WHERE id = ?').get(id) as
        | Record<string, unknown>
        | undefined;
      if (!existing) {
        sendJson(res, 404, { error: 'Short reel not found.' });
        return true;
      }

      const body = await readJsonBody(req);
      const sortOrder = Number(body.sortOrder ?? existing.sort_order);
      const videoUrl = String(body.videoUrl ?? existing.video_url).trim();
      const title = String(body.title ?? existing.title ?? '').trim() || 'Moto Locker Official Reel';
      const bikeModel = String(body.bikeModel ?? existing.bike_model).trim();
      const tag = String(body.tag ?? existing.tag).trim();
      const badge = String(body.badge ?? existing.badge).trim().toUpperCase();
      const posterUrl = String(body.posterUrl ?? existing.poster_url).trim();
      const likes = String(body.likes ?? existing.likes).trim();
      const numericLikes = Number(body.numericLikes ?? existing.numeric_likes) || 0;
      const comments = String(body.comments ?? existing.comments).trim();
      const shares = String(body.shares ?? existing.shares).trim();
      const views = String(body.views ?? existing.views).trim();
      const audioTrack = String(body.audioTrack ?? existing.audio_track).trim();
      const dateLabel = String(body.date ?? existing.date_label).trim();

      if (!videoUrl) {
        sendJson(res, 400, { error: 'Social media video URL is required.' });
        return true;
      }

      const now = new Date().toISOString();
      db.prepare(
        `UPDATE short_reels SET
          sort_order = ?, title = ?, bike_model = ?, tag = ?, badge = ?,
          video_url = ?, poster_url = ?, likes = ?, numeric_likes = ?,
          comments = ?, shares = ?, views = ?, audio_track = ?, date_label = ?, updated_at = ?
        WHERE id = ?`
      ).run(
        sortOrder,
        title,
        bikeModel,
        tag,
        badge,
        videoUrl,
        posterUrl,
        likes,
        numericLikes,
        comments,
        shares,
        views,
        audioTrack,
        dateLabel,
        now,
        id
      );

      logAudit(
        session.username,
        'UPDATE_REEL',
        'short_reels',
        id,
        `Updated short reel "${title.slice(0, 45)}"`
      );
      await syncTablesToTursoNow(db, ['short_reels']);
      const updated = db.prepare('SELECT * FROM short_reels WHERE id = ?').get(id) as Record<
        string,
        unknown
      >;
      sendJson(res, 200, { reel: mapReelRow(updated) });
      return true;
    }

    // ------------------------------------------
    // SHORT REELS CRUD: DELETE /api/short-reels/:id
    // ------------------------------------------
    if (pathname.startsWith('/api/short-reels/') && method === 'DELETE') {
      const id = decodeURIComponent(pathname.slice('/api/short-reels/'.length));
      const existing = db.prepare('SELECT title FROM short_reels WHERE id = ?').get(id) as
        | { title: string }
        | undefined;
      if (!existing) {
        sendJson(res, 404, { error: 'Short reel not found.' });
        return true;
      }

      db.prepare('DELETE FROM short_reels WHERE id = ?').run(id);
      logAudit(
        session.username,
        'DELETE_REEL',
        'short_reels',
        id,
        `Deleted short reel "${existing.title.slice(0, 45)}"`
      );
      await syncTablesToTursoNow(db, ['short_reels']);
      sendJson(res, 200, { deletedId: id });
      return true;
    }

    // ------------------------------------------
    // WEBSITE PROFILE UPDATE: PUT /api/site-profile
    // ------------------------------------------
    if (pathname === '/api/site-profile' && method === 'PUT') {
      const existing =
        (db.prepare("SELECT * FROM site_profile WHERE id = 'main'").get() as
          | Record<string, unknown>
          | undefined) || {};
      const body = await readJsonBody(req);
      const siteName = String(body.siteName ?? existing.site_name ?? 'JMC CARMOTO').trim() || 'JMC CARMOTO';
      const tagline = String(body.tagline ?? existing.tagline ?? 'WE BUY • WE SELL • WE TRADE').trim();
      const logoUrl = String(body.logoUrl ?? existing.logo_url ?? '/uploads/jmc-carmoto-logo.png').trim();
      const topAnnouncement = String(
        body.topAnnouncement ??
          existing.top_announcement ??
          'We Buy / We Sell / We Trade • Registered Cars & Motorcycles in Toril & Polomolok — Call 0976-590-7044!'
      ).trim();
      const contactPhone = String(
        body.contactPhone ?? existing.contact_phone ?? '0976-590-7044 / 0926-590-1891'
      ).trim();
      const contactEmail = String(
        body.contactEmail ?? existing.contact_email ?? 'jmccarmoto055@gmail.com'
      ).trim();
      const operationalHours = String(
        body.operationalHours ?? existing.operational_hours ?? 'Monday - Sunday, 8:00 AM - 7:00 PM PHT'
      ).trim();
      const addressLine = String(
        body.addressLine ?? existing.address_line ?? 'Toril, Davao City & Polomolok, South Cotabato'
      ).trim();
      const facebookUrl = String(
        body.facebookUrl ?? existing.facebook_url ?? 'https://www.facebook.com/jmccarmoto055'
      ).trim();
      const instagramUrl = String(body.instagramUrl ?? existing.instagram_url ?? '').trim();
      const tiktokUrl = String(body.tiktokUrl ?? existing.tiktok_url ?? '').trim();
      const youtubeUrl = String(body.youtubeUrl ?? existing.youtube_url ?? '').trim();
      const rawGoogleReview = String(
        body.googleReviewUrl ?? existing.google_review_url ?? ''
      ).trim();
      const googleReviewUrl =
        rawGoogleReview && !/^https?:\/\//i.test(rawGoogleReview) && /^[A-Za-z0-9_-]{12,}$/.test(rawGoogleReview)
          ? `https://search.google.com/local/writereview?placeid=${encodeURIComponent(rawGoogleReview)}`
          : rawGoogleReview;
      const aboutBadge = String(
        body.aboutBadge ?? existing.about_badge ?? '[ OFFICIAL DEALERSHIP • TORIL & POLOMOLOK ]'
      ).trim();
      const aboutDescription = String(
        body.aboutDescription ??
          existing.about_description ??
          'JMC CarMoto is Mindanao’s trusted dealership for quality pre-owned cars, 4x4 pickups, SUVs, scooters, underbones, and big bikes.'
      ).trim();
      let existingAboutSection: unknown = undefined;
      if (typeof existing.about_section_json === 'string' && existing.about_section_json.trim()) {
        try {
          existingAboutSection = JSON.parse(existing.about_section_json);
        } catch {
          existingAboutSection = undefined;
        }
      }
      const aboutSection = normalizeAboutSection(
        body.aboutSection !== undefined ? body.aboutSection : existingAboutSection,
        siteName,
        addressLine,
        aboutDescription
      );
      const aboutSectionJson = JSON.stringify(aboutSection);
      let existingHeroStrip: unknown = undefined;
      if (typeof existing.hero_strip_json === 'string' && existing.hero_strip_json.trim()) {
        try {
          existingHeroStrip = JSON.parse(existing.hero_strip_json);
        } catch {
          existingHeroStrip = undefined;
        }
      }
      const heroStripCards = normalizeHeroStripCards(
        body.heroStripCards !== undefined ? body.heroStripCards : existingHeroStrip,
        siteName
      );
      const heroStripJson = JSON.stringify(heroStripCards);
      let existingMapLocations: unknown = undefined;
      if (typeof existing.map_locations_json === 'string' && existing.map_locations_json.trim()) {
        try {
          existingMapLocations = JSON.parse(existing.map_locations_json);
        } catch {
          existingMapLocations = undefined;
        }
      }
      const mapLocations = normalizeMapLocations(
        body.mapLocations !== undefined ? body.mapLocations : existingMapLocations
      );
      const mapLocationsJson = JSON.stringify(mapLocations);
      let existingPopupAnnouncement: unknown = undefined;
      if (
        typeof existing.popup_announcement_json === 'string' &&
        existing.popup_announcement_json.trim()
      ) {
        try {
          existingPopupAnnouncement = JSON.parse(existing.popup_announcement_json);
        } catch {
          existingPopupAnnouncement = undefined;
        }
      }
      const popupAnnouncement = normalizePopupAnnouncement(
        body.popupAnnouncement !== undefined ? body.popupAnnouncement : existingPopupAnnouncement,
        siteName
      );
      const popupAnnouncementJson = JSON.stringify(popupAnnouncement);
      const copyrightText = String(
        body.copyrightText ??
          existing.copyright_text ??
          '© 2026 JMC CARMOTO. WE BUY, WE SELL & WE TRADE QUALITY CARS & MOTORCYCLES. ALL RIGHTS RESERVED.'
      ).trim();

      const now = new Date().toISOString();
      db.prepare(
        `INSERT OR REPLACE INTO site_profile (
          id, site_name, tagline, logo_url, top_announcement, contact_phone, contact_email,
          operational_hours, address_line, facebook_url, instagram_url, tiktok_url, youtube_url, google_review_url,
          about_badge, about_description, about_section_json, hero_strip_json, map_locations_json, popup_announcement_json, copyright_text, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        'main',
        siteName,
        tagline,
        logoUrl,
        topAnnouncement,
        contactPhone,
        contactEmail,
        operationalHours,
        addressLine,
        facebookUrl,
        instagramUrl,
        tiktokUrl,
        youtubeUrl,
        googleReviewUrl,
        aboutBadge,
        aboutDescription,
        aboutSectionJson,
        heroStripJson,
        mapLocationsJson,
        popupAnnouncementJson,
        copyrightText,
        now
      );

      logAudit(
        session.username,
        'UPDATE_SITE_PROFILE',
        'site_profile',
        'main',
        `Updated website profile for "${siteName}"`
      );
      await syncTablesToTursoNow(db, ['site_profile']);
      const updated = db
        .prepare("SELECT * FROM site_profile WHERE id = 'main'")
        .get() as Record<string, unknown>;
      sendJson(res, 200, { profile: mapSiteProfileRow(updated) });
      return true;
    }

    // ------------------------------------------
    // HERO BOTTOM PROMO STRIP UPDATE: PUT /api/hero-strip
    // ------------------------------------------
    if (pathname === '/api/hero-strip' && method === 'PUT') {
      const existing =
        (db.prepare("SELECT * FROM site_profile WHERE id = 'main'").get() as
          | Record<string, unknown>
          | undefined) || {};
      const body = await readJsonBody(req);
      const siteName = String(existing.site_name || 'JMC CARMOTO');
      const heroStripCards = normalizeHeroStripCards(body.cards ?? body.heroStripCards, siteName);
      const heroStripJson = JSON.stringify(heroStripCards);
      const now = new Date().toISOString();

      db.prepare(
        `UPDATE site_profile SET hero_strip_json = ?, updated_at = ? WHERE id = 'main'`
      ).run(heroStripJson, now);

      logAudit(
        session.username,
        'UPDATE_HERO_STRIP',
        'hero_strip',
        'main',
        `Updated 4-card Hero Bottom Promo Strip`
      );
      const updated = db
        .prepare("SELECT * FROM site_profile WHERE id = 'main'")
        .get() as Record<string, unknown>;
      await syncTablesToTursoNow(db, ['site_profile']);
      sendJson(res, 200, {
        cards: heroStripCards,
        profile: mapSiteProfileRow(updated),
      });
      return true;
    }

    // ------------------------------------------
    // POP-UP ANNOUNCEMENT UPDATE: PUT /api/popup-announcement
    // ------------------------------------------
    if (pathname === '/api/popup-announcement' && method === 'PUT') {
      const existing =
        (db.prepare("SELECT * FROM site_profile WHERE id = 'main'").get() as
          | Record<string, unknown>
          | undefined) || {};
      const body = await readJsonBody(req);
      const siteName = String(existing.site_name || 'JMC CARMOTO');
      const popupAnnouncement = normalizePopupAnnouncement(
        body.popupAnnouncement ?? body,
        siteName
      );
      const popupAnnouncementJson = JSON.stringify(popupAnnouncement);
      const now = new Date().toISOString();

      db.prepare(
        `UPDATE site_profile SET popup_announcement_json = ?, updated_at = ? WHERE id = 'main'`
      ).run(popupAnnouncementJson, now);

      logAudit(
        session.username,
        'UPDATE_POPUP_ANNOUNCEMENT',
        'popup_announcement',
        'main',
        `${popupAnnouncement.enabled ? 'Enabled' : 'Disabled'} storefront pop-up announcement "${popupAnnouncement.title}"`
      );
      await syncTablesToTursoNow(db, ['site_profile']);
      const updated = db
        .prepare("SELECT * FROM site_profile WHERE id = 'main'")
        .get() as Record<string, unknown>;
      sendJson(res, 200, {
        popupAnnouncement,
        profile: mapSiteProfileRow(updated),
      });
      return true;
    }

    // ------------------------------------------
    // SALE CAMPAIGNS CRUD: GET / POST / PUT / DELETE /api/admin/sales
    // ------------------------------------------
    if (pathname === '/api/admin/sales' && method === 'GET') {
      sendJson(res, 200, { campaigns: listAllSaleCampaigns() });
      return true;
    }

    if (pathname === '/api/admin/sales' && method === 'POST') {
      const body = await readJsonBody(req);
      const name = String(body.name || '').trim();
      if (!name) {
        sendJson(res, 400, { error: 'Campaign name is required.' });
        return true;
      }
      const id =
        String(body.id || '').trim() ||
        `sale-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const badgeText = String(body.badgeText || 'ON SALE').trim() || 'ON SALE';
      const description = String(body.description || '').trim();
      const defaultDiscountType =
        String(body.defaultDiscountType) === 'fixed_off' ? 'fixed_off' : 'percent';
      const defaultDiscountValue = Math.max(0, Number(body.defaultDiscountValue || 0));
      const defaultPromoDownpayment = String(body.defaultPromoDownpayment || '').trim();
      const isActive = body.isActive ? 1 : 0;
      const startsAt = String(body.startsAt || '').trim();
      const endsAt = String(body.endsAt || '').trim();
      const now = new Date().toISOString();

      db.prepare(
        `INSERT INTO sale_campaigns (
          id, name, badge_text, description, default_discount_type, default_discount_value,
          default_promo_downpayment, is_active, starts_at, ends_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        name,
        badgeText,
        description,
        defaultDiscountType,
        defaultDiscountValue,
        defaultPromoDownpayment,
        isActive,
        startsAt,
        endsAt,
        now,
        now
      );

      if (Array.isArray(body.items) && body.items.length > 0) {
        const validProductIds = new Set(
          (db.prepare('SELECT id FROM products').all() as Array<{ id: string }>).map((r) =>
            String(r.id)
          )
        );
        const insertItem = db.prepare(
          `INSERT OR REPLACE INTO sale_campaign_items (
            id, campaign_id, product_id, override_type, override_value, promo_downpayment, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        );
        for (const rawItem of body.items as Array<Record<string, unknown>>) {
          const productId = String(rawItem.productId || '').trim();
          if (!productId || !validProductIds.has(productId)) continue;
          const oType = String(rawItem.overrideType || 'inherit');
          const safeType = ['inherit', 'percent', 'fixed_off', 'exact_price'].includes(oType)
            ? oType
            : 'inherit';
          const oVal = Math.max(0, Number(rawItem.overrideValue || 0));
          const promoDp = String(rawItem.promoDownpayment || '').trim();
          insertItem.run(`${id}::${productId}`, id, productId, safeType, oVal, promoDp, now, now);
        }
      }

      logAudit(
        session.username,
        'CREATE_SALE_CAMPAIGN',
        'sale_campaign',
        id,
        `Created sale campaign "${name}" (${isActive ? 'LIVE' : 'PAUSED'})`
      );
      await syncTablesToTursoNow(db, ['sale_campaigns', 'sale_campaign_items', 'audit_logs']);
      const campaigns = listAllSaleCampaigns();
      sendJson(res, 201, {
        campaign: campaigns.find((c) => c.id === id) || null,
        campaigns,
      });
      return true;
    }

    const saleBulkAddMatch = pathname.match(/^\/api\/admin\/sales\/([^/]+)\/items\/bulk-add$/);
    if (saleBulkAddMatch && method === 'POST') {
      const campaignId = decodeURIComponent(saleBulkAddMatch[1]);
      const existing = db
        .prepare('SELECT id, name FROM sale_campaigns WHERE id = ?')
        .get(campaignId) as { id: string; name: string } | undefined;
      if (!existing) {
        sendJson(res, 404, { error: 'Sale campaign not found.' });
        return true;
      }
      const body = await readJsonBody(req);
      const productIds = Array.isArray(body.productIds)
        ? body.productIds.map((x) => String(x || '').trim()).filter(Boolean)
        : [];
      if (productIds.length === 0) {
        sendJson(res, 400, { error: 'Select at least one product to add.' });
        return true;
      }

      const now = new Date().toISOString();
      const validProductIds = new Set(
        (db.prepare('SELECT id FROM products').all() as Array<{ id: string }>).map((r) =>
          String(r.id)
        )
      );
      const insertOrIgnore = db.prepare(
        `INSERT OR IGNORE INTO sale_campaign_items (
          id, campaign_id, product_id, override_type, override_value, created_at, updated_at
        ) VALUES (?, ?, ?, 'inherit', 0, ?, ?)`
      );
      let addedCount = 0;
      for (const pid of productIds) {
        if (!validProductIds.has(pid)) continue;
        const info = insertOrIgnore.run(`${campaignId}::${pid}`, campaignId, pid, now, now);
        if (Number(info.changes || 0) > 0) addedCount += 1;
      }
      db.prepare('UPDATE sale_campaigns SET updated_at = ? WHERE id = ?').run(now, campaignId);

      logAudit(
        session.username,
        'BULK_ADD_SALE_ITEMS',
        'sale_campaign',
        campaignId,
        `Added ${addedCount} product(s) to sale campaign "${existing.name}"`
      );
      await syncTablesToTursoNow(db, ['sale_campaigns', 'sale_campaign_items', 'audit_logs']);
      const campaigns = listAllSaleCampaigns();
      sendJson(res, 200, {
        addedCount,
        campaign: campaigns.find((c) => c.id === campaignId) || null,
        campaigns,
      });
      return true;
    }

    const saleItemsMatch = pathname.match(/^\/api\/admin\/sales\/([^/]+)\/items$/);
    if (saleItemsMatch && method === 'PUT') {
      const campaignId = decodeURIComponent(saleItemsMatch[1]);
      const existing = db
        .prepare('SELECT id, name FROM sale_campaigns WHERE id = ?')
        .get(campaignId) as { id: string; name: string } | undefined;
      if (!existing) {
        sendJson(res, 404, { error: 'Sale campaign not found.' });
        return true;
      }
      const body = await readJsonBody(req);
      const rawItems = Array.isArray(body.items) ? (body.items as Array<Record<string, unknown>>) : [];
      const now = new Date().toISOString();

      const validProductIds = new Set(
        (db.prepare('SELECT id FROM products').all() as Array<{ id: string }>).map((r) =>
          String(r.id)
        )
      );
      db.exec('BEGIN');
      try {
        db.prepare('DELETE FROM sale_campaign_items WHERE campaign_id = ?').run(campaignId);
        const insertItem = db.prepare(
          `INSERT INTO sale_campaign_items (
            id, campaign_id, product_id, override_type, override_value, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?)`
        );
        const seen = new Set<string>();
        for (const rawItem of rawItems) {
          const productId = String(rawItem.productId || '').trim();
          if (!productId || seen.has(productId) || !validProductIds.has(productId)) continue;
          seen.add(productId);
          const oType = String(rawItem.overrideType || 'inherit');
          const safeType = ['inherit', 'percent', 'fixed_off', 'exact_price'].includes(oType)
            ? oType
            : 'inherit';
          const oVal = Math.max(0, Number(rawItem.overrideValue || 0));
          insertItem.run(`${campaignId}::${productId}`, campaignId, productId, safeType, oVal, now, now);
        }
        db.prepare('UPDATE sale_campaigns SET updated_at = ? WHERE id = ?').run(now, campaignId);
        db.exec('COMMIT');
      } catch (txErr) {
        db.exec('ROLLBACK');
        throw txErr;
      }

      logAudit(
        session.username,
        'UPDATE_SALE_ITEMS',
        'sale_campaign',
        campaignId,
        `Updated product lineup (${rawItems.length} unit(s)) for "${existing.name}"`
      );
      await syncTablesToTursoNow(db, ['sale_campaigns', 'sale_campaign_items', 'audit_logs']);
      const campaigns = listAllSaleCampaigns();
      sendJson(res, 200, {
        campaign: campaigns.find((c) => c.id === campaignId) || null,
        campaigns,
      });
      return true;
    }

    const saleIdMatch = pathname.match(/^\/api\/admin\/sales\/([^/]+)$/);
    if (saleIdMatch && method === 'PUT') {
      const campaignId = decodeURIComponent(saleIdMatch[1]);
      const existing = db
        .prepare('SELECT * FROM sale_campaigns WHERE id = ?')
        .get(campaignId) as Record<string, unknown> | undefined;
      if (!existing) {
        sendJson(res, 404, { error: 'Sale campaign not found.' });
        return true;
      }
      const body = await readJsonBody(req);
      const name = body.name !== undefined ? String(body.name || '').trim() : String(existing.name);
      if (!name) {
        sendJson(res, 400, { error: 'Campaign name cannot be empty.' });
        return true;
      }
      const badgeText =
        body.badgeText !== undefined
          ? String(body.badgeText || 'ON SALE').trim() || 'ON SALE'
          : String(existing.badge_text);
      const description =
        body.description !== undefined
          ? String(body.description || '').trim()
          : String(existing.description || '');
      const defaultDiscountType =
        body.defaultDiscountType !== undefined
          ? String(body.defaultDiscountType) === 'fixed_off'
            ? 'fixed_off'
            : 'percent'
          : String(existing.default_discount_type);
      const defaultDiscountValue =
        body.defaultDiscountValue !== undefined
          ? Math.max(0, Number(body.defaultDiscountValue || 0))
          : Number(existing.default_discount_value || 0);
      const defaultPromoDownpayment =
        body.defaultPromoDownpayment !== undefined
          ? String(body.defaultPromoDownpayment || '').trim()
          : String(existing.default_promo_downpayment || '');
      const isActive =
        body.isActive !== undefined ? (body.isActive ? 1 : 0) : Number(existing.is_active || 0);
      const startsAt =
        body.startsAt !== undefined ? String(body.startsAt || '').trim() : String(existing.starts_at || '');
      const endsAt =
        body.endsAt !== undefined ? String(body.endsAt || '').trim() : String(existing.ends_at || '');
      const now = new Date().toISOString();

      db.prepare(
        `UPDATE sale_campaigns
         SET name = ?, badge_text = ?, description = ?, default_discount_type = ?,
             default_discount_value = ?, default_promo_downpayment = ?, is_active = ?, starts_at = ?, ends_at = ?, updated_at = ?
         WHERE id = ?`
      ).run(
        name,
        badgeText,
        description,
        defaultDiscountType,
        defaultDiscountValue,
        defaultPromoDownpayment,
        isActive,
        startsAt,
        endsAt,
        now,
        campaignId
      );

      if (Array.isArray(body.items)) {
        const validProductIds = new Set(
          (db.prepare('SELECT id FROM products').all() as Array<{ id: string }>).map((r) =>
            String(r.id)
          )
        );
        db.exec('BEGIN');
        try {
          db.prepare('DELETE FROM sale_campaign_items WHERE campaign_id = ?').run(campaignId);
          const insertItem = db.prepare(
            `INSERT INTO sale_campaign_items (
              id, campaign_id, product_id, override_type, override_value, promo_downpayment, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          );
          const seen = new Set<string>();
          for (const rawItem of body.items as Array<Record<string, unknown>>) {
            const productId = String(rawItem.productId || '').trim();
            if (!productId || seen.has(productId) || !validProductIds.has(productId)) continue;
            seen.add(productId);
            const oType = String(rawItem.overrideType || 'inherit');
            const safeType = ['inherit', 'percent', 'fixed_off', 'exact_price'].includes(oType)
              ? oType
              : 'inherit';
            const oVal = Math.max(0, Number(rawItem.overrideValue || 0));
            const promoDp = String(rawItem.promoDownpayment || '').trim();
            insertItem.run(
              `${campaignId}::${productId}`,
              campaignId,
              productId,
              safeType,
              oVal,
              promoDp,
              now,
              now
            );
          }
          db.exec('COMMIT');
        } catch (txErr) {
          db.exec('ROLLBACK');
          throw txErr;
        }
      }

      logAudit(
        session.username,
        'UPDATE_SALE_CAMPAIGN',
        'sale_campaign',
        campaignId,
        `Updated sale campaign "${name}" (${isActive ? 'ACTIVE' : 'PAUSED'})`
      );
      await syncTablesToTursoNow(db, ['sale_campaigns', 'sale_campaign_items', 'audit_logs']);
      const campaigns = listAllSaleCampaigns();
      sendJson(res, 200, {
        campaign: campaigns.find((c) => c.id === campaignId) || null,
        campaigns,
      });
      return true;
    }

    if (saleIdMatch && method === 'DELETE') {
      const campaignId = decodeURIComponent(saleIdMatch[1]);
      const existing = db
        .prepare('SELECT id, name FROM sale_campaigns WHERE id = ?')
        .get(campaignId) as { id: string; name: string } | undefined;
      if (!existing) {
        sendJson(res, 404, { error: 'Sale campaign not found.' });
        return true;
      }
      db.prepare('DELETE FROM sale_campaign_items WHERE campaign_id = ?').run(campaignId);
      db.prepare('DELETE FROM sale_campaigns WHERE id = ?').run(campaignId);

      logAudit(
        session.username,
        'DELETE_SALE_CAMPAIGN',
        'sale_campaign',
        campaignId,
        `Deleted sale campaign "${existing.name}"`
      );
      await syncTablesToTursoNow(db, ['sale_campaigns', 'sale_campaign_items', 'audit_logs']);
      sendJson(res, 200, { deletedId: campaignId, campaigns: listAllSaleCampaigns() });
      return true;
    }

    // ------------------------------------------
    // NEW ARRIVAL AUTO-EXPIRATION SETTING: PUT /api/admin/new-arrival-settings
    // ------------------------------------------
    if (pathname === '/api/admin/new-arrival-settings' && method === 'PUT') {
      const body = await readJsonBody(req);
      const rawDays = Number(body.newArrivalExpiryDays ?? 0);
      const days = Number.isFinite(rawDays)
        ? Math.max(0, Math.min(365, Math.round(rawDays)))
        : 0;
      const now = new Date().toISOString();

      db.prepare(
        `UPDATE site_profile SET new_arrival_expiry_days = ?, updated_at = ? WHERE id = 'main'`
      ).run(days, now);

      const expiredCount = days > 0 ? runNewArrivalAutoExpiry(days) : 0;
      logAudit(
        session.username,
        'UPDATE_NEW_ARRIVAL_EXPIRY',
        'site_profile',
        'main',
        days > 0
          ? `Set New Arrival auto-expiration to ${days} day(s) (${expiredCount} unit(s) graduated to STANDARD)`
          : 'Disabled New Arrival auto-expiration (Manual mode)'
      );
      await syncTablesToTursoNow(db, ['site_profile', 'products', 'audit_logs']);
      const updated = db
        .prepare("SELECT * FROM site_profile WHERE id = 'main'")
        .get() as Record<string, unknown>;
      sendJson(res, 200, {
        newArrivalExpiryDays: days,
        expiredCount,
        profile: mapSiteProfileRow(updated),
      });
      return true;
    }

    // ------------------------------------------
    // BULK NEW ARRIVAL / STANDARD TOGGLE: POST /api/admin/products/bulk-new-arrival
    // ------------------------------------------
    if (pathname === '/api/admin/products/bulk-new-arrival' && method === 'POST') {
      const body = await readJsonBody(req);
      const productIds = Array.isArray(body.productIds)
        ? body.productIds.map((x) => String(x || '').trim()).filter(Boolean)
        : [];
      if (productIds.length === 0) {
        sendJson(res, 400, { error: 'Select at least one product first.' });
        return true;
      }
      const nextFlag = body.isNewArrival ? 1 : 0;
      const updateStmt = db.prepare('UPDATE products SET is_new_arrival = ? WHERE id = ?');
      let updatedCount = 0;
      db.exec('BEGIN');
      try {
        for (const pid of productIds) {
          const info = updateStmt.run(nextFlag, pid);
          if (Number(info.changes || 0) > 0) updatedCount += 1;
        }
        db.exec('COMMIT');
      } catch (txErr) {
        db.exec('ROLLBACK');
        throw txErr;
      }
      logAudit(
        session.username,
        'BULK_NEW_ARRIVAL_STATUS',
        'products',
        'bulk',
        `Set ${updatedCount} unit(s) to ${nextFlag ? 'NEW ARRIVAL' : 'STANDARD'}`
      );
      await syncTablesToTursoNow(db, ['products', 'audit_logs']);
      sendJson(res, 200, { updatedCount, isNewArrival: Boolean(nextFlag) });
      return true;
    }

    sendJson(res, 404, { error: 'API route not found.' });
    return true;
  } catch (err) {
    console.error('[API Error]', err);
    sendJson(res, 500, { error: 'Internal server error.' });
    return true;
  }
}

export function motoSqliteApiPlugin(): Plugin {
  return {
    name: 'moto-sqlite-api-plugin',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const handled = await handleApiRequest(req, res);
        if (!handled) next();
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const handled = await handleApiRequest(req, res);
        if (!handled) next();
      });
    },
  };
}
