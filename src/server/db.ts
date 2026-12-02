import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_PLATFORMS,
  AdminAuditLogItem,
  AppNotification,
  ConnectedAccount,
  CustomNetworkDefinition,
  FacebookLiveStatus,
  FacebookLiveVideo,
  FacebookPageInfo,
  InfluAdmissionStatus,
  InfluAttachment,
  InfluContentType,
  InfluMonetizationRates,
  InfluMonetizationSummary,
  InfluNetworkComment,
  InfluNetworkPost,
  LiveStreamSession,
  MasterAppControls,
  NotificationAudience,
  NotificationSeverity,
  PLAN_CATALOG,
  PaymentConfig,
  PlanPaymentRecord,
  PostContentCategory,
  PostPlatformStatusItem,
  PostRecord,
  PromotionCampaignRecord,
  SocialPlatform,
  SubscriptionPlanId,
  SubscriptionStatus,
  SupportTicket,
  SupportTicketCategory,
  SupportTicketStatus,
  UserProfile,
  UserRole,
} from '../types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

export const db = new Database(path.join(DATA_DIR, 'influ.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    display_name TEXT NOT NULL,
    handle TEXT NOT NULL,
    bio TEXT NOT NULL DEFAULT '',
    avatar_url TEXT NOT NULL DEFAULT '',
    auth_provider TEXT NOT NULL DEFAULT 'email',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS connected_accounts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    platform TEXT NOT NULL,
    connected INTEGER NOT NULL DEFAULT 0,
    account_handle TEXT NOT NULL DEFAULT '',
    account_name TEXT NOT NULL DEFAULT '',
    followers_count INTEGER NOT NULL DEFAULT 0,
    access_token TEXT,
    refresh_token TEXT,
    token_expires_at TEXT,
    external_account_id TEXT,
    mode TEXT NOT NULL DEFAULT 'sandbox',
    connected_at TEXT,
    UNIQUE(user_id, platform)
  );

  CREATE TABLE IF NOT EXISTS posts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    format TEXT NOT NULL,
    title TEXT NOT NULL DEFAULT '',
    content TEXT NOT NULL DEFAULT '',
    media_urls TEXT NOT NULL DEFAULT '[]',
    aspect_ratio TEXT NOT NULL DEFAULT 'original',
    thumbnail_url TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL,
    scheduled_for TEXT,
    published_at TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS post_platform_statuses (
    id TEXT PRIMARY KEY,
    post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    platform TEXT NOT NULL,
    status TEXT NOT NULL,
    external_post_id TEXT,
    external_url TEXT,
    error_message TEXT,
    impressions INTEGER NOT NULL DEFAULT 0,
    likes INTEGER NOT NULL DEFAULT 0,
    comments INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS live_streams (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    platforms TEXT NOT NULL DEFAULT '[]',
    rtmp_ingest_url TEXT NOT NULL,
    stream_key TEXT NOT NULL,
    status TEXT NOT NULL,
    started_at TEXT,
    ended_at TEXT,
    peak_viewers INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS facebook_pages (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    page_id TEXT NOT NULL,
    page_name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Creator Page',
    page_access_token TEXT NOT NULL DEFAULT '',
    followers_count INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL,
    UNIQUE(user_id, page_id)
  );

  CREATE TABLE IF NOT EXISTS facebook_live_videos (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    target_type TEXT NOT NULL,
    target_id TEXT NOT NULL,
    target_name TEXT NOT NULL DEFAULT '',
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL,
    stream_url TEXT NOT NULL,
    secure_stream_url TEXT NOT NULL,
    inband_go_live INTEGER NOT NULL DEFAULT 0,
    mode TEXT NOT NULL DEFAULT 'sandbox',
    permalink_url TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    ended_at TEXT
  );

  CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS plan_payments (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    plan_id TEXT NOT NULL,
    amount_htg INTEGER NOT NULL,
    payment_method TEXT NOT NULL,
    reference_code TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'active',
    created_at TEXT NOT NULL,
    reviewed_at TEXT
  );

  CREATE TABLE IF NOT EXISTS admin_audit_logs (
    id TEXT PRIMARY KEY,
    admin_email TEXT NOT NULL,
    action TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id TEXT NOT NULL,
    detail TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS custom_networks (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    accent_hex TEXT NOT NULL DEFAULT '#6366F1',
    oauth_authorize_url TEXT NOT NULL DEFAULT '',
    api_docs_url TEXT NOT NULL DEFAULT '',
    max_chars INTEGER NOT NULL DEFAULT 2000,
    supports_images INTEGER NOT NULL DEFAULT 1,
    supports_video INTEGER NOT NULL DEFAULT 1,
    supports_live INTEGER NOT NULL DEFAULT 0,
    supports_text_only INTEGER NOT NULL DEFAULT 1,
    enabled INTEGER NOT NULL DEFAULT 1,
    created_by TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS promotion_campaigns (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    target_type TEXT NOT NULL,
    target_id TEXT NOT NULL,
    title TEXT NOT NULL DEFAULT '',
    headline TEXT NOT NULL DEFAULT '',
    promo_caption TEXT NOT NULL DEFAULT '',
    channels_json TEXT NOT NULL DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'active',
    boost_reach INTEGER NOT NULL DEFAULT 0,
    boost_clicks INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    severity TEXT NOT NULL DEFAULT 'info',
    target_audience TEXT NOT NULL DEFAULT 'all',
    target_email TEXT NOT NULL DEFAULT '',
    created_by TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS notification_reads (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    notification_id TEXT NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
    read_at TEXT NOT NULL,
    PRIMARY KEY (user_id, notification_id)
  );

  CREATE TABLE IF NOT EXISTS support_tickets (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    subject TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'general',
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open',
    admin_reply TEXT NOT NULL DEFAULT '',
    replied_by TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS influ_network_posts (
    id TEXT PRIMARY KEY,
    source_post_id TEXT,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    author_name TEXT NOT NULL,
    author_handle TEXT NOT NULL DEFAULT '',
    author_avatar TEXT NOT NULL DEFAULT '',
    author_role TEXT NOT NULL DEFAULT 'creator',
    title TEXT NOT NULL DEFAULT '',
    content TEXT NOT NULL DEFAULT '',
    media_urls TEXT NOT NULL DEFAULT '[]',
    content_type TEXT NOT NULL DEFAULT 'text',
    category TEXT NOT NULL DEFAULT 'general',
    is_featured_admin INTEGER NOT NULL DEFAULT 0,
    external_source_url TEXT NOT NULL DEFAULT '',
    views_count INTEGER NOT NULL DEFAULT 0,
    unique_visitors_count INTEGER NOT NULL DEFAULT 0,
    likes_count INTEGER NOT NULL DEFAULT 0,
    shares_count INTEGER NOT NULL DEFAULT 0,
    reshares_count INTEGER NOT NULL DEFAULT 0,
    comments_count INTEGER NOT NULL DEFAULT 0,
    subscribers_gained INTEGER NOT NULL DEFAULT 0,
    revenue_htg REAL NOT NULL DEFAULT 0,
    revenue_usd REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'published',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS influ_network_followers (
    id TEXT PRIMARY KEY,
    visitor_key TEXT NOT NULL UNIQUE,
    user_id TEXT,
    follower_name TEXT NOT NULL DEFAULT 'Vizitè INFLU',
    follower_email TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS influ_network_reactions (
    id TEXT PRIMARY KEY,
    network_post_id TEXT NOT NULL REFERENCES influ_network_posts(id) ON DELETE CASCADE,
    visitor_key TEXT NOT NULL,
    reaction_type TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE(network_post_id, visitor_key, reaction_type)
  );

  CREATE TABLE IF NOT EXISTS influ_network_comments (
    id TEXT PRIMARY KEY,
    network_post_id TEXT NOT NULL REFERENCES influ_network_posts(id) ON DELETE CASCADE,
    user_id TEXT,
    author_name TEXT NOT NULL DEFAULT 'Vizitè INFLU',
    comment_text TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS influ_network_visits (
    id TEXT PRIMARY KEY,
    network_post_id TEXT,
    visitor_key TEXT NOT NULL,
    referrer TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );
`);

function ensureColumn(table: string, column: string, definition: string): void {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

ensureColumn('users', 'role', "TEXT NOT NULL DEFAULT 'creator'");
ensureColumn('users', 'is_vip', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('users', 'influ_publish_access', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('users', 'influ_admission_status', "TEXT NOT NULL DEFAULT 'none'");
ensureColumn('users', 'influ_admission_note', "TEXT NOT NULL DEFAULT ''");
ensureColumn('users', 'influ_admission_requested_at', 'TEXT');
ensureColumn('users', 'category', "TEXT NOT NULL DEFAULT 'Digital Creator'");
ensureColumn('users', 'website', "TEXT NOT NULL DEFAULT ''");
ensureColumn('users', 'location', "TEXT NOT NULL DEFAULT ''");
ensureColumn('users', 'preferred_language', "TEXT NOT NULL DEFAULT 'en'");
ensureColumn('users', 'subscription_plan', "TEXT NOT NULL DEFAULT 'none'");
ensureColumn('users', 'subscription_status', "TEXT NOT NULL DEFAULT 'inactive'");
ensureColumn('users', 'subscription_expires_at', 'TEXT');
ensureColumn('users', 'account_status', "TEXT NOT NULL DEFAULT 'active'");

ensureColumn('posts', 'content_category', "TEXT NOT NULL DEFAULT 'general'");
ensureColumn('posts', 'auto_promoted', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('posts', 'influ_magnetic_url', "TEXT NOT NULL DEFAULT ''");

ensureColumn('connected_accounts', 'profile_url', "TEXT NOT NULL DEFAULT ''");
ensureColumn('connected_accounts', 'network_bio', "TEXT NOT NULL DEFAULT ''");
ensureColumn('connected_accounts', 'bridge_enabled', 'INTEGER NOT NULL DEFAULT 1');
ensureColumn('connected_accounts', 'user_access_token', "TEXT NOT NULL DEFAULT ''");
ensureColumn('connected_accounts', 'account_type', "TEXT NOT NULL DEFAULT ''");
ensureColumn('facebook_pages', 'instagram_business_account_id', "TEXT NOT NULL DEFAULT ''");
ensureColumn('facebook_pages', 'page_url', "TEXT NOT NULL DEFAULT ''");
ensureColumn('post_platform_statuses', 'publish_mode', "TEXT NOT NULL DEFAULT 'sandbox'");
ensureColumn('post_platform_statuses', 'shares', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('plan_payments', 'payer_phone', "TEXT NOT NULL DEFAULT ''");
ensureColumn('plan_payments', 'order_id', "TEXT NOT NULL DEFAULT ''");
ensureColumn('plan_payments', 'transaction_id', "TEXT NOT NULL DEFAULT ''");
ensureColumn('plan_payments', 'provider', "TEXT NOT NULL DEFAULT 'manual'");
ensureColumn('influ_network_posts', 'attachments_json', "TEXT NOT NULL DEFAULT '[]'");

export const DEMO_USER_ID = 'user_demo_maya';
export const SUPER_ADMIN_EMAIL = 'nickdoubleface@gmail.com';
export const SUPER_ADMIN_ID = 'user_super_admin_nick';
export const DEFAULT_META_LOGIN_CONFIG_ID = '1199598359270805';

export function getAppSetting(key: string): string {
  const row = db.prepare('SELECT value FROM app_settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  return row?.value || '';
}

export function setAppSetting(key: string, value: string): void {
  db.prepare(`
    INSERT INTO app_settings (key, value, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `).run(key, value, new Date().toISOString());
}

export function getPaymentConfig(): PaymentConfig {
  const clientId = String(process.env.MONCASH_CLIENT_ID || '').trim();
  const clientSecret = String(process.env.MONCASH_CLIENT_SECRET || '').trim();
  const isTestCred = clientId.startsWith('test_') || clientSecret.startsWith('test_');
  const savedMode = getAppSetting('payment_moncash_mode');
  const envMode =
    isTestCred || process.env.MONCASH_MODE === 'sandbox' ? 'sandbox' : 'live';
  const moncashMode = isTestCred
    ? 'sandbox'
    : savedMode === 'sandbox' || savedMode === 'live'
      ? savedMode
      : envMode;

  const tranzakAppId = String(process.env.TRANZAK_APP_ID || '').trim();
  const tranzakAppKey = String(process.env.TRANZAK_APP_KEY || '').trim();
  const tranzakWebhookSecret = String(process.env.TRANZAK_WEBHOOK_SECRET || '').trim();
  const isTranzakTestCred =
    tranzakAppId.toLowerCase().startsWith('test_') ||
    tranzakAppId.toLowerCase().startsWith('sandbox_') ||
    tranzakAppKey.toLowerCase().startsWith('test_');
  const savedTranzakMode = getAppSetting('payment_tranzak_mode');
  const envTranzakMode =
    isTranzakTestCred || process.env.TRANZAK_MODE === 'sandbox' ? 'sandbox' : 'live';
  const tranzakMode = isTranzakTestCred
    ? 'sandbox'
    : savedTranzakMode === 'sandbox' || savedTranzakMode === 'live'
      ? savedTranzakMode
      : envTranzakMode;
  const savedTranzakCurrency = getAppSetting('payment_tranzak_currency');
  const tranzakCurrency = savedTranzakCurrency === 'USD' ? 'USD' : 'HTG';

  return {
    moncashNumber: getAppSetting('payment_moncash_number'),
    natcashNumber: getAppSetting('payment_natcash_number'),
    beneficiaryName: getAppSetting('payment_beneficiary_name') || 'INFLU Publishing Hub',
    moncashMode,
    moncashApiConfigured: Boolean(clientId && clientSecret),
    tranzakMode,
    tranzakCurrency,
    tranzakApiConfigured: Boolean(tranzakAppId && tranzakAppKey),
    tranzakWebhookConfigured: Boolean(tranzakWebhookSecret),
  };
}

const existingMetaConfig = getAppSetting('meta_login_config_id').trim();
const envMetaConfig = String(process.env.FACEBOOK_LOGIN_CONFIG_ID || '').trim();
if (!/^\d{6,30}$/.test(existingMetaConfig)) {
  const validInitialMetaConfig = /^\d{6,30}$/.test(envMetaConfig)
    ? envMetaConfig
    : DEFAULT_META_LOGIN_CONFIG_ID;
  setAppSetting('meta_login_config_id', validInitialMetaConfig);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function createSession(userId: string): string {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7).toISOString();
  db.prepare(
    'INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)'
  ).run(tokenHash, userId, expiresAt, new Date().toISOString());
  return rawToken;
}

export function getCustomNetworks(): CustomNetworkDefinition[] {
  const rows = db
    .prepare('SELECT * FROM custom_networks ORDER BY created_at ASC')
    .all() as any[];
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    accentHex: r.accent_hex || '#6366F1',
    oauthAuthorizeUrl: r.oauth_authorize_url || '',
    apiDocsUrl: r.api_docs_url || '',
    maxChars: Number(r.max_chars || 2000),
    supportsImages: Boolean(r.supports_images),
    supportsVideo: Boolean(r.supports_video),
    supportsLive: Boolean(r.supports_live),
    supportsTextOnly: Boolean(r.supports_text_only),
    enabled: Boolean(r.enabled),
    createdBy: r.created_by || '',
    createdAt: r.created_at,
  }));
}

export function getEnabledCustomNetworks(): CustomNetworkDefinition[] {
  return getCustomNetworks().filter((n) => n.enabled);
}

export function getAllKnownPlatformSlugs(): SocialPlatform[] {
  const customSlugs = getCustomNetworks().map((n) => n.slug);
  return [...ALL_PLATFORMS, ...customSlugs];
}

export function ensureUserAccountsInitialized(userId: string, handleBase: string, displayName: string): void {
  const existing = db
    .prepare('SELECT platform FROM connected_accounts WHERE user_id = ?')
    .all(userId) as Array<{ platform: string }>;
  const existingSet = new Set(existing.map((r) => r.platform));
  const insertStmt = db.prepare(`
    INSERT INTO connected_accounts (
      id, user_id, platform, connected, account_handle, account_name,
      followers_count, external_account_id, mode, connected_at
    ) VALUES (?, ?, ?, 0, '', '', 0, NULL, 'sandbox', NULL)
  `);

  const targetPlatforms = [
    ...ALL_PLATFORMS,
    ...getEnabledCustomNetworks().map((n) => n.slug),
  ];

  for (const platform of targetPlatforms) {
    if (!existingSet.has(platform)) {
      insertStmt.run(`acc_${userId}_${platform}`, userId, platform);
    }
  }
}

export function seedDemoData(): void {
  const now = Date.now();
  const createdAt = new Date(now - 1000 * 60 * 60 * 24 * 14).toISOString();

  const demoNetworkProfiles: Record<
    SocialPlatform,
    { handle: string; name: string; followers: number; url: string; bio: string }
  > = {
    instagram: {
      handle: '@mayacreates',
      name: 'Maya Lin',
      followers: 48200,
      url: 'https://instagram.com/mayacreates',
      bio: '4K studio lighting & camera gear breakdowns.',
    },
    tiktok: {
      handle: '@mayacreates',
      name: 'Maya Lin',
      followers: 86400,
      url: 'https://tiktok.com/@mayacreates',
      bio: '60-second filmmaking & creator desk setups.',
    },
    youtube: {
      handle: '@MayaLinStudio',
      name: 'Maya Lin Studio',
      followers: 124500,
      url: 'https://youtube.com/@MayaLinStudio',
      bio: 'Full camera workflows, tutorials, and weekly live Q&As.',
    },
    facebook: {
      handle: '/mayalinstudio',
      name: 'Maya Lin Studio',
      followers: 21400,
      url: 'https://facebook.com/mayalinstudio',
      bio: 'Official creator Page for Maya Lin Studio.',
    },
    x: {
      handle: '@mayacreates',
      name: 'Maya Lin',
      followers: 31900,
      url: 'https://x.com/mayacreates',
      bio: 'Shooting 4K creator workflows & building in public.',
    },
    linkedin: {
      handle: 'in/mayalin-producer',
      name: 'Maya Lin · Creative Producer',
      followers: 14800,
      url: 'https://linkedin.com/in/mayalin-producer',
      bio: 'Video Producer & Creative Technologist.',
    },
    twitch: {
      handle: '@mayacreateslive',
      name: 'MayaCreatesLive',
      followers: 19300,
      url: 'https://twitch.tv/mayacreateslive',
      bio: 'Live editing sessions, color grading, and studio Q&A.',
    },
    pinterest: {
      handle: '@mayacreates',
      name: 'Maya Lin · Studio Inspiration',
      followers: 27600,
      url: 'https://www.pinterest.com/mayacreates/',
      bio: 'Visual moodboards, lighting setups, and creator studio aesthetics.',
    },
  };

  const demoExists = db.prepare('SELECT id FROM users WHERE id = ?').get(DEMO_USER_ID);
  if (!demoExists) {
    db.prepare(`
      INSERT INTO users (
        id, email, password_hash, role, display_name, handle, bio, category, website, location, preferred_language, avatar_url, auth_provider, created_at
      ) VALUES (?, ?, '', 'creator', ?, ?, ?, 'Video & Tech Creator', 'https://mayalin.studio', 'Los Angeles, CA', 'en', ?, 'demo', ?)
    `).run(
      DEMO_USER_ID,
      'maya@influ.app',
      'Maya Lin',
      '@mayacreates',
      'Visual storyteller & tech creator. Shooting 4K workflows, lighting breakdowns, and live Q&As.',
      '/src/assets/images/avatar_creator_demo_1795718780561.jpg',
      createdAt
    );

    const insertAcc = db.prepare(`
      INSERT INTO connected_accounts (
        id, user_id, platform, connected, account_handle, account_name, profile_url, network_bio,
        followers_count, external_account_id, bridge_enabled, mode, connected_at
      ) VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, ?, 1, 'sandbox', ?)
    `);

    for (const platform of ALL_PLATFORMS) {
      const cfg = demoNetworkProfiles[platform];
      insertAcc.run(
        `acc_${DEMO_USER_ID}_${platform}`,
        DEMO_USER_ID,
        platform,
        cfg.handle,
        cfg.name,
        cfg.url,
        cfg.bio,
        cfg.followers,
        `ext_${platform}_maya`,
        createdAt
      );
    }

    // Seed Facebook Pages for demo user
    saveFacebookPages(
      DEMO_USER_ID,
      [
        {
          pageId: 'ext_facebook_maya',
          pageName: 'Maya Lin Studio',
          category: 'Video Creator',
          accessToken: '',
          followersCount: 21400,
        },
        {
          pageId: 'ext_facebook_maya_bts',
          pageName: 'Maya Lin Behind The Scenes',
          category: 'Media Production',
          accessToken: '',
          followersCount: 9200,
        },
      ],
      'sandbox'
    );
  } else {
    ensureUserAccountsInitialized(DEMO_USER_ID, '@mayacreates', 'Maya Lin');
    // Ensure all built-in networks are connected for demo user if any were disconnected initially
    const updateDemoAcc = db.prepare(`
      UPDATE connected_accounts
      SET connected = 1,
          account_handle = CASE WHEN account_handle = '' THEN ? ELSE account_handle END,
          account_name = CASE WHEN account_name = '' THEN ? ELSE account_name END,
          profile_url = CASE WHEN profile_url = '' THEN ? ELSE profile_url END,
          network_bio = CASE WHEN network_bio = '' THEN ? ELSE network_bio END,
          followers_count = CASE WHEN followers_count = 0 THEN ? ELSE followers_count END,
          external_account_id = COALESCE(external_account_id, ?),
          bridge_enabled = 1,
          connected_at = COALESCE(connected_at, ?)
      WHERE user_id = ? AND platform = ? AND connected = 0
    `);
    for (const platform of ALL_PLATFORMS) {
      const cfg = demoNetworkProfiles[platform];
      updateDemoAcc.run(
        cfg.handle,
        cfg.name,
        cfg.url,
        cfg.bio,
        cfg.followers,
        `ext_${platform}_maya`,
        createdAt,
        DEMO_USER_ID,
        platform
      );
    }
  }

  // Seed or elevate Super Admin: nickdoubleface@gmail.com
  const existingAdmin = db
    .prepare('SELECT id FROM users WHERE LOWER(email) = ?')
    .get(SUPER_ADMIN_EMAIL) as { id: string } | undefined;

  if (!existingAdmin) {
    db.prepare(`
      INSERT INTO users (
        id, email, password_hash, role, display_name, handle, bio, category, website, location, preferred_language, avatar_url, auth_provider, created_at
      ) VALUES (?, ?, '', 'super_admin', ?, ?, ?, 'Platform Super Admin', 'https://influ.app', 'Global', 'ht', ?, 'email', ?)
    `).run(
      SUPER_ADMIN_ID,
      SUPER_ADMIN_EMAIL,
      'Nick (Super Admin)',
      '@nickdoubleface',
      'Super Administrator & Creator Lead on Influ.',
      '/src/assets/images/avatar_creator_demo_1795718780561.jpg',
      createdAt
    );

    const insertAdminAcc = db.prepare(`
      INSERT INTO connected_accounts (
        id, user_id, platform, connected, account_handle, account_name, profile_url, network_bio,
        followers_count, external_account_id, bridge_enabled, mode, connected_at
      ) VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, ?, 1, 'sandbox', ?)
    `);
    for (const platform of ALL_PLATFORMS) {
      const adminUrl =
        platform === 'facebook'
          ? ''
          : platform === 'instagram'
            ? 'https://www.instagram.com/nickdoubleface/'
            : platform === 'tiktok'
              ? 'https://www.tiktok.com/@nickdoubleface'
              : platform === 'youtube'
                ? 'https://www.youtube.com/@nickdoubleface'
                : platform === 'x'
                  ? 'https://x.com/nickdoubleface'
                  : platform === 'linkedin'
                    ? 'https://www.linkedin.com/in/nickdoubleface'
                    : platform === 'pinterest'
                      ? 'https://www.pinterest.com/nickdoubleface/'
                      : 'https://www.twitch.tv/nickdoubleface';
      insertAdminAcc.run(
        `acc_${SUPER_ADMIN_ID}_${platform}`,
        SUPER_ADMIN_ID,
        platform,
        platform === 'linkedin' ? 'in/nickdoubleface' : '@nickdoubleface',
        `Nick Official (${platform})`,
        adminUrl,
        'Official Super Admin network channel connected to Influ.',
        50000,
        `ext_${platform}_nick`,
        createdAt
      );
    }
  } else {
    db.prepare("UPDATE users SET role = 'super_admin' WHERE id = ?").run(existingAdmin.id);
    ensureUserAccountsInitialized(existingAdmin.id, '@nickdoubleface', 'Nick');
  }

  // Ensure demo, admin & super admin accounts always carry active Pro Full Access & VIP defaults
  db.prepare(
    "UPDATE users SET subscription_plan = 'pro_1000', subscription_status = 'active', account_status = 'active' WHERE id = ? OR LOWER(email) = ? OR role IN ('admin', 'super_admin')"
  ).run(DEMO_USER_ID, SUPER_ADMIN_EMAIL);
  db.prepare("UPDATE users SET is_vip = 1 WHERE role IN ('admin', 'super_admin') OR LOWER(email) = ?").run(
    SUPER_ADMIN_EMAIL
  );

  // Repair any legacy auto-guessed sandbox URLs that produce "Ce contenu n'est pas disponible"
  db.prepare(`
    UPDATE connected_accounts
    SET profile_url = ''
    WHERE platform = 'facebook'
      AND mode = 'sandbox'
      AND (external_account_id IS NULL OR external_account_id LIKE 'ext_%')
      AND profile_url != ''
      AND profile_url NOT LIKE '%profile.php%'
      AND profile_url NOT LIKE '%facebook.com/me%'
  `).run();

  db.prepare(`
    UPDATE connected_accounts
    SET profile_url = REPLACE(REPLACE(profile_url, 'https://twitch.com/', 'https://www.twitch.tv/'), 'https://www.twitch.com/', 'https://www.twitch.tv/')
    WHERE platform = 'twitch' AND profile_url LIKE '%twitch.com/%'
  `).run();

  db.prepare(`
    UPDATE connected_accounts
    SET profile_url = REPLACE(profile_url, 'https://tiktok.com/', 'https://www.tiktok.com/@')
    WHERE platform = 'tiktok' AND profile_url LIKE 'https://tiktok.com/%' AND profile_url NOT LIKE 'https://tiktok.com/@%'
  `).run();

  db.prepare(`
    UPDATE connected_accounts
    SET profile_url = REPLACE(profile_url, 'https://youtube.com/', 'https://www.youtube.com/@')
    WHERE platform = 'youtube' AND profile_url LIKE 'https://youtube.com/%' AND profile_url NOT LIKE 'https://youtube.com/@%' AND profile_url NOT LIKE 'https://youtube.com/channel/%'
  `).run();

  db.prepare(`
    UPDATE connected_accounts
    SET profile_url = REPLACE(profile_url, 'https://linkedin.com/', 'https://www.linkedin.com/in/')
    WHERE platform = 'linkedin' AND profile_url LIKE 'https://linkedin.com/%' AND profile_url NOT LIKE 'https://linkedin.com/in/%'
  `).run();

  const demoPostExists = db.prepare('SELECT id FROM posts WHERE id = ?').get('post_demo_1');
  if (demoPostExists) {
    db.prepare("UPDATE post_platform_statuses SET external_url = 'https://www.instagram.com/mayacreates/' WHERE id IN ('pps_demo_1_ig', 'pps_demo_2_ig') AND external_url LIKE '%/p/demo-%'").run();
    db.prepare("UPDATE post_platform_statuses SET external_url = 'https://x.com/mayacreates' WHERE id IN ('pps_demo_1_x', 'pps_demo_2_x') AND external_url LIKE '%/status/189%'").run();
    db.prepare("UPDATE post_platform_statuses SET external_url = 'https://www.youtube.com/@MayaLinStudio' WHERE id = 'pps_demo_2_yt' AND external_url LIKE '%/post/demo-%'").run();
    return;
  }

  // Seed 2 sample past posts
  const post1Time = new Date(now - 1000 * 60 * 60 * 36).toISOString();
  const post2Time = new Date(now - 1000 * 60 * 60 * 78).toISOString();

  db.prepare(`
    INSERT INTO posts (
      id, user_id, format, title, content, media_urls, aspect_ratio, thumbnail_url,
      status, scheduled_for, published_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)
  `).run(
    'post_demo_1',
    DEMO_USER_ID,
    'text_image',
    '',
    'Rebuilt the desk key-light rig with acoustic oak slats and a single overhead bounce. Clean shadows change everything on camera. #CreatorSetup #Filmmaking #StudioDesign',
    JSON.stringify(['/src/assets/images/post_studio_gear_1795718780684.jpg']),
    '4:3',
    '',
    'published',
    post1Time,
    post1Time
  );

  db.prepare(`
    INSERT INTO posts (
      id, user_id, format, title, content, media_urls, aspect_ratio, thumbnail_url,
      status, scheduled_for, published_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)
  `).run(
    'post_demo_2',
    DEMO_USER_ID,
    'text_image',
    '',
    'Morning planning sprint by the loft window before rolling A-roll. Scripting the full multi-cam workflow breakdown for Friday. #BehindTheScenes #ContentCreator',
    JSON.stringify(['/src/assets/images/post_golden_city_1795718782144.jpg']),
    '4:3',
    '',
    'published',
    post2Time,
    post2Time
  );

  const insertStatus = db.prepare(`
    INSERT INTO post_platform_statuses (
      id, post_id, platform, status, external_post_id, external_url, error_message,
      impressions, likes, comments, updated_at
    ) VALUES (?, ?, ?, 'published', ?, ?, NULL, ?, ?, ?, ?)
  `);

  insertStatus.run(
    'pps_demo_1_ig',
    'post_demo_1',
    'instagram',
    'ig_18029481',
    'https://www.instagram.com/p/demo-studio-rig/',
    18420,
    1490,
    84,
    post1Time
  );
  insertStatus.run(
    'pps_demo_1_x',
    'post_demo_1',
    'x',
    'x_18940219',
    'https://x.com/mayacreates/status/18940219',
    12350,
    642,
    47,
    post1Time
  );

  insertStatus.run(
    'pps_demo_2_ig',
    'post_demo_2',
    'instagram',
    'ig_18025104',
    'https://www.instagram.com/p/demo-morning-sprint/',
    14210,
    1180,
    62,
    post2Time
  );
  insertStatus.run(
    'pps_demo_2_yt',
    'post_demo_2',
    'youtube',
    'yt_9948120',
    'https://www.youtube.com/post/demo-morning-sprint',
    26900,
    2140,
    158,
    post2Time
  );
  insertStatus.run(
    'pps_demo_2_x',
    'post_demo_2',
    'x',
    'x_18931044',
    'https://x.com/mayacreates/status/18931044',
    9840,
    510,
    31,
    post2Time
  );

  // Seed default idle live stream config
  db.prepare(`
    INSERT INTO live_streams (
      id, user_id, title, platforms, rtmp_ingest_url, stream_key, status, started_at, ended_at, peak_viewers
    ) VALUES (?, ?, ?, ?, ?, ?, 'idle', NULL, NULL, 0)
  `).run(
    'live_demo_default',
    DEMO_USER_ID,
    'Creator Lighting & Multi-Cam Q&A',
    JSON.stringify(['youtube', 'instagram']),
    'rtmps://ingest.influ.app/live',
    `live_sk_${crypto.randomBytes(12).toString('hex')}`
  );
}

seedDemoData();

export function mapUserRow(row: any): UserProfile {
  const rawPlan = String(row.subscription_plan || 'none');
  const subscriptionPlan: SubscriptionPlanId =
    rawPlan === 'starter_500' || rawPlan === 'pro_1000' ? rawPlan : 'none';
  const rawSubStatus = String(row.subscription_status || 'inactive');
  const subscriptionStatus: SubscriptionStatus =
    rawSubStatus === 'active' || rawSubStatus === 'pending' || rawSubStatus === 'suspended'
      ? rawSubStatus
      : 'inactive';
  const rawRole = String(row.role || 'creator');
  const role: UserRole =
    rawRole === 'super_admin' ? 'super_admin' : rawRole === 'admin' ? 'admin' : 'creator';
  const isVip = Boolean(row.is_vip) || role === 'super_admin' || role === 'admin';
  const rawAdm = String(row.influ_admission_status || 'none');
  const influAdmissionStatus: InfluAdmissionStatus =
    rawAdm === 'pending' || rawAdm === 'approved' || rawAdm === 'rejected' ? rawAdm : 'none';
  const canPublishToInflu = role === 'super_admin' || Boolean(row.influ_publish_access);

  return {
    id: row.id,
    email: row.email,
    role,
    isVip,
    canPublishToInflu,
    influAdmissionStatus: canPublishToInflu && role === 'super_admin' ? 'approved' : influAdmissionStatus,
    influAdmissionNote: row.influ_admission_note || '',
    displayName: row.display_name,
    handle: row.handle,
    bio: row.bio || '',
    category: row.category || 'Digital Creator',
    website: row.website || '',
    location: row.location || '',
    preferredLanguage: row.preferred_language || 'en',
    avatarUrl: row.avatar_url,
    authProvider: row.auth_provider,
    subscriptionPlan: isVip ? 'pro_1000' : subscriptionPlan,
    subscriptionStatus: isVip ? 'active' : subscriptionStatus,
    subscriptionExpiresAt: row.subscription_expires_at ?? null,
    accountStatus: row.account_status === 'suspended' ? 'suspended' : 'active',
    createdAt: row.created_at,
  };
}

export function getDisabledPlatforms(): SocialPlatform[] {
  const raw = getAppSetting('disabled_platforms');
  if (!raw) return [];
  const known = new Set(getAllKnownPlatformSlugs());
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((p): p is SocialPlatform => known.has(String(p)))
      : [];
  } catch {
    return [];
  }
}

export function setDisabledPlatforms(platforms: SocialPlatform[]): void {
  const known = new Set(getAllKnownPlatformSlugs());
  const clean = platforms.filter((p) => known.has(String(p)));
  setAppSetting('disabled_platforms', JSON.stringify(clean));
}

export function hasUserFullAccess(userRow: any): boolean {
  if (!userRow) return false;
  const role = String(userRow.role || 'creator');
  if (role === 'super_admin' || role === 'admin' || Boolean(userRow.is_vip)) {
    return true;
  }
  return (
    String(userRow.subscription_status || 'inactive') === 'active' &&
    String(userRow.subscription_plan || 'none') === 'pro_1000'
  );
}

export function getAllowedPlatformsForUser(userRow: any): SocialPlatform[] {
  const disabled = new Set(getDisabledPlatforms());
  const customEnabled = getEnabledCustomNetworks().map((n) => n.slug);

  if (hasUserFullAccess(userRow)) {
    return [...ALL_PLATFORMS, ...customEnabled].filter((p) => !disabled.has(p));
  }
  const plan = String(userRow?.subscription_plan || 'none');
  const status = String(userRow?.subscription_status || 'inactive');
  if (status !== 'active' || plan === 'none') {
    return [];
  }
  if (plan === 'starter_500') {
    return PLAN_CATALOG.starter_500.allowedPlatforms.filter((p) => !disabled.has(p));
  }
  if (plan === 'pro_1000') {
    return [...PLAN_CATALOG.pro_1000.allowedPlatforms, ...customEnabled].filter(
      (p) => !disabled.has(p)
    );
  }
  return [];
}

export function logAdminAction(
  adminEmail: string,
  action: string,
  targetType: string,
  targetId: string,
  detail: string
): void {
  db.prepare(`
    INSERT INTO admin_audit_logs (id, admin_email, action, target_type, target_id, detail, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    `aud_${crypto.randomUUID()}`,
    adminEmail,
    action,
    targetType,
    targetId,
    detail,
    new Date().toISOString()
  );
}

export function getAdminAuditLogs(): AdminAuditLogItem[] {
  const rows = db
    .prepare('SELECT * FROM admin_audit_logs ORDER BY created_at DESC LIMIT 40')
    .all() as any[];
  return rows.map((r) => ({
    id: r.id,
    adminEmail: r.admin_email,
    action: r.action,
    targetType: r.target_type,
    targetId: r.target_id,
    detail: r.detail || '',
    createdAt: r.created_at,
  }));
}

export function getPlanPayments(userId?: string): PlanPaymentRecord[] {
  const rows = userId
    ? (db
        .prepare(`
          SELECT pp.*, u.email as user_email, u.display_name as user_name
          FROM plan_payments pp
          JOIN users u ON u.id = pp.user_id
          WHERE pp.user_id = ?
          ORDER BY pp.created_at DESC LIMIT 30
        `)
        .all(userId) as any[])
    : (db
        .prepare(`
          SELECT pp.*, u.email as user_email, u.display_name as user_name
          FROM plan_payments pp
          JOIN users u ON u.id = pp.user_id
          ORDER BY pp.created_at DESC LIMIT 50
        `)
        .all() as any[]);
  return rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    userEmail: r.user_email,
    userName: r.user_name,
    planId: r.plan_id === 'starter_500' ? 'starter_500' : 'pro_1000',
    amountHtg: Number(r.amount_htg || 0),
    paymentMethod: r.payment_method,
    referenceCode: r.reference_code || '',
    payerPhone: r.payer_phone || '',
    orderId: r.order_id || '',
    transactionId: r.transaction_id || '',
    provider:
      r.provider === 'moncash_api'
        ? 'moncash_api'
        : r.provider === 'tranzak_api'
          ? 'tranzak_api'
          : r.provider === 'sandbox'
            ? 'sandbox'
            : 'manual',
    status: r.status === 'pending' || r.status === 'rejected' ? r.status : 'active',
    createdAt: r.created_at,
    reviewedAt: r.reviewed_at ?? null,
  }));
}

export function mapAccountRow(row: any): ConnectedAccount {
  return {
    id: row.id,
    userId: row.user_id,
    platform: row.platform as SocialPlatform,
    connected: Boolean(row.connected),
    accountHandle: row.account_handle,
    accountName: row.account_name,
    profileUrl: row.profile_url || '',
    networkBio: row.network_bio || '',
    followersCount: Number(row.followers_count || 0),
    externalAccountId: row.external_account_id ?? null,
    accountType: String(row.account_type || ''),
    bridgeEnabled: row.bridge_enabled === undefined ? true : Boolean(row.bridge_enabled),
    hasCustomToken: Boolean(row.access_token),
    mode: row.mode === 'live_api' ? 'live_api' : 'sandbox',
    connectedAt: row.connected_at ?? null,
  };
}

export function getPromotionCampaigns(userId?: string): PromotionCampaignRecord[] {
  const rows = userId
    ? (db
        .prepare(`
          SELECT pc.*, u.email as user_email, u.display_name as display_name
          FROM promotion_campaigns pc
          JOIN users u ON u.id = pc.user_id
          WHERE pc.user_id = ?
          ORDER BY pc.created_at DESC LIMIT 50
        `)
        .all(userId) as any[])
    : (db
        .prepare(`
          SELECT pc.*, u.email as user_email, u.display_name as display_name
          FROM promotion_campaigns pc
          JOIN users u ON u.id = pc.user_id
          ORDER BY pc.created_at DESC LIMIT 60
        `)
        .all() as any[]);
  return rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    userEmail: r.user_email,
    displayName: r.display_name,
    targetType: r.target_type === 'live' ? 'live' : 'post',
    targetId: r.target_id,
    title: r.title || '',
    headline: r.headline || '',
    promoCaption: r.promo_caption || '',
    channels: JSON.parse(r.channels_json || '[]'),
    status: r.status === 'completed' ? 'completed' : 'active',
    boostReach: Number(r.boost_reach || 0),
    boostClicks: Number(r.boost_clicks || 0),
    createdAt: r.created_at,
  }));
}

export function createPromotionCampaign(input: {
  userId: string;
  targetType: 'post' | 'live';
  targetId: string;
  title: string;
  headline: string;
  promoCaption: string;
  channels: SocialPlatform[];
  boostReach: number;
  boostClicks: number;
}): PromotionCampaignRecord {
  const id = `promo_${crypto.randomUUID()}`;
  const createdAt = new Date().toISOString();
  db.prepare(`
    INSERT INTO promotion_campaigns (
      id, user_id, target_type, target_id, title, headline, promo_caption,
      channels_json, status, boost_reach, boost_clicks, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)
  `).run(
    id,
    input.userId,
    input.targetType,
    input.targetId,
    input.title,
    input.headline,
    input.promoCaption,
    JSON.stringify(input.channels),
    input.boostReach,
    input.boostClicks,
    createdAt
  );
  return {
    id,
    userId: input.userId,
    targetType: input.targetType,
    targetId: input.targetId,
    title: input.title,
    headline: input.headline,
    promoCaption: input.promoCaption,
    channels: input.channels,
    status: 'active',
    boostReach: input.boostReach,
    boostClicks: input.boostClicks,
    createdAt,
  };
}

export function getPostsForUser(userId: string): PostRecord[] {
  const postRows = db
    .prepare('SELECT * FROM posts WHERE user_id = ? ORDER BY created_at DESC')
    .all(userId) as any[];
  const statusStmt = db.prepare('SELECT * FROM post_platform_statuses WHERE post_id = ?');
  const campaigns = getPromotionCampaigns(userId);
  const campaignByPostId = new Map<string, PromotionCampaignRecord>();
  for (const c of campaigns) {
    if (c.targetType === 'post' && !campaignByPostId.has(c.targetId)) {
      campaignByPostId.set(c.targetId, c);
    }
  }

  return postRows.map((p) => {
    const statusRows = statusStmt.all(p.id) as any[];
    const platforms: PostPlatformStatusItem[] = statusRows.map((s) => ({
      id: s.id,
      postId: s.post_id,
      platform: s.platform as SocialPlatform,
      status: s.status,
      publishMode: s.publish_mode === 'live_api' ? 'live_api' : 'sandbox',
      externalPostId: s.external_post_id ?? null,
      externalUrl: s.external_url ?? null,
      errorMessage: s.error_message ?? null,
      impressions: Number(s.impressions || 0),
      likes: Number(s.likes || 0),
      comments: Number(s.comments || 0),
      shares: Number(s.shares || 0),
      updatedAt: s.updated_at,
    }));

    return {
      id: p.id,
      userId: p.user_id,
      format: p.format,
      contentCategory: (p.content_category || 'general') as PostContentCategory,
      autoPromoted: Boolean(p.auto_promoted) || campaignByPostId.has(p.id),
      promotionCampaign: campaignByPostId.get(p.id) || null,
      title: p.title,
      content: p.content,
      mediaUrls: JSON.parse(p.media_urls || '[]'),
      aspectRatio: p.aspect_ratio || 'original',
      thumbnailUrl: p.thumbnail_url || '',
      status: p.status,
      scheduledFor: p.scheduled_for ?? null,
      publishedAt: p.published_at ?? null,
      influMagneticUrl:
        p.influ_magnetic_url || (p.status === 'published' ? `/v/${p.id}` : ''),
      createdAt: p.created_at,
      platforms,
    };
  });
}

export function maskStreamKey(rawKey: string): string {
  if (!rawKey || rawKey.length < 10) return 'live_sk_••••••••';
  return `${rawKey.slice(0, 10)}••••••••${rawKey.slice(-4)}`;
}

export function getOrCreateLiveConfig(userId: string): LiveStreamSession & { streamKeyRaw: string } {
  let row = db
    .prepare('SELECT * FROM live_streams WHERE user_id = ? ORDER BY rowid DESC LIMIT 1')
    .get(userId) as any;

  if (!row) {
    const id = `live_${crypto.randomUUID()}`;
    const rawKey = `live_sk_${crypto.randomBytes(12).toString('hex')}`;
    db.prepare(`
      INSERT INTO live_streams (
        id, user_id, title, platforms, rtmp_ingest_url, stream_key, status, started_at, ended_at, peak_viewers
      ) VALUES (?, ?, ?, ?, ?, ?, 'idle', NULL, NULL, 0)
    `).run(
      id,
      userId,
      'Live Creator Session',
      JSON.stringify(['youtube', 'twitch']),
      'rtmps://ingest.influ.app/live',
      rawKey
    );
    row = db.prepare('SELECT * FROM live_streams WHERE id = ?').get(id) as any;
  }

  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    platforms: JSON.parse(row.platforms || '[]'),
    rtmpIngestUrl: row.rtmp_ingest_url,
    streamKeyMasked: maskStreamKey(row.stream_key),
    streamKeyRaw: row.stream_key,
    status: row.status,
    startedAt: row.started_at ?? null,
    endedAt: row.ended_at ?? null,
    peakViewers: Number(row.peak_viewers || 0),
  };
}

export function getFacebookPagesForUser(userId: string): FacebookPageInfo[] {
  const rows = db
    .prepare('SELECT * FROM facebook_pages WHERE user_id = ? ORDER BY is_active DESC, page_name ASC')
    .all(userId) as any[];
  return rows.map((r) => ({
    id: r.id,
    pageId: r.page_id,
    pageName: r.page_name,
    pageUrl: r.page_url || '',
    category: r.category,
    followersCount: Number(r.followers_count || 0),
    instagramBusinessAccountId: r.instagram_business_account_id || undefined,
    isActive: Boolean(r.is_active),
    updatedAt: r.updated_at,
  }));
}

export function saveFacebookPages(
  userId: string,
  pages: Array<{
    pageId: string;
    pageName: string;
    pageUrl?: string;
    category?: string;
    accessToken: string;
    followersCount?: number;
  }>,
  mode: 'live_api' | 'sandbox'
): FacebookPageInfo[] {
  const now = new Date().toISOString();
  const existingActive = db
    .prepare('SELECT page_id FROM facebook_pages WHERE user_id = ? AND is_active = 1')
    .get(userId) as { page_id: string } | undefined;

  const activePageId =
    pages.find((p) => p.pageId === existingActive?.page_id)?.pageId || pages[0]?.pageId || null;

  const upsert = db.prepare(`
    INSERT INTO facebook_pages (
      id, user_id, page_id, page_name, page_url, category, page_access_token, followers_count, is_active, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, page_id) DO UPDATE SET
      page_name = excluded.page_name,
      page_url = CASE WHEN excluded.page_url != '' THEN excluded.page_url ELSE facebook_pages.page_url END,
      category = excluded.category,
      page_access_token = excluded.page_access_token,
      followers_count = excluded.followers_count,
      is_active = excluded.is_active,
      updated_at = excluded.updated_at
  `);

  const tx = db.transaction(() => {
    db.prepare('UPDATE facebook_pages SET is_active = 0 WHERE user_id = ?').run(userId);
    for (const p of pages) {
      const isActive = p.pageId === activePageId ? 1 : 0;
      const computedUrl =
        p.pageUrl ||
        (p.pageId && !p.pageId.startsWith('ext_') && /^\d+$/.test(p.pageId)
          ? `https://www.facebook.com/${p.pageId}`
          : '');
      upsert.run(
        `fbp_${userId}_${p.pageId}`,
        userId,
        p.pageId,
        p.pageName,
        computedUrl,
        p.category || 'Creator Page',
        p.accessToken,
        Number(p.followersCount || 0),
        isActive,
        now
      );
    }

    const active = pages.find((p) => p.pageId === activePageId);
    if (active) {
      const resolvedActiveUrl =
        active.pageUrl ||
        (active.pageId && !active.pageId.startsWith('ext_') && /^\d+$/.test(active.pageId)
          ? `https://www.facebook.com/${active.pageId}`
          : '');
      db.prepare(`
        UPDATE connected_accounts
        SET connected = 1,
            account_handle = ?,
            account_name = ?,
            profile_url = CASE WHEN ? != '' THEN ? ELSE profile_url END,
            followers_count = ?,
            access_token = ?,
            external_account_id = ?,
            mode = ?,
            connected_at = ?
        WHERE user_id = ? AND platform = 'facebook'
      `).run(
        `/${active.pageName.toLowerCase().replace(/[^a-z0-9]+/g, '')}`,
        active.pageName,
        resolvedActiveUrl,
        resolvedActiveUrl,
        Number(active.followersCount || 0),
        active.accessToken,
        active.pageId,
        mode,
        now,
        userId
      );
    }
  });

  tx();
  return getFacebookPagesForUser(userId);
}

export function setActiveFacebookPage(userId: string, pageId: string): ConnectedAccount | null {
  const page = db
    .prepare('SELECT * FROM facebook_pages WHERE user_id = ? AND page_id = ?')
    .get(userId, pageId) as any;
  if (!page) return null;

  const now = new Date().toISOString();
  const resolvedPageUrl =
    String(page.page_url || '').trim() ||
    (page.page_id && !String(page.page_id).startsWith('ext_') && /^\d+$/.test(String(page.page_id))
      ? `https://www.facebook.com/${page.page_id}`
      : '');
  const tx = db.transaction(() => {
    db.prepare('UPDATE facebook_pages SET is_active = 0 WHERE user_id = ?').run(userId);
    db.prepare('UPDATE facebook_pages SET is_active = 1, updated_at = ? WHERE user_id = ? AND page_id = ?').run(
      now,
      userId,
      pageId
    );
    db.prepare(`
      UPDATE connected_accounts
      SET connected = 1,
          account_handle = ?,
          account_name = ?,
          profile_url = CASE WHEN ? != '' THEN ? ELSE profile_url END,
          followers_count = ?,
          access_token = COALESCE(NULLIF(?, ''), access_token),
          external_account_id = ?,
          connected_at = COALESCE(connected_at, ?)
      WHERE user_id = ? AND platform = 'facebook'
    `).run(
      `/${String(page.page_name).toLowerCase().replace(/[^a-z0-9]+/g, '')}`,
      page.page_name,
      resolvedPageUrl,
      resolvedPageUrl,
      Number(page.followers_count || 0),
      page.page_access_token || '',
      page.page_id,
      now,
      userId
    );
  });
  tx();

  const updated = db
    .prepare('SELECT * FROM connected_accounts WHERE user_id = ? AND platform = ?')
    .get(userId, 'facebook');
  return updated ? mapAccountRow(updated) : null;
}

function mapFacebookLiveVideoRow(row: any): FacebookLiveVideo {
  return {
    id: row.id,
    userId: row.user_id,
    targetType: row.target_type === 'user' ? 'user' : 'page',
    targetId: row.target_id,
    targetName: row.target_name || '',
    title: row.title,
    description: row.description || '',
    status: row.status as FacebookLiveStatus,
    streamUrl: row.stream_url,
    secureStreamUrl: row.secure_stream_url,
    inbandGoLive: Boolean(row.inband_go_live),
    mode: row.mode === 'live_api' ? 'live_api' : 'sandbox',
    permalinkUrl: row.permalink_url || '',
    createdAt: row.created_at,
    endedAt: row.ended_at || null,
  };
}

export function getFacebookLiveVideosForUser(userId: string): FacebookLiveVideo[] {
  const rows = db
    .prepare('SELECT * FROM facebook_live_videos WHERE user_id = ? ORDER BY created_at DESC LIMIT 25')
    .all(userId);
  return rows.map(mapFacebookLiveVideoRow);
}

export function getFacebookLiveVideoById(userId: string, liveVideoId: string): FacebookLiveVideo | null {
  const row = db
    .prepare('SELECT * FROM facebook_live_videos WHERE id = ? AND user_id = ?')
    .get(liveVideoId, userId);
  return row ? mapFacebookLiveVideoRow(row) : null;
}

export function upsertFacebookLiveVideo(video: FacebookLiveVideo): FacebookLiveVideo {
  db.prepare(`
    INSERT INTO facebook_live_videos (
      id, user_id, target_type, target_id, target_name, title, description,
      status, stream_url, secure_stream_url, inband_go_live, mode, permalink_url,
      created_at, ended_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      status = excluded.status,
      stream_url = excluded.stream_url,
      secure_stream_url = excluded.secure_stream_url,
      inband_go_live = excluded.inband_go_live,
      permalink_url = excluded.permalink_url,
      ended_at = excluded.ended_at
  `).run(
    video.id,
    video.userId,
    video.targetType,
    video.targetId,
    video.targetName,
    video.title,
    video.description,
    video.status,
    video.streamUrl,
    video.secureStreamUrl,
    video.inbandGoLive ? 1 : 0,
    video.mode,
    video.permalinkUrl,
    video.createdAt,
    video.endedAt
  );
  return getFacebookLiveVideoById(video.userId, video.id)!;
}

export function deleteFacebookLiveVideoById(userId: string, liveVideoId: string): boolean {
  const info = db
    .prepare('DELETE FROM facebook_live_videos WHERE id = ? AND user_id = ?')
    .run(liveVideoId, userId);
  return info.changes > 0;
}

export function getMasterAppControls(): MasterAppControls {
  const raw = getAppSetting('master_app_controls');
  const defaults: MasterAppControls = {
    maintenanceMode: false,
    maintenanceMessage:
      'INFLU anba antretyen pwograme pou amelyore sèvis la. Tanpri eseye ankò nan kèk minit.',
    registrationsEnabled: true,
    aiCoachEnabled: true,
    liveStreamingEnabled: true,
    autoPromoteGlobalEnabled: true,
  };
  if (!raw) return defaults;
  try {
    const parsed = JSON.parse(raw);
    return {
      maintenanceMode: Boolean(parsed.maintenanceMode),
      maintenanceMessage:
        typeof parsed.maintenanceMessage === 'string' && parsed.maintenanceMessage.trim()
          ? parsed.maintenanceMessage.trim().slice(0, 300)
          : defaults.maintenanceMessage,
      registrationsEnabled:
        parsed.registrationsEnabled === undefined ? true : Boolean(parsed.registrationsEnabled),
      aiCoachEnabled: parsed.aiCoachEnabled === undefined ? true : Boolean(parsed.aiCoachEnabled),
      liveStreamingEnabled:
        parsed.liveStreamingEnabled === undefined ? true : Boolean(parsed.liveStreamingEnabled),
      autoPromoteGlobalEnabled:
        parsed.autoPromoteGlobalEnabled === undefined
          ? true
          : Boolean(parsed.autoPromoteGlobalEnabled),
    };
  } catch {
    return defaults;
  }
}

export function setMasterAppControls(partial: Partial<MasterAppControls>): MasterAppControls {
  const current = getMasterAppControls();
  const next: MasterAppControls = {
    maintenanceMode:
      partial.maintenanceMode === undefined
        ? current.maintenanceMode
        : Boolean(partial.maintenanceMode),
    maintenanceMessage:
      partial.maintenanceMessage === undefined
        ? current.maintenanceMessage
        : String(partial.maintenanceMessage || '').trim().slice(0, 300) ||
          current.maintenanceMessage,
    registrationsEnabled:
      partial.registrationsEnabled === undefined
        ? current.registrationsEnabled
        : Boolean(partial.registrationsEnabled),
    aiCoachEnabled:
      partial.aiCoachEnabled === undefined ? current.aiCoachEnabled : Boolean(partial.aiCoachEnabled),
    liveStreamingEnabled:
      partial.liveStreamingEnabled === undefined
        ? current.liveStreamingEnabled
        : Boolean(partial.liveStreamingEnabled),
    autoPromoteGlobalEnabled:
      partial.autoPromoteGlobalEnabled === undefined
        ? current.autoPromoteGlobalEnabled
        : Boolean(partial.autoPromoteGlobalEnabled),
  };
  setAppSetting('master_app_controls', JSON.stringify(next));
  return next;
}

function mapNotificationRow(row: any, isRead?: boolean): AppNotification {
  const sev = String(row.severity || 'info');
  const aud = String(row.target_audience || 'all');
  return {
    id: row.id,
    title: row.title,
    message: row.message,
    severity: (['info', 'success', 'warning', 'promo'].includes(sev)
      ? sev
      : 'info') as NotificationSeverity,
    targetAudience: (['all', 'pro_1000', 'starter_500', 'user'].includes(aud)
      ? aud
      : 'all') as NotificationAudience,
    targetEmail: row.target_email || '',
    createdBy: row.created_by || '',
    createdAt: row.created_at,
    isRead,
  };
}

export function createNotification(input: {
  title: string;
  message: string;
  severity: NotificationSeverity;
  targetAudience: NotificationAudience;
  targetEmail?: string;
  createdBy: string;
}): AppNotification {
  const id = `notif_${crypto.randomUUID()}`;
  const createdAt = new Date().toISOString();
  const targetEmail = String(input.targetEmail || '').trim().toLowerCase();
  db.prepare(`
    INSERT INTO notifications (
      id, title, message, severity, target_audience, target_email, created_by, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    input.title.trim().slice(0, 120),
    input.message.trim().slice(0, 1000),
    input.severity,
    input.targetAudience,
    targetEmail,
    input.createdBy,
    createdAt
  );
  const row = db.prepare('SELECT * FROM notifications WHERE id = ?').get(id);
  return mapNotificationRow(row, false);
}

export function getAllNotificationsAdmin(): AppNotification[] {
  const rows = db
    .prepare('SELECT * FROM notifications ORDER BY created_at DESC LIMIT 60')
    .all() as any[];
  return rows.map((r) => mapNotificationRow(r));
}

export function getNotificationsForUser(
  userId: string,
  plan: SubscriptionPlanId,
  email: string
): { notifications: AppNotification[]; unreadCount: number } {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const rows = db
    .prepare(`
      SELECT n.*,
             CASE WHEN nr.notification_id IS NOT NULL THEN 1 ELSE 0 END AS is_read
      FROM notifications n
      LEFT JOIN notification_reads nr
        ON nr.notification_id = n.id AND nr.user_id = ?
      WHERE n.target_audience = 'all'
         OR (n.target_audience = 'pro_1000' AND ? = 'pro_1000')
         OR (n.target_audience = 'starter_500' AND ? = 'starter_500')
         OR (n.target_audience = 'user' AND LOWER(n.target_email) = ?)
      ORDER BY n.created_at DESC
      LIMIT 40
    `)
    .all(userId, plan, plan, cleanEmail) as any[];

  const notifications = rows.map((r) => mapNotificationRow(r, Boolean(r.is_read)));
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  return { notifications, unreadCount };
}

export function markNotificationRead(userId: string, notificationId: string): void {
  db.prepare(`
    INSERT INTO notification_reads (user_id, notification_id, read_at)
    VALUES (?, ?, ?)
    ON CONFLICT(user_id, notification_id) DO NOTHING
  `).run(userId, notificationId, new Date().toISOString());
}

export function markAllNotificationsRead(
  userId: string,
  plan: SubscriptionPlanId,
  email: string
): void {
  const { notifications } = getNotificationsForUser(userId, plan, email);
  const now = new Date().toISOString();
  const stmt = db.prepare(`
    INSERT INTO notification_reads (user_id, notification_id, read_at)
    VALUES (?, ?, ?)
    ON CONFLICT(user_id, notification_id) DO NOTHING
  `);
  const tx = db.transaction(() => {
    for (const n of notifications) {
      if (!n.isRead) stmt.run(userId, n.id, now);
    }
  });
  tx();
}

export function deleteNotification(notificationId: string): boolean {
  const info = db.prepare('DELETE FROM notifications WHERE id = ?').run(notificationId);
  return info.changes > 0;
}

function mapSupportTicketRow(row: any): SupportTicket {
  const st = String(row.status || 'open');
  const cat = String(row.category || 'general');
  return {
    id: row.id,
    userId: row.user_id,
    userEmail: row.user_email || '',
    userName: row.user_name || '',
    subject: row.subject,
    category: (['general', 'oauth', 'payments', 'live', 'bug', 'vip'].includes(cat)
      ? cat
      : 'general') as SupportTicketCategory,
    message: row.message,
    status: (['open', 'answered', 'resolved'].includes(st) ? st : 'open') as SupportTicketStatus,
    adminReply: row.admin_reply || '',
    repliedBy: row.replied_by || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function createSupportTicket(input: {
  userId: string;
  subject: string;
  category: SupportTicketCategory;
  message: string;
}): SupportTicket {
  const id = `tkt_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO support_tickets (
      id, user_id, subject, category, message, status, admin_reply, replied_by, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, 'open', '', '', ?, ?)
  `).run(
    id,
    input.userId,
    input.subject.trim().slice(0, 140),
    input.category,
    input.message.trim().slice(0, 2000),
    now,
    now
  );
  const row = db
    .prepare(`
      SELECT st.*, u.email AS user_email, u.display_name AS user_name
      FROM support_tickets st
      JOIN users u ON u.id = st.user_id
      WHERE st.id = ?
    `)
    .get(id);
  return mapSupportTicketRow(row);
}

export function getSupportTicketsForUser(userId: string): SupportTicket[] {
  const rows = db
    .prepare(`
      SELECT st.*, u.email AS user_email, u.display_name AS user_name
      FROM support_tickets st
      JOIN users u ON u.id = st.user_id
      WHERE st.user_id = ?
      ORDER BY st.updated_at DESC
      LIMIT 30
    `)
    .all(userId) as any[];
  return rows.map(mapSupportTicketRow);
}

export function getAllSupportTicketsAdmin(): SupportTicket[] {
  const rows = db
    .prepare(`
      SELECT st.*, u.email AS user_email, u.display_name AS user_name
      FROM support_tickets st
      JOIN users u ON u.id = st.user_id
      ORDER BY CASE WHEN st.status = 'open' THEN 0 WHEN st.status = 'answered' THEN 1 ELSE 2 END, st.updated_at DESC
      LIMIT 80
    `)
    .all() as any[];
  return rows.map(mapSupportTicketRow);
}

export function replySupportTicket(
  ticketId: string,
  input: { adminReply?: string; status?: SupportTicketStatus; repliedBy: string }
): SupportTicket | null {
  const existing = db.prepare('SELECT * FROM support_tickets WHERE id = ?').get(ticketId) as any;
  if (!existing) return null;
  const now = new Date().toISOString();
  const nextReply =
    input.adminReply !== undefined ? input.adminReply.trim().slice(0, 2000) : existing.admin_reply;
  const nextStatus: SupportTicketStatus =
    input.status || (nextReply ? 'answered' : (existing.status as SupportTicketStatus));
  db.prepare(`
    UPDATE support_tickets
    SET admin_reply = ?, status = ?, replied_by = ?, updated_at = ?
    WHERE id = ?
  `).run(nextReply, nextStatus, input.repliedBy, now, ticketId);

  const row = db
    .prepare(`
      SELECT st.*, u.email AS user_email, u.display_name AS user_name
      FROM support_tickets st
      JOIN users u ON u.id = st.user_id
      WHERE st.id = ?
    `)
    .get(ticketId);
  return row ? mapSupportTicketRow(row) : null;
}

// --- INFLU Social Network, Public Audience & Monetization Helpers ---

const DEFAULT_MONETIZATION_RATES: InfluMonetizationRates = {
  perViewHtg: 0.5,
  perLikeHtg: 1.0,
  perShareHtg: 2.5,
  perSubscribeHtg: 5.0,
  htgPerUsd: 132,
};

export function getInfluMonetizationRates(): InfluMonetizationRates {
  const num = (key: string, fallback: number) => {
    const raw = getAppSetting(key);
    if (raw === null || raw === undefined || String(raw).trim() === '') return fallback;
    const v = Number(raw);
    return Number.isFinite(v) && v >= 0 ? v : fallback;
  };
  const htgPerUsd = num('influ_monetization_htg_per_usd', DEFAULT_MONETIZATION_RATES.htgPerUsd);
  return {
    perViewHtg: num('influ_monetization_per_view_htg', DEFAULT_MONETIZATION_RATES.perViewHtg),
    perLikeHtg: num('influ_monetization_per_like_htg', DEFAULT_MONETIZATION_RATES.perLikeHtg),
    perShareHtg: num('influ_monetization_per_share_htg', DEFAULT_MONETIZATION_RATES.perShareHtg),
    perSubscribeHtg: num('influ_monetization_per_sub_htg', DEFAULT_MONETIZATION_RATES.perSubscribeHtg),
    htgPerUsd: htgPerUsd > 0 ? htgPerUsd : 132,
  };
}

export function setInfluMonetizationRates(rates: Partial<InfluMonetizationRates>): InfluMonetizationRates {
  const current = getInfluMonetizationRates();
  const sanitize = (v: unknown, fb: number) => {
    if (v === null || v === undefined || String(v).trim() === '') return fb;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 && n <= 10000 ? Number(n.toFixed(2)) : fb;
  };
  const next: InfluMonetizationRates = {
    perViewHtg: sanitize(rates.perViewHtg, current.perViewHtg),
    perLikeHtg: sanitize(rates.perLikeHtg, current.perLikeHtg),
    perShareHtg: sanitize(rates.perShareHtg, current.perShareHtg),
    perSubscribeHtg: sanitize(rates.perSubscribeHtg, current.perSubscribeHtg),
    htgPerUsd: Math.max(1, sanitize(rates.htgPerUsd, current.htgPerUsd)),
  };
  setAppSetting('influ_monetization_per_view_htg', String(next.perViewHtg));
  setAppSetting('influ_monetization_per_like_htg', String(next.perLikeHtg));
  setAppSetting('influ_monetization_per_share_htg', String(next.perShareHtg));
  setAppSetting('influ_monetization_per_sub_htg', String(next.perSubscribeHtg));
  setAppSetting('influ_monetization_htg_per_usd', String(next.htgPerUsd));

  // Recompute existing posts revenue under updated rates
  const allIds = db.prepare('SELECT id FROM influ_network_posts').all() as Array<{ id: string }>;
  for (const r of allIds) {
    recalculateInfluPostRevenue(r.id);
  }
  return next;
}

export function recalculateInfluPostRevenue(postId: string): void {
  const row = db.prepare('SELECT * FROM influ_network_posts WHERE id = ?').get(postId) as any;
  if (!row) return;
  const rates = getInfluMonetizationRates();
  const revHtg = Number(
    (
      Number(row.views_count || 0) * rates.perViewHtg +
      Number(row.likes_count || 0) * rates.perLikeHtg +
      (Number(row.shares_count || 0) + Number(row.reshares_count || 0)) * rates.perShareHtg +
      Number(row.subscribers_gained || 0) * rates.perSubscribeHtg
    ).toFixed(2)
  );
  const revUsd = Number((revHtg / Math.max(1, rates.htgPerUsd)).toFixed(2));
  db.prepare('UPDATE influ_network_posts SET revenue_htg = ?, revenue_usd = ? WHERE id = ?').run(
    revHtg,
    revUsd,
    postId
  );
}

const VALID_INFLU_CONTENT_TYPES: InfluContentType[] = [
  'text',
  'photo',
  'video',
  'live',
  'document',
  'archive',
  'audio',
  'mixed',
];

function normalizeInfluContentType(raw: unknown): InfluContentType {
  const s = String(raw || 'text').trim().toLowerCase() as InfluContentType;
  return VALID_INFLU_CONTENT_TYPES.includes(s) ? s : 'text';
}

function mapInfluNetworkPostRow(
  r: any,
  visitorKey?: string,
  appUrl?: string
): InfluNetworkPost {
  let mediaUrls: string[] = [];
  try {
    const parsed = JSON.parse(r.media_urls || '[]');
    if (Array.isArray(parsed)) mediaUrls = parsed.map((u) => String(u)).filter(Boolean);
  } catch {
    mediaUrls = [];
  }

  let attachments: InfluAttachment[] = [];
  try {
    const parsedAtt = JSON.parse(r.attachments_json || '[]');
    if (Array.isArray(parsedAtt)) {
      attachments = parsedAtt
        .filter((a: any) => a && typeof a.url === 'string' && a.url.trim())
        .map((a: any) => ({
          url: String(a.url),
          name: String(a.name || 'Fichye'),
          mimeType: String(a.mimeType || 'application/octet-stream'),
          sizeBytes: Math.max(0, Number(a.sizeBytes || 0)),
          kind:
            a.kind === 'photo' ||
            a.kind === 'video' ||
            a.kind === 'audio' ||
            a.kind === 'document' ||
            a.kind === 'archive'
              ? a.kind
              : 'other',
          durationSeconds:
            typeof a.durationSeconds === 'number' && a.durationSeconds >= 0
              ? a.durationSeconds
              : undefined,
        }));
    }
  } catch {
    attachments = [];
  }

  let likedByMe = false;
  let resharedByMe = false;
  if (visitorKey) {
    const rxns = db
      .prepare('SELECT reaction_type FROM influ_network_reactions WHERE network_post_id = ? AND visitor_key = ?')
      .all(r.id, visitorKey) as Array<{ reaction_type: string }>;
    likedByMe = rxns.some((x) => x.reaction_type === 'like');
    resharedByMe = rxns.some((x) => x.reaction_type === 'reshare');
  }

  const baseUrl = appUrl ? appUrl.replace(/\/$/, '') : '';
  return {
    id: r.id,
    sourcePostId: r.source_post_id || null,
    userId: r.user_id,
    authorName: r.author_name || 'INFLU Creator',
    authorHandle: r.author_handle || '@influ',
    authorAvatar: r.author_avatar || '',
    authorRole:
      r.author_role === 'super_admin' ? 'super_admin' : r.author_role === 'admin' ? 'admin' : 'creator',
    title: r.title || '',
    content: r.content || '',
    mediaUrls,
    attachments,
    contentType: normalizeInfluContentType(r.content_type),
    category: r.category || 'general',
    isFeaturedAdmin: Boolean(r.is_featured_admin),
    externalSourceUrl: r.external_source_url || '',
    viewsCount: Number(r.views_count || 0),
    uniqueVisitorsCount: Number(r.unique_visitors_count || 0),
    likesCount: Number(r.likes_count || 0),
    sharesCount: Number(r.shares_count || 0),
    resharesCount: Number(r.reshares_count || 0),
    commentsCount: Number(r.comments_count || 0),
    subscribersGained: Number(r.subscribers_gained || 0),
    revenueHtg: Number(r.revenue_htg || 0),
    revenueUsd: Number(r.revenue_usd || 0),
    status: r.status === 'hidden' ? 'hidden' : 'published',
    likedByMe,
    resharedByMe,
    publicUrl: baseUrl ? `${baseUrl}/p/${r.id}` : `/p/${r.id}`,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function createInfluNetworkPost(input: {
  sourcePostId?: string | null;
  userId: string;
  title?: string;
  content: string;
  mediaUrls?: string[];
  attachments?: InfluAttachment[];
  contentType?: InfluContentType;
  category?: string;
  externalSourceUrl?: string;
  appUrl?: string;
}): InfluNetworkPost {
  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(input.userId) as any;
  if (!userRow) {
    throw new Error('User not found.');
  }
  const role = String(userRow.role || 'creator');
  if (role !== 'super_admin' && role !== 'admin' && !userRow.influ_publish_access) {
    throw new Error('Se sèlman Admin nan oswa itilizatè li bay admisyon ki ka pibliye sou rezo INFLU.');
  }

  const id = `inf_${crypto.randomBytes(5).toString('hex')}`;
  const now = new Date().toISOString();
  const isFeaturedAdmin = role === 'super_admin' ? 1 : 0;

  db.prepare(`
    INSERT INTO influ_network_posts (
      id, source_post_id, user_id, author_name, author_handle, author_avatar, author_role,
      title, content, media_urls, attachments_json, content_type, category, is_featured_admin, external_source_url,
      views_count, unique_visitors_count, likes_count, shares_count, reshares_count, comments_count,
      subscribers_gained, revenue_htg, revenue_usd, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 0, 0, 0, 0, 0, 0, 'published', ?, ?)
  `).run(
    id,
    input.sourcePostId || null,
    userRow.id,
    userRow.display_name || 'INFLU Admin',
    userRow.handle || '@influ',
    userRow.avatar_url || '',
    role,
    String(input.title || '').trim().slice(0, 180),
    String(input.content || '').trim().slice(0, 8000),
    JSON.stringify(Array.isArray(input.mediaUrls) ? input.mediaUrls.slice(0, 12) : []),
    JSON.stringify(Array.isArray(input.attachments) ? input.attachments.slice(0, 12) : []),
    normalizeInfluContentType(input.contentType),
    String(input.category || 'general').trim().slice(0, 40),
    isFeaturedAdmin,
    String(input.externalSourceUrl || '').trim().slice(0, 500),
    now,
    now
  );

  const row = db.prepare('SELECT * FROM influ_network_posts WHERE id = ?').get(id);
  return mapInfluNetworkPostRow(row, undefined, input.appUrl);
}

export function recordInfluVisit(visitorKey: string, networkPostId?: string, referrer = ''): void {
  const cleanVisitor = String(visitorKey || '').trim().slice(0, 120);
  if (!cleanVisitor) return;
  const now = new Date().toISOString();

  if (networkPostId) {
    const existingForPost = db
      .prepare('SELECT id FROM influ_network_visits WHERE network_post_id = ? AND visitor_key = ? LIMIT 1')
      .get(networkPostId, cleanVisitor);
    db.prepare(
      'INSERT INTO influ_network_visits (id, network_post_id, visitor_key, referrer, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(`vis_${crypto.randomUUID()}`, networkPostId, cleanVisitor, referrer.slice(0, 300), now);

    db.prepare(
      `UPDATE influ_network_posts
       SET views_count = views_count + 1,
           unique_visitors_count = unique_visitors_count + ?,
           updated_at = ?
       WHERE id = ?`
    ).run(existingForPost ? 0 : 1, now, networkPostId);

    recalculateInfluPostRevenue(networkPostId);
  } else {
    const recentVisit = db
      .prepare(
        "SELECT id FROM influ_network_visits WHERE network_post_id IS NULL AND visitor_key = ? AND created_at >= datetime('now', '-30 minutes') LIMIT 1"
      )
      .get(cleanVisitor);
    if (!recentVisit) {
      db.prepare(
        'INSERT INTO influ_network_visits (id, network_post_id, visitor_key, referrer, created_at) VALUES (?, NULL, ?, ?, ?)'
      ).run(`vis_${crypto.randomUUID()}`, cleanVisitor, referrer.slice(0, 300), now);
    }
  }
}

export function getInfluNetworkFeedData(params?: {
  visitorKey?: string;
  appUrl?: string;
  limit?: number;
  includeHidden?: boolean;
}) {
  const limit = Math.min(100, Math.max(1, Number(params?.limit || 40)));
  const whereClause = params?.includeHidden ? '' : "WHERE status = 'published'";
  const rows = db
    .prepare(
      `SELECT * FROM influ_network_posts ${whereClause} ORDER BY is_featured_admin DESC, created_at DESC LIMIT ?`
    )
    .all(limit) as any[];

  const posts = rows.map((r) => mapInfluNetworkPostRow(r, params?.visitorKey, params?.appUrl));
  const featuredAdminPost =
    posts.find((p) => p.isFeaturedAdmin) || posts[0] || null;
  const subscriberRow = db
    .prepare('SELECT COUNT(*) AS c FROM influ_network_followers')
    .get() as { c: number };
  const uniqueVisRow = db
    .prepare('SELECT COUNT(DISTINCT visitor_key) AS c FROM influ_network_visits')
    .get() as { c: number };

  let isSubscribed = false;
  if (params?.visitorKey) {
    isSubscribed = Boolean(
      db
        .prepare('SELECT id FROM influ_network_followers WHERE visitor_key = ? LIMIT 1')
        .get(params.visitorKey)
    );
  }

  return {
    posts,
    featuredAdminPost,
    subscriberCount: Number(subscriberRow?.c || 0),
    uniqueVisitorsCount: Number(uniqueVisRow?.c || 0),
    isSubscribed,
  };
}

export function getInfluNetworkPostById(
  postId: string,
  visitorKey?: string,
  appUrl?: string
): { post: InfluNetworkPost; comments: InfluNetworkComment[] } | null {
  const row = db
    .prepare("SELECT * FROM influ_network_posts WHERE id = ? AND status = 'published'")
    .get(postId) as any;
  if (!row) return null;

  const commentRows = db
    .prepare(
      'SELECT * FROM influ_network_comments WHERE network_post_id = ? ORDER BY created_at DESC LIMIT 60'
    )
    .all(postId) as any[];

  return {
    post: mapInfluNetworkPostRow(row, visitorKey, appUrl),
    comments: commentRows.map((c) => ({
      id: c.id,
      networkPostId: c.network_post_id,
      userId: c.user_id || null,
      authorName: c.author_name || 'Vizitè INFLU',
      commentText: c.comment_text || '',
      createdAt: c.created_at,
    })),
  };
}

export function getPublicPostById(postId: string, appUrl?: string) {
  const row = db
    .prepare("SELECT * FROM posts WHERE id = ? AND status = 'published'")
    .get(postId) as any;
  if (!row) return null;

  const authorRow = db
    .prepare('SELECT id, display_name, handle, avatar_url, role FROM users WHERE id = ?')
    .get(row.user_id) as any;
  const linkedNetwork = db
    .prepare("SELECT id FROM influ_network_posts WHERE source_post_id = ? AND status = 'published' LIMIT 1")
    .get(postId) as { id: string } | undefined;
  const statusRows = db
    .prepare('SELECT platform, external_url, status FROM post_platform_statuses WHERE post_id = ?')
    .all(postId) as Array<{ platform: string; external_url: string | null; status: string }>;

  let mediaUrls: string[] = [];
  try {
    mediaUrls = JSON.parse(row.media_urls || '[]');
  } catch {
    mediaUrls = [];
  }

  const baseUrl = appUrl ? appUrl.replace(/\/$/, '') : '';
  const magneticPath =
    row.influ_magnetic_url ||
    (linkedNetwork?.id ? `/p/${linkedNetwork.id}` : `/v/${row.id}`);

  return {
    id: row.id as string,
    title: String(row.title || ''),
    content: String(row.content || ''),
    format: String(row.format || 'text_image'),
    mediaUrls,
    thumbnailUrl: String(row.thumbnail_url || ''),
    publishedAt: String(row.published_at || row.created_at),
    authorName: String(authorRow?.display_name || 'Kreyatè INFLU'),
    authorHandle: String(authorRow?.handle || '@influ'),
    authorAvatar: String(authorRow?.avatar_url || ''),
    authorRole: String(authorRow?.role || 'creator'),
    linkedNetworkPostId: linkedNetwork?.id || null,
    magneticPath,
    magneticUrl: baseUrl ? `${baseUrl}${magneticPath}` : magneticPath,
    platforms: statusRows.map((s) => ({
      platform: s.platform,
      externalUrl: s.external_url,
      status: s.status,
    })),
  };
}

export function toggleInfluReaction(params: {
  networkPostId: string;
  visitorKey: string;
  reactionType: 'like' | 'reshare';
}): { active: boolean; likesCount: number; resharesCount: number } | null {
  const postRow = db.prepare('SELECT * FROM influ_network_posts WHERE id = ?').get(params.networkPostId) as any;
  if (!postRow) return null;

  const existing = db
    .prepare(
      'SELECT id FROM influ_network_reactions WHERE network_post_id = ? AND visitor_key = ? AND reaction_type = ?'
    )
    .get(params.networkPostId, params.visitorKey, params.reactionType) as { id: string } | undefined;

  const now = new Date().toISOString();
  const col = params.reactionType === 'like' ? 'likes_count' : 'reshares_count';
  let active = false;

  if (existing) {
    db.prepare('DELETE FROM influ_network_reactions WHERE id = ?').run(existing.id);
    db.prepare(`UPDATE influ_network_posts SET ${col} = MAX(0, ${col} - 1), updated_at = ? WHERE id = ?`).run(
      now,
      params.networkPostId
    );
    active = false;
  } else {
    db.prepare(
      'INSERT INTO influ_network_reactions (id, network_post_id, visitor_key, reaction_type, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(`rxn_${crypto.randomUUID()}`, params.networkPostId, params.visitorKey, params.reactionType, now);
    db.prepare(`UPDATE influ_network_posts SET ${col} = ${col} + 1, updated_at = ? WHERE id = ?`).run(
      now,
      params.networkPostId
    );
    active = true;
  }

  recalculateInfluPostRevenue(params.networkPostId);
  const updated = db.prepare('SELECT likes_count, reshares_count FROM influ_network_posts WHERE id = ?').get(
    params.networkPostId
  ) as any;

  return {
    active,
    likesCount: Number(updated?.likes_count || 0),
    resharesCount: Number(updated?.reshares_count || 0),
  };
}

export function incrementInfluShare(networkPostId: string): { sharesCount: number } | null {
  const existing = db.prepare('SELECT id FROM influ_network_posts WHERE id = ?').get(networkPostId);
  if (!existing) return null;
  db.prepare('UPDATE influ_network_posts SET shares_count = shares_count + 1, updated_at = ? WHERE id = ?').run(
    new Date().toISOString(),
    networkPostId
  );
  recalculateInfluPostRevenue(networkPostId);
  const updated = db.prepare('SELECT shares_count FROM influ_network_posts WHERE id = ?').get(networkPostId) as any;
  return { sharesCount: Number(updated?.shares_count || 0) };
}

export function toggleInfluFollow(params: {
  visitorKey: string;
  userId?: string | null;
  followerName?: string;
  followerEmail?: string;
  networkPostId?: string;
}): { subscribed: boolean; subscriberCount: number } {
  const existing = db
    .prepare('SELECT id FROM influ_network_followers WHERE visitor_key = ?')
    .get(params.visitorKey) as { id: string } | undefined;

  let subscribed = false;
  if (existing) {
    db.prepare('DELETE FROM influ_network_followers WHERE id = ?').run(existing.id);
    if (params.networkPostId) {
      db.prepare(
        'UPDATE influ_network_posts SET subscribers_gained = MAX(0, subscribers_gained - 1) WHERE id = ?'
      ).run(params.networkPostId);
      recalculateInfluPostRevenue(params.networkPostId);
    }
    subscribed = false;
  } else {
    db.prepare(
      'INSERT INTO influ_network_followers (id, visitor_key, user_id, follower_name, follower_email, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(
      `fol_${crypto.randomUUID()}`,
      params.visitorKey,
      params.userId || null,
      String(params.followerName || 'Vizitè INFLU').slice(0, 80),
      String(params.followerEmail || '').slice(0, 120),
      new Date().toISOString()
    );
    const targetPostId =
      params.networkPostId ||
      ((
        db
          .prepare("SELECT id FROM influ_network_posts WHERE status = 'published' ORDER BY is_featured_admin DESC, created_at DESC LIMIT 1")
          .get() as any
      )?.id || '');
    if (targetPostId) {
      db.prepare(
        'UPDATE influ_network_posts SET subscribers_gained = subscribers_gained + 1 WHERE id = ?'
      ).run(targetPostId);
      recalculateInfluPostRevenue(targetPostId);
    }
    subscribed = true;
  }

  const row = db.prepare('SELECT COUNT(*) AS c FROM influ_network_followers').get() as { c: number };
  return { subscribed, subscriberCount: Number(row?.c || 0) };
}

export function addInfluComment(params: {
  networkPostId: string;
  userId?: string | null;
  authorName: string;
  commentText: string;
}): InfluNetworkComment | null {
  const exists = db.prepare('SELECT id FROM influ_network_posts WHERE id = ?').get(params.networkPostId);
  if (!exists) return null;
  const id = `cmt_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  const cleanName = String(params.authorName || 'Vizitè INFLU').trim().slice(0, 80) || 'Vizitè INFLU';
  const cleanText = String(params.commentText || '').trim().slice(0, 1000);
  if (!cleanText) return null;

  db.prepare(
    'INSERT INTO influ_network_comments (id, network_post_id, user_id, author_name, comment_text, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(id, params.networkPostId, params.userId || null, cleanName, cleanText, now);
  db.prepare('UPDATE influ_network_posts SET comments_count = comments_count + 1, updated_at = ? WHERE id = ?').run(
    now,
    params.networkPostId
  );

  return {
    id,
    networkPostId: params.networkPostId,
    userId: params.userId || null,
    authorName: cleanName,
    commentText: cleanText,
    createdAt: now,
  };
}

export function getInfluMonetizationSummary(appUrl?: string): InfluMonetizationSummary {
  const rates = getInfluMonetizationRates();
  const rows = db
    .prepare('SELECT * FROM influ_network_posts ORDER BY revenue_htg DESC, created_at DESC LIMIT 100')
    .all() as any[];
  const posts = rows.map((r) => mapInfluNetworkPostRow(r, undefined, appUrl));
  const agg = db
    .prepare(
      `SELECT
        COALESCE(SUM(revenue_htg), 0) AS total_htg,
        COALESCE(SUM(revenue_usd), 0) AS total_usd,
        COALESCE(SUM(views_count), 0) AS total_views,
        COALESCE(SUM(likes_count), 0) AS total_likes,
        COALESCE(SUM(shares_count), 0) AS total_shares,
        COALESCE(SUM(reshares_count), 0) AS total_reshares,
        COUNT(*) AS total_posts
      FROM influ_network_posts`
    )
    .get() as any;
  const subRow = db.prepare('SELECT COUNT(*) AS c FROM influ_network_followers').get() as { c: number };
  const visRow = db.prepare('SELECT COUNT(DISTINCT visitor_key) AS c FROM influ_network_visits').get() as {
    c: number;
  };

  return {
    totalRevenueHtg: Number(Number(agg?.total_htg || 0).toFixed(2)),
    totalRevenueUsd: Number(Number(agg?.total_usd || 0).toFixed(2)),
    totalViews: Number(agg?.total_views || 0),
    totalUniqueVisitors: Number(visRow?.c || 0),
    totalLikes: Number(agg?.total_likes || 0),
    totalShares: Number(agg?.total_shares || 0),
    totalReshares: Number(agg?.total_reshares || 0),
    totalSubscribers: Number(subRow?.c || 0),
    totalNetworkPosts: Number(agg?.total_posts || 0),
    rates,
    posts,
  };
}




