import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_PLATFORMS,
  AdCampaignRequest,
  AdPlacement,
  AdRequestStatus,
  AdminAuditLogItem,
  AppNotification,
  ChristmasPromoConfig,
  ConnectedAccount,
  ContentMonetizationTxType,
  ContentTransactionRecord,
  CreditActionCosts,
  CreditActionKey,
  CreditPricingConfig,
  CreditTransactionRecord,
  CreatorWalletSummary,
  CreatorWithdrawalRecord,
  CustomNetworkDefinition,
  DataRecoverySummary,
  FacebookLiveStatus,
  FacebookLiveVideo,
  FacebookPageInfo,
  InfluAbuseReport,
  InfluAdmissionStatus,
  InfluAttachment,
  InfluContentType,
  InfluDmMessage,
  InfluDmRecipient,
  InfluDmThread,
  InfluMonetizationRates,
  InfluMonetizationSummary,
  InfluNetworkComment,
  InfluNetworkPost,
  InfluSafetyCategory,
  InfluSafetyIncident,
  KRYPTINFLU_HTG_RATE,
  KryptinfluLedgerEntry,
  KryptinfluWalletSummary,
  LiveStreamSession,
  MasterAppControls,
  MissingMediaFileAudit,
  NotificationAudience,
  NotificationSeverity,
  PLAN_CATALOG,
  PaymentConfig,
  PlanPaymentRecord,
  PlatformActivityItem,
  PostContentCategory,
  PostPlatformStatusItem,
  PostRecord,
  PromotionCampaignRecord,
  RealCashMonetizationBreakdown,
  SocialPlatform,
  SubscriptionPlanId,
  SubscriptionStatus,
  SupportTicket,
  SupportTicketCategory,
  SupportTicketStatus,
  UserProfile,
  UserRole,
} from '../types.ts';
import { moderateInfluContent } from './safetyModeration.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
export const BACKUPS_DIR = path.resolve(DATA_DIR, 'backups');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });
fs.mkdirSync(BACKUPS_DIR, { recursive: true });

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
ensureColumn('users', 'apk_share_count', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('users', 'christmas_unlocked_at', 'TEXT');
ensureColumn('users', 'account_status', "TEXT NOT NULL DEFAULT 'active'");
ensureColumn('users', 'periphery_hash', "TEXT NOT NULL DEFAULT ''");
ensureColumn('users', 'last_active_at', "TEXT NOT NULL DEFAULT ''");

db.exec(`
  CREATE TABLE IF NOT EXISTS ad_placements (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    cta_label TEXT NOT NULL DEFAULT 'Dekouvri',
    target_url TEXT NOT NULL,
    image_url TEXT NOT NULL DEFAULT '',
    sponsor_name TEXT NOT NULL DEFAULT 'INFLU Partner',
    placement TEXT NOT NULL DEFAULT 'all',
    active INTEGER NOT NULL DEFAULT 1,
    impressions INTEGER NOT NULL DEFAULT 0,
    clicks INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS kryptinflu_wallet (
    id TEXT PRIMARY KEY,
    owner_user_id TEXT NOT NULL,
    wallet_address TEXT NOT NULL,
    balance_kri REAL NOT NULL DEFAULT 0,
    total_deposited_htg REAL NOT NULL DEFAULT 0,
    total_withdrawn_kri REAL NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS kryptinflu_ledger (
    id TEXT PRIMARY KEY,
    wallet_id TEXT NOT NULL,
    tx_type TEXT NOT NULL,
    amount_htg REAL NOT NULL,
    amount_kri REAL NOT NULL,
    rate_htg_per_kri REAL NOT NULL DEFAULT 50,
    payout_method TEXT NOT NULL DEFAULT '',
    payout_account TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'completed',
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS influ_dm_threads (
    id TEXT PRIMARY KEY,
    post_id TEXT REFERENCES influ_network_posts(id) ON DELETE SET NULL,
    user_a_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    user_b_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    alias_a TEXT NOT NULL,
    alias_b TEXT NOT NULL,
    last_message_preview TEXT NOT NULL DEFAULT '',
    last_message_at TEXT NOT NULL,
    unread_a INTEGER NOT NULL DEFAULT 0,
    unread_b INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS influ_dm_messages (
    id TEXT PRIMARY KEY,
    thread_id TEXT NOT NULL REFERENCES influ_dm_threads(id) ON DELETE CASCADE,
    sender_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS influ_user_blocks (
    id TEXT PRIMARY KEY,
    blocker_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    blocked_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    thread_id TEXT,
    created_at TEXT NOT NULL,
    UNIQUE(blocker_user_id, blocked_user_id)
  );

  CREATE TABLE IF NOT EXISTS influ_safety_incidents (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    surface TEXT NOT NULL,
    category TEXT NOT NULL,
    matched_terms TEXT NOT NULL DEFAULT '[]',
    excerpt TEXT NOT NULL DEFAULT '',
    action_taken TEXT NOT NULL DEFAULT 'blocked',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS influ_abuse_reports (
    id TEXT PRIMARY KEY,
    reporter_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    target_type TEXT NOT NULL,
    target_id TEXT NOT NULL,
    target_user_id TEXT,
    reason TEXT NOT NULL,
    details TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'open',
    reviewed_by TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    resolved_at TEXT
  );

  CREATE TABLE IF NOT EXISTS influ_share_challenges (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    referral_code TEXT NOT NULL,
    channel TEXT NOT NULL DEFAULT 'pending',
    sharer_visitor_key TEXT NOT NULL DEFAULT '',
    referral_hits INTEGER NOT NULL DEFAULT 0,
    verified_at TEXT,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS ad_requests (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    advertiser_name TEXT NOT NULL,
    contact_email TEXT NOT NULL,
    contact_phone TEXT NOT NULL,
    company_website TEXT NOT NULL DEFAULT '',
    media_type TEXT NOT NULL DEFAULT 'video',
    desired_placement TEXT NOT NULL DEFAULT 'all',
    duration_days INTEGER NOT NULL DEFAULT 30,
    proposed_budget_htg REAL NOT NULL DEFAULT 0,
    target_url TEXT NOT NULL DEFAULT '',
    media_url TEXT NOT NULL DEFAULT '',
    campaign_summary TEXT NOT NULL,
    accepted_terms_count INTEGER NOT NULL DEFAULT 0,
    accepted_terms_version TEXT NOT NULL DEFAULT '2026.1',
    signature_name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    admin_note TEXT NOT NULL DEFAULT '',
    reviewed_by TEXT NOT NULL DEFAULT '',
    reviewed_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`);

db.prepare(
  "UPDATE influ_network_comments SET author_name = REPLACE(author_name, 'Anonim #', 'ID-') WHERE author_name LIKE 'Anonim #%'"
).run();
db.prepare(
  "UPDATE influ_dm_threads SET alias_a = REPLACE(alias_a, 'Anonim #', 'ID-') WHERE alias_a LIKE 'Anonim #%'"
).run();
db.prepare(
  "UPDATE influ_dm_threads SET alias_b = REPLACE(alias_b, 'Anonim #', 'ID-') WHERE alias_b LIKE 'Anonim #%'"
).run();

ensureColumn('ad_placements', 'video_url', "TEXT NOT NULL DEFAULT ''");
ensureColumn('users', 'influ_safety_restricted_until', 'TEXT');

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
ensureColumn('influ_network_posts', 'price_htg', 'REAL NOT NULL DEFAULT 0');
ensureColumn('influ_network_posts', 'boosted_until', 'TEXT');
ensureColumn('influ_network_posts', 'boost_budget_htg', 'REAL NOT NULL DEFAULT 0');
ensureColumn('influ_network_posts', 'tips_count', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('influ_network_posts', 'unlocks_count', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('influ_network_posts', 'real_revenue_htg', 'REAL NOT NULL DEFAULT 0');

db.exec(`
  CREATE TABLE IF NOT EXISTS content_transactions (
    id TEXT PRIMARY KEY,
    post_id TEXT NOT NULL REFERENCES influ_network_posts(id) ON DELETE CASCADE,
    post_title TEXT NOT NULL DEFAULT '',
    buyer_user_id TEXT,
    buyer_visitor_key TEXT NOT NULL DEFAULT '',
    buyer_name TEXT NOT NULL DEFAULT 'Vizitè INFLU',
    creator_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    tx_type TEXT NOT NULL,
    gross_amount_htg REAL NOT NULL,
    creator_share_htg REAL NOT NULL DEFAULT 0,
    platform_fee_htg REAL NOT NULL DEFAULT 0,
    payment_method TEXT NOT NULL,
    provider TEXT NOT NULL DEFAULT 'manual',
    reference_code TEXT NOT NULL DEFAULT '',
    payer_phone TEXT NOT NULL DEFAULT '',
    order_id TEXT NOT NULL DEFAULT '',
    transaction_id TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending',
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    completed_at TEXT
  );

  CREATE TABLE IF NOT EXISTS creator_wallets (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    payout_method TEXT NOT NULL DEFAULT 'MonCash',
    payout_account TEXT NOT NULL DEFAULT '',
    available_htg REAL NOT NULL DEFAULT 0,
    pending_htg REAL NOT NULL DEFAULT 0,
    total_earned_htg REAL NOT NULL DEFAULT 0,
    total_withdrawn_htg REAL NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS creator_withdrawals (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    amount_htg REAL NOT NULL,
    payout_method TEXT NOT NULL,
    payout_account TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    payout_reference TEXT NOT NULL DEFAULT '',
    admin_note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    resolved_at TEXT
  );

  CREATE TABLE IF NOT EXISTS credit_transactions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    action_key TEXT NOT NULL,
    credits_delta REAL NOT NULL,
    balance_after REAL NOT NULL DEFAULT 0,
    amount_htg REAL NOT NULL DEFAULT 0,
    payment_method TEXT NOT NULL DEFAULT 'System',
    provider TEXT NOT NULL DEFAULT 'system',
    reference_code TEXT NOT NULL DEFAULT '',
    payer_phone TEXT NOT NULL DEFAULT '',
    order_id TEXT NOT NULL DEFAULT '',
    transaction_id TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'completed',
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    completed_at TEXT
  );
`);

ensureColumn('creator_wallets', 'credits_balance', 'REAL NOT NULL DEFAULT 0');
ensureColumn('creator_wallets', 'total_credits_purchased', 'REAL NOT NULL DEFAULT 0');
ensureColumn('creator_wallets', 'total_credits_spent', 'REAL NOT NULL DEFAULT 0');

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

export function getCreatorSharePercent(): number {
  const raw = Number(getAppSetting('monetization_creator_share_pct') || 80);
  if (!Number.isFinite(raw)) return 80;
  return Math.min(95, Math.max(50, Math.round(raw)));
}

export function getAdsensePublisherId(): string {
  const raw = String(getAppSetting('google_adsense_publisher_id') || '').trim();
  return /^ca-pub-\d{10,20}$/.test(raw) ? raw : '';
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
    creatorSharePercent: getCreatorSharePercent(),
    adsensePublisherId: getAdsensePublisherId(),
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
      ) VALUES (?, ?, '', 'super_admin', ?, ?, ?, 'Platform Super Admin', 'https://influ.com', 'Global', 'ht', ?, 'email', ?)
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
    'rtmps://ingest.influ.com/live',
    `live_sk_${crypto.randomBytes(12).toString('hex')}`
  );
}

seedDemoData();

export function mapUserRow(row: any): UserProfile {
  const rawPlan = String(row.subscription_plan || 'none');
  const subscriptionPlan: SubscriptionPlanId =
    rawPlan === 'christmas_apk' || rawPlan === 'starter_500' || rawPlan === 'pro_1000'
      ? rawPlan
      : 'none';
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
  const hasChristmasActive = subscriptionPlan === 'christmas_apk' && subscriptionStatus === 'active';
  const canPublishToInflu =
    role === 'super_admin' || Boolean(row.influ_publish_access) || hasChristmasActive;

  return {
    id: row.id,
    email: row.email,
    role,
    isVip,
    canPublishToInflu,
    influAdmissionStatus:
      canPublishToInflu && (role === 'super_admin' || hasChristmasActive)
        ? 'approved'
        : influAdmissionStatus,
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
    apkShareCount: Number(row.apk_share_count || 0),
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
    planId:
      r.plan_id === 'christmas_apk'
        ? 'christmas_apk'
        : r.plan_id === 'starter_500'
          ? 'starter_500'
          : 'pro_1000',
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
      'rtmps://ingest.influ.com/live',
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
    targetAudience: (['all', 'christmas_apk', 'pro_1000', 'starter_500', 'user'].includes(aud)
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
         OR (n.target_audience = 'christmas_apk' AND ? = 'christmas_apk')
         OR (n.target_audience = 'pro_1000' AND ? = 'pro_1000')
         OR (n.target_audience = 'starter_500' AND ? = 'starter_500')
         OR (n.target_audience = 'user' AND LOWER(n.target_email) = ?)
      ORDER BY n.created_at DESC
      LIMIT 40
    `)
    .all(userId, plan, plan, plan, cleanEmail) as any[];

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
  perPostHtg: 5.0,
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
    perPostHtg: num('influ_monetization_per_post_htg', DEFAULT_MONETIZATION_RATES.perPostHtg),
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
    perPostHtg: sanitize(rates.perPostHtg, current.perPostHtg),
    perViewHtg: sanitize(rates.perViewHtg, current.perViewHtg),
    perLikeHtg: sanitize(rates.perLikeHtg, current.perLikeHtg),
    perShareHtg: sanitize(rates.perShareHtg, current.perShareHtg),
    perSubscribeHtg: sanitize(rates.perSubscribeHtg, current.perSubscribeHtg),
    htgPerUsd: Math.max(1, sanitize(rates.htgPerUsd, current.htgPerUsd)),
  };
  setAppSetting('influ_monetization_per_post_htg', String(next.perPostHtg));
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
      rates.perPostHtg +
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

function normalizePublicIdLabel(label: unknown): string {
  const s = String(label || '').trim();
  if (!s) return 'ID-0000';
  return s.replace(/^Anonim\s*#/i, 'ID-');
}

function buildAnonymousAlias(seed: string): string {
  const code = crypto
    .createHash('sha256')
    .update(`influ_anon_salt_2026:${seed}`)
    .digest('hex')
    .slice(0, 4)
    .toUpperCase();
  return `ID-${code}`;
}

function mapInfluNetworkPostRow(
  r: any,
  visitorKey?: string,
  appUrl?: string,
  options?: { currentUserId?: string; revealRealAuthor?: boolean }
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

  const reveal = Boolean(options?.revealRealAuthor);
  const currentUserId = options?.currentUserId || '';
  const isMine = Boolean(currentUserId && currentUserId === r.user_id);
  const anonAlias = buildAnonymousAlias(`${r.id}:${r.user_id}`);
  const priceHtg = Math.max(0, Number(Number(r.price_htg || 0).toFixed(2)));
  const boostedUntil = r.boosted_until ? String(r.boosted_until) : null;
  const isBoosted = Boolean(boostedUntil && new Date(boostedUntil).getTime() > Date.now());

  let hasUnlocked = priceHtg <= 0 || reveal || isMine;
  if (!hasUnlocked && (currentUserId || visitorKey)) {
    const unlockedRow = db
      .prepare(
        `SELECT id FROM content_transactions
         WHERE post_id = ? AND tx_type = 'unlock' AND status = 'completed'
           AND (
             (? != '' AND buyer_user_id = ?)
             OR (? != '' AND buyer_visitor_key = ?)
           )
         LIMIT 1`
      )
      .get(r.id, currentUserId, currentUserId, visitorKey || '', visitorKey || '');
    if (unlockedRow) {
      hasUnlocked = true;
    }
  }
  const isLocked = priceHtg > 0 && !hasUnlocked;
  const fullContent = String(r.content || '');
  const visibleContent = isLocked
    ? fullContent.length > 140
      ? `${fullContent.slice(0, 140)}...`
      : fullContent
    : fullContent;

  const baseUrl = appUrl ? appUrl.replace(/\/$/, '') : '';
  return {
    id: r.id,
    sourcePostId: r.source_post_id || null,
    userId: reveal || isMine ? r.user_id : `anon_${crypto.createHash('sha256').update(String(r.id)).digest('hex').slice(0, 10)}`,
    authorName: reveal ? r.author_name || 'INFLU Creator' : anonAlias,
    authorHandle: reveal ? r.author_handle || '@influ' : '',
    authorAvatar: reveal ? r.author_avatar || '' : '',
    authorRole: reveal
      ? r.author_role === 'super_admin'
        ? 'super_admin'
        : r.author_role === 'admin'
          ? 'admin'
          : 'creator'
      : 'creator',
    title: r.title || '',
    content: visibleContent,
    mediaUrls: isLocked ? [] : mediaUrls,
    attachments: isLocked ? [] : attachments,
    contentType: normalizeInfluContentType(r.content_type),
    category: r.category || 'general',
    isFeaturedAdmin: reveal ? Boolean(r.is_featured_admin) : false,
    externalSourceUrl: isLocked ? '' : r.external_source_url || '',
    viewsCount: Number(r.views_count || 0),
    uniqueVisitorsCount: Number(r.unique_visitors_count || 0),
    likesCount: Number(r.likes_count || 0),
    sharesCount: Number(r.shares_count || 0),
    resharesCount: Number(r.reshares_count || 0),
    commentsCount: Number(r.comments_count || 0),
    subscribersGained: Number(r.subscribers_gained || 0),
    revenueHtg: Number(r.revenue_htg || 0),
    revenueUsd: Number(r.revenue_usd || 0),
    priceHtg,
    isLocked,
    hasUnlocked,
    isBoosted,
    boostedUntil,
    boostBudgetHtg: Number(Number(r.boost_budget_htg || 0).toFixed(2)),
    tipsCount: Number(r.tips_count || 0),
    unlocksCount: Number(r.unlocks_count || 0),
    realRevenueHtg: Number(Number(r.real_revenue_htg || 0).toFixed(2)),
    status: r.status === 'hidden' ? 'hidden' : 'published',
    likedByMe,
    resharedByMe,
    isAnonymous: !reveal,
    isMine,
    canMessageAuthor: Boolean(currentUserId && currentUserId !== r.user_id),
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
  priceHtg?: number;
  appUrl?: string;
}): InfluNetworkPost {
  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(input.userId) as any;
  if (!userRow) {
    throw new Error('User not found.');
  }
  const role = String(userRow.role || 'creator');
  const isChristmasActive =
    String(userRow.subscription_plan || '') === 'christmas_apk' &&
    String(userRow.subscription_status || '') === 'active';
  if (role !== 'super_admin' && role !== 'admin' && !userRow.influ_publish_access && !isChristmasActive) {
    throw new Error('Se sèlman Admin nan oswa itilizatè li bay admisyon ki ka pibliye sou rezo INFLU.');
  }

  const restriction = isUserSafetyRestricted(userRow.id);
  if (restriction.restricted) {
    const err: any = new Error(
      'Kont ou gen yon restriksyon sekirite tanporè akoz konteni ki vyole règleman kont vyolans, asèlman oswa chantaj.'
    );
    err.code = 'SAFETY_RESTRICTED';
    throw err;
  }

  const safety = moderateInfluContent([
    input.title,
    input.content,
    ...(Array.isArray(input.attachments) ? input.attachments.map((a) => a.name) : []),
  ]);
  if (!safety.allowed && safety.category) {
    recordSafetyIncidentAndMaybeRestrict({
      userId: userRow.id,
      surface: 'post',
      category: safety.category,
      matchedTerms: safety.matchedTerms,
      excerpt: `${input.title || ''} ${input.content || ''}`,
    });
    const err: any = new Error(safety.reasonHt);
    err.code = 'SAFETY_BLOCKED';
    err.category = safety.category;
    throw err;
  }

  const id = `inf_${crypto.randomBytes(5).toString('hex')}`;
  const now = new Date().toISOString();
  const isFeaturedAdmin = role === 'super_admin' ? 1 : 0;
  const rawPrice = Number(input.priceHtg || 0);
  const priceHtg =
    Number.isFinite(rawPrice) && rawPrice > 0 ? Math.min(50000, Math.max(25, Math.round(rawPrice))) : 0;

  db.prepare(`
    INSERT INTO influ_network_posts (
      id, source_post_id, user_id, author_name, author_handle, author_avatar, author_role,
      title, content, media_urls, attachments_json, content_type, category, is_featured_admin, external_source_url,
      price_htg, views_count, unique_visitors_count, likes_count, shares_count, reshares_count, comments_count,
      subscribers_gained, revenue_htg, revenue_usd, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 0, 0, 0, 0, 0, 0, 'published', ?, ?)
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
    priceHtg,
    now,
    now
  );

  // Immediately calculate engagement baseline
  recalculateInfluPostRevenue(id);

  const row = db.prepare('SELECT * FROM influ_network_posts WHERE id = ?').get(id);
  return mapInfluNetworkPostRow(row, undefined, input.appUrl, { currentUserId: userRow.id });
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
  currentUserId?: string;
  appUrl?: string;
  limit?: number;
  includeHidden?: boolean;
  revealRealAuthor?: boolean;
}) {
  const limit = Math.min(100, Math.max(1, Number(params?.limit || 40)));
  const whereClause = params?.includeHidden ? '' : "WHERE status = 'published'";
  const nowIso = new Date().toISOString();
  const rows = db
    .prepare(
      `SELECT * FROM influ_network_posts ${whereClause}
       ORDER BY CASE WHEN boosted_until IS NOT NULL AND boosted_until > ? THEN 1 ELSE 0 END DESC, created_at DESC
       LIMIT ?`
    )
    .all(nowIso, limit) as any[];

  const posts = rows.map((r) =>
    mapInfluNetworkPostRow(r, params?.visitorKey, params?.appUrl, {
      currentUserId: params?.currentUserId,
      revealRealAuthor: params?.revealRealAuthor,
    })
  );
  const featuredAdminPost = posts[0] || null;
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
  appUrl?: string,
  options?: { currentUserId?: string; revealRealAuthor?: boolean }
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
    post: mapInfluNetworkPostRow(row, visitorKey, appUrl, options),
    comments: commentRows.map((c) => ({
      id: c.id,
      networkPostId: c.network_post_id,
      userId: null,
      authorName: buildAnonymousAlias(`cmt:${postId}:${c.user_id || c.author_name || c.id}`),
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
  const anonAuthor = buildAnonymousAlias(
    `cmt:${params.networkPostId}:${params.userId || params.authorName || id}`
  );
  const cleanText = String(params.commentText || '').trim().slice(0, 1000);
  if (!cleanText) return null;

  db.prepare(
    'INSERT INTO influ_network_comments (id, network_post_id, user_id, author_name, comment_text, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(id, params.networkPostId, params.userId || null, anonAuthor, cleanText, now);
  db.prepare('UPDATE influ_network_posts SET comments_count = comments_count + 1, updated_at = ? WHERE id = ?').run(
    now,
    params.networkPostId
  );

  return {
    id,
    networkPostId: params.networkPostId,
    userId: null,
    authorName: anonAuthor,
    commentText: cleanText,
    createdAt: now,
  };
}

export function getRealCashMonetizationBreakdown(): RealCashMonetizationBreakdown {
  const rates = getInfluMonetizationRates();
  const txAgg = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN status = 'completed' AND tx_type = 'tip' THEN gross_amount_htg ELSE 0 END), 0) AS tips_htg,
         COALESCE(SUM(CASE WHEN status = 'completed' AND tx_type = 'unlock' THEN gross_amount_htg ELSE 0 END), 0) AS unlocks_htg,
         COALESCE(SUM(CASE WHEN status = 'completed' AND tx_type = 'boost' THEN gross_amount_htg ELSE 0 END), 0) AS boosts_htg,
         COALESCE(SUM(CASE WHEN status = 'completed' THEN platform_fee_htg ELSE 0 END), 0) AS platform_fee_htg,
         COALESCE(SUM(CASE WHEN status = 'completed' THEN creator_share_htg ELSE 0 END), 0) AS creator_share_htg,
         COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) AS pending_tx_count
       FROM content_transactions`
    )
    .get() as any;

  const subRow = db
    .prepare("SELECT COALESCE(SUM(amount_htg), 0) AS total FROM plan_payments WHERE status = 'active'")
    .get() as { total: number };
  const pendingWithdrawRow = db
    .prepare("SELECT COUNT(*) AS c FROM creator_withdrawals WHERE status = 'pending'")
    .get() as { c: number };

  const tipsRevenueHtg = Number(Number(txAgg?.tips_htg || 0).toFixed(2));
  const unlocksRevenueHtg = Number(Number(txAgg?.unlocks_htg || 0).toFixed(2));
  const boostsRevenueHtg = Number(Number(txAgg?.boosts_htg || 0).toFixed(2));
  const subscriptionsRevenueHtg = Number(Number(subRow?.total || 0).toFixed(2));
  const totalRealRevenueHtg = Number(
    (tipsRevenueHtg + unlocksRevenueHtg + boostsRevenueHtg + subscriptionsRevenueHtg).toFixed(2)
  );
  const totalRealRevenueUsd = Number((totalRealRevenueHtg / Math.max(1, rates.htgPerUsd)).toFixed(2));

  return {
    totalRealRevenueHtg,
    totalRealRevenueUsd,
    tipsRevenueHtg,
    unlocksRevenueHtg,
    boostsRevenueHtg,
    subscriptionsRevenueHtg,
    platformCommissionHtg: Number((Number(txAgg?.platform_fee_htg || 0) + subscriptionsRevenueHtg).toFixed(2)),
    creatorShareOwedHtg: Number(Number(txAgg?.creator_share_htg || 0).toFixed(2)),
    pendingContentPaymentsCount: Number(txAgg?.pending_tx_count || 0),
    pendingCreatorWithdrawalsCount: Number(pendingWithdrawRow?.c || 0),
    creatorSharePercent: getCreatorSharePercent(),
    adsensePublisherId: getAdsensePublisherId(),
  };
}

export function getInfluMonetizationSummary(appUrl?: string): InfluMonetizationSummary {
  const rates = getInfluMonetizationRates();
  const rows = db
    .prepare('SELECT * FROM influ_network_posts ORDER BY real_revenue_htg DESC, revenue_htg DESC, created_at DESC LIMIT 100')
    .all() as any[];
  const posts = rows.map((r) =>
    mapInfluNetworkPostRow(r, undefined, appUrl, { revealRealAuthor: true })
  );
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

  const adAgg = db
    .prepare(
      'SELECT COALESCE(SUM(impressions), 0) AS imp, COALESCE(SUM(clicks), 0) AS clk FROM ad_placements'
    )
    .get() as any;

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
    totalAdImpressions: Number(adAgg?.imp || 0),
    totalAdClicks: Number(adAgg?.clk || 0),
    realCashSummary: getRealCashMonetizationBreakdown(),
    rates,
    posts,
  };
}

// --- Ads (Piblisite) & Christmas APK Promo Helpers ---

function seedDefaultAdsIfEmpty(): void {
  const countRow = db.prepare('SELECT COUNT(*) AS c FROM ad_placements').get() as { c: number };
  if (Number(countRow?.c || 0) > 0) return;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO ad_placements (
      id, title, description, cta_label, target_url, image_url, sponsor_name, placement, active, impressions, clicks, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 0, 0, ?)
  `).run(
    'ad_influ_christmas',
    'Espas Piblisite Ofisyèl INFLU — Nwèl & Desanm',
    'Fè biznis ou oswa chèn ou parèt devan tout vizitè sou Rezo INFLU, Akèy Piblik Google, ak Fil Piblikasyon yo.',
    'Dekouvri INFLU',
    '/feed',
    '/assets/aistudio/Gemini_Generated_Image_1mte8p1mte8p1mte_5ad1944c.jpeg',
    'INFLU Sponsor',
    'all',
    now
  );
  db.prepare(`
    INSERT INTO ad_placements (
      id, title, description, cta_label, target_url, image_url, sponsor_name, placement, active, impressions, clicks, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 0, 0, ?)
  `).run(
    'ad_influ_apk_promo',
    'Telechaje & Pataje APK INFLU Gratis pou Desanm',
    'Pataje aplikasyon INFLU la ak zanmi w yo pou debloke piblikasyon gratis sou Rezo INFLU ak Google.',
    'Jwenn APK a',
    '/apk',
    '/assets/aistudio/Gemini_Generated_Image_1mte8p1mte8p1mte_5ad1944c.jpeg',
    'Pwomosyon Desanm',
    'all',
    now
  );
}

seedDefaultAdsIfEmpty();

function mapAdRow(r: any): AdPlacement {
  const pl = String(r.placement || 'all');
  return {
    id: r.id,
    title: r.title || '',
    description: r.description || '',
    ctaLabel: r.cta_label || 'Dekouvri',
    targetUrl: r.target_url || '/feed',
    imageUrl: r.image_url || '',
    videoUrl: r.video_url || '',
    sponsorName: r.sponsor_name || 'Sponsorize',
    placement: (['all', 'dashboard', 'feed', 'public_feed'].includes(pl) ? pl : 'all') as AdPlacement['placement'],
    active: Boolean(r.active),
    impressions: Number(r.impressions || 0),
    clicks: Number(r.clicks || 0),
    createdAt: r.created_at,
  };
}

export function getAds(options?: { activeOnly?: boolean; placement?: string }): AdPlacement[] {
  const clauses: string[] = [];
  const params: any[] = [];
  if (options?.activeOnly) {
    clauses.push('active = 1');
  }
  if (options?.placement && options.placement !== 'all') {
    clauses.push("(placement = 'all' OR placement = ?)");
    params.push(options.placement);
  }
  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db.prepare(`SELECT * FROM ad_placements ${where} ORDER BY created_at DESC LIMIT 50`).all(...params) as any[];
  return rows.map(mapAdRow);
}

export function getAdById(id: string): AdPlacement | null {
  const row = db.prepare('SELECT * FROM ad_placements WHERE id = ?').get(id) as any;
  return row ? mapAdRow(row) : null;
}

export function createAd(input: {
  title: string;
  description?: string;
  ctaLabel?: string;
  targetUrl: string;
  imageUrl?: string;
  videoUrl?: string;
  sponsorName?: string;
  placement?: AdPlacement['placement'];
  active?: boolean;
}): AdPlacement {
  const id = `ad_${crypto.randomBytes(5).toString('hex')}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO ad_placements (
      id, title, description, cta_label, target_url, image_url, video_url, sponsor_name, placement, active, impressions, clicks, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?)
  `).run(
    id,
    input.title.trim().slice(0, 120),
    String(input.description || '').trim().slice(0, 320),
    String(input.ctaLabel || 'Vizite').trim().slice(0, 40) || 'Vizite',
    input.targetUrl.trim().slice(0, 500),
    String(input.imageUrl || '').trim().slice(0, 500),
    String(input.videoUrl || '').trim().slice(0, 500),
    String(input.sponsorName || 'Sponsorize').trim().slice(0, 60) || 'Sponsorize',
    input.placement || 'all',
    input.active === false ? 0 : 1,
    now
  );
  return getAdById(id)!;
}

export function updateAd(
  id: string,
  patch: Partial<{
    title: string;
    description: string;
    ctaLabel: string;
    targetUrl: string;
    imageUrl: string;
    videoUrl: string;
    sponsorName: string;
    placement: AdPlacement['placement'];
    active: boolean;
  }>
): AdPlacement | null {
  const existing = getAdById(id);
  if (!existing) return null;
  db.prepare(`
    UPDATE ad_placements
    SET title = ?, description = ?, cta_label = ?, target_url = ?, image_url = ?, video_url = ?, sponsor_name = ?, placement = ?, active = ?
    WHERE id = ?
  `).run(
    patch.title !== undefined ? patch.title.trim().slice(0, 120) : existing.title,
    patch.description !== undefined ? patch.description.trim().slice(0, 320) : existing.description,
    patch.ctaLabel !== undefined ? patch.ctaLabel.trim().slice(0, 40) : existing.ctaLabel,
    patch.targetUrl !== undefined ? patch.targetUrl.trim().slice(0, 500) : existing.targetUrl,
    patch.imageUrl !== undefined ? patch.imageUrl.trim().slice(0, 500) : existing.imageUrl,
    patch.videoUrl !== undefined ? patch.videoUrl.trim().slice(0, 500) : existing.videoUrl,
    patch.sponsorName !== undefined ? patch.sponsorName.trim().slice(0, 60) : existing.sponsorName,
    patch.placement !== undefined ? patch.placement : existing.placement,
    patch.active !== undefined ? (patch.active ? 1 : 0) : (existing.active ? 1 : 0),
    id
  );
  return getAdById(id);
}

export function deleteAd(id: string): boolean {
  const info = db.prepare('DELETE FROM ad_placements WHERE id = ?').run(id);
  return info.changes > 0;
}

export function recordAdImpressions(ids: string[]): void {
  if (!ids.length) return;
  const stmt = db.prepare('UPDATE ad_placements SET impressions = impressions + 1 WHERE id = ?');
  for (const id of ids.slice(0, 10)) {
    stmt.run(id);
  }
}

export function recordAdClick(id: string): AdPlacement | null {
  const info = db.prepare('UPDATE ad_placements SET clicks = clicks + 1 WHERE id = ?').run(id);
  if (info.changes === 0) return null;
  return getAdById(id);
}

export function getChristmasPromoConfig(appUrl = ''): ChristmasPromoConfig {
  const enabledRaw = getAppSetting('christmas_promo_enabled');
  const ayrshareRaw = getAppSetting('ayrshare_future_mode');
  const apkUrlRaw = String(getAppSetting('apk_download_url') || '').trim();
  const base = appUrl ? appUrl.replace(/\/$/, '') : '';
  return {
    christmasPromoEnabled: enabledRaw !== '0',
    apkDownloadUrl: apkUrlRaw,
    apkShareUrl: base ? `${base}/apk` : '/apk',
    ayrshareFutureMode: ayrshareRaw === '1',
  };
}

export function setChristmasPromoConfig(patch: Partial<{
  christmasPromoEnabled: boolean;
  apkDownloadUrl: string;
  ayrshareFutureMode: boolean;
}>, appUrl = ''): ChristmasPromoConfig {
  if (patch.christmasPromoEnabled !== undefined) {
    setAppSetting('christmas_promo_enabled', patch.christmasPromoEnabled ? '1' : '0');
  }
  if (patch.apkDownloadUrl !== undefined) {
    setAppSetting('apk_download_url', String(patch.apkDownloadUrl || '').trim().slice(0, 500));
  }
  if (patch.ayrshareFutureMode !== undefined) {
    setAppSetting('ayrshare_future_mode', patch.ayrshareFutureMode ? '1' : '0');
  }
  return getChristmasPromoConfig(appUrl);
}

// --- Super Admin Kryptinflu Wallet (1 Kryptinflu = 50 HTG) ---

const SUPER_ADMIN_WALLET_ID = 'wallet_super_admin_influ';
const SUPER_ADMIN_WALLET_ADDRESS = 'KRI-ADMIN-INFLU-01';

function ensureSuperAdminKryptinfluWallet(): {
  id: string;
  owner_user_id: string;
  wallet_address: string;
  balance_kri: number;
  total_deposited_htg: number;
  total_withdrawn_kri: number;
  updated_at: string;
} {
  let row = db
    .prepare('SELECT * FROM kryptinflu_wallet WHERE id = ? LIMIT 1')
    .get(SUPER_ADMIN_WALLET_ID) as any;
  if (!row) {
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO kryptinflu_wallet (
        id, owner_user_id, wallet_address, balance_kri, total_deposited_htg, total_withdrawn_kri, updated_at
      ) VALUES (?, ?, ?, 0, 0, 0, ?)
    `).run(SUPER_ADMIN_WALLET_ID, SUPER_ADMIN_ID, SUPER_ADMIN_WALLET_ADDRESS, now);
    row = db
      .prepare('SELECT * FROM kryptinflu_wallet WHERE id = ? LIMIT 1')
      .get(SUPER_ADMIN_WALLET_ID) as any;
  }
  return row;
}

function mapKryptinfluLedgerRow(r: any): KryptinfluLedgerEntry {
  const txType = r.tx_type === 'payout_withdrawal' ? 'payout_withdrawal' : 'claim_deposit';
  const status =
    r.status === 'pending_payout' || r.status === 'settled' || r.status === 'cancelled'
      ? r.status
      : 'completed';
  return {
    id: String(r.id),
    txType,
    amountHtg: Number(Number(r.amount_htg || 0).toFixed(2)),
    amountKri: Number(Number(r.amount_kri || 0).toFixed(4)),
    rateHtgPerKri: Number(r.rate_htg_per_kri || KRYPTINFLU_HTG_RATE),
    payoutMethod: String(r.payout_method || ''),
    payoutAccount: String(r.payout_account || ''),
    status,
    note: String(r.note || ''),
    createdAt: String(r.created_at),
  };
}

function computeGrossRevenueBreakdown(): {
  networkRevenueHtg: number;
  subscriptionRevenueHtg: number;
  totalGrossEarnedHtg: number;
} {
  const realCash = getRealCashMonetizationBreakdown();
  // Platform real share comes from verified platform fees (20% tips/unlocks + 100% boosts + admin post shares) + verified subscriptions
  const networkRevenueHtg = Number(
    (realCash.tipsRevenueHtg + realCash.unlocksRevenueHtg + realCash.boostsRevenueHtg).toFixed(2)
  );
  const subscriptionRevenueHtg = realCash.subscriptionsRevenueHtg;
  const totalGrossEarnedHtg = realCash.platformCommissionHtg;
  return { networkRevenueHtg, subscriptionRevenueHtg, totalGrossEarnedHtg };
}

export function getKryptinfluWalletSummary(): KryptinfluWalletSummary {
  const wallet = ensureSuperAdminKryptinfluWallet();
  const rates = getInfluMonetizationRates();
  const cfg = getPaymentConfig();
  const breakdown = computeGrossRevenueBreakdown();

  const depositedHtg = Number(Number(wallet.total_deposited_htg || 0).toFixed(2));
  const claimableHtg = Math.max(
    0,
    Number((breakdown.totalGrossEarnedHtg - depositedHtg).toFixed(2))
  );
  const claimableKri = Number((claimableHtg / KRYPTINFLU_HTG_RATE).toFixed(4));
  const balanceKri = Number(Number(wallet.balance_kri || 0).toFixed(4));
  const balanceHtgValue = Number((balanceKri * KRYPTINFLU_HTG_RATE).toFixed(2));
  const balanceUsdValue = Number((balanceHtgValue / Math.max(1, rates.htgPerUsd)).toFixed(2));
  const totalWithdrawnKri = Number(Number(wallet.total_withdrawn_kri || 0).toFixed(4));
  const payoutReady = Boolean(
    cfg.tranzakApiConfigured ||
      cfg.moncashApiConfigured ||
      cfg.moncashNumber ||
      cfg.natcashNumber
  );

  const ledgerRows = db
    .prepare('SELECT * FROM kryptinflu_ledger WHERE wallet_id = ? ORDER BY created_at DESC LIMIT 50')
    .all(SUPER_ADMIN_WALLET_ID) as any[];

  return {
    walletAddress: String(wallet.wallet_address || SUPER_ADMIN_WALLET_ADDRESS),
    balanceKri,
    balanceHtgValue,
    balanceUsdValue,
    rateHtgPerKri: KRYPTINFLU_HTG_RATE,
    networkRevenueHtg: breakdown.networkRevenueHtg,
    subscriptionRevenueHtg: breakdown.subscriptionRevenueHtg,
    totalGrossEarnedHtg: breakdown.totalGrossEarnedHtg,
    totalDepositedHtg: depositedHtg,
    totalWithdrawnKri,
    claimableHtg,
    claimableKri,
    payoutReady,
    ledger: ledgerRows.map(mapKryptinfluLedgerRow),
    updatedAt: String(wallet.updated_at || new Date().toISOString()),
  };
}

export function claimEarningsIntoKryptinfluWallet(
  requestedHtg?: number,
  note?: string
): { entry: KryptinfluLedgerEntry; wallet: KryptinfluWalletSummary } {
  const tx = db.transaction(() => {
    const wallet = ensureSuperAdminKryptinfluWallet();
    const breakdown = computeGrossRevenueBreakdown();
    const depositedHtg = Number(Number(wallet.total_deposited_htg || 0).toFixed(2));
    const claimableHtg = Math.max(
      0,
      Number((breakdown.totalGrossEarnedHtg - depositedHtg).toFixed(2))
    );

    if (claimableHtg < 0.01) {
      throw new Error('Poko gen nouvo revni HTG ki disponib pou ankese kounye a.');
    }

    let claimAmountHtg = claimableHtg;
    if (requestedHtg !== undefined && requestedHtg !== null && Number.isFinite(requestedHtg) && requestedHtg > 0) {
      claimAmountHtg = Math.min(claimableHtg, Number(requestedHtg.toFixed(2)));
    }
    if (claimAmountHtg < 0.01) {
      throw new Error('Montan pou ankese a dwe pi gran pase 0.01 HTG.');
    }

    const creditedKri = Number((claimAmountHtg / KRYPTINFLU_HTG_RATE).toFixed(4));
    const now = new Date().toISOString();
    const entryId = `kri_tx_${crypto.randomBytes(6).toString('hex')}`;
    const cleanNote =
      String(note || '').trim().slice(0, 240) ||
      `Ankesman revni monetizasyon (${claimAmountHtg.toLocaleString()} HTG → ${creditedKri.toFixed(4)} KRI)`;

    db.prepare(`
      INSERT INTO kryptinflu_ledger (
        id, wallet_id, tx_type, amount_htg, amount_kri, rate_htg_per_kri, payout_method, payout_account, status, note, created_at
      ) VALUES (?, ?, 'claim_deposit', ?, ?, ?, 'Bous Kryptinflu', ?, 'completed', ?, ?)
    `).run(
      entryId,
      SUPER_ADMIN_WALLET_ID,
      claimAmountHtg,
      creditedKri,
      KRYPTINFLU_HTG_RATE,
      wallet.wallet_address,
      cleanNote,
      now
    );

    const nextBalanceKri = Number((Number(wallet.balance_kri || 0) + creditedKri).toFixed(4));
    const nextDepositedHtg = Number((depositedHtg + claimAmountHtg).toFixed(2));

    db.prepare(`
      UPDATE kryptinflu_wallet
      SET balance_kri = ?, total_deposited_htg = ?, updated_at = ?
      WHERE id = ?
    `).run(nextBalanceKri, nextDepositedHtg, now, SUPER_ADMIN_WALLET_ID);

    const row = db.prepare('SELECT * FROM kryptinflu_ledger WHERE id = ?').get(entryId);
    return mapKryptinfluLedgerRow(row);
  });

  const entry = tx();
  return { entry, wallet: getKryptinfluWalletSummary() };
}

export function withdrawFromKryptinfluWallet(params: {
  amountKri: number;
  payoutMethod: 'Tranzak' | 'MonCash' | 'NatCash' | 'DirectVault';
  payoutAccount?: string;
  note?: string;
}): { entry: KryptinfluLedgerEntry; wallet: KryptinfluWalletSummary } {
  const cfg = getPaymentConfig();
  const method = params.payoutMethod;
  const methodConfigured =
    (method === 'Tranzak' && cfg.tranzakApiConfigured) ||
    (method === 'MonCash' && (cfg.moncashApiConfigured || Boolean(cfg.moncashNumber))) ||
    (method === 'NatCash' && Boolean(cfg.natcashNumber));

  const cleanAmountKri = Number(Number(params.amountKri || 0).toFixed(4));
  if (!Number.isFinite(cleanAmountKri) || cleanAmountKri <= 0) {
    throw new Error('Antre yon montan Kryptinflu ki valab pou retire.');
  }

  const tx = db.transaction(() => {
    const wallet = ensureSuperAdminKryptinfluWallet();
    const currentKri = Number(Number(wallet.balance_kri || 0).toFixed(4));
    if (cleanAmountKri > currentKri) {
      throw new Error(`Balans Kryptinflu ensifizan (${currentKri.toFixed(4)} KRI disponib).`);
    }

    const amountHtg = Number((cleanAmountKri * KRYPTINFLU_HTG_RATE).toFixed(2));
    const defaultAcct =
      method === 'MonCash'
        ? cfg.moncashNumber || 'MonCash Business'
        : method === 'NatCash'
          ? cfg.natcashNumber || 'NatCash Account'
          : method === 'Tranzak'
            ? 'Tranzak Payout Account'
            : 'Retrè Dirèk Bous Super Admin';
    const cleanAccount = String(params.payoutAccount || defaultAcct).trim().slice(0, 120) || defaultAcct;
    const cleanNote =
      String(params.note || '').trim().slice(0, 240) ||
      `Retrè ${cleanAmountKri.toFixed(4)} KRI (${amountHtg.toLocaleString()} HTG) via ${method}`;
    const now = new Date().toISOString();
    const entryId = `kri_out_${crypto.randomBytes(6).toString('hex')}`;
    const initialStatus = methodConfigured ? 'settled' : 'pending_payout';

    db.prepare(`
      INSERT INTO kryptinflu_ledger (
        id, wallet_id, tx_type, amount_htg, amount_kri, rate_htg_per_kri, payout_method, payout_account, status, note, created_at
      ) VALUES (?, ?, 'payout_withdrawal', ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      entryId,
      SUPER_ADMIN_WALLET_ID,
      amountHtg,
      cleanAmountKri,
      KRYPTINFLU_HTG_RATE,
      method,
      cleanAccount,
      initialStatus,
      cleanNote,
      now
    );

    const nextBalanceKri = Math.max(0, Number((currentKri - cleanAmountKri).toFixed(4)));
    const nextWithdrawnKri = Number((Number(wallet.total_withdrawn_kri || 0) + cleanAmountKri).toFixed(4));

    db.prepare(`
      UPDATE kryptinflu_wallet
      SET balance_kri = ?, total_withdrawn_kri = ?, updated_at = ?
      WHERE id = ?
    `).run(nextBalanceKri, nextWithdrawnKri, now, SUPER_ADMIN_WALLET_ID);

    const row = db.prepare('SELECT * FROM kryptinflu_ledger WHERE id = ?').get(entryId);
    return mapKryptinfluLedgerRow(row);
  });

  const entry = tx();
  return { entry, wallet: getKryptinfluWalletSummary() };
}

export function resolveKryptinfluWithdrawalEntry(params: {
  entryId: string;
  action: 'settle' | 'cancel';
}): { entry: KryptinfluLedgerEntry; wallet: KryptinfluWalletSummary } {
  const tx = db.transaction(() => {
    const wallet = ensureSuperAdminKryptinfluWallet();
    const row = db
      .prepare('SELECT * FROM kryptinflu_ledger WHERE id = ? AND wallet_id = ? LIMIT 1')
      .get(params.entryId, SUPER_ADMIN_WALLET_ID) as any;
    if (!row || row.tx_type !== 'payout_withdrawal') {
      throw new Error('Tranzaksyon retrè Kryptinflu pa jwenn.');
    }
    if (row.status !== 'pending_payout') {
      throw new Error('Tranzaksyon retrè sa a deja trete.');
    }

    const now = new Date().toISOString();
    if (params.action === 'settle') {
      db.prepare("UPDATE kryptinflu_ledger SET status = 'settled' WHERE id = ?").run(params.entryId);
    } else {
      const refundKri = Number(Number(row.amount_kri || 0).toFixed(4));
      const nextBalanceKri = Number((Number(wallet.balance_kri || 0) + refundKri).toFixed(4));
      const nextWithdrawnKri = Math.max(
        0,
        Number((Number(wallet.total_withdrawn_kri || 0) - refundKri).toFixed(4))
      );
      db.prepare("UPDATE kryptinflu_ledger SET status = 'cancelled' WHERE id = ?").run(params.entryId);
      db.prepare(`
        UPDATE kryptinflu_wallet
        SET balance_kri = ?, total_withdrawn_kri = ?, updated_at = ?
        WHERE id = ?
      `).run(nextBalanceKri, nextWithdrawnKri, now, SUPER_ADMIN_WALLET_ID);
    }

    const updated = db.prepare('SELECT * FROM kryptinflu_ledger WHERE id = ?').get(params.entryId);
    return mapKryptinfluLedgerRow(updated);
  });

  const entry = tx();
  return { entry, wallet: getKryptinfluWalletSummary() };
}

// --- Anonymous Direct Messaging & Anti-Abuse Safety Controls ---

export function isUserSafetyRestricted(userId: string): { restricted: boolean; until: string | null } {
  const row = db
    .prepare('SELECT influ_safety_restricted_until FROM users WHERE id = ?')
    .get(userId) as { influ_safety_restricted_until: string | null } | undefined;
  const until = row?.influ_safety_restricted_until || null;
  if (!until) return { restricted: false, until: null };
  if (new Date(until).getTime() <= Date.now()) {
    db.prepare('UPDATE users SET influ_safety_restricted_until = NULL WHERE id = ?').run(userId);
    return { restricted: false, until: null };
  }
  return { restricted: true, until };
}

export function clearUserSafetyRestriction(userId: string): void {
  db.prepare('UPDATE users SET influ_safety_restricted_until = NULL WHERE id = ?').run(userId);
}

export function recordSafetyIncidentAndMaybeRestrict(params: {
  userId: string;
  surface: 'post' | 'comment' | 'dm';
  category: InfluSafetyCategory;
  matchedTerms: string[];
  excerpt: string;
}): { incidentId: string; autoRestricted: boolean; strikeCount24h: number } {
  const id = `saf_${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();
  const cleanExcerpt = String(params.excerpt || '').trim().slice(0, 260);

  const strikeRow = db
    .prepare(
      "SELECT COUNT(*) AS c FROM influ_safety_incidents WHERE user_id = ? AND created_at >= datetime('now', '-24 hours')"
    )
    .get(params.userId) as { c: number };
  const nextStrikeCount = Number(strikeRow?.c || 0) + 1;
  const autoRestricted = nextStrikeCount >= 3 || params.category === 'blackmail';
  const actionTaken = autoRestricted ? 'auto_restricted' : 'blocked';

  db.prepare(`
    INSERT INTO influ_safety_incidents (
      id, user_id, surface, category, matched_terms, excerpt, action_taken, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    params.userId,
    params.surface,
    params.category,
    JSON.stringify(params.matchedTerms.slice(0, 8)),
    cleanExcerpt,
    actionTaken,
    now
  );

  if (autoRestricted) {
    const until = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    db.prepare('UPDATE users SET influ_safety_restricted_until = ? WHERE id = ?').run(until, params.userId);
    const offender = db
      .prepare('SELECT email, display_name FROM users WHERE id = ?')
      .get(params.userId) as { email?: string; display_name?: string } | undefined;
    createNotification({
      title: `Alèt Sekirite Rezo INFLU: ${params.category.toUpperCase()}`,
      message: `Kont ${offender?.display_name || params.userId} (${offender?.email || ''}) pran yon restriksyon otomatik 24h sou ${params.surface} akoz konteni entèdi (${params.category}).`,
      severity: 'warning',
      targetAudience: 'user',
      targetEmail: SUPER_ADMIN_EMAIL,
      createdBy: 'INFLU Safety Guard',
    });
  }

  return { incidentId: id, autoRestricted, strikeCount24h: nextStrikeCount };
}

function isBlockedBetweenUsers(userA: string, userB: string): {
  aBlockedB: boolean;
  bBlockedA: boolean;
} {
  const rows = db
    .prepare(
      'SELECT blocker_user_id, blocked_user_id FROM influ_user_blocks WHERE (blocker_user_id = ? AND blocked_user_id = ?) OR (blocker_user_id = ? AND blocked_user_id = ?)'
    )
    .all(userA, userB, userB, userA) as Array<{ blocker_user_id: string; blocked_user_id: string }>;
  return {
    aBlockedB: rows.some((r) => r.blocker_user_id === userA && r.blocked_user_id === userB),
    bBlockedA: rows.some((r) => r.blocker_user_id === userB && r.blocked_user_id === userA),
  };
}

function mapDmThreadRowForUser(row: any, currentUserId: string): InfluDmThread {
  const isUserA = row.user_a_id === currentUserId;
  const peerUserId = isUserA ? row.user_b_id : row.user_a_id;
  const blocks = isBlockedBetweenUsers(currentUserId, peerUserId);
  let postTitle = '';
  if (row.post_id) {
    const p = db
      .prepare('SELECT title, content FROM influ_network_posts WHERE id = ?')
      .get(row.post_id) as { title?: string; content?: string } | undefined;
    postTitle = (p?.title || p?.content || '').trim().slice(0, 72);
  }
  return {
    id: String(row.id),
    postId: row.post_id || null,
    postTitle,
    peerAlias: normalizePublicIdLabel(isUserA ? row.alias_b : row.alias_a),
    myAlias: normalizePublicIdLabel(isUserA ? row.alias_a : row.alias_b),
    lastMessagePreview: String(row.last_message_preview || ''),
    lastMessageAt: String(row.last_message_at || row.created_at),
    unreadCount: Number(isUserA ? row.unread_a || 0 : row.unread_b || 0),
    isBlockedByMe: blocks.aBlockedB,
    hasBlockedMe: blocks.bBlockedA,
    createdAt: String(row.created_at),
  };
}

export function updateUserPeriphery(userId: string, peripheryHash: string): void {
  const now = new Date().toISOString();
  if (peripheryHash) {
    db.prepare('UPDATE users SET periphery_hash = ?, last_active_at = ? WHERE id = ?').run(
      peripheryHash,
      now,
      userId
    );
  } else {
    db.prepare('UPDATE users SET last_active_at = ? WHERE id = ?').run(now, userId);
  }
}

export function listInfluDmRecipients(currentUserId: string): InfluDmRecipient[] {
  const me = db
    .prepare('SELECT id, periphery_hash, location FROM users WHERE id = ? LIMIT 1')
    .get(currentUserId) as { id: string; periphery_hash?: string; location?: string } | undefined;
  if (!me) return [];

  const rows = db
    .prepare(
      `SELECT id, periphery_hash, location, last_active_at, created_at
       FROM users
       WHERE id != ? AND COALESCE(account_status, 'active') = 'active'
       ORDER BY COALESCE(NULLIF(last_active_at, ''), created_at) DESC
       LIMIT 80`
    )
    .all(currentUserId) as Array<{
    id: string;
    periphery_hash?: string;
    location?: string;
    last_active_at?: string;
    created_at: string;
  }>;

  const existingThreads = db
    .prepare(
      'SELECT id, user_a_id, user_b_id, last_message_at FROM influ_dm_threads WHERE user_a_id = ? OR user_b_id = ? ORDER BY last_message_at DESC'
    )
    .all(currentUserId, currentUserId) as Array<{
    id: string;
    user_a_id: string;
    user_b_id: string;
  }>;

  const threadByPeer = new Map<string, string>();
  for (const t of existingThreads) {
    const peer = t.user_a_id === currentUserId ? t.user_b_id : t.user_a_id;
    if (!threadByPeer.has(peer)) {
      threadByPeer.set(peer, t.id);
    }
  }

  const myPeriphery = String(me.periphery_hash || '').trim();
  const myLocation = String(me.location || '').trim().toLowerCase();
  const onlineThresholdMs = Date.now() - 15 * 60 * 1000;

  const recipients: InfluDmRecipient[] = [];
  for (const row of rows) {
    const blocks = isBlockedBetweenUsers(currentUserId, row.id);
    if (blocks.aBlockedB || blocks.bBlockedA) continue;

    const peerPeriphery = String(row.periphery_hash || '').trim();
    const peerLocation = String(row.location || '').trim().toLowerCase();
    const samePeriphery = Boolean(
      (myPeriphery && peerPeriphery && myPeriphery === peerPeriphery) ||
        (myLocation && peerLocation && myLocation === peerLocation)
    );
    const lastActiveAt = String(row.last_active_at || row.created_at);
    const isOnline = Date.parse(lastActiveAt) >= onlineThresholdMs;

    recipients.push({
      userId: row.id,
      alias: buildAnonymousAlias(`usr:${row.id}`),
      samePeriphery,
      isOnline,
      lastActiveAt,
      existingThreadId: threadByPeer.get(row.id) || null,
    });
  }

  recipients.sort((a, b) => {
    if (a.samePeriphery !== b.samePeriphery) return a.samePeriphery ? -1 : 1;
    if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
    return Date.parse(b.lastActiveAt) - Date.parse(a.lastActiveAt);
  });

  return recipients.slice(0, 50);
}

export function startOrGetDirectInfluDmThread(params: {
  senderUserId: string;
  recipientUserId: string;
}): InfluDmThread {
  if (!params.recipientUserId || params.recipientUserId === params.senderUserId) {
    throw new Error('Chwazi yon lòt itilizatè INFLU pou voye mesaj prive.');
  }
  const recipient = db
    .prepare("SELECT id, account_status FROM users WHERE id = ? AND COALESCE(account_status, 'active') = 'active' LIMIT 1")
    .get(params.recipientUserId) as { id: string } | undefined;
  if (!recipient) {
    throw new Error('Itilizatè sa a pa disponib ankò.');
  }

  const blocks = isBlockedBetweenUsers(params.senderUserId, recipient.id);
  if (blocks.bBlockedA) {
    throw new Error('Ou pa ka kontakte itilizatè sa a kounye a.');
  }
  if (blocks.aBlockedB) {
    throw new Error('Ou te bloke itilizatè sa a. Debloke l anvan ou ekri l.');
  }

  const existing = db
    .prepare(
      `SELECT * FROM influ_dm_threads
       WHERE (user_a_id = ? AND user_b_id = ?) OR (user_a_id = ? AND user_b_id = ?)
       ORDER BY CASE WHEN post_id IS NULL THEN 0 ELSE 1 END, last_message_at DESC
       LIMIT 1`
    )
    .get(params.senderUserId, recipient.id, recipient.id, params.senderUserId) as any;

  if (existing) {
    return mapDmThreadRowForUser(existing, params.senderUserId);
  }

  const id = `dm_${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();
  const aliasSender = buildAnonymousAlias(`usr:${params.senderUserId}`);
  const aliasRecipient = buildAnonymousAlias(`usr:${recipient.id}`);

  db.prepare(`
    INSERT INTO influ_dm_threads (
      id, post_id, user_a_id, user_b_id, alias_a, alias_b, last_message_preview, last_message_at, unread_a, unread_b, created_at
    ) VALUES (?, NULL, ?, ?, ?, ?, '', ?, 0, 0, ?)
  `).run(id, params.senderUserId, recipient.id, aliasSender, aliasRecipient, now, now);

  const created = db.prepare('SELECT * FROM influ_dm_threads WHERE id = ?').get(id);
  return mapDmThreadRowForUser(created, params.senderUserId);
}

export function startOrGetInfluDmThreadForPost(params: {
  senderUserId: string;
  postId: string;
}): InfluDmThread {
  const post = db
    .prepare("SELECT id, user_id, status FROM influ_network_posts WHERE id = ? AND status = 'published'")
    .get(params.postId) as { id: string; user_id: string; status: string } | undefined;
  if (!post) {
    throw new Error('Piblikasyon INFLU sa a pa jwenn.');
  }
  if (post.user_id === params.senderUserId) {
    throw new Error('Ou pa ka voye mesaj prive bay pwòp piblikasyon pa ou.');
  }
  const blocks = isBlockedBetweenUsers(params.senderUserId, post.user_id);
  if (blocks.bBlockedA) {
    throw new Error('Ou pa ka kontakte itilizatè sa a kounye a.');
  }
  if (blocks.aBlockedB) {
    throw new Error('Ou te bloke itilizatè sa a. Debloke l anvan ou ekri l.');
  }

  const existing = db
    .prepare(
      `SELECT * FROM influ_dm_threads
       WHERE post_id = ?
         AND ((user_a_id = ? AND user_b_id = ?) OR (user_a_id = ? AND user_b_id = ?))
       LIMIT 1`
    )
    .get(post.id, params.senderUserId, post.user_id, post.user_id, params.senderUserId) as any;

  if (existing) {
    return mapDmThreadRowForUser(existing, params.senderUserId);
  }

  const id = `dm_${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();
  const aliasSender = buildAnonymousAlias(`dm:${id}:${params.senderUserId}`);
  const aliasAuthor = buildAnonymousAlias(`${post.id}:${post.user_id}`);

  db.prepare(`
    INSERT INTO influ_dm_threads (
      id, post_id, user_a_id, user_b_id, alias_a, alias_b, last_message_preview, last_message_at, unread_a, unread_b, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, '', ?, 0, 0, ?)
  `).run(id, post.id, params.senderUserId, post.user_id, aliasSender, aliasAuthor, now, now);

  const created = db.prepare('SELECT * FROM influ_dm_threads WHERE id = ?').get(id);
  return mapDmThreadRowForUser(created, params.senderUserId);
}

export function listInfluDmThreadsForUser(userId: string): InfluDmThread[] {
  const rows = db
    .prepare(
      'SELECT * FROM influ_dm_threads WHERE user_a_id = ? OR user_b_id = ? ORDER BY last_message_at DESC LIMIT 60'
    )
    .all(userId, userId) as any[];
  return rows.map((r) => mapDmThreadRowForUser(r, userId));
}

export function getInfluDmThreadMessagesForUser(params: {
  threadId: string;
  userId: string;
}): { thread: InfluDmThread; messages: InfluDmMessage[] } {
  const threadRow = db
    .prepare('SELECT * FROM influ_dm_threads WHERE id = ? LIMIT 1')
    .get(params.threadId) as any;
  if (!threadRow || (threadRow.user_a_id !== params.userId && threadRow.user_b_id !== params.userId)) {
    throw new Error('Konvèsasyon prive sa a pa jwenn.');
  }

  const isUserA = threadRow.user_a_id === params.userId;
  if ((isUserA && Number(threadRow.unread_a || 0) > 0) || (!isUserA && Number(threadRow.unread_b || 0) > 0)) {
    const col = isUserA ? 'unread_a' : 'unread_b';
    db.prepare(`UPDATE influ_dm_threads SET ${col} = 0 WHERE id = ?`).run(params.threadId);
    if (isUserA) threadRow.unread_a = 0;
    else threadRow.unread_b = 0;
  }

  const msgRows = db
    .prepare('SELECT * FROM influ_dm_messages WHERE thread_id = ? ORDER BY created_at ASC LIMIT 200')
    .all(params.threadId) as any[];

  const messages: InfluDmMessage[] = msgRows.map((m) => {
    const isMine = m.sender_user_id === params.userId;
    const senderAlias = normalizePublicIdLabel(
      m.sender_user_id === threadRow.user_a_id ? threadRow.alias_a : threadRow.alias_b
    );
    return {
      id: String(m.id),
      threadId: String(m.thread_id),
      senderAlias,
      isMine,
      body: String(m.body),
      createdAt: String(m.created_at),
    };
  });

  return {
    thread: mapDmThreadRowForUser(threadRow, params.userId),
    messages,
  };
}

export function sendInfluDmMessage(params: {
  threadId: string;
  senderUserId: string;
  body: string;
}): {
  threadForSender: InfluDmThread;
  threadForRecipient: InfluDmThread;
  messageForSender: InfluDmMessage;
  messageForRecipient: InfluDmMessage;
  recipientUserId: string;
} {
  const threadRow = db
    .prepare('SELECT * FROM influ_dm_threads WHERE id = ? LIMIT 1')
    .get(params.threadId) as any;
  if (
    !threadRow ||
    (threadRow.user_a_id !== params.senderUserId && threadRow.user_b_id !== params.senderUserId)
  ) {
    throw new Error('Konvèsasyon prive sa a pa jwenn.');
  }

  const restriction = isUserSafetyRestricted(params.senderUserId);
  if (restriction.restricted) {
    const err: any = new Error(
      'Kont ou gen yon restriksyon sekirite tanporè akoz mesaj ki vyole règleman kont vyolans, asèlman oswa chantaj.'
    );
    err.code = 'SAFETY_RESTRICTED';
    throw err;
  }

  const isSenderA = threadRow.user_a_id === params.senderUserId;
  const recipientUserId = isSenderA ? String(threadRow.user_b_id) : String(threadRow.user_a_id);
  const blocks = isBlockedBetweenUsers(params.senderUserId, recipientUserId);
  if (blocks.aBlockedB) {
    throw new Error('Ou bloke itilizatè sa a. Debloke l si ou vle ekri l ankò.');
  }
  if (blocks.bBlockedA) {
    throw new Error('Itilizatè sa a pa aksepte mesaj ankò.');
  }

  // Anti-spam rate guard: max 15 messages per 60 seconds
  const rateRow = db
    .prepare(
      "SELECT COUNT(*) AS c FROM influ_dm_messages WHERE sender_user_id = ? AND created_at >= datetime('now', '-1 minute')"
    )
    .get(params.senderUserId) as { c: number };
  if (Number(rateRow?.c || 0) >= 15) {
    throw new Error('Ou voye twòp mesaj vit. Tann kèk segonn anvan ou kontinye.');
  }

  const cleanBody = String(params.body || '').trim().slice(0, 1500);
  if (!cleanBody) {
    throw new Error('Ekri yon mesaj anvan ou voye l.');
  }

  const safety = moderateInfluContent([cleanBody]);
  if (!safety.allowed && safety.category) {
    recordSafetyIncidentAndMaybeRestrict({
      userId: params.senderUserId,
      surface: 'dm',
      category: safety.category,
      matchedTerms: safety.matchedTerms,
      excerpt: cleanBody,
    });
    const err: any = new Error(safety.reasonHt);
    err.code = 'SAFETY_BLOCKED';
    err.category = safety.category;
    throw err;
  }

  const msgId = `msg_${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();
  const preview = cleanBody.slice(0, 90);

  const tx = db.transaction(() => {
    db.prepare(
      'INSERT INTO influ_dm_messages (id, thread_id, sender_user_id, body, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(msgId, params.threadId, params.senderUserId, cleanBody, now);

    const unreadCol = isSenderA ? 'unread_b' : 'unread_a';
    db.prepare(`
      UPDATE influ_dm_threads
      SET last_message_preview = ?,
          last_message_at = ?,
          ${unreadCol} = ${unreadCol} + 1
      WHERE id = ?
    `).run(preview, now, params.threadId);
  });
  tx();

  const updatedThread = db.prepare('SELECT * FROM influ_dm_threads WHERE id = ?').get(params.threadId) as any;
  const senderAlias = normalizePublicIdLabel(isSenderA ? threadRow.alias_a : threadRow.alias_b);

  return {
    threadForSender: mapDmThreadRowForUser(updatedThread, params.senderUserId),
    threadForRecipient: mapDmThreadRowForUser(updatedThread, recipientUserId),
    messageForSender: {
      id: msgId,
      threadId: params.threadId,
      senderAlias,
      isMine: true,
      body: cleanBody,
      createdAt: now,
    },
    messageForRecipient: {
      id: msgId,
      threadId: params.threadId,
      senderAlias,
      isMine: false,
      body: cleanBody,
      createdAt: now,
    },
    recipientUserId,
  };
}

export function setInfluDmThreadBlock(params: {
  threadId: string;
  blockerUserId: string;
  blocked: boolean;
}): { thread: InfluDmThread; peerUserId: string } {
  const threadRow = db
    .prepare('SELECT * FROM influ_dm_threads WHERE id = ? LIMIT 1')
    .get(params.threadId) as any;
  if (
    !threadRow ||
    (threadRow.user_a_id !== params.blockerUserId && threadRow.user_b_id !== params.blockerUserId)
  ) {
    throw new Error('Konvèsasyon prive sa a pa jwenn.');
  }
  const peerUserId =
    threadRow.user_a_id === params.blockerUserId
      ? String(threadRow.user_b_id)
      : String(threadRow.user_a_id);

  if (params.blocked) {
    db.prepare(`
      INSERT INTO influ_user_blocks (id, blocker_user_id, blocked_user_id, thread_id, created_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(blocker_user_id, blocked_user_id) DO NOTHING
    `).run(`blk_${crypto.randomBytes(5).toString('hex')}`, params.blockerUserId, peerUserId, params.threadId, new Date().toISOString());
  } else {
    db.prepare(
      'DELETE FROM influ_user_blocks WHERE blocker_user_id = ? AND blocked_user_id = ?'
    ).run(params.blockerUserId, peerUserId);
  }

  return {
    thread: mapDmThreadRowForUser(threadRow, params.blockerUserId),
    peerUserId,
  };
}

export function createInfluAbuseReport(params: {
  reporterUserId: string;
  targetType: 'post' | 'comment' | 'dm_thread' | 'dm_message';
  targetId: string;
  reason: InfluSafetyCategory;
  details?: string;
}): InfluAbuseReport {
  let targetUserId: string | null = null;

  if (params.targetType === 'post') {
    const p = db
      .prepare('SELECT user_id FROM influ_network_posts WHERE id = ?')
      .get(params.targetId) as { user_id?: string } | undefined;
    if (!p) throw new Error('Piblikasyon pou siyale a pa jwenn.');
    targetUserId = p.user_id || null;
  } else if (params.targetType === 'comment') {
    const c = db
      .prepare('SELECT user_id FROM influ_network_comments WHERE id = ?')
      .get(params.targetId) as { user_id?: string | null } | undefined;
    if (!c) throw new Error('Kòmantè pou siyale a pa jwenn.');
    targetUserId = c.user_id || null;
  } else if (params.targetType === 'dm_thread') {
    const t = db
      .prepare('SELECT user_a_id, user_b_id FROM influ_dm_threads WHERE id = ?')
      .get(params.targetId) as { user_a_id: string; user_b_id: string } | undefined;
    if (!t || (t.user_a_id !== params.reporterUserId && t.user_b_id !== params.reporterUserId)) {
      throw new Error('Konvèsasyon pou siyale a pa jwenn.');
    }
    targetUserId = t.user_a_id === params.reporterUserId ? t.user_b_id : t.user_a_id;
  } else if (params.targetType === 'dm_message') {
    const m = db
      .prepare('SELECT sender_user_id, thread_id FROM influ_dm_messages WHERE id = ?')
      .get(params.targetId) as { sender_user_id: string; thread_id: string } | undefined;
    if (!m) throw new Error('Mesaj pou siyale a pa jwenn.');
    targetUserId = m.sender_user_id;
  }

  const id = `rep_${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();
  const cleanDetails = String(params.details || '').trim().slice(0, 400);

  db.prepare(`
    INSERT INTO influ_abuse_reports (
      id, reporter_user_id, target_type, target_id, target_user_id, reason, details, status, reviewed_by, created_at, resolved_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'open', '', ?, NULL)
  `).run(
    id,
    params.reporterUserId,
    params.targetType,
    params.targetId,
    targetUserId,
    params.reason,
    cleanDetails,
    now
  );

  // Auto-hide post if >= 3 distinct users report it
  if (params.targetType === 'post') {
    const distinctRow = db
      .prepare(
        "SELECT COUNT(DISTINCT reporter_user_id) AS c FROM influ_abuse_reports WHERE target_type = 'post' AND target_id = ? AND status = 'open'"
      )
      .get(params.targetId) as { c: number };
    if (Number(distinctRow?.c || 0) >= 3) {
      db.prepare("UPDATE influ_network_posts SET status = 'hidden', updated_at = ? WHERE id = ?").run(
        now,
        params.targetId
      );
    }
  }

  createNotification({
    title: `Nouvo Siyalman Sekirite (${params.reason.toUpperCase()})`,
    message: `Yon itilizatè siyale yon ${params.targetType} sou Rezo INFLU pou rezon ${params.reason}. Verifye tab Rezo INFLU nan Super Admin.`,
    severity: 'warning',
    targetAudience: 'user',
    targetEmail: SUPER_ADMIN_EMAIL,
    createdBy: 'INFLU Safety Guard',
  });

  const reporter = db.prepare('SELECT email FROM users WHERE id = ?').get(params.reporterUserId) as {
    email?: string;
  };
  const targetUser = targetUserId
    ? (db.prepare('SELECT email FROM users WHERE id = ?').get(targetUserId) as { email?: string })
    : undefined;

  return {
    id,
    reporterUserId: params.reporterUserId,
    reporterEmail: reporter?.email || '',
    targetType: params.targetType,
    targetId: params.targetId,
    targetUserId,
    targetUserEmail: targetUser?.email || '',
    reason: params.reason,
    details: cleanDetails,
    status: 'open',
    reviewedBy: '',
    createdAt: now,
    resolvedAt: null,
  };
}

export function getAdminSafetyModerationData(): {
  incidents: InfluSafetyIncident[];
  reports: InfluAbuseReport[];
} {
  const incidentRows = db
    .prepare(
      `SELECT i.*, u.email AS user_email, u.display_name AS user_name
       FROM influ_safety_incidents i
       LEFT JOIN users u ON u.id = i.user_id
       ORDER BY i.created_at DESC
       LIMIT 80`
    )
    .all() as any[];

  const reportRows = db
    .prepare(
      `SELECT r.*, ru.email AS reporter_email, tu.email AS target_user_email
       FROM influ_abuse_reports r
       LEFT JOIN users ru ON ru.id = r.reporter_user_id
       LEFT JOIN users tu ON tu.id = r.target_user_id
       ORDER BY CASE WHEN r.status = 'open' THEN 0 ELSE 1 END, r.created_at DESC
       LIMIT 80`
    )
    .all() as any[];

  return {
    incidents: incidentRows.map((i) => {
      let matchedTerms: string[] = [];
      try {
        const parsed = JSON.parse(i.matched_terms || '[]');
        if (Array.isArray(parsed)) matchedTerms = parsed.map(String);
      } catch {
        matchedTerms = [];
      }
      return {
        id: String(i.id),
        userId: String(i.user_id),
        userEmail: String(i.user_email || ''),
        userName: String(i.user_name || 'Itilizatè INFLU'),
        surface: i.surface === 'dm' || i.surface === 'comment' ? i.surface : 'post',
        category:
          i.category === 'violence' ||
          i.category === 'harassment' ||
          i.category === 'blackmail'
            ? i.category
            : 'bad_content',
        matchedTerms,
        excerpt: String(i.excerpt || ''),
        actionTaken: i.action_taken === 'auto_restricted' ? 'auto_restricted' : 'blocked',
        createdAt: String(i.created_at),
      };
    }),
    reports: reportRows.map((r) => ({
      id: String(r.id),
      reporterUserId: String(r.reporter_user_id),
      reporterEmail: String(r.reporter_email || ''),
      targetType:
        r.target_type === 'comment' ||
        r.target_type === 'dm_thread' ||
        r.target_type === 'dm_message'
          ? r.target_type
          : 'post',
      targetId: String(r.target_id),
      targetUserId: r.target_user_id ? String(r.target_user_id) : null,
      targetUserEmail: String(r.target_user_email || ''),
      reason:
        r.reason === 'violence' || r.reason === 'harassment' || r.reason === 'blackmail'
          ? r.reason
          : 'bad_content',
      details: String(r.details || ''),
      status: r.status === 'resolved' || r.status === 'dismissed' ? r.status : 'open',
      reviewedBy: String(r.reviewed_by || ''),
      createdAt: String(r.created_at),
      resolvedAt: r.resolved_at || null,
    })),
  };
}

export function resolveInfluAbuseReport(params: {
  reportId: string;
  status: 'resolved' | 'dismissed';
  adminEmail: string;
}): InfluAbuseReport | null {
  const existing = db
    .prepare('SELECT * FROM influ_abuse_reports WHERE id = ?')
    .get(params.reportId) as any;
  if (!existing) return null;
  const now = new Date().toISOString();
  db.prepare(
    'UPDATE influ_abuse_reports SET status = ?, reviewed_by = ?, resolved_at = ? WHERE id = ?'
  ).run(params.status, params.adminEmail, now, params.reportId);

  const data = getAdminSafetyModerationData();
  return data.reports.find((r) => r.id === params.reportId) || null;
}

export function getUserApkReferralCode(userId: string): string {
  return crypto
    .createHash('sha256')
    .update(`influ_apk_ref_2026:${userId}`)
    .digest('hex')
    .slice(0, 8)
    .toUpperCase();
}

export function findUserIdByApkReferralCode(refCode: string): string | null {
  const clean = String(refCode || '').trim();
  if (!clean) return null;
  const upper = clean.toUpperCase();
  const rows = db.prepare('SELECT id, handle FROM users').all() as Array<{
    id: string;
    handle: string;
  }>;
  for (const r of rows) {
    if (getUserApkReferralCode(r.id) === upper) return r.id;
    if (r.id === clean || r.handle === clean) return r.id;
  }
  return null;
}

export function createInfluShareChallenge(params: {
  userId: string;
  sharerVisitorKey?: string;
  channel?: string;
}): {
  challengeId: string;
  referralCode: string;
  createdAt: string;
  expiresAt: string;
} {
  const id = `shr_${crypto.randomBytes(8).toString('hex')}`;
  const referralCode = getUserApkReferralCode(params.userId);
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 2).toISOString();
  const channel = String(params.channel || 'pending').trim().slice(0, 40) || 'pending';
  db.prepare(`
    INSERT INTO influ_share_challenges (
      id, user_id, referral_code, channel, sharer_visitor_key, referral_hits, created_at, expires_at
    ) VALUES (?, ?, ?, ?, ?, 0, ?, ?)
  `).run(
    id,
    params.userId,
    referralCode,
    channel,
    String(params.sharerVisitorKey || '').slice(0, 120),
    now,
    expiresAt
  );
  return { challengeId: id, referralCode, createdAt: now, expiresAt };
}

export function markShareChallengeChannelStarted(params: {
  challengeId: string;
  userId: string;
  channel: string;
  sharerVisitorKey?: string;
}): void {
  db.prepare(`
    UPDATE influ_share_challenges
    SET channel = ?,
        sharer_visitor_key = CASE
          WHEN ? <> '' THEN ?
          ELSE sharer_visitor_key
        END
    WHERE id = ? AND user_id = ?
  `).run(
    String(params.channel || 'pending').slice(0, 40),
    String(params.sharerVisitorKey || '').slice(0, 120),
    String(params.sharerVisitorKey || '').slice(0, 120),
    params.challengeId,
    params.userId
  );
}

export function recordApkReferralVisit(params: {
  referralCode?: string;
  challengeId?: string;
  visitorKey: string;
  networkKey?: string;
  visitorUserId?: string;
  christmasPromoEnabled: boolean;
}): { unlockedUserId: string | null } {
  const cleanChallengeId = String(params.challengeId || '').trim();
  const cleanRef = String(params.referralCode || '').trim();
  let targetUserId: string | null = null;
  let challengeRow: any = null;

  if (cleanChallengeId) {
    challengeRow = db
      .prepare('SELECT * FROM influ_share_challenges WHERE id = ? LIMIT 1')
      .get(cleanChallengeId) as any;
    if (challengeRow) {
      targetUserId = String(challengeRow.user_id);
    }
  }
  if (!targetUserId && cleanRef) {
    targetUserId = findUserIdByApkReferralCode(cleanRef);
  }
  if (!targetUserId) {
    return { unlockedUserId: null };
  }

  // Ignore self-clicks from the sharer's own account or browser cookie
  if (params.visitorUserId && params.visitorUserId === targetUserId) {
    return { unlockedUserId: null };
  }
  if (
    challengeRow?.sharer_visitor_key &&
    challengeRow.sharer_visitor_key === params.visitorKey
  ) {
    return { unlockedUserId: null };
  }

  const nowIso = new Date().toISOString();
  if (challengeRow) {
    db.prepare(`
      UPDATE influ_share_challenges
      SET referral_hits = referral_hits + 1,
          verified_at = COALESCE(verified_at, ?)
      WHERE id = ?
    `).run(nowIso, challengeRow.id);
  } else {
    db.prepare(`
      UPDATE influ_share_challenges
      SET referral_hits = referral_hits + 1,
          verified_at = COALESCE(verified_at, ?)
      WHERE user_id = ? AND expires_at >= ?
    `).run(nowIso, targetUserId, nowIso);
  }

  if (params.christmasPromoEnabled) {
    const uRow = db.prepare('SELECT * FROM users WHERE id = ?').get(targetUserId) as any;
    if (uRow) {
      const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 31).toISOString();
      const alreadyPaidActive =
        (uRow.subscription_plan === 'starter_500' || uRow.subscription_plan === 'pro_1000') &&
        uRow.subscription_status === 'active';
      const isAdmin = uRow.role === 'super_admin' || uRow.role === 'admin';
      if (alreadyPaidActive || isAdmin || uRow.is_vip) {
        db.prepare(`
          UPDATE users
          SET apk_share_count = COALESCE(apk_share_count, 0) + 1,
              christmas_unlocked_at = COALESCE(christmas_unlocked_at, ?),
              influ_publish_access = 1,
              influ_admission_status = 'approved'
          WHERE id = ?
        `).run(nowIso, targetUserId);
      } else {
        db.prepare(`
          UPDATE users
          SET subscription_plan = 'christmas_apk',
              subscription_status = 'active',
              subscription_expires_at = ?,
              apk_share_count = COALESCE(apk_share_count, 0) + 1,
              christmas_unlocked_at = COALESCE(christmas_unlocked_at, ?),
              influ_publish_access = 1,
              influ_admission_status = 'approved'
          WHERE id = ?
        `).run(expiresAt, nowIso, targetUserId);
      }
      return { unlockedUserId: targetUserId };
    }
  }

  return { unlockedUserId: null };
}

export function verifyAndConsumeShareChallenge(params: {
  userId: string;
  challengeId: string;
  channel: string;
  awayMs?: number;
  nativeConfirmed?: boolean;
}): { ok: boolean; error?: string; verifiedVia?: string } {
  const cleanId = String(params.challengeId || '').trim();
  const channel = String(params.channel || '').trim();
  if (!cleanId) {
    return {
      ok: false,
      error:
        'Ou dwe klike sou bouton pataje a epi finalize pataj app la reyèlman anvan ou jwenn aksè ak sèvis yo.',
    };
  }
  const row = db
    .prepare('SELECT * FROM influ_share_challenges WHERE id = ? AND user_id = ? LIMIT 1')
    .get(cleanId, params.userId) as any;
  if (!row) {
    return {
      ok: false,
      error: 'Demann pataj sa a pa valid oswa li ekspire. Rekòmanse pataje app la.',
    };
  }
  if (Date.parse(row.expires_at) < Date.now()) {
    return {
      ok: false,
      error: 'Lyen pataj la ekspire. Klike sou pataje ankò pou voye app la.',
    };
  }

  // If someone already opened their shared referral link, always accept!
  if (Number(row.referral_hits || 0) >= 1 || row.verified_at) {
    return { ok: true, verifiedVia: 'referral_hit' };
  }

  if (channel === 'native') {
    if (params.nativeConfirmed) {
      db.prepare('UPDATE influ_share_challenges SET verified_at = ?, channel = ? WHERE id = ?').run(
        new Date().toISOString(),
        'native',
        row.id
      );
      return { ok: true, verifiedVia: 'native_share' };
    }
    return {
      ok: false,
      error: 'Pataj la te anile. Finalize pataj app la pou debloke sèvis yo.',
    };
  }

  if (channel === 'whatsapp' || channel === 'facebook_feed' || channel === 'telegram') {
    const serverElapsedMs = Date.now() - Date.parse(row.created_at);
    const awayMs = Number(params.awayMs || 0);
    if (serverElapsedMs >= 4000 && awayMs >= 3500) {
      db.prepare('UPDATE influ_share_challenges SET verified_at = ?, channel = ? WHERE id = ?').run(
        new Date().toISOString(),
        channel,
        row.id
      );
      return { ok: true, verifiedVia: channel };
    }
    return {
      ok: false,
      error:
        'Pataj la poko finalize. Voye mesaj la sou ' +
        (channel === 'whatsapp' ? 'WhatsApp' : channel === 'facebook_feed' ? 'Facebook' : 'Telegram') +
        ' epi retounen apre pataj la fin ale, oswa tann zanmi w ouvri lyen ou a.',
    };
  }

  // Copy-only does not prove the link was shared with anyone until a visitor opens it
  return {
    ok: false,
    error:
      'Kopye lyen an sèlman pa sifi: voye lyen an bay omwen 1 moun pou l ouvri l, oswa pataje dirèkteman via WhatsApp / Facebook / App Pataj.',
  };
}

export function getAdminVisitorsOverview() {
  const visitAggRows = db
    .prepare(
      `SELECT
         visitor_key,
         COUNT(*) AS visits_count,
         COUNT(DISTINCT network_post_id) AS posts_viewed_count,
         MIN(created_at) AS first_visit_at,
         MAX(created_at) AS last_visit_at
       FROM influ_network_visits
       GROUP BY visitor_key
       ORDER BY last_visit_at DESC
       LIMIT 300`
    )
    .all() as Array<{
    visitor_key: string;
    visits_count: number;
    posts_viewed_count: number;
    first_visit_at: string;
    last_visit_at: string;
  }>;

  const latestDetailRows = db
    .prepare(
      `SELECT v.visitor_key, v.network_post_id, v.referrer, v.created_at, p.title AS post_title, p.content AS post_content
       FROM influ_network_visits v
       LEFT JOIN influ_network_posts p ON p.id = v.network_post_id
       ORDER BY v.created_at DESC
       LIMIT 1000`
    )
    .all() as Array<{
    visitor_key: string;
    network_post_id: string | null;
    referrer: string;
    created_at: string;
    post_title: string | null;
    post_content: string | null;
  }>;

  const latestByVisitor = new Map<
    string,
    { lastPostId: string | null; lastPostTitle: string; lastReferrer: string }
  >();
  for (const r of latestDetailRows) {
    if (!latestByVisitor.has(r.visitor_key)) {
      latestByVisitor.set(r.visitor_key, {
        lastPostId: r.network_post_id || null,
        lastPostTitle: String(r.post_title || r.post_content || '').trim().slice(0, 72),
        lastReferrer: String(r.referrer || '').trim(),
      });
    } else if (!latestByVisitor.get(r.visitor_key)!.lastPostId && r.network_post_id) {
      const existing = latestByVisitor.get(r.visitor_key)!;
      existing.lastPostId = r.network_post_id;
      existing.lastPostTitle = String(r.post_title || r.post_content || '').trim().slice(0, 72);
    }
  }

  const allUsers = db
    .prepare(
      'SELECT id, email, role, display_name, handle, last_active_at, created_at FROM users ORDER BY COALESCE(NULLIF(last_active_at, \'\'), created_at) DESC LIMIT 300'
    )
    .all() as Array<{
    id: string;
    email: string;
    role: string;
    display_name: string;
    handle: string;
    last_active_at?: string;
    created_at: string;
  }>;

  const userById = new Map<string, (typeof allUsers)[number]>();
  for (const u of allUsers) {
    userById.set(u.id, u);
  }

  const onlineThresholdMs = Date.now() - 15 * 60 * 1000;
  const visitorsMap = new Map<
    string,
    {
      visitorKey: string;
      anonymousId: string;
      visitorType: 'registered' | 'public';
      userId?: string;
      displayName?: string;
      email?: string;
      handle?: string;
      role?: any;
      isOnline: boolean;
      visitsCount: number;
      postsViewedCount: number;
      lastPostId?: string | null;
      lastPostTitle?: string;
      lastReferrer?: string;
      firstVisitAt: string;
      lastSeenAt: string;
    }
  >();

  let totalVisits = 0;
  for (const row of visitAggRows) {
    totalVisits += Number(row.visits_count || 0);
    const vk = String(row.visitor_key || '');
    const isRegistered = vk.startsWith('user:');
    const userId = isRegistered ? vk.slice(5) : undefined;
    const u = userId ? userById.get(userId) : undefined;
    const detail = latestByVisitor.get(vk);
    const userLastActive = u?.last_active_at || '';
    const lastSeenAt =
      userLastActive && Date.parse(userLastActive) > Date.parse(row.last_visit_at)
        ? userLastActive
        : row.last_visit_at;
    const isOnline = Date.parse(lastSeenAt) >= onlineThresholdMs;

    visitorsMap.set(vk, {
      visitorKey: vk,
      anonymousId: buildAnonymousAlias(isRegistered && userId ? `usr:${userId}` : vk),
      visitorType: isRegistered ? 'registered' : 'public',
      userId,
      displayName: u?.display_name,
      email: u?.email,
      handle: u?.handle,
      role: u?.role,
      isOnline,
      visitsCount: Number(row.visits_count || 0),
      postsViewedCount: Number(row.posts_viewed_count || 0),
      lastPostId: detail?.lastPostId || null,
      lastPostTitle: detail?.lastPostTitle || '',
      lastReferrer: detail?.lastReferrer || '',
      firstVisitAt: row.first_visit_at,
      lastSeenAt,
    });
  }

  // Also include registered users who visited the app workspace even before visiting /feed
  for (const u of allUsers) {
    const vk = `user:${u.id}`;
    if (visitorsMap.has(vk)) continue;
    const lastSeenAt = u.last_active_at || u.created_at;
    const isOnline = Date.parse(lastSeenAt) >= onlineThresholdMs;
    visitorsMap.set(vk, {
      visitorKey: vk,
      anonymousId: buildAnonymousAlias(`usr:${u.id}`),
      visitorType: 'registered',
      userId: u.id,
      displayName: u.display_name,
      email: u.email,
      handle: u.handle,
      role: u.role,
      isOnline,
      visitsCount: u.last_active_at ? 1 : 0,
      postsViewedCount: 0,
      lastPostId: null,
      lastPostTitle: '',
      lastReferrer: '',
      firstVisitAt: u.created_at,
      lastSeenAt,
    });
  }

  const visitors = Array.from(visitorsMap.values()).sort(
    (a, b) => Date.parse(b.lastSeenAt || '') - Date.parse(a.lastSeenAt || '')
  );

  const registeredVisitorsCount = visitors.filter((v) => v.visitorType === 'registered').length;
  const publicVisitorsCount = visitors.filter((v) => v.visitorType === 'public').length;
  const onlineLast15MinCount = visitors.filter((v) => v.isOnline).length;

  return {
    totalVisits,
    uniqueVisitorsCount: visitors.length,
    registeredVisitorsCount,
    publicVisitorsCount,
    onlineLast15MinCount,
    visitors,
  };
}

function mapAdRequestRow(r: any): AdCampaignRequest {
  return {
    id: r.id,
    userId: r.user_id || null,
    advertiserName: r.advertiser_name,
    contactEmail: r.contact_email,
    contactPhone: r.contact_phone,
    companyWebsite: r.company_website || '',
    mediaType: (['video', 'image', 'both'].includes(r.media_type) ? r.media_type : 'video') as
      | 'video'
      | 'image'
      | 'both',
    desiredPlacement: (['all', 'dashboard', 'feed', 'public_feed'].includes(r.desired_placement)
      ? r.desired_placement
      : 'all') as AdPlacement['placement'],
    durationDays: Number(r.duration_days || 30),
    proposedBudgetHtg: Number(r.proposed_budget_htg || 0),
    targetUrl: r.target_url || '',
    mediaUrl: r.media_url || '',
    campaignSummary: r.campaign_summary,
    acceptedTermsCount: Number(r.accepted_terms_count || 0),
    acceptedTermsVersion: r.accepted_terms_version || '2026.1',
    signatureName: r.signature_name,
    status: (['pending', 'under_review', 'approved', 'rejected'].includes(r.status)
      ? r.status
      : 'pending') as AdRequestStatus,
    adminNote: r.admin_note || '',
    reviewedBy: r.reviewed_by || '',
    reviewedAt: r.reviewed_at || null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function createAdRequest(input: {
  userId?: string | null;
  advertiserName: string;
  contactEmail: string;
  contactPhone: string;
  companyWebsite?: string;
  mediaType: 'video' | 'image' | 'both';
  desiredPlacement: AdPlacement['placement'];
  durationDays: number;
  proposedBudgetHtg: number;
  targetUrl?: string;
  mediaUrl?: string;
  campaignSummary: string;
  acceptedTermsCount: number;
  acceptedTermsVersion?: string;
  signatureName: string;
}): AdCampaignRequest {
  const id = `adr_${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO ad_requests (
      id, user_id, advertiser_name, contact_email, contact_phone, company_website,
      media_type, desired_placement, duration_days, proposed_budget_htg,
      target_url, media_url, campaign_summary, accepted_terms_count, accepted_terms_version,
      signature_name, status, admin_note, reviewed_by, reviewed_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', '', '', NULL, ?, ?)
  `).run(
    id,
    input.userId || null,
    input.advertiserName.trim().slice(0, 140),
    input.contactEmail.trim().slice(0, 160),
    input.contactPhone.trim().slice(0, 60),
    String(input.companyWebsite || '').trim().slice(0, 400),
    input.mediaType,
    input.desiredPlacement,
    Math.min(365, Math.max(1, Math.round(input.durationDays || 30))),
    Math.max(0, Number(input.proposedBudgetHtg || 0)),
    String(input.targetUrl || '').trim().slice(0, 500),
    String(input.mediaUrl || '').trim().slice(0, 500),
    input.campaignSummary.trim().slice(0, 2000),
    Math.max(0, Math.round(input.acceptedTermsCount)),
    String(input.acceptedTermsVersion || '2026.1').slice(0, 20),
    input.signatureName.trim().slice(0, 140),
    now,
    now
  );
  const row = db.prepare('SELECT * FROM ad_requests WHERE id = ?').get(id);
  return mapAdRequestRow(row);
}

export function getAdRequestsForUser(userId: string): AdCampaignRequest[] {
  const rows = db
    .prepare('SELECT * FROM ad_requests WHERE user_id = ? ORDER BY created_at DESC LIMIT 50')
    .all(userId) as any[];
  return rows.map(mapAdRequestRow);
}

export function getAllAdRequestsAdmin(): AdCampaignRequest[] {
  const rows = db
    .prepare('SELECT * FROM ad_requests ORDER BY CASE WHEN status = \'pending\' THEN 0 WHEN status = \'under_review\' THEN 1 ELSE 2 END, created_at DESC LIMIT 100')
    .all() as any[];
  return rows.map(mapAdRequestRow);
}

export function reviewAdRequest(
  id: string,
  input: { status: AdRequestStatus; adminNote?: string; reviewedBy: string }
): AdCampaignRequest | null {
  const existing = db.prepare('SELECT * FROM ad_requests WHERE id = ?').get(id) as any;
  if (!existing) return null;
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE ad_requests
    SET status = ?, admin_note = ?, reviewed_by = ?, reviewed_at = ?, updated_at = ?
    WHERE id = ?
  `).run(
    input.status,
    String(input.adminNote ?? existing.admin_note ?? '').trim().slice(0, 1000),
    input.reviewedBy.trim().slice(0, 160),
    now,
    now,
    id
  );
  const updated = db.prepare('SELECT * FROM ad_requests WHERE id = ?').get(id);
  return mapAdRequestRow(updated);
}

export function checkpointDatabase(): {
  ok: boolean;
  dbSizeBytes: number;
  walSizeBytes: number;
} {
  try {
    db.pragma('wal_checkpoint(TRUNCATE)');
  } catch {
    try {
      db.pragma('wal_checkpoint(PASSIVE)');
    } catch {
      // ignore if another reader holds a temporary lock
    }
  }
  const dbPath = path.join(DATA_DIR, 'influ.db');
  const walPath = path.join(DATA_DIR, 'influ.db-wal');
  const dbSizeBytes = fs.existsSync(dbPath) ? fs.statSync(dbPath).size : 0;
  const walSizeBytes = fs.existsSync(walPath) ? fs.statSync(walPath).size : 0;
  return { ok: true, dbSizeBytes, walSizeBytes };
}

function resolveUploadExists(urlPath: string): boolean {
  const clean = String(urlPath || '').trim();
  if (!clean.startsWith('/uploads/')) return true;
  const rel = clean.replace(/^\/uploads\//, '').split('?')[0];
  if (!rel || rel.includes('..') || rel.includes('/') || rel.includes('\\')) return true;
  const full = path.resolve(UPLOADS_DIR, rel);
  if (!full.startsWith(UPLOADS_DIR + path.sep)) return true;
  return fs.existsSync(full);
}

export function getPlatformActivityAndRecoverySummary(): {
  platformActivity: PlatformActivityItem[];
  recoverySummary: DataRecoverySummary;
} {
  const countTable = (tbl: string): number => {
    try {
      const row = db.prepare(`SELECT COUNT(*) AS c FROM ${tbl}`).get() as { c: number };
      return Number(row?.c || 0);
    } catch {
      return 0;
    }
  };

  const dbPath = path.join(DATA_DIR, 'influ.db');
  const walPath = path.join(DATA_DIR, 'influ.db-wal');
  const dbSizeBytes = fs.existsSync(dbPath) ? fs.statSync(dbPath).size : 0;
  const walSizeBytes = fs.existsSync(walPath) ? fs.statSync(walPath).size : 0;

  let backupFiles: Array<{ name: string; mtimeMs: number; iso: string }> = [];
  try {
    backupFiles = fs
      .readdirSync(BACKUPS_DIR)
      .filter((f) => f.endsWith('.json'))
      .map((name) => {
        const st = fs.statSync(path.join(BACKUPS_DIR, name));
        return { name, mtimeMs: st.mtimeMs, iso: new Date(st.mtimeMs).toISOString() };
      })
      .sort((a, b) => b.mtimeMs - a.mtimeMs);
  } catch {
    backupFiles = [];
  }

  const missingMediaFiles: MissingMediaFileAudit[] = [];
  const activity: PlatformActivityItem[] = [];

  // 1. Users
  const userRows = db
    .prepare(
      'SELECT id, email, display_name, role, subscription_plan, auth_provider, created_at FROM users ORDER BY created_at DESC LIMIT 100'
    )
    .all() as any[];
  const userNameMap = new Map<string, string>();
  for (const u of userRows) {
    userNameMap.set(u.id, u.display_name || u.email || u.id);
    activity.push({
      id: `act_usr_${u.id}`,
      category: 'user',
      title: `Kont Enskri (${u.role})`,
      detail: `${u.display_name || u.email} (${u.email}) · Plan: ${u.subscription_plan || 'none'} · Via ${u.auth_provider || 'email'}`,
      actor: u.email || u.display_name || u.id,
      targetId: u.id,
      createdAt: u.created_at,
    });
  }

  // 2. INFLU Network Posts + media integrity check
  const influRows = db
    .prepare(
      'SELECT id, user_id, author_name, title, content, content_type, media_urls, attachments_json, views_count, likes_count, shares_count, revenue_htg, status, created_at FROM influ_network_posts ORDER BY created_at DESC LIMIT 100'
    )
    .all() as any[];
  for (const r of influRows) {
    let mediaUrls: string[] = [];
    let atts: InfluAttachment[] = [];
    try {
      mediaUrls = JSON.parse(r.media_urls || '[]');
    } catch {
      mediaUrls = [];
    }
    try {
      atts = JSON.parse(r.attachments_json || '[]');
    } catch {
      atts = [];
    }
    const ownerLabel = userNameMap.get(r.user_id) || r.author_name || r.user_id;
    const checkedUrls = new Set<string>();
    for (const att of atts) {
      if (att.url && !checkedUrls.has(att.url)) {
        checkedUrls.add(att.url);
        if (!resolveUploadExists(att.url)) {
          missingMediaFiles.push({
            sourceTable: 'influ_network_posts',
            recordId: r.id,
            ownerName: ownerLabel,
            mediaPath: att.url,
            originalName: att.name || path.basename(att.url),
            createdAt: r.created_at,
          });
        }
      }
    }
    for (const url of mediaUrls) {
      if (url && !checkedUrls.has(url)) {
        checkedUrls.add(url);
        if (!resolveUploadExists(url)) {
          missingMediaFiles.push({
            sourceTable: 'influ_network_posts',
            recordId: r.id,
            ownerName: ownerLabel,
            mediaPath: url,
            originalName: path.basename(url),
            createdAt: r.created_at,
          });
        }
      }
    }

    const preview = String(r.title || r.content || atts[0]?.name || r.content_type || r.id).slice(0, 90);
    activity.push({
      id: `act_inf_${r.id}`,
      category: 'influ_post',
      title: `Piblikasyon Rezo INFLU (${r.content_type})`,
      detail: `${preview} · ${Number(r.views_count || 0)} vi · ${Number(r.likes_count || 0)} liké · ${Number(r.revenue_htg || 0)} HTG`,
      actor: ownerLabel,
      targetId: r.id,
      createdAt: r.created_at,
    });
  }

  // 3. Multisocial Posts
  const socialRows = db
    .prepare(
      'SELECT id, user_id, format, title, content, media_urls, status, created_at FROM posts ORDER BY created_at DESC LIMIT 100'
    )
    .all() as any[];
  for (const p of socialRows) {
    let mUrls: string[] = [];
    try {
      mUrls = JSON.parse(p.media_urls || '[]');
    } catch {
      mUrls = [];
    }
    const ownerLabel = userNameMap.get(p.user_id) || p.user_id;
    for (const url of mUrls) {
      if (url && !resolveUploadExists(url)) {
        missingMediaFiles.push({
          sourceTable: 'posts',
          recordId: p.id,
          ownerName: ownerLabel,
          mediaPath: url,
          originalName: path.basename(url),
          createdAt: p.created_at,
        });
      }
    }
    activity.push({
      id: `act_post_${p.id}`,
      category: 'social_post',
      title: `Pòs Multisocial (${p.format})`,
      detail: `${String(p.title || p.content || p.id).slice(0, 95)} · Estati: ${p.status}`,
      actor: ownerLabel,
      targetId: p.id,
      createdAt: p.created_at,
    });
  }

  // 4. Followers
  const followerRows = db
    .prepare('SELECT id, user_id, follower_name, follower_email, visitor_key, created_at FROM influ_network_followers ORDER BY created_at DESC LIMIT 60')
    .all() as any[];
  for (const f of followerRows) {
    activity.push({
      id: `act_fol_${f.id}`,
      category: 'engagement',
      title: 'Nouvo Abòne Rezo INFLU',
      detail: `${f.follower_name || f.visitor_key} (${f.follower_email || 'piblik'}) abòne sou INFLU`,
      actor: f.follower_email || f.follower_name || f.visitor_key,
      targetId: f.id,
      createdAt: f.created_at,
    });
  }

  // 5. Reactions
  const reactionRows = db
    .prepare('SELECT id, network_post_id, visitor_key, reaction_type, created_at FROM influ_network_reactions ORDER BY created_at DESC LIMIT 60')
    .all() as any[];
  for (const rx of reactionRows) {
    activity.push({
      id: `act_rxn_${rx.id}`,
      category: 'engagement',
      title: `Reyaksyon (${rx.reaction_type})`,
      detail: `Piblikasyon ${rx.network_post_id} resevwa yon ${rx.reaction_type}`,
      actor: rx.visitor_key,
      targetId: rx.network_post_id,
      createdAt: rx.created_at,
    });
  }

  // 6. Comments
  const commentRows = db
    .prepare('SELECT id, network_post_id, author_name, comment_text, created_at FROM influ_network_comments ORDER BY created_at DESC LIMIT 60')
    .all() as any[];
  for (const c of commentRows) {
    activity.push({
      id: `act_cmt_${c.id}`,
      category: 'engagement',
      title: 'Kòmantè sou Rezo INFLU',
      detail: String(c.comment_text || '').slice(0, 90),
      actor: c.author_name || 'Itilizatè',
      targetId: c.network_post_id,
      createdAt: c.created_at,
    });
  }

  // 7. Share Challenges
  const shareRows = db
    .prepare('SELECT id, user_id, referral_code, channel, referral_hits, verified_at, created_at FROM influ_share_challenges ORDER BY created_at DESC LIMIT 60')
    .all() as any[];
  for (const sh of shareRows) {
    const actor = userNameMap.get(sh.user_id) || sh.user_id;
    activity.push({
      id: `act_shr_${sh.id}`,
      category: 'share',
      title: `Pataj APK (${sh.channel || 'native'})`,
      detail: `Kòd ${sh.referral_code} · ${sh.verified_at ? 'Verifye' : 'An atant'} · ${Number(sh.referral_hits || 0)} klik`,
      actor,
      targetId: sh.id,
      createdAt: sh.verified_at || sh.created_at,
    });
  }

  // 8. Visits (recent 60)
  const visitRows = db
    .prepare('SELECT id, network_post_id, visitor_key, referrer, created_at FROM influ_network_visits ORDER BY created_at DESC LIMIT 60')
    .all() as any[];
  for (const v of visitRows) {
    activity.push({
      id: `act_vis_${v.id}`,
      category: 'visit',
      title: v.network_post_id ? 'Vizit sou Piblikasyon' : 'Vizit sou Platfòm INFLU',
      detail: `${v.network_post_id ? `Pòs: ${v.network_post_id}` : 'Akèy / Fil INFLU'}${v.referrer ? ` · Referrer: ${v.referrer}` : ''}`,
      actor: v.visitor_key,
      targetId: v.network_post_id || v.id,
      createdAt: v.created_at,
    });
  }

  // 9. Notifications & Security alerts
  const notifRows = db
    .prepare('SELECT id, title, message, severity, target_email, created_by, created_at FROM notifications ORDER BY created_at DESC LIMIT 60')
    .all() as any[];
  for (const n of notifRows) {
    activity.push({
      id: `act_notif_${n.id}`,
      category: n.severity === 'warning' ? 'safety' : 'notification',
      title: n.title,
      detail: String(n.message || '').slice(0, 120),
      actor: n.target_email || n.created_by || 'System',
      targetId: n.id,
      createdAt: n.created_at,
    });
  }

  // 10. Ads & Ad Requests
  const adRows = db
    .prepare('SELECT id, title, sponsor_name, image_url, video_url, impressions, clicks, created_at FROM ad_placements ORDER BY created_at DESC LIMIT 40')
    .all() as any[];
  for (const ad of adRows) {
    for (const url of [ad.image_url, ad.video_url]) {
      if (url && !resolveUploadExists(url)) {
        missingMediaFiles.push({
          sourceTable: 'ad_placements',
          recordId: ad.id,
          ownerName: ad.sponsor_name || 'Ad',
          mediaPath: url,
          originalName: path.basename(url),
          createdAt: ad.created_at,
        });
      }
    }
    activity.push({
      id: `act_ad_${ad.id}`,
      category: 'ad',
      title: `Piblisite: ${ad.title}`,
      detail: `${ad.sponsor_name || 'Sponsor'} · ${Number(ad.impressions || 0)} vi · ${Number(ad.clicks || 0)} klik`,
      actor: ad.sponsor_name || 'Admin',
      targetId: ad.id,
      createdAt: ad.created_at,
    });
  }

  const adReqRows = db
    .prepare('SELECT id, advertiser_name, contact_email, status, proposed_budget_htg, created_at FROM ad_requests ORDER BY created_at DESC LIMIT 40')
    .all() as any[];
  for (const ar of adReqRows) {
    activity.push({
      id: `act_adr_${ar.id}`,
      category: 'ad',
      title: `Demand Piblisite (${ar.status})`,
      detail: `${ar.advertiser_name} · Bidjè: ${Number(ar.proposed_budget_htg || 0)} HTG`,
      actor: ar.contact_email || ar.advertiser_name,
      targetId: ar.id,
      createdAt: ar.created_at,
    });
  }

  // 11. Payments
  const paymentRows = db
    .prepare('SELECT id, user_id, plan_id, amount_htg, payment_method, status, created_at FROM plan_payments ORDER BY created_at DESC LIMIT 40')
    .all() as any[];
  for (const pm of paymentRows) {
    activity.push({
      id: `act_pay_${pm.id}`,
      category: 'payment',
      title: `Peman Plan (${pm.plan_id})`,
      detail: `${Number(pm.amount_htg || 0)} HTG via ${pm.payment_method} · Estati: ${pm.status}`,
      actor: userNameMap.get(pm.user_id) || pm.user_id,
      targetId: pm.id,
      createdAt: pm.created_at,
    });
  }

  // 12. Admin Audit Logs
  const auditRows = db
    .prepare('SELECT id, admin_email, action, target_type, target_id, detail, created_at FROM admin_audit_logs ORDER BY created_at DESC LIMIT 60')
    .all() as any[];
  for (const al of auditRows) {
    activity.push({
      id: `act_aud_${al.id}`,
      category: 'admin',
      title: `Admin: ${al.action}`,
      detail: al.detail || `${al.target_type}:${al.target_id}`,
      actor: al.admin_email,
      targetId: al.target_id,
      createdAt: al.created_at,
    });
  }

  activity.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return {
    platformActivity: activity.slice(0, 180),
    recoverySummary: {
      dbSizeBytes,
      walSizeBytes,
      latestSnapshotAt: backupFiles[0]?.iso || null,
      latestSnapshotFilename: backupFiles[0]?.name || null,
      snapshotsCount: backupFiles.length,
      tableCounts: {
        users: countTable('users'),
        influPosts: countTable('influ_network_posts'),
        socialPosts: countTable('posts'),
        visits: countTable('influ_network_visits'),
        followers: countTable('influ_network_followers'),
        reactions: countTable('influ_network_reactions'),
        comments: countTable('influ_network_comments'),
        shareChallenges: countTable('influ_share_challenges'),
        notifications: countTable('notifications'),
        auditLogs: countTable('admin_audit_logs'),
        ads: countTable('ad_placements'),
        adRequests: countTable('ad_requests'),
        liveStreams: countTable('live_streams'),
        payments: countTable('plan_payments'),
        dmThreads: countTable('influ_dm_threads'),
        dmMessages: countTable('influ_dm_messages'),
      },
      missingMediaFiles,
    },
  };
}

export function exportRecoveryDump() {
  const checkpoint = checkpointDatabase();
  const { platformActivity, recoverySummary } = getPlatformActivityAndRecoverySummary();

  // Strictly redact secrets (password_hash, tokens, stream_keys, session hashes)
  const safeUsers = db
    .prepare(
      `SELECT id, email, display_name, handle, bio, category, website, location, preferred_language,
              avatar_url, auth_provider, role, is_vip, influ_publish_access, influ_admission_status,
              influ_admission_note, subscription_plan, subscription_status, account_status,
              apk_share_count, last_active_at, created_at
       FROM users ORDER BY created_at DESC`
    )
    .all();

  const safeLiveStreams = db
    .prepare('SELECT id, user_id, title, platforms, rtmp_ingest_url, status, started_at, ended_at, peak_viewers FROM live_streams')
    .all();

  const safeAccounts = db
    .prepare(
      'SELECT id, user_id, platform, connected, account_handle, account_name, followers_count, mode, connected_at, profile_url, network_bio FROM connected_accounts'
    )
    .all();

  const safeFacebookPages = db
    .prepare(
      'SELECT id, user_id, page_id, page_name, category, followers_count, is_active, updated_at, page_url FROM facebook_pages'
    )
    .all();

  const payload = {
    exportedAt: new Date().toISOString(),
    checkpoint,
    recoverySummary,
    tables: {
      users: safeUsers,
      posts: db.prepare('SELECT * FROM posts ORDER BY created_at DESC').all(),
      post_platform_statuses: db.prepare('SELECT * FROM post_platform_statuses').all(),
      influ_network_posts: db.prepare('SELECT * FROM influ_network_posts ORDER BY created_at DESC').all(),
      influ_network_followers: db.prepare('SELECT * FROM influ_network_followers ORDER BY created_at DESC').all(),
      influ_network_reactions: db.prepare('SELECT * FROM influ_network_reactions ORDER BY created_at DESC').all(),
      influ_network_comments: db.prepare('SELECT * FROM influ_network_comments ORDER BY created_at DESC').all(),
      influ_network_visits: db.prepare('SELECT * FROM influ_network_visits ORDER BY created_at DESC').all(),
      influ_share_challenges: db.prepare('SELECT * FROM influ_share_challenges ORDER BY created_at DESC').all(),
      notifications: db.prepare('SELECT * FROM notifications ORDER BY created_at DESC').all(),
      admin_audit_logs: db.prepare('SELECT * FROM admin_audit_logs ORDER BY created_at DESC').all(),
      ad_placements: db.prepare('SELECT * FROM ad_placements ORDER BY created_at DESC').all(),
      ad_requests: db.prepare('SELECT * FROM ad_requests ORDER BY created_at DESC').all(),
      live_streams: safeLiveStreams,
      facebook_pages: safeFacebookPages,
      connected_accounts: safeAccounts,
      plan_payments: db.prepare('SELECT * FROM plan_payments ORDER BY created_at DESC').all(),
      promotion_campaigns: db.prepare('SELECT * FROM promotion_campaigns ORDER BY created_at DESC').all(),
      support_tickets: db.prepare('SELECT * FROM support_tickets ORDER BY created_at DESC').all(),
      kryptinflu_wallet: db.prepare('SELECT * FROM kryptinflu_wallet').all(),
      kryptinflu_ledger: db.prepare('SELECT * FROM kryptinflu_ledger ORDER BY created_at DESC').all(),
      content_transactions: db.prepare('SELECT * FROM content_transactions ORDER BY created_at DESC').all(),
      creator_wallets: db.prepare('SELECT * FROM creator_wallets').all(),
      creator_withdrawals: db.prepare('SELECT * FROM creator_withdrawals ORDER BY created_at DESC').all(),
      credit_transactions: db.prepare('SELECT * FROM credit_transactions ORDER BY created_at DESC').all(),
      influ_safety_incidents: db.prepare('SELECT * FROM influ_safety_incidents ORDER BY created_at DESC').all(),
      influ_abuse_reports: db.prepare('SELECT * FROM influ_abuse_reports ORDER BY created_at DESC').all(),
      custom_networks: db.prepare('SELECT * FROM custom_networks').all(),
    },
    platformActivity,
  };

  return payload;
}

export function createRecoverySnapshot() {
  const dump = exportRecoveryDump();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `influ-recovery-${stamp}.json`;
  const latestPath = path.join(BACKUPS_DIR, 'influ-recovery-latest.json');
  const datedPath = path.join(BACKUPS_DIR, filename);
  const serialized = JSON.stringify(dump, null, 2);
  fs.writeFileSync(latestPath, serialized, 'utf8');
  fs.writeFileSync(datedPath, serialized, 'utf8');

  // Keep only the 10 newest dated snapshots alongside latest
  try {
    const dated = fs
      .readdirSync(BACKUPS_DIR)
      .filter((f) => f.startsWith('influ-recovery-2') && f.endsWith('.json'))
      .sort()
      .reverse();
    for (const oldFile of dated.slice(10)) {
      fs.unlinkSync(path.join(BACKUPS_DIR, oldFile));
    }
  } catch {
    // ignore cleanup issues
  }

  const refreshed = getPlatformActivityAndRecoverySummary();
  return {
    ok: true,
    filename,
    sizeBytes: Buffer.byteLength(serialized, 'utf8'),
    exportedAt: dump.exportedAt,
    ...refreshed,
  };
}

// --- Real Content Monetization (Tips, Paid Unlocks, Boosts) & Creator Cash Payouts ---

const MIN_CREATOR_WITHDRAWAL_HTG = 250;

function ensureCreatorWallet(userId: string) {
  let row = db.prepare('SELECT * FROM creator_wallets WHERE user_id = ? LIMIT 1').get(userId) as any;
  if (!row) {
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO creator_wallets (
        user_id, payout_method, payout_account, available_htg, pending_htg, total_earned_htg, total_withdrawn_htg, updated_at
      ) VALUES (?, 'MonCash', '', 0, 0, 0, 0, ?)
    `).run(userId, now);
    row = db.prepare('SELECT * FROM creator_wallets WHERE user_id = ? LIMIT 1').get(userId) as any;
  }
  return row;
}

function mapContentTransactionRow(r: any, creatorNameMap?: Map<string, string>): ContentTransactionRecord {
  const txType: ContentMonetizationTxType =
    r.tx_type === 'unlock' ? 'unlock' : r.tx_type === 'boost' ? 'boost' : 'tip';
  const paymentMethod =
    r.payment_method === 'Tranzak'
      ? 'Tranzak'
      : r.payment_method === 'NatCash'
        ? 'NatCash'
        : 'MonCash';
  const provider =
    r.provider === 'tranzak_api'
      ? 'tranzak_api'
      : r.provider === 'moncash_api'
        ? 'moncash_api'
        : 'manual';
  const status =
    r.status === 'completed' ? 'completed' : r.status === 'rejected' ? 'rejected' : 'pending';
  return {
    id: String(r.id),
    postId: String(r.post_id),
    postTitle: String(r.post_title || ''),
    buyerUserId: r.buyer_user_id ? String(r.buyer_user_id) : null,
    buyerName: String(r.buyer_name || 'Vizitè INFLU'),
    creatorUserId: String(r.creator_user_id),
    creatorName: creatorNameMap?.get(String(r.creator_user_id)) || undefined,
    txType,
    grossAmountHtg: Number(Number(r.gross_amount_htg || 0).toFixed(2)),
    creatorShareHtg: Number(Number(r.creator_share_htg || 0).toFixed(2)),
    platformFeeHtg: Number(Number(r.platform_fee_htg || 0).toFixed(2)),
    paymentMethod,
    provider,
    referenceCode: String(r.reference_code || ''),
    payerPhone: String(r.payer_phone || ''),
    orderId: String(r.order_id || ''),
    transactionId: String(r.transaction_id || ''),
    status,
    note: String(r.note || ''),
    createdAt: String(r.created_at),
    completedAt: r.completed_at ? String(r.completed_at) : null,
  };
}

function mapCreatorWithdrawalRow(
  r: any,
  userInfoMap?: Map<string, { displayName: string; email: string }>
): CreatorWithdrawalRecord {
  const info = userInfoMap?.get(String(r.user_id));
  return {
    id: String(r.id),
    userId: String(r.user_id),
    userName: info?.displayName,
    userEmail: info?.email,
    amountHtg: Number(Number(r.amount_htg || 0).toFixed(2)),
    payoutMethod:
      r.payout_method === 'NatCash'
        ? 'NatCash'
        : r.payout_method === 'Tranzak'
          ? 'Tranzak'
          : 'MonCash',
    payoutAccount: String(r.payout_account || ''),
    status: r.status === 'paid' ? 'paid' : r.status === 'rejected' ? 'rejected' : 'pending',
    payoutReference: String(r.payout_reference || ''),
    adminNote: String(r.admin_note || ''),
    createdAt: String(r.created_at),
    resolvedAt: r.resolved_at ? String(r.resolved_at) : null,
  };
}

export function createContentMonetizationTransaction(params: {
  postId: string;
  txType: ContentMonetizationTxType;
  grossAmountHtg: number;
  buyerUserId?: string | null;
  buyerVisitorKey?: string;
  buyerName?: string;
  paymentMethod: 'Tranzak' | 'MonCash' | 'NatCash';
  provider: 'tranzak_api' | 'moncash_api' | 'manual';
  referenceCode?: string;
  payerPhone?: string;
  orderId?: string;
  transactionId?: string;
  note?: string;
}): ContentTransactionRecord {
  const postRow = db
    .prepare("SELECT * FROM influ_network_posts WHERE id = ? AND status = 'published' LIMIT 1")
    .get(params.postId) as any;
  if (!postRow) {
    throw new Error('Piblikasyon INFLU sa a pa jwenn.');
  }

  const grossAmountHtg = Number(Number(params.grossAmountHtg || 0).toFixed(2));
  if (!Number.isFinite(grossAmountHtg) || grossAmountHtg < 25 || grossAmountHtg > 500000) {
    throw new Error('Montan an dwe ant 25 HTG ak 500,000 HTG.');
  }

  const creatorRow = db
    .prepare('SELECT id, role, display_name FROM users WHERE id = ? LIMIT 1')
    .get(postRow.user_id) as any;
  const isCreatorSuperAdmin = creatorRow?.role === 'super_admin';
  const sharePct = getCreatorSharePercent();

  let creatorShareHtg = 0;
  let platformFeeHtg = grossAmountHtg;
  if (params.txType !== 'boost' && !isCreatorSuperAdmin) {
    creatorShareHtg = Number(((grossAmountHtg * sharePct) / 100).toFixed(2));
    platformFeeHtg = Number((grossAmountHtg - creatorShareHtg).toFixed(2));
  }

  const id = `ctx_${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO content_transactions (
      id, post_id, post_title, buyer_user_id, buyer_visitor_key, buyer_name, creator_user_id,
      tx_type, gross_amount_htg, creator_share_htg, platform_fee_htg, payment_method, provider,
      reference_code, payer_phone, order_id, transaction_id, status, note, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)
  `).run(
    id,
    postRow.id,
    String(postRow.title || postRow.content || 'Piblikasyon INFLU').slice(0, 140),
    params.buyerUserId || null,
    String(params.buyerVisitorKey || '').slice(0, 120),
    String(params.buyerName || 'Vizitè INFLU').trim().slice(0, 80) || 'Vizitè INFLU',
    postRow.user_id,
    params.txType,
    grossAmountHtg,
    creatorShareHtg,
    platformFeeHtg,
    params.paymentMethod,
    params.provider,
    String(params.referenceCode || '').trim().slice(0, 80),
    String(params.payerPhone || '').trim().slice(0, 32),
    String(params.orderId || '').trim().slice(0, 80),
    String(params.transactionId || '').trim().slice(0, 120),
    String(params.note || '').trim().slice(0, 240),
    now
  );

  const row = db.prepare('SELECT * FROM content_transactions WHERE id = ?').get(id);
  return mapContentTransactionRow(row);
}

export function completeContentMonetizationTransaction(
  txId: string,
  meta?: {
    transactionId?: string;
    payerPhone?: string;
    referenceCode?: string;
  }
): ContentTransactionRecord {
  const tx = db.transaction(() => {
    const row = db
      .prepare('SELECT * FROM content_transactions WHERE id = ? LIMIT 1')
      .get(txId) as any;
    if (!row) {
      throw new Error('Tranzaksyon konteni pa jwenn.');
    }
    if (row.status === 'completed') {
      return mapContentTransactionRow(row);
    }
    if (row.status === 'rejected') {
      throw new Error('Tranzaksyon sa a te deja refize.');
    }

    const now = new Date().toISOString();
    const nextTxnId = String(meta?.transactionId || row.transaction_id || '').trim().slice(0, 120);
    const nextPhone = String(meta?.payerPhone || row.payer_phone || '').trim().slice(0, 32);
    const nextRef = String(meta?.referenceCode || row.reference_code || nextTxnId).trim().slice(0, 80);

    db.prepare(`
      UPDATE content_transactions
      SET status = 'completed',
          transaction_id = ?,
          payer_phone = ?,
          reference_code = ?,
          completed_at = ?
      WHERE id = ?
    `).run(nextTxnId, nextPhone, nextRef, now, txId);

    const gross = Number(row.gross_amount_htg || 0);
    const creatorShare = Number(row.creator_share_htg || 0);

    if (row.tx_type === 'tip') {
      db.prepare(`
        UPDATE influ_network_posts
        SET tips_count = tips_count + 1,
            real_revenue_htg = ROUND(real_revenue_htg + ?, 2),
            updated_at = ?
        WHERE id = ?
      `).run(gross, now, row.post_id);
    } else if (row.tx_type === 'unlock') {
      db.prepare(`
        UPDATE influ_network_posts
        SET unlocks_count = unlocks_count + 1,
            real_revenue_htg = ROUND(real_revenue_htg + ?, 2),
            updated_at = ?
        WHERE id = ?
      `).run(gross, now, row.post_id);
    } else if (row.tx_type === 'boost') {
      const days = gross >= 1000 ? 14 : gross >= 500 ? 7 : 3;
      const existingPost = db
        .prepare('SELECT boosted_until FROM influ_network_posts WHERE id = ?')
        .get(row.post_id) as any;
      const currentEnd =
        existingPost?.boosted_until && new Date(existingPost.boosted_until).getTime() > Date.now()
          ? new Date(existingPost.boosted_until).getTime()
          : Date.now();
      const nextBoostEnd = new Date(currentEnd + days * 24 * 60 * 60 * 1000).toISOString();
      db.prepare(`
        UPDATE influ_network_posts
        SET boosted_until = ?,
            boost_budget_htg = ROUND(boost_budget_htg + ?, 2),
            real_revenue_htg = ROUND(real_revenue_htg + ?, 2),
            updated_at = ?
        WHERE id = ?
      `).run(nextBoostEnd, gross, gross, now, row.post_id);
    }

    if (creatorShare > 0) {
      ensureCreatorWallet(row.creator_user_id);
      db.prepare(`
        UPDATE creator_wallets
        SET available_htg = ROUND(available_htg + ?, 2),
            total_earned_htg = ROUND(total_earned_htg + ?, 2),
            updated_at = ?
        WHERE user_id = ?
      `).run(creatorShare, creatorShare, now, row.creator_user_id);
    }

    const updated = db.prepare('SELECT * FROM content_transactions WHERE id = ?').get(txId);
    return mapContentTransactionRow(updated);
  });

  const completed = tx();

  try {
    const label =
      completed.txType === 'unlock'
        ? 'Deblokaj Konteni Peye'
        : completed.txType === 'boost'
          ? 'Boust Piblikasyon'
          : 'Sipò / Tip Kreyatè';
    createNotification({
      title: `Nouvo Lajan Reyèl Konfime: +${completed.grossAmountHtg.toLocaleString()} HTG`,
      message: `${label} sou "${completed.postTitle || completed.postId}" via ${completed.paymentMethod}. ${
        completed.creatorShareHtg > 0
          ? `Pati kreyatè: +${completed.creatorShareHtg.toLocaleString()} HTG.`
          : 'Kredite dirèkteman nan revni platfòm nan.'
      }`,
      severity: 'success',
      targetAudience: 'user',
      targetEmail:
        (db.prepare('SELECT email FROM users WHERE id = ?').get(completed.creatorUserId) as any)?.email ||
        SUPER_ADMIN_EMAIL,
      createdBy: 'INFLU Monetization',
    });
  } catch {
    // non-fatal notification failure
  }

  return completed;
}

export function reviewContentMonetizationTransaction(
  txId: string,
  action: 'approve' | 'reject'
): ContentTransactionRecord {
  if (action === 'approve') {
    return completeContentMonetizationTransaction(txId);
  }
  const existing = db
    .prepare('SELECT * FROM content_transactions WHERE id = ? LIMIT 1')
    .get(txId) as any;
  if (!existing) {
    throw new Error('Tranzaksyon pa jwenn.');
  }
  if (existing.status === 'completed') {
    throw new Error('Tranzaksyon ki deja konfime pa ka refize.');
  }
  db.prepare("UPDATE content_transactions SET status = 'rejected', completed_at = ? WHERE id = ?").run(
    new Date().toISOString(),
    txId
  );
  const updated = db.prepare('SELECT * FROM content_transactions WHERE id = ?').get(txId);
  return mapContentTransactionRow(updated);
}

export function listContentTransactions(limit = 80): ContentTransactionRecord[] {
  const rows = db
    .prepare('SELECT * FROM content_transactions ORDER BY created_at DESC LIMIT ?')
    .all(limit) as any[];
  const userRows = db.prepare('SELECT id, display_name FROM users').all() as Array<{
    id: string;
    display_name: string;
  }>;
  const nameMap = new Map(userRows.map((u) => [u.id, u.display_name]));
  return rows.map((r) => mapContentTransactionRow(r, nameMap));
}

export function getCreatorWalletSummary(userId: string): CreatorWalletSummary {
  const wallet = ensureCreatorWallet(userId);
  const userRow = db.prepare('SELECT role FROM users WHERE id = ? LIMIT 1').get(userId) as
    | { role?: string }
    | undefined;
  const isExemptSuperAdmin = userRow?.role === 'super_admin';
  const rates = getInfluMonetizationRates();
  const txRows = db
    .prepare(
      'SELECT * FROM content_transactions WHERE creator_user_id = ? ORDER BY created_at DESC LIMIT 40'
    )
    .all(userId) as any[];
  const withdrawalRows = db
    .prepare('SELECT * FROM creator_withdrawals WHERE user_id = ? ORDER BY created_at DESC LIMIT 30')
    .all(userId) as any[];
  const creditTxRows = db
    .prepare('SELECT * FROM credit_transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 40')
    .all(userId) as any[];

  const availableBalanceHtg = Number(Number(wallet.available_htg || 0).toFixed(2));
  return {
    userId,
    isExemptSuperAdmin,
    creditsBalance: Number(Number(wallet.credits_balance || 0).toFixed(2)),
    totalCreditsPurchased: Number(Number(wallet.total_credits_purchased || 0).toFixed(2)),
    totalCreditsSpent: Number(Number(wallet.total_credits_spent || 0).toFixed(2)),
    creditPricing: getCreditPricingConfig(),
    creditTransactions: creditTxRows.map((r) => mapCreditTransactionRow(r)),
    creatorSharePercent: getCreatorSharePercent(),
    minWithdrawalHtg: MIN_CREATOR_WITHDRAWAL_HTG,
    payoutMethod:
      wallet.payout_method === 'NatCash'
        ? 'NatCash'
        : wallet.payout_method === 'Tranzak'
          ? 'Tranzak'
          : 'MonCash',
    payoutAccount: String(wallet.payout_account || ''),
    availableBalanceHtg,
    availableBalanceUsd: Number((availableBalanceHtg / Math.max(1, rates.htgPerUsd)).toFixed(2)),
    pendingWithdrawalHtg: Number(Number(wallet.pending_htg || 0).toFixed(2)),
    totalEarnedHtg: Number(Number(wallet.total_earned_htg || 0).toFixed(2)),
    totalWithdrawnHtg: Number(Number(wallet.total_withdrawn_htg || 0).toFixed(2)),
    transactions: txRows.map((r) => mapContentTransactionRow(r)),
    withdrawals: withdrawalRows.map((r) => mapCreatorWithdrawalRow(r)),
    updatedAt: String(wallet.updated_at),
  };
}

export function updateCreatorPayoutAccount(params: {
  userId: string;
  payoutMethod: 'MonCash' | 'NatCash' | 'Tranzak';
  payoutAccount: string;
}): CreatorWalletSummary {
  ensureCreatorWallet(params.userId);
  const cleanAccount = String(params.payoutAccount || '').trim().slice(0, 80);
  if (cleanAccount.length < 4) {
    throw new Error('Antre yon nimewo telefòn MonCash/NatCash oswa kont Tranzak ki valab.');
  }
  db.prepare(`
    UPDATE creator_wallets
    SET payout_method = ?, payout_account = ?, updated_at = ?
    WHERE user_id = ?
  `).run(params.payoutMethod, cleanAccount, new Date().toISOString(), params.userId);
  return getCreatorWalletSummary(params.userId);
}

export function requestCreatorWithdrawal(params: {
  userId: string;
  amountHtg: number;
  payoutMethod: 'MonCash' | 'NatCash' | 'Tranzak';
  payoutAccount?: string;
}): { withdrawal: CreatorWithdrawalRecord; wallet: CreatorWalletSummary } {
  const cleanAmount = Number(Number(params.amountHtg || 0).toFixed(2));
  if (!Number.isFinite(cleanAmount) || cleanAmount < MIN_CREATOR_WITHDRAWAL_HTG) {
    throw new Error(`Montan minimòm pou retire kòb reyèl se ${MIN_CREATOR_WITHDRAWAL_HTG} HTG.`);
  }

  const tx = db.transaction(() => {
    const wallet = ensureCreatorWallet(params.userId);
    const available = Number(Number(wallet.available_htg || 0).toFixed(2));
    if (cleanAmount > available) {
      throw new Error(`Balans disponib la ensifizan (${available.toLocaleString()} HTG disponib).`);
    }
    const cleanAccount = String(params.payoutAccount || wallet.payout_account || '').trim().slice(0, 80);
    if (cleanAccount.length < 4) {
      throw new Error('Konfigire nimewo MonCash/NatCash ou anvan ou mande yon retrè.');
    }

    const now = new Date().toISOString();
    const id = `wd_${crypto.randomBytes(6).toString('hex')}`;
    db.prepare(`
      INSERT INTO creator_withdrawals (
        id, user_id, amount_htg, payout_method, payout_account, status, created_at
      ) VALUES (?, ?, ?, ?, ?, 'pending', ?)
    `).run(id, params.userId, cleanAmount, params.payoutMethod, cleanAccount, now);

    db.prepare(`
      UPDATE creator_wallets
      SET available_htg = ROUND(available_htg - ?, 2),
          pending_htg = ROUND(pending_htg + ?, 2),
          payout_method = ?,
          payout_account = ?,
          updated_at = ?
      WHERE user_id = ?
    `).run(cleanAmount, cleanAmount, params.payoutMethod, cleanAccount, now, params.userId);

    const row = db.prepare('SELECT * FROM creator_withdrawals WHERE id = ?').get(id);
    return mapCreatorWithdrawalRow(row);
  });

  const withdrawal = tx();
  try {
    const userRow = db.prepare('SELECT display_name, email FROM users WHERE id = ?').get(params.userId) as any;
    createNotification({
      title: `Demand Retrè Kreyatè: ${withdrawal.amountHtg.toLocaleString()} HTG`,
      message: `${userRow?.display_name || userRow?.email || params.userId} mande yon retrè reyèl ${withdrawal.amountHtg.toLocaleString()} HTG via ${withdrawal.payoutMethod} (${withdrawal.payoutAccount}).`,
      severity: 'info',
      targetAudience: 'user',
      targetEmail: SUPER_ADMIN_EMAIL,
      createdBy: userRow?.email || 'creator',
    });
  } catch {
    // ignore
  }
  return { withdrawal, wallet: getCreatorWalletSummary(params.userId) };
}

export function listAllCreatorWithdrawals(limit = 60): CreatorWithdrawalRecord[] {
  const rows = db
    .prepare('SELECT * FROM creator_withdrawals ORDER BY CASE WHEN status = \'pending\' THEN 0 ELSE 1 END, created_at DESC LIMIT ?')
    .all(limit) as any[];
  const userRows = db.prepare('SELECT id, display_name, email FROM users').all() as Array<{
    id: string;
    display_name: string;
    email: string;
  }>;
  const userMap = new Map(userRows.map((u) => [u.id, { displayName: u.display_name, email: u.email }]));
  return rows.map((r) => mapCreatorWithdrawalRow(r, userMap));
}

export function resolveCreatorWithdrawal(params: {
  withdrawalId: string;
  action: 'paid' | 'reject';
  payoutReference?: string;
  adminNote?: string;
}): CreatorWithdrawalRecord {
  const tx = db.transaction(() => {
    const row = db
      .prepare('SELECT * FROM creator_withdrawals WHERE id = ? LIMIT 1')
      .get(params.withdrawalId) as any;
    if (!row) {
      throw new Error('Demand retrè pa jwenn.');
    }
    if (row.status !== 'pending') {
      throw new Error('Demand retrè sa a deja trete.');
    }
    const now = new Date().toISOString();
    const amount = Number(row.amount_htg || 0);
    const cleanRef = String(params.payoutReference || '').trim().slice(0, 80);
    const cleanNote = String(params.adminNote || '').trim().slice(0, 240);

    if (params.action === 'paid') {
      db.prepare(`
        UPDATE creator_withdrawals
        SET status = 'paid', payout_reference = ?, admin_note = ?, resolved_at = ?
        WHERE id = ?
      `).run(cleanRef || 'PAID-OK', cleanNote, now, params.withdrawalId);

      db.prepare(`
        UPDATE creator_wallets
        SET pending_htg = MAX(0, ROUND(pending_htg - ?, 2)),
            total_withdrawn_htg = ROUND(total_withdrawn_htg + ?, 2),
            updated_at = ?
        WHERE user_id = ?
      `).run(amount, amount, now, row.user_id);
    } else {
      db.prepare(`
        UPDATE creator_withdrawals
        SET status = 'rejected', admin_note = ?, resolved_at = ?
        WHERE id = ?
      `).run(cleanNote || 'Retrè refize epi retounen nan balans disponib', now, params.withdrawalId);

      db.prepare(`
        UPDATE creator_wallets
        SET pending_htg = MAX(0, ROUND(pending_htg - ?, 2)),
            available_htg = ROUND(available_htg + ?, 2),
            updated_at = ?
        WHERE user_id = ?
      `).run(amount, amount, now, row.user_id);
    }

    const updated = db.prepare('SELECT * FROM creator_withdrawals WHERE id = ?').get(params.withdrawalId);
    return mapCreatorWithdrawalRow(updated);
  });

  const resolved = tx();
  try {
    const userRow = db.prepare('SELECT email FROM users WHERE id = ?').get(resolved.userId) as any;
    if (userRow?.email) {
      createNotification({
        title:
          resolved.status === 'paid'
            ? `Retrè Ou Peye: ${resolved.amountHtg.toLocaleString()} HTG!`
            : 'Mizajou sou Demand Retrè Ou',
        message:
          resolved.status === 'paid'
            ? `Peman ${resolved.amountHtg.toLocaleString()} HTG via ${resolved.payoutMethod} (${resolved.payoutAccount}) konfime! Referans: ${resolved.payoutReference}.`
            : `Demand retrè ${resolved.amountHtg.toLocaleString()} HTG a refize e kòb la retounen nan balans disponib ou. ${resolved.adminNote}`,
        severity: resolved.status === 'paid' ? 'success' : 'warning',
        targetAudience: 'user',
        targetEmail: userRow.email,
        createdBy: SUPER_ADMIN_EMAIL,
      });
    }
  } catch {
    // ignore
  }
  return resolved;
}

// --- Credit Wallet, Action Pricing (50 HTG = 10 Credits = 3 Publications), & Turbo Boost ---

const DEFAULT_CREDIT_ACTION_COSTS: CreditActionCosts = {
  publishPost: 3,
  publishInflu: 3,
  startLive: 5,
  autoPromote: 4,
  adRequest: 2,
};

export const DEFAULT_CREDIT_PRICING_CONFIG: CreditPricingConfig = {
  packPriceHtg: 50,
  packCredits: 10,
  creatorCosts: { ...DEFAULT_CREDIT_ACTION_COSTS },
  otherAdminCosts: { ...DEFAULT_CREDIT_ACTION_COSTS },
};

function sanitizeCost(value: unknown, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 10000) return fallback;
  return Number(n.toFixed(2));
}

function sanitizeActionCosts(
  input: Partial<CreditActionCosts> | undefined,
  fallback: CreditActionCosts
): CreditActionCosts {
  return {
    publishPost: sanitizeCost(input?.publishPost, fallback.publishPost),
    publishInflu: sanitizeCost(input?.publishInflu, fallback.publishInflu),
    startLive: sanitizeCost(input?.startLive, fallback.startLive),
    autoPromote: sanitizeCost(input?.autoPromote, fallback.autoPromote),
    adRequest: sanitizeCost(input?.adRequest, fallback.adRequest),
  };
}

export function getCreditPricingConfig(): CreditPricingConfig {
  const raw = getAppSetting('credit_pricing_config');
  if (!raw) {
    return {
      packPriceHtg: DEFAULT_CREDIT_PRICING_CONFIG.packPriceHtg,
      packCredits: DEFAULT_CREDIT_PRICING_CONFIG.packCredits,
      creatorCosts: { ...DEFAULT_CREDIT_ACTION_COSTS },
      otherAdminCosts: { ...DEFAULT_CREDIT_ACTION_COSTS },
    };
  }
  try {
    const parsed = JSON.parse(raw) as Partial<CreditPricingConfig>;
    const packPriceHtg = Math.max(
      10,
      Math.min(100000, sanitizeCost(parsed.packPriceHtg, DEFAULT_CREDIT_PRICING_CONFIG.packPriceHtg))
    );
    const packCredits = Math.max(
      1,
      Math.min(100000, sanitizeCost(parsed.packCredits, DEFAULT_CREDIT_PRICING_CONFIG.packCredits))
    );
    return {
      packPriceHtg,
      packCredits,
      creatorCosts: sanitizeActionCosts(parsed.creatorCosts, DEFAULT_CREDIT_ACTION_COSTS),
      otherAdminCosts: sanitizeActionCosts(parsed.otherAdminCosts, DEFAULT_CREDIT_ACTION_COSTS),
    };
  } catch {
    return {
      packPriceHtg: DEFAULT_CREDIT_PRICING_CONFIG.packPriceHtg,
      packCredits: DEFAULT_CREDIT_PRICING_CONFIG.packCredits,
      creatorCosts: { ...DEFAULT_CREDIT_ACTION_COSTS },
      otherAdminCosts: { ...DEFAULT_CREDIT_ACTION_COSTS },
    };
  }
}

export function setCreditPricingConfig(next: Partial<CreditPricingConfig>): CreditPricingConfig {
  const current = getCreditPricingConfig();
  const merged: CreditPricingConfig = {
    packPriceHtg: Math.max(
      10,
      Math.min(100000, sanitizeCost(next.packPriceHtg, current.packPriceHtg))
    ),
    packCredits: Math.max(
      1,
      Math.min(100000, sanitizeCost(next.packCredits, current.packCredits))
    ),
    creatorCosts: sanitizeActionCosts(next.creatorCosts, current.creatorCosts),
    otherAdminCosts: sanitizeActionCosts(next.otherAdminCosts, current.otherAdminCosts),
  };
  setAppSetting('credit_pricing_config', JSON.stringify(merged));
  return merged;
}

export function getActionCreditCostForUser(
  userRow: { role?: string } | null | undefined,
  action: keyof CreditActionCosts
): number {
  if (!userRow || userRow.role === 'super_admin') return 0;
  const cfg = getCreditPricingConfig();
  const table = userRow.role === 'admin' ? cfg.otherAdminCosts : cfg.creatorCosts;
  return sanitizeCost(table[action], 0);
}

function mapCreditTransactionRow(
  r: any,
  userMap?: Map<string, { displayName: string; email: string; role: UserRole }>
): CreditTransactionRecord {
  const info = userMap?.get(String(r.user_id));
  const validActions: CreditActionKey[] = [
    'pack_topup',
    'publish_post',
    'publish_influ',
    'start_live',
    'auto_promote',
    'ad_request',
    'admin_adjust',
  ];
  const actionKey: CreditActionKey = validActions.includes(r.action_key)
    ? r.action_key
    : 'admin_adjust';
  const paymentMethod =
    r.payment_method === 'Tranzak'
      ? 'Tranzak'
      : r.payment_method === 'MonCash'
        ? 'MonCash'
        : r.payment_method === 'NatCash'
          ? 'NatCash'
          : 'System';
  const provider =
    r.provider === 'tranzak_api'
      ? 'tranzak_api'
      : r.provider === 'moncash_api'
        ? 'moncash_api'
        : r.provider === 'manual'
          ? 'manual'
          : 'system';
  const status =
    r.status === 'pending' ? 'pending' : r.status === 'rejected' ? 'rejected' : 'completed';

  return {
    id: String(r.id),
    userId: String(r.user_id),
    userName: info?.displayName,
    userEmail: info?.email,
    userRole: info?.role,
    actionKey,
    creditsDelta: Number(Number(r.credits_delta || 0).toFixed(2)),
    balanceAfter: Number(Number(r.balance_after || 0).toFixed(2)),
    amountHtg: Number(Number(r.amount_htg || 0).toFixed(2)),
    paymentMethod,
    provider,
    referenceCode: String(r.reference_code || ''),
    payerPhone: String(r.payer_phone || ''),
    orderId: String(r.order_id || ''),
    transactionId: String(r.transaction_id || ''),
    status,
    note: String(r.note || ''),
    createdAt: String(r.created_at),
    completedAt: r.completed_at ? String(r.completed_at) : null,
  };
}

export function spendUserCredits(params: {
  userId: string;
  actionKey: CreditActionKey;
  creditsCost: number;
  note?: string;
}): { charged: boolean; balanceAfter: number; transactionId?: string } {
  const cost = Number(Number(params.creditsCost || 0).toFixed(2));
  const tx = db.transaction(() => {
    const userRow = db
      .prepare('SELECT id, role FROM users WHERE id = ? LIMIT 1')
      .get(params.userId) as { id: string; role: string } | undefined;
    if (!userRow) {
      const err: any = new Error('Kont itilizatè pa jwenn.');
      err.status = 404;
      throw err;
    }
    if (userRow.role === 'super_admin' || cost <= 0) {
      const w = ensureCreatorWallet(params.userId);
      return {
        charged: false,
        balanceAfter: Number(Number(w.credits_balance || 0).toFixed(2)),
      };
    }

    const wallet = ensureCreatorWallet(params.userId);
    const currentBal = Number(Number(wallet.credits_balance || 0).toFixed(2));
    if (currentBal < cost) {
      const pricing = getCreditPricingConfig();
      const err: any = new Error(
        `Ou bezwen ${cost} kredi pou aksyon sa a (balans ou: ${currentBal} kredi). Ou ka gade fil aktyalite a sèlman oswa rechaje (${pricing.packPriceHtg} Gdes = ${pricing.packCredits} kredi).`
      );
      err.code = 'INSUFFICIENT_CREDITS';
      err.status = 402;
      err.requiredCredits = cost;
      err.balanceCredits = currentBal;
      err.pricing = pricing;
      throw err;
    }

    const nextBalance = Number((currentBal - cost).toFixed(2));
    const now = new Date().toISOString();
    const id = `crtx_${crypto.randomBytes(6).toString('hex')}`;

    db.prepare(`
      UPDATE creator_wallets
      SET credits_balance = ?,
          total_credits_spent = ROUND(total_credits_spent + ?, 2),
          updated_at = ?
      WHERE user_id = ?
    `).run(nextBalance, cost, now, params.userId);

    db.prepare(`
      INSERT INTO credit_transactions (
        id, user_id, action_key, credits_delta, balance_after, amount_htg,
        payment_method, provider, status, note, created_at, completed_at
      ) VALUES (?, ?, ?, ?, ?, 0, 'System', 'system', 'completed', ?, ?, ?)
    `).run(
      id,
      params.userId,
      params.actionKey,
      Number((-cost).toFixed(2)),
      nextBalance,
      String(params.note || '').slice(0, 240),
      now,
      now
    );

    return { charged: true, balanceAfter: nextBalance, transactionId: id };
  });

  return tx();
}

export function refundUserCredits(params: {
  userId: string;
  actionKey: CreditActionKey;
  creditsAmount: number;
  note?: string;
}): number {
  const amt = Number(Number(params.creditsAmount || 0).toFixed(2));
  if (amt <= 0) {
    return Number(Number(ensureCreatorWallet(params.userId).credits_balance || 0).toFixed(2));
  }
  const tx = db.transaction(() => {
    const wallet = ensureCreatorWallet(params.userId);
    const currentBal = Number(Number(wallet.credits_balance || 0).toFixed(2));
    const nextBalance = Number((currentBal + amt).toFixed(2));
    const now = new Date().toISOString();
    const id = `crtx_${crypto.randomBytes(6).toString('hex')}`;

    db.prepare(`
      UPDATE creator_wallets
      SET credits_balance = ?,
          total_credits_spent = MAX(0, ROUND(total_credits_spent - ?, 2)),
          updated_at = ?
      WHERE user_id = ?
    `).run(nextBalance, amt, now, params.userId);

    db.prepare(`
      INSERT INTO credit_transactions (
        id, user_id, action_key, credits_delta, balance_after, amount_htg,
        payment_method, provider, status, note, created_at, completed_at
      ) VALUES (?, ?, ?, ?, ?, 0, 'System', 'system', 'completed', ?, ?, ?)
    `).run(
      id,
      params.userId,
      params.actionKey,
      amt,
      nextBalance,
      String(params.note || 'Ranbousman kredi otomatik').slice(0, 240),
      now,
      now
    );

    return nextBalance;
  });
  return tx();
}

export function adminAdjustUserCredits(params: {
  targetUserId: string;
  mode: 'add' | 'deduct' | 'set';
  creditsAmount: number;
  note?: string;
  adminEmail: string;
}): { balanceAfter: number; transaction: CreditTransactionRecord } {
  const cleanAmount = Number(Number(params.creditsAmount || 0).toFixed(2));
  if (!Number.isFinite(cleanAmount) || cleanAmount < 0 || cleanAmount > 1000000) {
    throw new Error('Kantite kredi a pa valid.');
  }

  const tx = db.transaction(() => {
    const targetUser = db
      .prepare('SELECT id, email, display_name, role FROM users WHERE id = ? LIMIT 1')
      .get(params.targetUserId) as any;
    if (!targetUser) {
      throw new Error('Itilizatè oswa Admin pa jwenn.');
    }
    const wallet = ensureCreatorWallet(params.targetUserId);
    const currentBal = Number(Number(wallet.credits_balance || 0).toFixed(2));
    let nextBal = currentBal;
    if (params.mode === 'set') {
      nextBal = cleanAmount;
    } else if (params.mode === 'deduct') {
      nextBal = Math.max(0, Number((currentBal - cleanAmount).toFixed(2)));
    } else {
      nextBal = Number((currentBal + cleanAmount).toFixed(2));
    }
    const delta = Number((nextBal - currentBal).toFixed(2));
    const now = new Date().toISOString();
    const id = `crtx_${crypto.randomBytes(6).toString('hex')}`;

    db.prepare(`
      UPDATE creator_wallets
      SET credits_balance = ?,
          total_credits_purchased = ROUND(total_credits_purchased + ?, 2),
          updated_at = ?
      WHERE user_id = ?
    `).run(nextBal, delta > 0 ? delta : 0, now, params.targetUserId);

    db.prepare(`
      INSERT INTO credit_transactions (
        id, user_id, action_key, credits_delta, balance_after, amount_htg,
        payment_method, provider, status, note, created_at, completed_at
      ) VALUES (?, ?, 'admin_adjust', ?, ?, 0, 'System', 'system', 'completed', ?, ?, ?)
    `).run(
      id,
      params.targetUserId,
      delta,
      nextBal,
      String(params.note || `Ajisteman Super Admin (${params.adminEmail})`).slice(0, 240),
      now,
      now
    );

    const row = db.prepare('SELECT * FROM credit_transactions WHERE id = ?').get(id);
    return { balanceAfter: nextBal, transaction: mapCreditTransactionRow(row) };
  });

  return tx();
}

export function createCreditPurchaseTransaction(params: {
  userId: string;
  packsCount: number;
  paymentMethod: 'Tranzak' | 'MonCash' | 'NatCash';
  provider: 'tranzak_api' | 'moncash_api' | 'manual';
  referenceCode?: string;
  payerPhone?: string;
  orderId?: string;
  transactionId?: string;
  note?: string;
}): CreditTransactionRecord {
  const packsCount = Math.max(1, Math.min(200, Math.round(Number(params.packsCount || 1))));
  const pricing = getCreditPricingConfig();
  const creditsDelta = Number((packsCount * pricing.packCredits).toFixed(2));
  const amountHtg = Number((packsCount * pricing.packPriceHtg).toFixed(2));
  const wallet = ensureCreatorWallet(params.userId);
  const currentBal = Number(Number(wallet.credits_balance || 0).toFixed(2));
  const id = `crtx_${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO credit_transactions (
      id, user_id, action_key, credits_delta, balance_after, amount_htg,
      payment_method, provider, reference_code, payer_phone, order_id, transaction_id,
      status, note, created_at
    ) VALUES (?, ?, 'pack_topup', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)
  `).run(
    id,
    params.userId,
    creditsDelta,
    currentBal,
    amountHtg,
    params.paymentMethod,
    params.provider,
    String(params.referenceCode || '').trim().slice(0, 80),
    String(params.payerPhone || '').trim().slice(0, 32),
    String(params.orderId || '').trim().slice(0, 80),
    String(params.transactionId || '').trim().slice(0, 120),
    String(
      params.note || `${packsCount} Pak (${creditsDelta} Kredi · ${amountHtg} HTG)`
    ).slice(0, 240),
    now
  );

  const row = db.prepare('SELECT * FROM credit_transactions WHERE id = ?').get(id);
  return mapCreditTransactionRow(row);
}

export function completeCreditPurchaseTransaction(
  txId: string,
  meta?: {
    transactionId?: string;
    payerPhone?: string;
    referenceCode?: string;
  }
): CreditTransactionRecord {
  const tx = db.transaction(() => {
    const row = db
      .prepare('SELECT * FROM credit_transactions WHERE id = ? LIMIT 1')
      .get(txId) as any;
    if (!row) {
      throw new Error('Tranzaksyon kredi pa jwenn.');
    }
    if (row.status === 'completed') {
      return mapCreditTransactionRow(row);
    }
    if (row.status === 'rejected') {
      throw new Error('Tranzaksyon kredi sa a te deja refize.');
    }

    const wallet = ensureCreatorWallet(row.user_id);
    const currentBal = Number(Number(wallet.credits_balance || 0).toFixed(2));
    const creditsToAdd = Math.max(0, Number(Number(row.credits_delta || 0).toFixed(2)));
    const nextBalance = Number((currentBal + creditsToAdd).toFixed(2));
    const now = new Date().toISOString();
    const nextTxnId = String(meta?.transactionId || row.transaction_id || '').trim().slice(0, 120);
    const nextPhone = String(meta?.payerPhone || row.payer_phone || '').trim().slice(0, 32);
    const nextRef = String(meta?.referenceCode || row.reference_code || nextTxnId).trim().slice(0, 80);

    db.prepare(`
      UPDATE creator_wallets
      SET credits_balance = ?,
          total_credits_purchased = ROUND(total_credits_purchased + ?, 2),
          updated_at = ?
      WHERE user_id = ?
    `).run(nextBalance, creditsToAdd, now, row.user_id);

    db.prepare(`
      UPDATE credit_transactions
      SET status = 'completed',
          balance_after = ?,
          transaction_id = ?,
          payer_phone = ?,
          reference_code = ?,
          completed_at = ?
      WHERE id = ?
    `).run(nextBalance, nextTxnId, nextPhone, nextRef, now, txId);

    const updated = db.prepare('SELECT * FROM credit_transactions WHERE id = ?').get(txId);
    return mapCreditTransactionRow(updated);
  });

  const completed = tx();
  try {
    const userRow = db.prepare('SELECT email FROM users WHERE id = ?').get(completed.userId) as any;
    if (userRow?.email) {
      createNotification({
        title: `Bous Kredi Rechaje: +${completed.creditsDelta} Kredi!`,
        message: `Peman ${completed.amountHtg.toLocaleString()} HTG via ${completed.paymentMethod} konfime. Nouvo balans ou: ${completed.balanceAfter} Kredi.`,
        severity: 'success',
        targetAudience: 'user',
        targetEmail: userRow.email,
        createdBy: 'INFLU Wallet',
      });
    }
  } catch {
    // non-fatal
  }
  return completed;
}

export function reviewCreditPurchaseTransaction(
  txId: string,
  action: 'approve' | 'reject'
): CreditTransactionRecord {
  if (action === 'approve') {
    return completeCreditPurchaseTransaction(txId);
  }
  const existing = db
    .prepare('SELECT * FROM credit_transactions WHERE id = ? LIMIT 1')
    .get(txId) as any;
  if (!existing) {
    throw new Error('Tranzaksyon kredi pa jwenn.');
  }
  if (existing.status === 'completed') {
    throw new Error('Tranzaksyon kredi ki deja konfime pa ka refize.');
  }
  db.prepare(
    "UPDATE credit_transactions SET status = 'rejected', completed_at = ? WHERE id = ?"
  ).run(new Date().toISOString(), txId);
  const updated = db.prepare('SELECT * FROM credit_transactions WHERE id = ?').get(txId);
  return mapCreditTransactionRow(updated);
}

export function listCreditTransactions(limit = 80): CreditTransactionRecord[] {
  const rows = db
    .prepare(
      "SELECT * FROM credit_transactions WHERE action_key IN ('pack_topup', 'admin_adjust') OR status = 'pending' ORDER BY CASE WHEN status = 'pending' THEN 0 ELSE 1 END, created_at DESC LIMIT ?"
    )
    .all(limit) as any[];
  const userRows = db.prepare('SELECT id, display_name, email, role FROM users').all() as Array<{
    id: string;
    display_name: string;
    email: string;
    role: UserRole;
  }>;
  const userMap = new Map(
    userRows.map((u) => [u.id, { displayName: u.display_name, email: u.email, role: u.role }])
  );
  return rows.map((r) => mapCreditTransactionRow(r, userMap));
}

export function boostInfluNetworkPostById(params: {
  postId: string;
  days?: number;
  budgetHtg?: number;
}): boolean {
  const days = Math.max(1, Math.min(30, Number(params.days || 7)));
  const existing = db
    .prepare('SELECT id, boosted_until FROM influ_network_posts WHERE id = ? LIMIT 1')
    .get(params.postId) as { id: string; boosted_until?: string | null } | undefined;
  if (!existing) return false;
  const baseMs =
    existing.boosted_until && new Date(existing.boosted_until).getTime() > Date.now()
      ? new Date(existing.boosted_until).getTime()
      : Date.now();
  const nextBoostEnd = new Date(baseMs + days * 24 * 60 * 60 * 1000).toISOString();
  const budget = Math.max(0, Number(params.budgetHtg || 0));
  db.prepare(`
    UPDATE influ_network_posts
    SET boosted_until = ?,
        boost_budget_htg = ROUND(boost_budget_htg + ?, 2),
        updated_at = ?
    WHERE id = ?
  `).run(nextBoostEnd, budget, new Date().toISOString(), params.postId);
  return true;
}











