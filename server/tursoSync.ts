import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';

interface HranaArg {
  type: 'null' | 'integer' | 'float' | 'text';
  value?: string | number;
}

interface HranaStmt {
  sql: string;
  args?: HranaArg[];
}

interface HranaResultRow {
  type: string;
  value?: string | number | null;
}

interface HranaExecuteResult {
  cols: Array<{ name: string | null; decltype: string | null }>;
  rows: HranaResultRow[][];
}

export interface TursoSyncStatus {
  enabled: boolean;
  connected: boolean;
  host: string;
  lastSyncAt: string | null;
  lastError: string | null;
}

export interface TursoCloudAnalytics {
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

type SyncTableName =
  | 'admin_users'
  | 'products'
  | 'brands'
  | 'hero_slides'
  | 'short_reels'
  | 'site_profile'
  | 'audit_logs'
  | 'kpi_snapshots'
  | 'sale_campaigns'
  | 'sale_campaign_items'
  | 'customer_users'
  | 'user_favorites'
  | 'guest_favorites'
  | 'user_search_history'
  | 'user_saved_searches'
  | 'search_analytics';

const SYNC_TABLE_SCHEMAS: Record<SyncTableName, { pk: string; cols: string[] }> = {
  admin_users: {
    pk: 'id',
    cols: ['id', 'username', 'password_salt', 'password_hash', 'role', 'created_at'],
  },
  products: {
    pk: 'id',
    cols: [
      'id',
      'sku',
      'category_key',
      'category_badge',
      'transmission_type',
      'brand',
      'name',
      'price',
      'numeric_price',
      'monthly_price',
      'engine_spec',
      'power_spec',
      'image',
      'stock_branches',
      'voucher_code',
      'voucher_discount',
      'description',
      'colorways_json',
      'telemetry_specs_json',
      'gallery_images_json',
      'is_new_arrival',
      'created_at',
      'updated_at',
    ],
  },
  brands: {
    pk: 'name',
    cols: ['name', 'created_at'],
  },
  hero_slides: {
    pk: 'id',
    cols: [
      'id',
      'sort_order',
      'category_key',
      'brand_box',
      'big_number',
      'headline_suffix',
      'badge_text',
      'image',
      'tier1_label',
      'tier1_title',
      'tier1_min_label',
      'tier1_min_amount',
      'tier1_code',
      'tier2_label',
      'tier2_title',
      'tier2_min_label',
      'tier2_min_amount',
      'tier2_code',
      'date_range',
      'countdown_text',
      'cta_text',
      'fine_print',
      'watermark',
      'image_fit',
      'image_position',
      'image_scale',
      'updated_at',
    ],
  },
  short_reels: {
    pk: 'id',
    cols: [
      'id',
      'sort_order',
      'title',
      'bike_model',
      'tag',
      'badge',
      'video_url',
      'poster_url',
      'likes',
      'numeric_likes',
      'comments',
      'shares',
      'views',
      'audio_track',
      'date_label',
      'updated_at',
    ],
  },
  site_profile: {
    pk: 'id',
    cols: [
      'id',
      'site_name',
      'tagline',
      'logo_url',
      'top_announcement',
      'contact_phone',
      'contact_email',
      'operational_hours',
      'address_line',
      'facebook_url',
      'instagram_url',
      'tiktok_url',
      'youtube_url',
      'google_review_url',
      'about_badge',
      'about_description',
      'about_section_json',
      'hero_strip_json',
      'map_locations_json',
      'popup_announcement_json',
      'new_arrival_expiry_days',
      'copyright_text',
      'updated_at',
    ],
  },
  audit_logs: {
    pk: 'id',
    cols: ['id', 'actor', 'action', 'target_type', 'target_id', 'summary', 'created_at'],
  },
  kpi_snapshots: {
    pk: 'id',
    cols: [
      'id',
      'total_products',
      'total_slides',
      'total_inventory_value',
      'total_reels',
      'label',
      'recorded_at',
    ],
  },
  sale_campaigns: {
    pk: 'id',
    cols: [
      'id',
      'name',
      'badge_text',
      'description',
      'default_discount_type',
      'default_discount_value',
      'default_promo_downpayment',
      'is_active',
      'starts_at',
      'ends_at',
      'created_at',
      'updated_at',
    ],
  },
  sale_campaign_items: {
    pk: 'id',
    cols: [
      'id',
      'campaign_id',
      'product_id',
      'override_type',
      'override_value',
      'promo_downpayment',
      'created_at',
      'updated_at',
    ],
  },
  customer_users: {
    pk: 'id',
    cols: [
      'id',
      'email',
      'password_salt',
      'password_hash',
      'auth_provider',
      'google_sub',
      'full_name',
      'phone',
      'location',
      'preferred_payment',
      'notes',
      'created_at',
      'updated_at',
      'last_login_at',
    ],
  },
  user_favorites: {
    pk: 'user_id',
    cols: ['user_id', 'product_id', 'created_at'],
  },
  guest_favorites: {
    pk: 'guest_id',
    cols: ['guest_id', 'product_id', 'created_at'],
  },
  user_search_history: {
    pk: 'id',
    cols: ['id', 'user_id', 'query', 'normalized_query', 'result_count', 'searched_at'],
  },
  user_saved_searches: {
    pk: 'id',
    cols: ['id', 'user_id', 'label', 'query', 'category_key', 'brand', 'transmission', 'created_at'],
  },
  search_analytics: {
    pk: 'id',
    cols: [
      'id',
      'normalized_query',
      'display_query',
      'result_count',
      'clicked_product_id',
      'is_authenticated',
      'created_at',
    ],
  },
};

const ALL_SYNC_TABLES: SyncTableName[] = [
  'admin_users',
  'brands',
  'products',
  'hero_slides',
  'short_reels',
  'site_profile',
  'audit_logs',
  'kpi_snapshots',
  'sale_campaigns',
  'sale_campaign_items',
  'customer_users',
  'user_favorites',
  'guest_favorites',
  'user_search_history',
  'user_saved_searches',
  'search_analytics',
];

const REMOTE_DDL_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS admin_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password_salt TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'SUPER_ADMIN',
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS products (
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
  )`,
  `CREATE TABLE IF NOT EXISTS brands (
    name TEXT PRIMARY KEY,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS hero_slides (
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
  )`,
  `CREATE TABLE IF NOT EXISTS short_reels (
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
  )`,
  `CREATE TABLE IF NOT EXISTS site_profile (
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
  )`,
  `CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    actor TEXT NOT NULL,
    action TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id TEXT NOT NULL,
    summary TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS kpi_snapshots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    total_products INTEGER NOT NULL,
    total_slides INTEGER NOT NULL,
    total_inventory_value REAL NOT NULL,
    total_reels INTEGER NOT NULL,
    label TEXT NOT NULL DEFAULT '',
    recorded_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sale_campaigns (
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
  )`,
  `CREATE TABLE IF NOT EXISTS sale_campaign_items (
    id TEXT PRIMARY KEY,
    campaign_id TEXT NOT NULL,
    product_id TEXT NOT NULL,
    override_type TEXT NOT NULL DEFAULT 'inherit',
    override_value REAL NOT NULL DEFAULT 0,
    promo_downpayment TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(campaign_id, product_id)
  )`,
  `CREATE TABLE IF NOT EXISTS customer_users (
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
  )`,
  `CREATE TABLE IF NOT EXISTS user_favorites (
    user_id INTEGER NOT NULL,
    product_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (user_id, product_id)
  )`,
  `CREATE TABLE IF NOT EXISTS guest_favorites (
    guest_id TEXT NOT NULL,
    product_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (guest_id, product_id)
  )`,
  `CREATE TABLE IF NOT EXISTS user_search_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    query TEXT NOT NULL,
    normalized_query TEXT NOT NULL,
    result_count INTEGER NOT NULL DEFAULT 0,
    searched_at TEXT NOT NULL,
    UNIQUE(user_id, normalized_query)
  )`,
  `CREATE TABLE IF NOT EXISTS user_saved_searches (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    label TEXT NOT NULL,
    query TEXT NOT NULL DEFAULT '',
    category_key TEXT NOT NULL DEFAULT 'all',
    brand TEXT NOT NULL DEFAULT 'ALL',
    transmission TEXT NOT NULL DEFAULT 'ALL',
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS search_analytics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    normalized_query TEXT NOT NULL,
    display_query TEXT NOT NULL,
    result_count INTEGER NOT NULL DEFAULT 0,
    clicked_product_id TEXT NOT NULL DEFAULT '',
    is_authenticated INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  )`,
];

function loadServerEnvFile(): Record<string, string> {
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
      if (key && val) {
        result[key] = val;
      }
    }
  } catch {
    // Ignore unreadable .env
  }
  return result;
}

function getTursoConfig(): { pipelineUrl: string; authToken: string; host: string } | null {
  const fileEnv = loadServerEnvFile();
  const rawUrl = String(process.env.TURSO_DATABASE_URL || fileEnv.TURSO_DATABASE_URL || '').trim();
  const authToken = String(process.env.TURSO_AUTH_TOKEN || fileEnv.TURSO_AUTH_TOKEN || '').trim();
  if (!rawUrl || !authToken) return null;

  // Enforce TLS (convert libsql:// to https://; reject plaintext http://)
  const httpsUrl = rawUrl.replace(/^libsql:\/\//i, 'https://');
  if (!httpsUrl.startsWith('https://')) {
    return null;
  }

  try {
    const parsed = new URL(httpsUrl);
    const pipelineUrl = `https://${parsed.host}/v2/pipeline`;
    return { pipelineUrl, authToken, host: parsed.host };
  } catch {
    return null;
  }
}

function toHranaArg(value: unknown): HranaArg {
  if (value === null || value === undefined) {
    return { type: 'null' };
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return { type: 'null' };
    if (Number.isInteger(value)) {
      return { type: 'integer', value: String(value) };
    }
    return { type: 'float', value };
  }
  if (typeof value === 'boolean') {
    return { type: 'integer', value: value ? '1' : '0' };
  }
  return { type: 'text', value: String(value) };
}

function fromHranaCell(cell: HranaResultRow | undefined): string | number | null {
  if (!cell || cell.type === 'null') return null;
  if (cell.type === 'integer') return Number(cell.value);
  if (cell.type === 'float') return Number(cell.value);
  return cell.value !== undefined && cell.value !== null ? String(cell.value) : '';
}

function sanitizeErrorMessage(err: unknown, tokenToRedact: string): string {
  const raw = err instanceof Error ? err.message : 'Turso sync error';
  return tokenToRedact ? raw.split(tokenToRedact).join('[REDACTED]') : raw;
}

const tursoConfig = getTursoConfig();

const statusState: TursoSyncStatus = {
  enabled: Boolean(tursoConfig),
  connected: false,
  host: tursoConfig?.host || '',
  lastSyncAt: null,
  lastError: null,
};

async function executeHranaPipeline(statements: HranaStmt[]): Promise<HranaExecuteResult[]> {
  if (!tursoConfig) {
    throw new Error('Turso is not configured.');
  }
  if (statements.length === 0) return [];

  const requests = [
    ...statements.map((stmt) => ({
      type: 'execute',
      stmt: {
        sql: stmt.sql,
        ...(stmt.args && stmt.args.length > 0 ? { args: stmt.args } : {}),
      },
    })),
    { type: 'close' },
  ];

  const res = await fetch(tursoConfig.pipelineUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${tursoConfig.authToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ requests }),
    signal: AbortSignal.timeout(25000),
  });

  if (!res.ok) {
    throw new Error(`Turso HTTP ${res.status}`);
  }

  const json = (await res.json()) as {
    results?: Array<{
      type: 'ok' | 'error';
      response?: { type: string; result?: HranaExecuteResult };
      error?: { message?: string };
    }>;
  };

  const out: HranaExecuteResult[] = [];
  for (const item of json.results || []) {
    if (item.type === 'error') {
      throw new Error(item.error?.message || 'Turso SQL execution error');
    }
    if (item.response?.type === 'execute' && item.response.result) {
      out.push(item.response.result);
    }
  }
  return out;
}

async function ensureRemoteSchema(): Promise<void> {
  await executeHranaPipeline(REMOTE_DDL_STATEMENTS.map((sql) => ({ sql })));
  // If remote short_reels was created with legacy "date" column and has 0 rows, recreate with clean schema
  const info = await executeHranaPipeline([
    { sql: 'PRAGMA table_info(short_reels)' },
    { sql: 'SELECT COUNT(*) FROM short_reels' },
    { sql: 'PRAGMA table_info(site_profile)' },
    { sql: 'PRAGMA table_info(sale_campaigns)' },
    { sql: 'PRAGMA table_info(sale_campaign_items)' },
    { sql: 'PRAGMA table_info(customer_users)' },
  ]);
  const colNames = (info[0]?.rows || []).map((r) => String(fromHranaCell(r[1]) || ''));
  const reelCount = Number(fromHranaCell(info[1]?.rows?.[0]?.[0]) ?? 0);
  if (colNames.includes('date') && reelCount === 0) {
    const shortReelsDdl = REMOTE_DDL_STATEMENTS.find((s) => s.includes('short_reels'))!;
    await executeHranaPipeline([{ sql: 'DROP TABLE IF EXISTS short_reels' }, { sql: shortReelsDdl }]);
  }
  const siteProfileColNames = (info[2]?.rows || []).map((r) => String(fromHranaCell(r[1]) || ''));
  if (siteProfileColNames.length > 0 && !siteProfileColNames.includes('map_locations_json')) {
    await executeHranaPipeline([
      { sql: "ALTER TABLE site_profile ADD COLUMN map_locations_json TEXT NOT NULL DEFAULT ''" },
    ]);
  }
  if (siteProfileColNames.length > 0 && !siteProfileColNames.includes('popup_announcement_json')) {
    await executeHranaPipeline([
      {
        sql: "ALTER TABLE site_profile ADD COLUMN popup_announcement_json TEXT NOT NULL DEFAULT ''",
      },
    ]);
  }
  if (siteProfileColNames.length > 0 && !siteProfileColNames.includes('new_arrival_expiry_days')) {
    await executeHranaPipeline([
      {
        sql: 'ALTER TABLE site_profile ADD COLUMN new_arrival_expiry_days INTEGER NOT NULL DEFAULT 0',
      },
    ]);
  }
  const saleCampColNames = (info[3]?.rows || []).map((r) => String(fromHranaCell(r[1]) || ''));
  if (saleCampColNames.length > 0 && !saleCampColNames.includes('default_promo_downpayment')) {
    await executeHranaPipeline([
      {
        sql: "ALTER TABLE sale_campaigns ADD COLUMN default_promo_downpayment TEXT NOT NULL DEFAULT ''",
      },
    ]);
  }
  const saleItemColNames = (info[4]?.rows || []).map((r) => String(fromHranaCell(r[1]) || ''));
  if (saleItemColNames.length > 0 && !saleItemColNames.includes('promo_downpayment')) {
    await executeHranaPipeline([
      {
        sql: "ALTER TABLE sale_campaign_items ADD COLUMN promo_downpayment TEXT NOT NULL DEFAULT ''",
      },
    ]);
  }
  const customerUserColNames = (info[5]?.rows || []).map((r) => String(fromHranaCell(r[1]) || ''));
  if (customerUserColNames.length > 0 && !customerUserColNames.includes('google_sub')) {
    await executeHranaPipeline([
      {
        sql: "ALTER TABLE customer_users ADD COLUMN google_sub TEXT NOT NULL DEFAULT ''",
      },
    ]);
  }
}

async function pushTablesToTurso(db: DatabaseSync, tables: SyncTableName[]): Promise<void> {
  if (!tursoConfig || tables.length === 0) return;

  const stmts: HranaStmt[] = [];
  for (const table of tables) {
    const schema = SYNC_TABLE_SCHEMAS[table];
    const colList = schema.cols.join(', ');
    const placeholders = schema.cols.map(() => '?').join(', ');

    // For audit_logs, kpi_snapshots, and search_analytics, cap sync to recent rows for fast replication
    const limitClause =
      table === 'audit_logs' || table === 'kpi_snapshots'
        ? ' ORDER BY id DESC LIMIT 150'
        : table === 'search_analytics'
          ? ' ORDER BY id DESC LIMIT 500'
          : '';
    const rows = db
      .prepare(`SELECT ${colList} FROM ${table}${limitClause}`)
      .all() as Array<Record<string, unknown>>;

    stmts.push({ sql: `DELETE FROM ${table}` });
    for (const row of rows) {
      stmts.push({
        sql: `INSERT OR REPLACE INTO ${table} (${colList}) VALUES (${placeholders})`,
        args: schema.cols.map((c) => toHranaArg(row[c])),
      });
    }
  }

  // Send in chunks of 40 statements to keep HTTP payload compact and fast
  const CHUNK_SIZE = 40;
  for (let i = 0; i < stmts.length; i += CHUNK_SIZE) {
    await executeHranaPipeline(stmts.slice(i, i + CHUNK_SIZE));
  }

  statusState.connected = true;
  statusState.lastSyncAt = new Date().toISOString();
  statusState.lastError = null;
}

async function pullTablesFromTurso(db: DatabaseSync, tables: SyncTableName[]): Promise<void> {
  if (!tursoConfig || tables.length === 0) return;

  const queries: HranaStmt[] = tables.map((table) => ({
    sql: `SELECT ${SYNC_TABLE_SCHEMAS[table].cols.join(', ')} FROM ${table}`,
  }));

  const results = await executeHranaPipeline(queries);

  db.exec('PRAGMA foreign_keys = OFF');
  db.exec('BEGIN IMMEDIATE');
  try {
    tables.forEach((table, idx) => {
      const result = results[idx];
      if (!result || result.rows.length === 0) return;
      const schema = SYNC_TABLE_SCHEMAS[table];
      const colList = schema.cols.join(', ');
      const placeholders = schema.cols.map(() => '?').join(', ');
      db.prepare(`DELETE FROM ${table}`).run();
      const insertStmt = db.prepare(
        `INSERT OR REPLACE INTO ${table} (${colList}) VALUES (${placeholders})`
      );
      for (const hranaRow of result.rows) {
        const values = schema.cols.map((_, cIdx) => fromHranaCell(hranaRow[cIdx]));
        insertStmt.run(...values);
      }
    });
    // Clean up any orphaned sale_campaign_items after pull
    db.exec(
      'DELETE FROM sale_campaign_items WHERE campaign_id NOT IN (SELECT id FROM sale_campaigns) OR product_id NOT IN (SELECT id FROM products)'
    );
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  } finally {
    db.exec('PRAGMA foreign_keys = ON');
  }

  statusState.connected = true;
  statusState.lastSyncAt = new Date().toISOString();
  statusState.lastError = null;
}

let pendingTables = new Set<SyncTableName>();
let syncTimer: ReturnType<typeof setTimeout> | null = null;
let syncRunning = false;
let boundDb: DatabaseSync | null = null;

async function flushPendingSync(): Promise<void> {
  if (syncRunning || !boundDb || !tursoConfig || pendingTables.size === 0) return;
  syncRunning = true;
  const batch = Array.from(pendingTables);
  pendingTables = new Set<SyncTableName>();
  try {
    await pushTablesToTurso(boundDb, batch);
  } catch (err) {
    // Re-queue failed tables for retry on next write
    for (const t of batch) pendingTables.add(t);
    statusState.connected = false;
    statusState.lastError = sanitizeErrorMessage(err, tursoConfig.authToken);
  } finally {
    syncRunning = false;
    if (pendingTables.size > 0 && !syncTimer) {
      syncTimer = setTimeout(() => {
        syncTimer = null;
        void flushPendingSync();
      }, 2000);
    }
  }
}

export function scheduleTursoSync(tables: SyncTableName[] = ALL_SYNC_TABLES): void {
  if (!tursoConfig || !boundDb) return;
  for (const t of tables) pendingTables.add(t);
  if (syncTimer) return;
  syncTimer = setTimeout(() => {
    syncTimer = null;
    void flushPendingSync();
  }, 300);
}

/**
 * Synchronously awaits pushing the given tables to Turso Cloud (with 1 retry on transient error).
 * Use on critical CRUD writes (products, hero_slides, site_profile) so data is guaranteed persisted
 * in Turso before the HTTP response returns.
 */
export async function syncTablesToTursoNow(
  db: DatabaseSync,
  tables: SyncTableName[]
): Promise<void> {
  if (!tursoConfig || tables.length === 0) return;
  boundDb = db;
  // Remove these tables from pending queue since we are pushing them right now
  for (const t of tables) pendingTables.delete(t);

  let lastErr: unknown = null;
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      await pushTablesToTurso(db, tables);
      return;
    } catch (err) {
      lastErr = err;
      statusState.connected = false;
      statusState.lastError = sanitizeErrorMessage(err, tursoConfig.authToken);
      console.error(
        `[Turso] Direct sync failed (attempt ${attempt}/2) for [${tables.join(', ')}]:`,
        statusState.lastError
      );
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 600));
      }
    }
  }
  for (const t of tables) pendingTables.add(t);
  throw new Error(
    `Failed to persist changes to Turso Cloud: ${sanitizeErrorMessage(lastErr, tursoConfig.authToken)}`
  );
}

export async function initTursoCloudSync(db: DatabaseSync): Promise<TursoSyncStatus> {
  boundDb = db;
  if (!tursoConfig) {
    return { ...statusState };
  }

  try {
    await ensureRemoteSchema();
    const countResults = await executeHranaPipeline(
      ALL_SYNC_TABLES.map((t) => ({ sql: `SELECT COUNT(*) AS cnt FROM ${t}` }))
    );

    const tablesToPush: SyncTableName[] = [];
    const tablesToPull: SyncTableName[] = [];

    ALL_SYNC_TABLES.forEach((table, idx) => {
      const remoteCount = Number(fromHranaCell(countResults[idx]?.rows?.[0]?.[0]) ?? 0);
      if (remoteCount === 0) {
        tablesToPush.push(table);
      } else {
        tablesToPull.push(table);
      }
    });

    if (tablesToPull.length > 0) {
      await pullTablesFromTurso(db, tablesToPull);
    }
    if (tablesToPush.length > 0) {
      await pushTablesToTurso(db, tablesToPush);
    }
    return { ...statusState };
  } catch (err) {
    statusState.connected = false;
    statusState.lastError = sanitizeErrorMessage(err, tursoConfig.authToken);
    return { ...statusState };
  }
}

export function isTursoConfigured(): boolean {
  return Boolean(tursoConfig);
}

export function getTursoSyncStatus(): TursoSyncStatus {
  return { ...statusState };
}

function extractTursoRegion(host: string): string {
  const parts = host.split('.');
  // e.g. motodatabase-sololeveling.aws-ap-northeast-1.turso.io -> aws-ap-northeast-1
  return parts.length >= 4 ? parts[1] : 'cloud';
}

export async function fetchLiveTursoAnalytics(): Promise<TursoCloudAnalytics> {
  const measuredAt = new Date().toISOString();
  if (!tursoConfig) {
    return {
      enabled: false,
      connected: false,
      host: '',
      region: '',
      sqliteVersion: '',
      latencyMs: 0,
      dbSizeBytes: 0,
      pageCount: 0,
      pageSize: 0,
      freelistPages: 0,
      totalRows: 0,
      tables: [],
      productsPayloadBytes: 0,
      fbLinkProducts: 0,
      uploadPathProducts: 0,
      base64BlobProducts: 0,
      lastSyncAt: null,
      measuredAt,
      error: 'Turso Cloud is not configured.',
    };
  }

  const startMs = Date.now();
  try {
    const stmts: HranaStmt[] = [
      { sql: 'PRAGMA page_count' },
      { sql: 'PRAGMA page_size' },
      { sql: 'PRAGMA freelist_count' },
      { sql: 'SELECT sqlite_version()' },
      {
        sql: `SELECT
          COALESCE(SUM(LENGTH(image) + LENGTH(gallery_images_json) + LENGTH(description) + LENGTH(telemetry_specs_json) + LENGTH(colorways_json)), 0),
          COALESCE(SUM(CASE WHEN image LIKE '/api/fb-photo%' THEN 1 ELSE 0 END), 0),
          COALESCE(SUM(CASE WHEN image LIKE '/uploads/%' THEN 1 ELSE 0 END), 0),
          COALESCE(SUM(CASE WHEN image LIKE 'data:%' OR gallery_images_json LIKE '%data:image%' THEN 1 ELSE 0 END), 0)
        FROM products`,
      },
      ...ALL_SYNC_TABLES.map((t) => ({ sql: `SELECT COUNT(*) FROM ${t}` })),
    ];

    const results = await executeHranaPipeline(stmts);
    const latencyMs = Math.max(1, Date.now() - startMs);

    const pageCount = Number(fromHranaCell(results[0]?.rows?.[0]?.[0]) ?? 0);
    const pageSize = Number(fromHranaCell(results[1]?.rows?.[0]?.[0]) ?? 4096);
    const freelistPages = Number(fromHranaCell(results[2]?.rows?.[0]?.[0]) ?? 0);
    const sqliteVersion = String(fromHranaCell(results[3]?.rows?.[0]?.[0]) ?? '');

    const prodStatsRow = results[4]?.rows?.[0] || [];
    const productsPayloadBytes = Number(fromHranaCell(prodStatsRow[0]) ?? 0);
    const fbLinkProducts = Number(fromHranaCell(prodStatsRow[1]) ?? 0);
    const uploadPathProducts = Number(fromHranaCell(prodStatsRow[2]) ?? 0);
    const base64BlobProducts = Number(fromHranaCell(prodStatsRow[3]) ?? 0);

    const tables = ALL_SYNC_TABLES.map((name, idx) => ({
      name,
      rows: Number(fromHranaCell(results[5 + idx]?.rows?.[0]?.[0]) ?? 0),
    }));
    const totalRows = tables.reduce((sum, t) => sum + t.rows, 0);

    statusState.connected = true;
    statusState.lastError = null;

    return {
      enabled: true,
      connected: true,
      host: tursoConfig.host,
      region: extractTursoRegion(tursoConfig.host),
      sqliteVersion,
      latencyMs,
      dbSizeBytes: pageCount * pageSize,
      pageCount,
      pageSize,
      freelistPages,
      totalRows,
      tables,
      productsPayloadBytes,
      fbLinkProducts,
      uploadPathProducts,
      base64BlobProducts,
      lastSyncAt: statusState.lastSyncAt,
      measuredAt,
      error: null,
    };
  } catch (err) {
    const latencyMs = Math.max(1, Date.now() - startMs);
    const safeErr = sanitizeErrorMessage(err, tursoConfig.authToken);
    statusState.connected = false;
    statusState.lastError = safeErr;
    return {
      enabled: true,
      connected: false,
      host: tursoConfig.host,
      region: extractTursoRegion(tursoConfig.host),
      sqliteVersion: '',
      latencyMs,
      dbSizeBytes: 0,
      pageCount: 0,
      pageSize: 0,
      freelistPages: 0,
      totalRows: 0,
      tables: [],
      productsPayloadBytes: 0,
      fbLinkProducts: 0,
      uploadPathProducts: 0,
      base64BlobProducts: 0,
      lastSyncAt: statusState.lastSyncAt,
      measuredAt,
      error: safeErr,
    };
  }
}

let uploadedAssetsTableReady = false;

async function ensureUploadedAssetsTable(): Promise<void> {
  if (!tursoConfig || uploadedAssetsTableReady) return;
  await executeHranaPipeline([
    {
      sql: `CREATE TABLE IF NOT EXISTS uploaded_assets (
        filename TEXT PRIMARY KEY,
        mime_type TEXT NOT NULL,
        data_base64 TEXT NOT NULL,
        size_bytes INTEGER NOT NULL,
        created_at TEXT NOT NULL
      )`,
    },
  ]);
  uploadedAssetsTableReady = true;
}

/**
 * Persists an uploaded image file to Turso so ephemeral hosts (like Render free tier)
 * never lose uploaded images across restarts or redeploys when Cloudinary is not configured.
 */
export async function saveUploadedAssetToTurso(
  filename: string,
  mimeType: string,
  buffer: Buffer
): Promise<boolean> {
  if (!tursoConfig || !filename || buffer.length === 0) return false;
  try {
    await ensureUploadedAssetsTable();
    const safeMime = mimeType.split(';')[0].trim().toLowerCase() || 'image/jpeg';
    const dataBase64 = buffer.toString('base64');
    const now = new Date().toISOString();
    await executeHranaPipeline([
      {
        sql: `INSERT OR REPLACE INTO uploaded_assets (filename, mime_type, data_base64, size_bytes, created_at)
              VALUES (?, ?, ?, ?, ?)`,
        args: [
          { type: 'text', value: filename },
          { type: 'text', value: safeMime },
          { type: 'text', value: dataBase64 },
          { type: 'integer', value: String(buffer.length) },
          { type: 'text', value: now },
        ],
      },
    ]);
    return true;
  } catch (err) {
    console.warn(
      '[Turso] Failed to persist uploaded asset:',
      sanitizeErrorMessage(err, tursoConfig.authToken)
    );
    return false;
  }
}

/**
 * Fetches an uploaded image file on-demand from Turso if it is missing from local disk.
 */
export async function fetchUploadedAssetFromTurso(
  filename: string
): Promise<{ buffer: Buffer; mimeType: string } | null> {
  if (!tursoConfig || !filename) return null;
  try {
    await ensureUploadedAssetsTable();
    const results = await executeHranaPipeline([
      {
        sql: 'SELECT mime_type, data_base64 FROM uploaded_assets WHERE filename = ? LIMIT 1',
        args: [{ type: 'text', value: filename }],
      },
    ]);
    const row = results[0]?.rows?.[0];
    if (!row) return null;
    const mimeType = String(fromHranaCell(row[0]) || 'image/jpeg');
    const dataBase64 = String(fromHranaCell(row[1]) || '');
    if (!dataBase64) return null;
    return {
      buffer: Buffer.from(dataBase64, 'base64'),
      mimeType,
    };
  } catch (err) {
    console.warn(
      '[Turso] Failed to fetch uploaded asset:',
      sanitizeErrorMessage(err, tursoConfig.authToken)
    );
    return null;
  }
}
