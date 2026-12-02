export type BuiltinPlatform =
  | 'instagram'
  | 'tiktok'
  | 'youtube'
  | 'facebook'
  | 'x'
  | 'linkedin'
  | 'twitch'
  | 'pinterest';

export type SocialPlatform = BuiltinPlatform | (string & {});

export type UserRole = 'creator' | 'admin' | 'super_admin';
export type PostFormat = 'text_image' | 'video' | 'live';
export type PostContentCategory =
  | 'general'
  | 'tutorial'
  | 'entertainment'
  | 'news'
  | 'promo'
  | 'gaming';
export type PostStatus = 'published' | 'scheduled' | 'draft' | 'live' | 'ended';
export type PlatformPublishStatus =
  | 'pending'
  | 'uploading'
  | 'published'
  | 'failed'
  | 'scheduled'
  | 'deleted';
export type SubscriptionPlanId = 'none' | 'starter_500' | 'pro_1000';
export type SubscriptionStatus = 'inactive' | 'active' | 'pending' | 'suspended';

export interface CustomNetworkDefinition {
  id: string;
  slug: string;
  name: string;
  accentHex: string;
  oauthAuthorizeUrl: string;
  apiDocsUrl: string;
  maxChars: number;
  supportsImages: boolean;
  supportsVideo: boolean;
  supportsLive: boolean;
  supportsTextOnly: boolean;
  enabled: boolean;
  createdBy: string;
  createdAt: string;
}

export interface PromotionCampaignRecord {
  id: string;
  userId: string;
  userEmail?: string;
  displayName?: string;
  targetType: 'post' | 'live';
  targetId: string;
  title: string;
  headline: string;
  promoCaption: string;
  channels: SocialPlatform[];
  status: 'active' | 'completed';
  boostReach: number;
  boostClicks: number;
  createdAt: string;
}

export interface PlanDefinition {
  id: Exclude<SubscriptionPlanId, 'none'>;
  name: string;
  priceHtg: number;
  priceHtDollars: number;
  priceUsd: number;
  intervalLabel: string;
  badge: string;
  description: string;
  allowedPlatforms: BuiltinPlatform[];
  includesLive: boolean;
  includesAutoPromote: boolean;
  includesCustomNetworks: boolean;
}

export const PLAN_CATALOG: Record<Exclude<SubscriptionPlanId, 'none'>, PlanDefinition> = {
  starter_500: {
    id: 'starter_500',
    name: 'Plan Essentiel',
    priceHtg: 500,
    priceHtDollars: 100,
    priceUsd: 0.71,
    intervalLabel: '500 Gdes / mwa',
    badge: 'Piblikasyon Sèlman',
    description:
      'Piblikasyon konteni sèlman (Tèks, Foto, Videyo) sou YouTube, X (Twitter), ak Twitch. San Live ni Pwomosyon otomatik.',
    allowedPlatforms: ['youtube', 'x', 'twitch'],
    includesLive: false,
    includesAutoPromote: false,
    includesCustomNetworks: false,
  },
  pro_1000: {
    id: 'pro_1000',
    name: 'Plan Pro Full Access',
    priceHtg: 1000,
    priceHtDollars: 200,
    priceUsd: 1.43,
    intervalLabel: '1,000 Gdes / mwa',
    badge: 'Full Access · VIP',
    description:
      'Foul aksè: tout 8+ rezo yo (ak nouvo rezo admin ajoute), diffizyon Live milti-platfòm, ak pwomosyon otomatik konteni & difizyon.',
    allowedPlatforms: ['instagram', 'tiktok', 'youtube', 'facebook', 'x', 'linkedin', 'twitch', 'pinterest'],
    includesLive: true,
    includesAutoPromote: true,
    includesCustomNetworks: true,
  },
};

export const CONTENT_CATEGORIES: Array<{ id: PostContentCategory; label: string }> = [
  { id: 'general', label: 'General' },
  { id: 'tutorial', label: 'Tutorial / Education' },
  { id: 'entertainment', label: 'Entertainment / Vlog' },
  { id: 'news', label: 'News / Announcement' },
  { id: 'promo', label: 'Promo / Product' },
  { id: 'gaming', label: 'Gaming / Stream' },
];

export type InfluAdmissionStatus = 'none' | 'pending' | 'approved' | 'rejected';

export interface UserProfile {
  id: string;
  email: string;
  role: UserRole;
  isVip: boolean;
  canPublishToInflu: boolean;
  influAdmissionStatus: InfluAdmissionStatus;
  influAdmissionNote?: string;
  displayName: string;
  handle: string;
  bio: string;
  category: string;
  website: string;
  location: string;
  preferredLanguage: string;
  avatarUrl: string;
  authProvider: 'email' | 'google' | 'demo';
  subscriptionPlan: SubscriptionPlanId;
  subscriptionStatus: SubscriptionStatus;
  subscriptionExpiresAt: string | null;
  accountStatus: 'active' | 'suspended';
  createdAt: string;
}

export interface InfluNetworkComment {
  id: string;
  networkPostId: string;
  userId?: string | null;
  authorName: string;
  commentText: string;
  createdAt: string;
}

export const MAX_INFLU_VIDEO_DURATION_SECONDS = 7200; // 02:00:00

export type InfluContentType =
  | 'text'
  | 'photo'
  | 'video'
  | 'live'
  | 'document'
  | 'archive'
  | 'audio'
  | 'mixed';

export interface InfluAttachment {
  url: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  kind: 'photo' | 'video' | 'audio' | 'document' | 'archive' | 'other';
  durationSeconds?: number;
}

export interface InfluNetworkPost {
  id: string;
  sourcePostId?: string | null;
  userId: string;
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  authorRole: UserRole;
  title: string;
  content: string;
  mediaUrls: string[];
  attachments?: InfluAttachment[];
  contentType: InfluContentType;
  category: PostContentCategory | string;
  isFeaturedAdmin: boolean;
  externalSourceUrl?: string;
  viewsCount: number;
  uniqueVisitorsCount: number;
  likesCount: number;
  sharesCount: number;
  resharesCount: number;
  commentsCount: number;
  subscribersGained: number;
  revenueHtg: number;
  revenueUsd: number;
  status: 'published' | 'hidden';
  likedByMe?: boolean;
  resharedByMe?: boolean;
  publicUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface InfluMonetizationRates {
  perViewHtg: number;
  perLikeHtg: number;
  perShareHtg: number;
  perSubscribeHtg: number;
  htgPerUsd: number;
}

export interface InfluMonetizationSummary {
  totalRevenueHtg: number;
  totalRevenueUsd: number;
  totalViews: number;
  totalUniqueVisitors: number;
  totalLikes: number;
  totalShares: number;
  totalReshares: number;
  totalSubscribers: number;
  totalNetworkPosts: number;
  rates: InfluMonetizationRates;
  posts: InfluNetworkPost[];
}

export interface ConnectedAccount {
  id: string;
  userId: string;
  platform: SocialPlatform;
  connected: boolean;
  accountHandle: string;
  accountName: string;
  profileUrl: string;
  networkBio: string;
  followersCount: number;
  externalAccountId: string | null;
  accountType?: string;
  bridgeEnabled: boolean;
  hasCustomToken: boolean;
  mode: 'live_api' | 'sandbox';
  connectedAt: string | null;
}

export interface FacebookPageInfo {
  id: string;
  pageId: string;
  pageName: string;
  pageUrl?: string;
  category: string;
  followersCount: number;
  instagramBusinessAccountId?: string;
  isActive: boolean;
  updatedAt: string;
}

export interface PostPlatformStatusItem {
  id: string;
  postId: string;
  platform: SocialPlatform;
  status: PlatformPublishStatus;
  publishMode?: 'live_api' | 'sandbox';
  externalPostId: string | null;
  externalUrl: string | null;
  errorMessage: string | null;
  impressions: number;
  likes: number;
  comments: number;
  shares: number;
  updatedAt: string;
}

export interface EngagementSyncPlatformResult {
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
}

export interface EngagementSyncResponse {
  posts: PostRecord[];
  results: EngagementSyncPlatformResult[];
  newNotificationsCount: number;
  summary: string;
}

export interface RemoteDeletePlatformResult {
  platform: SocialPlatform;
  status: 'deleted' | 'unsupported' | 'sandbox' | 'error';
  detail: string;
}

export interface RemoteDeleteResponse {
  ok: boolean;
  deletedLocally: boolean;
  post: PostRecord | null;
  results: RemoteDeletePlatformResult[];
}

export interface PostRecord {
  id: string;
  userId: string;
  format: PostFormat;
  contentCategory?: PostContentCategory;
  autoPromoted?: boolean;
  promotionCampaign?: PromotionCampaignRecord | null;
  title: string;
  content: string;
  mediaUrls: string[];
  aspectRatio: string;
  thumbnailUrl: string;
  status: PostStatus;
  scheduledFor: string | null;
  publishedAt: string | null;
  influMagneticUrl?: string;
  createdAt: string;
  platforms: PostPlatformStatusItem[];
}

export interface LiveStreamSession {
  id: string;
  userId: string;
  title: string;
  platforms: SocialPlatform[];
  rtmpIngestUrl: string;
  streamKeyMasked: string;
  status: 'idle' | 'live' | 'ended';
  startedAt: string | null;
  endedAt: string | null;
  peakViewers: number;
}

export interface PlatformSpec {
  id: SocialPlatform;
  name: string;
  maxChars: number;
  supportsImages: boolean;
  supportsVideo: boolean;
  supportsLive: boolean;
  supportsTextOnly: boolean;
  accentHex: string;
  oauthAuthorizeUrl: string;
  developerPortalUrl: string;
  apiDocsUrl: string;
  scopes: string[];
  envVars: string[];
  notes: string;
}

export const PLATFORM_SPECS: Record<string, PlatformSpec> = {
  instagram: {
    id: 'instagram',
    name: 'Instagram',
    maxChars: 2200,
    supportsImages: true,
    supportsVideo: true,
    supportsLive: true,
    supportsTextOnly: false,
    accentHex: '#E1306C',
    oauthAuthorizeUrl: 'https://www.instagram.com/oauth/authorize',
    developerPortalUrl: 'https://developers.facebook.com/apps/',
    apiDocsUrl: 'https://developers.facebook.com/documentation/instagram-platform/overview',
    scopes: ['instagram_business_basic', 'instagram_business_content_publish'],
    envVars: ['INSTAGRAM_APP_ID', 'INSTAGRAM_APP_SECRET'],
    notes: 'Mande yon kont Creator oswa Business gratis; sipòte koneksyon dirèk Instagram oswa lyezon ak Paj Facebook ou.',
  },
  tiktok: {
    id: 'tiktok',
    name: 'TikTok',
    maxChars: 2200,
    supportsImages: true,
    supportsVideo: true,
    supportsLive: false,
    supportsTextOnly: false,
    accentHex: '#14B8A6',
    oauthAuthorizeUrl: 'https://www.tiktok.com/v2/auth/authorize/',
    developerPortalUrl: 'https://developers.tiktok.com/apps/',
    apiDocsUrl: 'https://developers.tiktok.com/doc/content-posting-api-reference-direct-post',
    scopes: ['user.info.basic', 'video.publish', 'video.upload'],
    envVars: ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET'],
    notes: 'Pibliye foto ak videyo dirèkteman sou kont TikTok ou depi INFLU.',
  },
  youtube: {
    id: 'youtube',
    name: 'YouTube',
    maxChars: 5000,
    supportsImages: false,
    supportsVideo: true,
    supportsLive: true,
    supportsTextOnly: false,
    accentHex: '#EF4444',
    oauthAuthorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    developerPortalUrl: 'https://console.cloud.google.com/apis/credentials',
    apiDocsUrl: 'https://developers.google.com/youtube/v3',
    scopes: ['https://www.googleapis.com/auth/youtube.upload', 'https://www.googleapis.com/auth/youtube'],
    envVars: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
    notes: 'Sipòte Shorts, videyo long, ak difizyon Live an dirèk sou chèn YouTube ou.',
  },
  facebook: {
    id: 'facebook',
    name: 'Facebook',
    maxChars: 63206,
    supportsImages: true,
    supportsVideo: true,
    supportsLive: true,
    supportsTextOnly: true,
    accentHex: '#3B82F6',
    oauthAuthorizeUrl: 'https://www.facebook.com/v27.0/dialog/oauth',
    developerPortalUrl: 'https://developers.facebook.com/apps/',
    apiDocsUrl: 'https://developers.facebook.com/docs/graph-api',
    scopes: ['pages_show_list', 'pages_manage_posts', 'pages_read_engagement', 'publish_video'],
    envVars: ['FACEBOOK_APP_ID', 'FACEBOOK_APP_SECRET'],
    notes: 'Pibliye tèks, lyen, foto, videyo ak Live an dirèk sou Paj Facebook ou yo.',
  },
  x: {
    id: 'x',
    name: 'X (Twitter)',
    maxChars: 280,
    supportsImages: true,
    supportsVideo: true,
    supportsLive: false,
    supportsTextOnly: true,
    accentHex: '#94A3B8',
    oauthAuthorizeUrl: 'https://twitter.com/i/oauth2/authorize',
    developerPortalUrl: 'https://developer.x.com/en/portal/dashboard',
    apiDocsUrl: 'https://developer.x.com/en/docs/x-api',
    scopes: ['tweet.read', 'tweet.write', 'users.read', 'offline.access'],
    envVars: ['X_CLIENT_ID', 'X_CLIENT_SECRET'],
    notes: 'Limit 280 karaktè pou chak piblikasyon estanda sou X (Twitter).',
  },
  linkedin: {
    id: 'linkedin',
    name: 'LinkedIn',
    maxChars: 3000,
    supportsImages: true,
    supportsVideo: true,
    supportsLive: false,
    supportsTextOnly: true,
    accentHex: '#0A66C2',
    oauthAuthorizeUrl: 'https://www.linkedin.com/oauth/v2/authorization',
    developerPortalUrl: 'https://www.linkedin.com/developers/apps',
    apiDocsUrl: 'https://learn.microsoft.com/en-us/linkedin/marketing/',
    scopes: ['w_member_social', 'openid', 'profile'],
    envVars: ['LINKEDIN_CLIENT_ID', 'LINKEDIN_CLIENT_SECRET'],
    notes: 'Pibliye konteni pwofesyonèl dirèkteman sou pwofil oswa paj LinkedIn ou.',
  },
  twitch: {
    id: 'twitch',
    name: 'Twitch',
    maxChars: 500,
    supportsImages: false,
    supportsVideo: false,
    supportsLive: true,
    supportsTextOnly: false,
    accentHex: '#9146FF',
    oauthAuthorizeUrl: 'https://id.twitch.tv/oauth2/authorize',
    developerPortalUrl: 'https://dev.twitch.tv/console/apps',
    apiDocsUrl: 'https://dev.twitch.tv/docs/api/',
    scopes: ['channel:manage:broadcast', 'chat:read', 'chat:edit'],
    envVars: ['TWITCH_CLIENT_ID', 'TWITCH_CLIENT_SECRET'],
    notes: 'Difizyon Live an dirèk ak jesyon chat Twitch an tan reyèl.',
  },
  pinterest: {
    id: 'pinterest',
    name: 'Pinterest',
    maxChars: 500,
    supportsImages: true,
    supportsVideo: true,
    supportsLive: false,
    supportsTextOnly: false,
    accentHex: '#E60023',
    oauthAuthorizeUrl: 'https://www.pinterest.com/oauth/',
    developerPortalUrl: 'https://developers.pinterest.com/apps/',
    apiDocsUrl: 'https://developers.pinterest.com/docs/api/v5/',
    scopes: ['user_accounts:read', 'boards:read', 'boards:write', 'pins:read', 'pins:write'],
    envVars: ['PINTEREST_CLIENT_ID', 'PINTEREST_CLIENT_SECRET'],
    notes: 'Kreye ak pibliye Épingles (Pins) foto ak videyo dirèkteman sou tablo Pinterest ou yo depi INFLU.',
  },
};

export const ALL_PLATFORMS: BuiltinPlatform[] = [
  'instagram',
  'tiktok',
  'youtube',
  'facebook',
  'x',
  'linkedin',
  'twitch',
  'pinterest',
];

export interface PaymentConfig {
  moncashNumber: string;
  natcashNumber: string;
  beneficiaryName: string;
  moncashMode: 'live' | 'sandbox';
  moncashApiConfigured: boolean;
  tranzakMode: 'live' | 'sandbox';
  tranzakCurrency: 'HTG' | 'USD';
  tranzakApiConfigured: boolean;
  tranzakWebhookConfigured: boolean;
}

export interface PlanPaymentRecord {
  id: string;
  userId: string;
  userEmail?: string;
  userName?: string;
  planId: Exclude<SubscriptionPlanId, 'none'>;
  amountHtg: number;
  paymentMethod: string;
  referenceCode: string;
  payerPhone?: string;
  orderId?: string;
  transactionId?: string;
  provider?: 'moncash_api' | 'tranzak_api' | 'manual' | 'sandbox';
  status: 'active' | 'pending' | 'rejected';
  createdAt: string;
  reviewedAt: string | null;
}

export interface AdminAuditLogItem {
  id: string;
  adminEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  detail: string;
  createdAt: string;
}

export type NotificationSeverity = 'info' | 'success' | 'warning' | 'promo';
export type NotificationAudience = 'all' | 'pro_1000' | 'starter_500' | 'user';

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  severity: NotificationSeverity;
  targetAudience: NotificationAudience;
  targetEmail?: string;
  createdBy: string;
  createdAt: string;
  isRead?: boolean;
}

export type SupportTicketStatus = 'open' | 'answered' | 'resolved';
export type SupportTicketCategory = 'general' | 'oauth' | 'payments' | 'live' | 'bug' | 'vip';

export interface SupportTicket {
  id: string;
  userId: string;
  userEmail?: string;
  userName?: string;
  subject: string;
  category: SupportTicketCategory;
  message: string;
  status: SupportTicketStatus;
  adminReply: string;
  repliedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface MasterAppControls {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  registrationsEnabled: boolean;
  aiCoachEnabled: boolean;
  liveStreamingEnabled: boolean;
  autoPromoteGlobalEnabled: boolean;
}

export interface AiCoachMessage {
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
}

export interface AdminOverviewData {
  stats: {
    totalUsers: number;
    totalPosts: number;
    publishedPosts: number;
    connectedAccountsCount: number;
    liveStreamsCount: number;
    activeStarterCount: number;
    activeProCount: number;
    monthlyRevenueHtg: number;
    pendingPaymentsCount: number;
    promotionsCount: number;
    customNetworksCount: number;
    openSupportTicketsCount?: number;
    notificationsCount?: number;
    influNetworkPostsCount?: number;
    influSubscribersCount?: number;
    influRevenueHtg?: number;
  };
  users: Array<{
    id: string;
    email: string;
    role: UserRole;
    isVip: boolean;
    canPublishToInflu: boolean;
    influAdmissionStatus: InfluAdmissionStatus;
    influAdmissionNote?: string;
    displayName: string;
    handle: string;
    authProvider: string;
    subscriptionPlan: SubscriptionPlanId;
    subscriptionStatus: SubscriptionStatus;
    accountStatus: 'active' | 'suspended';
    connectedCount: number;
    postsCount: number;
    createdAt: string;
  }>;
  recentPosts: Array<{
    id: string;
    userId: string;
    userEmail: string;
    displayName: string;
    format: PostFormat;
    contentCategory: string;
    autoPromoted: boolean;
    title: string;
    content: string;
    status: PostStatus;
    platformsCount: number;
    createdAt: string;
  }>;
  payments: PlanPaymentRecord[];
  paymentConfig?: PaymentConfig;
  liveSessions: Array<{
    id: string;
    userId: string;
    userEmail: string;
    displayName: string;
    title: string;
    platforms: SocialPlatform[];
    status: string;
    peakViewers: number;
    startedAt: string | null;
  }>;
  promotions: PromotionCampaignRecord[];
  customNetworks: CustomNetworkDefinition[];
  notifications: AppNotification[];
  supportTickets: SupportTicket[];
  masterControls: MasterAppControls;
  auditLogs: AdminAuditLogItem[];
  disabledPlatforms: SocialPlatform[];
  envReadiness: Record<string, boolean>;
  metaConfigId?: string;
  tiktokVerificationFiles?: Array<{ filename: string; content: string }>;
  domainVerification?: {
    google: string;
    pinterest: string;
    facebook: string;
    bing: string;
  };
  influMonetization?: InfluMonetizationSummary;
  appUrl?: string;
}

export interface EmailDiscoveryItem {
  platform: SocialPlatform;
  connected: boolean;
  mode: 'live_api' | 'sandbox';
  status: 'linked_live' | 'linked_sandbox' | 'oauth_ready' | 'needs_setup';
  accountHandle: string;
  accountName: string;
  profileUrl: string;
  oauthUrl: string | null;
  detail: string;
}

export interface EmailDiscoveryResult {
  email: string;
  discoveredLiveCount: number;
  accounts: ConnectedAccount[];
  items: EmailDiscoveryItem[];
}

export interface FacebookEncoderSettingsParams {
  videoType: 'live';
  inputVideoWidth: number;
  inputVideoHeight: number;
  inputVideoFramerate: number;
  inputVideoBitrate: number;
  inputAudioChannels: number;
  inputAudioSamplerate: number;
  capStreamingProtocols: 'rtmps';
  capVideoCodecs: 'h264';
  capAudioCodecs: 'aac';
}

export interface FacebookEncoderSettingsResult {
  source: 'facebook_graph_api' | 'facebook_spec_validator';
  graphApiVersion: string;
  endpointUrl: string;
  requestParams: Record<string, string | number>;
  recommendedSettings: {
    protocol: string;
    videoCodec: string;
    audioCodec: string;
    width: number;
    height: number;
    framerate: number;
    videoBitrateKbps: number;
    keyframeIntervalSec: number;
    audioBitrateKbps: number;
    audioSampleRateHz: number;
    audioChannels: number;
  };
  rawResponse: any;
  warnings: string[];
}

export type FacebookLiveStatus = 'LIVE_NOW' | 'PREVIEW' | 'LIVE' | 'VOD';

export interface FacebookLiveVideo {
  id: string;
  userId: string;
  targetType: 'page' | 'user';
  targetId: string;
  targetName: string;
  title: string;
  description: string;
  status: FacebookLiveStatus;
  streamUrl: string;
  secureStreamUrl: string;
  inbandGoLive: boolean;
  mode: 'live_api' | 'sandbox';
  permalinkUrl: string;
  createdAt: string;
  endedAt: string | null;
}

export interface FacebookIngestStream {
  id: string;
  stream_id: string;
  stream_url: string;
  secure_stream_url: string;
  is_master: boolean;
  stream_health: {
    video_bitrate: number;
    video_framerate: number;
    video_gop_size: number;
    video_height: number;
    video_width: number;
    audio_bitrate: number;
  };
}

export interface FacebookBroadcastErrorItem {
  error_code: number;
  error_type: string;
  error_message: string;
  creation_time: string;
}
