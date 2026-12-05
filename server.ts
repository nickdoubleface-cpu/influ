import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { WebSocket, WebSocketServer } from 'ws';
import {
  ALL_PLATFORMS,
  AdRequestStatus,
  FacebookLiveStatus,
  FacebookLiveVideo,
  InfluAttachment,
  InfluContentType,
  InfluSafetyCategory,
  MAX_INFLU_VIDEO_DURATION_SECONDS,
  NotificationAudience,
  NotificationSeverity,
  PLAN_CATALOG,
  PLATFORM_SPECS,
  PostContentCategory,
  PostFormat,
  SerpResearchEngine,
  SerpResearchItem,
  SocialPlatform,
  SubscriptionPlanId,
  SupportTicketCategory,
  SupportTicketStatus,
} from './src/types.ts';
import {
  addInfluComment,
  addLiveChatMessage,
  adminAdjustUserCredits,
  boostInfluNetworkPostById,
  checkpointDatabase,
  claimEarningsIntoKryptinfluWallet,
  clearUserSafetyRestriction,
  completeContentMonetizationTransaction,
  completeCreditPurchaseTransaction,
  createAd,
  createAdRequest,
  createContentMonetizationTransaction,
  createCreditPurchaseTransaction,
  createInfluAbuseReport,
  createInfluNetworkPost,
  createInfluShareChallenge,
  createNotification,
  createPromotionCampaign,
  createRecoverySnapshot,
  createSession,
  createSupportTicket,
  db,
  DEFAULT_META_LOGIN_CONFIG_ID,
  deleteAd,
  deleteFacebookLiveVideoById,
  deleteNotification,
  DEMO_USER_ID,
  ensureUserAccountsInitialized,
  exportRecoveryDump,
  getActionCreditCostForUser,
  getAdById,
  getAdRequestsForUser,
  getAdsensePublisherId,
  getAdminAuditLogs,
  getAdminSafetyModerationData,
  getAdminVisitorsOverview,
  getAds,
  getAllAdRequestsAdmin,
  getAllKnownPlatformSlugs,
  getAllNotificationsAdmin,
  getAllSupportTicketsAdmin,
  getAllowedPlatformsForUser,
  getAppSetting,
  getChristmasPromoConfig,
  getCreatorSharePercent,
  getCreatorWalletSummary,
  getCreditPricingConfig,
  getCustomDomainConfig,
  getCustomNetworks,
  getDisabledPlatforms,
  getEnabledCustomNetworks,
  getFacebookLiveVideoById,
  getFacebookLiveVideosForUser,
  getFacebookPagesForUser,
  getInfluDmThreadMessagesForUser,
  getInfluMonetizationRates,
  getInfluMonetizationSummary,
  getInfluNetworkFeedData,
  getInfluNetworkPostById,
  getKryptinfluWalletSummary,
  getLiveActiveViewerCount,
  getMasterAppControls,
  getNotificationsForUser,
  getOrCreateLiveConfig,
  getPaymentConfig,
  getPlanPayments,
  getPlatformActivityAndRecoverySummary,
  getPostsForUser,
  getPromotionCampaigns,
  getPublicPostById,
  getSupportTicketsForUser,
  getUserApkReferralCode,
  hashPassword,
  hashToken,
  hasUserFullAccess,
  incrementInfluShare,
  isUserSafetyRestricted,
  listAllCreatorWithdrawals,
  listContentTransactions,
  listCreditTransactions,
  listInfluDmRecipients,
  listInfluDmThreadsForUser,
  listLiveChatMessages,
  logAdminAction,
  mapAccountRow,
  mapUserRow,
  markAllNotificationsRead,
  markNotificationRead,
  markShareChallengeChannelStarted,
  maskStreamKey,
  recordAdClick,
  recordAdImpressions,
  recordApkReferralVisit,
  recordInfluVisit,
  recordLiveViewerHeartbeat,
  recordSafetyIncidentAndMaybeRestrict,
  refundUserCredits,
  replySupportTicket,
  requestCreatorWithdrawal,
  resolveCreatorWithdrawal,
  resolveInfluAbuseReport,
  resolveKryptinfluWithdrawalEntry,
  reviewAdRequest,
  reviewContentMonetizationTransaction,
  reviewCreditPurchaseTransaction,
  rewardShareCredit,
  saveFacebookPages,
  sendInfluDmMessage,
  setActiveFacebookPage,
  setAppSetting,
  setChristmasPromoConfig,
  setCreditPricingConfig,
  setCustomDomainConfig,
  setDisabledPlatforms,
  setInfluDmThreadBlock,
  setInfluMonetizationRates,
  spendUserCredits,
  setMasterAppControls,
  startOrGetDirectInfluDmThread,
  startOrGetInfluDmThreadForPost,
  SUPER_ADMIN_EMAIL,
  toggleInfluFollow,
  toggleInfluReaction,
  updateAd,
  updateCreatorPayoutAccount,
  updateUserPeriphery,
  UPLOADS_DIR,
  upsertFacebookLiveVideo,
  verifyAndConsumeShareChallenge,
  verifyPassword,
  withdrawFromKryptinfluWallet,
} from './src/server/db.ts';
import { SocialPublisherService } from './src/server/publishers/SocialPublisherService.ts';
import { AccountCredentials } from './src/server/publishers/types.ts';
import { moderateInfluContent } from './src/server/safetyModeration.ts';
import {
  computeNetworkPeripheryHash,
  createRateLimiter,
  csrfOriginGuardMiddleware,
  resolveUploadPathSafely,
  sanitizeJsonBodyMiddleware,
  securityHeadersMiddleware,
  timingSafeTokenEqual,
} from './src/server/security.ts';

dotenv.config();

interface AuthedRequest extends Request {
  userId?: string;
  userEmail?: string;
}

const PORT = Number(process.env.PORT) || 3000;

function getAppUrl(req: Request): string {
  const domainCfg = getCustomDomainConfig();
  const rawHost = String((req.headers['x-forwarded-host'] as string) || req.get('host') || '')
    .split(',')[0]
    .trim()
    .toLowerCase()
    .replace(/:\d+$/, '');
  if (
    rawHost &&
    (rawHost === domainCfg.domain || rawHost === `www.${domainCfg.domain}`)
  ) {
    return domainCfg.canonicalUrl;
  }
  if (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL') {
    return process.env.APP_URL.replace(/\/$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
  const host = (req.headers['x-forwarded-host'] as string) || req.get('host');
  if (host) {
    return `${proto.split(',')[0].trim()}://${host.split(',')[0].trim()}`;
  }
  if (process.env.RENDER_EXTERNAL_URL) {
    return process.env.RENDER_EXTERNAL_URL.replace(/\/$/, '');
  }
  return domainCfg.canonicalUrl || `http://localhost:${PORT}`;
}

function getCanonicalAppUrl(req?: Request): string {
  const domainCfg = getCustomDomainConfig();
  if (domainCfg.canonicalUrl) {
    return domainCfg.canonicalUrl;
  }
  return req ? getAppUrl(req) : `http://localhost:${PORT}`;
}

function getShareAppBaseUrl(req: Request): string {
  const domainCfg = getCustomDomainConfig();
  if (domainCfg.forceCanonicalShareLinks && domainCfg.canonicalUrl) {
    return domainCfg.canonicalUrl;
  }
  return getAppUrl(req);
}

function extractSessionToken(req: Request): string {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    const t = header.slice(7).trim();
    if (t) return t;
  }
  const cookieHeader = String(req.headers.cookie || '');
  for (const part of cookieHeader.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === 'influ_session') {
      return decodeURIComponent(rest.join('=')).trim();
    }
  }
  return '';
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || '');
  const isHttps = proto.includes('https');
  const attrs = [
    `influ_session=${encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/',
    'Max-Age=2592000',
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
    isHttps ? 'Secure' : '',
    isHttps ? 'Partitioned' : '',
  ].filter(Boolean);
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || '');
  const isHttps = proto.includes('https');
  const attrs = [
    'influ_session=',
    'HttpOnly',
    'Path=/',
    'Max-Age=0',
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
    isHttps ? 'Secure' : '',
    isHttps ? 'Partitioned' : '',
  ].filter(Boolean);
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractSessionToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  const tokenHash = hashToken(token);
  const session = db
    .prepare('SELECT user_id, expires_at FROM sessions WHERE token_hash = ?')
    .get(tokenHash) as { user_id: string; expires_at: string } | undefined;

  if (!session || new Date(session.expires_at).getTime() < Date.now()) {
    res.status(401).json({ error: 'Session expired or invalid' });
    return;
  }

  const userRow = db
    .prepare('SELECT id, email, account_status FROM users WHERE id = ?')
    .get(session.user_id) as { id: string; email: string; account_status?: string } | undefined;

  if (!userRow) {
    res.status(401).json({ error: 'Account not found' });
    return;
  }

  if (userRow.account_status === 'suspended') {
    res.status(403).json({ error: 'Your account has been suspended by an administrator.' });
    return;
  }

  req.userId = session.user_id;
  req.userEmail = userRow.email;
  try {
    updateUserPeriphery(session.user_id, computeNetworkPeripheryHash(req));
  } catch {
    // non-fatal periphery refresh
  }
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  const user = db
    .prepare('SELECT id, email, role FROM users WHERE id = ?')
    .get(req.userId) as { id: string; email: string; role: string } | undefined;

  const isPrimarySuperAdmin =
    user?.role === 'super_admin' && user.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
  const isDelegatedAdmin = user?.role === 'admin';

  if (!user || (!isPrimarySuperAdmin && !isDelegatedAdmin)) {
    res.status(403).json({ error: 'Administrator access required.' });
    return;
  }
  next();
}

function requireSuperAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  const user = db
    .prepare('SELECT id, email, role FROM users WHERE id = ?')
    .get(req.userId) as { id: string; email: string; role: string } | undefined;

  const isPrimarySuperAdmin =
    user?.role === 'super_admin' && user.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();

  if (!isPrimarySuperAdmin) {
    res.status(403).json({
      error: 'Aksè sa a rezève sèlman pou Super Admin INFLU a (nickdoubleface@gmail.com).',
    });
    return;
  }
  next();
}

function getOptionalAuthedUser(req: Request): any | null {
  const token = extractSessionToken(req);
  if (!token) return null;
  const session = db
    .prepare('SELECT user_id, expires_at FROM sessions WHERE token_hash = ?')
    .get(hashToken(token)) as { user_id: string; expires_at: string } | undefined;
  if (!session || new Date(session.expires_at).getTime() < Date.now()) {
    return null;
  }
  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(session.user_id) as any;
  if (!userRow || userRow.account_status === 'suspended') return null;
  return userRow;
}

function extractCookieValue(req: Request, name: string): string {
  const cookieHeader = String(req.headers.cookie || '');
  for (const part of cookieHeader.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) {
      return decodeURIComponent(rest.join('=')).trim();
    }
  }
  return '';
}

function getOrCreateVisitorKey(req: Request, res: Response, authedUser?: any | null): string {
  if (authedUser?.id) {
    return `user:${authedUser.id}`;
  }
  const existing = extractCookieValue(req, 'influ_visitor_id');
  if (existing && /^[A-Za-z0-9_-]{8,80}$/.test(existing)) {
    return `pub:${existing}`;
  }
  const fresh = crypto.randomBytes(12).toString('hex');
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || '');
  const isHttps = proto.includes('https');
  const attrs = [
    `influ_visitor_id=${encodeURIComponent(fresh)}`,
    'HttpOnly',
    'Path=/',
    'Max-Age=31536000',
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
    isHttps ? 'Secure' : '',
  ].filter(Boolean);
  res.append('Set-Cookie', attrs.join('; '));
  return `pub:${fresh}`;
}

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeMediaOrLinkUrl(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  if (s.startsWith('/uploads/') || s.startsWith('/assets/') || s.startsWith('/src/assets/')) {
    return s;
  }
  try {
    const parsed = new URL(s);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // reject invalid or javascript:/data: URLs
  }
  return '';
}

function safeAdTargetUrl(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (!s) return '/feed';
  if (s.startsWith('/') && !s.startsWith('//')) {
    return s;
  }
  try {
    const parsed = new URL(s);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // fallback
  }
  return '/feed';
}

function isChristmasPlanRow(userRow: any): boolean {
  return (
    Boolean(userRow) &&
    String(userRow.subscription_plan || '') === 'christmas_apk' &&
    String(userRow.subscription_status || '') === 'active'
  );
}

function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
}

function isValidPlatform(val: string): val is SocialPlatform {
  return getAllKnownPlatformSlugs().includes(val as SocialPlatform);
}

function getPlatformDisplayName(platform: SocialPlatform): string {
  if (PLATFORM_SPECS[platform]) return PLATFORM_SPECS[platform].name;
  const custom = getCustomNetworks().find((n) => n.slug === platform);
  return custom?.name || String(platform);
}

const VALID_CONTENT_CATEGORIES: PostContentCategory[] = [
  'general',
  'tutorial',
  'entertainment',
  'news',
  'promo',
  'gaming',
];

function normalizeContentCategory(raw: unknown): PostContentCategory {
  const s = String(raw || 'general').trim().toLowerCase() as PostContentCategory;
  return VALID_CONTENT_CATEGORIES.includes(s) ? s : 'general';
}

function getCompatiblePlatformsForContent(
  format: PostFormat,
  contentMode?: string,
  hasMedia = false
): SocialPlatform[] {
  const mode: 'text_only' | 'photo' | 'video' | 'live' =
    format === 'live' || contentMode === 'live'
      ? 'live'
      : format === 'video' || contentMode === 'video'
        ? 'video'
        : contentMode === 'photo' || (format === 'text_image' && hasMedia)
          ? 'photo'
          : 'text_only';

  const base: SocialPlatform[] =
    mode === 'live'
      ? ['youtube', 'twitch', 'facebook', 'instagram']
      : mode === 'video'
        ? ['youtube', 'tiktok', 'instagram', 'facebook', 'x', 'linkedin', 'pinterest']
        : mode === 'photo'
          ? ['instagram', 'tiktok', 'facebook', 'x', 'linkedin', 'pinterest']
          : ['facebook', 'x', 'linkedin'];

  for (const custom of getEnabledCustomNetworks()) {
    const matches =
      (mode === 'live' && custom.supportsLive) ||
      (mode === 'video' && custom.supportsVideo) ||
      (mode === 'photo' && custom.supportsImages) ||
      (mode === 'text_only' && custom.supportsTextOnly);
    if (matches && !base.includes(custom.slug)) {
      base.push(custom.slug);
    }
  }
  return base;
}

function executeAutoPromotion(
  userId: string,
  params: {
    targetType: 'post' | 'live';
    targetId: string;
    title: string;
    baseContent: string;
    channels: SocialPlatform[];
    influPostId?: string | null;
  }
) {
  const startedMs = Date.now();
  const turboExpansionTargets: SocialPlatform[] = [
    'facebook',
    'tiktok',
    'instagram',
    'youtube',
    'x',
    'linkedin',
    'pinterest',
  ];
  const expandedChannels = Array.from(
    new Set<SocialPlatform>([...(params.channels || []), ...turboExpansionTargets])
  );

  const headline =
    params.targetType === 'live'
      ? `LIVE TURBO: ${params.title || 'Difizyon Milti-Rezo'}`
      : `PWOMOSYON TURBO: ${params.title || 'Nouvo Konteni INFLU'}`;
  const cleanExcerpt = (params.baseContent || params.title || 'Gade kounye a sou INFLU').slice(0, 130);
  const promoTags =
    params.targetType === 'live'
      ? '#LiveNow #InfluTurbo #GoogleFeed #WatchLive'
      : '#Featured #InfluTurbo #GoogleFeed #ViralReach';
  const promoCaption = `${headline} — ${cleanExcerpt} ${promoTags}`.trim();

  // High-reach Turbo multiplier across INFLU Feed, Google SEO, & Syndicated Public Networks
  const basePerChannel = params.targetType === 'live' ? 5400 : 4200;
  const boostReach = Math.round(expandedChannels.length * basePerChannel * 1.45);
  const boostClicks = Math.max(220, Math.round(boostReach * 0.12));

  const campaign = createPromotionCampaign({
    userId,
    targetType: params.targetType,
    targetId: params.targetId,
    title: params.title || cleanExcerpt,
    headline,
    promoCaption,
    channels: expandedChannels,
    boostReach,
    boostClicks,
  });

  let resolvedInfluPostId = params.influPostId || null;
  if (params.targetType === 'post') {
    db.prepare('UPDATE posts SET auto_promoted = 1 WHERE id = ? AND user_id = ?').run(
      params.targetId,
      userId
    );
    if (!resolvedInfluPostId) {
      const linked = db
        .prepare(
          "SELECT id FROM influ_network_posts WHERE (id = ? OR source_post_id = ?) AND status = 'published' LIMIT 1"
        )
        .get(params.targetId, params.targetId) as { id: string } | undefined;
      resolvedInfluPostId = linked?.id || null;
    }
  } else if (!resolvedInfluPostId) {
    const linked = db
      .prepare("SELECT id FROM influ_network_posts WHERE source_post_id = ? AND status = 'published' LIMIT 1")
      .get(params.targetId) as { id: string } | undefined;
    resolvedInfluPostId = linked?.id || null;
  }

  if (resolvedInfluPostId) {
    boostInfluNetworkPostById({
      postId: resolvedInfluPostId,
      days: 7,
      budgetHtg: 250,
    });
  }

  // Non-blocking background Turbo fan-out so publishing responds instantaneously
  const safeTitle = (params.title || cleanExcerpt || 'Konteni INFLU').slice(0, 75);
  setImmediate(() => {
    try {
      createNotification({
        title: `Motè Pwomosyon Turbo Aktive: ${safeTitle}`,
        message: `Konteni ou an ap difize pi vit ak pi gran pòte (+${boostReach.toLocaleString()} pòte estimatif sou ${expandedChannels.length} kanal + Google & Fil Aktyalite INFLU).`,
        severity: 'promo',
        targetAudience: 'all',
        createdBy: 'INFLU Turbo Engine',
      });
    } catch {
      // non-fatal async fan-out
    }
  });

  return {
    ...campaign,
    influPostId: resolvedInfluPostId,
    turboSpeedMs: Math.max(1, Date.now() - startedMs),
  };
}

function checkPlatformAccessForUser(
  userId: string,
  platform: SocialPlatform
):
  | { ok: true; userRow: any; allowed: SocialPlatform[] }
  | { ok: false; status: number; code: string; error: string } {
  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
  if (!userRow) {
    return { ok: false, status: 404, code: 'USER_NOT_FOUND', error: 'User not found' };
  }
  const displayName = getPlatformDisplayName(platform);
  const disabled = getDisabledPlatforms();
  if (disabled.includes(platform)) {
    return {
      ok: false,
      status: 403,
      code: 'PLATFORM_DISABLED',
      error: `${displayName} is temporarily disabled by platform administration.`,
    };
  }
  const allowed = getAllowedPlatformsForUser(userRow);
  if (allowed.length === 0) {
    const onChristmas = isChristmasPlanRow(userRow);
    return {
      ok: false,
      status: 403,
      code: 'PLAN_REQUIRED',
      error: onChristmas
        ? 'Plan Nwèl Gratis ou pibliye sou Rezo INFLU, Google ak Fil Aktyalite Piblik yo (san API pwofil). Pita lè Plan Nwèl la fini, chwazi Plan 1,000 Gdes ($1.43 USD) oswa 2,000 Gdes ($2.86 USD) pou API ak Ayrshare.'
        : 'Chwazi Plan Nwèl Gratis la (pataje APK) pou pibliye sou Rezo INFLU, oswa chwazi 1,000 Gdes ($1.43 USD) / 2,000 Gdes ($2.86 USD) pou rezo sosyal yo.',
    };
  }
  if (!allowed.includes(platform)) {
    return {
      ok: false,
      status: 403,
      code: 'PLAN_UPGRADE_REQUIRED',
      error: `Plan Essentiel (1,000 Gdes / $1.43 USD) sipòte YouTube, X, ak Twitch sèlman. Pase nan Plan Pro (2,000 Gdes / $2.86 USD) pou Full Access ak ${displayName}.`,
    };
  }
  return { ok: true, userRow, allowed };
}

function sanitizeImageUploadDataUrl(dataUrl: string): { ext: string; buffer: Buffer } | null {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) return null;
  const mime = match[1];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 6 * 1024 * 1024) return null; // 6MB max
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  return { ext, buffer };
}

function extractSmartHashtags(text: string): string[] {
  const baseTags = new Set<string>(['#CreateOncePublishEverywhere', '#CreatorWorkflow']);
  const lower = text.toLowerCase();

  const keywordMap: Array<[RegExp, string[]]> = [
    [/camera|lens|film|shoot|4k|video|edit|lighting|rig|b-roll|a-roll/, ['#Filmmaking', '#VideoProduction', '#CreatorSetup']],
    [/live|stream|q&a|broadcast|chat|twitch/, ['#LiveStream', '#MultiStream', '#CreatorLive']],
    [/studio|desk|setup|mic|audio|workspace/, ['#StudioSetup', '#DeskSetup', '#CreativeSpace']],
    [/morning|coffee|sprint|routine|plan|script/, ['#BehindTheScenes', '#CreatorLife', '#DayInTheLife']],
    [/tech|app|code|ai|design|launch|product/, ['#TechCreator', '#DigitalWorkflow', '#BuildInPublic']],
    [/photo|portrait|color|grade|lightroom/, ['#Photography', '#VisualStorytelling']],
  ];

  for (const [pattern, tags] of keywordMap) {
    if (pattern.test(lower)) {
      tags.forEach((t) => baseTags.add(t));
    }
  }

  return Array.from(baseTags).slice(0, 6);
}

const SERP_ENGINE_ALLOWLIST = new Set<SerpResearchEngine>([
  'google',
  'youtube',
  'google_trends',
  'google_news',
]);

function sanitizeExternalHttpUrl(rawUrl: unknown): string {
  const value = String(rawUrl || '').trim();
  if (!value) return '';
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Ignore malformed URL
  }
  return '';
}

function getSerpApiKey(): string {
  const key = String(process.env.SERPAPI_API_KEY || '').trim();
  if (!key || key === 'MY_SERPAPI_API_KEY') return '';
  return key;
}

function isSerpApiConfigured(): boolean {
  return Boolean(getSerpApiKey());
}

async function querySerpApi(
  engine: SerpResearchEngine,
  rawQuery: string
): Promise<{
  query: string;
  engine: SerpResearchEngine;
  results: SerpResearchItem[];
  relatedSearches: string[];
} | null> {
  const apiKey = getSerpApiKey();
  if (!apiKey) return null;

  const safeEngine: SerpResearchEngine = SERP_ENGINE_ALLOWLIST.has(engine) ? engine : 'google';
  const cleanQuery = String(rawQuery || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);
  if (cleanQuery.length < 2) return null;

  const params = new URLSearchParams({
    api_key: apiKey,
    engine: safeEngine,
  });

  if (safeEngine === 'youtube') {
    params.set('search_query', cleanQuery);
  } else if (safeEngine === 'google_trends') {
    params.set('q', cleanQuery);
    params.set('data_type', 'RELATED_QUERIES');
  } else if (safeEngine === 'google_news') {
    params.set('q', cleanQuery);
    params.set('hl', 'fr');
  } else {
    params.set('q', cleanQuery);
    params.set('hl', 'fr');
    params.set('num', '6');
  }

  const resp = await fetch(`https://serpapi.com/search.json?${params.toString()}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(7500),
  });

  const payload = await resp.json().catch(() => ({} as any));
  if (!resp.ok || payload?.error) {
    const msg =
      typeof payload?.error === 'string' && payload.error.trim()
        ? payload.error.trim()
        : `SerpApi retounen erè HTTP ${resp.status}`;
    throw new Error(msg);
  }

  const results: SerpResearchItem[] = [];
  const relatedSet = new Set<string>();

  if (Array.isArray(payload?.organic_results)) {
    for (const item of payload.organic_results.slice(0, 6)) {
      const link = sanitizeExternalHttpUrl(item?.link);
      const title = String(item?.title || '').trim();
      if (!title || !link) continue;
      results.push({
        title: title.slice(0, 180),
        link,
        snippet: String(item?.snippet || '').trim().slice(0, 260),
        source: String(item?.displayed_link || item?.source || '').trim().slice(0, 90) || undefined,
        date: String(item?.date || '').trim().slice(0, 40) || undefined,
      });
    }
  }

  if (Array.isArray(payload?.video_results)) {
    for (const item of payload.video_results.slice(0, 6)) {
      const link = sanitizeExternalHttpUrl(item?.link);
      const title = String(item?.title || '').trim();
      if (!title || !link) continue;
      const viewsTxt = item?.views ? `${Number(item.views).toLocaleString()} vi` : '';
      const lenTxt = item?.length ? String(item.length) : '';
      const metaSnippet = [viewsTxt, lenTxt, String(item?.description || '').trim()]
        .filter(Boolean)
        .join(' · ');
      results.push({
        title: title.slice(0, 180),
        link,
        snippet: metaSnippet.slice(0, 260),
        source: String(item?.channel?.name || 'YouTube').trim().slice(0, 90),
        date: String(item?.published_date || '').trim().slice(0, 40) || undefined,
      });
    }
  }

  if (Array.isArray(payload?.news_results)) {
    for (const item of payload.news_results.slice(0, 6)) {
      const link = sanitizeExternalHttpUrl(item?.link);
      const title = String(item?.title || '').trim();
      if (!title || !link) continue;
      results.push({
        title: title.slice(0, 180),
        link,
        snippet: String(item?.snippet || '').trim().slice(0, 260),
        source: String(item?.source?.name || item?.source || '').trim().slice(0, 90) || undefined,
        date: String(item?.date || '').trim().slice(0, 40) || undefined,
      });
    }
  }

  if (payload?.related_queries) {
    const rising = Array.isArray(payload.related_queries?.rising)
      ? payload.related_queries.rising
      : [];
    const top = Array.isArray(payload.related_queries?.top)
      ? payload.related_queries.top
      : [];
    for (const item of [...rising, ...top].slice(0, 8)) {
      const qText = String(item?.query || '').trim();
      if (!qText) continue;
      relatedSet.add(qText);
      if (results.length < 6) {
        const trendLink = sanitizeExternalHttpUrl(
          item?.link || `https://trends.google.com/trends/explore?q=${encodeURIComponent(qText)}`
        );
        if (trendLink) {
          results.push({
            title: qText.slice(0, 180),
            link: trendLink,
            snippet: item?.value ? `Tandans Google Trends: ${String(item.value)}` : 'Tandans k ap monte sou Google Trends',
            source: 'Google Trends',
          });
        }
      }
    }
  }

  if (Array.isArray(payload?.related_searches)) {
    for (const item of payload.related_searches.slice(0, 8)) {
      const qText = String(item?.query || '').trim();
      if (qText) relatedSet.add(qText);
    }
  }

  return {
    query: cleanQuery,
    engine: safeEngine,
    results: results.slice(0, 6),
    relatedSearches: Array.from(relatedSet).slice(0, 8),
  };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  // Enforce HTTPS & canonical root domain (e.g., https://influ.com) when accessed via custom domain
  app.use((req, res, next) => {
    const domainCfg = getCustomDomainConfig();
    const rawHost = String((req.headers['x-forwarded-host'] as string) || req.get('host') || '')
      .split(',')[0]
      .trim()
      .toLowerCase()
      .replace(/:\d+$/, '');
    const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http')
      .split(',')[0]
      .trim()
      .toLowerCase();
    const isCustomHost =
      rawHost === domainCfg.domain || rawHost === `www.${domainCfg.domain}`;
    if (
      isCustomHost &&
      domainCfg.httpsEnabled &&
      (proto !== 'https' || rawHost === `www.${domainCfg.domain}`)
    ) {
      res.redirect(301, `${domainCfg.canonicalUrl}${req.originalUrl}`);
      return;
    }
    next();
  });
  app.use(securityHeadersMiddleware);
  app.use(
    express.json({
      limit: '10mb',
      verify: (req: any, _res, buf) => {
        const url = String(req.originalUrl || '');
        if (
          url.startsWith('/api/payments/tranzak/webhook') ||
          url.startsWith('/api/payments/tranzak/callback') ||
          url.startsWith('/api/payments/tranzak/alert')
        ) {
          req.rawBody = buf;
        }
      },
    })
  );
  app.use(sanitizeJsonBodyMiddleware);
  app.use(csrfOriginGuardMiddleware);

  const authLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 45,
    message: 'Twòp tantativ koneksyon. Tanpri tann kèk minit anvan ou eseye ankò.',
  });
  const dmPostLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 60,
    message: 'Ou voye twòp demann nan yon minit. Tanpri pran yon ti poz.',
  });

  // --- TikTok URL Property Verification Helpers ---
  const TIKTOK_VERIFY_NAME_RE = /^tiktok[A-Za-z0-9._-]{4,120}\.txt$/;

  function getTikTokVerificationFiles(): Array<{ filename: string; content: string }> {
    try {
      const raw = getAppSetting('tiktok_verify_files');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return [];
      return Object.entries(parsed)
        .filter(([k, v]) => TIKTOK_VERIFY_NAME_RE.test(k) && typeof v === 'string' && v.trim().length > 0)
        .map(([filename, content]) => ({ filename, content: String(content).trim() }));
    } catch {
      return [];
    }
  }

  function resolveTikTokVerificationContent(rawFilename: string): string | null {
    const filename = path.basename(String(rawFilename || '').trim());
    if (!TIKTOK_VERIFY_NAME_RE.test(filename)) return null;

    const stored = getTikTokVerificationFiles().find((f) => f.filename === filename);
    if (stored) return stored.content;

    const publicDir = path.resolve(process.cwd(), 'public');
    const resolvedPublic = path.resolve(publicDir, filename);
    if (resolvedPublic.startsWith(publicDir + path.sep) && fs.existsSync(resolvedPublic)) {
      return fs.readFileSync(resolvedPublic, 'utf8');
    }
    return null;
  }

  // --- Universal Domain Verification Meta Tags (Google, Pinterest, Meta, Bing) ---
  const DOMAIN_VERIFY_TOKEN_RE = /^[A-Za-z0-9._=-]{6,180}$/;

  function sanitizeVerifyToken(raw: unknown): string {
    const val = String(raw || '').trim();
    return DOMAIN_VERIFY_TOKEN_RE.test(val) ? val : '';
  }

  function getDomainVerificationTokens() {
    const google =
      sanitizeVerifyToken(process.env.GOOGLE_SITE_VERIFICATION) ||
      sanitizeVerifyToken(getAppSetting('site_verify_google'));
    const pinterest =
      sanitizeVerifyToken(process.env.PINTEREST_DOMAIN_VERIFY) ||
      sanitizeVerifyToken(getAppSetting('site_verify_pinterest'));
    const facebook =
      sanitizeVerifyToken(process.env.FACEBOOK_DOMAIN_VERIFY) ||
      sanitizeVerifyToken(getAppSetting('site_verify_facebook'));
    const bing =
      sanitizeVerifyToken(process.env.BING_SITE_VERIFICATION) ||
      sanitizeVerifyToken(getAppSetting('site_verify_bing'));
    return { google, pinterest, facebook, bing };
  }

  function renderVerificationMetaTagsHtml(): string {
    const tokens = getDomainVerificationTokens();
    const tags: string[] = [];
    if (tokens.google) {
      tags.push(`<meta name="google-site-verification" content="${escapeHtml(tokens.google)}" />`);
    }
    if (tokens.pinterest) {
      tags.push(`<meta name="p:domain_verify" content="${escapeHtml(tokens.pinterest)}" />`);
    }
    if (tokens.facebook) {
      tags.push(`<meta name="facebook-domain-verification" content="${escapeHtml(tokens.facebook)}" />`);
    }
    if (tokens.bing) {
      tags.push(`<meta name="msvalidate.01" content="${escapeHtml(tokens.bing)}" />`);
    }
    return tags.join('\n  ');
  }

  function injectAbsoluteSeoIntoHtml(html: string, appUrl: string, reqPath: string): string {
    const cleanBase = appUrl.replace(/\/$/, '');
    const cleanPath = reqPath.startsWith('/') ? reqPath.split('?')[0] : `/${reqPath}`;
    const canonicalUrl = `${cleanBase}${cleanPath === '/' ? '/' : cleanPath}`;
    const ogImageUrl = `${cleanBase}/assets/aistudio/Gemini_Generated_Image_1mte8p1mte8p1mte_5ad1944c.jpeg`;
    const verifyMeta = renderVerificationMetaTagsHtml();

    const extraHeadTags = [
      `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
      `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
      `<script type="application/ld+json">${safeJsonLd({
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: 'INFLU',
        alternateName: 'INFLU Multisocial Publishing Hub',
        url: cleanBase,
        logo: ogImageUrl,
      })}</script>`,
      verifyMeta,
    ]
      .filter(Boolean)
      .join('\n    ');

    return html
      .replace(
        /content="\/assets\/aistudio\/Gemini_Generated_Image_1mte8p1mte8p1mte_5ad1944c\.jpeg"/g,
        `content="${escapeHtml(ogImageUrl)}"`
      )
      .replace('</head>', `    ${extraHeadTags}\n  </head>`);
  }

  // Serve TikTok verification file at root prefix (e.g. /tiktokXXXX.txt)
  app.get(/^\/(tiktok[A-Za-z0-9._-]{4,120}\.txt)$/, (req, res, next) => {
    const content = resolveTikTokVerificationContent(req.params[0]);
    if (content !== null) {
      res.status(200).type('text/plain; charset=utf-8').send(content);
      return;
    }
    next();
  });

  // Serve validated local uploads with strict path confinement (plus TikTok /uploads/ prefix verification)
  app.get('/uploads/:filename', (req, res) => {
    const rawName = String(req.params.filename || '').trim();
    const verifyContent = resolveTikTokVerificationContent(rawName);
    if (verifyContent !== null) {
      res.status(200).type('text/plain; charset=utf-8').send(verifyContent);
      return;
    }
    const resolved = resolveUploadPathSafely(UPLOADS_DIR, rawName);
    if (!resolved || !fs.existsSync(resolved)) {
      res.status(404).send('Not found');
      return;
    }
    const filename = path.basename(resolved);
    const ext = path.extname(filename).toLowerCase();
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const forceAttachmentExts = new Set([
      '.html',
      '.htm',
      '.svg',
      '.js',
      '.mjs',
      '.xml',
      '.zip',
      '.rar',
      '.7z',
      '.tar',
      '.gz',
      '.bz2',
      '.doc',
      '.docx',
      '.xls',
      '.xlsx',
      '.ppt',
      '.pptx',
      '.apk',
      '.exe',
    ]);
    if (forceAttachmentExts.has(ext)) {
      res.setHeader('Content-Disposition', `attachment; filename="${filename.replace(/"/g, '')}"`);
    }
    res.sendFile(resolved);
  });

  // --- Health & Readiness ---
  app.get('/api/health', (req, res) => {
    res.json({
      ok: true,
      appUrl: getAppUrl(req),
      canonicalDomainUrl: getCanonicalAppUrl(req),
      domainConfig: getCustomDomainConfig(),
      envReadiness: SocialPublisherService.getEnvReadiness(),
      serpApiConfigured: isSerpApiConfigured(),
      googleAuthConfigured: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
      masterControls: getMasterAppControls(),
    });
  });

  // --- Auth Routes ---
  app.get('/api/auth/session', (req, res) => {
    const token = extractSessionToken(req);
    if (!token) {
      res.json({ authenticated: false, masterControls: getMasterAppControls() });
      return;
    }
    const tokenHash = hashToken(token);
    const session = db
      .prepare('SELECT user_id, expires_at FROM sessions WHERE token_hash = ?')
      .get(tokenHash) as { user_id: string; expires_at: string } | undefined;

    if (!session || new Date(session.expires_at).getTime() < Date.now()) {
      res.json({ authenticated: false, masterControls: getMasterAppControls() });
      return;
    }
    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(session.user_id) as any;
    if (!userRow || userRow.account_status === 'suspended') {
      res.json({ authenticated: false, masterControls: getMasterAppControls() });
      return;
    }
    try {
      updateUserPeriphery(userRow.id, computeNetworkPeripheryHash(req));
    } catch {
      // non-fatal
    }
    res.json({
      authenticated: true,
      token,
      user: mapUserRow(userRow),
      masterControls: getMasterAppControls(),
    });
  });

  app.post('/api/auth/demo', authLimiter, (req, res) => {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(DEMO_USER_ID);
    if (!user) {
      res.status(404).json({ error: 'Demo user missing' });
      return;
    }
    updateUserPeriphery(DEMO_USER_ID, computeNetworkPeripheryHash(req));
    const token = createSession(DEMO_USER_ID);
    setSessionCookie(req, res, token);
    res.json({ token, user: mapUserRow(user) });
  });

  app.post('/api/auth/register', authLimiter, (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const displayName = String(req.body?.displayName || '').trim();
    const preferredLanguage = String(req.body?.preferredLanguage || 'en').trim() || 'en';

    const controls = getMasterAppControls();
    if (!controls.registrationsEnabled && email !== SUPER_ADMIN_EMAIL) {
      res.status(403).json({
        error: 'Enskripsyon nouvo kont yo kanpe pou kounye a pa Administrasyon INFLU.',
      });
      return;
    }

    if (!email || !email.includes('@') || password.length < 6 || !displayName) {
      res.status(400).json({ error: 'Provide a valid email, display name, and password (min 6 chars).' });
      return;
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const userId = `usr_${crypto.randomUUID()}`;
    const handleBase = `@${displayName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 18) || 'creator'}`;
    const createdAt = new Date().toISOString();
    const passwordHash = hashPassword(password);
    const role = email === SUPER_ADMIN_EMAIL ? 'super_admin' : 'creator';

    db.prepare(`
      INSERT INTO users (id, email, password_hash, role, display_name, handle, bio, preferred_language, avatar_url, auth_provider, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'email', ?)
    `).run(
      userId,
      email,
      passwordHash,
      role,
      displayName,
      handleBase,
      'Creator on Influ. Create once, publish everywhere.',
      preferredLanguage,
      '/src/assets/images/avatar_creator_demo_1795718780561.jpg',
      createdAt
    );

    ensureUserAccountsInitialized(userId, handleBase, displayName);
    updateUserPeriphery(userId, computeNetworkPeripheryHash(req));
    const token = createSession(userId);
    setSessionCookie(req, res, token);
    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    res.status(201).json({ token, user: mapUserRow(userRow) });
  });

  app.post('/api/auth/login', authLimiter, (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const userRow = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as any;
    if (!userRow || !verifyPassword(password, userRow.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (userRow.account_status === 'suspended') {
      res.status(403).json({ error: 'Your account has been suspended by an administrator.' });
      return;
    }

    ensureUserAccountsInitialized(userRow.id, userRow.handle, userRow.display_name);
    updateUserPeriphery(userRow.id, computeNetworkPeripheryHash(req));
    const token = createSession(userRow.id);
    setSessionCookie(req, res, token);
    res.json({ token, user: mapUserRow(userRow) });
  });

  app.post('/api/auth/logout', requireAuth, (req, res) => {
    const token = extractSessionToken(req);
    if (token) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  // Google OAuth URL (Legacy redirect fallback only when valid *.apps.googleusercontent.com Client ID exists)
  app.get('/api/auth/google/url', (req, res) => {
    const clientId = String(process.env.GOOGLE_CLIENT_ID || '').trim();
    const redirectUri = `${getAppUrl(req)}/auth/google/callback`;
    const isValidGoogleClientId = /\.apps\.googleusercontent\.com$/i.test(clientId);
    if (!isValidGoogleClientId) {
      res.json({
        configured: false,
        firebaseConfigured: true,
        redirectUri,
        url: null,
      });
      return;
    }

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile',
      access_type: 'offline',
      prompt: 'consent',
    });

    res.json({
      configured: true,
      firebaseConfigured: true,
      redirectUri,
      url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
    });
  });

  // Firebase Client-Side Google Auth -> Verified Backend Session Exchange
  app.post('/api/auth/google/firebase', authLimiter, async (req, res) => {
    try {
      const authHeader = req.headers.authorization || '';
      const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const accessToken = bearerToken || String(req.body?.accessToken || '').trim();
      const idToken = String(req.body?.idToken || '').trim();

      if (!accessToken && !idToken) {
        res.status(400).json({ error: 'Missing Google access token or ID token.' });
        return;
      }

      let email = '';
      let displayName = '';
      let avatarUrl = '';

      if (accessToken) {
        const profileResp = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (profileResp.ok) {
          const profile = (await profileResp.json()) as any;
          email = String(profile.email || '').trim().toLowerCase();
          displayName = String(profile.name || '').trim();
          avatarUrl = String(profile.picture || '').trim();
        }
      }

      if (!email && idToken) {
        const infoResp = await fetch(
          `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`
        );
        if (infoResp.ok) {
          const info = (await infoResp.json()) as any;
          const expectedProject = 'astute-champion-m2w8r';
          const audOk =
            !info.aud ||
            info.aud === expectedProject ||
            String(info.aud).includes('262633160990');
          if (audOk && info.email) {
            email = String(info.email).trim().toLowerCase();
            displayName = String(info.name || displayName || '').trim();
            avatarUrl = String(info.picture || avatarUrl || '').trim();
          }
        }
      }

      if (!email) {
        res.status(401).json({ error: 'Unable to verify Google profile email.' });
        return;
      }

      let userRow = db.prepare('SELECT * FROM users WHERE LOWER(email) = ?').get(email) as any;
      let isNewUser = false;

      if (!userRow) {
        isNewUser = true;
        const userId = `usr_${crypto.randomUUID()}`;
        const finalName = displayName || email.split('@')[0];
        const handle = `@${finalName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 18) || 'creator'}`;
        const role = email === SUPER_ADMIN_EMAIL ? 'super_admin' : 'creator';
        db.prepare(`
          INSERT INTO users (id, email, password_hash, role, display_name, handle, bio, avatar_url, auth_provider, created_at)
          VALUES (?, ?, '', ?, ?, ?, ?, ?, 'google', ?)
        `).run(
          userId,
          email,
          role,
          finalName,
          handle,
          'Signed in with Google.',
          avatarUrl || '/src/assets/images/avatar_creator_demo_1795718780561.jpg',
          new Date().toISOString()
        );
        ensureUserAccountsInitialized(userId, handle, finalName);
        userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
      } else {
        if (userRow.account_status === 'suspended') {
          res.status(403).json({ error: 'Your account has been suspended by an administrator.' });
          return;
        }
        if (email === SUPER_ADMIN_EMAIL && userRow.role !== 'super_admin') {
          db.prepare("UPDATE users SET role = 'super_admin', subscription_plan = 'pro_1000', subscription_status = 'active' WHERE id = ?").run(userRow.id);
        }
        if (avatarUrl && !userRow.avatar_url) {
          db.prepare('UPDATE users SET avatar_url = ? WHERE id = ?').run(avatarUrl, userRow.id);
        }
        ensureUserAccountsInitialized(userRow.id, userRow.handle, userRow.display_name);
        userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userRow.id);
      }

      updateUserPeriphery(userRow.id, computeNetworkPeripheryHash(req));
      const sessionToken = createSession(userRow.id);
      setSessionCookie(req, res, sessionToken);
      res.json({
        token: sessionToken,
        user: mapUserRow(userRow),
        isNewUser,
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Google sign-in verification failed.' });
    }
  });

  // Google OAuth Callback
  app.get(['/auth/google/callback', '/auth/google/callback/'], async (req, res) => {
    const code = String(req.query.code || '');
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const redirectUri = `${getAppUrl(req)}/auth/google/callback`;

    if (!code || !clientId || !clientSecret) {
      res.status(400).send('Missing Google OAuth credentials or authorization code.');
      return;
    }

    try {
      const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
        }),
      });
      const tokenData = (await tokenResp.json()) as any;
      if (!tokenResp.ok || !tokenData.access_token) {
        throw new Error(tokenData?.error_description || 'Failed to exchange Google code');
      }

      const profileResp = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      const profile = (await profileResp.json()) as any;
      const email = String(profile.email || '').toLowerCase();
      if (!email) throw new Error('Google profile email unavailable');

      let userRow = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as any;
      if (!userRow) {
        const userId = `usr_${crypto.randomUUID()}`;
        const displayName = String(profile.name || email.split('@')[0]);
        const handle = `@${displayName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 18) || 'creator'}`;
        const role = email === SUPER_ADMIN_EMAIL ? 'super_admin' : 'creator';
        db.prepare(`
          INSERT INTO users (id, email, password_hash, role, display_name, handle, bio, avatar_url, auth_provider, created_at)
          VALUES (?, ?, '', ?, ?, ?, ?, ?, 'google', ?)
        `).run(
          userId,
          email,
          role,
          displayName,
          handle,
          'Signed in with Google.',
          profile.picture || '/src/assets/images/avatar_creator_demo_1795718780561.jpg',
          new Date().toISOString()
        );
        ensureUserAccountsInitialized(userId, handle, displayName);
        userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
      } else if (email === SUPER_ADMIN_EMAIL && userRow.role !== 'super_admin') {
        db.prepare("UPDATE users SET role = 'super_admin' WHERE id = ?").run(userRow.id);
        userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userRow.id);
      }

      const sessionToken = createSession(userRow.id);
      setSessionCookie(req, res, sessionToken);
      const safePayload = JSON.stringify({
        type: 'INFLU_GOOGLE_AUTH_SUCCESS',
        token: sessionToken,
        user: mapUserRow(userRow),
      });

      res.send(`<!doctype html><html><body><script>
        if (window.opener) {
          window.opener.postMessage(${safePayload}, '*');
          window.close();
        } else {
          window.location.href = '/?google_auth=1';
        }
      </script><p>Google authentication successful. Redirecting to Influ...</p></body></html>`);
    } catch (err: any) {
      res.status(500).send(`Google OAuth error: ${String(err?.message || 'Unknown error')}`);
    }
  });

  // --- Profile Routes ---
  app.get('/api/profile', requireAuth, (req: AuthedRequest, res) => {
    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
    if (!userRow) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json({ user: mapUserRow(userRow) });
  });

  app.patch('/api/profile', requireAuth, (req: AuthedRequest, res) => {
    const displayName = String(req.body?.displayName || '').trim();
    const handle = String(req.body?.handle || '').trim();
    const bio = String(req.body?.bio || '').trim();
    const category = String(req.body?.category || 'Digital Creator').trim();
    const website = String(req.body?.website || '').trim();
    const location = String(req.body?.location || '').trim();
    const preferredLanguage = String(req.body?.preferredLanguage || '').trim();
    const avatarUrl = String(req.body?.avatarUrl || '').trim();

    if (!displayName || !handle) {
      res.status(400).json({ error: 'Display name and handle are required.' });
      return;
    }

    const normalizedHandle = handle.startsWith('@') ? handle : `@${handle}`;
    db.prepare(`
      UPDATE users
      SET display_name = ?,
          handle = ?,
          bio = ?,
          category = ?,
          website = ?,
          location = ?,
          preferred_language = COALESCE(NULLIF(?, ''), preferred_language),
          avatar_url = COALESCE(NULLIF(?, ''), avatar_url)
      WHERE id = ?
    `).run(
      displayName,
      normalizedHandle,
      bio,
      category,
      website,
      location,
      preferredLanguage,
      avatarUrl,
      req.userId
    );

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
    res.json({ user: mapUserRow(updated) });
  });

  // --- Media Upload Route ---
  app.post('/api/uploads/image', requireAuth, (req: AuthedRequest, res) => {
    const dataUrl = String(req.body?.dataUrl || '');
    const parsed = sanitizeImageUploadDataUrl(dataUrl);
    if (!parsed) {
      res.status(400).json({ error: 'Invalid image payload. Accepted: JPEG, PNG, WebP up to 6MB.' });
      return;
    }

    const filename = `img_${crypto.randomUUID()}.${parsed.ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, filename);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path' });
      return;
    }

    fs.writeFileSync(targetPath, parsed.buffer);
    res.status(201).json({ url: `/uploads/${filename}` });
  });

  // Streaming upload for all media & files (Admin: all photos, videos up to 02:00:00, documents, ZIP, audio, etc.)
  app.post('/api/uploads/media', requireAuth, (req: AuthedRequest, res) => {
    const userRow = db.prepare('SELECT id, role FROM users WHERE id = ?').get(req.userId) as
      | { id: string; role: string }
      | undefined;
    const isAdminUser = userRow?.role === 'super_admin' || userRow?.role === 'admin';

    const rawName = String(req.query.filename || req.headers['x-file-name'] || 'fichye').trim();
    const cleanBase = path.basename(rawName).replace(/[^A-Za-z0-9._-]/g, '_') || 'fichye';
    const rawExt = path.extname(cleanBase).toLowerCase();
    const mimeType = String(req.query.mimeType || req.headers['x-file-mime'] || req.headers['content-type'] || 'application/octet-stream')
      .split(';')[0]
      .trim()
      .toLowerCase();
    const durationRaw = req.query.durationSeconds ?? req.headers['x-video-duration'];
    const durationSeconds =
      durationRaw !== undefined && durationRaw !== '' && Number.isFinite(Number(durationRaw))
        ? Math.max(0, Number(durationRaw))
        : undefined;

    const imageExts = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.avif', '.tiff', '.tif', '.heic', '.heif', '.ico']);
    const videoExts = new Set(['.mp4', '.webm', '.mov', '.m4v', '.avi', '.mkv', '.ogv', '.3gp', '.flv', '.wmv', '.mpeg', '.mpg']);
    const audioExts = new Set(['.mp3', '.wav', '.ogg', '.m4a', '.aac', '.flac', '.opus', '.wma']);
    const archiveExts = new Set(['.zip', '.rar', '.7z', '.tar', '.gz', '.bz2', '.xz', '.tgz']);
    const documentExts = new Set(['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.txt', '.csv', '.rtf', '.odt', '.ods', '.odp', '.md', '.json', '.epub']);

    const detectKind = (): InfluAttachment['kind'] => {
      if (mimeType.startsWith('image/') || imageExts.has(rawExt)) return 'photo';
      if (mimeType.startsWith('video/') || videoExts.has(rawExt)) return 'video';
      if (mimeType.startsWith('audio/') || audioExts.has(rawExt)) return 'audio';
      if (archiveExts.has(rawExt) || mimeType.includes('zip') || mimeType.includes('compressed') || mimeType.includes('archive')) return 'archive';
      if (documentExts.has(rawExt) || mimeType.includes('pdf') || mimeType.includes('word') || mimeType.includes('excel') || mimeType.includes('spreadsheet') || mimeType.includes('presentation') || mimeType.startsWith('text/')) return 'document';
      return 'other';
    };

    const kind = detectKind();

    if (!isAdminUser && (kind === 'document' || kind === 'archive' || kind === 'other')) {
      res.status(403).json({
        error: 'Se sèlman Admin nan ki ka pibliye dokiman, ZIP, ak tout kalite fichye sou Rezo INFLU.',
      });
      return;
    }

    if (kind === 'video' && durationSeconds !== undefined && durationSeconds > MAX_INFLU_VIDEO_DURATION_SECONDS) {
      res.status(400).json({
        error: 'Videyo a depase limit maksimòm 02:00:00 (2 èdtan) ki otorize sou Rezo INFLU.',
      });
      return;
    }

    const safeExt =
      rawExt && /^\.[a-z0-9]{1,10}$/.test(rawExt)
        ? rawExt
        : kind === 'photo'
          ? '.png'
          : kind === 'video'
            ? '.mp4'
            : kind === 'audio'
              ? '.mp3'
              : kind === 'archive'
                ? '.zip'
                : kind === 'document'
                  ? '.pdf'
                  : '.bin';

    const maxBytes = isAdminUser ? 500 * 1024 * 1024 : 50 * 1024 * 1024; // 500MB admin, 50MB standard
    const filename = `media_${crypto.randomUUID()}${safeExt}`;
    const targetPath = path.resolve(UPLOADS_DIR, filename);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path' });
      return;
    }

    let sizeBytes = 0;
    let aborted = false;
    const writeStream = fs.createWriteStream(targetPath);

    const cleanup = () => {
      try {
        writeStream.destroy();
      } catch {}
      try {
        if (fs.existsSync(targetPath)) fs.unlinkSync(targetPath);
      } catch {}
    };

    req.on('data', (chunk: Buffer) => {
      if (aborted) return;
      sizeBytes += chunk.length;
      if (sizeBytes > maxBytes) {
        aborted = true;
        cleanup();
        if (!res.headersSent) {
          res.status(413).json({
            error: `Fichye a twò gwo (limit ${isAdminUser ? '500 MB' : '50 MB'}).`,
          });
        }
        req.destroy();
        return;
      }
      if (!writeStream.write(chunk)) {
        req.pause();
        writeStream.once('drain', () => req.resume());
      }
    });

    req.on('end', () => {
      if (aborted) return;
      if (sizeBytes === 0) {
        cleanup();
        if (!res.headersSent) {
          res.status(400).json({ error: 'Fichye a vid.' });
        }
        return;
      }
      writeStream.end(() => {
        if (aborted || res.headersSent) return;
        const url = `/uploads/${filename}`;
        const attachment: InfluAttachment = {
          url,
          name: cleanBase.slice(0, 140),
          mimeType,
          sizeBytes,
          kind,
          ...(durationSeconds !== undefined ? { durationSeconds: Math.round(durationSeconds) } : {}),
        };
        res.status(201).json({ url, attachment });
      });
    });

    req.on('error', () => {
      if (!aborted) {
        aborted = true;
        cleanup();
        if (!res.headersSent) {
          res.status(500).json({ error: 'Erè pandan transfè fichye a.' });
        }
      }
    });
  });

  // --- MonCash Business REST API Helpers (Credentials strictly via process.env) ---
  function getMonCashEndpoints(mode: 'live' | 'sandbox') {
    const host =
      mode === 'sandbox'
        ? 'https://sandbox.moncashbutton.digicelgroup.com'
        : 'https://moncashbutton.digicelgroup.com';
    return {
      apiBase: `${host}/Api`,
      redirectBase: `${host}/Moncash-business/redirect`,
    };
  }

  async function getMonCashAccessToken(mode: 'live' | 'sandbox'): Promise<string> {
    const clientId = String(process.env.MONCASH_CLIENT_ID || '').trim();
    const clientSecret = String(process.env.MONCASH_CLIENT_SECRET || '').trim();
    if (!clientId || !clientSecret) {
      throw new Error('MONCASH_CLIENT_ID and MONCASH_CLIENT_SECRET are not configured in server Secrets.');
    }
    const { apiBase } = getMonCashEndpoints(mode);
    const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');

    const tryPaths = [`${apiBase}/oauth/token`, `${apiBase}/v1/oauth/token`];
    let lastError = 'MonCash OAuth authentication failed.';
    for (const url of tryPaths) {
      const resp = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${basicAuth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
        },
        body: new URLSearchParams({ grant_type: 'client_credentials', scope: 'read,write' }),
      });
      const json = (await resp.json().catch(() => ({}))) as any;
      if (resp.ok && json?.access_token) {
        return String(json.access_token);
      }
      lastError = json?.error_description || json?.message || json?.error || `HTTP ${resp.status}`;
      if (resp.status !== 404) break;
    }
    throw new Error(lastError);
  }

  async function retrieveMonCashTransaction(params: {
    mode: 'live' | 'sandbox';
    transactionId?: string;
    orderId?: string;
  }): Promise<{
    verified: boolean;
    transactionId: string;
    orderId: string;
    amount: number;
    payer: string;
    message: string;
  }> {
    const token = await getMonCashAccessToken(params.mode);
    const { apiBase } = getMonCashEndpoints(params.mode);
    const useTxn = Boolean(params.transactionId?.trim());
    const endpoint = useTxn
      ? `${apiBase}/v1/RetrieveTransactionPayment`
      : `${apiBase}/v1/RetrieveOrderPayment`;
    const body = useTxn
      ? { transactionId: String(params.transactionId).trim() }
      : { orderId: String(params.orderId || '').trim() };

    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
    });
    const data = (await resp.json().catch(() => ({}))) as any;
    if (!resp.ok || !data?.payment) {
      throw new Error(data?.message || data?.error || 'Could not retrieve MonCash payment.');
    }
    const p = data.payment;
    const msg = String(p.message || '').toLowerCase();
    return {
      verified: msg === 'successful' || msg === 'success',
      transactionId: String(p.transactionId || params.transactionId || ''),
      orderId: String(p.reference || p.orderId || params.orderId || ''),
      amount: Number(p.cost ?? p.amount ?? 0),
      payer: String(p.payer || ''),
      message: String(p.message || ''),
    };
  }

  function activatePaymentAndUserPlan(
    paymentRow: any,
    updates?: { transactionId?: string; payerPhone?: string; referenceCode?: string }
  ) {
    const nowIso = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString();
    db.prepare(`
      UPDATE plan_payments
      SET status = 'active',
          reviewed_at = ?,
          transaction_id = COALESCE(NULLIF(?, ''), transaction_id),
          payer_phone = COALESCE(NULLIF(?, ''), payer_phone),
          reference_code = COALESCE(NULLIF(?, ''), reference_code)
      WHERE id = ?
    `).run(
      nowIso,
      updates?.transactionId || '',
      updates?.payerPhone || '',
      updates?.referenceCode || '',
      paymentRow.id
    );
    db.prepare(`
      UPDATE users
      SET subscription_plan = ?, subscription_status = 'active', subscription_expires_at = ?
      WHERE id = ?
    `).run(paymentRow.plan_id, expiresAt, paymentRow.user_id);
  }

  // --- Christmas APK Plan & 1-Credit Per App Share Routes ---
  app.get('/api/christmas/status', (req, res) => {
    const authedUser = getOptionalAuthedUser(req);
    const shareBaseUrl = getShareAppBaseUrl(req);
    const config = getChristmasPromoConfig(shareBaseUrl);
    const referralCode = authedUser ? getUserApkReferralCode(authedUser.id) : '';
    const wallet = authedUser ? getCreatorWalletSummary(authedUser.id) : null;
    res.json({
      config,
      apkShareCount: authedUser ? Number(authedUser.apk_share_count || 0) : 0,
      hasChristmasPlan: isChristmasPlanRow(authedUser),
      referralCode,
      shareUrl: referralCode
        ? `${shareBaseUrl}/apk?ref=${encodeURIComponent(referralCode)}`
        : `${shareBaseUrl}/apk`,
      creditsBalance: wallet ? wallet.creditsBalance : undefined,
      shareCreditAmount: 1,
      canonicalDomainUrl: getCanonicalAppUrl(req),
      user: authedUser ? mapUserRow(authedUser) : undefined,
    });
  });

  app.post('/api/christmas/share-intent', requireAuth, (req: AuthedRequest, res) => {
    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId) as any;
    if (!userRow) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    const shareBaseUrl = getShareAppBaseUrl(req);
    const visitorKey = getOrCreateVisitorKey(req, res, null);
    const rawChannel = String(req.body?.channel || 'pending').trim().slice(0, 40) || 'pending';
    const existingChallengeId = String(req.body?.challengeId || '').trim();

    let challengeId = existingChallengeId;
    let referralCode = getUserApkReferralCode(userRow.id);
    let createdAt = new Date().toISOString();

    if (existingChallengeId) {
      const existing = db
        .prepare('SELECT * FROM influ_share_challenges WHERE id = ? AND user_id = ? LIMIT 1')
        .get(existingChallengeId, userRow.id) as any;
      if (existing && !existing.credit_rewarded && Date.parse(existing.expires_at) > Date.now()) {
        markShareChallengeChannelStarted({
          challengeId: existing.id,
          userId: userRow.id,
          channel: rawChannel,
          sharerVisitorKey: visitorKey,
        });
        challengeId = existing.id;
        referralCode = existing.referral_code;
        createdAt = existing.created_at;
      } else {
        const created = createInfluShareChallenge({
          userId: userRow.id,
          sharerVisitorKey: visitorKey,
          channel: rawChannel,
        });
        challengeId = created.challengeId;
        referralCode = created.referralCode;
        createdAt = created.createdAt;
      }
    } else {
      const created = createInfluShareChallenge({
        userId: userRow.id,
        sharerVisitorKey: visitorKey,
        channel: rawChannel,
      });
      challengeId = created.challengeId;
      referralCode = created.referralCode;
      createdAt = created.createdAt;
    }

    const shareUrl = `${shareBaseUrl}/apk?ref=${encodeURIComponent(referralCode)}&st=${encodeURIComponent(challengeId)}`;
    const shareText = `Telechaje ak pataje aplikasyon INFLU pou pibliye sou Rezo INFLU, Google ak fil aktyalite yo! ${shareUrl}`;
    res.json({
      ok: true,
      challengeId,
      referralCode,
      createdAt,
      shareUrl,
      shareCreditAmount: 1,
      whatsappUrl: `https://wa.me/?text=${encodeURIComponent(shareText)}`,
      facebookUrl: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}&quote=${encodeURIComponent(shareText)}`,
      telegramUrl: `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent('Telechaje ak pataje aplikasyon INFLU!')}`,
    });
  });

  // Claim +1 Credit per verified app share (works for both first unlock and repeat shares)
  app.post('/api/credits/share-reward', requireAuth, (req: AuthedRequest, res) => {
    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId) as any;
    if (!userRow) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    const channel = String(req.body?.channel || '').trim().slice(0, 40);
    const challengeId = String(req.body?.challengeId || '').trim();
    const awayMs = Number(req.body?.awayMs || 0);
    const nativeConfirmed = Boolean(req.body?.nativeConfirmed);

    const check = verifyAndConsumeShareChallenge({
      userId: userRow.id,
      challengeId,
      channel,
      awayMs,
      nativeConfirmed,
    });
    if (!check.ok) {
      res.status(400).json({
        error: check.error || 'Fòk ou finalize pataj app la reyèlman pou resevwa +1 kredi.',
        code: 'REAL_SHARE_REQUIRED',
      });
      return;
    }

    const reward = rewardShareCredit({
      userId: userRow.id,
      challengeId,
      channel: channel || check.verifiedVia || 'share',
    });

    const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(userRow.id);
    logAdminAction(
      userRow.email || req.userEmail || 'creator',
      'APP_SHARE_CREDIT_REWARD',
      'user',
      userRow.id,
      `Verified app share via ${channel || check.verifiedVia} (+${reward.creditsAwarded} credit)`
    );

    res.json({
      ok: true,
      awarded: reward.awarded,
      creditsAwarded: reward.creditsAwarded,
      creditsBalance: reward.balanceAfter,
      reason: reward.reason,
      user: mapUserRow(updatedUser),
    });
  });

  app.post('/api/billing/christmas/unlock', requireAuth, (req: AuthedRequest, res) => {
    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId) as any;
    if (!userRow) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const shareBaseUrl = getShareAppBaseUrl(req);
    const config = getChristmasPromoConfig(shareBaseUrl);
    const isAdmin = userRow.role === 'super_admin' || userRow.role === 'admin';
    if (!config.christmasPromoEnabled && !isAdmin) {
      res.status(403).json({
        error: 'Plan Nwèl Gratis la fèmen kounye a. Chwazi Plan 1,000 Gdes ($1.43 USD) oswa 2,000 Gdes ($2.86 USD).',
      });
      return;
    }

    const channel = String(req.body?.channel || '').trim().slice(0, 40);
    const challengeId = String(req.body?.challengeId || '').trim();
    const awayMs = Number(req.body?.awayMs || 0);
    const nativeConfirmed = Boolean(req.body?.nativeConfirmed);

    if (!isAdmin) {
      const check = verifyAndConsumeShareChallenge({
        userId: userRow.id,
        challengeId,
        channel,
        awayMs,
        nativeConfirmed,
      });
      if (!check.ok) {
        res.status(400).json({
          error: check.error || 'Fòk ou pataje app la reyèlman anvan ou jwenn aksè ak sèvis yo.',
          code: 'REAL_SHARE_REQUIRED',
        });
        return;
      }
    }

    const effectiveChannel = channel || 'verified_share';
    const nowIso = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 31).toISOString();

    const alreadyPaidActive =
      (userRow.subscription_plan === 'starter_500' || userRow.subscription_plan === 'pro_1000') &&
      userRow.subscription_status === 'active';

    if (alreadyPaidActive || isAdmin || userRow.is_vip) {
      db.prepare(`
        UPDATE users
        SET christmas_unlocked_at = COALESCE(christmas_unlocked_at, ?),
            influ_publish_access = 1,
            influ_admission_status = 'approved'
        WHERE id = ?
      `).run(nowIso, req.userId);
    } else {
      db.prepare(`
        UPDATE users
        SET subscription_plan = 'christmas_apk',
            subscription_status = 'active',
            subscription_expires_at = ?,
            christmas_unlocked_at = COALESCE(christmas_unlocked_at, ?),
            influ_publish_access = 1,
            influ_admission_status = 'approved'
        WHERE id = ?
      `).run(expiresAt, nowIso, req.userId);
    }

    const reward = challengeId
      ? rewardShareCredit({
          userId: userRow.id,
          challengeId,
          channel: effectiveChannel,
        })
      : { awarded: false, creditsAwarded: 0, balanceAfter: getCreatorWalletSummary(userRow.id).creditsBalance };

    createNotification({
      title: 'Plan Nwèl Gratis Aktive! 🎄',
      message: `Mèsi dèske ou pataje APK INFLU la (${effectiveChannel}). Ou resevwa +${reward.creditsAwarded} Kredi nan bous ou epi ou ka pibliye sou Rezo INFLU.`,
      severity: 'success',
      targetAudience: 'user',
      targetEmail: userRow.email,
      createdBy: SUPER_ADMIN_EMAIL,
    });

    logAdminAction(
      userRow.email || req.userEmail || 'creator',
      'CHRISTMAS_APK_UNLOCKED',
      'user',
      req.userId!,
      `Unlocked Christmas APK plan via ${effectiveChannel} (+${reward.creditsAwarded} credit)`
    );

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
    res.json({
      ok: true,
      user: mapUserRow(updated),
      allowedPlatforms: getAllowedPlatformsForUser(updated),
      creditsAwarded: reward.creditsAwarded,
      creditsBalance: reward.balanceAfter,
      config,
    });
  });

  app.get('/api/ads', (req, res) => {
    const authedUser = getOptionalAuthedUser(req);
    const visitorKey = getOrCreateVisitorKey(req, res, authedUser);
    recordInfluVisit(visitorKey, undefined, String(req.headers.referer || ''));

    const placementRaw = String(req.query.placement || 'all').trim();
    const placement = ['all', 'dashboard', 'feed', 'public_feed'].includes(placementRaw)
      ? placementRaw
      : 'all';
    const ads = getAds({ activeOnly: true, placement });
    recordAdImpressions(ads.map((a) => a.id));
    res.json({ ads });
  });

  app.post('/api/ads/:id/click', (req, res) => {
    const id = String(req.params.id || '').trim();
    const ad = recordAdClick(id);
    if (!ad) {
      res.status(404).json({ error: 'Piblisite pa jwenn.' });
      return;
    }
    res.json({ ok: true, ad, targetUrl: safeAdTargetUrl(ad.targetUrl) });
  });

  app.get('/ad/go/:id', (req, res) => {
    const id = String(req.params.id || '').trim();
    const ad = recordAdClick(id) || getAdById(id);
    const target = ad ? safeAdTargetUrl(ad.targetUrl) : '/feed';
    res.redirect(302, target);
  });

  app.get('/api/ad-requests/mine', requireAuth, (req: AuthedRequest, res) => {
    const requests = getAdRequestsForUser(req.userId!);
    res.json({ requests });
  });

  app.post('/api/ad-requests', dmPostLimiter, (req, res) => {
    const authedUser = getOptionalAuthedUser(req);
    const advertiserName = String(req.body?.advertiserName || '').trim();
    const contactEmail = String(req.body?.contactEmail || authedUser?.email || '').trim().toLowerCase();
    const contactPhone = String(req.body?.contactPhone || '').trim();
    const companyWebsiteRaw = String(req.body?.companyWebsite || '').trim();
    const mediaTypeRaw = String(req.body?.mediaType || 'video').trim();
    const mediaType: 'video' | 'image' | 'both' =
      mediaTypeRaw === 'image' || mediaTypeRaw === 'both' ? mediaTypeRaw : 'video';
    const placementRaw = String(req.body?.desiredPlacement || 'all').trim();
    const desiredPlacement = (
      ['all', 'dashboard', 'feed', 'public_feed'].includes(placementRaw) ? placementRaw : 'all'
    ) as 'all' | 'dashboard' | 'feed' | 'public_feed';
    const durationDays = Number(req.body?.durationDays || 30);
    const proposedBudgetHtg = Number(req.body?.proposedBudgetHtg || 0);
    const targetUrlRaw = String(req.body?.targetUrl || '').trim();
    const mediaUrlRaw = String(req.body?.mediaUrl || '').trim();
    const campaignSummary = String(req.body?.campaignSummary || '').trim();
    const acceptedAllTerms = Boolean(req.body?.acceptedAllTerms);
    const acceptedTermsCount = Number(req.body?.acceptedTermsCount || 0);
    const signatureName = String(req.body?.signatureName || '').trim();

    if (advertiserName.length < 2) {
      res.status(400).json({ error: 'Tanpri antre non konplè ou oswa non biznis/mak la.' });
      return;
    }
    if (!contactEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
      res.status(400).json({ error: 'Tanpri bay yon imèl pwofesyonèl ki valid.' });
      return;
    }
    if (contactPhone.length < 6) {
      res.status(400).json({ error: 'Tanpri bay yon nimewo telefòn oswa WhatsApp ki valid.' });
      return;
    }
    if (campaignSummary.length < 15) {
      res.status(400).json({ error: 'Deskripsyon kanpay piblisite a dwe gen omwen 15 karaktè.' });
      return;
    }
    if (!Number.isFinite(proposedBudgetHtg) || proposedBudgetHtg < 0) {
      res.status(400).json({ error: 'Bidjè pwopoze a pa valid.' });
      return;
    }
    if (!acceptedAllTerms || acceptedTermsCount < 3) {
      res.status(400).json({ error: 'Ou dwe li epi aksepte tout kondisyon pwofesyonèl yo anvan ou soumèt.' });
      return;
    }
    if (signatureName.length < 2) {
      res.status(400).json({ error: 'Siyati elektwonik ou obligatwa pou konfime kondisyon yo.' });
      return;
    }

    const mod = moderateInfluContent([advertiserName, campaignSummary, targetUrlRaw, companyWebsiteRaw]);
    if (!mod.allowed) {
      res.status(422).json({
        error: mod.reasonHt || 'Demann lan gen konteni ki pa konfòm ak politik sekirite INFLU yo.',
      });
      return;
    }

    let updatedCreditsBalance: number | undefined;
    if (authedUser && authedUser.role !== 'super_admin') {
      const adCost = getActionCreditCostForUser(authedUser, 'adRequest');
      if (adCost > 0) {
        try {
          const spendRes = spendUserCredits({
            userId: authedUser.id,
            actionKey: 'ad_request',
            creditsCost: adCost,
            note: `Demand piblisite: ${advertiserName}`,
          });
          updatedCreditsBalance = spendRes.balanceAfter;
        } catch (err: any) {
          res.status(err?.status || 402).json({
            error: err?.message,
            code: err?.code,
            requiredCredits: err?.requiredCredits,
            balanceCredits: err?.balanceCredits,
            pricing: err?.pricing,
          });
          return;
        }
      }
    }

    const request = createAdRequest({
      userId: authedUser?.id || null,
      advertiserName,
      contactEmail,
      contactPhone,
      companyWebsite: companyWebsiteRaw ? safeMediaOrLinkUrl(companyWebsiteRaw) : '',
      mediaType,
      desiredPlacement,
      durationDays: Number.isFinite(durationDays) ? durationDays : 30,
      proposedBudgetHtg,
      targetUrl: targetUrlRaw ? safeAdTargetUrl(targetUrlRaw) : '',
      mediaUrl: mediaUrlRaw ? safeMediaOrLinkUrl(mediaUrlRaw) : '',
      campaignSummary,
      acceptedTermsCount,
      acceptedTermsVersion: '2026.1',
      signatureName,
    });

    createNotification({
      title: 'Nouvo Demand Piblisite',
      message: `${advertiserName} (${contactEmail}) mande pou l fè piblisite (${mediaType}) pou ${request.durationDays} jou.`,
      severity: 'promo',
      targetAudience: 'user',
      targetEmail: SUPER_ADMIN_EMAIL,
      createdBy: contactEmail,
    });

    res.status(201).json({ ok: true, request });
  });

  // --- Billing & Subscription Plans (HTG) ---
  app.get('/api/billing/plans', requireAuth, (req: AuthedRequest, res) => {
    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId) as any;
    if (!userRow) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    const user = mapUserRow(userRow);
    const payments = getPlanPayments(req.userId!);
    res.json({
      plans: Object.values(PLAN_CATALOG),
      currentPlan: user.subscriptionPlan,
      subscriptionStatus: user.subscriptionStatus,
      subscriptionExpiresAt: user.subscriptionExpiresAt,
      allowedPlatforms: getAllowedPlatformsForUser(userRow),
      payments,
      paymentConfig: getPaymentConfig(),
      christmasConfig: getChristmasPromoConfig(getAppUrl(req)),
    });
  });

  app.post('/api/billing/subscribe', requireAuth, (req: AuthedRequest, res) => {
    const planId = String(req.body?.planId || '').trim();
    if (planId !== 'starter_500' && planId !== 'pro_1000') {
      res.status(400).json({ error: 'Select a valid paid plan: starter_500 (1,000 Gdes) or pro_1000 (2,000 Gdes).' });
      return;
    }

    const paymentMethod = String(req.body?.paymentMethod || 'MonCash').trim() || 'MonCash';
    const referenceCode = String(req.body?.referenceCode || '').trim().slice(0, 80);
    const payerPhone = String(req.body?.payerPhone || '').trim().slice(0, 32);
    const manualApproval = Boolean(req.body?.manualApproval);

    if (manualApproval && referenceCode.length < 4) {
      res.status(400).json({
        error: 'Antre kòd referans tranzaksyon SMS MonCash oswa NatCash la (omwen 4 karaktè).',
      });
      return;
    }

    const planDef = PLAN_CATALOG[planId];
    const nowIso = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString();
    const paymentId = `pay_${crypto.randomUUID()}`;
    const paymentStatus = manualApproval ? 'pending' : 'active';
    const provider = manualApproval ? 'manual' : 'sandbox';

    db.prepare(`
      INSERT INTO plan_payments (
        id, user_id, plan_id, amount_htg, payment_method, reference_code, payer_phone, provider, status, created_at, reviewed_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      paymentId,
      req.userId,
      planId,
      planDef.priceHtg,
      paymentMethod,
      referenceCode || `REF-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      payerPhone,
      provider,
      paymentStatus,
      nowIso,
      manualApproval ? null : nowIso
    );

    if (manualApproval) {
      db.prepare(`
        UPDATE users
        SET subscription_plan = ?, subscription_status = 'pending'
        WHERE id = ?
      `).run(planId, req.userId);
    } else {
      db.prepare(`
        UPDATE users
        SET subscription_plan = ?, subscription_status = 'active', subscription_expires_at = ?
        WHERE id = ?
      `).run(planId, expiresAt, req.userId);
    }

    const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
    const payment = getPlanPayments(req.userId!).find((p) => p.id === paymentId);
    res.status(201).json({
      user: mapUserRow(updatedUser),
      payment,
      allowedPlatforms: getAllowedPlatformsForUser(updatedUser),
    });
  });

  app.post('/api/payments/moncash/create', requireAuth, async (req: AuthedRequest, res) => {
    const planId = String(req.body?.planId || '').trim();
    if (planId !== 'starter_500' && planId !== 'pro_1000') {
      res.status(400).json({ error: 'Chwazi yon plan valid (1,000 Gdes oswa 2,000 Gdes).' });
      return;
    }

    const cfg = getPaymentConfig();
    if (!cfg.moncashApiConfigured) {
      res.status(400).json({
        error:
          'Kle API MonCash yo (MONCASH_CLIENT_ID / MONCASH_CLIENT_SECRET) poko konfigire nan Secrets sèvè a.',
      });
      return;
    }

    const planDef = PLAN_CATALOG[planId];
    const orderId = `INF${Date.now()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const paymentId = `pay_${crypto.randomUUID()}`;
    const nowIso = new Date().toISOString();

    try {
      const token = await getMonCashAccessToken(cfg.moncashMode);
      const { apiBase, redirectBase } = getMonCashEndpoints(cfg.moncashMode);
      const resp = await fetch(`${apiBase}/v1/CreatePayment`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          amount: planDef.priceHtg,
          orderId,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as any;
      const payToken = data?.payment_token?.token;
      if (!resp.ok || !payToken) {
        throw new Error(data?.message || data?.error || 'MonCash CreatePayment failed.');
      }

      db.prepare(`
        INSERT INTO plan_payments (
          id, user_id, plan_id, amount_htg, payment_method, reference_code, order_id, provider, status, created_at
        ) VALUES (?, ?, ?, ?, 'MonCash', ?, ?, 'moncash_api', 'pending', ?)
      `).run(paymentId, req.userId, planId, planDef.priceHtg, orderId, orderId, nowIso);

      db.prepare(`
        UPDATE users SET subscription_plan = ?, subscription_status = 'pending' WHERE id = ?
      `).run(planId, req.userId);

      const payment = getPlanPayments(req.userId!).find((p) => p.id === paymentId);
      res.status(201).json({
        orderId,
        redirectUrl: `${redirectBase}?token=${encodeURIComponent(String(payToken))}`,
        payment,
      });
    } catch (err: any) {
      res.status(502).json({ error: err?.message || 'MonCash checkout creation failed.' });
    }
  });

  app.post('/api/payments/moncash/verify', requireAuth, async (req: AuthedRequest, res) => {
    const orderId = String(req.body?.orderId || '').trim();
    const transactionId = String(req.body?.transactionId || '').trim();
    if (!orderId && !transactionId) {
      res.status(400).json({ error: 'Provide orderId or transactionId to verify MonCash payment.' });
      return;
    }

    const cfg = getPaymentConfig();
    if (!cfg.moncashApiConfigured) {
      res.status(400).json({ error: 'MonCash API keys are not configured on server.' });
      return;
    }

    const paymentRow = orderId
      ? (db
          .prepare('SELECT * FROM plan_payments WHERE user_id = ? AND order_id = ? ORDER BY created_at DESC LIMIT 1')
          .get(req.userId, orderId) as any)
      : (db
          .prepare(
            "SELECT * FROM plan_payments WHERE user_id = ? AND (transaction_id = ? OR status = 'pending') ORDER BY created_at DESC LIMIT 1"
          )
          .get(req.userId, transactionId) as any);

    if (!paymentRow) {
      res.status(404).json({ error: 'No matching MonCash payment record found for this account.' });
      return;
    }

    try {
      const result = await retrieveMonCashTransaction({
        mode: cfg.moncashMode,
        transactionId: transactionId || paymentRow.transaction_id || undefined,
        orderId: orderId || paymentRow.order_id || undefined,
      });
      if (!result.verified || result.amount < Number(paymentRow.amount_htg || 0)) {
        res.status(402).json({
          error: `MonCash transaction not completed or insufficient amount (${result.message || 'pending'}).`,
        });
        return;
      }

      activatePaymentAndUserPlan(paymentRow, {
        transactionId: result.transactionId,
        payerPhone: result.payer,
        referenceCode: result.transactionId || paymentRow.reference_code,
      });

      const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
      const updatedPayment = getPlanPayments(req.userId!).find((p) => p.id === paymentRow.id);
      res.json({
        ok: true,
        user: mapUserRow(updatedUser),
        payment: updatedPayment,
        allowedPlatforms: getAllowedPlatformsForUser(updatedUser),
      });
    } catch (err: any) {
      res.status(502).json({ error: err?.message || 'Failed to verify MonCash transaction.' });
    }
  });

  app.get(['/api/payments/moncash/callback', '/api/payments/moncash/return'], async (req, res) => {
    const transactionId = String(req.query.transactionId || '').trim();
    const orderId = String(req.query.orderId || '').trim();
    const cfg = getPaymentConfig();
    let statusParam = 'pending';

    try {
      if ((transactionId || orderId) && cfg.moncashApiConfigured) {
        const result = await retrieveMonCashTransaction({
          mode: cfg.moncashMode,
          transactionId: transactionId || undefined,
          orderId: orderId || undefined,
        });
        if (result.verified) {
          const creditTx = result.orderId
            ? (db
                .prepare("SELECT * FROM credit_transactions WHERE order_id = ? AND provider = 'moncash_api' LIMIT 1")
                .get(result.orderId) as any)
            : null;
          const contentTx = result.orderId
            ? (db
                .prepare("SELECT * FROM content_transactions WHERE order_id = ? AND provider = 'moncash_api' LIMIT 1")
                .get(result.orderId) as any)
            : null;
          if (creditTx && result.amount >= Number(creditTx.amount_htg || 0)) {
            completeCreditPurchaseTransaction(creditTx.id, {
              transactionId: result.transactionId,
              payerPhone: result.payer,
              referenceCode: result.transactionId || creditTx.reference_code,
            });
            statusParam = 'success';
          } else if (contentTx && result.amount >= Number(contentTx.gross_amount_htg || 0)) {
            completeContentMonetizationTransaction(contentTx.id, {
              transactionId: result.transactionId,
              payerPhone: result.payer,
              referenceCode: result.transactionId || contentTx.reference_code,
            });
            statusParam = 'success';
          } else {
            const paymentRow = (
              result.orderId
                ? db.prepare('SELECT * FROM plan_payments WHERE order_id = ? LIMIT 1').get(result.orderId)
                : db
                    .prepare(
                      "SELECT * FROM plan_payments WHERE provider = 'moncash_api' AND status = 'pending' AND amount_htg <= ? ORDER BY created_at DESC LIMIT 1"
                    )
                    .get(result.amount)
            ) as any;

            if (paymentRow && result.amount >= Number(paymentRow.amount_htg || 0)) {
              activatePaymentAndUserPlan(paymentRow, {
                transactionId: result.transactionId,
                payerPhone: result.payer,
                referenceCode: result.transactionId || paymentRow.reference_code,
              });
              statusParam = 'success';
            }
          }
        }
      }
    } catch {
      statusParam = 'pending';
    }

    const qs = new URLSearchParams({ moncash_status: statusParam });
    if (transactionId) qs.set('transactionId', transactionId);
    if (orderId) qs.set('orderId', orderId);
    res.redirect(`/?${qs.toString()}`);
  });

  app.get('/api/payments/moncash/cancel', (_req, res) => {
    res.redirect('/?moncash_status=cancelled');
  });

  app.post('/api/payments/moncash/alert', async (req, res) => {
    const transactionId = String(req.body?.transactionId || req.query?.transactionId || '').trim();
    const orderId = String(req.body?.orderId || req.body?.reference || req.query?.orderId || '').trim();
    const cfg = getPaymentConfig();

    try {
      if ((transactionId || orderId) && cfg.moncashApiConfigured) {
        const result = await retrieveMonCashTransaction({
          mode: cfg.moncashMode,
          transactionId: transactionId || undefined,
          orderId: orderId || undefined,
        });
        if (result.verified && result.orderId) {
          const creditTx = db
            .prepare("SELECT * FROM credit_transactions WHERE order_id = ? AND provider = 'moncash_api' LIMIT 1")
            .get(result.orderId) as any;
          const contentTx = db
            .prepare("SELECT * FROM content_transactions WHERE order_id = ? AND provider = 'moncash_api' LIMIT 1")
            .get(result.orderId) as any;
          if (creditTx && result.amount >= Number(creditTx.amount_htg || 0)) {
            completeCreditPurchaseTransaction(creditTx.id, {
              transactionId: result.transactionId,
              payerPhone: result.payer,
              referenceCode: result.transactionId || creditTx.reference_code,
            });
          } else if (contentTx && result.amount >= Number(contentTx.gross_amount_htg || 0)) {
            completeContentMonetizationTransaction(contentTx.id, {
              transactionId: result.transactionId,
              payerPhone: result.payer,
              referenceCode: result.transactionId || contentTx.reference_code,
            });
          } else {
            const paymentRow = db
              .prepare('SELECT * FROM plan_payments WHERE order_id = ? LIMIT 1')
              .get(result.orderId) as any;
            if (paymentRow && result.amount >= Number(paymentRow.amount_htg || 0)) {
              activatePaymentAndUserPlan(paymentRow, {
                transactionId: result.transactionId,
                payerPhone: result.payer,
                referenceCode: result.transactionId || paymentRow.reference_code,
              });
            }
          }
        }
      }
      res.status(200).json({ received: true });
    } catch {
      res.status(200).json({ received: true });
    }
  });

  // --- Tranzak Payment Gateway Helpers (Credentials strictly via process.env) ---
  const tranzakTokenCache: Record<'live' | 'sandbox', { token: string; expiresAt: number } | null> = {
    live: null,
    sandbox: null,
  };

  function getTranzakApiBase(mode: 'live' | 'sandbox'): string {
    const customBase = String(process.env.TRANZAK_API_BASE || '').trim();
    if (customBase) {
      try {
        const parsed = new URL(customBase);
        const host = parsed.hostname.toLowerCase();
        const isPrivate =
          host === 'localhost' ||
          host === '::1' ||
          host.startsWith('127.') ||
          host.startsWith('10.') ||
          host.startsWith('192.168.') ||
          host.startsWith('169.254.') ||
          /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
          host.endsWith('.local') ||
          host.endsWith('.internal');
        if (parsed.protocol === 'https:' && !isPrivate) {
          return parsed.origin;
        }
      } catch {
        // Fallback to official Tranzak endpoints below
      }
    }
    return mode === 'sandbox' ? 'https://sandbox.dsapi.tranzak.me' : 'https://dsapi.tranzak.me';
  }

  async function getTranzakAccessToken(mode: 'live' | 'sandbox'): Promise<string> {
    const appId = String(process.env.TRANZAK_APP_ID || '').trim();
    const appKey = String(process.env.TRANZAK_APP_KEY || '').trim();
    if (!appId || !appKey) {
      throw new Error('TRANZAK_APP_ID ak TRANZAK_APP_KEY poko konfigire nan Secrets sèvè a.');
    }

    const cached = tranzakTokenCache[mode];
    if (cached && Date.now() < cached.expiresAt) {
      return cached.token;
    }

    const apiBase = getTranzakApiBase(mode);
    const resp = await fetch(`${apiBase}/xp021/v1/auth/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ appId, appKey }),
      signal: AbortSignal.timeout(15000),
    });
    const json = (await resp.json().catch(() => ({}))) as any;
    const token =
      json?.data?.token || json?.data?.access_token || json?.token || json?.access_token || '';
    if (!resp.ok || !token) {
      throw new Error(
        json?.errorMsg || json?.message || json?.error || `Tranzak auth failed (HTTP ${resp.status})`
      );
    }

    const expiresInSec = Number(json?.data?.expiresIn || json?.expiresIn || 3600);
    const ttlMs = Math.max(60_000, (expiresInSec - 60) * 1000);
    tranzakTokenCache[mode] = {
      token: String(token),
      expiresAt: Date.now() + ttlMs,
    };
    return String(token);
  }

  async function createTranzakPaymentRequest(params: {
    mode: 'live' | 'sandbox';
    amount: number;
    currencyCode: 'HTG' | 'USD';
    description: string;
    mchTransactionRef: string;
    returnUrl: string;
    cancelUrl: string;
    callbackUrl: string;
  }): Promise<{ requestId: string; paymentAuthUrl: string; status: string }> {
    const token = await getTranzakAccessToken(params.mode);
    const apiBase = getTranzakApiBase(params.mode);
    const resp = await fetch(`${apiBase}/xp021/v1/request/create`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        amount: params.amount,
        currencyCode: params.currencyCode,
        description: params.description,
        mchTransactionRef: params.mchTransactionRef,
        returnUrl: params.returnUrl,
        cancelUrl: params.cancelUrl,
        callbackUrl: params.callbackUrl,
      }),
      signal: AbortSignal.timeout(15000),
    });
    const json = (await resp.json().catch(() => ({}))) as any;
    const d = json?.data || json;
    const requestId = String(d?.requestId || '').trim();
    const paymentAuthUrl = String(
      d?.links?.paymentAuthUrl || d?.paymentAuthUrl || d?.links?.authUrl || ''
    ).trim();

    if (!resp.ok || !requestId || !paymentAuthUrl.startsWith('https://')) {
      throw new Error(
        json?.errorMsg ||
          json?.message ||
          json?.error ||
          `Tranzak request creation failed (HTTP ${resp.status})`
      );
    }

    return {
      requestId,
      paymentAuthUrl,
      status: String(d?.status || 'PAYMENT_IN_PROGRESS'),
    };
  }

  async function retrieveTranzakPaymentDetails(params: {
    mode: 'live' | 'sandbox';
    requestId: string;
  }): Promise<{
    verified: boolean;
    status: string;
    requestId: string;
    mchTransactionRef: string;
    amount: number;
    currencyCode: string;
    payer: string;
  }> {
    const token = await getTranzakAccessToken(params.mode);
    const apiBase = getTranzakApiBase(params.mode);

    let resp = await fetch(`${apiBase}/xp021/v1/request/details`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ requestId: params.requestId }),
      signal: AbortSignal.timeout(15000),
    });

    if (resp.status === 404 || resp.status === 405) {
      resp = await fetch(
        `${apiBase}/xp021/v1/request/details?requestId=${encodeURIComponent(params.requestId)}`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/json',
          },
          signal: AbortSignal.timeout(15000),
        }
      );
    }

    const json = (await resp.json().catch(() => ({}))) as any;
    const d = json?.data || json;
    if (!resp.ok || !d || (!d.requestId && !d.status)) {
      throw new Error(
        json?.errorMsg || json?.message || json?.error || 'Could not retrieve Tranzak payment details.'
      );
    }

    const status = String(d.status || '').toUpperCase();
    const verified = status === 'SUCCESSFUL' || status === 'PAID' || status === 'COMPLETED';
    const payer = String(
      d.payer?.accountId ||
        d.payer?.phone ||
        d.payer?.email ||
        d.payer?.name ||
        d.payerNote ||
        ''
    ).trim();

    return {
      verified,
      status,
      requestId: String(d.requestId || params.requestId),
      mchTransactionRef: String(d.mchTransactionRef || ''),
      amount: Number(d.amount ?? 0),
      currencyCode: String(d.currencyCode || '').toUpperCase(),
      payer,
    };
  }

  function isTranzakAmountSufficient(
    result: { amount: number; currencyCode: string },
    paymentRow: any
  ): boolean {
    const planId = paymentRow?.plan_id === 'starter_500' ? 'starter_500' : 'pro_1000';
    const planDef = PLAN_CATALOG[planId];
    if (result.currencyCode === 'USD') {
      return result.amount >= Number((planDef.priceUsd - 0.01).toFixed(2));
    }
    return result.amount >= Number(paymentRow?.amount_htg || planDef.priceHtg);
  }

  function verifyTranzakWebhookSignature(req: Request): { ok: boolean; checked: boolean } {
    const secret = String(process.env.TRANZAK_WEBHOOK_SECRET || '').trim();
    if (!secret) {
      return { ok: true, checked: false };
    }

    const sigHeader = String(
      req.headers['x-tranzak-signature'] || req.headers['x-webhook-signature'] || ''
    ).trim();
    const authKey = String((req.body as any)?.authKey || '').trim();
    const rawBuf: Buffer = (req as any).rawBody
      ? Buffer.from((req as any).rawBody)
      : Buffer.from(JSON.stringify(req.body || {}), 'utf8');

    if (sigHeader) {
      const cleanSig = sigHeader.replace(/^sha256=/i, '').toLowerCase();
      const expectedHex = crypto.createHmac('sha256', secret).update(rawBuf).digest('hex');
      const a = crypto.createHash('sha256').update(cleanSig).digest();
      const b = crypto.createHash('sha256').update(expectedHex).digest();
      if (crypto.timingSafeEqual(a, b)) {
        return { ok: true, checked: true };
      }
    }

    if (authKey) {
      const a = crypto.createHash('sha256').update(authKey).digest();
      const b = crypto.createHash('sha256').update(secret).digest();
      if (crypto.timingSafeEqual(a, b)) {
        return { ok: true, checked: true };
      }
    }

    return { ok: false, checked: true };
  }

  app.post('/api/payments/tranzak/create', requireAuth, async (req: AuthedRequest, res) => {
    const planId = String(req.body?.planId || '').trim();
    if (planId !== 'starter_500' && planId !== 'pro_1000') {
      res.status(400).json({ error: 'Chwazi yon plan valid (1,000 Gdes oswa 2,000 Gdes).' });
      return;
    }

    const cfg = getPaymentConfig();
    if (!cfg.tranzakApiConfigured) {
      res.status(400).json({
        error:
          'Kle API Tranzak yo (TRANZAK_APP_ID / TRANZAK_APP_KEY) poko konfigire nan Secrets sèvè a. Lè w mete l sou mòd Live, ajoute yo nan Secrets pou peye sou Tranzak.',
      });
      return;
    }

    const planDef = PLAN_CATALOG[planId];
    const currencyCode = cfg.tranzakCurrency;
    const chargeAmount = currencyCode === 'USD' ? planDef.priceUsd : planDef.priceHtg;
    const mchTransactionRef = `TRZ${Date.now()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const paymentId = `pay_${crypto.randomUUID()}`;
    const nowIso = new Date().toISOString();
    const appUrl = getAppUrl(req);

    try {
      const created = await createTranzakPaymentRequest({
        mode: cfg.tranzakMode,
        amount: chargeAmount,
        currencyCode,
        description: `INFLU ${planDef.name} (${planDef.intervalLabel})`,
        mchTransactionRef,
        returnUrl: `${appUrl}/api/payments/tranzak/return?orderId=${encodeURIComponent(mchTransactionRef)}`,
        cancelUrl: `${appUrl}/api/payments/tranzak/cancel`,
        callbackUrl: `${appUrl}/api/payments/tranzak/webhook`,
      });

      db.prepare(`
        INSERT INTO plan_payments (
          id, user_id, plan_id, amount_htg, payment_method, reference_code, order_id, transaction_id, provider, status, created_at
        ) VALUES (?, ?, ?, ?, 'Tranzak', ?, ?, ?, 'tranzak_api', 'pending', ?)
      `).run(
        paymentId,
        req.userId,
        planId,
        planDef.priceHtg,
        mchTransactionRef,
        mchTransactionRef,
        created.requestId,
        nowIso
      );

      db.prepare(`
        UPDATE users SET subscription_plan = ?, subscription_status = 'pending' WHERE id = ?
      `).run(planId, req.userId);

      const payment = getPlanPayments(req.userId!).find((p) => p.id === paymentId);
      res.status(201).json({
        orderId: mchTransactionRef,
        requestId: created.requestId,
        redirectUrl: created.paymentAuthUrl,
        amount: chargeAmount,
        currencyCode,
        payment,
      });
    } catch (err: any) {
      res.status(502).json({ error: err?.message || 'Tranzak checkout creation failed.' });
    }
  });

  app.post('/api/payments/tranzak/verify', requireAuth, async (req: AuthedRequest, res) => {
    const orderId = String(req.body?.orderId || '').trim();
    const requestIdInput = String(req.body?.requestId || '').trim();
    if (!orderId && !requestIdInput) {
      res.status(400).json({ error: 'Provide requestId or orderId to verify Tranzak payment.' });
      return;
    }

    const cfg = getPaymentConfig();
    if (!cfg.tranzakApiConfigured) {
      res.status(400).json({ error: 'Tranzak API keys (TRANZAK_APP_ID / TRANZAK_APP_KEY) are not configured on server.' });
      return;
    }

    const paymentRow = orderId
      ? (db
          .prepare('SELECT * FROM plan_payments WHERE user_id = ? AND order_id = ? ORDER BY created_at DESC LIMIT 1')
          .get(req.userId, orderId) as any)
      : (db
          .prepare(
            "SELECT * FROM plan_payments WHERE user_id = ? AND provider = 'tranzak_api' AND (transaction_id = ? OR status = 'pending') ORDER BY created_at DESC LIMIT 1"
          )
          .get(req.userId, requestIdInput) as any);

    if (!paymentRow) {
      res.status(404).json({ error: 'No matching Tranzak payment record found for this account.' });
      return;
    }

    const requestId = requestIdInput || String(paymentRow.transaction_id || '').trim();
    if (!requestId) {
      res.status(400).json({ error: 'No Tranzak requestId associated with this payment.' });
      return;
    }

    try {
      const result = await retrieveTranzakPaymentDetails({
        mode: cfg.tranzakMode,
        requestId,
      });
      if (!result.verified || !isTranzakAmountSufficient(result, paymentRow)) {
        res.status(402).json({
          error: `Tranzak payment not completed yet (${result.status || 'PENDING'}).`,
        });
        return;
      }

      activatePaymentAndUserPlan(paymentRow, {
        transactionId: result.requestId,
        payerPhone: result.payer,
        referenceCode: result.mchTransactionRef || result.requestId || paymentRow.reference_code,
      });

      const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
      const updatedPayment = getPlanPayments(req.userId!).find((p) => p.id === paymentRow.id);
      res.json({
        ok: true,
        user: mapUserRow(updatedUser),
        payment: updatedPayment,
        allowedPlatforms: getAllowedPlatformsForUser(updatedUser),
      });
    } catch (err: any) {
      res.status(502).json({ error: err?.message || 'Failed to verify Tranzak transaction.' });
    }
  });

  app.get(['/api/payments/tranzak/callback', '/api/payments/tranzak/return'], async (req, res) => {
    const requestIdQuery = String(req.query.requestId || '').trim();
    const orderIdQuery = String(req.query.orderId || req.query.mchTransactionRef || '').trim();
    const cfg = getPaymentConfig();
    let statusParam = 'pending';

    try {
      const creditTx = (
        orderIdQuery
          ? db.prepare('SELECT * FROM credit_transactions WHERE order_id = ? LIMIT 1').get(orderIdQuery)
          : requestIdQuery
            ? db.prepare('SELECT * FROM credit_transactions WHERE transaction_id = ? LIMIT 1').get(requestIdQuery)
            : null
      ) as any;

      const contentTx = (
        orderIdQuery
          ? db.prepare('SELECT * FROM content_transactions WHERE order_id = ? LIMIT 1').get(orderIdQuery)
          : requestIdQuery
            ? db.prepare('SELECT * FROM content_transactions WHERE transaction_id = ? LIMIT 1').get(requestIdQuery)
            : null
      ) as any;

      if (creditTx && cfg.tranzakApiConfigured) {
        const resolvedReqId = requestIdQuery || String(creditTx.transaction_id || '').trim();
        if (resolvedReqId) {
          const result = await retrieveTranzakPaymentDetails({
            mode: cfg.tranzakMode,
            requestId: resolvedReqId,
          });
          const expectedHtg = Number(creditTx.amount_htg || 0);
          const rates = getInfluMonetizationRates();
          const expectedUsd = Number((expectedHtg / Math.max(1, rates.htgPerUsd)).toFixed(2));
          const amountOk =
            result.currencyCode === 'USD'
              ? result.amount >= Math.max(0.1, expectedUsd - 0.05)
              : result.amount >= expectedHtg;
          if (result.verified && amountOk) {
            completeCreditPurchaseTransaction(creditTx.id, {
              transactionId: result.requestId,
              payerPhone: result.payer,
              referenceCode: result.mchTransactionRef || result.requestId || creditTx.reference_code,
            });
            statusParam = 'success';
          }
        }
      } else if (contentTx && cfg.tranzakApiConfigured) {
        const resolvedReqId = requestIdQuery || String(contentTx.transaction_id || '').trim();
        if (resolvedReqId) {
          const result = await retrieveTranzakPaymentDetails({
            mode: cfg.tranzakMode,
            requestId: resolvedReqId,
          });
          const expectedHtg = Number(contentTx.gross_amount_htg || 0);
          const rates = getInfluMonetizationRates();
          const expectedUsd = Number((expectedHtg / Math.max(1, rates.htgPerUsd)).toFixed(2));
          const amountOk =
            result.currencyCode === 'USD'
              ? result.amount >= Math.max(0.1, expectedUsd - 0.05)
              : result.amount >= expectedHtg;
          if (result.verified && amountOk) {
            completeContentMonetizationTransaction(contentTx.id, {
              transactionId: result.requestId,
              payerPhone: result.payer,
              referenceCode: result.mchTransactionRef || result.requestId || contentTx.reference_code,
            });
            statusParam = 'success';
          }
        }
      } else {
        const paymentRow = (
          orderIdQuery
            ? db.prepare('SELECT * FROM plan_payments WHERE order_id = ? LIMIT 1').get(orderIdQuery)
            : requestIdQuery
              ? db.prepare('SELECT * FROM plan_payments WHERE transaction_id = ? LIMIT 1').get(requestIdQuery)
              : null
        ) as any;

        const resolvedRequestId = requestIdQuery || String(paymentRow?.transaction_id || '').trim();
        if (resolvedRequestId && paymentRow && cfg.tranzakApiConfigured) {
          const result = await retrieveTranzakPaymentDetails({
            mode: cfg.tranzakMode,
            requestId: resolvedRequestId,
          });
          if (result.verified && isTranzakAmountSufficient(result, paymentRow)) {
            activatePaymentAndUserPlan(paymentRow, {
              transactionId: result.requestId,
              payerPhone: result.payer,
              referenceCode: result.mchTransactionRef || result.requestId || paymentRow.reference_code,
            });
            statusParam = 'success';
          }
        }
      }
    } catch {
      statusParam = 'pending';
    }

    const qs = new URLSearchParams({ tranzak_status: statusParam });
    if (requestIdQuery) qs.set('requestId', requestIdQuery);
    if (orderIdQuery) qs.set('orderId', orderIdQuery);
    res.redirect(`/?${qs.toString()}`);
  });

  app.get('/api/payments/tranzak/cancel', (_req, res) => {
    res.redirect('/?tranzak_status=cancelled');
  });

  app.post(
    ['/api/payments/tranzak/webhook', '/api/payments/tranzak/callback', '/api/payments/tranzak/alert'],
    async (req, res) => {
    const sigCheck = verifyTranzakWebhookSignature(req);
    if (!sigCheck.ok) {
      res.status(401).json({ error: 'Invalid Tranzak webhook signature.' });
      return;
    }

    const resource = (req.body as any)?.resource || (req.body as any)?.data || req.body || {};
    const requestId = String(resource?.requestId || req.query?.requestId || '').trim();
    const mchTransactionRef = String(
      resource?.mchTransactionRef || resource?.orderId || req.query?.orderId || ''
    ).trim();
    const cfg = getPaymentConfig();

    try {
      if ((requestId || mchTransactionRef) && cfg.tranzakApiConfigured) {
        const creditTx = (
          requestId
            ? db.prepare('SELECT * FROM credit_transactions WHERE transaction_id = ? LIMIT 1').get(requestId)
            : db.prepare('SELECT * FROM credit_transactions WHERE order_id = ? LIMIT 1').get(mchTransactionRef)
        ) as any;

        const contentTx = (
          requestId
            ? db.prepare('SELECT * FROM content_transactions WHERE transaction_id = ? LIMIT 1').get(requestId)
            : db.prepare('SELECT * FROM content_transactions WHERE order_id = ? LIMIT 1').get(mchTransactionRef)
        ) as any;

        if (creditTx) {
          const lookupReqId = requestId || String(creditTx.transaction_id || '').trim();
          if (lookupReqId) {
            const result = await retrieveTranzakPaymentDetails({
              mode: cfg.tranzakMode,
              requestId: lookupReqId,
            });
            const expectedHtg = Number(creditTx.amount_htg || 0);
            const rates = getInfluMonetizationRates();
            const expectedUsd = Number((expectedHtg / Math.max(1, rates.htgPerUsd)).toFixed(2));
            const amountOk =
              result.currencyCode === 'USD'
                ? result.amount >= Math.max(0.1, expectedUsd - 0.05)
                : result.amount >= expectedHtg;
            if (result.verified && amountOk) {
              completeCreditPurchaseTransaction(creditTx.id, {
                transactionId: result.requestId,
                payerPhone: result.payer,
                referenceCode: result.mchTransactionRef || result.requestId || creditTx.reference_code,
              });
            }
          }
        } else if (contentTx) {
          const lookupReqId = requestId || String(contentTx.transaction_id || '').trim();
          if (lookupReqId) {
            const result = await retrieveTranzakPaymentDetails({
              mode: cfg.tranzakMode,
              requestId: lookupReqId,
            });
            const expectedHtg = Number(contentTx.gross_amount_htg || 0);
            const rates = getInfluMonetizationRates();
            const expectedUsd = Number((expectedHtg / Math.max(1, rates.htgPerUsd)).toFixed(2));
            const amountOk =
              result.currencyCode === 'USD'
                ? result.amount >= Math.max(0.1, expectedUsd - 0.05)
                : result.amount >= expectedHtg;
            if (result.verified && amountOk) {
              completeContentMonetizationTransaction(contentTx.id, {
                transactionId: result.requestId,
                payerPhone: result.payer,
                referenceCode: result.mchTransactionRef || result.requestId || contentTx.reference_code,
              });
            }
          }
        } else {
          const paymentRow = (
            requestId
              ? db.prepare('SELECT * FROM plan_payments WHERE transaction_id = ? LIMIT 1').get(requestId)
              : db.prepare('SELECT * FROM plan_payments WHERE order_id = ? LIMIT 1').get(mchTransactionRef)
          ) as any;

          const lookupRequestId = requestId || String(paymentRow?.transaction_id || '').trim();
          if (paymentRow && lookupRequestId) {
            const result = await retrieveTranzakPaymentDetails({
              mode: cfg.tranzakMode,
              requestId: lookupRequestId,
            });
            if (result.verified && isTranzakAmountSufficient(result, paymentRow)) {
              activatePaymentAndUserPlan(paymentRow, {
                transactionId: result.requestId,
                payerPhone: result.payer,
                referenceCode: result.mchTransactionRef || result.requestId || paymentRow.reference_code,
              });
            }
          }
        }
      }
      res.status(200).json({ received: true });
    } catch {
      res.status(200).json({ received: true });
    }
  });

  // --- Networks & Auto-Promotion Routes ---
  app.get('/api/networks', requireAuth, (_req, res) => {
    res.json({
      customNetworks: getEnabledCustomNetworks(),
      disabledPlatforms: getDisabledPlatforms(),
    });
  });

  app.get('/api/promotions', requireAuth, (req: AuthedRequest, res) => {
    res.json({ promotions: getPromotionCampaigns(req.userId!) });
  });

  app.post('/api/promotions', requireAuth, (req: AuthedRequest, res) => {
    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId) as any;
    const controls = getMasterAppControls();
    const isAdmin = userRow?.role === 'super_admin' || userRow?.role === 'admin';
    if (controls.maintenanceMode && !isAdmin) {
      res.status(503).json({ error: controls.maintenanceMessage });
      return;
    }
    if (!controls.autoPromoteGlobalEnabled && !isAdmin) {
      res.status(403).json({ error: 'Pwomosyon otomatik yo kanpe pou tout platfòm nan pa Administrasyon an.' });
      return;
    }
    const onChristmas = isChristmasPlanRow(userRow);
    if (!hasUserFullAccess(userRow) && !onChristmas) {
      res.status(403).json({
        error:
          'Plan 1,000 Gdes ($1.43 USD) la se pou piblikasyon konteni sèlman. Debloke Plan Nwèl Gratis (pataje APK) pou pwomosyon Desanm sou INFLU/Fil Aktyalite oswa pran Plan Pro 2,000 Gdes ($2.86 USD).',
        code: 'PLAN_UPGRADE_REQUIRED',
      });
      return;
    }

    const targetType = req.body?.targetType === 'live' ? 'live' : 'post';
    const targetId = String(req.body?.targetId || '').trim();
    if (!targetId) {
      res.status(400).json({ error: 'targetId is required.' });
      return;
    }

    if (targetType === 'post') {
      const post = db
        .prepare('SELECT * FROM posts WHERE id = ? AND user_id = ?')
        .get(targetId, req.userId) as any;
      const influPost = !post
        ? (db
            .prepare('SELECT * FROM influ_network_posts WHERE id = ? AND user_id = ?')
            .get(targetId, req.userId) as any)
        : null;
      if (!post && !influPost) {
        res.status(404).json({ error: 'Post not found.' });
        return;
      }

      const targetTitle = post?.title || influPost?.title || 'Creator Release';
      const targetContent = post?.content || influPost?.content || targetTitle || '';

      let creditsBalance: number | undefined;
      try {
        const spendRes = spendUserCredits({
          userId: req.userId!,
          actionKey: 'auto_promote',
          creditsCost: getActionCreditCostForUser(userRow, 'autoPromote'),
          note: `Pwomosyon Turbo pòs: ${targetTitle || targetId}`,
        });
        creditsBalance = spendRes.balanceAfter;
      } catch (err: any) {
        res.status(err?.status || 402).json({
          error: err?.message,
          code: err?.code,
          requiredCredits: err?.requiredCredits,
          balanceCredits: err?.balanceCredits,
          pricing: err?.pricing,
        });
        return;
      }

      const pRows = post
        ? (db
            .prepare('SELECT platform FROM post_platform_statuses WHERE post_id = ?')
            .all(targetId) as Array<{ platform: SocialPlatform }>)
        : [];
      const channels: SocialPlatform[] =
        pRows.length > 0
          ? pRows.map((r) => r.platform)
          : onChristmas
            ? ['facebook', 'x', 'linkedin', 'pinterest']
            : getAllowedPlatformsForUser(userRow);
      const campaign = executeAutoPromotion(req.userId!, {
        targetType: 'post',
        targetId,
        title: targetTitle,
        baseContent: targetContent,
        channels,
        influPostId: influPost?.id || null,
      });
      res.status(201).json({ campaign, creditsBalance });
      return;
    }

    const live = db
      .prepare('SELECT * FROM live_streams WHERE id = ? AND user_id = ?')
      .get(targetId, req.userId) as any;
    if (!live) {
      res.status(404).json({ error: 'Live session not found.' });
      return;
    }

    let creditsBalance: number | undefined;
    try {
      const spendRes = spendUserCredits({
        userId: req.userId!,
        actionKey: 'auto_promote',
        creditsCost: getActionCreditCostForUser(userRow, 'autoPromote'),
        note: `Pwomosyon Turbo Live: ${live.title || targetId}`,
      });
      creditsBalance = spendRes.balanceAfter;
    } catch (err: any) {
      res.status(err?.status || 402).json({
        error: err?.message,
        code: err?.code,
        requiredCredits: err?.requiredCredits,
        balanceCredits: err?.balanceCredits,
        pricing: err?.pricing,
      });
      return;
    }

    const channels = JSON.parse(live.platforms || '[]') as SocialPlatform[];
    const campaign = executeAutoPromotion(req.userId!, {
      targetType: 'live',
      targetId,
      title: live.title || 'Live Broadcast',
      baseContent: live.title || 'Live stream on Influ',
      channels,
    });
    res.status(201).json({ campaign, creditsBalance });
  });

  // --- Connected Social Accounts Routes ---
  app.get('/api/accounts', requireAuth, (req: AuthedRequest, res) => {
    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId) as any;
    if (userRow) {
      ensureUserAccountsInitialized(userRow.id, userRow.handle || '@creator', userRow.display_name || 'Creator');
    }
    const rows = db
      .prepare('SELECT * FROM connected_accounts WHERE user_id = ?')
      .all(req.userId) as any[];
    const readiness = SocialPublisherService.getEnvReadiness();
    res.json({
      accounts: rows.map(mapAccountRow),
      envReadiness: readiness,
      allowedPlatforms: userRow ? getAllowedPlatformsForUser(userRow) : [],
      disabledPlatforms: getDisabledPlatforms(),
      customNetworks: getEnabledCustomNetworks(),
      appUrl: getAppUrl(req),
    });
  });

  const oauthPkceStore = new Map<string, { verifier: string; expiresAt: number }>();

  function getActiveMetaConfigId(): string {
    const envId = String(process.env.FACEBOOK_LOGIN_CONFIG_ID || '').trim();
    if (/^\d{6,30}$/.test(envId)) {
      return envId;
    }
    const dbId = String(getAppSetting('meta_login_config_id') || '').trim();
    if (/^\d{6,30}$/.test(dbId)) {
      return dbId;
    }
    return DEFAULT_META_LOGIN_CONFIG_ID;
  }

  function buildSocialOAuthUrl(
    req: Request,
    userId: string,
    platform: SocialPlatform,
    userEmail?: string
  ) {
    const customNet = getCustomNetworks().find((n) => n.slug === platform);
    const spec = PLATFORM_SPECS[platform] || {
      oauthAuthorizeUrl: customNet?.oauthAuthorizeUrl || '',
      scopes: ['publish'],
    };
    const redirectUri = `${getAppUrl(req)}/auth/social/${platform}/callback`;
    const stateToken = crypto.randomBytes(12).toString('hex');
    const fullState = `${userId}:${stateToken}`;

    let clientId: string | undefined;
    if (platform === 'instagram') clientId = process.env.INSTAGRAM_APP_ID;
    if (platform === 'facebook') clientId = process.env.FACEBOOK_APP_ID;
    if (platform === 'tiktok') clientId = process.env.TIKTOK_CLIENT_KEY;
    if (platform === 'youtube') clientId = process.env.GOOGLE_CLIENT_ID;
    if (platform === 'x') clientId = process.env.X_CLIENT_ID;
    if (platform === 'linkedin') clientId = process.env.LINKEDIN_CLIENT_ID;
    if (platform === 'twitch') clientId = process.env.TWITCH_CLIENT_ID;
    if (platform === 'pinterest') clientId = process.env.PINTEREST_CLIENT_ID;

    const metaConfigId = platform === 'facebook' ? getActiveMetaConfigId() : null;

    if (!clientId) {
      return {
        configured: false,
        platform,
        redirectUri,
        authorizeEndpoint: spec.oauthAuthorizeUrl,
        scopes: spec.scopes,
        metaConfigId,
        url: null,
      };
    }

    const params = new URLSearchParams({
      redirect_uri: redirectUri,
      response_type: 'code',
      state: fullState,
    });

    if (platform === 'tiktok') {
      params.set('client_key', clientId);
    } else {
      params.set('client_id', clientId);
    }

    if (platform === 'facebook' && metaConfigId) {
      params.set('config_id', metaConfigId);
      params.set('override_default_response_type', 'true');
    } else {
      const scopeJoiner =
        platform === 'facebook' || platform === 'instagram' || platform === 'tiktok' || platform === 'pinterest'
          ? ','
          : ' ';
      params.set('scope', spec.scopes.join(scopeJoiner));
    }

    if (platform === 'youtube') {
      params.set('access_type', 'offline');
      params.set('prompt', 'consent');
      if (userEmail) {
        params.set('login_hint', userEmail);
      }
    }

    if (platform === 'x') {
      const verifier = crypto.randomBytes(32).toString('base64url');
      const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
      oauthPkceStore.set(fullState, { verifier, expiresAt: Date.now() + 10 * 60 * 1000 });
      params.set('code_challenge', challenge);
      params.set('code_challenge_method', 'S256');
    }

    return {
      configured: true,
      platform,
      redirectUri,
      authorizeEndpoint: spec.oauthAuthorizeUrl,
      scopes: spec.scopes,
      metaConfigId,
      url: `${spec.oauthAuthorizeUrl}?${params.toString()}`,
    };
  }

  app.get('/api/accounts/:platform/oauth/url', requireAuth, (req: AuthedRequest, res) => {
    const platform = String(req.params.platform || '');
    if (!isValidPlatform(platform)) {
      res.status(400).json({ error: 'Unsupported platform' });
      return;
    }

    const access = checkPlatformAccessForUser(req.userId!, platform);
    if (!access.ok) {
      res.status(access.status).json({ error: access.error, code: access.code });
      return;
    }

    res.json(buildSocialOAuthUrl(req, req.userId!, platform, access.userRow?.email));
  });

  // Social OAuth Callback Handler (Real Token Exchange & Profile Sync for all 7 Platforms)
  app.get(
    ['/auth/social/:platform/callback', '/auth/social/:platform/callback/'],
    async (req, res) => {
      const platform = String(req.params.platform || '');
      const state = String(req.query.state || '');
      const code = String(req.query.code || '');
      if (!isValidPlatform(platform) || !code) {
        res.status(400).send('Invalid OAuth callback parameters.');
        return;
      }

      const [userId] = state.split(':');
      const nowIso = new Date().toISOString();
      const redirectUri = `${getAppUrl(req)}/auth/social/${platform}/callback`;
      let connectedDetail = `Connected ${platform}`;

      try {
        if (
          platform === 'facebook' &&
          userId &&
          process.env.FACEBOOK_APP_ID &&
          process.env.FACEBOOK_APP_SECRET
        ) {
          // 1. Exchange code for User Access Token (GET https://graph.facebook.com/v27.0/oauth/access_token)
          const tokenParams = new URLSearchParams({
            client_id: process.env.FACEBOOK_APP_ID,
            redirect_uri: redirectUri,
            client_secret: process.env.FACEBOOK_APP_SECRET,
            code,
          });
          const tokenResp = await fetch(
            `https://graph.facebook.com/v27.0/oauth/access_token?${tokenParams.toString()}`
          );
          const tokenData = (await tokenResp.json()) as any;
          if (!tokenResp.ok || !tokenData.access_token) {
            throw new Error(tokenData?.error?.message || 'Facebook access token exchange failed');
          }

          // Fetch Meta User profile (/v27.0/me)
          let fbUserId = '';
          let fbUserName = 'Facebook Account';
          let fbUserLink = 'https://www.facebook.com/me';
          const meResp = await fetch(
            `https://graph.facebook.com/v27.0/me?fields=id,name,link&access_token=${encodeURIComponent(
              tokenData.access_token
            )}`
          ).catch(() => null);
          if (meResp?.ok) {
            const meData = (await meResp.json()) as any;
            if (meData?.id) fbUserId = String(meData.id);
            if (meData?.name) fbUserName = String(meData.name);
            if (meData?.link) fbUserLink = String(meData.link);
          }

          db.prepare(`
            UPDATE connected_accounts
            SET user_access_token = ?, access_token = COALESCE(NULLIF(access_token, ''), ?),
                external_account_id = COALESCE(NULLIF(?, ''), external_account_id),
                account_name = CASE WHEN account_name = '' THEN ? ELSE account_name END,
                profile_url = CASE WHEN profile_url = '' THEN ? ELSE profile_url END,
                mode = 'live_api', connected = 1, bridge_enabled = 1, connected_at = COALESCE(connected_at, ?)
            WHERE user_id = ? AND platform = 'facebook'
          `).run(
            tokenData.access_token,
            tokenData.access_token,
            fbUserId,
            fbUserName,
            fbUserLink,
            nowIso,
            userId
          );

          // 2. Fetch user's Facebook Pages & Page Tokens (GET https://graph.facebook.com/v27.0/me/accounts)
          const pagesParams = new URLSearchParams({
            fields: 'id,name,username,link,category,access_token,fan_count',
            access_token: tokenData.access_token,
          });
          const pagesResp = await fetch(
            `https://graph.facebook.com/v27.0/me/accounts?${pagesParams.toString()}`
          );
          const pagesData = (await pagesResp.json()) as any;
          if (!pagesResp.ok) {
            throw new Error(pagesData?.error?.message || 'Failed to fetch Facebook Pages (/me/accounts)');
          }

          const rawPages = Array.isArray(pagesData.data) ? pagesData.data : [];
          if (rawPages.length > 0) {
            saveFacebookPages(
              userId,
              rawPages.map((p: any) => ({
                pageId: String(p.id),
                pageName: String(p.name || 'Facebook Page'),
                pageUrl: p.link
                  ? String(p.link)
                  : p.username
                    ? `https://www.facebook.com/${String(p.username)}`
                    : `https://www.facebook.com/${String(p.id)}`,
                category: String(p.category || 'Page'),
                accessToken: String(p.access_token || ''),
                followersCount: Number(p.fan_count || 0),
              })),
              'live_api'
            );
            connectedDetail = `Connected ${rawPages.length} Facebook Page(s)`;

            // 3. Auto-link attached Instagram Business Account on first Page if available
            const firstPage = rawPages[0];
            if (firstPage?.id && firstPage?.access_token) {
              const igLink = await fetchAndLinkInstagramBusinessAccount(
                userId,
                String(firstPage.id),
                String(firstPage.access_token)
              ).catch(() => null);
              if (igLink?.instagram_business_account?.id) {
                connectedDetail += ` + IG Business (${igLink.instagram_business_account.username})`;
              }
            }
          } else {
            db.prepare(`
              UPDATE connected_accounts
              SET connected = 1, bridge_enabled = 1, mode = 'live_api', connected_at = ?,
                  access_token = ?, user_access_token = ?,
                  external_account_id = COALESCE(NULLIF(?, ''), external_account_id),
                  account_name = COALESCE(NULLIF(?, ''), account_name),
                  profile_url = ?
              WHERE user_id = ? AND platform = 'facebook'
            `).run(
              nowIso,
              tokenData.access_token,
              tokenData.access_token,
              fbUserId,
              fbUserName,
              fbUserLink,
              userId
            );
            connectedDetail = `Connected Facebook (${fbUserName})`;
          }
        } else if (
          platform === 'instagram' &&
          userId &&
          process.env.INSTAGRAM_APP_ID &&
          process.env.INSTAGRAM_APP_SECRET
        ) {
          const igForm = new URLSearchParams({
            client_id: process.env.INSTAGRAM_APP_ID,
            client_secret: process.env.INSTAGRAM_APP_SECRET,
            grant_type: 'authorization_code',
            redirect_uri: redirectUri,
            code,
          });
          const tokenResp = await fetch('https://api.instagram.com/oauth/access_token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: igForm.toString(),
          });
          const tokenData = (await tokenResp.json()) as any;
          if (!tokenResp.ok || !tokenData.access_token) {
            throw new Error(tokenData?.error_message || tokenData?.error?.message || 'Instagram token exchange failed');
          }

          let finalToken = String(tokenData.access_token);
          const longResp = await fetch(
            `https://graph.instagram.com/access_token?${new URLSearchParams({
              grant_type: 'ig_exchange_token',
              client_secret: process.env.INSTAGRAM_APP_SECRET,
              access_token: finalToken,
            }).toString()}`
          ).catch(() => null);
          if (longResp?.ok) {
            const longData = (await longResp.json()) as any;
            if (longData?.access_token) finalToken = String(longData.access_token);
          }

          let igUserId = String(tokenData.user_id || '');
          let igHandle = '';
          let igName = 'Instagram Creator';
          let igAccountType = '';
          let igFollowers = 0;
          const meResp = await fetch(
            `https://graph.instagram.com/me?fields=user_id,username,name,account_type,followers_count&access_token=${encodeURIComponent(finalToken)}`
          ).catch(() => null);
          if (meResp?.ok) {
            const meData = (await meResp.json()) as any;
            if (meData.user_id || meData.id) igUserId = String(meData.user_id || meData.id);
            if (meData.username) igHandle = `@${String(meData.username).replace(/^@/, '')}`;
            if (meData.name) igName = String(meData.name);
            if (meData.account_type) igAccountType = String(meData.account_type).toUpperCase();
            if (meData.followers_count !== undefined) igFollowers = Number(meData.followers_count || 0);
          }

          const igProfileUrl = igHandle
            ? `https://www.instagram.com/${igHandle.replace(/^@/, '')}/`
            : '';

          db.prepare(`
            UPDATE connected_accounts
            SET connected = 1, bridge_enabled = 1, mode = 'live_api', connected_at = ?,
                access_token = ?, external_account_id = COALESCE(NULLIF(?, ''), external_account_id),
                account_handle = COALESCE(NULLIF(?, ''), account_handle),
                account_name = COALESCE(NULLIF(?, ''), account_name),
                profile_url = COALESCE(NULLIF(?, ''), profile_url),
                account_type = COALESCE(NULLIF(?, ''), account_type),
                followers_count = CASE WHEN ? > 0 THEN ? ELSE followers_count END
            WHERE user_id = ? AND platform = 'instagram'
          `).run(
            nowIso,
            finalToken,
            igUserId,
            igHandle,
            igName,
            igProfileUrl,
            igAccountType,
            igFollowers,
            igFollowers,
            userId
          );
          const typeLabel =
            igAccountType === 'BUSINESS'
              ? 'Business'
              : igAccountType === 'MEDIA_CREATOR'
                ? 'Creator'
                : igAccountType || 'OAuth';
          connectedDetail = `Connected Instagram ${igHandle || igUserId} (${typeLabel})`;
        } else if (
          platform === 'tiktok' &&
          userId &&
          process.env.TIKTOK_CLIENT_KEY &&
          process.env.TIKTOK_CLIENT_SECRET
        ) {
          const ttForm = new URLSearchParams({
            client_key: process.env.TIKTOK_CLIENT_KEY,
            client_secret: process.env.TIKTOK_CLIENT_SECRET,
            code,
            grant_type: 'authorization_code',
            redirect_uri: redirectUri,
          });
          const tokenResp = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: ttForm.toString(),
          });
          const tokenData = (await tokenResp.json()) as any;
          if (!tokenResp.ok || !tokenData.access_token) {
            throw new Error(tokenData?.error_description || tokenData?.error || 'TikTok token exchange failed');
          }

          let ttName = 'TikTok Creator';
          let ttOpenId = String(tokenData.open_id || '');
          const userResp = await fetch(
            'https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name,avatar_url',
            { headers: { Authorization: `Bearer ${tokenData.access_token}` } }
          ).catch(() => null);
          if (userResp?.ok) {
            const userJson = (await userResp.json()) as any;
            const u = userJson?.data?.user;
            if (u?.open_id) ttOpenId = String(u.open_id);
            if (u?.display_name) ttName = String(u.display_name);
          }

          db.prepare(`
            UPDATE connected_accounts
            SET connected = 1, bridge_enabled = 1, mode = 'live_api', connected_at = ?,
                access_token = ?, refresh_token = ?,
                external_account_id = COALESCE(NULLIF(?, ''), external_account_id),
                account_name = COALESCE(NULLIF(?, ''), account_name)
            WHERE user_id = ? AND platform = 'tiktok'
          `).run(nowIso, tokenData.access_token, tokenData.refresh_token || null, ttOpenId, ttName, userId);
          connectedDetail = `Connected TikTok (${ttName})`;
        } else if (
          platform === 'youtube' &&
          userId &&
          process.env.GOOGLE_CLIENT_ID &&
          process.env.GOOGLE_CLIENT_SECRET
        ) {
          const ytForm = new URLSearchParams({
            client_id: process.env.GOOGLE_CLIENT_ID,
            client_secret: process.env.GOOGLE_CLIENT_SECRET,
            code,
            grant_type: 'authorization_code',
            redirect_uri: redirectUri,
          });
          const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: ytForm.toString(),
          });
          const tokenData = (await tokenResp.json()) as any;
          if (!tokenResp.ok || !tokenData.access_token) {
            throw new Error(tokenData?.error_description || 'YouTube OAuth token exchange failed');
          }

          let channelId = '';
          let channelTitle = 'YouTube Channel';
          let channelHandle = '';
          let subsCount = 0;
          const chResp = await fetch(
            'https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true',
            { headers: { Authorization: `Bearer ${tokenData.access_token}` } }
          ).catch(() => null);
          if (chResp?.ok) {
            const chJson = (await chResp.json()) as any;
            const ch = Array.isArray(chJson?.items) ? chJson.items[0] : null;
            if (ch) {
              channelId = String(ch.id || '');
              channelTitle = String(ch.snippet?.title || channelTitle);
              channelHandle = ch.snippet?.customUrl ? String(ch.snippet.customUrl) : `@${channelTitle.toLowerCase().replace(/\s+/g, '')}`;
              subsCount = Number(ch.statistics?.subscriberCount || 0);
            }
          }

          const ytProfileUrl = channelHandle
            ? `https://www.youtube.com/${channelHandle.startsWith('@') ? channelHandle : `@${channelHandle}`}`
            : channelId
              ? `https://www.youtube.com/channel/${channelId}`
              : '';

          db.prepare(`
            UPDATE connected_accounts
            SET connected = 1, bridge_enabled = 1, mode = 'live_api', connected_at = ?,
                access_token = ?, refresh_token = COALESCE(?, refresh_token),
                external_account_id = COALESCE(NULLIF(?, ''), external_account_id),
                account_handle = COALESCE(NULLIF(?, ''), account_handle),
                account_name = COALESCE(NULLIF(?, ''), account_name),
                profile_url = COALESCE(NULLIF(?, ''), profile_url),
                followers_count = CASE WHEN ? > 0 THEN ? ELSE followers_count END
            WHERE user_id = ? AND platform = 'youtube'
          `).run(
            nowIso,
            tokenData.access_token,
            tokenData.refresh_token || null,
            channelId,
            channelHandle,
            channelTitle,
            ytProfileUrl,
            subsCount,
            subsCount,
            userId
          );
          connectedDetail = `Connected YouTube (${channelTitle})`;
        } else if (platform === 'x' && userId && process.env.X_CLIENT_ID) {
          const pkce = oauthPkceStore.get(state);
          oauthPkceStore.delete(state);
          const xForm = new URLSearchParams({
            grant_type: 'authorization_code',
            code,
            redirect_uri: redirectUri,
            client_id: process.env.X_CLIENT_ID,
            code_verifier: pkce?.verifier || 'challenge',
          });
          const headers: Record<string, string> = {
            'Content-Type': 'application/x-www-form-urlencoded',
          };
          if (process.env.X_CLIENT_SECRET) {
            const basic = Buffer.from(`${process.env.X_CLIENT_ID}:${process.env.X_CLIENT_SECRET}`).toString('base64');
            headers.Authorization = `Basic ${basic}`;
          }
          const tokenResp = await fetch('https://api.x.com/2/oauth2/token', {
            method: 'POST',
            headers,
            body: xForm.toString(),
          });
          const tokenData = (await tokenResp.json()) as any;
          if (!tokenResp.ok || !tokenData.access_token) {
            throw new Error(tokenData?.error_description || tokenData?.error || 'X OAuth 2.0 token exchange failed');
          }

          let xId = '';
          let xHandle = '';
          let xName = 'X Creator';
          const meResp = await fetch('https://api.x.com/2/users/me', {
            headers: { Authorization: `Bearer ${tokenData.access_token}` },
          }).catch(() => null);
          if (meResp?.ok) {
            const meJson = (await meResp.json()) as any;
            if (meJson?.data) {
              xId = String(meJson.data.id || '');
              xHandle = meJson.data.username ? `@${String(meJson.data.username).replace(/^@/, '')}` : '';
              xName = String(meJson.data.name || xName);
            }
          }

          const xProfileUrl = xHandle ? `https://x.com/${xHandle.replace(/^@/, '')}` : '';

          db.prepare(`
            UPDATE connected_accounts
            SET connected = 1, bridge_enabled = 1, mode = 'live_api', connected_at = ?,
                access_token = ?, refresh_token = COALESCE(?, refresh_token),
                external_account_id = COALESCE(NULLIF(?, ''), external_account_id),
                account_handle = COALESCE(NULLIF(?, ''), account_handle),
                account_name = COALESCE(NULLIF(?, ''), account_name),
                profile_url = COALESCE(NULLIF(?, ''), profile_url)
            WHERE user_id = ? AND platform = 'x'
          `).run(nowIso, tokenData.access_token, tokenData.refresh_token || null, xId, xHandle, xName, xProfileUrl, userId);
          connectedDetail = `Connected X (${xHandle || xName})`;
        } else if (
          platform === 'linkedin' &&
          userId &&
          process.env.LINKEDIN_CLIENT_ID &&
          process.env.LINKEDIN_CLIENT_SECRET
        ) {
          const liForm = new URLSearchParams({
            grant_type: 'authorization_code',
            code,
            redirect_uri: redirectUri,
            client_id: process.env.LINKEDIN_CLIENT_ID,
            client_secret: process.env.LINKEDIN_CLIENT_SECRET,
          });
          const tokenResp = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: liForm.toString(),
          });
          const tokenData = (await tokenResp.json()) as any;
          if (!tokenResp.ok || !tokenData.access_token) {
            throw new Error(tokenData?.error_description || 'LinkedIn token exchange failed');
          }

          let liSub = '';
          let liName = 'LinkedIn Creator';
          const infoResp = await fetch('https://api.linkedin.com/v2/userinfo', {
            headers: { Authorization: `Bearer ${tokenData.access_token}` },
          }).catch(() => null);
          if (infoResp?.ok) {
            const info = (await infoResp.json()) as any;
            if (info?.sub) liSub = String(info.sub);
            if (info?.name) liName = String(info.name);
          }

          db.prepare(`
            UPDATE connected_accounts
            SET connected = 1, bridge_enabled = 1, mode = 'live_api', connected_at = ?,
                access_token = ?, external_account_id = COALESCE(NULLIF(?, ''), external_account_id),
                account_name = COALESCE(NULLIF(?, ''), account_name)
            WHERE user_id = ? AND platform = 'linkedin'
          `).run(nowIso, tokenData.access_token, liSub, liName, userId);
          connectedDetail = `Connected LinkedIn (${liName})`;
        } else if (
          platform === 'twitch' &&
          userId &&
          process.env.TWITCH_CLIENT_ID &&
          process.env.TWITCH_CLIENT_SECRET
        ) {
          const twForm = new URLSearchParams({
            client_id: process.env.TWITCH_CLIENT_ID,
            client_secret: process.env.TWITCH_CLIENT_SECRET,
            code,
            grant_type: 'authorization_code',
            redirect_uri: redirectUri,
          });
          const tokenResp = await fetch('https://id.twitch.tv/oauth2/token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: twForm.toString(),
          });
          const tokenData = (await tokenResp.json()) as any;
          if (!tokenResp.ok || !tokenData.access_token) {
            throw new Error(tokenData?.message || 'Twitch token exchange failed');
          }

          let twId = '';
          let twHandle = '';
          let twName = 'Twitch Streamer';
          const usersResp = await fetch('https://api.twitch.tv/helix/users', {
            headers: {
              Authorization: `Bearer ${tokenData.access_token}`,
              'Client-Id': process.env.TWITCH_CLIENT_ID,
            },
          }).catch(() => null);
          if (usersResp?.ok) {
            const usersJson = (await usersResp.json()) as any;
            const u = Array.isArray(usersJson?.data) ? usersJson.data[0] : null;
            if (u) {
              twId = String(u.id || '');
              twHandle = u.login ? `@${String(u.login)}` : '';
              twName = String(u.display_name || twName);
            }
          }

          const twProfileUrl = twHandle ? `https://www.twitch.tv/${twHandle.replace(/^@/, '')}` : '';

          db.prepare(`
            UPDATE connected_accounts
            SET connected = 1, bridge_enabled = 1, mode = 'live_api', connected_at = ?,
                access_token = ?, refresh_token = COALESCE(?, refresh_token),
                external_account_id = COALESCE(NULLIF(?, ''), external_account_id),
                account_handle = COALESCE(NULLIF(?, ''), account_handle),
                account_name = COALESCE(NULLIF(?, ''), account_name),
                profile_url = COALESCE(NULLIF(?, ''), profile_url)
            WHERE user_id = ? AND platform = 'twitch'
          `).run(nowIso, tokenData.access_token, tokenData.refresh_token || null, twId, twHandle, twName, twProfileUrl, userId);
          connectedDetail = `Connected Twitch (${twHandle || twName})`;
        } else if (
          platform === 'pinterest' &&
          userId &&
          process.env.PINTEREST_CLIENT_ID &&
          process.env.PINTEREST_CLIENT_SECRET
        ) {
          const basic = Buffer.from(
            `${process.env.PINTEREST_CLIENT_ID}:${process.env.PINTEREST_CLIENT_SECRET}`
          ).toString('base64');
          const pinForm = new URLSearchParams({
            grant_type: 'authorization_code',
            code,
            redirect_uri: redirectUri,
          });
          const tokenResp = await fetch('https://api.pinterest.com/v5/oauth/token', {
            method: 'POST',
            headers: {
              Authorization: `Basic ${basic}`,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: pinForm.toString(),
          });
          const tokenData = (await tokenResp.json()) as any;
          if (!tokenResp.ok || !tokenData.access_token) {
            throw new Error(tokenData?.message || tokenData?.error_description || 'Pinterest token exchange failed');
          }

          let pinId = '';
          let pinHandle = '';
          let pinName = 'Pinterest Creator';
          let pinFollowers = 0;
          const userResp = await fetch('https://api.pinterest.com/v5/user_account', {
            headers: { Authorization: `Bearer ${tokenData.access_token}` },
          }).catch(() => null);
          if (userResp?.ok) {
            const u = (await userResp.json()) as any;
            if (u) {
              pinId = String(u.id || u.username || '');
              pinHandle = u.username ? `@${String(u.username).replace(/^@/, '')}` : '';
              pinName = String(u.business_name || u.username || pinName);
              pinFollowers = Number(u.follower_count || 0);
            }
          }

          const pinProfileUrl = pinHandle
            ? `https://www.pinterest.com/${encodeURIComponent(pinHandle.replace(/^@/, ''))}/`
            : 'https://www.pinterest.com/';

          db.prepare(`
            UPDATE connected_accounts
            SET connected = 1, bridge_enabled = 1, mode = 'live_api', connected_at = ?,
                access_token = ?, refresh_token = COALESCE(?, refresh_token),
                external_account_id = COALESCE(NULLIF(?, ''), external_account_id),
                account_handle = COALESCE(NULLIF(?, ''), account_handle),
                account_name = COALESCE(NULLIF(?, ''), account_name),
                profile_url = COALESCE(NULLIF(?, ''), profile_url),
                followers_count = CASE WHEN ? > 0 THEN ? ELSE followers_count END
            WHERE user_id = ? AND platform = 'pinterest'
          `).run(
            nowIso,
            tokenData.access_token,
            tokenData.refresh_token || null,
            pinId,
            pinHandle,
            pinName,
            pinProfileUrl,
            pinFollowers,
            pinFollowers,
            userId
          );
          connectedDetail = `Connected Pinterest (${pinHandle || pinName})`;
        } else if (userId) {
          db.prepare(`
            UPDATE connected_accounts
            SET connected = 1, bridge_enabled = 1, mode = 'live_api', connected_at = ?, access_token = ?
            WHERE user_id = ? AND platform = ?
          `).run(nowIso, code, userId, platform);
        }
      } catch (err: any) {
        res.status(500).send(`OAuth callback error for ${platform}: ${String(err?.message || 'Unknown error')}`);
        return;
      }

      const safePayload = JSON.stringify({
        type: 'INFLU_SOCIAL_OAUTH_SUCCESS',
        platform,
        detail: connectedDetail,
      });

      res.send(`<!doctype html><html><body><script>
        if (window.opener) {
          window.opener.postMessage(${safePayload}, '*');
          window.close();
        } else {
          window.location.href = '/';
        }
      </script><p>${connectedDetail}. Closing window...</p></body></html>`);
    }
  );

  // Facebook Pages listing, live v27.0 /me/accounts sync, & switching
  async function fetchAndSyncFacebookMeAccounts(userId: string, providedToken?: string) {
    const fbAcc = db
      .prepare("SELECT * FROM connected_accounts WHERE user_id = ? AND platform = 'facebook' LIMIT 1")
      .get(userId) as any | undefined;
    const token = String(providedToken || fbAcc?.user_access_token || '').trim();
    const shouldCallLive = Boolean(providedToken) || (fbAcc?.mode === 'live_api' && Boolean(token));
    const endpointUrl = 'https://graph.facebook.com/v27.0/me/accounts';

    if (shouldCallLive && token) {
      if (providedToken) {
        db.prepare(`
          UPDATE connected_accounts
          SET user_access_token = ?, mode = 'live_api', connected = 1, connected_at = COALESCE(connected_at, ?)
          WHERE user_id = ? AND platform = 'facebook'
        `).run(token, new Date().toISOString(), userId);
      }

      const url = `${endpointUrl}?fields=${encodeURIComponent(
        'id,name,username,link,category,access_token,fan_count,tasks'
      )}&access_token=${encodeURIComponent(token)}`;
      const resp = await fetch(url);
      const fbData = (await resp.json()) as any;
      if (!resp.ok) {
        const err: any = new Error(
          fbData?.error?.message || 'Failed to fetch /v27.0/me/accounts from Facebook Graph API.'
        );
        err.statusCode = 400;
        throw err;
      }

      const rawList = Array.isArray(fbData.data) ? fbData.data : [];
      const pages =
        rawList.length > 0
          ? saveFacebookPages(
              userId,
              rawList.map((p: any) => ({
                pageId: String(p.id),
                pageName: String(p.name || 'Facebook Page'),
                pageUrl: p.link
                  ? String(p.link)
                  : p.username
                    ? `https://www.facebook.com/${String(p.username)}`
                    : `https://www.facebook.com/${String(p.id)}`,
                category: String(p.category || 'Page'),
                accessToken: String(p.access_token || ''),
                followersCount: Number(p.fan_count || 0),
              })),
              'live_api'
            )
          : getFacebookPagesForUser(userId);

      const updatedAccountRow = db
        .prepare("SELECT * FROM connected_accounts WHERE user_id = ? AND platform = 'facebook'")
        .get(userId);

      return {
        source: 'facebook_graph_api' as const,
        endpointUrl,
        data: rawList.map((p: any) => ({
          id: String(p.id),
          name: String(p.name || ''),
          category: String(p.category || ''),
          fan_count: Number(p.fan_count || 0),
          tasks: Array.isArray(p.tasks) ? p.tasks : [],
        })),
        pages,
        account: updatedAccountRow ? mapAccountRow(updatedAccountRow) : null,
      };
    }

    const pages = getFacebookPagesForUser(userId);
    const updatedAccountRow = db
      .prepare("SELECT * FROM connected_accounts WHERE user_id = ? AND platform = 'facebook'")
      .get(userId);

    return {
      source: 'sandbox' as const,
      endpointUrl,
      data: pages.map((p) => ({
        id: p.pageId,
        name: p.pageName,
        category: p.category,
        fan_count: p.followersCount,
        tasks: ['ANALYZE', 'ADVERTISE', 'MODERATE', 'CREATE_CONTENT', 'MANAGE'],
      })),
      pages,
      account: updatedAccountRow ? mapAccountRow(updatedAccountRow) : null,
    };
  }

  app.get('/api/accounts/facebook/pages', requireAuth, (req: AuthedRequest, res) => {
    const pages = getFacebookPagesForUser(req.userId!);
    res.json({ pages });
  });

  // Explicit GET /v27.0/me/accounts?access_token={user-access-token}
  app.get('/api/v27.0/me/accounts', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const providedToken =
        typeof req.query.access_token === 'string' ? req.query.access_token.trim() : undefined;
      const result = await fetchAndSyncFacebookMeAccounts(req.userId!, providedToken);
      res.json(result);
    } catch (err: any) {
      res.status(err?.statusCode || 502).json({
        error: err?.message || 'Failed to sync Facebook Pages via /v27.0/me/accounts',
      });
    }
  });

  // POST body variant for browser calls (avoids placing access_token in URL)
  app.post('/api/accounts/facebook/pages/sync', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const providedToken =
        typeof req.body?.accessToken === 'string' ? req.body.accessToken.trim() : undefined;
      const result = await fetchAndSyncFacebookMeAccounts(req.userId!, providedToken);
      res.json(result);
    } catch (err: any) {
      res.status(err?.statusCode || 502).json({
        error: err?.message || 'Failed to sync Facebook Pages via /v27.0/me/accounts',
      });
    }
  });

  // Resolve & link Instagram Business Account attached to a Facebook Page:
  // GET https://graph.facebook.com/v27.0/{page-id}?fields=instagram_business_account&access_token={page-access-token}
  async function fetchAndLinkInstagramBusinessAccount(
    userId: string,
    pageIdParam: string,
    providedPageToken?: string
  ) {
    const fbPage = db
      .prepare('SELECT * FROM facebook_pages WHERE user_id = ? AND page_id = ? LIMIT 1')
      .get(userId, pageIdParam) as any | undefined;
    const fbAcc = db
      .prepare("SELECT * FROM connected_accounts WHERE user_id = ? AND platform = 'facebook' LIMIT 1")
      .get(userId) as any | undefined;
    const igAcc = db
      .prepare("SELECT * FROM connected_accounts WHERE user_id = ? AND platform = 'instagram' LIMIT 1")
      .get(userId) as any | undefined;

    const pageId = fbPage?.page_id || pageIdParam;
    const pageToken = String(
      providedPageToken || fbPage?.page_access_token || fbAcc?.access_token || ''
    ).trim();
    const shouldCallLive =
      Boolean(providedPageToken) || (fbAcc?.mode === 'live_api' && Boolean(pageToken));
    const endpointUrl = `https://graph.facebook.com/v27.0/${encodeURIComponent(
      pageId
    )}?fields=instagram_business_account`;

    const nowIso = new Date().toISOString();

    if (shouldCallLive && pageToken) {
      let resp = await fetch(
        `https://graph.facebook.com/v27.0/${encodeURIComponent(
          pageId
        )}?fields=${encodeURIComponent(
          'instagram_business_account{id,username,name,followers_count,profile_picture_url}'
        )}&access_token=${encodeURIComponent(pageToken)}`
      );
      let data = (await resp.json()) as any;
      if (!resp.ok) {
        // Fallback to bare fields=instagram_business_account
        resp = await fetch(`${endpointUrl}&access_token=${encodeURIComponent(pageToken)}`);
        data = (await resp.json()) as any;
      }

      if (!resp.ok) {
        const err: any = new Error(
          data?.error?.message || 'Failed to query instagram_business_account from Facebook Page.'
        );
        err.statusCode = 400;
        throw err;
      }

      const igObj = data?.instagram_business_account;
      if (!igObj?.id) {
        const err: any = new Error(
          `Facebook Page ${pageId} does not have a linked Instagram Business Account yet.`
        );
        err.statusCode = 404;
        throw err;
      }

      const igId = String(igObj.id);
      const igUsername = igObj.username
        ? String(igObj.username).startsWith('@')
          ? String(igObj.username)
          : `@${igObj.username}`
        : igAcc?.account_handle || '@instagram_business';
      const igName = String(igObj.name || fbPage?.page_name || igAcc?.account_name || 'Instagram Business');
      const igFollowers = Number(igObj.followers_count || igAcc?.followers_count || 0);

      if (fbPage) {
        db.prepare(
          'UPDATE facebook_pages SET instagram_business_account_id = ?, updated_at = ? WHERE user_id = ? AND page_id = ?'
        ).run(igId, nowIso, userId, pageId);
      }

      const igProfileUrl = igObj.username
        ? `https://www.instagram.com/${String(igObj.username).replace(/^@/, '')}/`
        : '';

      db.prepare(`
        UPDATE connected_accounts
        SET connected = 1,
            bridge_enabled = 1,
            account_handle = ?,
            account_name = ?,
            profile_url = COALESCE(NULLIF(?, ''), profile_url),
            followers_count = ?,
            external_account_id = ?,
            access_token = ?,
            refresh_token = 'fb_page_linked',
            account_type = 'BUSINESS',
            mode = 'live_api',
            connected_at = COALESCE(connected_at, ?)
        WHERE user_id = ? AND platform = 'instagram'
      `).run(igUsername, igName, igProfileUrl, igFollowers, igId, pageToken, nowIso, userId);

      const updatedIg = db
        .prepare("SELECT * FROM connected_accounts WHERE user_id = ? AND platform = 'instagram'")
        .get(userId);

      return {
        source: 'facebook_graph_api' as const,
        endpointUrl,
        id: pageId,
        instagram_business_account: {
          id: igId,
          username: igUsername,
          name: igName,
          followers_count: igFollowers,
        },
        instagramAccount: updatedIg ? mapAccountRow(updatedIg) : null,
        pages: getFacebookPagesForUser(userId),
      };
    }

    // Sandbox resolution when no live Page Access Token is configured yet
    const igId =
      fbPage?.instagram_business_account_id ||
      (igAcc?.external_account_id && !String(igAcc.external_account_id).startsWith('ext_')
        ? igAcc.external_account_id
        : `178414${String(Math.floor(1000000000 + Math.random() * 8999999999))}`);
    const igHandle =
      igAcc?.account_handle ||
      `@${String(fbPage?.page_name || fbAcc?.account_name || 'creator')
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, '')}`;
    const igName = igAcc?.account_name || fbPage?.page_name || 'Instagram Business';
    const igFollowers = Number(igAcc?.followers_count || fbPage?.followers_count || 12400);

    if (fbPage) {
      db.prepare(
        'UPDATE facebook_pages SET instagram_business_account_id = ?, updated_at = ? WHERE user_id = ? AND page_id = ?'
      ).run(igId, nowIso, userId, pageId);
    }

    db.prepare(`
      UPDATE connected_accounts
      SET connected = 1,
          bridge_enabled = 1,
          account_handle = ?,
          account_name = ?,
          followers_count = ?,
          external_account_id = ?,
          refresh_token = 'fb_page_linked',
          account_type = 'BUSINESS',
          connected_at = COALESCE(connected_at, ?)
      WHERE user_id = ? AND platform = 'instagram'
    `).run(igHandle, igName, igFollowers, igId, nowIso, userId);

    const updatedIg = db
      .prepare("SELECT * FROM connected_accounts WHERE user_id = ? AND platform = 'instagram'")
      .get(userId);

    return {
      source: 'sandbox' as const,
      endpointUrl,
      id: pageId,
      instagram_business_account: {
        id: igId,
        username: igHandle,
        name: igName,
        followers_count: igFollowers,
      },
      instagramAccount: updatedIg ? mapAccountRow(updatedIg) : null,
      pages: getFacebookPagesForUser(userId),
    };
  }

  // Explicit GET /v27.0/{page-id}?fields=instagram_business_account&access_token={page-access-token}
  app.get('/api/v27.0/:pageId', requireAuth, async (req: AuthedRequest, res) => {
    const pageId = String(req.params.pageId || '').trim();
    const fields = String(req.query.fields || '');
    if (!pageId) {
      res.status(400).json({ error: 'page-id is required' });
      return;
    }
    if (!fields.includes('instagram_business_account')) {
      res.status(400).json({
        error: 'Specify ?fields=instagram_business_account to resolve the linked Instagram Business Account.',
      });
      return;
    }
    try {
      const providedToken =
        typeof req.query.access_token === 'string' ? req.query.access_token.trim() : undefined;
      const result = await fetchAndLinkInstagramBusinessAccount(req.userId!, pageId, providedToken);
      res.json(result);
    } catch (err: any) {
      res.status(err?.statusCode || 502).json({
        error: err?.message || 'Failed to resolve instagram_business_account for Page.',
      });
    }
  });

  // POST variant for browser UI calls without putting page-access-token in URL
  app.post(
    '/api/accounts/facebook/pages/:pageId/instagram-business',
    requireAuth,
    async (req: AuthedRequest, res) => {
      const pageId = String(req.params.pageId || '').trim();
      if (!pageId) {
        res.status(400).json({ error: 'pageId is required' });
        return;
      }
      try {
        const providedToken =
          typeof req.body?.pageAccessToken === 'string'
            ? req.body.pageAccessToken.trim()
            : undefined;
        const result = await fetchAndLinkInstagramBusinessAccount(
          req.userId!,
          pageId,
          providedToken
        );
        res.json(result);
      } catch (err: any) {
        res.status(err?.statusCode || 502).json({
          error: err?.message || 'Failed to link instagram_business_account from Facebook Page.',
        });
      }
    }
  );

  app.post('/api/accounts/facebook/pages/select', requireAuth, (req: AuthedRequest, res) => {
    const pageId = String(req.body?.pageId || '').trim();
    if (!pageId) {
      res.status(400).json({ error: 'pageId is required' });
      return;
    }
    const updated = setActiveFacebookPage(req.userId!, pageId);
    if (!updated) {
      res.status(404).json({ error: 'Facebook Page not found' });
      return;
    }
    const pages = getFacebookPagesForUser(req.userId!);
    res.json({ account: updated, pages });
  });

  // Sandbox / Direct OAuth Connect or Update
  app.post('/api/accounts/:platform/connect', requireAuth, (req: AuthedRequest, res) => {
    const platform = String(req.params.platform || '');
    if (!isValidPlatform(platform)) {
      res.status(400).json({ error: 'Unsupported platform' });
      return;
    }

    const access = checkPlatformAccessForUser(req.userId!, platform);
    if (!access.ok) {
      res.status(access.status).json({ error: access.error, code: access.code });
      return;
    }

    const rawHandle = String(req.body?.accountHandle || '').trim();
    const accountName = String(req.body?.accountName || '').trim() || 'Creator Channel';
    const followersCount = Math.max(0, Number(req.body?.followersCount) || 12400);

    if (!rawHandle) {
      res.status(400).json({ error: 'Account handle or username is required.' });
      return;
    }

    const handle = rawHandle.startsWith('@') ? rawHandle : `@${rawHandle}`;
    const connectedAt = new Date().toISOString();
    const externalId = `ext_${platform}_${crypto.randomBytes(4).toString('hex')}`;

    if (platform === 'facebook') {
      saveFacebookPages(
        req.userId!,
        [
          {
            pageId: externalId,
            pageName: accountName,
            category: 'Digital Creator',
            accessToken: '',
            followersCount,
          },
          {
            pageId: `${externalId}_studio`,
            pageName: `${accountName} Studio`,
            category: 'Media Production',
            accessToken: '',
            followersCount: Math.round(followersCount * 0.65),
          },
        ],
        'sandbox'
      );
    } else {
      db.prepare(`
        UPDATE connected_accounts
        SET connected = 1,
            account_handle = ?,
            account_name = ?,
            followers_count = ?,
            external_account_id = ?,
            mode = 'sandbox',
            connected_at = ?
        WHERE user_id = ? AND platform = ?
      `).run(
        handle,
        accountName,
        followersCount,
        externalId,
        connectedAt,
        req.userId,
        platform
      );
    }

    const updated = db
      .prepare('SELECT * FROM connected_accounts WHERE user_id = ? AND platform = ?')
      .get(req.userId, platform);
    res.json({ account: mapAccountRow(updated) });
  });

  app.post('/api/accounts/:platform/disconnect', requireAuth, (req: AuthedRequest, res) => {
    const platform = String(req.params.platform || '');
    if (!isValidPlatform(platform)) {
      res.status(400).json({ error: 'Unsupported platform' });
      return;
    }

    db.prepare(`
      UPDATE connected_accounts
      SET connected = 0, access_token = NULL, refresh_token = NULL, connected_at = NULL, external_account_id = NULL, account_type = ''
      WHERE user_id = ? AND platform = ?
    `).run(req.userId, platform);

    if (platform === 'facebook') {
      db.prepare('DELETE FROM facebook_pages WHERE user_id = ?').run(req.userId);
    }

    const updated = db
      .prepare('SELECT * FROM connected_accounts WHERE user_id = ? AND platform = ?')
      .get(req.userId, platform);
    res.json({ account: mapAccountRow(updated) });
  });

  // Verify whether connected Instagram account is switched to Creator (MEDIA_CREATOR) or Business (BUSINESS)
  app.post('/api/accounts/instagram/verify-professional', requireAuth, async (req: AuthedRequest, res) => {
    const row = db
      .prepare("SELECT * FROM connected_accounts WHERE user_id = ? AND platform = 'instagram'")
      .get(req.userId) as any;

    if (!row || !row.connected) {
      res.json({
        account: row ? mapAccountRow(row) : null,
        isProfessional: false,
        accountType: 'NOT_CONNECTED',
        message:
          'Kont Instagram la poko konekte. Chanje kont Instagram ou an sou mòd Creator oswa Business gratis nan paramèt aplikasyon Instagram nan, epi klike Konekte.',
      });
      return;
    }

    if (row.mode !== 'live_api' || !row.access_token) {
      res.json({
        account: mapAccountRow(row),
        isProfessional: false,
        accountType: String(row.account_type || 'PREVIEW'),
        message:
          'Kont sa a poko konekte nèt. Mete kont Instagram ou sou mòd Creator oswa Business (gratis nan paramèt Instagram), epi konekte l dirèkteman oswa lye l via Paj Facebook ou.',
      });
      return;
    }

    try {
      if (row.refresh_token === 'fb_page_linked' && row.external_account_id) {
        const fbResp = await fetch(
          `https://graph.facebook.com/v27.0/${encodeURIComponent(
            String(row.external_account_id)
          )}?fields=id,username,name,followers_count&access_token=${encodeURIComponent(
            String(row.access_token)
          )}`
        );
        const fbData = (await fbResp.json()) as any;
        if (!fbResp.ok || !fbData?.id) {
          res.json({
            account: mapAccountRow(row),
            isProfessional: false,
            accountType: 'TOKEN_ERROR',
            message:
              fbData?.error?.message ||
              'Koneksyon Facebook/Instagram Business lan ekspire oswa Paj la pa lye ankò. Re-senkronize Paj Facebook ou a.',
          });
          return;
        }

        const igHandle = fbData.username
          ? `@${String(fbData.username).replace(/^@/, '')}`
          : row.account_handle;
        const igName = fbData.name ? String(fbData.name) : row.account_name;
        const igFollowers =
          fbData.followers_count !== undefined
            ? Number(fbData.followers_count || 0)
            : Number(row.followers_count || 0);

        db.prepare(`
          UPDATE connected_accounts
          SET account_type = 'BUSINESS',
              account_handle = COALESCE(NULLIF(?, ''), account_handle),
              account_name = COALESCE(NULLIF(?, ''), account_name),
              followers_count = CASE WHEN ? > 0 THEN ? ELSE followers_count END
          WHERE user_id = ? AND platform = 'instagram'
        `).run(igHandle, igName, igFollowers, igFollowers, req.userId);

        const refreshed = db
          .prepare("SELECT * FROM connected_accounts WHERE user_id = ? AND platform = 'instagram'")
          .get(req.userId);

        res.json({
          account: mapAccountRow(refreshed),
          isProfessional: true,
          accountType: 'BUSINESS',
          message:
            'Verifye! Kont Instagram ou lye ak Paj Facebook ou sou mòd Business (BUSINESS) epi li prè pou piblikasyon ak estatistik reyèl.',
        });
        return;
      }

      const igResp = await fetch(
        `https://graph.instagram.com/me?fields=user_id,username,name,account_type,followers_count&access_token=${encodeURIComponent(
          String(row.access_token)
        )}`
      );
      const igData = (await igResp.json()) as any;
      if (!igResp.ok) {
        res.json({
          account: mapAccountRow(row),
          isProfessional: false,
          accountType: 'API_ERROR',
          message:
            igData?.error?.message ||
            'Instagram pa kapab li pwofil sa a. Asire w kont ou an sou mòd Creator oswa Business epi rekonekte kont ou.',
        });
        return;
      }

      const acctType = String(igData.account_type || '').toUpperCase() || 'PERSONAL';
      const isProfessional = acctType === 'BUSINESS' || acctType === 'MEDIA_CREATOR';
      const igUserId = String(igData.user_id || igData.id || row.external_account_id || '');
      const igHandle = igData.username
        ? `@${String(igData.username).replace(/^@/, '')}`
        : row.account_handle;
      const igName = igData.name ? String(igData.name) : row.account_name;
      const igFollowers =
        igData.followers_count !== undefined
          ? Number(igData.followers_count || 0)
          : Number(row.followers_count || 0);

      db.prepare(`
        UPDATE connected_accounts
        SET account_type = ?,
            external_account_id = COALESCE(NULLIF(?, ''), external_account_id),
            account_handle = COALESCE(NULLIF(?, ''), account_handle),
            account_name = COALESCE(NULLIF(?, ''), account_name),
            followers_count = CASE WHEN ? > 0 THEN ? ELSE followers_count END
        WHERE user_id = ? AND platform = 'instagram'
      `).run(acctType, igUserId, igHandle, igName, igFollowers, igFollowers, req.userId);

      const refreshed = db
        .prepare("SELECT * FROM connected_accounts WHERE user_id = ? AND platform = 'instagram'")
        .get(req.userId);

      res.json({
        account: mapAccountRow(refreshed),
        isProfessional,
        accountType: acctType,
        message: isProfessional
          ? `Verifye! Kont ou sou mòd ${
              acctType === 'MEDIA_CREATOR' ? 'Creator' : 'Business'
            } — li prè pou pibliye dirèkteman depi INFLU.`
          : 'Kont ou an toujou sou mòd Pèsonèl. Swiv 4 etap gratis yo nan paramèt Instagram pou pase l sou Creator oswa Business, epi reverifye.',
      });
    } catch (err: any) {
      res.status(502).json({
        error: err?.message || 'Erè pandan verifikasyon kont Instagram la.',
      });
    }
  });

  // Save full user network profile & bind into Influ publishing bridge
  app.put('/api/accounts/:platform/profile', requireAuth, (req: AuthedRequest, res) => {
    const platform = String(req.params.platform || '');
    if (!isValidPlatform(platform)) {
      res.status(400).json({ error: 'Unsupported platform' });
      return;
    }

    const rawHandle = String(req.body?.accountHandle || '').trim();
    const accountName = String(req.body?.accountName || '').trim();
    const profileUrl = String(req.body?.profileUrl || '').trim();
    const networkBio = String(req.body?.networkBio || '').trim();
    const followersCount = Math.max(0, Number(req.body?.followersCount) || 0);
    const externalAccountId = String(req.body?.externalAccountId || '').trim() || null;
    const accessToken = String(req.body?.accessToken || '').trim();
    const bridgeEnabled = req.body?.bridgeEnabled === false ? 0 : 1;
    const connected = req.body?.connected === false ? 0 : 1;

    if (connected) {
      const access = checkPlatformAccessForUser(req.userId!, platform);
      if (!access.ok) {
        res.status(access.status).json({ error: access.error, code: access.code });
        return;
      }
    }

    if (connected && !rawHandle) {
      res.status(400).json({ error: 'Account handle or username is required to link this network.' });
      return;
    }

    if (profileUrl && !/^https?:\/\//i.test(profileUrl)) {
      res.status(400).json({ error: 'Profile URL must start with http:// or https://' });
      return;
    }

    const handle =
      rawHandle && !rawHandle.startsWith('@') && !rawHandle.startsWith('/') && !rawHandle.startsWith('in/')
        ? `@${rawHandle}`
        : rawHandle;
    const nowIso = new Date().toISOString();

    const existing = db
      .prepare('SELECT * FROM connected_accounts WHERE user_id = ? AND platform = ?')
      .get(req.userId, platform) as any;

    const nextMode = accessToken
      ? 'live_api'
      : existing?.mode === 'live_api' && existing?.access_token
        ? 'live_api'
        : 'sandbox';

    db.prepare(`
      UPDATE connected_accounts
      SET connected = ?,
          account_handle = ?,
          account_name = ?,
          profile_url = ?,
          network_bio = ?,
          followers_count = ?,
          external_account_id = COALESCE(?, external_account_id, ?),
          access_token = COALESCE(NULLIF(?, ''), access_token),
          bridge_enabled = ?,
          mode = ?,
          connected_at = CASE WHEN ? = 1 THEN COALESCE(connected_at, ?) ELSE NULL END
      WHERE user_id = ? AND platform = ?
    `).run(
      connected,
      handle,
      accountName || handle,
      profileUrl,
      networkBio,
      followersCount,
      externalAccountId,
      `ext_${platform}_${crypto.randomBytes(4).toString('hex')}`,
      accessToken,
      bridgeEnabled,
      nextMode,
      connected,
      nowIso,
      req.userId,
      platform
    );

    if (platform === 'facebook' && connected) {
      if (accessToken) {
        db.prepare(
          "UPDATE connected_accounts SET user_access_token = ? WHERE user_id = ? AND platform = 'facebook'"
        ).run(accessToken, req.userId);
      }
      saveFacebookPages(
        req.userId!,
        [
          {
            pageId: externalAccountId || existing?.external_account_id || `ext_facebook_${crypto.randomBytes(4).toString('hex')}`,
            pageName: accountName || handle || 'Facebook Page',
            category: 'Creator Page',
            accessToken: accessToken || existing?.access_token || '',
            followersCount,
          },
        ],
        nextMode
      );
    }

    const updated = db
      .prepare('SELECT * FROM connected_accounts WHERE user_id = ? AND platform = ?')
      .get(req.userId, platform);
    res.json({ account: mapAccountRow(updated) });
  });

  // Connect allowed networks in one click based on active subscription plan
  app.post('/api/accounts/connect-all', requireAuth, (req: AuthedRequest, res) => {
    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId) as any;
    if (!userRow) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const allowedPlatforms = getAllowedPlatformsForUser(userRow);
    if (allowedPlatforms.length === 0) {
      res.status(403).json({
        error: 'Chwazi yon plan peye (1,000 Gdes/$1.43 USD oswa 2,000 Gdes/$2.86 USD) pou konekte API rezo sosyal yo.',
        code: 'PLAN_REQUIRED',
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const baseHandle = userRow.handle || '@creator';
    const baseName = userRow.display_name || 'Creator';

    const updateStmt = db.prepare(`
      UPDATE connected_accounts
      SET connected = 1,
          account_handle = CASE WHEN account_handle = '' THEN ? ELSE account_handle END,
          account_name = CASE WHEN account_name = '' THEN ? ELSE account_name END,
          profile_url = CASE WHEN profile_url = '' THEN ? ELSE profile_url END,
          network_bio = CASE WHEN network_bio = '' THEN ? ELSE network_bio END,
          external_account_id = COALESCE(external_account_id, ?),
          bridge_enabled = 1,
          connected_at = COALESCE(connected_at, ?)
      WHERE user_id = ? AND platform = ?
    `);

    const tx = db.transaction(() => {
      for (const platform of allowedPlatforms) {
        const cleanSlug = baseHandle.replace(/^[@/]+/, '');
        const domain =
          platform === 'facebook'
            ? ''
            : platform === 'x'
              ? `https://x.com/${cleanSlug}`
              : platform === 'youtube'
                ? `https://www.youtube.com/@${cleanSlug}`
                : platform === 'linkedin'
                  ? `https://www.linkedin.com/in/${cleanSlug}`
                  : platform === 'tiktok'
                    ? `https://www.tiktok.com/@${cleanSlug}`
                    : platform === 'twitch'
                      ? `https://www.twitch.tv/${cleanSlug}`
                      : platform === 'pinterest'
                        ? `https://www.pinterest.com/${cleanSlug}/`
                        : `https://www.instagram.com/${cleanSlug}/`;

        updateStmt.run(
          platform === 'linkedin' ? `in/${cleanSlug}` : baseHandle,
          `${baseName} (${getPlatformDisplayName(platform)})`,
          domain,
          userRow.bio || 'Connected via Influ cross-publishing bridge.',
          `ext_${platform}_${crypto.randomBytes(4).toString('hex')}`,
          nowIso,
          req.userId,
          platform
        );
      }
    });
    tx();

    const rows = db
      .prepare('SELECT * FROM connected_accounts WHERE user_id = ?')
      .all(req.userId) as any[];
    res.json({ accounts: rows.map(mapAccountRow), allowedPlatforms });
  });

  // --- Detached Super Admin Portal Routes (Strictly gated to nickdoubleface@gmail.com) ---
  app.get('/api/admin/bootstrap-status', (_req, res) => {
    const adminRow = db
      .prepare('SELECT id, email, password_hash FROM users WHERE LOWER(email) = ?')
      .get(SUPER_ADMIN_EMAIL) as { id: string; email: string; password_hash: string } | undefined;

    res.json({
      superAdminEmail: SUPER_ADMIN_EMAIL,
      claimed: Boolean(adminRow?.password_hash),
      hasEnvPasscode: Boolean(process.env.ADMIN_PASSCODE),
    });
  });

  app.post('/api/admin/claim', authLimiter, (req, res) => {
    if (process.env.ADMIN_PASSCODE) {
      res.status(400).json({ error: 'ADMIN_PASSCODE secret is configured; sign in using the passcode.' });
      return;
    }

    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (email !== SUPER_ADMIN_EMAIL) {
      res.status(403).json({ error: `Only ${SUPER_ADMIN_EMAIL} can claim Super Admin access.` });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Choose a Super Admin password with at least 8 characters.' });
      return;
    }

    const adminRow = db
      .prepare('SELECT * FROM users WHERE LOWER(email) = ?')
      .get(SUPER_ADMIN_EMAIL) as any;
    if (!adminRow) {
      res.status(404).json({ error: 'Super Admin record not found.' });
      return;
    }
    if (adminRow.password_hash) {
      res.status(409).json({ error: 'Super Admin credentials already claimed. Please sign in.' });
      return;
    }

    const passwordHash = hashPassword(password);
    db.prepare("UPDATE users SET password_hash = ?, role = 'super_admin' WHERE id = ?").run(
      passwordHash,
      adminRow.id
    );
    updateUserPeriphery(adminRow.id, computeNetworkPeripheryHash(req));
    const token = createSession(adminRow.id);
    setSessionCookie(req, res, token);
    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(adminRow.id);
    res.json({ token, user: mapUserRow(updated) });
  });

  app.post('/api/admin/login', authLimiter, (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    const adminRow = db
      .prepare('SELECT * FROM users WHERE LOWER(email) = ?')
      .get(email) as any;

    if (!adminRow || (adminRow.role !== 'super_admin' && adminRow.role !== 'admin')) {
      res.status(403).json({ error: 'Restricted to authorized Influ Administrators.' });
      return;
    }

    if (adminRow.account_status === 'suspended') {
      res.status(403).json({ error: 'This administrator account has been suspended.' });
      return;
    }

    const envPass = process.env.ADMIN_PASSCODE;
    let valid = false;
    if (email === SUPER_ADMIN_EMAIL && envPass && envPass.length > 0) {
      valid = timingSafeTokenEqual(password, envPass);
    } else if (adminRow.password_hash) {
      valid = verifyPassword(password, adminRow.password_hash);
    } else {
      res.status(400).json({ error: 'Administrator password not set yet. Complete initial setup first.' });
      return;
    }

    if (!valid) {
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }

    updateUserPeriphery(adminRow.id, computeNetworkPeripheryHash(req));
    const token = createSession(adminRow.id);
    setSessionCookie(req, res, token);
    res.json({ token, user: mapUserRow(adminRow) });
  });

  app.get('/api/admin/overview', requireAuth, requireAdmin, (req, res) => {
    const totalUsers = (db.prepare('SELECT COUNT(*) as c FROM users').get() as any).c;
    const totalPosts = (db.prepare('SELECT COUNT(*) as c FROM posts').get() as any).c;
    const publishedPosts = (
      db.prepare("SELECT COUNT(*) as c FROM posts WHERE status = 'published'").get() as any
    ).c;
    const connectedAccountsCount = (
      db.prepare('SELECT COUNT(*) as c FROM connected_accounts WHERE connected = 1').get() as any
    ).c;
    const liveStreamsCount = (db.prepare('SELECT COUNT(*) as c FROM live_streams').get() as any).c;
    const activeChristmasCount = (
      db.prepare("SELECT COUNT(*) as c FROM users WHERE subscription_plan = 'christmas_apk' AND subscription_status = 'active' AND is_vip = 0 AND role = 'creator'").get() as any
    ).c;
    const activeStarterCount = (
      db.prepare("SELECT COUNT(*) as c FROM users WHERE subscription_plan = 'starter_500' AND subscription_status = 'active' AND is_vip = 0 AND role = 'creator'").get() as any
    ).c;
    const activeProCount = (
      db.prepare("SELECT COUNT(*) as c FROM users WHERE subscription_plan = 'pro_1000' AND subscription_status = 'active' AND is_vip = 0 AND role = 'creator'").get() as any
    ).c;
    const pendingPaymentsCount = (
      db.prepare("SELECT COUNT(*) as c FROM plan_payments WHERE status = 'pending'").get() as any
    ).c;
    const monthlyRevenueHtg = activeStarterCount * 1000 + activeProCount * 2000;
    const customNetworks = getCustomNetworks();
    const promotions = getPromotionCampaigns();
    const notifications = getAllNotificationsAdmin();
    const supportTickets = getAllSupportTicketsAdmin();
    const masterControls = getMasterAppControls();
    const ads = getAds();
    const adRequests = getAllAdRequestsAdmin();
    const pendingAdRequestsCount = adRequests.filter(
      (r) => r.status === 'pending' || r.status === 'under_review'
    ).length;
    const christmasConfig = getChristmasPromoConfig(getAppUrl(req));
    const openSupportTicketsCount = supportTickets.filter((t) => t.status === 'open').length;

    const isPrimarySuperAdmin =
      (req as AuthedRequest).userEmail?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
    const influMonetization = isPrimarySuperAdmin ? getInfluMonetizationSummary(getAppUrl(req)) : null;

    const users = db
      .prepare(`
        SELECT u.id, u.email, u.role, u.is_vip, u.influ_publish_access, u.influ_admission_status,
               u.influ_admission_note, u.display_name, u.handle, u.auth_provider, u.created_at,
               u.subscription_plan, u.subscription_status, u.account_status,
               COALESCE((SELECT cw.credits_balance FROM creator_wallets cw WHERE cw.user_id = u.id), 0) as credits_balance,
               (SELECT COUNT(*) FROM connected_accounts ca WHERE ca.user_id = u.id AND ca.connected = 1) as connected_count,
               (SELECT COUNT(*) FROM posts p WHERE p.user_id = u.id) as posts_count
        FROM users u
        ORDER BY u.created_at DESC
      `)
      .all() as any[];

    const recentPosts = db
      .prepare(`
        SELECT p.id, p.user_id, u.email as user_email, u.display_name, p.format, p.content_category, p.auto_promoted, p.title, p.content, p.status, p.created_at,
               (SELECT COUNT(*) FROM post_platform_statuses pps WHERE pps.post_id = p.id) as platforms_count
        FROM posts p
        JOIN users u ON u.id = p.user_id
        ORDER BY p.created_at DESC
        LIMIT 30
      `)
      .all() as any[];

    const liveSessionsRows = db
      .prepare(`
        SELECT ls.*, u.email as user_email, u.display_name
        FROM live_streams ls
        JOIN users u ON u.id = ls.user_id
        ORDER BY CASE WHEN ls.status = 'live' THEN 0 ELSE 1 END, COALESCE(ls.started_at, '') DESC
        LIMIT 20
      `)
      .all() as any[];

    res.json({
      stats: {
        totalUsers,
        totalPosts,
        publishedPosts,
        connectedAccountsCount,
        liveStreamsCount,
        activeChristmasCount,
        activeStarterCount,
        activeProCount,
        monthlyRevenueHtg,
        pendingPaymentsCount,
        promotionsCount: promotions.length,
        customNetworksCount: customNetworks.length,
        openSupportTicketsCount,
        notificationsCount: notifications.length,
        influNetworkPostsCount: influMonetization?.totalNetworkPosts || 0,
        influSubscribersCount: influMonetization?.totalSubscribers || 0,
        influRevenueHtg: influMonetization?.totalRevenueHtg || 0,
        adsCount: ads.length,
        adClicksCount: ads.reduce((sum, a) => sum + a.clicks, 0),
        pendingAdRequestsCount,
      },
      users: users.map((u) => {
        const mapped = mapUserRow(u);
        return {
          id: mapped.id,
          email: mapped.email,
          role: mapped.role,
          isVip: mapped.isVip,
          canPublishToInflu: mapped.canPublishToInflu,
          influAdmissionStatus: mapped.influAdmissionStatus,
          influAdmissionNote: mapped.influAdmissionNote,
          displayName: mapped.displayName,
          handle: mapped.handle,
          authProvider: mapped.authProvider,
          subscriptionPlan: mapped.subscriptionPlan,
          subscriptionStatus: mapped.subscriptionStatus,
          accountStatus: mapped.accountStatus,
          apkShareCount: mapped.apkShareCount,
          creditsBalance: Number(Number(u.credits_balance || 0).toFixed(2)),
          connectedCount: Number(u.connected_count || 0),
          postsCount: Number(u.posts_count || 0),
          createdAt: mapped.createdAt,
        };
      }),
      recentPosts: recentPosts.map((p) => ({
        id: p.id,
        userId: p.user_id,
        userEmail: p.user_email,
        displayName: p.display_name,
        format: p.format,
        contentCategory: p.content_category || 'general',
        autoPromoted: Boolean(p.auto_promoted),
        title: p.title,
        content: p.content,
        status: p.status,
        platformsCount: Number(p.platforms_count || 0),
        createdAt: p.created_at,
      })),
      payments: getPlanPayments(),
      paymentConfig: getPaymentConfig(),
      creditPricing: getCreditPricingConfig(),
      creditTransactions: isPrimarySuperAdmin ? listCreditTransactions(80) : undefined,
      liveSessions: liveSessionsRows.map((ls) => ({
        id: ls.id,
        userId: ls.user_id,
        userEmail: ls.user_email,
        displayName: ls.display_name,
        title: ls.title,
        platforms: JSON.parse(ls.platforms || '[]'),
        status: ls.status,
        peakViewers: Number(ls.peak_viewers || 0),
        startedAt: ls.started_at ?? null,
      })),
      promotions,
      customNetworks,
      notifications,
      supportTickets,
      masterControls,
      auditLogs: getAdminAuditLogs(),
      disabledPlatforms: getDisabledPlatforms(),
      envReadiness: {
        ...SocialPublisherService.getEnvReadiness(),
        serpApi: isSerpApiConfigured(),
      },
      metaConfigId: getActiveMetaConfigId(),
      tiktokVerificationFiles: getTikTokVerificationFiles(),
      domainVerification: getDomainVerificationTokens(),
      influMonetization: isPrimarySuperAdmin ? influMonetization : undefined,
      kryptinfluWallet: isPrimarySuperAdmin ? getKryptinfluWalletSummary() : undefined,
      contentTransactions: isPrimarySuperAdmin ? listContentTransactions(80) : undefined,
      creatorWithdrawals: isPrimarySuperAdmin ? listAllCreatorWithdrawals(60) : undefined,
      ...(isPrimarySuperAdmin
        ? (() => {
            const safetyData = getAdminSafetyModerationData();
            const activityRecovery = getPlatformActivityAndRecoverySummary();
            return {
              influSafetyIncidents: safetyData.incidents,
              influAbuseReports: safetyData.reports,
              visitorsOverview: getAdminVisitorsOverview(),
              platformActivity: activityRecovery.platformActivity,
              recoverySummary: activityRecovery.recoverySummary,
            };
          })()
        : {}),
      ads,
      adRequests,
      christmasConfig,
      domainConfig: getCustomDomainConfig(),
      appUrl: getAppUrl(req),
      canonicalDomainUrl: getCanonicalAppUrl(req),
    });
  });

  app.post('/api/admin/recovery/snapshot', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    if (req.userEmail?.toLowerCase() !== SUPER_ADMIN_EMAIL.toLowerCase()) {
      res.status(403).json({ error: 'Sèl Super Admin ki ka kreye snapshot rekiperasyon an.' });
      return;
    }
    const result = createRecoverySnapshot();
    logAdminAction(
      req.userEmail || SUPER_ADMIN_EMAIL,
      'RECOVERY_SNAPSHOT_CREATED',
      'database',
      result.filename,
      `WAL checkpointed + backup ${result.filename} (${result.sizeBytes} bytes)`
    );
    res.json(result);
  });

  app.get('/api/admin/recovery/export', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    if (req.userEmail?.toLowerCase() !== SUPER_ADMIN_EMAIL.toLowerCase()) {
      res.status(403).json({ error: 'Sèl Super Admin ki ka telechaje backup la.' });
      return;
    }
    const dump = exportRecoveryDump();
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="influ-recovery-backup-${stamp}.json"`
    );
    res.send(JSON.stringify(dump, null, 2));
  });

  app.get('/api/admin/ads', requireAuth, requireAdmin, (_req, res) => {
    res.json({ ads: getAds() });
  });

  app.get('/api/admin/ad-requests', requireAuth, requireAdmin, (_req, res) => {
    res.json({ requests: getAllAdRequestsAdmin() });
  });

  app.post('/api/admin/ad-requests/:id/review', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const id = String(req.params.id || '').trim();
    const statusRaw = String(req.body?.status || '').trim();
    if (!['pending', 'under_review', 'approved', 'rejected'].includes(statusRaw)) {
      res.status(400).json({ error: 'Estati revizyon pa valid.' });
      return;
    }
    const adminNote = String(req.body?.adminNote || '').trim();
    const updated = reviewAdRequest(id, {
      status: statusRaw as AdRequestStatus,
      adminNote,
      reviewedBy: req.userEmail || SUPER_ADMIN_EMAIL,
    });
    if (!updated) {
      res.status(404).json({ error: 'Demand piblisite pa jwenn.' });
      return;
    }
    logAdminAction(
      req.userEmail || SUPER_ADMIN_EMAIL,
      'REVIEW_AD_REQUEST',
      'ad_request',
      id,
      `Set ad request from ${updated.advertiserName} to ${updated.status}`
    );
    if (updated.contactEmail) {
      createNotification({
        title: `Estati Demand Piblisite: ${updated.status.toUpperCase()}`,
        message: adminNote
          ? `Demand piblisite pou "${updated.advertiserName}" mete ajou (${updated.status}): ${adminNote}`
          : `Demand piblisite pou "${updated.advertiserName}" mete ajou (${updated.status}).`,
        severity: updated.status === 'approved' ? 'success' : updated.status === 'rejected' ? 'warning' : 'info',
        targetAudience: 'user',
        targetEmail: updated.contactEmail,
        createdBy: req.userEmail || SUPER_ADMIN_EMAIL,
      });
    }
    res.json({ ok: true, request: updated });
  });

  app.post('/api/admin/ads', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const rawTitle = String(req.body?.title || '').trim();
    const imageUrl = safeMediaOrLinkUrl(req.body?.imageUrl);
    const videoUrl = safeMediaOrLinkUrl(req.body?.videoUrl);
    if (!rawTitle && !imageUrl && !videoUrl) {
      res.status(400).json({ error: 'Ajoute yon videyo, imaj oswa tit pou piblisite a.' });
      return;
    }
    const title = rawTitle || 'Piblisite';
    const placementRaw = String(req.body?.placement || 'all').trim();
    const placement = (
      ['all', 'dashboard', 'feed', 'public_feed'].includes(placementRaw) ? placementRaw : 'all'
    ) as 'all' | 'dashboard' | 'feed' | 'public_feed';

    const ad = createAd({
      title,
      description: String(req.body?.description || '').trim(),
      ctaLabel: String(req.body?.ctaLabel || 'Vizite').trim(),
      targetUrl: safeAdTargetUrl(req.body?.targetUrl),
      imageUrl,
      videoUrl,
      sponsorName: String(req.body?.sponsorName || 'Sponsorize').trim(),
      placement,
      active: req.body?.active !== false,
    });
    logAdminAction(
      req.userEmail || SUPER_ADMIN_EMAIL,
      'CREATE_AD',
      'ad_placement',
      ad.id,
      `Created ad "${ad.title}" (${ad.placement})`
    );
    res.status(201).json({ ad });
  });

  app.patch('/api/admin/ads/:id', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const id = String(req.params.id || '').trim();
    const existing = getAdById(id);
    if (!existing) {
      res.status(404).json({ error: 'Piblisite pa jwenn.' });
      return;
    }
    const placementRaw = req.body?.placement !== undefined ? String(req.body.placement).trim() : undefined;
    const ad = updateAd(id, {
      title: req.body?.title !== undefined ? String(req.body.title).trim() : undefined,
      description: req.body?.description !== undefined ? String(req.body.description).trim() : undefined,
      ctaLabel: req.body?.ctaLabel !== undefined ? String(req.body.ctaLabel).trim() : undefined,
      targetUrl: req.body?.targetUrl !== undefined ? safeAdTargetUrl(req.body.targetUrl) : undefined,
      imageUrl: req.body?.imageUrl !== undefined ? safeMediaOrLinkUrl(req.body.imageUrl) : undefined,
      videoUrl: req.body?.videoUrl !== undefined ? safeMediaOrLinkUrl(req.body.videoUrl) : undefined,
      sponsorName: req.body?.sponsorName !== undefined ? String(req.body.sponsorName).trim() : undefined,
      placement:
        placementRaw && ['all', 'dashboard', 'feed', 'public_feed'].includes(placementRaw)
          ? (placementRaw as 'all' | 'dashboard' | 'feed' | 'public_feed')
          : undefined,
      active: req.body?.active !== undefined ? Boolean(req.body.active) : undefined,
    });
    logAdminAction(
      req.userEmail || SUPER_ADMIN_EMAIL,
      'UPDATE_AD',
      'ad_placement',
      id,
      `Updated ad "${ad?.title}" (active=${ad?.active})`
    );
    res.json({ ad });
  });

  app.delete('/api/admin/ads/:id', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const id = String(req.params.id || '').trim();
    const ok = deleteAd(id);
    if (!ok) {
      res.status(404).json({ error: 'Piblisite pa jwenn.' });
      return;
    }
    logAdminAction(req.userEmail || SUPER_ADMIN_EMAIL, 'DELETE_AD', 'ad_placement', id, `Deleted ad ${id}`);
    res.json({ ok: true });
  });

  app.put('/api/admin/christmas-config', requireAuth, requireSuperAdmin, (req: AuthedRequest, res) => {
    const apkRaw =
      req.body?.apkDownloadUrl !== undefined ? String(req.body.apkDownloadUrl || '').trim() : undefined;
    const safeApk =
      apkRaw === undefined
        ? undefined
        : apkRaw === ''
          ? ''
          : safeMediaOrLinkUrl(apkRaw) || (apkRaw.startsWith('/') ? apkRaw : '');
    const config = setChristmasPromoConfig(
      {
        christmasPromoEnabled:
          req.body?.christmasPromoEnabled !== undefined ? Boolean(req.body.christmasPromoEnabled) : undefined,
        apkDownloadUrl: safeApk,
        ayrshareFutureMode:
          req.body?.ayrshareFutureMode !== undefined ? Boolean(req.body.ayrshareFutureMode) : undefined,
      },
      getAppUrl(req)
    );
    logAdminAction(
      req.userEmail || SUPER_ADMIN_EMAIL,
      'UPDATE_CHRISTMAS_CONFIG',
      'config',
      'christmas_promo',
      `Christmas=${config.christmasPromoEnabled}, AyrshareFuture=${config.ayrshareFutureMode}`
    );
    res.json({ ok: true, config });
  });

  app.put('/api/admin/config', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const metaConfigId = String(req.body?.metaConfigId || '').trim();
    if (!metaConfigId || !/^\d{6,30}$/.test(metaConfigId)) {
      res.status(400).json({ error: 'Enter a valid numeric Meta Configuration ID.' });
      return;
    }
    setAppSetting('meta_login_config_id', metaConfigId);
    logAdminAction(
      req.userEmail || SUPER_ADMIN_EMAIL,
      'UPDATE_META_CONFIG',
      'config',
      'meta_login_config_id',
      `Set Meta Config ID to ${metaConfigId}`
    );
    res.json({ ok: true, metaConfigId });
  });

  app.post('/api/admin/tiktok-verification', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const filename = path.basename(String(req.body?.filename || '').trim());
    const content = String(req.body?.content || '').trim().slice(0, 500);
    if (!TIKTOK_VERIFY_NAME_RE.test(filename)) {
      res.status(400).json({
        error: 'Non fichye a dwe kòmanse ak "tiktok" epi fini ak ".txt" (egz. tiktokAbCdEf12345.txt).',
      });
      return;
    }
    if (!content) {
      res.status(400).json({
        error: 'Kole kontni verifikasyon TikTok la (egz. tiktok-developers-site-verification=...).',
      });
      return;
    }

    const currentMap: Record<string, string> = {};
    for (const item of getTikTokVerificationFiles()) {
      currentMap[item.filename] = item.content;
    }
    currentMap[filename] = content;
    setAppSetting('tiktok_verify_files', JSON.stringify(currentMap));

    logAdminAction(
      req.userEmail || SUPER_ADMIN_EMAIL,
      'UPDATE_TIKTOK_VERIFICATION',
      'config',
      filename,
      `Added TikTok URL verification file ${filename}`
    );
    res.json({ ok: true, files: getTikTokVerificationFiles() });
  });

  app.delete('/api/admin/tiktok-verification/:filename', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const filename = path.basename(String(req.params.filename || '').trim());
    const currentMap: Record<string, string> = {};
    for (const item of getTikTokVerificationFiles()) {
      if (item.filename !== filename) {
        currentMap[item.filename] = item.content;
      }
    }
    setAppSetting('tiktok_verify_files', JSON.stringify(currentMap));
    logAdminAction(
      req.userEmail || SUPER_ADMIN_EMAIL,
      'DELETE_TIKTOK_VERIFICATION',
      'config',
      filename,
      `Removed TikTok URL verification file ${filename}`
    );
    res.json({ ok: true, files: getTikTokVerificationFiles() });
  });

  app.put('/api/admin/domain-verification', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const fields: Array<{ key: 'google' | 'pinterest' | 'facebook' | 'bing'; settingKey: string }> = [
      { key: 'google', settingKey: 'site_verify_google' },
      { key: 'pinterest', settingKey: 'site_verify_pinterest' },
      { key: 'facebook', settingKey: 'site_verify_facebook' },
      { key: 'bing', settingKey: 'site_verify_bing' },
    ];

    for (const f of fields) {
      if (req.body && f.key in req.body) {
        const rawVal = String(req.body[f.key] || '').trim();
        if (rawVal && !DOMAIN_VERIFY_TOKEN_RE.test(rawVal)) {
          res.status(400).json({
            error: `Kòd verifikasyon ${f.key} la pa valid (mete sèlman kòd content lan san baliz HTML).`,
          });
          return;
        }
        setAppSetting(f.settingKey, rawVal);
      }
    }

    logAdminAction(
      req.userEmail || SUPER_ADMIN_EMAIL,
      'UPDATE_DOMAIN_VERIFICATION',
      'config',
      'domain_verification',
      'Updated site verification meta tags (Google/Pinterest/Meta/Bing)'
    );
    res.json({ ok: true, domainVerification: getDomainVerificationTokens() });
  });

  app.put('/api/admin/domain-config', requireAuth, requireSuperAdmin, (req: AuthedRequest, res) => {
    const updated = setCustomDomainConfig({
      domain: req.body?.domain,
      httpsEnabled: req.body?.httpsEnabled,
      forceCanonicalShareLinks: req.body?.forceCanonicalShareLinks,
    });
    logAdminAction(
      req.userEmail || SUPER_ADMIN_EMAIL,
      'UPDATE_CUSTOM_DOMAIN',
      'config',
      updated.domain,
      `Configured canonical domain ${updated.canonicalUrl} (HTTPS: ${updated.httpsEnabled ? 'ON' : 'OFF'})`
    );
    res.json({ ok: true, domainConfig: updated });
  });

  app.post('/api/admin/admins', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const displayName = String(req.body?.displayName || '').trim();
    const password = String(req.body?.password || '');

    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'Valid administrator email is required.' });
      return;
    }

    const existing = db
      .prepare('SELECT * FROM users WHERE LOWER(email) = ?')
      .get(email) as any;

    if (existing) {
      if (String(existing.email).toLowerCase() === SUPER_ADMIN_EMAIL) {
        res.status(400).json({ error: 'Primary Super Admin is already configured.' });
        return;
      }
      db.prepare(`
        UPDATE users
        SET role = 'admin',
            is_vip = 1,
            subscription_plan = 'pro_1000',
            subscription_status = 'active',
            account_status = 'active'
        WHERE id = ?
      `).run(existing.id);

      logAdminAction(
        req.userEmail || SUPER_ADMIN_EMAIL,
        'CREATE_ADMIN',
        'user',
        existing.id,
        `Promoted ${email} to Admin (VIP Full Access)`
      );
      const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(existing.id);
      res.status(200).json({ user: mapUserRow(updated) });
      return;
    }

    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters for a new admin account.' });
      return;
    }

    const userId = `adm_${crypto.randomUUID()}`;
    const safeName = displayName || email.split('@')[0];
    const handle = `@${safeName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'admin'}`;
    const nowIso = new Date().toISOString();

    db.prepare(`
      INSERT INTO users (
        id, email, password_hash, role, is_vip, display_name, handle, bio, category,
        preferred_language, avatar_url, auth_provider, subscription_plan, subscription_status,
        account_status, created_at
      ) VALUES (?, ?, ?, 'admin', 1, ?, ?, 'Influ Platform Administrator (VIP)', 'Administrator', 'ht', ?, 'email', 'pro_1000', 'active', 'active', ?)
    `).run(
      userId,
      email,
      hashPassword(password),
      safeName,
      handle,
      '/src/assets/images/avatar_creator_demo_1795718780561.jpg',
      nowIso
    );

    ensureUserAccountsInitialized(userId, handle, safeName);
    logAdminAction(
      req.userEmail || SUPER_ADMIN_EMAIL,
      'CREATE_ADMIN',
      'user',
      userId,
      `Created Admin account ${email} (VIP par defo)`
    );

    const created = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    res.status(201).json({ user: mapUserRow(created) });
  });

  app.put('/api/admin/users/:id/plan', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const targetId = String(req.params.id);
    const planRaw = String(req.body?.subscriptionPlan || 'none');
    if (planRaw !== 'none' && planRaw !== 'christmas_apk' && planRaw !== 'starter_500' && planRaw !== 'pro_1000') {
      res.status(400).json({ error: 'Invalid subscription plan.' });
      return;
    }
    const targetUser = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId) as any;
    if (!targetUser) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const nextPlan = planRaw as SubscriptionPlanId;
    const nextStatus =
      nextPlan === 'none'
        ? 'inactive'
        : String(req.body?.subscriptionStatus || 'active') === 'suspended'
          ? 'suspended'
          : 'active';
    const expiresAt =
      nextStatus === 'active'
        ? new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString()
        : null;

    if (nextPlan === 'christmas_apk' && nextStatus === 'active') {
      db.prepare(`
        UPDATE users
        SET subscription_plan = ?, subscription_status = ?, subscription_expires_at = ?,
            influ_publish_access = 1, influ_admission_status = 'approved'
        WHERE id = ?
      `).run(nextPlan, nextStatus, expiresAt, targetId);
    } else {
      db.prepare(`
        UPDATE users
        SET subscription_plan = ?, subscription_status = ?, subscription_expires_at = ?
        WHERE id = ?
      `).run(nextPlan, nextStatus, expiresAt, targetId);
    }

    logAdminAction(
      req.userEmail || SUPER_ADMIN_EMAIL,
      'ASSIGN_PLAN',
      'user',
      targetId,
      `Set ${targetUser.email} to ${nextPlan} (${nextStatus})`
    );

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId);
    res.json({ user: mapUserRow(updated) });
  });

  app.put('/api/admin/users/:id/vip', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const targetId = String(req.params.id);
    const targetUser = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId) as any;
    if (!targetUser) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (targetUser.role === 'super_admin' || targetUser.role === 'admin') {
      res.json({ user: mapUserRow(targetUser) });
      return;
    }

    const nextVip = Boolean(req.body?.isVip);
    if (nextVip) {
      db.prepare(`
        UPDATE users
        SET is_vip = 1, subscription_plan = 'pro_1000', subscription_status = 'active'
        WHERE id = ?
      `).run(targetId);
    } else {
      db.prepare('UPDATE users SET is_vip = 0 WHERE id = ?').run(targetId);
    }

    logAdminAction(
      req.userEmail || SUPER_ADMIN_EMAIL,
      nextVip ? 'GRANT_VIP' : 'REVOKE_VIP',
      'user',
      targetId,
      `${targetUser.email} -> VIP=${nextVip}`
    );

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId);
    res.json({ user: mapUserRow(updated) });
  });

  app.put('/api/admin/users/:id/status', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const targetId = String(req.params.id);
    const targetUser = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId) as any;
    if (!targetUser) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (targetId === req.userId || String(targetUser.email).toLowerCase() === SUPER_ADMIN_EMAIL) {
      res.status(400).json({ error: 'Cannot suspend or demote the primary Super Admin account.' });
      return;
    }

    const accountStatus = req.body?.accountStatus === 'suspended' ? 'suspended' : 'active';
    const nextRole =
      req.body?.role === 'admin'
        ? 'admin'
        : req.body?.role === 'creator'
          ? 'creator'
          : targetUser.role === 'admin'
            ? 'admin'
            : 'creator';

    if (nextRole === 'admin') {
      db.prepare(`
        UPDATE users
        SET account_status = ?, role = 'admin', is_vip = 1, subscription_plan = 'pro_1000', subscription_status = 'active'
        WHERE id = ?
      `).run(accountStatus, targetId);
    } else {
      db.prepare('UPDATE users SET account_status = ?, role = ? WHERE id = ?').run(
        accountStatus,
        nextRole,
        targetId
      );
    }

    if (accountStatus === 'suspended') {
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(targetId);
    }

    logAdminAction(
      req.userEmail || SUPER_ADMIN_EMAIL,
      accountStatus === 'suspended' ? 'SUSPEND_USER' : 'UPDATE_USER_ROLE_STATUS',
      'user',
      targetId,
      `${targetUser.email} -> status=${accountStatus}, role=${nextRole}`
    );

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId);
    res.json({ user: mapUserRow(updated) });
  });

  app.delete('/api/admin/users/:id', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const targetId = String(req.params.id);
    const targetUser = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId) as any;
    if (!targetUser) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (targetId === req.userId || String(targetUser.email).toLowerCase() === SUPER_ADMIN_EMAIL) {
      res.status(400).json({ error: 'Cannot delete the primary Super Admin account.' });
      return;
    }

    db.prepare('DELETE FROM users WHERE id = ?').run(targetId);
    logAdminAction(
      req.userEmail || SUPER_ADMIN_EMAIL,
      'DELETE_USER',
      'user',
      targetId,
      `Removed user ${targetUser.email}`
    );
    res.json({ ok: true });
  });

  app.post('/api/admin/payments/:id/review', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const paymentId = String(req.params.id);
    const decision = req.body?.decision === 'reject' ? 'reject' : 'approve';
    const paymentRow = db.prepare('SELECT * FROM plan_payments WHERE id = ?').get(paymentId) as any;
    if (!paymentRow) {
      res.status(404).json({ error: 'Payment record not found.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const nextPaymentStatus = decision === 'approve' ? 'active' : 'rejected';
    db.prepare('UPDATE plan_payments SET status = ?, reviewed_at = ? WHERE id = ?').run(
      nextPaymentStatus,
      nowIso,
      paymentId
    );

    if (decision === 'approve') {
      const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString();
      db.prepare(`
        UPDATE users SET subscription_plan = ?, subscription_status = 'active', subscription_expires_at = ?
        WHERE id = ?
      `).run(paymentRow.plan_id, expiresAt, paymentRow.user_id);
    } else {
      db.prepare(`
        UPDATE users SET subscription_status = 'inactive' WHERE id = ? AND subscription_status = 'pending'
      `).run(paymentRow.user_id);
    }

    logAdminAction(
      req.userEmail || SUPER_ADMIN_EMAIL,
      decision === 'approve' ? 'APPROVE_PAYMENT' : 'REJECT_PAYMENT',
      'payment',
      paymentId,
      `${decision} ${paymentRow.amount_htg} HTG (${paymentRow.plan_id})`
    );
    res.json({ ok: true, status: nextPaymentStatus });
  });

  app.put('/api/admin/payment-config', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const moncashNumber = String(req.body?.moncashNumber || '').trim().slice(0, 32);
    const natcashNumber = String(req.body?.natcashNumber || '').trim().slice(0, 32);
    const beneficiaryName =
      String(req.body?.beneficiaryName || 'INFLU Publishing Hub').trim().slice(0, 80) ||
      'INFLU Publishing Hub';
    const moncashMode = req.body?.moncashMode === 'sandbox' ? 'sandbox' : 'live';
    const tranzakMode = req.body?.tranzakMode === 'sandbox' ? 'sandbox' : 'live';
    const tranzakCurrency = req.body?.tranzakCurrency === 'USD' ? 'USD' : 'HTG';

    const phonePattern = /^[+0-9\s()-]{0,32}$/;
    if (!phonePattern.test(moncashNumber) || !phonePattern.test(natcashNumber)) {
      res.status(400).json({ error: 'Enter valid MonCash / NatCash phone numbers (digits, +, spaces).' });
      return;
    }

    setAppSetting('payment_moncash_number', moncashNumber);
    setAppSetting('payment_natcash_number', natcashNumber);
    setAppSetting('payment_beneficiary_name', beneficiaryName);
    setAppSetting('payment_moncash_mode', moncashMode);
    setAppSetting('payment_tranzak_mode', tranzakMode);
    setAppSetting('payment_tranzak_currency', tranzakCurrency);

    logAdminAction(
      req.userEmail || SUPER_ADMIN_EMAIL,
      'UPDATE_PAYMENT_CONFIG',
      'config',
      'payment_settings',
      `Updated payment config (MonCash: ${moncashMode}, Tranzak: ${tranzakMode}/${tranzakCurrency})`
    );

    res.json({ ok: true, paymentConfig: getPaymentConfig() });
  });

  app.post('/api/admin/payments/moncash/test', requireAuth, requireAdmin, async (_req, res) => {
    const cfg = getPaymentConfig();
    if (!cfg.moncashApiConfigured) {
      res.status(400).json({
        ok: false,
        error: 'MONCASH_CLIENT_ID ak MONCASH_CLIENT_SECRET poko ajoute nan Secrets sèvè a.',
      });
      return;
    }
    try {
      await getMonCashAccessToken(cfg.moncashMode);
      res.json({
        ok: true,
        mode: cfg.moncashMode,
        message: `Koneksyon MonCash Business API (${cfg.moncashMode.toUpperCase()}) reyisi!`,
      });
    } catch (err: any) {
      res.status(502).json({
        ok: false,
        error: err?.message || 'MonCash OAuth connection test failed.',
      });
    }
  });

  app.post('/api/admin/payments/:id/verify-moncash', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const paymentId = String(req.params.id);
    const paymentRow = db.prepare('SELECT * FROM plan_payments WHERE id = ?').get(paymentId) as any;
    if (!paymentRow) {
      res.status(404).json({ error: 'Payment record not found.' });
      return;
    }
    const cfg = getPaymentConfig();
    if (!cfg.moncashApiConfigured) {
      res.status(400).json({ error: 'MONCASH_CLIENT_ID / MONCASH_CLIENT_SECRET not configured.' });
      return;
    }

    const txnInput = String(req.body?.transactionId || paymentRow.transaction_id || '').trim();
    const orderInput = String(paymentRow.order_id || '').trim();
    if (!txnInput && !orderInput) {
      res.status(400).json({ error: 'No MonCash transactionId or orderId attached to this record.' });
      return;
    }

    try {
      const result = await retrieveMonCashTransaction({
        mode: cfg.moncashMode,
        transactionId: txnInput || undefined,
        orderId: orderInput || undefined,
      });
      if (!result.verified || result.amount < Number(paymentRow.amount_htg || 0)) {
        res.status(400).json({
          error: `MonCash status: ${result.message || 'not verified'} (${result.amount} HTG)`,
        });
        return;
      }

      activatePaymentAndUserPlan(paymentRow, {
        transactionId: result.transactionId,
        payerPhone: result.payer,
        referenceCode: result.transactionId || paymentRow.reference_code,
      });
      logAdminAction(
        req.userEmail || SUPER_ADMIN_EMAIL,
        'VERIFY_MONCASH_PAYMENT',
        'payment',
        paymentId,
        `Verified MonCash Txn ${result.transactionId} (${result.amount} HTG)`
      );
      res.json({ ok: true, transactionId: result.transactionId, amount: result.amount });
    } catch (err: any) {
      res.status(502).json({ error: err?.message || 'MonCash verification failed.' });
    }
  });

  app.post('/api/admin/payments/tranzak/test', requireAuth, requireAdmin, async (_req, res) => {
    const cfg = getPaymentConfig();
    if (!cfg.tranzakApiConfigured) {
      res.status(400).json({
        ok: false,
        error: 'TRANZAK_APP_ID ak TRANZAK_APP_KEY poko ajoute nan Secrets sèvè a.',
      });
      return;
    }
    try {
      await getTranzakAccessToken(cfg.tranzakMode);
      res.json({
        ok: true,
        mode: cfg.tranzakMode,
        currency: cfg.tranzakCurrency,
        message: `Koneksyon Tranzak API (${cfg.tranzakMode.toUpperCase()} · ${cfg.tranzakCurrency}) reyisi!`,
      });
    } catch (err: any) {
      res.status(502).json({
        ok: false,
        error: err?.message || 'Tranzak authentication test failed.',
      });
    }
  });

  app.post('/api/admin/payments/:id/verify-tranzak', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const paymentId = String(req.params.id);
    const paymentRow = db.prepare('SELECT * FROM plan_payments WHERE id = ?').get(paymentId) as any;
    if (!paymentRow) {
      res.status(404).json({ error: 'Payment record not found.' });
      return;
    }
    const cfg = getPaymentConfig();
    if (!cfg.tranzakApiConfigured) {
      res.status(400).json({ error: 'TRANZAK_APP_ID / TRANZAK_APP_KEY not configured.' });
      return;
    }

    const requestId = String(req.body?.requestId || paymentRow.transaction_id || '').trim();
    if (!requestId) {
      res.status(400).json({ error: 'No Tranzak requestId attached to this record.' });
      return;
    }

    try {
      const result = await retrieveTranzakPaymentDetails({
        mode: cfg.tranzakMode,
        requestId,
      });
      if (!result.verified || !isTranzakAmountSufficient(result, paymentRow)) {
        res.status(400).json({
          error: `Tranzak status: ${result.status || 'not verified'} (${result.amount} ${result.currencyCode})`,
        });
        return;
      }

      activatePaymentAndUserPlan(paymentRow, {
        transactionId: result.requestId,
        payerPhone: result.payer,
        referenceCode: result.mchTransactionRef || result.requestId || paymentRow.reference_code,
      });
      logAdminAction(
        req.userEmail || SUPER_ADMIN_EMAIL,
        'VERIFY_TRANZAK_PAYMENT',
        'payment',
        paymentId,
        `Verified Tranzak ${result.requestId} (${result.amount} ${result.currencyCode})`
      );
      res.json({
        ok: true,
        requestId: result.requestId,
        amount: result.amount,
        currencyCode: result.currencyCode,
      });
    } catch (err: any) {
      res.status(502).json({ error: err?.message || 'Tranzak verification failed.' });
    }
  });

  app.post('/api/admin/live/:id/stop', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const streamId = String(req.params.id);
    const stream = db.prepare('SELECT * FROM live_streams WHERE id = ?').get(streamId) as any;
    if (!stream) {
      res.status(404).json({ error: 'Live stream session not found.' });
      return;
    }
    db.prepare("UPDATE live_streams SET status = 'ended', ended_at = ? WHERE id = ?").run(
      new Date().toISOString(),
      streamId
    );
    logAdminAction(
      req.userEmail || SUPER_ADMIN_EMAIL,
      'FORCE_STOP_LIVE',
      'live_stream',
      streamId,
      `Stopped broadcast "${stream.title}"`
    );
    res.json({ ok: true });
  });

  app.put('/api/admin/platforms', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const disabled = Array.isArray(req.body?.disabledPlatforms)
      ? req.body.disabledPlatforms.filter((p: unknown): p is SocialPlatform => isValidPlatform(String(p)))
      : [];
    setDisabledPlatforms(disabled);
    logAdminAction(
      req.userEmail || SUPER_ADMIN_EMAIL,
      'TOGGLE_PLATFORMS',
      'config',
      'disabled_platforms',
      disabled.length > 0 ? `Disabled: ${disabled.join(', ')}` : 'All platforms enabled'
    );
    res.json({ ok: true, disabledPlatforms: disabled });
  });

  app.post('/api/admin/networks', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const name = String(req.body?.name || '').trim();
    if (name.length < 2) {
      res.status(400).json({ error: 'Enter a valid network name (min 2 characters).' });
      return;
    }
    const rawSlug = String(req.body?.slug || name)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 32);
    if (!rawSlug || ALL_PLATFORMS.includes(rawSlug as any)) {
      res.status(400).json({ error: 'Network identifier is invalid or already built in.' });
      return;
    }

    const exists = db
      .prepare('SELECT id FROM custom_networks WHERE slug = ?')
      .get(rawSlug);
    if (exists) {
      res.status(409).json({ error: `Network "${rawSlug}" already exists.` });
      return;
    }

    const sanitizeHttpUrl = (val: unknown) => {
      const s = String(val || '').trim();
      if (!s) return '';
      try {
        const parsed = new URL(s);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
          return parsed.toString();
        }
      } catch {
        // invalid URL
      }
      return '';
    };

    const accentHex = /^#[0-9a-fA-F]{6}$/.test(String(req.body?.accentHex || ''))
      ? String(req.body.accentHex)
      : '#6366F1';
    const maxChars = Math.min(50000, Math.max(100, Number(req.body?.maxChars) || 2000));
    const supportsTextOnly = req.body?.supportsTextOnly !== false;
    const supportsImages = req.body?.supportsImages !== false;
    const supportsVideo = req.body?.supportsVideo !== false;
    const supportsLive = Boolean(req.body?.supportsLive);
    const oauthAuthorizeUrl = sanitizeHttpUrl(req.body?.oauthAuthorizeUrl);
    const apiDocsUrl = sanitizeHttpUrl(req.body?.apiDocsUrl);

    const id = `cnet_${crypto.randomUUID()}`;
    const nowIso = new Date().toISOString();
    db.prepare(`
      INSERT INTO custom_networks (
        id, slug, name, accent_hex, oauth_authorize_url, api_docs_url,
        max_chars, supports_images, supports_video, supports_live, supports_text_only,
        enabled, created_by, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `).run(
      id,
      rawSlug,
      name,
      accentHex,
      oauthAuthorizeUrl,
      apiDocsUrl,
      maxChars,
      supportsImages ? 1 : 0,
      supportsVideo ? 1 : 0,
      supportsLive ? 1 : 0,
      supportsTextOnly ? 1 : 0,
      req.userEmail || SUPER_ADMIN_EMAIL,
      nowIso
    );

    const allUsers = db.prepare('SELECT id, handle, display_name FROM users').all() as any[];
    for (const u of allUsers) {
      ensureUserAccountsInitialized(u.id, u.handle || '@creator', u.display_name || 'Creator');
    }

    logAdminAction(
      req.userEmail || SUPER_ADMIN_EMAIL,
      'ADD_CUSTOM_NETWORK',
      'custom_network',
      id,
      `Added network ${name} (${rawSlug})`
    );

    const network = getCustomNetworks().find((n) => n.id === id);
    res.status(201).json({ network });
  });

  app.put('/api/admin/networks/:id', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    const existing = db.prepare('SELECT * FROM custom_networks WHERE id = ?').get(id) as any;
    if (!existing) {
      res.status(404).json({ error: 'Custom network not found.' });
      return;
    }
    const enabled = req.body?.enabled !== undefined ? Boolean(req.body.enabled) : Boolean(existing.enabled);
    db.prepare('UPDATE custom_networks SET enabled = ? WHERE id = ?').run(enabled ? 1 : 0, id);
    if (enabled) {
      const allUsers = db.prepare('SELECT id, handle, display_name FROM users').all() as any[];
      for (const u of allUsers) {
        ensureUserAccountsInitialized(u.id, u.handle || '@creator', u.display_name || 'Creator');
      }
    }
    logAdminAction(
      req.userEmail || SUPER_ADMIN_EMAIL,
      'UPDATE_CUSTOM_NETWORK',
      'custom_network',
      id,
      `${existing.name} -> enabled=${enabled}`
    );
    const network = getCustomNetworks().find((n) => n.id === id);
    res.json({ network });
  });

  app.delete('/api/admin/networks/:id', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    const existing = db.prepare('SELECT * FROM custom_networks WHERE id = ?').get(id) as any;
    if (!existing) {
      res.status(404).json({ error: 'Custom network not found.' });
      return;
    }
    db.prepare('DELETE FROM connected_accounts WHERE platform = ?').run(existing.slug);
    db.prepare('DELETE FROM custom_networks WHERE id = ?').run(id);
    logAdminAction(
      req.userEmail || SUPER_ADMIN_EMAIL,
      'DELETE_CUSTOM_NETWORK',
      'custom_network',
      id,
      `Deleted network ${existing.name} (${existing.slug})`
    );
    res.json({ ok: true });
  });

  // Email Identity Portal Discovery: use logged-in email to scan live tokens & build OAuth portal links
  app.post('/api/accounts/discover-by-email', requireAuth, async (req: AuthedRequest, res) => {
    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId) as any;
    if (!userRow) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const portalEmail = String(req.body?.email || userRow.email || '').trim().toLowerCase();
    if (!portalEmail || !portalEmail.includes('@')) {
      res.status(400).json({ error: 'Valid email address is required for discovery.' });
      return;
    }

    let discoveredLiveCount = 0;
    const nowIso = new Date().toISOString();
    const accountRows = db
      .prepare('SELECT * FROM connected_accounts WHERE user_id = ?')
      .all(req.userId) as any[];

    // 1. Live Facebook & Instagram Business sync if Meta token exists
    const fbRow = accountRows.find((r) => r.platform === 'facebook');
    const fbToken = String(fbRow?.user_access_token || fbRow?.access_token || '').trim();
    if (fbRow?.mode === 'live_api' && fbToken) {
      try {
        const synced = await fetchAndSyncFacebookMeAccounts(req.userId!);
        if (synced.pages.length > 0) {
          discoveredLiveCount += 1;
          const activePage = synced.pages.find((p) => p.isActive) || synced.pages[0];
          if (activePage) {
            const igLinked = await fetchAndLinkInstagramBusinessAccount(
              req.userId!,
              activePage.pageId
            ).catch(() => null);
            if (igLinked?.instagram_business_account?.id) {
              discoveredLiveCount += 1;
            }
          }
        }
      } catch {
        // Non-fatal: continue discovering remaining networks
      }
    }

    // 2. Live YouTube Channel sync via Google OAuth token if present
    const ytRow = accountRows.find((r) => r.platform === 'youtube');
    if (ytRow?.mode === 'live_api' && ytRow?.access_token) {
      try {
        const chResp = await fetch(
          'https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true',
          { headers: { Authorization: `Bearer ${ytRow.access_token}` } }
        );
        if (chResp.ok) {
          const chJson = (await chResp.json()) as any;
          const ch = Array.isArray(chJson?.items) ? chJson.items[0] : null;
          if (ch?.id) {
            const channelTitle = String(ch.snippet?.title || 'YouTube Channel');
            const channelHandle = ch.snippet?.customUrl
              ? String(ch.snippet.customUrl)
              : `@${channelTitle.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
            const subs = Number(ch.statistics?.subscriberCount || 0);
            const ytProfileUrl = channelHandle
              ? `https://www.youtube.com/${channelHandle.startsWith('@') ? channelHandle : `@${channelHandle}`}`
              : `https://www.youtube.com/channel/${String(ch.id)}`;
            db.prepare(`
              UPDATE connected_accounts
              SET connected = 1, bridge_enabled = 1, mode = 'live_api',
                  external_account_id = ?, account_handle = ?, account_name = ?,
                  profile_url = COALESCE(NULLIF(?, ''), profile_url),
                  followers_count = CASE WHEN ? > 0 THEN ? ELSE followers_count END,
                  connected_at = COALESCE(connected_at, ?)
              WHERE user_id = ? AND platform = 'youtube'
            `).run(String(ch.id), channelHandle, channelTitle, ytProfileUrl, subs, subs, nowIso, req.userId);
            discoveredLiveCount += 1;
          }
        }
      } catch {
        // Non-fatal
      }
    }

    const refreshedRows = db
      .prepare('SELECT * FROM connected_accounts WHERE user_id = ?')
      .all(req.userId) as any[];
    const mappedAccounts = refreshedRows.map(mapAccountRow);
    const localSlug = portalEmail.split('@')[0].replace(/[^a-z0-9_]/gi, '') || 'creator';

    const items = ALL_PLATFORMS.map((platform) => {
      const acc = mappedAccounts.find((a) => a.platform === platform)!;
      const oauthInfo = buildSocialOAuthUrl(req, req.userId!, platform, portalEmail);
      const defaultHandle =
        platform === 'facebook'
          ? `/${localSlug}`
          : platform === 'linkedin'
            ? `in/${localSlug}`
            : `@${localSlug}`;
      const status: 'linked_live' | 'linked_sandbox' | 'oauth_ready' | 'needs_setup' =
        acc.connected && acc.mode === 'live_api'
          ? 'linked_live'
          : acc.connected
            ? 'linked_sandbox'
            : oauthInfo.configured
              ? 'oauth_ready'
              : 'needs_setup';

      return {
        platform,
        connected: acc.connected,
        mode: acc.mode,
        status,
        accountHandle: acc.accountHandle || defaultHandle,
        accountName: acc.accountName || userRow.display_name || getPlatformDisplayName(platform),
        profileUrl: acc.profileUrl || '',
        oauthUrl: oauthInfo.url,
        detail:
          status === 'linked_live'
            ? `Konekte dirèkteman ak ${portalEmail}`
            : status === 'linked_sandbox'
              ? `Pwofil lye · Prè pou koneksyon konplè ak ${portalEmail}`
              : oauthInfo.configured
                ? `Prè pou konekte ak ${portalEmail}`
                : 'Prè pou konekte sou pwofil ou',
      };
    });

    res.json({
      email: portalEmail,
      discoveredLiveCount,
      accounts: mappedAccounts,
      items,
    });
  });

  app.delete('/api/admin/posts/:id', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const postId = String(req.params.id);
    const info = db.prepare('DELETE FROM posts WHERE id = ?').run(postId);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Post not found' });
      return;
    }
    logAdminAction(
      req.userEmail || SUPER_ADMIN_EMAIL,
      'DELETE_POST',
      'post',
      postId,
      `Moderated and removed post ${postId}`
    );
    res.json({ ok: true });
  });

  // --- Notifications & Support (Client + Admin Broadcast / Total Control) ---
  app.get('/api/notifications', requireAuth, (req: AuthedRequest, res) => {
    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId) as any;
    if (!userRow) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    const mapped = mapUserRow(userRow);
    const data = getNotificationsForUser(mapped.id, mapped.subscriptionPlan, mapped.email);
    res.json(data);
  });

  app.post('/api/notifications/read-all', requireAuth, (req: AuthedRequest, res) => {
    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId) as any;
    if (!userRow) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    const mapped = mapUserRow(userRow);
    markAllNotificationsRead(mapped.id, mapped.subscriptionPlan, mapped.email);
    res.json({ ok: true });
  });

  app.post('/api/notifications/:id/read', requireAuth, (req: AuthedRequest, res) => {
    const notifId = String(req.params.id || '').trim();
    if (!notifId) {
      res.status(400).json({ error: 'Notification id is required.' });
      return;
    }
    markNotificationRead(req.userId!, notifId);
    res.json({ ok: true });
  });

  app.post('/api/admin/notifications', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const title = String(req.body?.title || '').trim();
    const message = String(req.body?.message || '').trim();
    const sevRaw = String(req.body?.severity || 'info').trim();
    const audRaw = String(req.body?.targetAudience || 'all').trim();
    const targetEmail = String(req.body?.targetEmail || '').trim().toLowerCase();

    if (!title || !message) {
      res.status(400).json({ error: 'Tit ak mesaj notifikasyon an obligatwa.' });
      return;
    }
    const severity = (
      ['info', 'success', 'warning', 'promo'].includes(sevRaw) ? sevRaw : 'info'
    ) as NotificationSeverity;
    const targetAudience = (
      ['all', 'christmas_apk', 'pro_1000', 'starter_500', 'user'].includes(audRaw) ? audRaw : 'all'
    ) as NotificationAudience;

    if (targetAudience === 'user' && (!targetEmail || !targetEmail.includes('@'))) {
      res.status(400).json({ error: 'Antre yon email valid pou voye notifikasyon bay yon itilizatè espesifik.' });
      return;
    }

    const notification = createNotification({
      title,
      message,
      severity,
      targetAudience,
      targetEmail,
      createdBy: req.userEmail || SUPER_ADMIN_EMAIL,
    });

    logAdminAction(
      req.userEmail || SUPER_ADMIN_EMAIL,
      'BROADCAST_NOTIFICATION',
      'notification',
      notification.id,
      `[${severity.toUpperCase()}] -> ${targetAudience}${targetEmail ? ` (${targetEmail})` : ''}: ${title}`
    );

    res.status(201).json({ notification });
  });

  app.delete('/api/admin/notifications/:id', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const notifId = String(req.params.id || '').trim();
    const ok = deleteNotification(notifId);
    if (!ok) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    logAdminAction(
      req.userEmail || SUPER_ADMIN_EMAIL,
      'DELETE_NOTIFICATION',
      'notification',
      notifId,
      `Removed notification ${notifId}`
    );
    res.json({ ok: true });
  });

  app.get('/api/support/tickets', requireAuth, (req: AuthedRequest, res) => {
    res.json({ tickets: getSupportTicketsForUser(req.userId!) });
  });

  app.post('/api/support/tickets', requireAuth, (req: AuthedRequest, res) => {
    const subject = String(req.body?.subject || '').trim();
    const message = String(req.body?.message || '').trim();
    const catRaw = String(req.body?.category || 'general').trim();
    const category = (
      ['general', 'oauth', 'payments', 'live', 'bug', 'vip'].includes(catRaw) ? catRaw : 'general'
    ) as SupportTicketCategory;

    if (subject.length < 3 || message.length < 5) {
      res.status(400).json({ error: 'Ekri sijè ak detay demann sipò a (omwen 5 karaktè).' });
      return;
    }

    const ticket = createSupportTicket({
      userId: req.userId!,
      subject,
      category,
      message,
    });
    res.status(201).json({ ticket });
  });

  app.post('/api/admin/support/:id/reply', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const ticketId = String(req.params.id || '').trim();
    const adminReply = req.body?.adminReply !== undefined ? String(req.body.adminReply) : undefined;
    const statusRaw = req.body?.status ? String(req.body.status).trim() : undefined;
    const status =
      statusRaw === 'open' || statusRaw === 'answered' || statusRaw === 'resolved'
        ? (statusRaw as SupportTicketStatus)
        : undefined;

    if (!adminReply?.trim() && !status) {
      res.status(400).json({ error: 'Ekri yon repons oswa chanje estati tikè a.' });
      return;
    }

    const updated = replySupportTicket(ticketId, {
      adminReply,
      status,
      repliedBy: req.userEmail || SUPER_ADMIN_EMAIL,
    });
    if (!updated) {
      res.status(404).json({ error: 'Support ticket not found.' });
      return;
    }

    logAdminAction(
      req.userEmail || SUPER_ADMIN_EMAIL,
      'REPLY_SUPPORT_TICKET',
      'support_ticket',
      ticketId,
      `Status=${updated.status}: ${updated.subject}`
    );
    res.json({ ticket: updated });
  });

  app.put('/api/admin/master-controls', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const next = setMasterAppControls({
      maintenanceMode: req.body?.maintenanceMode,
      maintenanceMessage: req.body?.maintenanceMessage,
      registrationsEnabled: req.body?.registrationsEnabled,
      aiCoachEnabled: req.body?.aiCoachEnabled,
      liveStreamingEnabled: req.body?.liveStreamingEnabled,
      autoPromoteGlobalEnabled: req.body?.autoPromoteGlobalEnabled,
    });

    logAdminAction(
      req.userEmail || SUPER_ADMIN_EMAIL,
      'UPDATE_MASTER_CONTROLS',
      'config',
      'master_app_controls',
      `Maintenance=${next.maintenanceMode}, Register=${next.registrationsEnabled}, AI=${next.aiCoachEnabled}, Live=${next.liveStreamingEnabled}, Promo=${next.autoPromoteGlobalEnabled}`
    );
    res.json({ ok: true, masterControls: next });
  });

  // --- Hashtag Generator (Gemini + SerpApi Trends) ---
  app.post('/api/hashtags', requireAuth, async (req, res) => {
    const content = String(req.body?.content || '').trim();
    const fallbackSet = new Set<string>(extractSmartHashtags(content));
    let serpTrends: string[] = [];

    if (isSerpApiConfigured() && content.length >= 4) {
      try {
        const serp = await querySerpApi('google', content.slice(0, 80));
        if (serp) {
          serpTrends = serp.relatedSearches.slice(0, 6);
          for (const term of serpTrends) {
            const camel = term
              .split(/\s+/)
              .map((w) => w.replace(/[^A-Za-z0-9]/g, ''))
              .filter(Boolean)
              .slice(0, 3)
              .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
              .join('');
            if (camel.length >= 3 && camel.length <= 28) {
              fallbackSet.add(`#${camel}`);
            }
          }
        }
      } catch {
        // Non-blocking SerpApi enrichment
      }
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey && apiKey !== 'MY_GEMINI_API_KEY' && content.length > 10) {
      try {
        const ai = new GoogleGenAI({
          apiKey,
          httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
        });
        const trendsContext =
          serpTrends.length > 0
            ? `\n\nLive Google trending related searches (use if relevant): ${serpTrends.join(', ')}`
            : '';
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Return 5 concise, high-signal social media hashtags (each starting with #, space-separated, no extra commentary) for this creator post:\n\n${content}${trendsContext}`,
        });
        const rawText = response.text || '';
        const tags = rawText
          .split(/\s+/)
          .filter((t) => /^#[A-Za-z0-9_]{2,30}$/.test(t))
          .slice(0, 6);
        if (tags.length >= 3) {
          res.json({ hashtags: tags });
          return;
        }
      } catch {
        // Return extracted/trend-enriched tags if Gemini fails
      }
    }

    res.json({ hashtags: Array.from(fallbackSet).slice(0, 6) });
  });

  // --- Live SerpApi Trend & Competitor Research for INFLU AIs ---
  app.post('/api/ai/serp-research', requireAuth, async (req: AuthedRequest, res) => {
    const controls = getMasterAppControls();
    const userRow = db.prepare('SELECT role FROM users WHERE id = ?').get(req.userId) as
      | { role: string }
      | undefined;
    if (!userRow) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const isAdmin = userRow.role === 'super_admin' || userRow.role === 'admin';
    if (!controls.aiCoachEnabled && !isAdmin) {
      res.status(403).json({
        error: 'Konseye IA ak rechèch tandans yo dezaktive pou kounye a pa Administrasyon INFLU.',
      });
      return;
    }

    if (!isSerpApiConfigured()) {
      res.status(503).json({
        error: 'SERPAPI_API_KEY poko mete nan Settings > Secrets sou sèvè a.',
      });
      return;
    }

    const query = String(req.body?.query || '').trim();
    if (query.length < 2 || query.length > 160) {
      res.status(400).json({ error: 'Ekri yon sijè rechèch ki gen ant 2 ak 160 karaktè.' });
      return;
    }

    const rawEngine = String(req.body?.engine || 'google') as SerpResearchEngine;
    const engine: SerpResearchEngine = SERP_ENGINE_ALLOWLIST.has(rawEngine)
      ? rawEngine
      : 'google';

    try {
      const data = await querySerpApi(engine, query);
      if (!data) {
        res.status(503).json({
          error: 'SerpApi pa ka reponn kounye a. Verifye SERPAPI_API_KEY nan Settings > Secrets.',
        });
        return;
      }
      res.json(data);
    } catch (err: any) {
      res.status(502).json({
        error: err?.message || 'Rechèch SerpApi echwe. Tanpri eseye ankò.',
      });
    }
  });

  // --- AI Influencer Growth Coach (Server-side Gemini SDK + SerpApi Live Grounding) ---
  app.post('/api/ai/coach', requireAuth, async (req: AuthedRequest, res) => {
    const controls = getMasterAppControls();
    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId) as any;
    if (!userRow) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const isAdmin = userRow.role === 'super_admin' || userRow.role === 'admin';
    if (!controls.aiCoachEnabled && !isAdmin) {
      res.status(403).json({
        error: 'Konseye IA a dezaktive pou kounye a pa Administrasyon INFLU.',
      });
      return;
    }

    const message = String(req.body?.message || '').trim();
    if (!message) {
      res.status(400).json({ error: 'Ekri yon kesyon oswa sijè pou Konseye Enfliyansè a.' });
      return;
    }

    const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(400).json({
        error:
          'Konseye IA poko aktive pou kounye a. Tanpri kontakte administratè INFLU a.',
      });
      return;
    }

    const connectedAccounts = db
      .prepare('SELECT platform, account_handle, followers_count FROM connected_accounts WHERE user_id = ? AND connected = 1')
      .all(req.userId) as Array<{ platform: string; account_handle: string; followers_count: number }>;
    const postsCountRow = db
      .prepare('SELECT COUNT(*) as total FROM posts WHERE user_id = ?')
      .get(req.userId) as { total: number };
    const mappedUser = mapUserRow(userRow);

    const historyRaw = Array.isArray(req.body?.history) ? req.body.history : [];
    const safeHistory = historyRaw
      .slice(-8)
      .filter(
        (m: any) =>
          m &&
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.text === 'string' &&
          m.text.trim().length > 0
      )
      .map((m: any) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: String(m.text).slice(0, 1500) }],
      }));

    const accountSummary =
      connectedAccounts.length > 0
        ? connectedAccounts
            .map((a) => `${a.platform} (${a.account_handle || 'linked'}, ${a.followers_count || 0} followers)`)
            .join(', ')
        : 'Pa gen rezo konekte ankò';

    const useWebResearch = req.body?.useWebResearch !== false;
    const serpConnected = isSerpApiConfigured();
    let webContextBlock = '';
    const sources: Array<{ title: string; link: string; snippet?: string }> = [];

    if (useWebResearch && serpConnected) {
      try {
        const serpEngine: SerpResearchEngine =
          /\b(youtube|shorts|reel|reels|tiktok|videyo|video)\b/i.test(message)
            ? 'youtube'
            : 'google';
        const serpData = await querySerpApi(serpEngine, message.slice(0, 110));
        if (serpData && (serpData.results.length > 0 || serpData.relatedSearches.length > 0)) {
          const topResults = serpData.results.slice(0, 4);
          for (const r of topResults) {
            sources.push({
              title: r.title,
              link: r.link,
              snippet: r.snippet,
            });
          }
          const lines = topResults.map(
            (r, i) => `${i + 1}. ${r.title}${r.source ? ` (${r.source})` : ''} — ${r.snippet || r.link}`
          );
          const relatedLine =
            serpData.relatedSearches.length > 0
              ? `Rechèch popilè ki lye: ${serpData.relatedSearches.slice(0, 5).join(', ')}`
              : '';
          webContextBlock = [
            '',
            `[DÈNYE DONE WEB AN DIRÈK VIA SERPAPI (${serpEngine.toUpperCase()})]`,
            ...lines,
            relatedLine,
            'Sèvi ak enfòmasyon reyèl sa yo si yo itil pou sijè a, epi pa janm envante estatistik ki pa la.',
          ]
            .filter(Boolean)
            .join('\n');
        }
      } catch {
        // Continue with Gemini even if live SerpApi call fails or times out
      }
    }

    const systemInstruction = [
      'Ou se "Konseye Enfliyansè INFLU", yon estratejis kwasans sosyal ak kreyatè konteni pwofesyonèl.',
      'Reponn nan menm lang itilizatè a ekri (pa defo Kreyòl Ayisyen klè, pratik, ankourajan, epi kout ak pwen aksyonab).',
      'Kenbe chak repons kout, dirèk, epi fasil pou li (4 a 8 pwen oswa fraz aksyonab max).',
      `Pwofil kreyatè a: Non=${mappedUser.displayName}, Plan=${mappedUser.subscriptionPlan}, Estati VIP=${mappedUser.isVip ? 'Wi' : 'Non'}, Piblikasyon total=${postsCountRow?.total || 0}, Rezo konekte=${accountSummary}.`,
      'Bay konsèy konkrè sou: hooks 3 premye segonn, kalandriye piblikasyon, Reels/TikTok/Shorts/Live, angajman odyans, tandans Google/YouTube, ak monetizasyon. Pa janm envante estatistik ki pa egziste.',
    ].join('\n');

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [
          ...safeHistory,
          { role: 'user', parts: [{ text: `${message.slice(0, 2000)}${webContextBlock}` }] },
        ],
        config: {
          systemInstruction,
        },
      });
      const reply = String(response.text || '').trim();
      if (!reply) {
        res.status(502).json({ error: 'Konseye IA pa voye okenn repons. Eseye ankò.' });
        return;
      }
      res.json({ reply, sources, serpConnected });
    } catch (err: any) {
      res.status(502).json({
        error: err?.message || 'Konseye IA poko disponib pou kounye a. Tanpri eseye ankò pita.',
      });
    }
  });

  // --- Posts & Cross-Platform Publishing ---
  app.get('/api/posts', requireAuth, (req: AuthedRequest, res) => {
    const posts = getPostsForUser(req.userId!);
    res.json({ posts });
  });

  app.post('/api/posts', requireAuth, async (req: AuthedRequest, res) => {
    const format = (req.body?.format || 'text_image') as PostFormat;
    const contentMode = req.body?.contentMode ? String(req.body.contentMode) : undefined;
    const contentCategory = normalizeContentCategory(req.body?.contentCategory);
    const title = String(req.body?.title || '').trim();
    const content = String(req.body?.content || '').trim();
    const mediaUrls = Array.isArray(req.body?.mediaUrls)
      ? req.body.mediaUrls.map((u: unknown) => String(u)).filter(Boolean)
      : [];
    const aspectRatio = String(req.body?.aspectRatio || 'original');
    const thumbnailUrl = String(req.body?.thumbnailUrl || '');
    const action = String(req.body?.action || 'publish'); // 'publish' | 'schedule' | 'draft'
    const scheduledFor = req.body?.scheduledFor ? String(req.body.scheduledFor) : null;
    const requestedPlatforms = Array.isArray(req.body?.platforms)
      ? (req.body.platforms.filter((p: unknown) => isValidPlatform(String(p))) as SocialPlatform[])
      : [];

    const publishToInflu = Boolean(req.body?.publishToInflu);

    if (!content && mediaUrls.length === 0 && action !== 'draft') {
      res.status(400).json({ error: 'Add text or media before publishing.' });
      return;
    }

    if (action !== 'draft' && requestedPlatforms.length === 0 && !publishToInflu) {
      res.status(400).json({ error: 'Select at least one connected platform or INFLU Network.' });
      return;
    }

    const autoPromote = Boolean(req.body?.autoPromote);
    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId) as any;
    const controls = getMasterAppControls();
    const isAdmin = userRow?.role === 'super_admin' || userRow?.role === 'admin';
    if (controls.maintenanceMode && !isAdmin) {
      res.status(503).json({ error: controls.maintenanceMessage });
      return;
    }
    const onChristmas = isChristmasPlanRow(userRow);
    const canInfluDirect = isAdmin || Boolean(userRow?.influ_publish_access) || onChristmas;
    if (publishToInflu && !canInfluDirect) {
      res.status(403).json({
        error:
          'Pataje APK a pou debloke Plan Nwèl Gratis la, oswa mande Super Admin nan admisyon pou pibliye sou Rezo INFLU.',
        code: 'INFLU_ADMISSION_REQUIRED',
      });
      return;
    }
    if (autoPromote && !controls.autoPromoteGlobalEnabled && !isAdmin) {
      res.status(403).json({ error: 'Pwomosyon otomatik yo kanpe pa Administrasyon an pou kounye a.' });
      return;
    }
    const allowedByPlan = getAllowedPlatformsForUser(userRow);
    const fullAccess = hasUserFullAccess(userRow);
    const compatiblePlatforms = getCompatiblePlatformsForContent(
      format,
      contentMode,
      mediaUrls.length > 0 || Boolean(thumbnailUrl)
    );

    if (action !== 'draft' && requestedPlatforms.length > 0) {
      if (allowedByPlan.length === 0) {
        res.status(403).json({
          error: onChristmas
            ? 'Plan Nwèl Gratis la pibliye sou Rezo INFLU, Google Search ak Fil Aktyalite Piblik Facebook/rezo yo san API pwofil. Pita lè Plan Nwèl la fini, chwazi 1,000 Gdes ($1.43 USD) oswa 2,000 Gdes ($2.86 USD) pou API ak Ayrshare.'
            : 'Chwazi Plan Nwèl Gratis la (pataje APK), 1,000 Gdes ($1.43 USD) oswa 2,000 Gdes ($2.86 USD) anvan ou pibliye.',
          code: 'PLAN_REQUIRED',
        });
        return;
      }
      if ((format === 'live' || contentMode === 'live') && !fullAccess) {
        res.status(403).json({
          error:
            'Plan 1,000 Gdes ($1.43 USD) la se pou piblikasyon konteni sèlman. Pran Plan Pro 2,000 Gdes ($2.86 USD) pou fè Live.',
          code: 'PLAN_UPGRADE_REQUIRED',
        });
        return;
      }
      if (autoPromote && !fullAccess && !onChristmas) {
        res.status(403).json({
          error:
            'Pwomosyon otomatik disponib sou Plan Nwèl Gratis (Fil Aktyalite/INFLU), Plan Pro 2,000 Gdes ($2.86 USD) ak VIP.',
          code: 'PLAN_UPGRADE_REQUIRED',
        });
        return;
      }
      const blockedByPlan = requestedPlatforms.filter((p) => !allowedByPlan.includes(p));
      if (blockedByPlan.length > 0) {
        res.status(403).json({
          error: `Plan ou a poko gen ${blockedByPlan
            .map((p) => getPlatformDisplayName(p))
            .join(', ')}. Pase nan Plan Pro (2,000 Gdes / $2.86 USD) pou Full Access.`,
          code: 'PLAN_UPGRADE_REQUIRED',
        });
        return;
      }
      const incompatible = requestedPlatforms.filter((p) => !compatiblePlatforms.includes(p));
      if (incompatible.length > 0) {
        res.status(400).json({
          error: `${incompatible
            .map((p) => getPlatformDisplayName(p))
            .join(', ')} does not support this content type.`,
        });
        return;
      }
    }

    const selectedPlatforms = requestedPlatforms;

    if (action === 'schedule' && (!scheduledFor || Number.isNaN(Date.parse(scheduledFor)))) {
      res.status(400).json({ error: 'Provide a valid future date and time to schedule.' });
      return;
    }

    if (publishToInflu && action === 'publish') {
      const restriction = isUserSafetyRestricted(req.userId!);
      if (restriction.restricted) {
        res.status(403).json({
          error:
            'Kont ou gen yon restriksyon sekirite tanporè akoz konteni ki vyole règleman kont vyolans, asèlman oswa chantaj.',
          code: 'SAFETY_RESTRICTED',
        });
        return;
      }
      const safety = moderateInfluContent([title, content]);
      if (!safety.allowed && safety.category) {
        recordSafetyIncidentAndMaybeRestrict({
          userId: req.userId!,
          surface: 'post',
          category: safety.category,
          matchedTerms: safety.matchedTerms,
          excerpt: `${title || ''} ${content || ''}`,
        });
        res.status(422).json({ error: safety.reasonHt, code: 'SAFETY_BLOCKED' });
        return;
      }
    }

    let updatedCreditsBalance: number | undefined;
    const isPublishingOrScheduling = action === 'publish' || action === 'schedule';
    if (isPublishingOrScheduling && userRow?.role !== 'super_admin') {
      const baseActionCost =
        selectedPlatforms.length > 0
          ? getActionCreditCostForUser(userRow, 'publishPost')
          : getActionCreditCostForUser(userRow, 'publishInflu');
      const promoCost =
        action === 'publish' && autoPromote && (fullAccess || onChristmas)
          ? getActionCreditCostForUser(userRow, 'autoPromote')
          : 0;
      const totalCreditsCost = Number((baseActionCost + promoCost).toFixed(2));
      try {
        const spendRes = spendUserCredits({
          userId: req.userId!,
          actionKey: selectedPlatforms.length > 0 ? 'publish_post' : 'publish_influ',
          creditsCost: totalCreditsCost,
          note: `${action === 'schedule' ? 'Pwogramasyon' : 'Piblikasyon'}${promoCost > 0 ? ' + Pwomosyon Turbo' : ''}: ${(title || content || 'Pòs').slice(0, 60)}`,
        });
        updatedCreditsBalance = spendRes.balanceAfter;
      } catch (err: any) {
        res.status(err?.status || 402).json({
          error: err?.message,
          code: err?.code,
          requiredCredits: err?.requiredCredits,
          balanceCredits: err?.balanceCredits,
          pricing: err?.pricing,
        });
        return;
      }
    }

    const postId = `post_${crypto.randomUUID()}`;
    const nowIso = new Date().toISOString();
    const postStatus =
      action === 'publish' ? 'published' : action === 'schedule' ? 'scheduled' : 'draft';

    db.prepare(`
      INSERT INTO posts (
        id, user_id, format, content_category, title, content, media_urls, aspect_ratio, thumbnail_url,
        status, scheduled_for, published_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      postId,
      req.userId,
      format,
      contentCategory,
      title,
      content,
      JSON.stringify(mediaUrls),
      aspectRatio,
      thumbnailUrl,
      postStatus,
      action === 'schedule' ? scheduledFor : null,
      action === 'publish' ? nowIso : null,
      nowIso
    );

    const insertStatus = db.prepare(`
      INSERT INTO post_platform_statuses (
        id, post_id, platform, status, publish_mode, external_post_id, external_url, error_message,
        impressions, likes, comments, shares, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    if (action === 'publish') {
      const accountRows = db
        .prepare('SELECT * FROM connected_accounts WHERE user_id = ? AND connected = 1 AND bridge_enabled = 1')
        .all(req.userId) as any[];

      const accountsByPlatform: Partial<Record<SocialPlatform, AccountCredentials>> = {};
      for (const row of accountRows) {
        const p = row.platform as SocialPlatform;
        accountsByPlatform[p] = {
          platform: p,
          accountHandle: row.account_handle,
          accountName: row.account_name,
          profileUrl: row.profile_url || undefined,
          accessToken: row.access_token || null,
          externalAccountId: row.external_account_id || null,
          mode: row.mode === 'live_api' ? 'live_api' : 'sandbox',
          useFacebookGraphHost: row.refresh_token === 'fb_page_linked',
        };
      }

      const appUrl = getAppUrl(req);
      let influNetworkPost = null;
      if (publishToInflu) {
        const influType =
          format === 'live'
            ? 'live'
            : format === 'video'
              ? 'video'
              : mediaUrls.length > 0
                ? 'photo'
                : 'text';
        influNetworkPost = createInfluNetworkPost({
          sourcePostId: postId,
          userId: req.userId!,
          title: title || 'Piblikasyon sou INFLU',
          content: content || title || 'Nouvo piblikasyon sou INFLU',
          mediaUrls: mediaUrls.length > 0 ? mediaUrls : thumbnailUrl ? [thumbnailUrl] : [],
          contentType: influType,
          category: contentCategory,
          externalSourceUrl: '',
          appUrl,
        });
      }

      const magneticPath = influNetworkPost ? `/p/${influNetworkPost.id}` : `/v/${postId}`;
      const magneticBarUrl = `${appUrl}${magneticPath}`;
      db.prepare('UPDATE posts SET influ_magnetic_url = ? WHERE id = ?').run(magneticPath, postId);

      const results =
        selectedPlatforms.length > 0
          ? await SocialPublisherService.publishToAllPlatforms({
              selectedPlatforms,
              accountsByPlatform,
              payload: {
                format,
                title,
                content,
                mediaUrls,
                thumbnailUrl,
                appUrl,
                magneticBarUrl,
              },
            })
          : [];

      if (influNetworkPost) {
        const firstLiveUrl = results.find((r) => r.externalUrl)?.externalUrl || '';
        if (firstLiveUrl) {
          db.prepare('UPDATE influ_network_posts SET external_source_url = ? WHERE id = ?').run(
            firstLiveUrl.slice(0, 500),
            influNetworkPost.id
          );
          influNetworkPost.externalSourceUrl = firstLiveUrl;
        }
      }

      for (const r of results) {
        insertStatus.run(
          `pps_${crypto.randomUUID()}`,
          postId,
          r.platform,
          r.status,
          r.mode,
          r.externalPostId || null,
          r.externalUrl || null,
          r.status === 'failed' ? r.detail : null,
          0,
          0,
          0,
          0,
          nowIso
        );
      }

      let promotionCampaign = null;
      const promoChannels: SocialPlatform[] =
        selectedPlatforms.length > 0
          ? selectedPlatforms
          : onChristmas
            ? ['facebook', 'x', 'linkedin', 'pinterest']
            : [];
      if ((autoPromote && (fullAccess || onChristmas)) || (onChristmas && influNetworkPost)) {
        promotionCampaign = executeAutoPromotion(req.userId!, {
          targetType: 'post',
          targetId: postId,
          title: title || 'New Release',
          baseContent: content,
          channels: promoChannels.length > 0 ? promoChannels : ['facebook', 'x', 'linkedin'],
        });
      }

      const encodedUrl = encodeURIComponent(magneticBarUrl);
      const encodedQuote = encodeURIComponent(`${title ? `${title} — ` : ''}${content.slice(0, 140)}`.trim());
      const publicFeedShareUrls = {
        facebookFeed: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedQuote}`,
        xFeed: `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedQuote}`,
        linkedinFeed: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
        whatsapp: `https://wa.me/?text=${encodeURIComponent(`${title || 'Gade piblikasyon mwen sou INFLU'}: ${magneticBarUrl}`)}`,
      };

      const created = getPostsForUser(req.userId!).find((p) => p.id === postId);
      res.status(201).json({
        post: created,
        results,
        promotionCampaign,
        influNetworkPost,
        influMagneticUrl: magneticBarUrl,
        publicFeedShareUrls,
        creditsBalance: updatedCreditsBalance,
      });
      return;
    }

    // Scheduled or Draft
    db.prepare('UPDATE posts SET influ_magnetic_url = ? WHERE id = ?').run(`/v/${postId}`, postId);
    for (const platform of selectedPlatforms) {
      insertStatus.run(
        `pps_${crypto.randomUUID()}`,
        postId,
        platform,
        action === 'schedule' ? 'scheduled' : 'pending',
        'sandbox',
        null,
        null,
        null,
        0,
        0,
        0,
        0,
        nowIso
      );
    }

    const created = getPostsForUser(req.userId!).find((p) => p.id === postId);
    res.status(201).json({ post: created, results: [] });
  });

  app.post('/api/posts/:id/publish-now', requireAuth, async (req: AuthedRequest, res) => {
    const postId = String(req.params.id);
    const postRow = db
      .prepare('SELECT * FROM posts WHERE id = ? AND user_id = ?')
      .get(postId, req.userId) as any;
    if (!postRow) {
      res.status(404).json({ error: 'Post not found' });
      return;
    }

    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId) as any;
    const allowedByPlan = getAllowedPlatformsForUser(userRow);
    if (allowedByPlan.length === 0) {
      res.status(403).json({ error: 'Activate a subscription plan before publishing.', code: 'PLAN_REQUIRED' });
      return;
    }

    let updatedCreditsBalance: number | undefined;
    if (postRow.status !== 'published' && userRow?.role !== 'super_admin') {
      try {
        const spendRes = spendUserCredits({
          userId: req.userId!,
          actionKey: 'publish_post',
          creditsCost: getActionCreditCostForUser(userRow, 'publishPost'),
          note: `Piblikasyon dirèk pòs: ${(postRow.title || postId).slice(0, 60)}`,
        });
        updatedCreditsBalance = spendRes.balanceAfter;
      } catch (err: any) {
        res.status(err?.status || 402).json({
          error: err?.message,
          code: err?.code,
          requiredCredits: err?.requiredCredits,
          balanceCredits: err?.balanceCredits,
          pricing: err?.pricing,
        });
        return;
      }
    }

    const statusRows = db
      .prepare('SELECT platform FROM post_platform_statuses WHERE post_id = ?')
      .all(postId) as Array<{ platform: SocialPlatform }>;

    let selectedPlatforms = statusRows.map((s) => s.platform).filter((p) => allowedByPlan.includes(p));
    const accountRows = db
      .prepare('SELECT * FROM connected_accounts WHERE user_id = ? AND connected = 1 AND bridge_enabled = 1')
      .all(req.userId) as any[];

    if (selectedPlatforms.length === 0) {
      selectedPlatforms = accountRows
        .map((a) => a.platform as SocialPlatform)
        .filter((p) => allowedByPlan.includes(p));
    }

    const accountsByPlatform: Partial<Record<SocialPlatform, AccountCredentials>> = {};
    for (const row of accountRows) {
      const p = row.platform as SocialPlatform;
      accountsByPlatform[p] = {
        platform: p,
        accountHandle: row.account_handle,
        accountName: row.account_name,
        profileUrl: row.profile_url || undefined,
        accessToken: row.access_token || null,
        externalAccountId: row.external_account_id || null,
        mode: row.mode === 'live_api' ? 'live_api' : 'sandbox',
        useFacebookGraphHost: row.refresh_token === 'fb_page_linked',
      };
    }

    const appUrl = getAppUrl(req);
    const linkedNetwork = db
      .prepare("SELECT id FROM influ_network_posts WHERE source_post_id = ? AND status = 'published' LIMIT 1")
      .get(postId) as { id: string } | undefined;
    const magneticPath =
      postRow.influ_magnetic_url || (linkedNetwork?.id ? `/p/${linkedNetwork.id}` : `/v/${postId}`);
    const magneticBarUrl = `${appUrl}${magneticPath}`;

    const results = await SocialPublisherService.publishToAllPlatforms({
      selectedPlatforms,
      accountsByPlatform,
      payload: {
        format: postRow.format,
        title: postRow.title,
        content: postRow.content,
        mediaUrls: JSON.parse(postRow.media_urls || '[]'),
        thumbnailUrl: postRow.thumbnail_url,
        appUrl,
        magneticBarUrl,
      },
    });

    const nowIso = new Date().toISOString();
    db.prepare('UPDATE posts SET status = ?, published_at = ?, influ_magnetic_url = ? WHERE id = ?').run(
      'published',
      nowIso,
      magneticPath,
      postId
    );
    db.prepare('DELETE FROM post_platform_statuses WHERE post_id = ?').run(postId);

    const insertStatus = db.prepare(`
      INSERT INTO post_platform_statuses (
        id, post_id, platform, status, publish_mode, external_post_id, external_url, error_message,
        impressions, likes, comments, shares, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const r of results) {
      const isLive = r.mode === 'live_api';
      insertStatus.run(
        `pps_${crypto.randomUUID()}`,
        postId,
        r.platform,
        r.status,
        r.mode,
        r.externalPostId || null,
        r.externalUrl || null,
        r.status === 'failed' ? r.detail : null,
        r.status === 'published' && !isLive ? 940 : 0,
        r.status === 'published' && !isLive ? 68 : 0,
        r.status === 'published' && !isLive ? 7 : 0,
        r.status === 'published' && !isLive ? 3 : 0,
        nowIso
      );
    }

    const updated = getPostsForUser(req.userId!).find((p) => p.id === postId);
    res.json({
      post: updated,
      results,
      influMagneticUrl: magneticBarUrl,
      creditsBalance: updatedCreditsBalance,
    });
  });

  async function syncEngagementForUserPosts(userId: string, userEmail: string, targetPostId?: string) {
    const postRows = (targetPostId
      ? db
          .prepare("SELECT * FROM posts WHERE id = ? AND user_id = ? AND status = 'published'")
          .all(targetPostId, userId)
      : db
          .prepare("SELECT * FROM posts WHERE user_id = ? AND status = 'published' ORDER BY created_at DESC LIMIT 20")
          .all(userId)) as any[];

    const accountRows = db
      .prepare('SELECT * FROM connected_accounts WHERE user_id = ?')
      .all(userId) as any[];
    const accountsByPlatform: Partial<Record<SocialPlatform, AccountCredentials>> = {};
    for (const row of accountRows) {
      const p = row.platform as SocialPlatform;
      accountsByPlatform[p] = {
        platform: p,
        accountHandle: row.account_handle,
        accountName: row.account_name,
        profileUrl: row.profile_url || undefined,
        accessToken: row.access_token || null,
        externalAccountId: row.external_account_id || null,
        mode: row.mode === 'live_api' ? 'live_api' : 'sandbox',
        useFacebookGraphHost: row.refresh_token === 'fb_page_linked',
      };
    }

    const results: Array<{
      postId: string;
      platform: SocialPlatform;
      status: 'synced' | 'sandbox' | 'unsupported' | 'error';
      impressions: number;
      likes: number;
      comments: number;
      shares: number;
      deltaLikes: number;
      deltaComments: number;
      deltaShares: number;
      detail: string;
    }> = [];

    let newNotificationsCount = 0;
    const nowIso = new Date().toISOString();

    await Promise.allSettled(
      postRows.map(async (postRow) => {
        const statusRows = db
          .prepare("SELECT * FROM post_platform_statuses WHERE post_id = ? AND status = 'published'")
          .all(postRow.id) as any[];

        const postDeltas: string[] = [];

        const syncTasks = await Promise.allSettled(
          statusRows.map(async (sRow) => {
            const platform = sRow.platform as SocialPlatform;
            const syncRes = await SocialPublisherService.syncPostEngagement({
              platform,
              account: accountsByPlatform[platform],
              externalPostId: sRow.external_post_id || null,
              publishMode: sRow.publish_mode === 'live_api' ? 'live_api' : 'sandbox',
            });
            return { sRow, platform, syncRes };
          })
        );

        const linkedInflu = db
          .prepare(
            "SELECT views_count, likes_count, comments_count, shares_count, reshares_count FROM influ_network_posts WHERE source_post_id = ? LIMIT 1"
          )
          .get(postRow.id) as
          | {
              views_count: number;
              likes_count: number;
              comments_count: number;
              shares_count: number;
              reshares_count: number;
            }
          | undefined;

        for (const task of syncTasks) {
          if (task.status !== 'fulfilled') continue;
          const { sRow, platform, syncRes } = task.value;
          const prevImpressions = Number(sRow.impressions || 0);
          const prevLikes = Number(sRow.likes || 0);
          const prevComments = Number(sRow.comments || 0);
          const prevShares = Number(sRow.shares || 0);

          if (syncRes.status === 'synced') {
            const nextImpressions =
              syncRes.impressions !== undefined ? Math.max(0, syncRes.impressions) : prevImpressions;
            const nextLikes = syncRes.likes !== undefined ? Math.max(0, syncRes.likes) : prevLikes;
            const nextComments =
              syncRes.comments !== undefined ? Math.max(0, syncRes.comments) : prevComments;
            const nextShares = syncRes.shares !== undefined ? Math.max(0, syncRes.shares) : prevShares;

            const deltaLikes = Math.max(0, nextLikes - prevLikes);
            const deltaComments = Math.max(0, nextComments - prevComments);
            const deltaShares = Math.max(0, nextShares - prevShares);

            db.prepare(`
              UPDATE post_platform_statuses
              SET impressions = ?, likes = ?, comments = ?, shares = ?, updated_at = ?
              WHERE id = ?
            `).run(nextImpressions, nextLikes, nextComments, nextShares, nowIso, sRow.id);

            if (deltaLikes > 0 || deltaComments > 0 || deltaShares > 0) {
              const parts: string[] = [];
              if (deltaLikes > 0) parts.push(`+${deltaLikes} Like`);
              if (deltaComments > 0) parts.push(`+${deltaComments} Kòmantè`);
              if (deltaShares > 0) parts.push(`+${deltaShares} Share`);
              postDeltas.push(`${platform.toUpperCase()}: ${parts.join(', ')}`);
            }

            results.push({
              postId: postRow.id,
              platform,
              status: 'synced',
              impressions: nextImpressions,
              likes: nextLikes,
              comments: nextComments,
              shares: nextShares,
              deltaLikes,
              deltaComments,
              deltaShares,
              detail: syncRes.detail,
            });
          } else {
            // Reflect real INFLU Network views/likes/comments/shares when linked
            const realImp = Math.max(prevImpressions, Number(linkedInflu?.views_count || 0));
            const realLikes = Math.max(prevLikes, Number(linkedInflu?.likes_count || 0));
            const realComments = Math.max(prevComments, Number(linkedInflu?.comments_count || 0));
            const realShares = Math.max(
              prevShares,
              Number(linkedInflu?.shares_count || 0) + Number(linkedInflu?.reshares_count || 0)
            );
            if (
              realImp !== prevImpressions ||
              realLikes !== prevLikes ||
              realComments !== prevComments ||
              realShares !== prevShares
            ) {
              db.prepare(`
                UPDATE post_platform_statuses
                SET impressions = ?, likes = ?, comments = ?, shares = ?, updated_at = ?
                WHERE id = ?
              `).run(realImp, realLikes, realComments, realShares, nowIso, sRow.id);
            }
            results.push({
              postId: postRow.id,
              platform,
              status: syncRes.status,
              impressions: realImp,
              likes: realLikes,
              comments: realComments,
              shares: realShares,
              deltaLikes: Math.max(0, realLikes - prevLikes),
              deltaComments: Math.max(0, realComments - prevComments),
              deltaShares: Math.max(0, realShares - prevShares),
              detail: syncRes.detail,
            });
          }
        }

        if (postDeltas.length > 0 && userEmail) {
          const snippet = String(postRow.title || postRow.content || 'Piblikasyon').slice(0, 65);
          createNotification({
            title: `Nouvo Angajman: ${postDeltas.join(' · ')}`,
            message: `Piblikasyon "${snippet}" resevwa nouvo entèraksyon:\n${postDeltas.join('\n')}`,
            severity: 'success',
            targetAudience: 'user',
            targetEmail: userEmail,
            createdBy: 'INFLU Engagement Sync',
          });
          newNotificationsCount += 1;
        }
      })
    );

    const syncedLiveCount = results.filter((r) => r.status === 'synced').length;
    const sandboxCount = results.filter((r) => r.status === 'sandbox').length;
    const summary =
      syncedLiveCount > 0
        ? `Sync reyèl reyisi sou ${syncedLiveCount} rezo (${newNotificationsCount} nouvo notifikasyon angajman).`
        : sandboxCount > 0
          ? 'Estatistik reyèl INFLU yo mete ajou; konekte OAuth pou rale Like, Kòmantè ak Share dirèk sou lòt rezo yo.'
          : 'Okenn piblikasyon disponib pou sync kounye a.';

    return {
      posts: getPostsForUser(userId),
      results,
      newNotificationsCount,
      summary,
    };
  }

  app.post('/api/posts/sync-engagement', requireAuth, async (req: AuthedRequest, res) => {
    const userRow = db.prepare('SELECT email FROM users WHERE id = ?').get(req.userId) as
      | { email: string }
      | undefined;
    const result = await syncEngagementForUserPosts(req.userId!, userRow?.email || req.userEmail || '');
    res.json(result);
  });

  app.post('/api/posts/:id/sync-engagement', requireAuth, async (req: AuthedRequest, res) => {
    const postId = String(req.params.id || '');
    const postRow = db
      .prepare('SELECT id FROM posts WHERE id = ? AND user_id = ?')
      .get(postId, req.userId) as { id: string } | undefined;
    if (!postRow) {
      res.status(404).json({ error: 'Post not found' });
      return;
    }
    const userRow = db.prepare('SELECT email FROM users WHERE id = ?').get(req.userId) as
      | { email: string }
      | undefined;
    const result = await syncEngagementForUserPosts(
      req.userId!,
      userRow?.email || req.userEmail || '',
      postId
    );
    res.json(result);
  });

  app.post('/api/posts/:id/remote-delete', requireAuth, async (req: AuthedRequest, res) => {
    const postId = String(req.params.id || '');
    const deleteLocal = req.body?.deleteLocal !== false;
    const postRow = db
      .prepare('SELECT * FROM posts WHERE id = ? AND user_id = ?')
      .get(postId, req.userId) as any;
    if (!postRow) {
      res.status(404).json({ error: 'Post not found' });
      return;
    }

    const statusRows = db
      .prepare('SELECT * FROM post_platform_statuses WHERE post_id = ?')
      .all(postId) as any[];
    const accountRows = db
      .prepare('SELECT * FROM connected_accounts WHERE user_id = ?')
      .all(req.userId) as any[];
    const accountsByPlatform: Partial<Record<SocialPlatform, AccountCredentials>> = {};
    for (const row of accountRows) {
      const p = row.platform as SocialPlatform;
      accountsByPlatform[p] = {
        platform: p,
        accountHandle: row.account_handle,
        accountName: row.account_name,
        profileUrl: row.profile_url || undefined,
        accessToken: row.access_token || null,
        externalAccountId: row.external_account_id || null,
        mode: row.mode === 'live_api' ? 'live_api' : 'sandbox',
        useFacebookGraphHost: row.refresh_token === 'fb_page_linked',
      };
    }

    const results: Array<{
      platform: SocialPlatform;
      status: 'deleted' | 'unsupported' | 'sandbox' | 'error';
      detail: string;
    }> = [];
    const nowIso = new Date().toISOString();

    for (const sRow of statusRows) {
      const platform = sRow.platform as SocialPlatform;
      const delRes = await SocialPublisherService.deleteRemotePost({
        platform,
        account: accountsByPlatform[platform],
        externalPostId: sRow.external_post_id || null,
        publishMode: sRow.publish_mode === 'live_api' ? 'live_api' : 'sandbox',
      });
      results.push(delRes);

      if (delRes.status === 'deleted' && !deleteLocal) {
        db.prepare(`
          UPDATE post_platform_statuses
          SET status = 'deleted', error_message = ?, external_post_id = NULL, external_url = NULL, updated_at = ?
          WHERE id = ?
        `).run(delRes.detail, nowIso, sRow.id);
      }
    }

    if (deleteLocal) {
      db.prepare('DELETE FROM posts WHERE id = ? AND user_id = ?').run(postId, req.userId);
    }

    const updatedPost = deleteLocal
      ? null
      : getPostsForUser(req.userId!).find((p) => p.id === postId) || null;

    res.json({
      ok: true,
      deletedLocally: deleteLocal,
      post: updatedPost,
      results,
    });
  });

  app.delete('/api/posts/:id', requireAuth, (req: AuthedRequest, res) => {
    const info = db
      .prepare('DELETE FROM posts WHERE id = ? AND user_id = ?')
      .run(String(req.params.id), req.userId);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Post not found' });
      return;
    }
    res.json({ ok: true });
  });

  // --- Live Studio Routes ---
  app.get('/api/live', requireAuth, (req: AuthedRequest, res) => {
    const session = getOrCreateLiveConfig(req.userId!);
    res.json({
      liveSession: {
        id: session.id,
        userId: session.userId,
        title: session.title,
        platforms: session.platforms,
        rtmpIngestUrl: session.rtmpIngestUrl,
        streamKeyMasked: session.streamKeyMasked,
        status: session.status,
        startedAt: session.startedAt,
        endedAt: session.endedAt,
        peakViewers: session.peakViewers,
      },
    });
  });

  app.post('/api/live/rotate-key', requireAuth, (req: AuthedRequest, res) => {
    const session = getOrCreateLiveConfig(req.userId!);
    const newKey = `live_sk_${crypto.randomBytes(12).toString('hex')}`;
    db.prepare('UPDATE live_streams SET stream_key = ? WHERE id = ?').run(newKey, session.id);
    res.json({
      streamKeyRaw: newKey,
      streamKeyMasked: maskStreamKey(newKey),
    });
  });

  app.post('/api/live/reveal-key', requireAuth, (req: AuthedRequest, res) => {
    const session = getOrCreateLiveConfig(req.userId!);
    res.json({ streamKeyRaw: session.streamKeyRaw });
  });

  app.post('/api/live/start', requireAuth, async (req: AuthedRequest, res) => {
    const title = String(req.body?.title || 'Live Multi-Stream').trim();
    const autoPromote = Boolean(req.body?.autoPromote);
    const publishToInflu = Boolean(req.body?.publishToInflu);
    const platforms = Array.isArray(req.body?.platforms)
      ? (req.body.platforms.filter((p: unknown) => isValidPlatform(String(p))) as SocialPlatform[])
      : [];

    if (platforms.length === 0 && !publishToInflu) {
      res.status(400).json({ error: 'Select at least one connected streaming platform or INFLU Network.' });
      return;
    }

    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId) as any;
    const controls = getMasterAppControls();
    const isAdmin = userRow?.role === 'super_admin' || userRow?.role === 'admin';
    if (controls.maintenanceMode && !isAdmin) {
      res.status(503).json({ error: controls.maintenanceMessage });
      return;
    }
    if (publishToInflu && !isAdmin && !userRow?.influ_publish_access) {
      res.status(403).json({
        error:
          'Se sèlman Admin nan oswa itilizatè li bay admisyon ki ka difize Live dirèkteman sou rezo INFLU.',
        code: 'INFLU_ADMISSION_REQUIRED',
      });
      return;
    }
    if (!controls.liveStreamingEnabled && !isAdmin) {
      res.status(403).json({ error: 'Difizyon Live yo kanpe pou tout platfòm nan pa Administrasyon an.' });
      return;
    }
    if (autoPromote && !controls.autoPromoteGlobalEnabled && !isAdmin) {
      res.status(403).json({ error: 'Pwomosyon otomatik yo kanpe pa Administrasyon an pou kounye a.' });
      return;
    }
    if (!hasUserFullAccess(userRow)) {
      res.status(403).json({
        error:
          'Plan 1,000 Gdes ($1.43 USD) ak Plan Nwèl la pa gen Live Studio. Pran Plan Pro 2,000 Gdes ($2.86 USD) pou fè difizyon Live.',
        code: 'PLAN_UPGRADE_REQUIRED',
      });
      return;
    }

    const allowedByPlan = getAllowedPlatformsForUser(userRow);
    const blocked = platforms.filter((p) => !allowedByPlan.includes(p));
    if (blocked.length > 0) {
      res.status(403).json({
        error: `Pase nan Plan Pro (2,000 Gdes / $2.86 USD) pou difize sou ${blocked.map((p) => getPlatformDisplayName(p)).join(', ')}.`,
        code: 'PLAN_UPGRADE_REQUIRED',
      });
      return;
    }

    const liveCreditCost =
      getActionCreditCostForUser(userRow, 'startLive') +
      (autoPromote && platforms.length > 0 ? getActionCreditCostForUser(userRow, 'autoPromote') : 0);
    let updatedCreditsBalance: number | undefined;
    if (liveCreditCost > 0) {
      try {
        const spendRes = spendUserCredits({
          userId: req.userId!,
          actionKey: 'start_live',
          creditsCost: liveCreditCost,
          note: `Difizyon Live${autoPromote ? ' + Pwomosyon Turbo' : ''}: ${title.slice(0, 60)}`,
        });
        updatedCreditsBalance = spendRes.balanceAfter;
      } catch (err: any) {
        res.status(err?.status || 402).json({
          error: err?.message,
          code: err?.code,
          requiredCredits: err?.requiredCredits,
          balanceCredits: err?.balanceCredits,
          pricing: err?.pricing,
        });
        return;
      }
    }

    const session = getOrCreateLiveConfig(req.userId!);
    const accountRows = db
      .prepare('SELECT * FROM connected_accounts WHERE user_id = ? AND connected = 1')
      .all(req.userId) as any[];

    const accountsByPlatform: Partial<Record<SocialPlatform, AccountCredentials>> = {};
    for (const row of accountRows) {
      const p = row.platform as SocialPlatform;
      accountsByPlatform[p] = {
        platform: p,
        accountHandle: row.account_handle,
        accountName: row.account_name,
        profileUrl: row.profile_url || undefined,
        accessToken: row.access_token || null,
        externalAccountId: row.external_account_id || null,
        mode: row.mode === 'live_api' ? 'live_api' : 'sandbox',
      };
    }

    const broadcastResults =
      platforms.length > 0
        ? await SocialPublisherService.provisionLiveBroadcasts({
            selectedPlatforms: platforms,
            accountsByPlatform,
            title,
          })
        : [];

    const startedAt = new Date().toISOString();
    db.prepare(`
      UPDATE live_streams
      SET title = ?, platforms = ?, status = 'live', started_at = ?, ended_at = NULL, peak_viewers = 0
      WHERE id = ?
    `).run(title, JSON.stringify(platforms), startedAt, session.id);

    let influNetworkPost = null;
    if (publishToInflu) {
      const watchUrl = broadcastResults.find((b: any) => b?.watchUrl)?.watchUrl || '';
      try {
        influNetworkPost = createInfluNetworkPost({
          sourcePostId: session.id,
          userId: req.userId!,
          title,
          content: `Difizyon Live an dirèk sou INFLU: ${title}${platforms.length > 0 ? ` (${platforms.map((p) => getPlatformDisplayName(p)).join(', ')})` : ''}`,
          mediaUrls: [],
          contentType: 'live',
          category: 'gaming',
          externalSourceUrl: watchUrl,
          appUrl: getAppUrl(req),
        });
      } catch (err: any) {
        if (liveCreditCost > 0) {
          refundUserCredits({
            userId: req.userId!,
            actionKey: 'start_live',
            creditsAmount: liveCreditCost,
            note: 'Ranbousman otomatik (Live bloke pa règ sekirite)',
          });
        }
        res.status(err?.code === 'SAFETY_BLOCKED' ? 422 : 403).json({
          error: err?.message || 'Konteni Live sa a bloke pa règ sekirite Rezo INFLU.',
          code: err?.code,
        });
        return;
      }
    }

    let promotionCampaign = null;
    if (autoPromote && (platforms.length > 0 || influNetworkPost)) {
      promotionCampaign = executeAutoPromotion(req.userId!, {
        targetType: 'live',
        targetId: session.id,
        title,
        baseContent: `Live now across ${platforms.map((p) => getPlatformDisplayName(p)).join(', ')}`,
        channels: platforms,
        influPostId: influNetworkPost?.id || null,
      });
    }

    const updated = getOrCreateLiveConfig(req.userId!);
    const influMagneticUrl = influNetworkPost
      ? `${getAppUrl(req)}/p/${influNetworkPost.id}`
      : `${getAppUrl(req)}/feed`;
    res.json({
      liveSession: {
        id: updated.id,
        userId: updated.userId,
        title: updated.title,
        platforms: updated.platforms,
        rtmpIngestUrl: updated.rtmpIngestUrl,
        streamKeyMasked: updated.streamKeyMasked,
        status: updated.status,
        startedAt: updated.startedAt,
        endedAt: updated.endedAt,
        peakViewers: updated.peakViewers,
      },
      broadcastResults,
      promotionCampaign,
      influNetworkPost,
      influMagneticUrl,
      creditsBalance: updatedCreditsBalance,
    });
  });

  app.post('/api/live/stop', requireAuth, (req: AuthedRequest, res) => {
    const session = getOrCreateLiveConfig(req.userId!);
    const realActiveViewers = getLiveActiveViewerCount(session.id);
    const peakViewers = Math.max(
      Number(session.peakViewers || 0),
      realActiveViewers,
      Number(req.body?.peakViewers || 0)
    );
    const endedAt = new Date().toISOString();

    db.prepare(`
      UPDATE live_streams SET status = 'ended', ended_at = ?, peak_viewers = ? WHERE id = ?
    `).run(endedAt, peakViewers, session.id);

    const updated = getOrCreateLiveConfig(req.userId!);
    res.json({
      liveSession: {
        id: updated.id,
        userId: updated.userId,
        title: updated.title,
        platforms: updated.platforms,
        rtmpIngestUrl: updated.rtmpIngestUrl,
        streamKeyMasked: updated.streamKeyMasked,
        status: updated.status,
        startedAt: updated.startedAt,
        endedAt: updated.endedAt,
        peakViewers: updated.peakViewers,
      },
    });
  });

  // Real Persisted Multi-Platform Live Chat & Real Active Viewer Tracking
  app.get('/api/live/chat', requireAuth, async (req: AuthedRequest, res) => {
    const requestedStreamId = String(req.query.liveStreamId || '').trim();
    const session = getOrCreateLiveConfig(req.userId!);
    const targetStreamId = requestedStreamId || session.id;
    const visitorKey = getOrCreateVisitorKey(req, res, { id: req.userId });
    const activeViewers =
      session.status === 'live' ? recordLiveViewerHeartbeat(targetStreamId, visitorKey) : getLiveActiveViewerCount(targetStreamId);
    const messages = listLiveChatMessages(targetStreamId, 80);

    // Also pull real Facebook Live comments if user has an active live_api Facebook broadcast
    const fbLiveId = String(req.query.facebookLiveVideoId || '').trim();
    if (fbLiveId) {
      try {
        const fbVideo = getFacebookLiveVideoById(req.userId!, fbLiveId);
        if (fbVideo && fbVideo.mode === 'live_api') {
          const { token } = resolveFacebookLiveTarget(req.userId!, fbVideo.targetType);
          if (token) {
            const resp = await fetch(
              `https://graph.facebook.com/v27.0/${encodeURIComponent(fbLiveId)}/comments?limit=25&order=reverse_chronological&access_token=${encodeURIComponent(token)}`
            );
            if (resp.ok) {
              const fbComments = (await resp.json().catch(() => ({}))) as any;
              if (Array.isArray(fbComments?.data)) {
                for (const c of fbComments.data.slice(0, 15).reverse()) {
                  if (!c?.message) continue;
                  const dt = new Date(c.created_time || Date.now());
                  messages.push({
                    id: `fb_${String(c.id)}`,
                    liveStreamId: targetStreamId,
                    platform: 'facebook',
                    author: String(c.from?.name || 'Facebook Viewer'),
                    message: String(c.message),
                    timestamp: `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`,
                    source: 'facebook_graph_api',
                  });
                }
              }
            }
          }
        }
      } catch {
        // non-fatal
      }
    }

    res.json({
      liveStreamId: targetStreamId,
      activeViewers,
      messages,
    });
  });

  app.post('/api/live/chat', requireAuth, (req: AuthedRequest, res) => {
    const userRow = db.prepare('SELECT id, display_name FROM users WHERE id = ?').get(req.userId) as any;
    const session = getOrCreateLiveConfig(req.userId!);
    const liveStreamId = String(req.body?.liveStreamId || session.id).trim();
    const message = String(req.body?.message || '').trim();
    const platform = String(req.body?.platform || 'host').trim().slice(0, 32);
    if (!message) {
      res.status(400).json({ error: 'Mesaj chat la pa ka vid.' });
      return;
    }
    const created = addLiveChatMessage({
      liveStreamId,
      userId: req.userId!,
      platform,
      author: userRow?.display_name ? `${userRow.display_name} (Host)` : 'Host',
      message,
    });
    res.status(201).json({ message: created });
  });

  app.post('/api/public/live/:id/heartbeat', (req, res) => {
    const liveStreamId = String(req.params.id || '').trim();
    if (!liveStreamId) {
      res.status(400).json({ error: 'liveStreamId obligatwa.' });
      return;
    }
    const authedUser = getOptionalAuthedUser(req);
    const visitorKey = getOrCreateVisitorKey(req, res, authedUser);
    const activeViewers = recordLiveViewerHeartbeat(liveStreamId, visitorKey);
    res.json({ ok: true, liveStreamId, activeViewers });
  });

  // Facebook Graph API v27.0 Video Encoder Settings validation / lookup
  app.get('/api/live/facebook/encoder-settings', requireAuth, async (req: AuthedRequest, res) => {
    const graphApiVersion = 'v27.0';
    const videoType = String(req.query.video_type || 'live') === 'live' ? 'live' : 'live';
    const width = Math.min(3840, Math.max(320, Number(req.query.input_video_width) || 1920));
    const height = Math.min(2160, Math.max(240, Number(req.query.input_video_height) || 1080));
    const framerate = Math.min(60, Math.max(15, Number(req.query.input_video_framerate) || 30));
    const bitrate = Math.min(15000, Math.max(400, Number(req.query.input_video_bitrate) || 6000));
    const audioChannels = Number(req.query.input_audio_channels) === 1 ? 1 : 2;
    const audioSamplerate = [44100, 48000].includes(Number(req.query.input_audio_samplerate))
      ? Number(req.query.input_audio_samplerate)
      : 48000;
    const capStreamingProtocols = 'rtmps';
    const capVideoCodecs = 'h264';
    const capAudioCodecs = 'aac';

    const requestParams: Record<string, string | number> = {
      video_type: videoType,
      input_video_width: width,
      input_video_height: height,
      input_video_framerate: framerate,
      input_video_bitrate: bitrate,
      input_audio_channels: audioChannels,
      input_audio_samplerate: audioSamplerate,
      cap_streaming_protocols: capStreamingProtocols,
      cap_video_codecs: capVideoCodecs,
      cap_audio_codecs: capAudioCodecs,
    };

    const query = new URLSearchParams(
      Object.entries(requestParams).map(([k, v]) => [k, String(v)])
    );
    const endpointUrl = `https://graph.facebook.com/${graphApiVersion}/video_encoder_settings?${query.toString()}`;

    const fbPage = db
      .prepare('SELECT page_access_token FROM facebook_pages WHERE user_id = ? AND is_active = 1 LIMIT 1')
      .get(req.userId) as { page_access_token?: string } | undefined;
    const fbAcc = db
      .prepare("SELECT access_token FROM connected_accounts WHERE user_id = ? AND platform = 'facebook' LIMIT 1")
      .get(req.userId) as { access_token?: string } | undefined;
    const fbToken = fbPage?.page_access_token || fbAcc?.access_token || '';

    const warnings: string[] = [];
    if (width > 1920 || height > 1080) {
      warnings.push('Facebook Live standard ingest caps most Pages at 1080p60 (1920x1080).');
    }
    if (bitrate > 9000) {
      warnings.push('Recommended max video bitrate for 1080p60 Facebook Live is 9000 kbps (6000 kbps for 1080p30).');
    }

    if (fbToken) {
      try {
        const liveUrl = `${endpointUrl}&access_token=${encodeURIComponent(fbToken)}`;
        const fbResp = await fetch(liveUrl);
        const fbData = await fbResp.json();
        if (fbResp.ok) {
          res.json({
            source: 'facebook_graph_api',
            graphApiVersion,
            endpointUrl,
            requestParams,
            recommendedSettings: {
              protocol: capStreamingProtocols,
              videoCodec: capVideoCodecs,
              audioCodec: capAudioCodecs,
              width: Math.min(width, 1920),
              height: Math.min(height, 1080),
              framerate,
              videoBitrateKbps: Math.min(bitrate, 9000),
              keyframeIntervalSec: 2,
              audioBitrateKbps: 128,
              audioSampleRateHz: audioSamplerate,
              audioChannels,
            },
            rawResponse: fbData,
            warnings,
          });
          return;
        }
        warnings.push(`Graph API fallback (${fbData?.error?.message || fbResp.status})`);
      } catch (err: any) {
        warnings.push(`Graph API request error: ${err?.message || 'network unavailable'}`);
      }
    }

    const recommendedWidth = Math.min(width, 1920);
    const recommendedHeight = Math.min(height, 1080);
    const recommendedBitrate = Math.min(bitrate, framerate > 30 ? 9000 : 6000);

    res.json({
      source: 'facebook_spec_validator',
      graphApiVersion,
      endpointUrl,
      requestParams,
      recommendedSettings: {
        protocol: capStreamingProtocols,
        videoCodec: capVideoCodecs,
        audioCodec: capAudioCodecs,
        width: recommendedWidth,
        height: recommendedHeight,
        framerate,
        videoBitrateKbps: recommendedBitrate,
        keyframeIntervalSec: 2,
        audioBitrateKbps: 128,
        audioSampleRateHz: audioSamplerate,
        audioChannels,
      },
      rawResponse: {
        data: [
          {
            streaming_protocol: 'rtmps',
            video_codec: 'h264',
            audio_codec: 'aac',
            width: recommendedWidth,
            height: recommendedHeight,
            framerate,
            video_bitrate: recommendedBitrate,
            keyframe_interval: 2,
            audio_bitrate: 128,
            audio_channels: audioChannels,
            audio_samplerate: audioSamplerate,
          },
        ],
      },
      warnings,
    });
  });

  // --- Facebook Live Video Broadcasting API v27.0 ---
  const FB_GRAPH_LIVE_VERSION = 'v27.0';

  function formatFacebookLiveError(fbData: any, fallback: string): string {
    const err = fbData?.error;
    if (!err) return fallback;
    const subcode = err.error_subcode;
    if (subcode === 1363120) {
      return 'Permissions error (200 / 1363120): Your Facebook profile must be at least 60 days old before you can go live.';
    }
    if (subcode === 1363144) {
      return 'Permissions error (200 / 1363144): Your Facebook Page or professional mode profile needs at least 100 followers to go live.';
    }
    return err.error_user_msg || err.message || fallback;
  }

  function resolveFacebookLiveTarget(userId: string, targetType: 'page' | 'user') {
    const fbAcc = db
      .prepare("SELECT * FROM connected_accounts WHERE user_id = ? AND platform = 'facebook' LIMIT 1")
      .get(userId) as any | undefined;
    const fbPage = db
      .prepare('SELECT * FROM facebook_pages WHERE user_id = ? AND is_active = 1 LIMIT 1')
      .get(userId) as any | undefined;
    const userRow = db
      .prepare('SELECT display_name FROM users WHERE id = ?')
      .get(userId) as { display_name?: string } | undefined;

    if (targetType === 'user') {
      const targetId = 'me';
      const targetName = userRow?.display_name || fbAcc?.account_name || 'me (User Profile)';
      const token = fbAcc?.user_access_token || fbAcc?.access_token || '';
      const isLiveApi = fbAcc?.mode === 'live_api' && Boolean(token);
      return { targetId, targetName, token, isLiveApi };
    }

    const targetId = fbPage?.page_id || fbAcc?.external_account_id || 'page_primary';
    const targetName = fbPage?.page_name || fbAcc?.account_name || 'Facebook Page';
    const token = fbPage?.page_access_token || fbAcc?.access_token || '';
    const isLiveApi = (fbAcc?.mode === 'live_api' || Boolean(fbPage?.page_access_token)) && Boolean(token);
    return { targetId, targetName, token, isLiveApi };
  }

  async function executeCreateFacebookLiveVideo(
    userId: string,
    opts: {
      targetType: 'page' | 'user';
      title: string;
      description: string;
      status: FacebookLiveStatus;
      inbandGoLive: boolean;
    }
  ): Promise<{ broadcast: FacebookLiveVideo; endpointUrl: string; graphApiVersion: string }> {
    const { targetType, title, description, status: requestedStatus, inbandGoLive: enableInband } = opts;
    const { targetId, targetName, token, isLiveApi } = resolveFacebookLiveTarget(userId, targetType);

    const nowIso = new Date().toISOString();
    const endpointBase = `https://graph.facebook.com/${FB_GRAPH_LIVE_VERSION}/${encodeURIComponent(
      targetId
    )}/live_videos`;
    const publicQuery = new URLSearchParams({ status: requestedStatus });
    const endpointUrl = `${endpointBase}?${publicQuery.toString()}`;

    if (isLiveApi && token) {
      const requestQuery = new URLSearchParams({
        status: requestedStatus,
        title,
        description,
      });
      const resp = await fetch(`${endpointBase}?${requestQuery.toString()}`, {
        method: 'POST',
        body: new URLSearchParams({ access_token: token }),
      });
      const data = (await resp.json()) as any;
      if (!resp.ok || !data?.id) {
        const err: any = new Error(
          formatFacebookLiveError(data, 'Failed to create Facebook LiveVideo object.')
        );
        err.statusCode = 400;
        throw err;
      }

      const liveVideoId = String(data.id);
      const streamUrl = String(data.stream_url || '');
      let secureStreamUrl = String(data.secure_stream_url || '');
      let inbandActive = false;

      if (enableInband && requestedStatus === 'PREVIEW') {
        const inbandResp = await fetch(
          `https://graph.facebook.com/${FB_GRAPH_LIVE_VERSION}/${encodeURIComponent(
            liveVideoId
          )}?fields=${encodeURIComponent('secure_stream_url.inband_go_live(require_inband_signal)')}&access_token=${encodeURIComponent(
            token
          )}`
        );
        const inbandData = (await inbandResp.json()) as any;
        if (inbandResp.ok && inbandData?.secure_stream_url) {
          secureStreamUrl = String(inbandData.secure_stream_url);
          inbandActive = true;
        }
      }

      const saved = upsertFacebookLiveVideo({
        id: liveVideoId,
        userId,
        targetType,
        targetId,
        targetName,
        title,
        description,
        status: requestedStatus,
        streamUrl,
        secureStreamUrl,
        inbandGoLive: inbandActive,
        mode: 'live_api',
        permalinkUrl: data.permalink_url ? `https://www.facebook.com${data.permalink_url}` : '',
        createdAt: nowIso,
        endedAt: null,
      });

      return {
        broadcast: saved,
        endpointUrl,
        graphApiVersion: FB_GRAPH_LIVE_VERSION,
      };
    }

    // Sandbox v27.0 simulation when live Meta Page/User token is not configured yet
    const numericSuffix = String(1953020644810000 + Math.floor(Math.random() * 899999));
    const streamSig = crypto.randomBytes(8).toString('hex');
    const inbandActive = enableInband && requestedStatus === 'PREVIEW';
    const streamUrl = `rtmp://rtmp-api.facebook.com:80/rtmp/${numericSuffix}?ds=1&s_sw=0&a=${streamSig}`;
    const secureStreamUrl = inbandActive
      ? `rtmps://rtmp-pc.facebook.com:443/rtmp/${numericSuffix}?s_bl=1&s_gl=1&a=${streamSig}`
      : `rtmps://rtmp-api.facebook.com:443/rtmp/${numericSuffix}?ds=1&s_sw=0&a=${streamSig}`;

    const saved = upsertFacebookLiveVideo({
      id: numericSuffix,
      userId,
      targetType,
      targetId,
      targetName,
      title,
      description,
      status: requestedStatus,
      streamUrl,
      secureStreamUrl,
      inbandGoLive: inbandActive,
      mode: 'sandbox',
      permalinkUrl: `https://www.facebook.com/${encodeURIComponent(targetId)}/live`,
      createdAt: nowIso,
      endedAt: null,
    });

    return {
      broadcast: saved,
      endpointUrl,
      graphApiVersion: FB_GRAPH_LIVE_VERSION,
    };
  }

  app.get('/api/live/facebook/broadcasts', requireAuth, (req: AuthedRequest, res) => {
    const broadcasts = getFacebookLiveVideosForUser(req.userId!);
    res.json({ broadcasts });
  });

  // Explicit POST /v27.0/me/live_videos?status=LIVE_NOW proxy route
  app.post('/api/v27.0/me/live_videos', requireAuth, async (req: AuthedRequest, res) => {
    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId) as any;
    if (!hasUserFullAccess(userRow)) {
      res.status(403).json({
        error: 'Facebook Live requires Plan Pro (2,000 Gdes / $2.86 USD) Full Access or VIP.',
        code: 'PLAN_UPGRADE_REQUIRED',
      });
      return;
    }
    try {
      const rawStatus = String(req.query.status || req.body?.status || 'LIVE_NOW').toUpperCase();
      const requestedStatus: FacebookLiveStatus = rawStatus === 'PREVIEW' ? 'PREVIEW' : 'LIVE_NOW';
      const title = String(req.query.title || req.body?.title || "Today's Live Video").trim();
      const description = String(
        req.query.description || req.body?.description || 'This is the live video for today.'
      ).trim();
      const enableInband = Boolean(req.body?.inbandGoLive);

      const result = await executeCreateFacebookLiveVideo(req.userId!, {
        targetType: 'user',
        title,
        description,
        status: requestedStatus,
        inbandGoLive: enableInband,
      });

      res.status(201).json(result);
    } catch (err: any) {
      res.status(err?.statusCode || 502).json({
        error: err?.message || 'Facebook Graph API request failed',
      });
    }
  });

  // POST /{PAGE_ID|me}/live_videos?status=LIVE_NOW|PREVIEW&title=...&description=...
  app.post('/api/live/facebook/broadcasts', requireAuth, async (req: AuthedRequest, res) => {
    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId) as any;
    if (!hasUserFullAccess(userRow)) {
      res.status(403).json({
        error: 'Facebook Live requires Plan Pro (2,000 Gdes / $2.86 USD) Full Access or VIP.',
        code: 'PLAN_UPGRADE_REQUIRED',
      });
      return;
    }
    try {
      const targetType = req.body?.targetType === 'user' ? 'user' : 'page';
      const title = String(req.body?.title || "Today's Live Video").trim();
      const description = String(req.body?.description || 'Broadcasting live via Influ').trim();
      const requestedStatus: FacebookLiveStatus =
        req.body?.status === 'PREVIEW' ? 'PREVIEW' : 'LIVE_NOW';
      const enableInband = Boolean(req.body?.inbandGoLive);

      const result = await executeCreateFacebookLiveVideo(req.userId!, {
        targetType,
        title,
        description,
        status: requestedStatus,
        inbandGoLive: enableInband,
      });

      res.status(201).json(result);
    } catch (err: any) {
      res.status(err?.statusCode || 502).json({
        error: err?.message || 'Facebook Graph API request failed',
      });
    }
  });

  // Frame-accurate go-live: GET /{LIVE_VIDEO_ID}?fields=secure_stream_url.inband_go_live(require_inband_signal)
  app.post('/api/live/facebook/broadcasts/:id/inband-go-live', requireAuth, async (req: AuthedRequest, res) => {
    const liveVideoId = String(req.params.id);
    const existing = getFacebookLiveVideoById(req.userId!, liveVideoId);
    if (!existing) {
      res.status(404).json({ error: 'LiveVideo object not found.' });
      return;
    }

    const endpointUrl = `https://graph.facebook.com/${FB_GRAPH_LIVE_VERSION}/${encodeURIComponent(
      liveVideoId
    )}?fields=secure_stream_url.inband_go_live(require_inband_signal)`;

    if (existing.mode === 'live_api') {
      const { token } = resolveFacebookLiveTarget(req.userId!, existing.targetType);
      if (token) {
        const resp = await fetch(`${endpointUrl}&access_token=${encodeURIComponent(token)}`);
        const data = (await resp.json()) as any;
        if (!resp.ok || !data?.secure_stream_url) {
          res.status(400).json({
            error: formatFacebookLiveError(data, 'Failed to enable frame-accurate go-live URL.'),
          });
          return;
        }
        const updated = upsertFacebookLiveVideo({
          ...existing,
          secureStreamUrl: String(data.secure_stream_url),
          inbandGoLive: true,
        });
        res.json({ broadcast: updated, endpointUrl });
        return;
      }
    }

    const sig = crypto.randomBytes(8).toString('hex');
    const updated = upsertFacebookLiveVideo({
      ...existing,
      secureStreamUrl: `rtmps://rtmp-pc.facebook.com:443/rtmp/${encodeURIComponent(liveVideoId)}?s_bl=1&s_gl=1&a=${sig}`,
      inbandGoLive: true,
    });
    res.json({ broadcast: updated, endpointUrl });
  });

  // Promote PREVIEW LiveVideo -> LIVE
  app.post('/api/live/facebook/broadcasts/:id/go-live', requireAuth, async (req: AuthedRequest, res) => {
    const liveVideoId = String(req.params.id);
    const existing = getFacebookLiveVideoById(req.userId!, liveVideoId);
    if (!existing) {
      res.status(404).json({ error: 'LiveVideo object not found.' });
      return;
    }

    const endpointUrl = `https://graph.facebook.com/${FB_GRAPH_LIVE_VERSION}/${encodeURIComponent(
      liveVideoId
    )}?status=LIVE_NOW`;

    if (existing.mode === 'live_api') {
      const { token } = resolveFacebookLiveTarget(req.userId!, existing.targetType);
      if (token) {
        const resp = await fetch(`${endpointUrl}&access_token=${encodeURIComponent(token)}`, {
          method: 'POST',
        });
        const data = (await resp.json()) as any;
        if (!resp.ok) {
          res.status(400).json({
            error: formatFacebookLiveError(data, 'Failed to transition LiveVideo to LIVE.'),
          });
          return;
        }
      }
    }

    const updated = upsertFacebookLiveVideo({
      ...existing,
      status: 'LIVE',
    });
    res.json({ broadcast: updated, endpointUrl });
  });

  // Get broadcast stream health data: GET /{LIVE_VIDEO_ID}?fields=ingest_streams
  app.get('/api/live/facebook/broadcasts/:id/stream-data', requireAuth, async (req: AuthedRequest, res) => {
    const liveVideoId = String(req.params.id);
    const existing = getFacebookLiveVideoById(req.userId!, liveVideoId);
    if (!existing) {
      res.status(404).json({ error: 'LiveVideo object not found.' });
      return;
    }

    const endpointUrl = `https://graph.facebook.com/${FB_GRAPH_LIVE_VERSION}/${encodeURIComponent(
      liveVideoId
    )}?fields=ingest_streams`;

    if (existing.mode === 'live_api') {
      const { token } = resolveFacebookLiveTarget(req.userId!, existing.targetType);
      if (token) {
        const resp = await fetch(`${endpointUrl}&access_token=${encodeURIComponent(token)}`);
        const data = (await resp.json()) as any;
        if (!resp.ok) {
          res.status(400).json({
            error: formatFacebookLiveError(data, 'Failed to fetch ingest_streams from Graph API v27.0.'),
          });
          return;
        }
        res.json({
          id: data.id || liveVideoId,
          ingest_streams: Array.isArray(data.ingest_streams) ? data.ingest_streams : [],
          endpointUrl,
          source: 'facebook_graph_api',
        });
        return;
      }
    }

    res.json({
      id: liveVideoId,
      ingest_streams: [
        {
          id: `19149101${liveVideoId.slice(-6)}`,
          stream_id: '0',
          stream_url: existing.streamUrl,
          secure_stream_url: existing.secureStreamUrl,
          is_master: true,
          stream_health: {
            video_bitrate: 0,
            video_framerate: 0,
            video_gop_size: 2000,
            video_height: 1080,
            video_width: 1920,
            audio_bitrate: 0,
          },
        },
      ],
      endpointUrl,
      source: 'sandbox',
    });
  });

  // Get error code data: GET /{LIVE_VIDEO_ID}?fields=errors
  app.get('/api/live/facebook/broadcasts/:id/errors', requireAuth, async (req: AuthedRequest, res) => {
    const liveVideoId = String(req.params.id);
    const existing = getFacebookLiveVideoById(req.userId!, liveVideoId);
    if (!existing) {
      res.status(404).json({ error: 'LiveVideo object not found.' });
      return;
    }

    const endpointUrl = `https://graph.facebook.com/${FB_GRAPH_LIVE_VERSION}/${encodeURIComponent(
      liveVideoId
    )}?fields=errors`;

    if (existing.mode === 'live_api') {
      const { token } = resolveFacebookLiveTarget(req.userId!, existing.targetType);
      if (token) {
        const resp = await fetch(`${endpointUrl}&access_token=${encodeURIComponent(token)}`);
        const data = (await resp.json()) as any;
        if (!resp.ok) {
          res.status(400).json({
            error: formatFacebookLiveError(data, 'Failed to query LiveVideo errors.'),
          });
          return;
        }
        res.json({
          id: data.id || liveVideoId,
          errors: data.errors || { data: [] },
          endpointUrl,
          source: 'facebook_graph_api',
        });
        return;
      }
    }

    res.json({
      id: liveVideoId,
      errors: {
        data: [
          {
            error_code: 0,
            error_type: 'info',
            error_message:
              existing.status === 'VOD'
                ? 'Broadcast ended and archived as VOD'
                : 'Live Service ready to receive video signal (RTMPS / H.264 / AAC)',
            creation_time: existing.createdAt,
          },
        ],
      },
      endpointUrl,
      source: 'sandbox',
    });
  });

  async function executeEndFacebookLiveVideo(userId: string, liveVideoId: string) {
    const existing = getFacebookLiveVideoById(userId, liveVideoId);
    const endEndpoint = `https://graph.facebook.com/${FB_GRAPH_LIVE_VERSION}/${encodeURIComponent(
      liveVideoId
    )}?end_live_video=true`;
    const statusEndpoint = `https://graph.facebook.com/${FB_GRAPH_LIVE_VERSION}/${encodeURIComponent(
      liveVideoId
    )}?fields=status`;

    let verifiedStatus: FacebookLiveStatus = 'VOD';
    const targetType = existing?.targetType || 'page';
    const { token, isLiveApi } = resolveFacebookLiveTarget(userId, targetType);

    const shouldUseLiveApi = existing ? existing.mode === 'live_api' && Boolean(token) : isLiveApi && Boolean(token);

    if (shouldUseLiveApi && token) {
      const resp = await fetch(`${endEndpoint}&access_token=${encodeURIComponent(token)}`, {
        method: 'POST',
      });
      const data = (await resp.json()) as any;
      if (!resp.ok || !data?.id) {
        const err: any = new Error(
          formatFacebookLiveError(data, 'Failed to end Facebook LiveVideo.')
        );
        err.statusCode = 400;
        throw err;
      }

      const verifyResp = await fetch(`${statusEndpoint}&access_token=${encodeURIComponent(token)}`);
      const verifyData = (await verifyResp.json().catch(() => ({}))) as any;
      if (verifyResp.ok && verifyData?.status === 'VOD') {
        verifiedStatus = 'VOD';
      }
    } else if (!existing && !isLiveApi) {
      // Allow sandbox ending of any provided LiveVideo ID by creating/marking its VOD record
    }

    const nowIso = new Date().toISOString();
    const updated = upsertFacebookLiveVideo({
      id: liveVideoId,
      userId,
      targetType: existing?.targetType || 'page',
      targetId: existing?.targetId || 'me',
      targetName: existing?.targetName || 'Facebook Broadcast',
      title: existing?.title || `LiveVideo ${liveVideoId}`,
      description: existing?.description || '',
      status: verifiedStatus,
      streamUrl: existing?.streamUrl || `rtmp://rtmp-api.facebook.com:80/rtmp/${liveVideoId}`,
      secureStreamUrl: existing?.secureStreamUrl || `rtmps://rtmp-api.facebook.com:443/rtmp/${liveVideoId}`,
      inbandGoLive: existing?.inbandGoLive || false,
      mode: shouldUseLiveApi ? 'live_api' : existing?.mode || 'sandbox',
      permalinkUrl: existing?.permalinkUrl || '',
      createdAt: existing?.createdAt || nowIso,
      endedAt: nowIso,
    });

    return {
      id: liveVideoId,
      broadcast: updated,
      confirmedStatus: { id: liveVideoId, status: verifiedStatus },
      endEndpoint,
      statusEndpoint,
    };
  }

  // Explicit POST /v27.0/<LIVE_VIDEO_ID>?end_live_video=true proxy route
  app.post('/api/v27.0/:liveVideoId', requireAuth, async (req: AuthedRequest, res) => {
    const liveVideoId = String(req.params.liveVideoId || '').trim();
    if (!liveVideoId || liveVideoId === 'me') {
      res.status(400).json({ error: 'Valid LIVE_VIDEO_ID is required.' });
      return;
    }

    const isEndRequest =
      String(req.query.end_live_video) === 'true' || req.body?.end_live_video === true;
    if (!isEndRequest) {
      res.status(400).json({ error: 'Specify ?end_live_video=true to end a LiveVideo broadcast.' });
      return;
    }

    try {
      const result = await executeEndFacebookLiveVideo(req.userId!, liveVideoId);
      res.json(result);
    } catch (err: any) {
      res.status(err?.statusCode || 502).json({
        error: err?.message || 'Failed to end Facebook LiveVideo.',
      });
    }
  });

  // End a broadcast -> VOD: POST /{LIVE_VIDEO_ID}?end_live_video=true + confirm GET /{LIVE_VIDEO_ID}?fields=status
  app.post('/api/live/facebook/broadcasts/:id/end', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const result = await executeEndFacebookLiveVideo(req.userId!, String(req.params.id));
      res.json(result);
    } catch (err: any) {
      res.status(err?.statusCode || 502).json({
        error: err?.message || 'Failed to end Facebook LiveVideo.',
      });
    }
  });

  // Delete a broadcast (VOD): DELETE /{LIVE_VIDEO_ID}
  app.delete('/api/live/facebook/broadcasts/:id', requireAuth, async (req: AuthedRequest, res) => {
    const liveVideoId = String(req.params.id);
    const existing = getFacebookLiveVideoById(req.userId!, liveVideoId);
    if (!existing) {
      res.status(404).json({ error: 'LiveVideo object not found.' });
      return;
    }

    const deleteEndpoint = `https://graph.facebook.com/${FB_GRAPH_LIVE_VERSION}/${encodeURIComponent(
      liveVideoId
    )}`;

    if (existing.mode === 'live_api') {
      const { token } = resolveFacebookLiveTarget(req.userId!, existing.targetType);
      if (token) {
        const resp = await fetch(`${deleteEndpoint}?access_token=${encodeURIComponent(token)}`, {
          method: 'DELETE',
        });
        const data = (await resp.json()) as any;
        if (!resp.ok || data?.success === false) {
          res.status(400).json({
            error: formatFacebookLiveError(data, 'Failed to delete Facebook LiveVideo VOD.'),
          });
          return;
        }
      }
    }

    deleteFacebookLiveVideoById(req.userId!, liveVideoId);
    res.json({ success: true, id: liveVideoId, deleteEndpoint });
  });

  const userDmSockets = new Map<string, Set<WebSocket>>();
  const pushInfluDmEvent = (userId: string, payload: Record<string, unknown>) => {
    const sockets = userDmSockets.get(userId);
    if (!sockets || sockets.size === 0) return;
    const raw = JSON.stringify(payload);
    for (const sock of sockets) {
      if (sock.readyState === WebSocket.OPEN) {
        sock.send(raw);
      }
    }
  };

  // --- INFLU Social Network, Public Audience Retention, Admissions & Monetization API ---
  app.get('/api/influ-network/feed', (req, res) => {
    const authedUser = getOptionalAuthedUser(req);
    const visitorKey = getOrCreateVisitorKey(req, res, authedUser);
    if (String(req.query.track || '') === '1') {
      recordInfluVisit(visitorKey, undefined, String(req.headers.referer || ''));
    }
    const data = getInfluNetworkFeedData({
      visitorKey,
      currentUserId: authedUser?.id || undefined,
      appUrl: getAppUrl(req),
      limit: Number(req.query.limit || 40),
    });
    res.json(data);
  });

  app.get('/api/influ-network/posts/:id', (req, res) => {
    const authedUser = getOptionalAuthedUser(req);
    const visitorKey = getOrCreateVisitorKey(req, res, authedUser);
    const postId = String(req.params.id || '').trim();
    if (String(req.query.track || '') !== '0') {
      recordInfluVisit(visitorKey, postId, String(req.headers.referer || ''));
    }
    const found = getInfluNetworkPostById(postId, visitorKey, getAppUrl(req), {
      currentUserId: authedUser?.id || undefined,
    });
    if (!found) {
      res.status(404).json({ error: 'Piblikasyon INFLU sa a pa jwenn.' });
      return;
    }
    const feedMeta = getInfluNetworkFeedData({
      visitorKey,
      currentUserId: authedUser?.id || undefined,
      appUrl: getAppUrl(req),
      limit: 5,
    });
    res.json({
      ...found,
      featuredAdminPost: feedMeta.featuredAdminPost,
      subscriberCount: feedMeta.subscriberCount,
      isSubscribed: feedMeta.isSubscribed,
    });
  });

  app.post('/api/influ-network/posts', requireAuth, dmPostLimiter, (req: AuthedRequest, res) => {
    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId) as any;
    if (!userRow) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    const isAdmin = userRow.role === 'super_admin' || userRow.role === 'admin';
    const onChristmas = isChristmasPlanRow(userRow);
    if (!isAdmin && !userRow.influ_publish_access && !onChristmas) {
      res.status(403).json({
        error:
          'Pataje APK INFLU la pou debloke Plan Nwèl Gratis la, oswa mande Super Admin nan admisyon pou pibliye sou rezo INFLU.',
        code: 'INFLU_ADMISSION_REQUIRED',
      });
      return;
    }

    const title = String(req.body?.title || '').trim();
    const content = String(req.body?.content || '').trim();
    const mediaUrls = Array.isArray(req.body?.mediaUrls)
      ? req.body.mediaUrls.map((u: unknown) => safeMediaOrLinkUrl(u)).filter(Boolean).slice(0, 12)
      : [];

    const allowedContentTypes: InfluContentType[] = [
      'text',
      'photo',
      'video',
      'live',
      'document',
      'archive',
      'audio',
      'mixed',
    ];
    const rawType = String(req.body?.contentType || 'text') as InfluContentType;
    let contentType: InfluContentType = allowedContentTypes.includes(rawType) ? rawType : 'text';
    if (!isAdmin && !['text', 'photo', 'video', 'live'].includes(contentType)) {
      contentType = 'text';
    }

    const rawAttachments = Array.isArray(req.body?.attachments) ? req.body.attachments : [];
    const attachments: InfluAttachment[] = [];
    for (const item of rawAttachments.slice(0, 12)) {
      if (!item || typeof item !== 'object') continue;
      const safeUrl = safeMediaOrLinkUrl((item as any).url);
      if (!safeUrl) continue;
      const rawKind = String((item as any).kind || 'other');
      const kind: InfluAttachment['kind'] =
        rawKind === 'photo' ||
        rawKind === 'video' ||
        rawKind === 'audio' ||
        rawKind === 'document' ||
        rawKind === 'archive'
          ? rawKind
          : 'other';

      if (!isAdmin && (kind === 'document' || kind === 'archive' || kind === 'other')) {
        res.status(403).json({
          error: 'Se sèlman Admin nan ki ka pibliye dokiman, ZIP oswa fichye jeneral sou rezo INFLU.',
        });
        return;
      }

      const rawDur = (item as any).durationSeconds;
      const durationSeconds =
        typeof rawDur === 'number' && Number.isFinite(rawDur) && rawDur >= 0
          ? Math.round(rawDur)
          : undefined;
      if (kind === 'video' && durationSeconds !== undefined && durationSeconds > MAX_INFLU_VIDEO_DURATION_SECONDS) {
        res.status(400).json({
          error: 'Videyo a depase limit maksimòm 02:00:00 (2 èdtan) ki otorize sou rezo INFLU.',
        });
        return;
      }

      attachments.push({
        url: safeUrl,
        name: String((item as any).name || 'Fichye INFLU').trim().slice(0, 140),
        mimeType: String((item as any).mimeType || 'application/octet-stream').trim().slice(0, 120),
        sizeBytes: Math.max(0, Math.round(Number((item as any).sizeBytes || 0))),
        kind,
        durationSeconds,
      });
    }

    const category = normalizeContentCategory(req.body?.category);
    const externalSourceUrl = safeMediaOrLinkUrl(req.body?.externalSourceUrl);
    const rawPriceHtg = Number(req.body?.priceHtg || 0);
    const priceHtg =
      Number.isFinite(rawPriceHtg) && rawPriceHtg > 0
        ? Math.min(50000, Math.max(25, Math.round(rawPriceHtg)))
        : 0;

    if (!content && mediaUrls.length === 0 && attachments.length === 0) {
      res.status(400).json({ error: 'Ekri tèks oswa ajoute omwen yon fichye/medya anvan ou pibliye sou INFLU.' });
      return;
    }

    const autoPromote = Boolean(req.body?.autoPromote);
    const totalCreditsCost =
      getActionCreditCostForUser(userRow, 'publishInflu') +
      (autoPromote ? getActionCreditCostForUser(userRow, 'autoPromote') : 0);

    let updatedCreditsBalance: number | undefined;
    if (totalCreditsCost > 0) {
      try {
        const spendRes = spendUserCredits({
          userId: userRow.id,
          actionKey: 'publish_influ',
          creditsCost: totalCreditsCost,
          note: `Piblikasyon Rezo INFLU${autoPromote ? ' + Pwomosyon Turbo' : ''}: ${(title || content || 'Pòs').slice(0, 60)}`,
        });
        updatedCreditsBalance = spendRes.balanceAfter;
      } catch (err: any) {
        res.status(err?.status || 402).json({
          error: err?.message,
          code: err?.code,
          requiredCredits: err?.requiredCredits,
          balanceCredits: err?.balanceCredits,
          pricing: err?.pricing,
        });
        return;
      }
    }

    try {
      const post = createInfluNetworkPost({
        userId: userRow.id,
        title,
        content,
        mediaUrls,
        attachments,
        contentType,
        category,
        externalSourceUrl,
        priceHtg,
        appUrl: getAppUrl(req),
      });

      let promotionCampaign = null;
      if (autoPromote) {
        promotionCampaign = executeAutoPromotion(userRow.id, {
          targetType: 'post',
          targetId: post.id,
          title: post.title || 'Piblikasyon INFLU',
          baseContent: post.content,
          channels: ['facebook', 'x', 'linkedin', 'pinterest'],
          influPostId: post.id,
        });
      }

      if (isAdmin) {
        logAdminAction(
          userRow.email,
          'PUBLISH_INFLU_NETWORK',
          'influ_network_post',
          post.id,
          `Published "${post.title || post.content.slice(0, 60)}" (${contentType}) onto INFLU Network & Google SEO Feed`
        );
      }

      const refreshedPost =
        getInfluNetworkPostById(post.id, undefined, getAppUrl(req), {
          currentUserId: userRow.id,
          revealRealAuthor: isAdmin,
        })?.post || post;
      res.status(201).json({
        post: refreshedPost,
        promotionCampaign,
        creditsBalance: updatedCreditsBalance,
      });
    } catch (err: any) {
      if (totalCreditsCost > 0) {
        updatedCreditsBalance = refundUserCredits({
          userId: userRow.id,
          actionKey: 'publish_influ',
          creditsAmount: totalCreditsCost,
          note: 'Ranbousman otomatik (piblikasyon anile)',
        });
      }
      const status =
        err?.code === 'SAFETY_BLOCKED'
          ? 422
          : err?.code === 'SAFETY_RESTRICTED'
            ? 403
            : 400;
      res.status(status).json({
        error: err?.message || 'Pa kapab pibliye sou Rezo INFLU.',
        code: err?.code,
        creditsBalance: updatedCreditsBalance,
      });
    }
  });

  app.post('/api/influ-network/posts/:id/like', (req, res) => {
    const authedUser = getOptionalAuthedUser(req);
    const visitorKey = getOrCreateVisitorKey(req, res, authedUser);
    const result = toggleInfluReaction({
      networkPostId: String(req.params.id || '').trim(),
      visitorKey,
      reactionType: 'like',
    });
    if (!result) {
      res.status(404).json({ error: 'Piblikasyon pa jwenn.' });
      return;
    }
    res.json(result);
  });

  app.post('/api/influ-network/posts/:id/reshare', (req, res) => {
    const authedUser = getOptionalAuthedUser(req);
    const visitorKey = getOrCreateVisitorKey(req, res, authedUser);
    const result = toggleInfluReaction({
      networkPostId: String(req.params.id || '').trim(),
      visitorKey,
      reactionType: 'reshare',
    });
    if (!result) {
      res.status(404).json({ error: 'Piblikasyon pa jwenn.' });
      return;
    }
    res.json(result);
  });

  app.post('/api/influ-network/posts/:id/share', (req, res) => {
    const result = incrementInfluShare(String(req.params.id || '').trim());
    if (!result) {
      res.status(404).json({ error: 'Piblikasyon pa jwenn.' });
      return;
    }
    res.json(result);
  });

  app.post('/api/influ-network/posts/:id/comments', (req, res) => {
    const authedUser = getOptionalAuthedUser(req);
    const postId = String(req.params.id || '').trim();
    const authorName = authedUser?.display_name || String(req.body?.authorName || 'Vizitè INFLU');
    const commentText = String(req.body?.commentText || '').trim();
    if (!commentText) {
      res.status(400).json({ error: 'Ekri yon kòmantè anvan ou voye l.' });
      return;
    }
    if (authedUser?.id) {
      const restriction = isUserSafetyRestricted(authedUser.id);
      if (restriction.restricted) {
        res.status(403).json({
          error:
            'Kont ou gen yon restriksyon sekirite tanporè akoz konteni ki vyole règleman kont vyolans, asèlman oswa chantaj.',
          code: 'SAFETY_RESTRICTED',
        });
        return;
      }
    }
    const safety = moderateInfluContent([authorName, commentText]);
    if (!safety.allowed && safety.category) {
      if (authedUser?.id) {
        recordSafetyIncidentAndMaybeRestrict({
          userId: authedUser.id,
          surface: 'comment',
          category: safety.category,
          matchedTerms: safety.matchedTerms,
          excerpt: commentText,
        });
      }
      res.status(422).json({
        error: safety.reasonHt,
        code: 'SAFETY_BLOCKED',
      });
      return;
    }
    const comment = addInfluComment({
      networkPostId: postId,
      userId: authedUser?.id || null,
      authorName,
      commentText,
    });
    if (!comment) {
      res.status(404).json({ error: 'Piblikasyon pa jwenn.' });
      return;
    }
    res.status(201).json({ comment });
  });

  // --- Anonymous Direct Messaging & Abuse Report Routes ---
  app.get('/api/influ-network/dm/recipients', requireAuth, (req: AuthedRequest, res) => {
    try {
      updateUserPeriphery(req.userId!, computeNetworkPeripheryHash(req));
    } catch {
      // non-fatal
    }
    const recipients = listInfluDmRecipients(req.userId!);
    res.json({ recipients });
  });

  app.get('/api/influ-network/dm/threads', requireAuth, (req: AuthedRequest, res) => {
    const threads = listInfluDmThreadsForUser(req.userId!);
    res.json({ threads });
  });

  app.post('/api/influ-network/dm/threads', requireAuth, dmPostLimiter, (req: AuthedRequest, res) => {
    const postId = String(req.body?.postId || '').trim();
    const recipientUserId = String(req.body?.recipientUserId || '').trim();
    if (!postId && !recipientUserId) {
      res.status(400).json({ error: 'Chwazi yon itilizatè oswa yon piblikasyon pou kòmanse yon mesaj prive.' });
      return;
    }
    try {
      const thread = recipientUserId
        ? startOrGetDirectInfluDmThread({
            senderUserId: req.userId!,
            recipientUserId,
          })
        : startOrGetInfluDmThreadForPost({
            senderUserId: req.userId!,
            postId,
          });
      res.status(201).json({ thread });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Pa kapab louvri konvèsasyon prive a.' });
    }
  });

  app.get(
    '/api/influ-network/dm/threads/:threadId/messages',
    requireAuth,
    (req: AuthedRequest, res) => {
      const threadId = String(req.params.threadId || '').trim();
      try {
        const data = getInfluDmThreadMessagesForUser({
          threadId,
          userId: req.userId!,
        });
        res.json(data);
      } catch (err: any) {
        res.status(404).json({ error: err?.message || 'Konvèsasyon prive pa jwenn.' });
      }
    }
  );

  app.post(
    '/api/influ-network/dm/threads/:threadId/messages',
    requireAuth,
    dmPostLimiter,
    (req: AuthedRequest, res) => {
      const threadId = String(req.params.threadId || '').trim();
      const body = String(req.body?.body || '').trim();
      try {
        const result = sendInfluDmMessage({
          threadId,
          senderUserId: req.userId!,
          body,
        });
        pushInfluDmEvent(req.userId!, {
          type: 'dm:message',
          thread: result.threadForSender,
          message: result.messageForSender,
        });
        pushInfluDmEvent(result.recipientUserId, {
          type: 'dm:message',
          thread: result.threadForRecipient,
          message: result.messageForRecipient,
        });
        res.status(201).json({
          thread: result.threadForSender,
          message: result.messageForSender,
        });
      } catch (err: any) {
        const status =
          err?.code === 'SAFETY_BLOCKED'
            ? 422
            : err?.code === 'SAFETY_RESTRICTED'
              ? 403
              : 400;
        res.status(status).json({
          error: err?.message || 'Pa kapab voye mesaj prive a.',
          code: err?.code,
        });
      }
    }
  );

  app.post(
    '/api/influ-network/dm/threads/:threadId/block',
    requireAuth,
    (req: AuthedRequest, res) => {
      const threadId = String(req.params.threadId || '').trim();
      try {
        const result = setInfluDmThreadBlock({
          threadId,
          blockerUserId: req.userId!,
          blocked: true,
        });
        pushInfluDmEvent(result.peerUserId, { type: 'dm:thread_updated', threadId });
        res.json({ ok: true, thread: result.thread });
      } catch (err: any) {
        res.status(400).json({ error: err?.message || 'Pa kapab bloke itilizatè a.' });
      }
    }
  );

  app.post(
    '/api/influ-network/dm/threads/:threadId/unblock',
    requireAuth,
    (req: AuthedRequest, res) => {
      const threadId = String(req.params.threadId || '').trim();
      try {
        const result = setInfluDmThreadBlock({
          threadId,
          blockerUserId: req.userId!,
          blocked: false,
        });
        pushInfluDmEvent(result.peerUserId, { type: 'dm:thread_updated', threadId });
        res.json({ ok: true, thread: result.thread });
      } catch (err: any) {
        res.status(400).json({ error: err?.message || 'Pa kapab debloke itilizatè a.' });
      }
    }
  );

  app.post('/api/influ-network/report', requireAuth, dmPostLimiter, (req: AuthedRequest, res) => {
    const rawTargetType = String(req.body?.targetType || '').trim();
    const targetType =
      rawTargetType === 'post' ||
      rawTargetType === 'comment' ||
      rawTargetType === 'dm_thread' ||
      rawTargetType === 'dm_message'
        ? rawTargetType
        : null;
    const rawReason = String(req.body?.reason || '').trim();
    const reason: InfluSafetyCategory | null =
      rawReason === 'violence' ||
      rawReason === 'harassment' ||
      rawReason === 'blackmail' ||
      rawReason === 'bad_content'
        ? rawReason
        : null;
    const targetId = String(req.body?.targetId || '').trim();
    if (!targetType || !reason || !targetId) {
      res.status(400).json({
        error: 'Chwazi sa ou vle siyale a ak rezon sekirite a (vyolans, asèlman, chantaj, oswa move konteni).',
      });
      return;
    }

    try {
      const report = createInfluAbuseReport({
        reporterUserId: req.userId!,
        targetType,
        targetId,
        reason,
        details: typeof req.body?.details === 'string' ? req.body.details : '',
      });
      res.status(201).json({ ok: true, report });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Pa kapab anrejistre siyalman an.' });
    }
  });

  app.post('/api/influ-network/follow', (req, res) => {
    const authedUser = getOptionalAuthedUser(req);
    const visitorKey = getOrCreateVisitorKey(req, res, authedUser);
    const networkPostId = req.body?.networkPostId ? String(req.body.networkPostId).trim() : undefined;
    const result = toggleInfluFollow({
      visitorKey,
      userId: authedUser?.id || null,
      followerName: authedUser?.display_name || String(req.body?.followerName || 'Vizitè INFLU'),
      followerEmail: authedUser?.email || '',
      networkPostId,
    });
    res.json(result);
  });

  app.post('/api/influ-network/admission/request', requireAuth, (req: AuthedRequest, res) => {
    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId) as any;
    if (!userRow) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    if (userRow.role === 'super_admin' || userRow.influ_publish_access) {
      res.json({ ok: true, user: mapUserRow(userRow) });
      return;
    }
    const note = String(req.body?.note || '').trim().slice(0, 500);
    if (!note) {
      res.status(400).json({ error: 'Tanpri ekri rezon ki fè ou vle pibliye sou Rezo INFLU anvan ou voye demand lan.' });
      return;
    }
    const nowIso = new Date().toISOString();
    db.prepare(`
      UPDATE users
      SET influ_admission_status = 'pending',
          influ_admission_note = ?,
          influ_admission_requested_at = ?
      WHERE id = ?
    `).run(note, nowIso, userRow.id);

    createNotification({
      title: `Nouvo Demand Admisyon INFLU: ${userRow.display_name}`,
      message: `${userRow.display_name} (${userRow.email}) mande pèmisyon pou pibliye konteni dirèkteman sou rezo INFLU.\nRezon demand lan: ${note}`,
      severity: 'info',
      targetAudience: 'user',
      targetEmail: SUPER_ADMIN_EMAIL,
      createdBy: userRow.email,
    });

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(userRow.id);
    res.json({ ok: true, user: mapUserRow(updated) });
  });

  app.get('/api/influ-network/monetization', requireAuth, requireSuperAdmin, (req: AuthedRequest, res) => {
    const fullSummary = getInfluMonetizationSummary(getAppUrl(req));
    res.json({ summary: fullSummary, scope: 'all' });
  });

  app.post(
    '/api/admin/influ-network/admissions/:userId',
    requireAuth,
    requireSuperAdmin,
    (req: AuthedRequest, res) => {
      const targetId = String(req.params.userId || '').trim();
      const targetUser = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId) as any;
      if (!targetUser) {
        res.status(404).json({ error: 'Itilizatè pa jwenn.' });
        return;
      }
      if (targetUser.role === 'super_admin') {
        res.json({ ok: true, user: mapUserRow(targetUser) });
        return;
      }

      const decisionRaw = String(req.body?.decision || 'approve');
      const decision: 'approve' | 'reject' | 'revoke' =
        decisionRaw === 'reject' ? 'reject' : decisionRaw === 'revoke' ? 'revoke' : 'approve';

      const accessVal = decision === 'approve' ? 1 : 0;
      const statusVal =
        decision === 'approve' ? 'approved' : decision === 'reject' ? 'rejected' : 'none';

      db.prepare(`
        UPDATE users
        SET influ_publish_access = ?,
            influ_admission_status = ?
        WHERE id = ?
      `).run(accessVal, statusVal, targetId);

      createNotification({
        title:
          decision === 'approve'
            ? 'Admisyon Rezo INFLU Akòde!'
            : 'Mizajou sou Demand Admisyon INFLU',
        message:
          decision === 'approve'
            ? 'Super Admin INFLU ba ou aksè pou pibliye dirèkteman sou rezo INFLU ak sou akèy piblik Google la!'
            : decision === 'reject'
              ? 'Demand admisyon ou pou pibliye sou rezo INFLU pa aksepte kounye a.'
              : 'Aksè piblikasyon dirèk sou rezo INFLU retire sou kont ou.',
        severity: decision === 'approve' ? 'success' : 'warning',
        targetAudience: 'user',
        targetEmail: targetUser.email,
        createdBy: req.userEmail || SUPER_ADMIN_EMAIL,
      });

      logAdminAction(
        req.userEmail || SUPER_ADMIN_EMAIL,
        `INFLU_ADMISSION_${decision.toUpperCase()}`,
        'user',
        targetId,
        `${targetUser.email} -> influ_publish_access=${accessVal} (${statusVal})`
      );

      const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId);
      res.json({ ok: true, user: mapUserRow(updated) });
    }
  );

  app.put(
    '/api/admin/influ-network/monetization-rates',
    requireAuth,
    requireSuperAdmin,
    (req: AuthedRequest, res) => {
      const rates = setInfluMonetizationRates({
        perPostHtg: req.body?.perPostHtg,
        perViewHtg: req.body?.perViewHtg,
        perLikeHtg: req.body?.perLikeHtg,
        perShareHtg: req.body?.perShareHtg,
        perSubscribeHtg: req.body?.perSubscribeHtg,
        htgPerUsd: req.body?.htgPerUsd,
      });
      logAdminAction(
        req.userEmail || SUPER_ADMIN_EMAIL,
        'UPDATE_INFLU_MONETIZATION_RATES',
        'config',
        'influ_monetization',
        `Updated rates: post=${rates.perPostHtg} HTG, view=${rates.perViewHtg} HTG, like=${rates.perLikeHtg} HTG, share=${rates.perShareHtg} HTG, sub=${rates.perSubscribeHtg} HTG`
      );
      res.json({
        ok: true,
        rates,
        summary: getInfluMonetizationSummary(getAppUrl(req)),
      });
    }
  );

  // --- Super Admin Kryptinflu Wallet Routes (1 Kryptinflu = 50 HTG) ---
  app.get('/api/admin/kryptinflu-wallet', requireAuth, requireSuperAdmin, (_req, res) => {
    res.json({ wallet: getKryptinfluWalletSummary() });
  });

  app.post('/api/admin/kryptinflu-wallet/claim', requireAuth, requireSuperAdmin, (req: AuthedRequest, res) => {
    const rawAmount = req.body?.amountHtg;
    const requestedHtg =
      rawAmount !== undefined && rawAmount !== null && String(rawAmount).trim() !== ''
        ? Number(rawAmount)
        : undefined;
    if (requestedHtg !== undefined && (!Number.isFinite(requestedHtg) || requestedHtg <= 0)) {
      res.status(400).json({ error: 'Montan HTG pou ankese a dwe yon chif pozitif.' });
      return;
    }
    const note = typeof req.body?.note === 'string' ? req.body.note : '';

    try {
      const result = claimEarningsIntoKryptinfluWallet(requestedHtg, note);
      logAdminAction(
        req.userEmail || SUPER_ADMIN_EMAIL,
        'CLAIM_KRYPTINFLU_WALLET',
        'kryptinflu_wallet',
        result.entry.id,
        `Ankese ${result.entry.amountHtg} HTG -> ${result.entry.amountKri} KRI`
      );
      res.status(201).json({ ok: true, entry: result.entry, wallet: result.wallet });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Pa kapab ankese nan bous Kryptinflu la.' });
    }
  });

  app.post('/api/admin/kryptinflu-wallet/withdraw', requireAuth, requireSuperAdmin, (req: AuthedRequest, res) => {
    const amountKri = Number(req.body?.amountKri);
    const methodRaw = String(req.body?.payoutMethod || 'DirectVault').trim();
    const payoutMethod =
      methodRaw === 'Tranzak' ||
      methodRaw === 'MonCash' ||
      methodRaw === 'NatCash' ||
      methodRaw === 'DirectVault'
        ? methodRaw
        : null;

    if (!payoutMethod) {
      res.status(400).json({ error: 'Chwazi yon metòd retrè ki valab (DirectVault, Tranzak, MonCash, oswa NatCash).' });
      return;
    }
    if (!Number.isFinite(amountKri) || amountKri <= 0) {
      res.status(400).json({ error: 'Antre yon kantite Kryptinflu ki valab.' });
      return;
    }

    try {
      const result = withdrawFromKryptinfluWallet({
        amountKri,
        payoutMethod,
        payoutAccount: typeof req.body?.payoutAccount === 'string' ? req.body.payoutAccount : '',
        note: typeof req.body?.note === 'string' ? req.body.note : '',
      });
      logAdminAction(
        req.userEmail || SUPER_ADMIN_EMAIL,
        'WITHDRAW_KRYPTINFLU_WALLET',
        'kryptinflu_wallet',
        result.entry.id,
        `Retrè ${result.entry.amountKri} KRI (${result.entry.amountHtg} HTG) via ${payoutMethod}`
      );
      res.status(201).json({ ok: true, entry: result.entry, wallet: result.wallet });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Pa kapab trete retrè Kryptinflu a.' });
    }
  });

  app.post(
    '/api/admin/kryptinflu-wallet/withdrawals/:id/resolve',
    requireAuth,
    requireSuperAdmin,
    (req: AuthedRequest, res) => {
      const entryId = String(req.params.id || '').trim();
      const action = req.body?.action === 'cancel' ? 'cancel' : 'settle';
      try {
        const result = resolveKryptinfluWithdrawalEntry({ entryId, action });
        logAdminAction(
          req.userEmail || SUPER_ADMIN_EMAIL,
          action === 'cancel' ? 'CANCEL_KRYPTINFLU_WITHDRAWAL' : 'SETTLE_KRYPTINFLU_WITHDRAWAL',
          'kryptinflu_wallet',
          entryId,
          `${action === 'cancel' ? 'Anile & ranbouse' : 'Konfime'} retrè ${result.entry.amountKri} KRI (${result.entry.amountHtg} HTG)`
        );
        res.json({ ok: true, entry: result.entry, wallet: result.wallet });
      } catch (err: any) {
        res.status(400).json({ error: err?.message || 'Pa kapab mete estati retrè Kryptinflu a ajou.' });
      }
    }
  );

  // --- Real Content Monetization (Tips, Paid Content Unlocks, Post Boosts) & Creator Payouts ---
  app.get('/api/payments/public-config', (_req, res) => {
    res.json({ paymentConfig: getPaymentConfig() });
  });

  app.post('/api/influ-network/posts/:id/checkout', async (req, res) => {
    const authedUser = getOptionalAuthedUser(req);
    const visitorKey = getOrCreateVisitorKey(req, res, authedUser);
    const postId = String(req.params.id || '').trim();
    const postRow = db
      .prepare("SELECT * FROM influ_network_posts WHERE id = ? AND status = 'published' LIMIT 1")
      .get(postId) as any;
    if (!postRow) {
      res.status(404).json({ error: 'Piblikasyon INFLU sa a pa jwenn.' });
      return;
    }

    const actionRaw = String(req.body?.action || 'tip').trim();
    const txType = actionRaw === 'unlock' ? 'unlock' : actionRaw === 'boost' ? 'boost' : 'tip';
    const methodRaw = String(req.body?.paymentMethod || 'Tranzak').trim();
    const paymentMethod: 'Tranzak' | 'MonCash' | 'NatCash' =
      methodRaw === 'MonCash' ? 'MonCash' : methodRaw === 'NatCash' ? 'NatCash' : 'Tranzak';

    // Never trust client-supplied price for paid unlock; always read authoritative price from DB
    let chargeHtg = 0;
    if (txType === 'unlock') {
      chargeHtg = Number(postRow.price_htg || 0);
      if (chargeHtg < 25) {
        res.status(400).json({ error: 'Piblikasyon sa a deja gratis.' });
        return;
      }
    } else {
      chargeHtg = Number(req.body?.amountHtg || 0);
      if (!Number.isFinite(chargeHtg) || chargeHtg < 25 || chargeHtg > 500000) {
        res.status(400).json({ error: 'Montan an dwe ant 25 HTG ak 500,000 HTG.' });
        return;
      }
      chargeHtg = Number(chargeHtg.toFixed(2));
    }

    const cfg = getPaymentConfig();
    const buyerName = String(
      authedUser?.display_name || req.body?.buyerName || 'Sipòtè INFLU'
    )
      .trim()
      .slice(0, 80);
    const payerPhone = String(req.body?.payerPhone || '').trim().slice(0, 32);
    const referenceCode = String(req.body?.referenceCode || '').trim().slice(0, 80);
    const note = String(req.body?.note || '').trim().slice(0, 200);
    const appUrl = getAppUrl(req);
    const orderId = `CNT${Date.now()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    // Mode 1: Tranzak API Checkout (Card, MonCash, NatCash)
    if (paymentMethod === 'Tranzak' && cfg.tranzakApiConfigured && !req.body?.manualTransfer) {
      try {
        const rates = getInfluMonetizationRates();
        const currencyCode = cfg.tranzakCurrency;
        const chargeAmount =
          currencyCode === 'USD'
            ? Math.max(0.5, Number((chargeHtg / Math.max(1, rates.htgPerUsd)).toFixed(2)))
            : chargeHtg;
        const created = await createTranzakPaymentRequest({
          mode: cfg.tranzakMode,
          amount: chargeAmount,
          currencyCode,
          description: `INFLU ${txType === 'unlock' ? 'Deblokaj Konteni' : txType === 'boost' ? 'Boost Piblikasyon' : 'Tip Kreyatè'}`,
          mchTransactionRef: orderId,
          returnUrl: `${appUrl}/api/payments/tranzak/return?orderId=${encodeURIComponent(orderId)}`,
          cancelUrl: `${appUrl}/api/payments/tranzak/cancel`,
          callbackUrl: `${appUrl}/api/payments/tranzak/webhook`,
        });

        const txRecord = createContentMonetizationTransaction({
          postId,
          txType,
          grossAmountHtg: chargeHtg,
          buyerUserId: authedUser?.id || null,
          buyerVisitorKey: visitorKey,
          buyerName,
          paymentMethod: 'Tranzak',
          provider: 'tranzak_api',
          referenceCode: orderId,
          payerPhone,
          orderId,
          transactionId: created.requestId,
          note,
        });

        res.status(201).json({
          mode: 'redirect',
          provider: 'tranzak_api',
          orderId,
          requestId: created.requestId,
          redirectUrl: created.paymentAuthUrl,
          transaction: txRecord,
        });
        return;
      } catch (err: any) {
        res.status(502).json({ error: err?.message || 'Pa kapab kreye peman Tranzak la.' });
        return;
      }
    }

    // Mode 2: MonCash Business API Checkout
    if (paymentMethod === 'MonCash' && cfg.moncashApiConfigured && !req.body?.manualTransfer) {
      try {
        const token = await getMonCashAccessToken(cfg.moncashMode);
        const { apiBase, redirectBase } = getMonCashEndpoints(cfg.moncashMode);
        const resp = await fetch(`${apiBase}/v1/CreatePayment`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            amount: chargeHtg,
            orderId,
          }),
        });
        const data = (await resp.json().catch(() => ({}))) as any;
        const payToken = data?.payment_token?.token;
        if (!resp.ok || !payToken) {
          throw new Error(data?.message || data?.error || 'MonCash CreatePayment failed.');
        }

        const txRecord = createContentMonetizationTransaction({
          postId,
          txType,
          grossAmountHtg: chargeHtg,
          buyerUserId: authedUser?.id || null,
          buyerVisitorKey: visitorKey,
          buyerName,
          paymentMethod: 'MonCash',
          provider: 'moncash_api',
          referenceCode: orderId,
          payerPhone,
          orderId,
          note,
        });

        res.status(201).json({
          mode: 'redirect',
          provider: 'moncash_api',
          orderId,
          redirectUrl: `${redirectBase}?token=${encodeURIComponent(String(payToken))}`,
          transaction: txRecord,
        });
        return;
      } catch (err: any) {
        res.status(502).json({ error: err?.message || 'Pa kapab kreye peman MonCash la.' });
        return;
      }
    }

    // Mode 3: Direct MonCash / NatCash SMS Reference Transfer (Manual Admin SMS Verification)
    if (paymentMethod === 'Tranzak') {
      res.status(400).json({
        error:
          'Kle Tranzak API (TRANZAK_APP_ID / TRANZAK_APP_KEY) poko konfigire sou sèvè a. Chwazi MonCash oswa NatCash Dirèk, oswa ajoute kle Tranzak yo nan Secrets.',
      });
      return;
    }

    if (paymentMethod === 'MonCash' && !cfg.moncashNumber) {
      res.status(400).json({
        error: 'Admin lan poko antre nimewo MonCash resepsyon li nan Paramèt Peman yo.',
      });
      return;
    }
    if (paymentMethod === 'NatCash' && !cfg.natcashNumber) {
      res.status(400).json({
        error: 'Admin lan poko antre nimewo NatCash resepsyon li nan Paramèt Peman yo.',
      });
      return;
    }
    if (referenceCode.length < 4) {
      res.status(400).json({
        error: `Antre kòd referans tranzaksyon SMS ${paymentMethod} la (omwen 4 karaktè) apre ou fin voye ${chargeHtg.toLocaleString()} HTG.`,
      });
      return;
    }

    try {
      const txRecord = createContentMonetizationTransaction({
        postId,
        txType,
        grossAmountHtg: chargeHtg,
        buyerUserId: authedUser?.id || null,
        buyerVisitorKey: visitorKey,
        buyerName,
        paymentMethod,
        provider: 'manual',
        referenceCode,
        payerPhone,
        orderId,
        note,
      });

      createNotification({
        title: `Nouvo Peman Konteni Annatant: ${chargeHtg.toLocaleString()} HTG (${paymentMethod})`,
        message: `${buyerName} soumèt referans ${referenceCode} pou ${txType === 'unlock' ? 'debloke konteni' : txType === 'boost' ? 'boost piblikasyon' : 'sipòte kreyatè'} sou "${postRow.title || postRow.id}". Verifye SMS la nan Pòtay Super Admin → Monetizasyon.`,
        severity: 'info',
        targetAudience: 'user',
        targetEmail: SUPER_ADMIN_EMAIL,
        createdBy: buyerName,
      });

      res.status(201).json({
        mode: 'manual_pending',
        provider: 'manual',
        transaction: txRecord,
        message: `Referans ${referenceCode} anrejistre! Yon fwa Admin verifye SMS ${paymentMethod} la, l ap konfime otomatikman.`,
      });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Pa kapab anrejistre peman an.' });
    }
  });

  app.post('/api/influ-network/posts/:id/verify-payment', async (req, res) => {
    const postId = String(req.params.id || '').trim();
    const txId = String(req.body?.txId || '').trim();
    const orderId = String(req.body?.orderId || '').trim();
    const requestId = String(req.body?.requestId || '').trim();
    const cfg = getPaymentConfig();

    const row = (
      txId
        ? db.prepare('SELECT * FROM content_transactions WHERE id = ? AND post_id = ? LIMIT 1').get(txId, postId)
        : orderId
          ? db.prepare('SELECT * FROM content_transactions WHERE order_id = ? AND post_id = ? LIMIT 1').get(orderId, postId)
          : null
    ) as any;

    if (!row) {
      res.status(404).json({ error: 'Tranzaksyon peman pa jwenn pou piblikasyon sa a.' });
      return;
    }
    if (row.status === 'completed') {
      res.json({ ok: true, transaction: row });
      return;
    }

    try {
      if (row.provider === 'tranzak_api' && cfg.tranzakApiConfigured) {
        const reqId = requestId || String(row.transaction_id || '').trim();
        if (!reqId) {
          res.status(400).json({ error: 'Manke requestId Tranzak pou verifye.' });
          return;
        }
        const result = await retrieveTranzakPaymentDetails({ mode: cfg.tranzakMode, requestId: reqId });
        const expectedHtg = Number(row.gross_amount_htg || 0);
        const rates = getInfluMonetizationRates();
        const expectedUsd = Number((expectedHtg / Math.max(1, rates.htgPerUsd)).toFixed(2));
        const amountOk =
          result.currencyCode === 'USD'
            ? result.amount >= Math.max(0.1, expectedUsd - 0.05)
            : result.amount >= expectedHtg;
        if (!result.verified || !amountOk) {
          res.status(402).json({ error: `Peman Tranzak la poko konfime (${result.status || 'PENDING'}).` });
          return;
        }
        const completed = completeContentMonetizationTransaction(row.id, {
          transactionId: result.requestId,
          payerPhone: result.payer,
          referenceCode: result.mchTransactionRef || result.requestId || row.reference_code,
        });
        res.json({ ok: true, transaction: completed });
        return;
      }

      if (row.provider === 'moncash_api' && cfg.moncashApiConfigured) {
        const result = await retrieveMonCashTransaction({
          mode: cfg.moncashMode,
          transactionId: String(req.body?.transactionId || row.transaction_id || '').trim() || undefined,
          orderId: String(row.order_id || '').trim() || undefined,
        });
        if (!result.verified || result.amount < Number(row.gross_amount_htg || 0)) {
          res.status(402).json({ error: `Peman MonCash la poko konfime (${result.message || 'pending'}).` });
          return;
        }
        const completed = completeContentMonetizationTransaction(row.id, {
          transactionId: result.transactionId,
          payerPhone: result.payer,
          referenceCode: result.transactionId || row.reference_code,
        });
        res.json({ ok: true, transaction: completed });
        return;
      }

      res.status(402).json({
        error: 'Peman sa a ap tann konfimasyon Admin apre verifikasyon SMS MonCash/NatCash la.',
      });
    } catch (err: any) {
      res.status(502).json({ error: err?.message || 'Pa kapab verifye peman an.' });
    }
  });

  app.get('/api/creator/wallet', requireAuth, (req: AuthedRequest, res) => {
    res.json({ wallet: getCreatorWalletSummary(req.userId!) });
  });

  app.put('/api/creator/wallet/payout-account', requireAuth, (req: AuthedRequest, res) => {
    const methodRaw = String(req.body?.payoutMethod || 'MonCash').trim();
    const payoutMethod: 'MonCash' | 'NatCash' | 'Tranzak' =
      methodRaw === 'NatCash' ? 'NatCash' : methodRaw === 'Tranzak' ? 'Tranzak' : 'MonCash';
    const payoutAccount = String(req.body?.payoutAccount || '').trim();
    try {
      const wallet = updateCreatorPayoutAccount({
        userId: req.userId!,
        payoutMethod,
        payoutAccount,
      });
      res.json({ ok: true, wallet });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Pa kapab sove kont retrè a.' });
    }
  });

  app.post('/api/creator/wallet/withdraw', requireAuth, (req: AuthedRequest, res) => {
    const amountHtg = Number(req.body?.amountHtg || 0);
    const methodRaw = String(req.body?.payoutMethod || 'MonCash').trim();
    const payoutMethod: 'MonCash' | 'NatCash' | 'Tranzak' =
      methodRaw === 'NatCash' ? 'NatCash' : methodRaw === 'Tranzak' ? 'Tranzak' : 'MonCash';
    const payoutAccount =
      typeof req.body?.payoutAccount === 'string' ? req.body.payoutAccount : undefined;
    try {
      const result = requestCreatorWithdrawal({
        userId: req.userId!,
        amountHtg,
        payoutMethod,
        payoutAccount,
      });
      res.status(201).json({ ok: true, ...result });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Pa kapab voye demand retrè a.' });
    }
  });

  // --- Credit Wallet Top-Up & Super Admin Action Pricing Routes ---
  app.get('/api/credits/pricing', (req, res) => {
    const pricing = getCreditPricingConfig();
    const authed = getOptionalAuthedUser(req);
    if (!authed) {
      res.json({ pricing });
      return;
    }
    const wallet = getCreatorWalletSummary(authed.id);
    res.json({
      pricing,
      creditsBalance: wallet.creditsBalance,
      totalCreditsPurchased: wallet.totalCreditsPurchased,
      totalCreditsSpent: wallet.totalCreditsSpent,
      isExemptSuperAdmin: wallet.isExemptSuperAdmin,
      creditTransactions: wallet.creditTransactions,
    });
  });

  app.post('/api/credits/checkout', requireAuth, dmPostLimiter, async (req: AuthedRequest, res) => {
    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId) as any;
    if (!userRow) {
      res.status(404).json({ error: 'Kont itilizatè pa jwenn.' });
      return;
    }

    const packsCount = Math.max(1, Math.min(200, Math.round(Number(req.body?.packsCount || 1))));
    const pricing = getCreditPricingConfig();
    const chargeHtg = Number((packsCount * pricing.packPriceHtg).toFixed(2));
    const creditsToAdd = Number((packsCount * pricing.packCredits).toFixed(2));
    const methodRaw = String(req.body?.paymentMethod || 'Tranzak').trim();
    const paymentMethod: 'Tranzak' | 'MonCash' | 'NatCash' =
      methodRaw === 'MonCash' ? 'MonCash' : methodRaw === 'NatCash' ? 'NatCash' : 'Tranzak';
    const payerPhone = String(req.body?.payerPhone || '').trim().slice(0, 32);
    const referenceCode = String(req.body?.referenceCode || '').trim().slice(0, 80);
    const cfg = getPaymentConfig();
    const appUrl = getAppUrl(req);
    const orderId = `CRD${Date.now()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    // Mode 1: Tranzak API Checkout
    if (paymentMethod === 'Tranzak' && cfg.tranzakApiConfigured && !req.body?.manualTransfer) {
      try {
        const rates = getInfluMonetizationRates();
        const currencyCode = cfg.tranzakCurrency;
        const chargeAmount =
          currencyCode === 'USD'
            ? Math.max(0.5, Number((chargeHtg / Math.max(1, rates.htgPerUsd)).toFixed(2)))
            : chargeHtg;
        const created = await createTranzakPaymentRequest({
          mode: cfg.tranzakMode,
          amount: chargeAmount,
          currencyCode,
          description: `INFLU Wallet: ${creditsToAdd} Kredi (${packsCount} Pak)`,
          mchTransactionRef: orderId,
          returnUrl: `${appUrl}/api/payments/tranzak/return?orderId=${encodeURIComponent(orderId)}`,
          cancelUrl: `${appUrl}/api/payments/tranzak/cancel`,
          callbackUrl: `${appUrl}/api/payments/tranzak/webhook`,
        });

        const txRecord = createCreditPurchaseTransaction({
          userId: userRow.id,
          packsCount,
          paymentMethod: 'Tranzak',
          provider: 'tranzak_api',
          referenceCode: orderId,
          payerPhone,
          orderId,
          transactionId: created.requestId,
          note: `${packsCount} Pak = ${creditsToAdd} Kredi (${chargeHtg} HTG)`,
        });

        res.status(201).json({
          ok: true,
          mode: 'redirect',
          provider: 'tranzak_api',
          orderId,
          requestId: created.requestId,
          redirectUrl: created.paymentAuthUrl,
          transaction: txRecord,
        });
        return;
      } catch (err: any) {
        res.status(502).json({ error: err?.message || 'Pa kapab kreye peman Tranzak pou kredi yo.' });
        return;
      }
    }

    // Mode 2: MonCash Business API Checkout
    if (paymentMethod === 'MonCash' && cfg.moncashApiConfigured && !req.body?.manualTransfer) {
      try {
        const token = await getMonCashAccessToken(cfg.moncashMode);
        const { apiBase, redirectBase } = getMonCashEndpoints(cfg.moncashMode);
        const resp = await fetch(`${apiBase}/v1/CreatePayment`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({ amount: chargeHtg, orderId }),
        });
        const data = (await resp.json().catch(() => ({}))) as any;
        const payToken = data?.payment_token?.token;
        if (!resp.ok || !payToken) {
          throw new Error(data?.message || data?.error || 'MonCash CreatePayment failed.');
        }

        const txRecord = createCreditPurchaseTransaction({
          userId: userRow.id,
          packsCount,
          paymentMethod: 'MonCash',
          provider: 'moncash_api',
          referenceCode: orderId,
          payerPhone,
          orderId,
          note: `${packsCount} Pak = ${creditsToAdd} Kredi (${chargeHtg} HTG)`,
        });

        res.status(201).json({
          ok: true,
          mode: 'redirect',
          provider: 'moncash_api',
          orderId,
          redirectUrl: `${redirectBase}?token=${encodeURIComponent(String(payToken))}`,
          transaction: txRecord,
        });
        return;
      } catch (err: any) {
        res.status(502).json({ error: err?.message || 'Pa kapab kreye peman MonCash pou kredi yo.' });
        return;
      }
    }

    // Mode 3: Manual SMS MonCash / NatCash Transfer
    if (paymentMethod === 'Tranzak') {
      res.status(400).json({
        error:
          'Kle Tranzak API poko konfigire. Chwazi MonCash oswa NatCash Dirèk pou voye referans SMS la.',
      });
      return;
    }
    if (paymentMethod === 'MonCash' && !cfg.moncashNumber) {
      res.status(400).json({
        error: 'Admin lan poko antre nimewo MonCash resepsyon li nan Paramèt Peman yo.',
      });
      return;
    }
    if (paymentMethod === 'NatCash' && !cfg.natcashNumber) {
      res.status(400).json({
        error: 'Admin lan poko antre nimewo NatCash resepsyon li nan Paramèt Peman yo.',
      });
      return;
    }
    if (referenceCode.length < 4) {
      res.status(400).json({
        error: `Antre kòd referans tranzaksyon SMS ${paymentMethod} la (omwen 4 karaktè) apre ou fin voye ${chargeHtg.toLocaleString()} HTG.`,
      });
      return;
    }

    try {
      const txRecord = createCreditPurchaseTransaction({
        userId: userRow.id,
        packsCount,
        paymentMethod,
        provider: 'manual',
        referenceCode,
        payerPhone,
        orderId,
        note: `${packsCount} Pak = ${creditsToAdd} Kredi (${chargeHtg} HTG)`,
      });

      createNotification({
        title: `Rechaj Kredi Annatant: +${creditsToAdd} Kredi (${chargeHtg.toLocaleString()} HTG)`,
        message: `${userRow.display_name || userRow.email} (${userRow.role}) voye referans SMS ${paymentMethod} (${referenceCode}) pou ${creditsToAdd} kredi. Apwouve nan Super Admin.`,
        severity: 'info',
        targetAudience: 'user',
        targetEmail: SUPER_ADMIN_EMAIL,
        createdBy: userRow.email,
      });

      res.status(201).json({
        ok: true,
        mode: 'manual_pending',
        provider: 'manual',
        transaction: txRecord,
        message: `Referans ${referenceCode} anrejistre! Kredi yo ap ajoute otomatikman kou Super Admin verifye SMS ${paymentMethod} la.`,
      });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Pa kapab anrejistre demand kredi a.' });
    }
  });

  app.post('/api/credits/verify-payment', requireAuth, async (req: AuthedRequest, res) => {
    const txId = String(req.body?.txId || '').trim();
    const orderId = String(req.body?.orderId || '').trim();
    const requestId = String(req.body?.requestId || '').trim();
    const cfg = getPaymentConfig();

    const row = (
      txId
        ? db.prepare('SELECT * FROM credit_transactions WHERE id = ? AND user_id = ? LIMIT 1').get(txId, req.userId)
        : orderId
          ? db.prepare('SELECT * FROM credit_transactions WHERE order_id = ? AND user_id = ? LIMIT 1').get(orderId, req.userId)
          : requestId
            ? db.prepare('SELECT * FROM credit_transactions WHERE transaction_id = ? AND user_id = ? LIMIT 1').get(requestId, req.userId)
            : null
    ) as any;

    if (!row) {
      res.status(404).json({ error: 'Tranzaksyon kredi pa jwenn.' });
      return;
    }
    if (row.status === 'completed') {
      res.json({ ok: true, wallet: getCreatorWalletSummary(req.userId!) });
      return;
    }

    try {
      if (row.provider === 'tranzak_api' && cfg.tranzakApiConfigured) {
        const reqId = requestId || String(row.transaction_id || '').trim();
        if (!reqId) {
          res.status(400).json({ error: 'Manke requestId Tranzak pou verifye.' });
          return;
        }
        const result = await retrieveTranzakPaymentDetails({ mode: cfg.tranzakMode, requestId: reqId });
        const expectedHtg = Number(row.amount_htg || 0);
        const rates = getInfluMonetizationRates();
        const expectedUsd = Number((expectedHtg / Math.max(1, rates.htgPerUsd)).toFixed(2));
        const amountOk =
          result.currencyCode === 'USD'
            ? result.amount >= Math.max(0.1, expectedUsd - 0.05)
            : result.amount >= expectedHtg;
        if (!result.verified || !amountOk) {
          res.status(402).json({ error: `Peman Tranzak la poko konfime (${result.status || 'PENDING'}).` });
          return;
        }
        const completed = completeCreditPurchaseTransaction(row.id, {
          transactionId: result.requestId,
          payerPhone: result.payer,
          referenceCode: result.mchTransactionRef || result.requestId || row.reference_code,
        });
        res.json({ ok: true, transaction: completed, wallet: getCreatorWalletSummary(req.userId!) });
        return;
      }

      if (row.provider === 'moncash_api' && cfg.moncashApiConfigured) {
        const result = await retrieveMonCashTransaction({
          mode: cfg.moncashMode,
          transactionId: String(req.body?.transactionId || row.transaction_id || '').trim() || undefined,
          orderId: String(row.order_id || '').trim() || undefined,
        });
        if (!result.verified || result.amount < Number(row.amount_htg || 0)) {
          res.status(402).json({ error: `Peman MonCash la poko konfime (${result.message || 'pending'}).` });
          return;
        }
        const completed = completeCreditPurchaseTransaction(row.id, {
          transactionId: result.transactionId,
          payerPhone: result.payer,
          referenceCode: result.transactionId || row.reference_code,
        });
        res.json({ ok: true, transaction: completed, wallet: getCreatorWalletSummary(req.userId!) });
        return;
      }

      res.status(402).json({
        error: 'Rechaj kredi sa a ap tann apwobasyon Super Admin apre verifikasyon SMS la.',
      });
    } catch (err: any) {
      res.status(502).json({ error: err?.message || 'Pa kapab verifye peman kredi a.' });
    }
  });

  app.put('/api/admin/credits-pricing', requireAuth, requireSuperAdmin, (req: AuthedRequest, res) => {
    const pricing = setCreditPricingConfig(req.body || {});
    logAdminAction(
      req.userEmail || SUPER_ADMIN_EMAIL,
      'UPDATE_CREDIT_PRICING',
      'credit_pricing',
      'global',
      `${pricing.packPriceHtg} HTG = ${pricing.packCredits} kredi · Post=${pricing.creatorCosts.publishPost} / Admin=${pricing.otherAdminCosts.publishPost}`
    );
    res.json({ ok: true, pricing });
  });

  app.post('/api/admin/users/:userId/credits', requireAuth, requireSuperAdmin, (req: AuthedRequest, res) => {
    const targetUserId = String(req.params.userId || '').trim();
    const modeRaw = String(req.body?.mode || 'add');
    const mode: 'add' | 'deduct' | 'set' =
      modeRaw === 'deduct' ? 'deduct' : modeRaw === 'set' ? 'set' : 'add';
    const creditsAmount = Number(req.body?.creditsAmount || 0);
    const note = typeof req.body?.note === 'string' ? req.body.note : '';

    try {
      const result = adminAdjustUserCredits({
        targetUserId,
        mode,
        creditsAmount,
        note,
        adminEmail: req.userEmail || SUPER_ADMIN_EMAIL,
      });
      logAdminAction(
        req.userEmail || SUPER_ADMIN_EMAIL,
        'ADMIN_ADJUST_USER_CREDITS',
        'user',
        targetUserId,
        `${mode} ${creditsAmount} kredi -> balans ${result.balanceAfter}`
      );
      res.json({ ok: true, ...result });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Pa kapab ajiste kredi itilizatè a.' });
    }
  });

  app.post(
    '/api/admin/credit-transactions/:id/review',
    requireAuth,
    requireSuperAdmin,
    (req: AuthedRequest, res) => {
      const txId = String(req.params.id || '').trim();
      const action = req.body?.action === 'reject' ? 'reject' : 'approve';
      try {
        const transaction = reviewCreditPurchaseTransaction(txId, action);
        logAdminAction(
          req.userEmail || SUPER_ADMIN_EMAIL,
          action === 'approve' ? 'APPROVE_CREDIT_TOPUP' : 'REJECT_CREDIT_TOPUP',
          'credit_transaction',
          txId,
          `${action} ${transaction.creditsDelta} kredi (${transaction.amountHtg} HTG)`
        );
        res.json({ ok: true, transaction });
      } catch (err: any) {
        res.status(400).json({ error: err?.message || 'Pa kapab revize tranzaksyon kredi a.' });
      }
    }
  );

  app.post(
    '/api/admin/content-transactions/:id/review',
    requireAuth,
    requireSuperAdmin,
    (req: AuthedRequest, res) => {
      const txId = String(req.params.id || '').trim();
      const action = req.body?.action === 'reject' ? 'reject' : 'approve';
      try {
        const transaction = reviewContentMonetizationTransaction(txId, action);
        logAdminAction(
          req.userEmail || SUPER_ADMIN_EMAIL,
          action === 'approve' ? 'APPROVE_CONTENT_PAYMENT' : 'REJECT_CONTENT_PAYMENT',
          'content_transaction',
          txId,
          `${action} ${transaction.grossAmountHtg} HTG (${transaction.txType} via ${transaction.paymentMethod})`
        );
        res.json({ ok: true, transaction });
      } catch (err: any) {
        res.status(400).json({ error: err?.message || 'Pa kapab revize tranzaksyon an.' });
      }
    }
  );

  app.post(
    '/api/admin/creator-withdrawals/:id/resolve',
    requireAuth,
    requireSuperAdmin,
    (req: AuthedRequest, res) => {
      const withdrawalId = String(req.params.id || '').trim();
      const action = req.body?.action === 'reject' ? 'reject' : 'paid';
      try {
        const withdrawal = resolveCreatorWithdrawal({
          withdrawalId,
          action,
          payoutReference: typeof req.body?.payoutReference === 'string' ? req.body.payoutReference : '',
          adminNote: typeof req.body?.adminNote === 'string' ? req.body.adminNote : '',
        });
        logAdminAction(
          req.userEmail || SUPER_ADMIN_EMAIL,
          action === 'paid' ? 'PAY_CREATOR_WITHDRAWAL' : 'REJECT_CREATOR_WITHDRAWAL',
          'creator_withdrawal',
          withdrawalId,
          `${action} ${withdrawal.amountHtg} HTG via ${withdrawal.payoutMethod} (${withdrawal.payoutAccount})`
        );
        res.json({ ok: true, withdrawal });
      } catch (err: any) {
        res.status(400).json({ error: err?.message || 'Pa kapab trete retrè kreyatè a.' });
      }
    }
  );

  app.put(
    '/api/admin/monetization/real-settings',
    requireAuth,
    requireSuperAdmin,
    (req: AuthedRequest, res) => {
      const rawShare = req.body?.creatorSharePercent;
      if (rawShare !== undefined) {
        const num = Number(rawShare);
        if (!Number.isFinite(num) || num < 50 || num > 95) {
          res.status(400).json({ error: 'Pousantaj kreyatè a dwe ant 50% ak 95%.' });
          return;
        }
        setAppSetting('monetization_creator_share_pct', String(Math.round(num)));
      }
      if (req.body?.adsensePublisherId !== undefined) {
        const cleanAdsense = String(req.body.adsensePublisherId || '').trim();
        if (cleanAdsense && !/^ca-pub-\d{10,20}$/.test(cleanAdsense)) {
          res.status(400).json({
            error: 'ID Google AdSense la dwe nan fòma ca-pub-XXXXXXXXXXXXXXXX (10 a 20 chif).',
          });
          return;
        }
        setAppSetting('google_adsense_publisher_id', cleanAdsense);
      }
      logAdminAction(
        req.userEmail || SUPER_ADMIN_EMAIL,
        'UPDATE_REAL_MONETIZATION_SETTINGS',
        'config',
        'real_monetization',
        `creatorSharePercent=${getCreatorSharePercent()}%, adsense=${getAdsensePublisherId() || 'none'}`
      );
      res.json({
        ok: true,
        paymentConfig: getPaymentConfig(),
        summary: getInfluMonetizationSummary(getAppUrl(req)),
      });
    }
  );

  app.post(
    '/api/admin/influ-network/reports/:id/resolve',
    requireAuth,
    requireSuperAdmin,
    (req: AuthedRequest, res) => {
      const reportId = String(req.params.id || '').trim();
      const decision = req.body?.status === 'dismissed' ? 'dismissed' : 'resolved';
      const report = resolveInfluAbuseReport({
        reportId,
        status: decision,
        adminEmail: req.userEmail || SUPER_ADMIN_EMAIL,
      });
      if (!report) {
        res.status(404).json({ error: 'Siyalman pa jwenn.' });
        return;
      }
      logAdminAction(
        req.userEmail || SUPER_ADMIN_EMAIL,
        'RESOLVE_INFLU_REPORT',
        'influ_abuse_report',
        reportId,
        `Marked safety report ${reportId} as ${decision}`
      );
      res.json({ ok: true, report });
    }
  );

  app.post(
    '/api/admin/influ-network/users/:userId/unrestrict',
    requireAuth,
    requireSuperAdmin,
    (req: AuthedRequest, res) => {
      const userId = String(req.params.userId || '').trim();
      clearUserSafetyRestriction(userId);
      logAdminAction(
        req.userEmail || SUPER_ADMIN_EMAIL,
        'CLEAR_SAFETY_RESTRICTION',
        'user',
        userId,
        `Cleared 24h safety restriction for user ${userId}`
      );
      res.json({ ok: true });
    }
  );

  app.delete(
    '/api/admin/influ-network/posts/:id',
    requireAuth,
    requireSuperAdmin,
    (req: AuthedRequest, res) => {
      const postId = String(req.params.id || '').trim();
      const info = db.prepare('DELETE FROM influ_network_posts WHERE id = ?').run(postId);
      if (info.changes === 0) {
        res.status(404).json({ error: 'Piblikasyon INFLU pa jwenn.' });
        return;
      }
      logAdminAction(
        req.userEmail || SUPER_ADMIN_EMAIL,
        'DELETE_INFLU_NETWORK_POST',
        'influ_network_post',
        postId,
        `Removed INFLU Network post ${postId}`
      );
      res.json({ ok: true });
    }
  );

  // --- Google Public Search SEO Routes (/robots.txt, /sitemap.xml, /feed, /p/:id, /v/:id) ---
  function formatBytesHtml(bytes: number): string {
    if (!bytes || bytes <= 0) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }

  function formatDurationHtml(sec?: number): string {
    if (!sec || sec <= 0) return '';
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = Math.floor(sec % 60);
    return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
  }

  function inferKindFromUrl(url: string): 'photo' | 'video' | 'audio' | 'document' | 'archive' {
    const clean = url.split('?')[0].toLowerCase();
    if (/\.(mp4|webm|mov|mkv|avi|m4v|3gp|ogv|flv|wmv)$/.test(clean)) return 'video';
    if (/\.(mp3|wav|ogg|aac|flac|m4a|opus)$/.test(clean)) return 'audio';
    if (/\.(zip|rar|7z|tar|gz|bz2|xz)$/.test(clean)) return 'archive';
    if (/\.(pdf|doc|docx|xls|xlsx|ppt|pptx|txt|csv|rtf|odt|json|md|epub)$/.test(clean)) return 'document';
    return 'photo';
  }

  function renderAttachmentsAndMediaHtml(
    mediaUrls: string[],
    attachments: InfluAttachment[] | undefined,
    title: string
  ): string {
    const seenUrls = new Set<string>();
    const items: Array<{
      url: string;
      name: string;
      kind: 'photo' | 'video' | 'audio' | 'document' | 'archive' | 'other';
      sizeBytes?: number;
      durationSeconds?: number;
    }> = [];

    for (const att of attachments || []) {
      const safe = safeMediaOrLinkUrl(att.url);
      if (!safe || seenUrls.has(safe)) continue;
      seenUrls.add(safe);
      items.push({
        url: safe,
        name: att.name || 'Fichye INFLU',
        kind: att.kind,
        sizeBytes: att.sizeBytes,
        durationSeconds: att.durationSeconds,
      });
    }

    for (const rawUrl of mediaUrls || []) {
      const safe = safeMediaOrLinkUrl(rawUrl);
      if (!safe || seenUrls.has(safe)) continue;
      seenUrls.add(safe);
      items.push({
        url: safe,
        name: decodeURIComponent(safe.split('/').pop() || 'Medya INFLU'),
        kind: inferKindFromUrl(safe),
      });
    }

    if (items.length === 0) return '';

    return items
      .map((item) => {
        if (item.kind === 'photo') {
          return `<img src="${escapeHtml(item.url)}" alt="${escapeHtml(title || item.name)}" class="media" />`;
        }
        if (item.kind === 'video') {
          const dur = formatDurationHtml(item.durationSeconds);
          return `<div class="att-video-wrap" style="position:relative;"><video class="media-video influ-reel-video" autoplay muted loop playsinline preload="auto" onclick="this.paused?this.play():this.pause()" src="${escapeHtml(item.url)}"></video><button type="button" onclick="var v=this.previousElementSibling;v.muted=!v.muted;this.textContent=v.muted?'🔇':'🔊';" aria-label="Son videyo" style="position:absolute;top:12px;right:12px;width:36px;height:36px;border-radius:9999px;border:1px solid rgba(255,255,255,0.25);background:rgba(0,0,0,0.65);color:#fff;cursor:pointer;font-size:14px;">🔇</button><div class="att-meta-line"><span>🎬 Reel · ${escapeHtml(item.name)}</span>${dur ? `<span>⏱ ${escapeHtml(dur)} / max 02:00:00</span>` : ''}${item.sizeBytes ? `<span>${escapeHtml(formatBytesHtml(item.sizeBytes))}</span>` : ''}</div></div>`;
        }
        if (item.kind === 'audio') {
          return `<div class="att-card"><div class="att-meta-line"><strong>🎵 ${escapeHtml(item.name)}</strong>${item.sizeBytes ? `<span>${escapeHtml(formatBytesHtml(item.sizeBytes))}</span>` : ''}</div><audio controls style="width:100%;margin-top:8px;" src="${escapeHtml(item.url)}"></audio></div>`;
        }
        const icon = item.kind === 'archive' ? '📦 ZIP / Achiv' : '📄 Dokiman';
        return `<a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" download class="att-card att-link"><div><div style="font-size:11px;color:#818CF8;font-weight:700;">${icon}</div><div style="font-size:13px;color:#fff;font-weight:600;margin-top:2px;">${escapeHtml(item.name)}</div>${item.sizeBytes ? `<div style="font-size:11px;color:#94A3B8;margin-top:2px;">${escapeHtml(formatBytesHtml(item.sizeBytes))}</div>` : ''}</div><span class="att-dl">Telechaje ↓</span></a>`;
      })
      .join('');
  }

  function renderMagneticBarHtml(params: {
    appUrl: string;
    featuredAdminId: string;
    currentPostId: string;
    likesCount: number;
    resharesCount: number;
    sharesCount: number;
    subscriberCount: number;
    isSubscribed: boolean;
    likedByMe?: boolean;
    resharedByMe?: boolean;
    shareUrlOverride?: string;
  }): string {
    const featuredHref = params.featuredAdminId ? `/p/${encodeURIComponent(params.featuredAdminId)}` : '/feed';
    const shareTargetUrl =
      params.shareUrlOverride ||
      `${params.appUrl}${params.currentPostId ? `/p/${params.currentPostId}` : '/feed'}`;
    return `
      <div id="influ-magnetic-bar" style="position:fixed;bottom:0;left:0;right:0;z-index:999;background:rgba(11,15,23,0.95);backdrop-filter:blur(12px);border-top:1px solid #1E293B;padding:10px 16px;box-shadow:0 -10px 30px rgba(0,0,0,0.45);">
        <div style="max-width:1040px;margin:0 auto;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <a href="/" style="display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:10px;background:#4F46E5;color:#fff;font-size:12px;font-weight:700;text-decoration:none;">
              Vizite INFLU
            </a>
            <a href="${escapeHtml(featuredHref)}" style="display:inline-flex;align-items:center;gap:6px;padding:8px 12px;border-radius:10px;background:#1E293B;border:1px solid #334155;color:#E2E8F0;font-size:12px;font-weight:600;text-decoration:none;">
              Piblikasyon Admin →
            </a>
            <a href="/feed" style="display:inline-flex;align-items:center;gap:6px;padding:8px 12px;border-radius:10px;background:#0F172A;border:1px solid #1E293B;color:#94A3B8;font-size:12px;font-weight:600;text-decoration:none;">
              Akèy Piblik
            </a>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;" data-post-id="${escapeHtml(params.currentPostId)}">
            <button type="button" onclick="influBarAction('like', '${escapeHtml(params.currentPostId)}')" id="mag-like-btn" style="padding:7px 11px;border-radius:9px;border:1px solid ${params.likedByMe ? '#F43F5E' : '#334155'};background:${params.likedByMe ? 'rgba(244,63,94,0.18)' : '#131A26'};color:#F8FAFC;font-size:12px;font-weight:600;cursor:pointer;">
              ♥ Liké (<span id="mag-like-count">${params.likesCount}</span>)
            </button>
            <button type="button" onclick="influBarAction('reshare', '${escapeHtml(params.currentPostId)}')" id="mag-reshare-btn" style="padding:7px 11px;border-radius:9px;border:1px solid ${params.resharedByMe ? '#10B981' : '#334155'};background:${params.resharedByMe ? 'rgba(16,185,129,0.18)' : '#131A26'};color:#F8FAFC;font-size:12px;font-weight:600;cursor:pointer;">
              ↻ Repartager (<span id="mag-reshare-count">${params.resharesCount}</span>)
            </button>
            <button type="button" onclick="influFollowAction('${escapeHtml(params.currentPostId)}')" id="mag-sub-btn" style="padding:7px 11px;border-radius:9px;border:1px solid ${params.isSubscribed ? '#10B981' : '#6366F1'};background:${params.isSubscribed ? 'rgba(16,185,129,0.2)' : 'rgba(99,102,241,0.22)'};color:#FFFFFF;font-size:12px;font-weight:700;cursor:pointer;">
              ${params.isSubscribed ? '✓ Abòne' : '+ Abòne'} (<span id="mag-sub-count">${params.subscriberCount}</span>)
            </button>
            <button type="button" onclick="influShareLink('${escapeHtml(params.currentPostId)}', '${escapeHtml(shareTargetUrl)}')" style="padding:7px 11px;border-radius:9px;border:1px solid #334155;background:#131A26;color:#E2E8F0;font-size:12px;font-weight:600;cursor:pointer;">
              ↗ Partager (<span id="mag-share-count">${params.sharesCount}</span>)
            </button>
            <button type="button" id="mag-copy-btn" onclick="influCopyBarLink('${escapeHtml(shareTargetUrl)}')" style="padding:7px 11px;border-radius:9px;border:1px solid #334155;background:#0F172A;color:#A5B4FC;font-size:12px;font-weight:600;cursor:pointer;">
              🔗 Kopye Lyen
            </button>
          </div>
        </div>
      </div>
      <script>
        async function influBarAction(kind, postId) {
          if (!postId) return;
          try {
            var r = await fetch('/api/influ-network/posts/' + encodeURIComponent(postId) + '/' + kind, { method: 'POST', credentials: 'include' });
            var d = await r.json();
            if (typeof d.likesCount === 'number') document.getElementById('mag-like-count').textContent = String(d.likesCount);
            if (typeof d.resharesCount === 'number') document.getElementById('mag-reshare-count').textContent = String(d.resharesCount);
            var postLikeEl = document.getElementById('post-like-' + postId);
            if (postLikeEl && typeof d.likesCount === 'number') postLikeEl.textContent = String(d.likesCount);
            var postReshareEl = document.getElementById('post-reshare-' + postId);
            if (postReshareEl && typeof d.resharesCount === 'number') postReshareEl.textContent = String(d.resharesCount);
          } catch (e) {}
        }
        async function influFollowAction(postId) {
          try {
            var r = await fetch('/api/influ-network/follow', {
              method: 'POST',
              credentials: 'include',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ networkPostId: postId || undefined })
            });
            var d = await r.json();
            var btn = document.getElementById('mag-sub-btn');
            if (btn && typeof d.subscriberCount === 'number') {
              btn.innerHTML = (d.subscribed ? '✓ Abòne' : '+ Abòne') + ' (<span id="mag-sub-count">' + d.subscriberCount + '</span>)';
            }
          } catch (e) {}
        }
        async function influShareLink(postId, url) {
          try {
            if (navigator.share) { await navigator.share({ title: document.title, url: url }); }
            else if (navigator.clipboard) { await navigator.clipboard.writeText(url); }
          } catch (e) {}
          if (postId) {
            try {
              var r = await fetch('/api/influ-network/posts/' + encodeURIComponent(postId) + '/share', { method: 'POST', credentials: 'include' });
              var d = await r.json();
              if (typeof d.sharesCount === 'number') document.getElementById('mag-share-count').textContent = String(d.sharesCount);
            } catch (e) {}
          }
        }
        async function influCopyBarLink(url) {
          try {
            if (navigator.clipboard) { await navigator.clipboard.writeText(url); }
            var btn = document.getElementById('mag-copy-btn');
            if (btn) {
              btn.textContent = '✓ Lyen Kopye!';
              setTimeout(function () { btn.textContent = '🔗 Kopye Lyen'; }, 1800);
            }
          } catch (e) {}
        }
      </script>
    `;
  }

  function renderPublicAdBannerHtml(placement: 'feed' | 'public_feed'): string {
    const ads = getAds({ activeOnly: true, placement });
    if (ads.length === 0) return '';
    const ad = ads[0];
    recordAdImpressions([ad.id]);
    const goUrl = `/ad/go/${encodeURIComponent(ad.id)}`;
    const img = safeMediaOrLinkUrl(ad.imageUrl) || '/assets/aistudio/Gemini_Generated_Image_1mte8p1mte8p1mte_5ad1944c.jpeg';
    const vid = safeMediaOrLinkUrl(ad.videoUrl);
    return `
      <div style="margin-bottom:16px;">
        <div style="display:flex;justify-content:flex-end;margin-bottom:4px;">
          <a href="/?openAdRequest=1" style="padding:4px 10px;border-radius:7px;background:#D97706;color:#fff;font-size:11px;font-weight:700;text-decoration:none;white-space:nowrap;">Mande Admin Fè Piblisite Pou Ou →</a>
        </div>
        <div style="position:relative;height:76px;border-radius:12px;overflow:hidden;border:1px solid rgba(245,158,11,0.4);background:#000;">
          <a href="${escapeHtml(goUrl)}" target="_blank" rel="noopener noreferrer sponsored" aria-label="Piblisite" style="display:block;width:100%;height:100%;">
            ${
              vid
                ? `<video src="${escapeHtml(vid)}" poster="${escapeHtml(img)}" autoplay muted loop playsinline preload="auto" style="width:100%;height:100%;object-fit:cover;display:block;"></video>`
                : `<img src="${escapeHtml(img)}" alt="Piblisite INFLU" style="width:100%;height:100%;object-fit:cover;display:block;" />`
            }
          </a>
          ${
            vid
              ? `<button type="button" onclick="var a=this.previousElementSibling;var v=a&&a.querySelector('video');if(v){v.muted=!v.muted;this.textContent=v.muted?'🔇':'🔊';}" aria-label="Son piblisite" style="position:absolute;bottom:6px;right:6px;width:26px;height:26px;border-radius:9999px;border:1px solid rgba(255,255,255,0.25);background:rgba(0,0,0,0.72);color:#fff;cursor:pointer;font-size:12px;">🔇</button>`
              : ''
          }
        </div>
      </div>
    `;
  }

  function renderPublicFeedShareButtonsHtml(canonicalUrl: string, title: string, excerpt: string): string {
    const encUrl = encodeURIComponent(canonicalUrl);
    const encQuote = encodeURIComponent(`${title ? `${title} — ` : ''}${excerpt.slice(0, 140)}`.trim());
    const fb = `https://www.facebook.com/sharer/sharer.php?u=${encUrl}&quote=${encQuote}`;
    const x = `https://twitter.com/intent/tweet?url=${encUrl}&text=${encQuote}`;
    const li = `https://www.linkedin.com/sharing/share-offsite/?url=${encUrl}`;
    const wa = `https://wa.me/?text=${encodeURIComponent(`${title || 'Gade piblikasyon sou INFLU'}: ${canonicalUrl}`)}`;
    return `
      <div style="margin-top:16px;padding:12px 14px;background:#0B0F17;border:1px solid #1E293B;border-radius:12px;">
        <div style="font-size:11px;font-weight:700;color:#A5B4FC;margin-bottom:8px;">Pataje sou Fil Aktyalite Piblik (Mòd Nwèl)</div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;">
          <a href="${escapeHtml(fb)}" target="_blank" rel="noopener noreferrer" style="padding:7px 12px;border-radius:8px;background:#1877F2;color:#fff;font-size:12px;font-weight:700;text-decoration:none;">Facebook Fil Aktyalite ↗</a>
          <a href="${escapeHtml(x)}" target="_blank" rel="noopener noreferrer" style="padding:7px 12px;border-radius:8px;background:#1E293B;color:#fff;font-size:12px;font-weight:700;text-decoration:none;">X (Twitter) ↗</a>
          <a href="${escapeHtml(li)}" target="_blank" rel="noopener noreferrer" style="padding:7px 12px;border-radius:8px;background:#0A66C2;color:#fff;font-size:12px;font-weight:700;text-decoration:none;">LinkedIn Feed ↗</a>
          <a href="${escapeHtml(wa)}" target="_blank" rel="noopener noreferrer" style="padding:7px 12px;border-radius:8px;background:#16A34A;color:#fff;font-size:12px;font-weight:700;text-decoration:none;">WhatsApp ↗</a>
        </div>
      </div>
    `;
  }

  app.get('/robots.txt', (req, res) => {
    const appUrl = getCanonicalAppUrl(req);
    res
      .status(200)
      .type('text/plain; charset=utf-8')
      .send(
        [
          'User-agent: *',
          'Allow: /',
          'Allow: /feed',
          'Allow: /apk',
          'Allow: /p/',
          'Allow: /v/',
          'Allow: /purpose',
          'Allow: /privacy',
          'Allow: /privacy-policy',
          'Allow: /politik-konfidansyalite',
          'Allow: /terms',
          'Allow: /data-deletion',
          'Allow: /rss.xml',
          'Allow: /sitemap.xml',
          'Allow: /manifest.webmanifest',
          'Disallow: /api/',
          'Disallow: /auth/',
          `Sitemap: ${appUrl}/sitemap.xml`,
        ].join('\n') + '\n'
      );
  });

  app.get(['/manifest.webmanifest', '/site.webmanifest'], (req, res) => {
    const appUrl = getCanonicalAppUrl(req);
    res.status(200).type('application/manifest+json; charset=utf-8').json({
      name: 'INFLU — Multisocial Publishing & Live Studio',
      short_name: 'INFLU',
      description:
        'Create once and publish everywhere. Schedule posts, upload media, track analytics, and stream live across social networks.',
      start_url: '/',
      scope: '/',
      id: `${appUrl}/`,
      display: 'standalone',
      background_color: '#0B0F17',
      theme_color: '#4F46E5',
      orientation: 'portrait-primary',
      categories: ['social', 'productivity', 'business'],
      icons: [
        {
          src: '/favicon.ico',
          sizes: '48x48',
          type: 'image/x-icon',
        },
        {
          src: '/assets/aistudio/Gemini_Generated_Image_1mte8p1mte8p1mte_5ad1944c.jpeg',
          sizes: '512x512',
          type: 'image/jpeg',
          purpose: 'any maskable',
        },
      ],
    });
  });

  app.get(['/.well-known/security.txt', '/security.txt'], (req, res) => {
    const appUrl = getCanonicalAppUrl(req);
    const expires = new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString();
    res
      .status(200)
      .type('text/plain; charset=utf-8')
      .send(
        [
          'Contact: mailto:support@influ.com',
          `Canonical: ${appUrl}/.well-known/security.txt`,
          `Policy: ${appUrl}/privacy`,
          `Expires: ${expires}`,
          'Preferred-Languages: en, fr, ht',
        ].join('\n') + '\n'
      );
  });

  app.get('/humans.txt', (req, res) => {
    const appUrl = getCanonicalAppUrl(req);
    res
      .status(200)
      .type('text/plain; charset=utf-8')
      .send(
        [
          '/* SITE */',
          'Name: INFLU — Multisocial Publishing & Live Studio',
          `URL: ${appUrl}`,
          'Contact: support@influ.com',
          'Standards: HTML5, OpenGraph, Schema.org JSON-LD, RSS 2.0, Sitemap XML, OAuth 2.0, HTTPS',
        ].join('\n') + '\n'
      );
  });

  app.get(['/rss.xml', '/feed.xml'], (req, res) => {
    const appUrl = getCanonicalAppUrl(req);
    const feedData = getInfluNetworkFeedData({ appUrl, limit: 50 });
    const itemsXml = feedData.posts
      .map((p) => {
        const link = `${appUrl}/p/${encodeURIComponent(p.id)}`;
        const title = p.title || `${p.authorName} sou INFLU`;
        const desc = p.content.slice(0, 600);
        const pubDate = new Date(p.createdAt).toUTCString();
        return `    <item>
      <title>${escapeHtml(title)}</title>
      <link>${escapeHtml(link)}</link>
      <guid isPermaLink="true">${escapeHtml(link)}</guid>
      <pubDate>${escapeHtml(pubDate)}</pubDate>
      <description>${escapeHtml(desc)}</description>
    </item>`;
      })
      .join('\n');

    const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>INFLU — Rezo Piblik &amp; Konteni Kreyatè</title>
    <link>${escapeHtml(`${appUrl}/feed`)}</link>
    <atom:link href="${escapeHtml(`${appUrl}/rss.xml`)}" rel="self" type="application/rss+xml" />
    <description>Create once and publish everywhere. Dènye piblikasyon, foto, videyo ak Live sou INFLU.</description>
    <language>ht</language>
    <lastBuildDate>${escapeHtml(new Date().toUTCString())}</lastBuildDate>
${itemsXml}
  </channel>
</rss>`;
    res.status(200).type('application/rss+xml; charset=utf-8').send(rss);
  });

  app.get('/sitemap.xml', (req, res) => {
    const appUrl = getCanonicalAppUrl(req);
    const feedData = getInfluNetworkFeedData({ appUrl, limit: 100 });
    const publishedPosts = db
      .prepare("SELECT id, published_at, created_at FROM posts WHERE status = 'published' ORDER BY created_at DESC LIMIT 100")
      .all() as Array<{ id: string; published_at: string | null; created_at: string }>;
    const urls = [
      { loc: `${appUrl}/`, changefreq: 'daily', priority: '1.0' },
      { loc: `${appUrl}/feed`, changefreq: 'hourly', priority: '0.9' },
      { loc: `${appUrl}/apk`, changefreq: 'daily', priority: '0.9' },
      { loc: `${appUrl}/rss.xml`, changefreq: 'hourly', priority: '0.7' },
      { loc: `${appUrl}/purpose`, changefreq: 'monthly', priority: '0.6' },
      { loc: `${appUrl}/privacy`, changefreq: 'monthly', priority: '0.5' },
      { loc: `${appUrl}/politik-konfidansyalite`, changefreq: 'monthly', priority: '0.5' },
      { loc: `${appUrl}/terms`, changefreq: 'monthly', priority: '0.4' },
      { loc: `${appUrl}/data-deletion`, changefreq: 'monthly', priority: '0.3' },
      ...feedData.posts.map((p) => ({
        loc: `${appUrl}/p/${encodeURIComponent(p.id)}`,
        lastmod: p.updatedAt || p.createdAt,
        changefreq: 'daily',
        priority: p.isFeaturedAdmin ? '0.9' : '0.8',
      })),
      ...publishedPosts.map((p) => ({
        loc: `${appUrl}/v/${encodeURIComponent(p.id)}`,
        lastmod: p.published_at || p.created_at,
        changefreq: 'daily',
        priority: '0.7',
      })),
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map(
        (u: any) =>
          `  <url>\n    <loc>${escapeHtml(u.loc)}</loc>${u.lastmod ? `\n    <lastmod>${escapeHtml(u.lastmod)}</lastmod>` : ''}\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
      )
      .join('\n')}\n</urlset>`;
    res.status(200).type('application/xml; charset=utf-8').send(xml);
  });

  app.get(['/feed', '/feed/', '/explore', '/explore/'], (req, res) => {
    const appUrl = getAppUrl(req);
    const authedUser = getOptionalAuthedUser(req);
    const visitorKey = getOrCreateVisitorKey(req, res, authedUser);
    recordInfluVisit(visitorKey, undefined, String(req.headers.referer || ''));

    const feedData = getInfluNetworkFeedData({ visitorKey, appUrl, limit: 40 });
    const rawSpace = String(req.query.space || 'all').trim().toLowerCase();
    const activeSpace: 'all' | 'videos' | 'photos' =
      rawSpace === 'videos' ? 'videos' : rawSpace === 'photos' ? 'photos' : 'all';

    const hasPostVideo = (p: any): boolean => {
      const attHasVid = Array.isArray(p.attachments) && p.attachments.some((a: any) => a.kind === 'video');
      const urlHasVid = Array.isArray(p.mediaUrls) && p.mediaUrls.some((u: string) => inferKindFromUrl(u) === 'video');
      return attHasVid || urlHasVid || p.contentType === 'video' || p.contentType === 'live';
    };

    const videoPostsList = feedData.posts.filter(hasPostVideo);
    const photoTextPostsList = feedData.posts.filter((p) => !hasPostVideo(p));
    const filteredFeedPosts =
      activeSpace === 'videos'
        ? videoPostsList
        : activeSpace === 'photos'
          ? photoTextPostsList
          : feedData.posts;

    const featured = feedData.featuredAdminPost;
    const pageTitle = 'INFLU — Akèy Piblik Rezo Sosyal & Konteni Google Search';
    const pageDesc =
      featured?.content?.slice(0, 155) ||
      'Dekouvri dènye piblikasyon, videyo Reel, foto ak tèks sou rezo INFLU.';

    const jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: pageTitle,
      description: pageDesc,
      url: `${appUrl}/feed`,
      mainEntity: {
        '@type': 'ItemList',
        itemListElement: filteredFeedPosts.slice(0, 20).map((p, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          url: `${appUrl}/p/${encodeURIComponent(p.id)}`,
          name: p.title || p.content.slice(0, 80),
        })),
      },
    };

    const cardsHtml =
      filteredFeedPosts.length === 0
        ? `<div class="card"><p>${activeSpace === 'videos' ? 'Poko gen videyo oswa Reel pibliye pou kounye a.' : activeSpace === 'photos' ? 'Poko gen piblikasyon foto oswa tèks pou kounye a.' : 'Poko gen piblikasyon sou rezo INFLU. Konekte pou pibliye premye konteni an!'}</p></div>`
        : filteredFeedPosts
            .map((p) => {
              const mediaHtml = renderAttachmentsAndMediaHtml(p.mediaUrls, p.attachments, p.title || p.authorName);
              return `
                <article class="card">
                  <div class="meta">
                    <span class="author">${escapeHtml(p.authorName)}</span>
                    <span aria-hidden="true">·</span>
                    <span class="date">${escapeHtml(new Date(p.createdAt).toLocaleDateString())}</span>
                    ${p.isBoosted ? '<span style="padding:2px 8px;border-radius:6px;background:rgba(245,158,11,0.18);color:#FBBF24;font-size:11px;font-weight:700;">⚡ Sponsorize</span>' : ''}
                    ${Number(p.priceHtg || 0) > 0 ? `<span style="padding:2px 8px;border-radius:6px;background:rgba(16,185,129,0.18);color:#34D399;font-size:11px;font-weight:700;">🔒 ${Number(p.priceHtg).toLocaleString()} HTG</span>` : ''}
                    <a href="/?dmPost=${encodeURIComponent(p.id)}" title="Voye mesaj" aria-label="Voye mesaj" style="margin-left:auto;display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:9999px;background:#1877F2;color:#fff;text-decoration:none;font-size:15px;">💬</a>
                  </div>
                  ${p.title ? `<h2><a href="/p/${encodeURIComponent(p.id)}">${escapeHtml(p.title)}</a></h2>` : ''}
                  <p class="body">${escapeHtml(p.content)}</p>
                  ${
                    p.isLocked
                      ? `<div style="padding:14px;border-radius:10px;background:#18191A;border:1px solid rgba(16,185,129,0.4);margin-bottom:12px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;">
                           <div style="font-size:12px;color:#A7F3D0;">🔒 <strong>Konteni Peye (${Number(p.priceHtg || 0).toLocaleString()} HTG)</strong> — Debloke pou gade tout videyo a, foto yo ak fichye yo.</div>
                           <a href="/?focusPost=${encodeURIComponent(p.id)}&monetizePost=${encodeURIComponent(p.id)}&monetizeAction=unlock" style="padding:8px 14px;border-radius:8px;background:#059669;color:#fff;font-size:12px;font-weight:700;text-decoration:none;white-space:nowrap;">Debloke (${Number(p.priceHtg || 0).toLocaleString()} HTG) →</a>
                         </div>`
                      : mediaHtml
                  }
                  <div class="actions">
                    <button type="button" onclick="influBarAction('like', '${escapeHtml(p.id)}')">👍 <span id="post-like-${escapeHtml(p.id)}">${p.likesCount}</span></button>
                    <button type="button" onclick="influBarAction('reshare', '${escapeHtml(p.id)}')">↻ <span id="post-reshare-${escapeHtml(p.id)}">${p.resharesCount}</span></button>
                    <span>👁 ${p.viewsCount}</span>
                    <span>💬 ${p.commentsCount}</span>
                    <a href="/?focusPost=${encodeURIComponent(p.id)}&monetizePost=${encodeURIComponent(p.id)}&monetizeAction=tip" class="dm-action" style="background:rgba(16,185,129,0.18);color:#34D399;">💵 Sipòte</a>
                    <a href="/?dmPost=${encodeURIComponent(p.id)}" class="dm-action">💬 Mesaj</a>
                    <a href="/p/${encodeURIComponent(p.id)}" class="open-link">Ouvri Piblikasyon →</a>
                  </div>
                </article>
              `;
            })
            .join('');

    const barHtml = renderMagneticBarHtml({
      appUrl,
      featuredAdminId: featured?.id || '',
      currentPostId: featured?.id || '',
      likesCount: featured?.likesCount || 0,
      resharesCount: featured?.resharesCount || 0,
      sharesCount: featured?.sharesCount || 0,
      subscriberCount: feedData.subscriberCount,
      isSubscribed: feedData.isSubscribed,
      likedByMe: featured?.likedByMe,
      resharedByMe: featured?.resharedByMe,
    });
    const adsensePubId = getAdsensePublisherId();

    res.status(200).type('html').send(`<!DOCTYPE html>
<html lang="ht">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(pageTitle)}</title>
  <meta name="description" content="${escapeHtml(pageDesc)}" />
  <meta name="robots" content="index, follow, max-image-preview:large" />
  <link rel="canonical" href="${escapeHtml(`${appUrl}/feed`)}" />
  <link rel="alternate" type="application/rss+xml" title="INFLU Public Feed (RSS)" href="${escapeHtml(`${appUrl}/rss.xml`)}" />
  <meta property="og:site_name" content="INFLU" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="${escapeHtml(pageTitle)}" />
  <meta property="og:description" content="${escapeHtml(pageDesc)}" />
  <meta property="og:url" content="${escapeHtml(`${appUrl}/feed`)}" />
  <meta property="og:image" content="${escapeHtml(`${appUrl}/assets/aistudio/Gemini_Generated_Image_1mte8p1mte8p1mte_5ad1944c.jpeg`)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(pageTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(pageDesc)}" />
  <meta name="twitter:image" content="${escapeHtml(`${appUrl}/assets/aistudio/Gemini_Generated_Image_1mte8p1mte8p1mte_5ad1944c.jpeg`)}" />
  ${renderVerificationMetaTagsHtml()}
  ${adsensePubId ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${escapeHtml(adsensePubId)}" crossorigin="anonymous"></script>` : ''}
  <script type="application/ld+json">${safeJsonLd(jsonLd)}</script>
  <style>
    body{margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#18191A;color:#E4E6EB;padding-bottom:92px;}
    .fb-top{position:sticky;top:0;z-index:40;background:#242526;border-bottom:1px solid #3A3B3C;padding:10px 16px;}
    .fb-top-in{max-width:960px;margin:0 auto;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;}
    .fb-brand{display:flex;align-items:center;gap:10px;text-decoration:none;color:#E4E6EB;}
    .fb-mark{width:38px;height:38px;border-radius:10px;object-fit:cover;border:1px solid #3A3B3C;display:block;flex-shrink:0;}
    .fb-tabs{display:flex;align-items:center;gap:6px;flex-wrap:wrap;}
    .fb-tab{padding:8px 14px;border-radius:8px;font-size:13px;font-weight:600;color:#B0B3B8;text-decoration:none;border-bottom:2px solid transparent;}
    .fb-tab.active{color:#1877F2;background:rgba(24,119,242,0.12);border-bottom-color:#1877F2;}
    .wrap{max-width:680px;margin:0 auto;padding:20px 14px;}
    .cta{padding:8px 14px;border-radius:8px;background:#1877F2;color:#fff;font-size:12px;font-weight:700;text-decoration:none;white-space:nowrap;}
    .card{background:#242526;border:1px solid #3A3B3C;border-radius:14px;padding:16px;margin-bottom:16px;}
    .meta{display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:12px;color:#B0B3B8;margin-bottom:10px;}
    .author{font-family:monospace;font-weight:700;font-size:13px;color:#E4E6EB;}
    h2{margin:0 0 8px;font-size:16px;color:#E4E6EB;}
    h2 a{color:#E4E6EB;text-decoration:none;}
    h2 a:hover{text-decoration:underline;}
    .body{font-size:14px;line-height:1.6;color:#E4E6EB;white-space:pre-wrap;margin:0 0 12px;}
    .media{width:100%;max-height:460px;object-fit:cover;border-radius:10px;border:1px solid #3A3B3C;margin-bottom:12px;}
    .media-video{width:100%;max-height:520px;border-radius:10px;border:1px solid #3A3B3C;background:#000;display:block;cursor:pointer;}
    .att-video-wrap{margin-bottom:12px;}
    .att-meta-line{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;font-size:11px;color:#B0B3B8;margin-top:6px;}
    .att-card{display:block;background:#18191A;border:1px solid #3A3B3C;border-radius:10px;padding:12px 14px;margin-bottom:10px;text-decoration:none;}
    .att-link{display:flex;align-items:center;justify-content:space-between;gap:12px;}
    .att-dl{padding:6px 11px;border-radius:8px;background:#1877F2;color:#fff;font-size:11px;font-weight:700;white-space:nowrap;}
    .actions{display:flex;flex-wrap:wrap;align-items:center;gap:10px;font-size:12px;color:#B0B3B8;padding-top:10px;border-top:1px solid #3A3B3C;}
    .actions button{background:#3A3B3C;border:0;color:#E4E6EB;padding:6px 12px;border-radius:8px;cursor:pointer;font-size:12px;font-weight:600;}
    .dm-action{background:rgba(0,132,255,0.18);color:#4599FF;padding:6px 12px;border-radius:8px;font-size:12px;font-weight:700;text-decoration:none;white-space:nowrap;}
    .open-link{margin-left:auto;color:#4599FF;font-weight:700;text-decoration:none;}
  </style>
</head>
<body>
  <header class="fb-top">
    <div class="fb-top-in">
      <a href="/feed" class="fb-brand">
        <img src="/assets/aistudio/Gemini_Generated_Image_1mte8p1mte8p1mte_5ad1944c.jpeg" alt="INFLU" class="fb-mark" />
        <div>
          <div style="font-size:15px;font-weight:800;">INFLU</div>
          <div style="font-size:11px;color:#B0B3B8;">${feedData.subscriberCount} Abòne · ${feedData.uniqueVisitorsCount} Vizitè</div>
        </div>
      </a>
      <nav class="fb-tabs" aria-label="Espas Fil Aktyalite">
        <a href="/feed" class="fb-tab ${activeSpace === 'all' ? 'active' : ''}">Tout (${feedData.posts.length})</a>
        <a href="/feed?space=videos" class="fb-tab ${activeSpace === 'videos' ? 'active' : ''}">Videyo &amp; Reels (${videoPostsList.length})</a>
        <a href="/feed?space=photos" class="fb-tab ${activeSpace === 'photos' ? 'active' : ''}">Foto &amp; Tèks (${photoTextPostsList.length})</a>
      </nav>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <a href="/?openDm=1" class="cta" style="background:#0084FF;">💬 Mesaj DM</a>
        <a href="/" class="cta">Antre sou INFLU →</a>
      </div>
    </div>
  </header>
  <main class="wrap">
    ${renderPublicAdBannerHtml('public_feed')}
    ${cardsHtml}
  </main>
  <script>
    (function(){
      if (typeof IntersectionObserver === 'undefined') return;
      var vids = document.querySelectorAll('.influ-reel-video');
      var obs = new IntersectionObserver(function(entries){
        entries.forEach(function(en){
          if (en.isIntersecting && en.intersectionRatio >= 0.5) {
            en.target.play().catch(function(){});
          } else {
            en.target.pause();
          }
        });
      }, { threshold: [0.25, 0.5] });
      vids.forEach(function(v){ obs.observe(v); });
    })();
  </script>
  ${barHtml}
</body>
</html>`);
  });

  app.get(['/apk', '/apk/', '/download', '/download/'], (req, res) => {
    const appUrl = getAppUrl(req);
    const config = getChristmasPromoConfig(appUrl);
    const authedUser = getOptionalAuthedUser(req);
    const visitorKey = getOrCreateVisitorKey(req, res, null);
    const rawIp =
      String(req.headers['x-forwarded-for'] || '')
        .split(',')[0]
        .trim() ||
      req.ip ||
      req.socket?.remoteAddress ||
      'unknown';
    const rawUa = String(req.headers['user-agent'] || '').slice(0, 120);
    const networkKey = `net:${crypto.createHash('sha256').update(`${rawIp}|${rawUa}`).digest('hex').slice(0, 24)}`;
    const refCode = String(req.query.ref || '').trim();
    const challengeId = String(req.query.st || '').trim();
    if (refCode || challengeId) {
      recordApkReferralVisit({
        referralCode: refCode,
        challengeId,
        visitorKey,
        networkKey,
        visitorUserId: authedUser?.id ? String(authedUser.id) : undefined,
        christmasPromoEnabled: config.christmasPromoEnabled,
      });
    }
    const apkHref = config.apkDownloadUrl ? safeAdTargetUrl(config.apkDownloadUrl) : `${appUrl}/`;
    const apkCanonical = `${appUrl}/apk`;
    const shareParams = new URLSearchParams();
    if (refCode) shareParams.set('ref', refCode);
    if (challengeId) shareParams.set('st', challengeId);
    const personalShareUrl = shareParams.toString()
      ? `${apkCanonical}?${shareParams.toString()}`
      : apkCanonical;
    const shareHeadline = 'Dekouvri app INFLU gratis pou Desanm! Pibliye sou Rezo INFLU, Google ak Fil Aktyalite yo:';
    const encUrl = encodeURIComponent(personalShareUrl);
    const encText = encodeURIComponent(`${shareHeadline} ${personalShareUrl}`);
    const waShare = `https://wa.me/?text=${encText}`;
    const fbShare = `https://www.facebook.com/sharer/sharer.php?u=${encUrl}&quote=${encodeURIComponent(shareHeadline)}`;
    const tgShare = `https://t.me/share/url?url=${encUrl}&text=${encodeURIComponent(shareHeadline)}`;
    const adsHtml = renderPublicAdBannerHtml('public_feed');

    res.status(200).type('html').send(`<!DOCTYPE html>
<html lang="ht">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Telechaje APK INFLU — Plan Nwèl Gratis Desanm</title>
  <meta name="description" content="Pataje APK INFLU la ak zanmi w yo pou debloke Plan Nwèl Gratis Desanm epi pibliye sou Rezo INFLU, Google ak Fil Aktyalite yo." />
  <meta name="robots" content="index, follow" />
  <link rel="canonical" href="${escapeHtml(apkCanonical)}" />
  <meta property="og:site_name" content="INFLU" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="Telechaje APK INFLU — Plan Nwèl Gratis Desanm" />
  <meta property="og:description" content="Pataje aplikasyon INFLU la epi pibliye konteni gratis sou Rezo INFLU, Google ak Fil Aktyalite Piblik yo." />
  <meta property="og:url" content="${escapeHtml(apkCanonical)}" />
  <meta property="og:image" content="${escapeHtml(`${appUrl}/assets/aistudio/Gemini_Generated_Image_1mte8p1mte8p1mte_5ad1944c.jpeg`)}" />
  ${renderVerificationMetaTagsHtml()}
  <style>
    body{margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#0B0F17;color:#E2E8F0;line-height:1.6;}
    .wrap{max-width:760px;margin:0 auto;padding:32px 18px 64px;}
    .card{background:#111724;border:1px solid #1E293B;border-radius:18px;padding:28px;margin-bottom:18px;}
    h1{margin:0 0 8px;color:#fff;font-size:26px;}
    .badge{display:inline-block;padding:4px 10px;border-radius:8px;background:rgba(16,185,129,0.16);border:1px solid rgba(16,185,129,0.4);color:#6EE7B7;font-size:11px;font-weight:700;margin-bottom:12px;}
    .btn{display:inline-flex;align-items:center;gap:8px;padding:11px 18px;border-radius:10px;border:0;font-size:13px;font-weight:700;text-decoration:none;color:#fff;background:#4F46E5;margin-right:8px;margin-top:8px;cursor:pointer;}
    .btn-green{background:#059669;}
    .btn-fb{background:#1877F2;}
    .btn-tg{background:#0284C7;}
    .btn-dark{background:#1E293B;border:1px solid #334155;}
  </style>
</head>
<body>
  <div class="wrap">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;font-size:13px;gap:10px;flex-wrap:wrap;">
      <a href="/feed" style="display:inline-flex;align-items:center;gap:8px;color:#818CF8;text-decoration:none;font-weight:700;">
        <img src="/assets/aistudio/Gemini_Generated_Image_1mte8p1mte8p1mte_5ad1944c.jpeg" alt="INFLU" style="width:28px;height:28px;border-radius:8px;object-fit:cover;border:1px solid #334155;" />
        <span>← Akèy Piblik INFLU</span>
      </a>
      <div style="display:flex;align-items:center;gap:12px;">
        <a href="/?openDm=1" style="color:#38BDF8;text-decoration:none;font-weight:700;">💬 Mesaj DM</a>
        <a href="/" style="color:#E2E8F0;text-decoration:none;font-weight:700;">Louvri App Web la →</a>
      </div>
    </div>
    <div class="card">
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;">
        <img src="/assets/aistudio/Gemini_Generated_Image_1mte8p1mte8p1mte_5ad1944c.jpeg" alt="INFLU" style="width:44px;height:44px;border-radius:12px;object-fit:cover;border:1px solid #334155;" />
        <div>
          <div class="badge" style="margin-bottom:4px;">PLAN NWÈL &amp; DESANM · 0 GDES ($0.00 USD)</div>
          <h1 style="margin:0;">Aplikasyon &amp; APK Ofisyèl INFLU</h1>
        </div>
      </div>
      <p style="color:#CBD5E1;font-size:14px;">Pataje lyen APK INFLU sa a ak zanmi w yo pou debloke Plan Nwèl Gratis la, pibliye dirèkteman sou Rezo INFLU, parèt sou Google Search, epi pwomouvwa sou Fil Aktyalite Facebook ak lot rezo piblik yo san API pwofil itilizatè.</p>
      <div style="margin:12px 0;padding:10px 12px;border-radius:10px;background:#0B0F17;border:1px solid #1E293B;font-family:monospace;font-size:12px;color:#93C5FD;word-break:break-all;">
        ${escapeHtml(personalShareUrl)}
      </div>
      <div>
        <a href="${escapeHtml(apkHref)}" ${config.apkDownloadUrl ? 'download' : ''} class="btn btn-green">${config.apkDownloadUrl ? '⬇ Telechaje APK INFLU' : '🚀 Louvri App INFLU'}</a>
        <button type="button" id="apk-native-share" class="btn">📤 Pataje Dirèkteman</button>
        <a href="${escapeHtml(waShare)}" target="_blank" rel="noopener noreferrer" class="btn btn-green">WhatsApp ↗</a>
        <a href="${escapeHtml(fbShare)}" target="_blank" rel="noopener noreferrer" class="btn btn-fb">Facebook ↗</a>
        <a href="${escapeHtml(tgShare)}" target="_blank" rel="noopener noreferrer" class="btn btn-tg">Telegram ↗</a>
        <button type="button" id="apk-copy-link" class="btn btn-dark">📋 Kopye Lyen</button>
        <a href="/" class="btn btn-dark">Konekte &amp; Debloke Plan Nwèl →</a>
      </div>
      <div id="apk-share-feedback" style="margin-top:10px;font-size:12px;color:#6EE7B7;min-height:18px;"></div>
    </div>
    ${adsHtml}
  </div>
  <script>
    (function(){
      var shareUrl = ${JSON.stringify(personalShareUrl)};
      var shareText = ${JSON.stringify(shareHeadline)};
      var fb = document.getElementById('apk-share-feedback');
      var nativeBtn = document.getElementById('apk-native-share');
      var copyBtn = document.getElementById('apk-copy-link');
      if (nativeBtn) {
        nativeBtn.addEventListener('click', function(){
          if (navigator.share) {
            navigator.share({ title: 'INFLU — Plan Nwèl Gratis', text: shareText, url: shareUrl }).catch(function(){});
          } else if (navigator.clipboard) {
            navigator.clipboard.writeText(shareUrl).then(function(){
              if (fb) fb.textContent = '✓ Lyen pataj la kopye! Pataje l ak zanmi w yo.';
            }).catch(function(){});
          }
        });
      }
      if (copyBtn) {
        copyBtn.addEventListener('click', function(){
          if (navigator.clipboard) {
            navigator.clipboard.writeText(shareUrl).then(function(){
              if (fb) fb.textContent = '✓ Lyen Kopye!';
              setTimeout(function(){ if (fb) fb.textContent = ''; }, 2400);
            }).catch(function(){});
          }
        });
      }
    })();
  </script>
</body>
</html>`);
  });

  app.get(['/p/:id', '/p/:id/'], (req, res) => {
    const appUrl = getCanonicalAppUrl(req);
    const postId = String(req.params.id || '').trim();
    const authedUser = getOptionalAuthedUser(req);
    const visitorKey = getOrCreateVisitorKey(req, res, authedUser);
    recordInfluVisit(visitorKey, postId, String(req.headers.referer || ''));

    // Track real visitor click/view onto any linked promotion campaign
    try {
      db.prepare(
        "UPDATE promotion_campaigns SET boost_clicks = boost_clicks + 1 WHERE target_id = ? OR target_id IN (SELECT source_post_id FROM influ_network_posts WHERE id = ?)"
      ).run(postId, postId);
    } catch {
      // non-fatal
    }

    const found = getInfluNetworkPostById(postId, visitorKey, appUrl, {
      currentUserId: authedUser?.id || undefined,
    });
    if (!found) {
      res.status(404).type('html').send(
        renderLegalPage('Piblikasyon pa jwenn', 'INFLU Social Network', '<p>Piblikasyon sa a pa disponib ankò. <a href="/feed" style="color:#818CF8">Gade akèy piblik INFLU →</a></p>')
      );
      return;
    }

    const { post, comments } = found;
    const feedMeta = getInfluNetworkFeedData({ visitorKey, currentUserId: authedUser?.id || undefined, appUrl, limit: 5 });
    const featured = feedMeta.featuredAdminPost || post;
    const safeImg = post.mediaUrls.map(safeMediaOrLinkUrl).find((u) => u && inferKindFromUrl(u) === 'photo') || '';
    const safeExt = safeMediaOrLinkUrl(post.externalSourceUrl);
    const mediaHtml = post.isLocked
      ? `<div style="padding:18px;border-radius:12px;background:#18191A;border:1px solid rgba(16,185,129,0.45);margin-top:14px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;">
           <div style="font-size:13px;color:#A7F3D0;">🔒 <strong>Konteni Peye (${Number(post.priceHtg || 0).toLocaleString()} HTG)</strong><div style="font-size:12px;color:#94A3B8;margin-top:4px;">Peye ak MonCash, NatCash oswa Tranzak pou debloke tout konteni an ak fichye yo.</div></div>
           <a href="/?focusPost=${encodeURIComponent(post.id)}&monetizePost=${encodeURIComponent(post.id)}&monetizeAction=unlock" style="padding:9px 16px;border-radius:8px;background:#059669;color:#fff;font-size:12px;font-weight:700;text-decoration:none;white-space:nowrap;">Debloke (${Number(post.priceHtg || 0).toLocaleString()} HTG) →</a>
         </div>`
      : renderAttachmentsAndMediaHtml(post.mediaUrls, post.attachments, post.title || post.authorName);
    const seoTitle = `${post.title || post.authorName} — INFLU`;
    const seoDesc = (post.content || post.title || 'Piblikasyon ofisyèl sou INFLU').slice(0, 160);
    const canonical = `${appUrl}/p/${encodeURIComponent(post.id)}`;
    const adsensePubId = getAdsensePublisherId();

    const schemaObj = {
      '@context': 'https://schema.org',
      '@type': post.contentType === 'live' ? 'BroadcastEvent' : post.contentType === 'video' ? 'VideoObject' : 'SocialMediaPosting',
      headline: post.title || `${post.authorName} sou INFLU`,
      name: post.title || `${post.authorName} sou INFLU`,
      description: seoDesc,
      articleBody: post.content,
      datePublished: post.createdAt,
      dateModified: post.updatedAt || post.createdAt,
      url: canonical,
      author: {
        '@type': 'Person',
        name: post.authorName,
      },
      ...(safeImg ? { image: safeImg.startsWith('http') ? safeImg : `${appUrl}${safeImg}` } : {}),
    };

    const commentsHtml =
      comments.length === 0
        ? '<p id="no-comments" style="font-size:13px;color:#64748B;">Poko gen kòmantè. Se premye moun ki ekri!</p>'
        : comments
            .map(
              (c) =>
                `<div class="cmt"><div class="cmt-head"><strong>${escapeHtml(c.authorName)}</strong> <span>${escapeHtml(new Date(c.createdAt).toLocaleString())}</span></div><div class="cmt-body">${escapeHtml(c.commentText)}</div></div>`
            )
            .join('');

    const barHtml = renderMagneticBarHtml({
      appUrl,
      featuredAdminId: featured.id,
      currentPostId: post.id,
      likesCount: post.likesCount,
      resharesCount: post.resharesCount,
      sharesCount: post.sharesCount,
      subscriberCount: feedMeta.subscriberCount,
      isSubscribed: feedMeta.isSubscribed,
      likedByMe: post.likedByMe,
      resharedByMe: post.resharedByMe,
      shareUrlOverride: canonical,
    });

    res.status(200).type('html').send(`<!DOCTYPE html>
<html lang="ht">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(seoTitle)}</title>
  <meta name="description" content="${escapeHtml(seoDesc)}" />
  <meta name="robots" content="index, follow, max-image-preview:large" />
  <link rel="canonical" href="${escapeHtml(canonical)}" />
  <meta property="og:site_name" content="INFLU" />
  <meta property="og:type" content="article" />
  <meta property="og:title" content="${escapeHtml(seoTitle)}" />
  <meta property="og:description" content="${escapeHtml(seoDesc)}" />
  <meta property="og:url" content="${escapeHtml(canonical)}" />
  <meta property="og:image" content="${escapeHtml(safeImg ? (safeImg.startsWith('http') ? safeImg : `${appUrl}${safeImg}`) : `${appUrl}/assets/aistudio/Gemini_Generated_Image_1mte8p1mte8p1mte_5ad1944c.jpeg`)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(seoTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(seoDesc)}" />
  <meta name="twitter:image" content="${escapeHtml(safeImg ? (safeImg.startsWith('http') ? safeImg : `${appUrl}${safeImg}`) : `${appUrl}/assets/aistudio/Gemini_Generated_Image_1mte8p1mte8p1mte_5ad1944c.jpeg`)}" />
  ${renderVerificationMetaTagsHtml()}
  ${adsensePubId ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${escapeHtml(adsensePubId)}" crossorigin="anonymous"></script>` : ''}
  <script type="application/ld+json">${safeJsonLd(schemaObj)}</script>
  <style>
    body{margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#18191A;color:#E4E6EB;padding-bottom:98px;}
    .wrap{max-width:720px;margin:0 auto;padding:24px 16px;}
    .nav{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:18px;font-size:13px;}
    .nav a{color:#4599FF;text-decoration:none;font-weight:700;}
    .card{background:#242526;border:1px solid #3A3B3C;border-radius:14px;padding:20px;}
    .meta{display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:12px;color:#B0B3B8;margin-bottom:12px;}
    h1{margin:0 0 10px;font-size:22px;color:#E4E6EB;}
    .content{font-size:15px;line-height:1.65;color:#E4E6EB;white-space:pre-wrap;margin-bottom:14px;}
    .media{width:100%;max-height:500px;object-fit:cover;border-radius:10px;border:1px solid #3A3B3C;margin-top:12px;}
    .media-video{width:100%;max-height:520px;border-radius:10px;border:1px solid #3A3B3C;background:#000;margin-top:12px;display:block;cursor:pointer;}
    .att-video-wrap{margin-top:12px;}
    .att-meta-line{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;font-size:12px;color:#B0B3B8;margin-top:6px;}
    .att-card{display:block;background:#18191A;border:1px solid #3A3B3C;border-radius:10px;padding:12px 14px;margin-top:12px;text-decoration:none;}
    .att-link{display:flex;align-items:center;justify-content:space-between;gap:12px;}
    .att-dl{padding:7px 12px;border-radius:8px;background:#1877F2;color:#fff;font-size:12px;font-weight:700;white-space:nowrap;}
    .stats{display:flex;flex-wrap:wrap;gap:14px;margin-top:16px;padding-top:14px;border-top:1px solid #3A3B3C;font-size:12px;color:#B0B3B8;}
    .cmt-box{margin-top:16px;background:#242526;border:1px solid #3A3B3C;border-radius:14px;padding:18px;}
    .cmt{padding:10px 0;border-bottom:1px solid #3A3B3C;}
    .cmt-head{font-size:12px;color:#B0B3B8;display:flex;justify-content:space-between;}
    .cmt-head strong{color:#E4E6EB;font-family:monospace;}
    .cmt-body{font-size:13px;color:#E4E6EB;margin-top:4px;white-space:pre-wrap;}
    .form-row{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;}
    .form-row input{flex:1;min-width:160px;padding:9px 14px;border-radius:9999px;border:1px solid #3A3B3C;background:#3A3B3C;color:#E4E6EB;font-size:12px;}
    .form-row button{padding:9px 16px;border-radius:9999px;border:0;background:#1877F2;color:#fff;font-size:12px;font-weight:700;cursor:pointer;}
  </style>
</head>
<body>
  <div class="wrap">
    <div class="nav">
      <a href="/feed" style="display:inline-flex;align-items:center;gap:8px;">
        <img src="/assets/aistudio/Gemini_Generated_Image_1mte8p1mte8p1mte_5ad1944c.jpeg" alt="INFLU" style="width:28px;height:28px;border-radius:8px;object-fit:cover;border:1px solid #3A3B3C;" />
        <span>← Akèy Piblik INFLU</span>
      </a>
      <div style="display:flex;align-items:center;gap:12px;">
        <a href="/?openDm=1" style="padding:7px 12px;border-radius:8px;background:#0084FF;color:#fff;font-size:12px;">💬 Mesaj DM</a>
        <a href="/">Konekte sou INFLU</a>
      </div>
    </div>
    <article class="card">
      <div class="meta">
        <strong style="color:#E4E6EB;font-family:monospace;font-size:13px;">${escapeHtml(post.authorName)}</strong>
        <span aria-hidden="true">·</span>
        <span>${escapeHtml(new Date(post.createdAt).toLocaleString())}</span>
        <a href="/?dmPost=${encodeURIComponent(post.id)}" title="Voye mesaj" aria-label="Voye mesaj" style="margin-left:auto;display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:9999px;background:#1877F2;color:#fff;text-decoration:none;font-size:15px;">💬</a>
      </div>
      ${post.title ? `<h1>${escapeHtml(post.title)}</h1>` : ''}
      <div class="content">${escapeHtml(post.content)}</div>
      ${mediaHtml}
      ${safeExt ? `<div style="margin-top:14px;"><a href="${escapeHtml(safeExt)}" target="_blank" rel="noopener noreferrer" style="color:#818CF8;font-size:13px;font-weight:600;">Gade sous orijinal la ↗</a></div>` : ''}
      <div class="stats" style="align-items:center;">
        <span>👁 ${post.viewsCount} Vi (${post.uniqueVisitorsCount} Vizitè)</span>
        <span>♥ <span id="post-like-${escapeHtml(post.id)}">${post.likesCount}</span> Liké</span>
        <span>↻ <span id="post-reshare-${escapeHtml(post.id)}">${post.resharesCount}</span> Repartager</span>
        <span>💬 ${post.commentsCount} Kòmantè</span>
        <a href="/?focusPost=${encodeURIComponent(post.id)}&monetizePost=${encodeURIComponent(post.id)}&monetizeAction=tip" style="padding:7px 12px;border-radius:8px;background:#059669;color:#fff;text-decoration:none;font-weight:700;">💵 Sipòte Kreyatè</a>
        <a href="/?dmPost=${encodeURIComponent(post.id)}" style="margin-left:auto;padding:7px 12px;border-radius:8px;background:#0084FF;color:#fff;text-decoration:none;font-weight:700;">💬 Voye Mesaj DM</a>
      </div>
      ${renderPublicFeedShareButtonsHtml(canonical, post.title || post.authorName, post.content)}
    </article>

    <div style="margin-top:16px;">${renderPublicAdBannerHtml('public_feed')}</div>

    <section class="cmt-box">
      <h2 style="margin:0 0 12px;font-size:15px;color:#fff;">Kòmantè Odyans INFLU</h2>
      <form onsubmit="submitInfluComment(event)" class="form-row">
        <input type="text" id="cmt-name" placeholder="Non ou (opsyonèl)" maxlength="60" />
        <input type="text" id="cmt-text" placeholder="Ekri yon kòmantè..." required maxlength="800" />
        <button type="submit">Kòmante</button>
      </form>
      <div id="cmt-list">${commentsHtml}</div>
    </section>
  </div>
  <script>
    async function submitInfluComment(e) {
      e.preventDefault();
      var nameEl = document.getElementById('cmt-name');
      var textEl = document.getElementById('cmt-text');
      var text = (textEl.value || '').trim();
      if (!text) return;
      var r = await fetch('/api/influ-network/posts/${escapeHtml(post.id)}/comments', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ authorName: nameEl.value || 'Vizitè INFLU', commentText: text })
      });
      var d = await r.json();
      if (d && d.comment) {
        var empty = document.getElementById('no-comments');
        if (empty) empty.remove();
        var item = document.createElement('div');
        item.className = 'cmt';
        var h = document.createElement('div');
        h.className = 'cmt-head';
        var st = document.createElement('strong');
        st.textContent = d.comment.authorName;
        var sp = document.createElement('span');
        sp.textContent = new Date(d.comment.createdAt).toLocaleString();
        h.appendChild(st);
        h.appendChild(sp);
        var b = document.createElement('div');
        b.className = 'cmt-body';
        b.textContent = d.comment.commentText;
        item.appendChild(h);
        item.appendChild(b);
        var list = document.getElementById('cmt-list');
        list.insertBefore(item, list.firstChild);
        textEl.value = '';
      }
    }
  </script>
  ${barHtml}
</body>
</html>`);
  });

  app.get(['/v/:id', '/v/:id/'], (req, res) => {
    const appUrl = getAppUrl(req);
    const postId = String(req.params.id || '').trim();
    const authedUser = getOptionalAuthedUser(req);
    const visitorKey = getOrCreateVisitorKey(req, res, authedUser);
    const post = getPublicPostById(postId, appUrl);
    if (!post) {
      res.status(404).type('html').send(
        renderLegalPage('Piblikasyon pa jwenn', 'INFLU Public Bar', '<p>Piblikasyon sa a pa disponib ankò. <a href="/feed" style="color:#818CF8">Gade akèy piblik INFLU →</a></p>')
      );
      return;
    }

    recordInfluVisit(visitorKey, post.linkedNetworkPostId || undefined, String(req.headers.referer || ''));
    const feedMeta = getInfluNetworkFeedData({ visitorKey, appUrl, limit: 5 });
    const featured = feedMeta.featuredAdminPost;
    const barPostId = post.linkedNetworkPostId || featured?.id || '';
    const linkedPost = post.linkedNetworkPostId
      ? getInfluNetworkPostById(post.linkedNetworkPostId, visitorKey, appUrl)?.post
      : null;
    const barMetricsSource = linkedPost || featured;

    const mediaHtml = renderAttachmentsAndMediaHtml(post.mediaUrls, undefined, post.title || post.authorName);
    const safeImg = post.mediaUrls.map(safeMediaOrLinkUrl).find((u) => u && inferKindFromUrl(u) === 'photo') || '';
    const seoTitle = `${post.title || post.authorName} — Piblikasyon INFLU`;
    const seoDesc = (post.content || post.title || 'Piblikasyon pataje atravè INFLU').slice(0, 160);
    const canonical = `${appUrl}/v/${encodeURIComponent(post.id)}`;

    const barHtml = renderMagneticBarHtml({
      appUrl,
      featuredAdminId: featured?.id || '',
      currentPostId: barPostId,
      likesCount: barMetricsSource?.likesCount || 0,
      resharesCount: barMetricsSource?.resharesCount || 0,
      sharesCount: barMetricsSource?.sharesCount || 0,
      subscriberCount: feedMeta.subscriberCount,
      isSubscribed: feedMeta.isSubscribed,
      likedByMe: barMetricsSource?.likedByMe,
      resharedByMe: barMetricsSource?.resharedByMe,
      shareUrlOverride: canonical,
    });

    const platformLinksHtml = post.platforms
      .filter((pl) => pl.externalUrl)
      .map(
        (pl) =>
          `<a href="${escapeHtml(safeMediaOrLinkUrl(pl.externalUrl || ''))}" target="_blank" rel="noopener noreferrer" class="plat-pill">${escapeHtml(pl.platform.toUpperCase())} ↗</a>`
      )
      .join('');

    res.status(200).type('html').send(`<!DOCTYPE html>
<html lang="ht">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(seoTitle)}</title>
  <meta name="description" content="${escapeHtml(seoDesc)}" />
  <meta name="robots" content="index, follow, max-image-preview:large" />
  <link rel="canonical" href="${escapeHtml(canonical)}" />
  <meta property="og:site_name" content="INFLU" />
  <meta property="og:type" content="article" />
  <meta property="og:title" content="${escapeHtml(seoTitle)}" />
  <meta property="og:description" content="${escapeHtml(seoDesc)}" />
  <meta property="og:url" content="${escapeHtml(canonical)}" />
  <meta property="og:image" content="${escapeHtml(safeImg ? (safeImg.startsWith('http') ? safeImg : `${appUrl}${safeImg}`) : `${appUrl}/assets/aistudio/Gemini_Generated_Image_1mte8p1mte8p1mte_5ad1944c.jpeg`)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(seoTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(seoDesc)}" />
  <meta name="twitter:image" content="${escapeHtml(safeImg ? (safeImg.startsWith('http') ? safeImg : `${appUrl}${safeImg}`) : `${appUrl}/assets/aistudio/Gemini_Generated_Image_1mte8p1mte8p1mte_5ad1944c.jpeg`)}" />
  ${renderVerificationMetaTagsHtml()}
  <script type="application/ld+json">${safeJsonLd({
    '@context': 'https://schema.org',
    '@type': 'SocialMediaPosting',
    headline: seoTitle,
    description: seoDesc,
    url: canonical,
    datePublished: post.publishedAt,
    author: { '@type': 'Person', name: post.authorName },
  })}</script>
  <style>
    body{margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#0B0F17;color:#E2E8F0;padding-bottom:98px;}
    .wrap{max-width:780px;margin:0 auto;padding:28px 18px;}
    .nav{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:20px;font-size:13px;}
    .nav a{color:#818CF8;text-decoration:none;font-weight:700;}
    .card{background:#111724;border:1px solid #1E293B;border-radius:16px;padding:24px;}
    .meta{display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:12px;color:#94A3B8;margin-bottom:12px;}
    .badge{background:rgba(99,102,241,0.2);color:#A5B4FC;border:1px solid rgba(99,102,241,0.4);padding:2px 8px;border-radius:6px;font-size:10px;font-weight:700;}
    h1{margin:0 0 12px;font-size:24px;color:#fff;}
    .content{font-size:15px;line-height:1.7;color:#CBD5E1;white-space:pre-wrap;margin-bottom:16px;}
    .media{width:100%;max-height:480px;object-fit:cover;border-radius:12px;border:1px solid #1E293B;margin-top:12px;}
    .media-video{width:100%;max-height:480px;border-radius:12px;border:1px solid #1E293B;background:#000;margin-top:12px;}
    .att-video-wrap{margin-top:12px;}
    .att-meta-line{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;font-size:12px;color:#94A3B8;margin-top:6px;}
    .att-card{display:block;background:#0B0F17;border:1px solid #1E293B;border-radius:12px;padding:12px 14px;margin-top:12px;text-decoration:none;}
    .att-link{display:flex;align-items:center;justify-content:space-between;gap:12px;}
    .att-dl{padding:7px 12px;border-radius:8px;background:#4F46E5;color:#fff;font-size:12px;font-weight:700;white-space:nowrap;}
    .plats{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px;padding-top:14px;border-top:1px solid #1E293B;}
    .plat-pill{padding:5px 10px;border-radius:8px;background:#0B0F17;border:1px solid #334155;color:#CBD5E1;font-size:11px;font-weight:600;text-decoration:none;}
  </style>
</head>
<body>
  <div class="wrap">
    <div class="nav">
      <a href="/feed">← Akèy Piblik INFLU</a>
      <a href="/">Kreye & Abòne sou INFLU</a>
    </div>
    <article class="card">
      <div class="meta">
        <strong style="color:#fff">${escapeHtml(post.authorName)}</strong>
        <span>${escapeHtml(post.authorHandle)}</span>
        <span class="badge">LYEN MAYETIK INFLU</span>
        <span>${escapeHtml(new Date(post.publishedAt).toLocaleString())}</span>
      </div>
      ${post.title ? `<h1>${escapeHtml(post.title)}</h1>` : ''}
      <div class="content">${escapeHtml(post.content)}</div>
      ${mediaHtml}
      ${platformLinksHtml ? `<div class="plats">${platformLinksHtml}</div>` : ''}
    </article>
  </div>
  ${barHtml}
</body>
</html>`);
  });

  // --- Public Legal Pages (Terms of Service, Privacy Policy, Data Deletion) ---
  function renderLegalPage(
    title: string,
    subtitle: string,
    bodyHtml: string,
    req?: Request,
    pathSuffix = ''
  ) {
    const fallbackUrl =
      (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL' ? process.env.APP_URL : '') ||
      process.env.RENDER_EXTERNAL_URL ||
      '';
    const baseUrl = req ? getAppUrl(req) : fallbackUrl.replace(/\/$/, '');
    const canonical = baseUrl ? `${baseUrl}${pathSuffix}` : '';
    const brandImg = baseUrl
      ? `${baseUrl}/assets/aistudio/Gemini_Generated_Image_1mte8p1mte8p1mte_5ad1944c.jpeg`
      : '/assets/aistudio/Gemini_Generated_Image_1mte8p1mte8p1mte_5ad1944c.jpeg';
    const fullTitle = `${title} — INFLU`;
    return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(fullTitle)}</title>
  <meta name="description" content="${escapeHtml(subtitle)}" />
  <meta name="robots" content="index, follow" />
  ${canonical ? `<link rel="canonical" href="${escapeHtml(canonical)}" />` : ''}
  <meta property="og:site_name" content="INFLU" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="${escapeHtml(fullTitle)}" />
  <meta property="og:description" content="${escapeHtml(subtitle)}" />
  ${canonical ? `<meta property="og:url" content="${escapeHtml(canonical)}" />` : ''}
  <meta property="og:image" content="${escapeHtml(brandImg)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(fullTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(subtitle)}" />
  <meta name="twitter:image" content="${escapeHtml(brandImg)}" />
  ${renderVerificationMetaTagsHtml()}
  <script type="application/ld+json">${safeJsonLd({
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: fullTitle,
    description: subtitle,
    ...(canonical ? { url: canonical } : {}),
  })}</script>
  <style>
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0B0F17; color: #E2E8F0; line-height: 1.65; }
    .wrap { max-width: 820px; margin: 0 auto; padding: 48px 24px 64px; }
    .card { background: #111724; border: 1px solid #1E293B; border-radius: 16px; padding: 32px; }
    h1 { margin: 0 0 8px; font-size: 26px; color: #FFFFFF; }
    .sub { color: #94A3B8; font-size: 14px; margin-bottom: 28px; }
    h2 { font-size: 17px; color: #FFFFFF; margin-top: 24px; margin-bottom: 8px; }
    p, li { font-size: 14px; color: #CBD5E1; }
    ul { padding-left: 20px; }
    .nav { display: flex; flex-wrap: wrap; gap: 16px; margin-bottom: 24px; font-size: 13px; }
    .nav a { color: #818CF8; text-decoration: none; font-weight: 600; }
    .nav a:hover { text-decoration: underline; }
    .footer { margin-top: 28px; padding-top: 16px; border-top: 1px solid #1E293B; font-size: 12px; color: #64748B; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="nav">
      <a href="/">← Retounen sou INFLU</a>
      <a href="/privacy">Politik Konfidansyalite</a>
      <a href="/terms">Kondisyon Itilizasyon</a>
      <a href="/purpose">Apropo INFLU</a>
      <a href="/data-deletion">Efase Done</a>
    </div>
    <div class="card">
      <h1>${escapeHtml(title)}</h1>
      <div class="sub">${escapeHtml(subtitle)}</div>
      ${bodyHtml}
      <div class="footer">INFLU — Rezo Piblik &amp; Espas Kreyatè (Mòd Nwèl Aktif) · Sipò : support@influ.app</div>
    </div>
  </div>
</body>
</html>`;
  }

  app.get(['/terms', '/terms/', '/conditions', '/conditions/'], (req, res) => {
    res.status(200).type('html').send(
      renderLegalPage(
        'Kondisyon Itilizasyon (Terms of Service)',
        'Dènye mizajou : Desanm 2026 · INFLU — Mòd Nwèl Aktif',
        `
        <h2>1. Akseptasyon Kondisyon yo</h2>
        <p>Lè w itilize aplikasyon INFLU la, ou aksepte kondisyon itilizasyon sa yo ak règleman kominote Rezo INFLU la pandan Mòd Nwèl la aktif.</p>
        <h2>2. Sèvis ki Disponib Kounye a (Mòd Nwèl)</h2>
        <ul>
          <li><strong>Piblikasyon sou Rezo INFLU &amp; Google :</strong> Pibliye tèks, foto, videyo ak lyen sou fil piblik INFLU ak paj ki pare pou Google Search.</li>
          <li><strong>Plan Nwèl Gratis &amp; Pataj APK :</strong> Kreyatè yo ka pibliye gratis sou Rezo INFLU pandan kanpay Nwèl la lè yo pataje aplikasyon an ak lòt moun.</li>
          <li><strong>Sèvis k ap Vini Biento :</strong> Koneksyon dirèk ak lòt gwo rezo sosyal ak Live Studio ap prepare pou ouvri konplètman aprè peryòd Nwèl la.</li>
        </ul>
        <h2>3. Responsablite Itilizatè a</h2>
        <ul>
          <li>Ou responsab konteni ou pibliye sou INFLU epi ou konfime ou gen dwa sou foto, videyo ak tèks ou poste yo.</li>
          <li>Li entèdi pou itilize INFLU pou spam, arasman, fwod, oswa konteni ilegal.</li>
        </ul>
        <h2>4. Abònman ak Peman</h2>
        <p>Plan peye yo (1,000 Gdes ak 2,000 Gdes oswa ekivalan USD) trete atravè MonCash, NatCash oswa Tranzak. Yon fwa peman an konfime, avantaj plan ou an aktive otomatikman sou kont ou.</p>
        <h2>5. Fèmti Kont</h2>
        <p>Ou ka sispann itilize sèvis la oswa mande pou efase kont ou nenpòt ki lè depi tab Sipò a oswa sou paj Efase Done a.</p>
        `,
        req,
        '/terms'
      )
    );
  });

  app.get(
    [
      '/privacy',
      '/privacy/',
      '/privacy-policy',
      '/privacy-policy/',
      '/confidentialite',
      '/confidentialite/',
      '/politik-konfidansyalite',
      '/politik-konfidansyalite/',
    ],
    (req, res) => {
      res.status(200).type('html').send(
        renderLegalPage(
          'Politik Konfidansyalite (Privacy Policy)',
          'Dènye mizajou : Desanm 2026 · INFLU — Mòd Nwèl Aktif',
          `
        <h2>1. Enfòmasyon Nou Kolekte</h2>
        <p>INFLU kolekte sèlman enfòmasyon ki nesesè pou fè espas travay ou ak piblikasyon ou yo mache byen:</p>
        <ul>
          <li><strong>Enfòmasyon Kont ou :</strong> Non kreyatè ou, adrès imèl ou, foto pwofil ou ak lang ou chwazi.</li>
          <li><strong>Piblikasyon ak Medya :</strong> Tèks, foto, videyo ak deskripsyon ou chwazi pibliye sou Rezo INFLU ak Google Piblik.</li>
          <li><strong>Estatistik ak Aktivite :</strong> Kantite vi, jèm, kòmantè ak pataj pou konteni piblik ou yo.</li>
        </ul>
        <h2>2. Sèvis ki Aktif nan Mòd Nwèl la</h2>
        <p>Kounye a se <strong>Mòd Nwèl</strong> ki aktif sou INFLU. Piblikasyon itilizatè yo parèt sou Rezo INFLU, sou Google Search ak sou fil piblik nou yo. Bouton koneksyon dirèk pou lòt rezo sosyal yo ak Live Studio ap rete fèmen jiskaske tout sèvis yo ouvri nèt.</p>
        <h2>3. Sekirite Peman (MonCash, NatCash ak Tranzak)</h2>
        <p>Lè w chwazi yon plan abònman, peman an fèt atravè patnè peman ki sekirize (MonCash, NatCash ak Tranzak). <strong>INFLU pa janm sove nimewo kat kredi, kòd sekirite (CVV), ni kòd PIN bous elektwonik ou sou sèvè li.</strong> Nou konsève sèlman nimewo kòmand ak estati verifikasyon peman an pou nou ka aktive plan ou san pwoblèm.</p>
        <h2>4. Piblisite ak Pataj Done</h2>
        <p>INFLU pa vann ni lwe enfòmasyon pèsonèl ou bay okenn lòt konpayi. Espas piblisite ak anons yo jere dirèkteman pa administrasyon INFLU san pataje done prive itilizatè yo.</p>
        <h2>5. Pwoteksyon Done ak Dwa Ou</h2>
        <p>Tout modpas ak koneksyon yo pwoteje sou sèvè sekirize nou yo epi okenn kle sekirite pa ekspoze bay piblik la. Ou ka mande koreksyon oswa efase tout done kont ou nenpòt ki lè sou paj <a href="/data-deletion" style="color:#818CF8">Efase Done</a> a oswa nan tab <em>Sipò</em> aplikasyon an.</p>
        `,
          req,
          '/privacy'
        )
      );
    }
  );

  app.get(
    ['/purpose', '/purpose/', '/app-purpose', '/app-purpose/', '/objectif', '/objectif/'],
    (req, res) => {
      const appUrl = getAppUrl(req);
      res.status(200).type('html').send(
        renderLegalPage(
          'Apropo INFLU — Objektif Aplikasyon an',
          'Platfòm Piblikasyon Rezo INFLU &amp; Google (Mòd Nwèl Aktif)',
          `
        <h2>1. Kisa INFLU ye?</h2>
        <p><strong>INFLU</strong> (<a href="${escapeHtml(appUrl)}" style="color:#818CF8">${escapeHtml(appUrl)}</a>) se yon espas kreyatè ak piblikasyon milti-rezo ki pèmèt enfliyansè, biznis ak kominote yo kreye konteni yon sèl fwa epi pataje l fasilman.</p>
        <h2>2. Fonksyon ki Aktif pandan Mòd Nwèl la</h2>
        <ul>
          <li><strong>Rezo INFLU &amp; Google Search :</strong> Chak pòs, foto ak videyo ou pibliye resevwa yon paj piblik pwòp ki pare pou parèt sou Google ak Rezo INFLU.</li>
          <li><strong>Plan Nwèl Gratis &amp; Pataj :</strong> Pwomosyon Nwèl la pèmèt kreyatè yo pibliye gratis pandan y ap pataje aplikasyon an ak zanmi yo.</li>
          <li><strong>Peman Abònman Sekirize :</strong> Peman MonCash, NatCash ak Tranzak verifye pou aktive plan yo rapidman.</li>
        </ul>
        <h2>3. Sèvis ki Prè pou Vini Biento</h2>
        <p>Aprè kanpay Nwèl la, koneksyon dirèk ak lòt rezo sosyal yo ak Live Studio ap ouvri pou tout itilizatè yo. Pou plis detay, li <a href="/privacy" style="color:#818CF8">Politik Konfidansyalite</a> a ak <a href="/terms" style="color:#818CF8">Kondisyon Itilizasyon</a> yo.</p>
        `,
          req,
          '/purpose'
        )
      );
    }
  );

  app.get(['/data-deletion', '/data-deletion/'], (req, res) => {
    res.status(200).type('html').send(
      renderLegalPage(
        'Efase Done Itilizatè (Data Deletion)',
        'Enstriksyon senp pou mande efase kont ou ak done ou sou INFLU',
        `
        <h2>Kijan pou w efase done ou yo sou INFLU</h2>
        <ul>
          <li>Konekte sou kont INFLU ou a, ouvri tab <strong>Sipò</strong> nan meni an, epi voye yon mesaj ak tit <em>Efase Kont Mwen</em>.</li>
          <li>Oubyen ekri nou dirèkteman nan <strong>support@influ.app</strong> ak adrès imèl ou itilize pou kont INFLU ou a.</li>
          <li>Ekip administrasyon an ap efase pwofil ou, pòs ou yo ak tout done pèsonèl ki asosye ak kont ou nan yon delè rapid.</li>
        </ul>
        `,
        req,
        '/data-deletion'
      )
    );
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  // --- Vite / Static Frontend Serving with Dynamic Absolute SEO Metadata ---
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);
    app.get('*', async (req, res, next) => {
      try {
        const indexPath = path.resolve(process.cwd(), 'index.html');
        const rawHtml = fs.readFileSync(indexPath, 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        const seoHtml = injectAbsoluteSeoIntoHtml(transformed, getCanonicalAppUrl(req), req.path);
        res.status(200).type('html').send(seoHtml);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const distIndex = path.join(distDir, 'index.html');
    const rawDistHtml = fs.readFileSync(distIndex, 'utf8');
    app.use(express.static(distDir, { index: false }));
    app.get('/assets/*', (_req, res) => {
      res.status(404).send('Asset not found');
    });
    app.get('*', (req, res) => {
      const seoHtml = injectAbsoluteSeoIntoHtml(rawDistHtml, getCanonicalAppUrl(req), req.path);
      res.status(200).type('html').send(seoHtml);
    });
  }

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws/influ-dm' });

  wss.on('connection', (ws, req) => {
    try {
      const parsedUrl = new URL(req.url || '/ws/influ-dm', 'http://localhost');
      const queryToken = String(parsedUrl.searchParams.get('token') || '').trim();
      let cookieToken = '';
      const rawCookie = String(req.headers.cookie || '');
      for (const part of rawCookie.split(';')) {
        const [k, ...rest] = part.trim().split('=');
        if (k === 'influ_session') {
          cookieToken = decodeURIComponent(rest.join('=')).trim();
          break;
        }
      }
      const rawToken = queryToken || cookieToken;
      if (!rawToken) {
        ws.close(4001, 'Authentication required');
        return;
      }
      const session = db
        .prepare('SELECT user_id, expires_at FROM sessions WHERE token_hash = ?')
        .get(hashToken(rawToken)) as { user_id: string; expires_at: string } | undefined;
      if (!session || new Date(session.expires_at).getTime() < Date.now()) {
        ws.close(4001, 'Invalid session');
        return;
      }
      const userRow = db
        .prepare('SELECT id, account_status FROM users WHERE id = ?')
        .get(session.user_id) as { id: string; account_status: string } | undefined;
      if (!userRow || userRow.account_status === 'suspended') {
        ws.close(4003, 'Account unavailable');
        return;
      }

      const uid = userRow.id;
      let set = userDmSockets.get(uid);
      if (!set) {
        set = new Set<WebSocket>();
        userDmSockets.set(uid, set);
      }
      set.add(ws);

      ws.send(JSON.stringify({ type: 'dm:connected', userId: uid }));
      ws.on('close', () => {
        const currentSet = userDmSockets.get(uid);
        if (currentSet) {
          currentSet.delete(ws);
          if (currentSet.size === 0) userDmSockets.delete(uid);
        }
      });
    } catch {
      ws.close(4000, 'Connection error');
    }
  });

  // Checkpoint any pending WAL frames on startup and create initial recovery snapshot if needed
  try {
    createRecoverySnapshot();
  } catch {
    checkpointDatabase();
  }

  const gracefulWalFlush = () => {
    try {
      checkpointDatabase();
    } catch {
      // ignore
    }
  };
  process.once('SIGINT', () => {
    gracefulWalFlush();
    process.exit(0);
  });
  process.once('SIGTERM', () => {
    gracefulWalFlush();
    process.exit(0);
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Influ server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
