import {
  AdCampaignRequest,
  AdPlacement,
  AdRequestStatus,
  AdminOverviewData,
  AiCoachMessage,
  AiCoachSource,
  AppNotification,
  ChristmasPromoConfig,
  ConnectedAccount,
  ContentMonetizationTxType,
  ContentTransactionRecord,
  CreditPricingConfig,
  CreditTransactionRecord,
  CreatorWalletSummary,
  CreatorWithdrawalRecord,
  CustomDomainConfig,
  CustomNetworkDefinition,
  EmailDiscoveryResult,
  EngagementSyncResponse,
  FacebookBroadcastErrorItem,
  FacebookEncoderSettingsParams,
  FacebookEncoderSettingsResult,
  FacebookIngestStream,
  FacebookLiveStatus,
  FacebookLiveVideo,
  FacebookPageInfo,
  InfluAbuseReport,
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
  KryptinfluLedgerEntry,
  KryptinfluWalletSummary,
  LiveChatMessageItem,
  LiveStreamSession,
  MasterAppControls,
  NotificationAudience,
  NotificationSeverity,
  PaymentConfig,
  PlanDefinition,
  PlanPaymentRecord,
  PostContentCategory,
  PostFormat,
  PostRecord,
  PromotionCampaignRecord,
  RemoteDeleteResponse,
  SerpResearchEngine,
  SerpResearchResponse,
  SocialPlatform,
  SubscriptionPlanId,
  SubscriptionStatus,
  SupportTicket,
  SupportTicketCategory,
  SupportTicketStatus,
  UserProfile,
} from '../types';
import { signOutFirebaseGoogle } from './firebaseGoogleAuth';

let inMemoryToken: string | null = null;

export function setSessionToken(token: string | null): void {
  inMemoryToken = token;
}

export function getSessionToken(): string | null {
  return inMemoryToken;
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers || {});
  if (!headers.has('Content-Type') && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const res = await fetch(path, { ...init, headers, credentials: 'include' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err: any = new Error(data?.error || `Request failed (${res.status})`);
    if (data?.code) err.code = data.code;
    if (typeof data?.requiredCredits === 'number') err.requiredCredits = data.requiredCredits;
    if (typeof data?.balanceCredits === 'number') err.balanceCredits = data.balanceCredits;
    if (data?.pricing) err.pricing = data.pricing;
    throw err;
  }
  return data as T;
}

export interface HealthInfo {
  ok: boolean;
  appUrl: string;
  canonicalDomainUrl?: string;
  domainConfig?: CustomDomainConfig;
  envReadiness: Record<SocialPlatform, boolean>;
  googleAuthConfigured: boolean;
  masterControls?: MasterAppControls;
}

export interface PublishResultItem {
  platform: SocialPlatform;
  status: 'published' | 'failed';
  externalPostId?: string;
  externalUrl?: string;
  channelUrl?: string;
  detail: string;
  mode: 'live_api' | 'sandbox';
}

export const api = {
  getHealth: () => apiFetch<HealthInfo>('/api/health'),

  getSession: async () => {
    const data = await apiFetch<{
      authenticated: boolean;
      token?: string;
      user?: UserProfile;
      masterControls?: MasterAppControls;
    }>('/api/auth/session');
    if (data.authenticated && data.token) {
      setSessionToken(data.token);
    }
    return data;
  },

  demoLogin: async () => {
    const data = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/demo', {
      method: 'POST',
    });
    setSessionToken(data.token);
    return data;
  },

  register: async (payload: {
    email: string;
    password: string;
    displayName: string;
    preferredLanguage?: string;
  }) => {
    const data = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setSessionToken(data.token);
    return data;
  },

  login: async (payload: { email: string; password: string }) => {
    const data = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setSessionToken(data.token);
    return data;
  },

  logout: async () => {
    await apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
    setSessionToken(null);
    await signOutFirebaseGoogle().catch(() => {});
  },

  firebaseGoogleLogin: async (accessToken: string, idToken?: string) => {
    const headers: Record<string, string> = {};
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }
    const data = await apiFetch<{ token: string; user: UserProfile; isNewUser?: boolean }>(
      '/api/auth/google/firebase',
      {
        method: 'POST',
        headers,
        body: JSON.stringify({ accessToken, idToken }),
      }
    );
    setSessionToken(data.token);
    return data;
  },

  getGoogleAuthUrl: () =>
    apiFetch<{ configured: boolean; firebaseConfigured?: boolean; redirectUri: string; url: string | null }>(
      '/api/auth/google/url'
    ),

  updateProfile: (payload: {
    displayName: string;
    handle: string;
    bio: string;
    category?: string;
    website?: string;
    location?: string;
    preferredLanguage?: string;
    avatarUrl?: string;
  }) =>
    apiFetch<{ user: UserProfile }>('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  uploadImage: (dataUrl: string) =>
    apiFetch<{ url: string }>('/api/uploads/image', {
      method: 'POST',
      body: JSON.stringify({ dataUrl }),
    }),

  getBillingPlans: () =>
    apiFetch<{
      plans: PlanDefinition[];
      currentPlan: SubscriptionPlanId;
      subscriptionStatus: SubscriptionStatus;
      subscriptionExpiresAt: string | null;
      allowedPlatforms: SocialPlatform[];
      payments: PlanPaymentRecord[];
      paymentConfig?: PaymentConfig;
      christmasConfig?: ChristmasPromoConfig;
    }>('/api/billing/plans'),

  getChristmasStatus: () =>
    apiFetch<{
      config: ChristmasPromoConfig;
      apkShareCount: number;
      hasChristmasPlan: boolean;
      referralCode?: string;
      shareUrl?: string;
      canonicalDomainUrl?: string;
      creditsBalance?: number;
      shareCreditAmount?: number;
      user?: UserProfile;
    }>('/api/christmas/status'),

  createChristmasShareIntent: (payload?: {
    channel?: string;
    challengeId?: string;
  }) =>
    apiFetch<{
      ok: boolean;
      challengeId: string;
      referralCode: string;
      createdAt: string;
      shareUrl: string;
      whatsappUrl: string;
      facebookUrl: string;
      telegramUrl: string;
    }>('/api/christmas/share-intent', {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    }),

  unlockChristmasPlan: (payload: {
    channel: string;
    challengeId: string;
    awayMs?: number;
    nativeConfirmed?: boolean;
  }) =>
    apiFetch<{
      ok: boolean;
      user: UserProfile;
      allowedPlatforms: SocialPlatform[];
      config: ChristmasPromoConfig;
      creditsAwarded?: number;
      creditsBalance?: number;
    }>('/api/billing/christmas/unlock', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  claimAppShareCredit: (payload: {
    channel: string;
    challengeId: string;
    awayMs?: number;
    nativeConfirmed?: boolean;
  }) =>
    apiFetch<{
      ok: boolean;
      awarded: boolean;
      creditsAwarded: number;
      creditsBalance: number;
      user: UserProfile;
      message: string;
    }>('/api/credits/share-reward', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getActiveAds: (placement?: AdPlacement['placement']) =>
    apiFetch<{ ads: AdPlacement[] }>(
      `/api/ads?placement=${encodeURIComponent(placement || 'all')}`
    ),

  trackAdClick: (adId: string) =>
    apiFetch<{ ok: boolean; ad: AdPlacement; targetUrl: string }>(
      `/api/ads/${encodeURIComponent(adId)}/click`,
      { method: 'POST' }
    ),

  subscribePlan: (payload: {
    planId: Exclude<SubscriptionPlanId, 'none'>;
    paymentMethod: string;
    referenceCode?: string;
    payerPhone?: string;
    manualApproval?: boolean;
  }) =>
    apiFetch<{
      user: UserProfile;
      payment: PlanPaymentRecord;
      allowedPlatforms: SocialPlatform[];
    }>('/api/billing/subscribe', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createMonCashCheckout: (planId: Exclude<SubscriptionPlanId, 'none'>) =>
    apiFetch<{
      orderId: string;
      redirectUrl: string;
      payment: PlanPaymentRecord;
    }>('/api/payments/moncash/create', {
      method: 'POST',
      body: JSON.stringify({ planId }),
    }),

  verifyMonCashPayment: (payload: { orderId?: string; transactionId?: string }) =>
    apiFetch<{
      ok: boolean;
      user: UserProfile;
      payment: PlanPaymentRecord;
      allowedPlatforms: SocialPlatform[];
    }>('/api/payments/moncash/verify', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createTranzakCheckout: (planId: Exclude<SubscriptionPlanId, 'none'>) =>
    apiFetch<{
      orderId: string;
      requestId: string;
      redirectUrl: string;
      amount: number;
      currencyCode: 'HTG' | 'USD';
      payment: PlanPaymentRecord;
    }>('/api/payments/tranzak/create', {
      method: 'POST',
      body: JSON.stringify({ planId }),
    }),

  verifyTranzakPayment: (payload: { orderId?: string; requestId?: string }) =>
    apiFetch<{
      ok: boolean;
      user: UserProfile;
      payment: PlanPaymentRecord;
      allowedPlatforms: SocialPlatform[];
    }>('/api/payments/tranzak/verify', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getNetworks: () =>
    apiFetch<{
      customNetworks: CustomNetworkDefinition[];
      disabledPlatforms: SocialPlatform[];
    }>('/api/networks'),

  getPromotions: () =>
    apiFetch<{ promotions: PromotionCampaignRecord[] }>('/api/promotions'),

  promoteTarget: (payload: { targetType: 'post' | 'live'; targetId: string }) =>
    apiFetch<{ campaign: PromotionCampaignRecord; creditsBalance?: number }>('/api/promotions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getAccounts: () =>
    apiFetch<{
      accounts: ConnectedAccount[];
      envReadiness: Record<string, boolean>;
      allowedPlatforms?: SocialPlatform[];
      disabledPlatforms?: SocialPlatform[];
      customNetworks?: CustomNetworkDefinition[];
      appUrl: string;
    }>('/api/accounts'),

  getSocialOAuthUrl: (platform: SocialPlatform) =>
    apiFetch<{
      configured: boolean;
      platform: SocialPlatform;
      redirectUri: string;
      authorizeEndpoint: string;
      scopes: string[];
      metaConfigId?: string | null;
      url: string | null;
    }>(`/api/accounts/${platform}/oauth/url`),

  discoverAccountsByEmail: (email?: string) =>
    apiFetch<EmailDiscoveryResult>('/api/accounts/discover-by-email', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  connectAccountSandbox: (
    platform: SocialPlatform,
    payload: { accountHandle: string; accountName: string; followersCount?: number }
  ) =>
    apiFetch<{ account: ConnectedAccount }>(`/api/accounts/${platform}/connect`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  saveNetworkProfile: (
    platform: SocialPlatform,
    payload: {
      accountHandle: string;
      accountName: string;
      profileUrl: string;
      networkBio: string;
      followersCount: number;
      externalAccountId?: string;
      accessToken?: string;
      bridgeEnabled: boolean;
      connected: boolean;
    }
  ) =>
    apiFetch<{ account: ConnectedAccount }>(`/api/accounts/${platform}/profile`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  connectAllAccounts: () =>
    apiFetch<{ accounts: ConnectedAccount[]; allowedPlatforms?: SocialPlatform[] }>(
      '/api/accounts/connect-all',
      {
        method: 'POST',
      }
    ),

  disconnectAccount: (platform: SocialPlatform) =>
    apiFetch<{ account: ConnectedAccount }>(`/api/accounts/${platform}/disconnect`, {
      method: 'POST',
    }),

  verifyInstagramProfessional: () =>
    apiFetch<{
      account: ConnectedAccount;
      isProfessional: boolean;
      accountType: string;
      message: string;
    }>('/api/accounts/instagram/verify-professional', {
      method: 'POST',
    }),

  getFacebookPages: () => apiFetch<{ pages: FacebookPageInfo[] }>('/api/accounts/facebook/pages'),

  getFacebookMeAccountsV27: () =>
    apiFetch<{
      source: 'facebook_graph_api' | 'sandbox';
      endpointUrl: string;
      data: Array<{ id: string; name: string; category: string; fan_count: number; tasks: string[] }>;
      pages: FacebookPageInfo[];
      account: ConnectedAccount | null;
    }>('/api/v27.0/me/accounts'),

  syncFacebookAccountsV27: (accessToken?: string) =>
    apiFetch<{
      source: 'facebook_graph_api' | 'sandbox';
      endpointUrl: string;
      data: Array<{ id: string; name: string; category: string; fan_count: number; tasks: string[] }>;
      pages: FacebookPageInfo[];
      account: ConnectedAccount | null;
    }>('/api/accounts/facebook/pages/sync', {
      method: 'POST',
      body: JSON.stringify(accessToken ? { accessToken } : {}),
    }),

  resolvePageInstagramBusinessV27: (pageId: string, pageAccessToken?: string) =>
    apiFetch<{
      source: 'facebook_graph_api' | 'sandbox';
      endpointUrl: string;
      id: string;
      instagram_business_account: {
        id: string;
        username: string;
        name: string;
        followers_count: number;
      };
      instagramAccount: ConnectedAccount | null;
      pages: FacebookPageInfo[];
    }>(`/api/accounts/facebook/pages/${encodeURIComponent(pageId)}/instagram-business`, {
      method: 'POST',
      body: JSON.stringify(pageAccessToken ? { pageAccessToken } : {}),
    }),

  selectFacebookPage: (pageId: string) =>
    apiFetch<{ account: ConnectedAccount; pages: FacebookPageInfo[] }>(
      '/api/accounts/facebook/pages/select',
      {
        method: 'POST',
        body: JSON.stringify({ pageId }),
      }
    ),

  // Detached Super Admin API
  getAdminBootstrapStatus: () =>
    apiFetch<{ superAdminEmail: string; claimed: boolean; hasEnvPasscode: boolean }>(
      '/api/admin/bootstrap-status'
    ),

  claimAdmin: async (payload: { email: string; password: string }) => {
    const data = await apiFetch<{ token: string; user: UserProfile }>('/api/admin/claim', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setSessionToken(data.token);
    return data;
  },

  loginAdmin: async (payload: { email: string; password: string }) => {
    const data = await apiFetch<{ token: string; user: UserProfile }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setSessionToken(data.token);
    return data;
  },

  getAdminOverview: () => apiFetch<AdminOverviewData>('/api/admin/overview'),

  updateAdminConfig: (payload: { metaConfigId: string }) =>
    apiFetch<{ ok: boolean; metaConfigId: string }>('/api/admin/config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  saveTikTokVerificationFile: (payload: { filename: string; content: string }) =>
    apiFetch<{ ok: boolean; files: Array<{ filename: string; content: string }> }>(
      '/api/admin/tiktok-verification',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  deleteTikTokVerificationFile: (filename: string) =>
    apiFetch<{ ok: boolean; files: Array<{ filename: string; content: string }> }>(
      `/api/admin/tiktok-verification/${encodeURIComponent(filename)}`,
      {
        method: 'DELETE',
      }
    ),

  updateDomainVerification: (payload: {
    google?: string;
    pinterest?: string;
    facebook?: string;
    bing?: string;
  }) =>
    apiFetch<{
      ok: boolean;
      domainVerification: { google: string; pinterest: string; facebook: string; bing: string };
    }>('/api/admin/domain-verification', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  updateAdminDomainConfig: (payload: Partial<CustomDomainConfig>) =>
    apiFetch<{
      ok: boolean;
      domainConfig: CustomDomainConfig;
    }>('/api/admin/domain-config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  createAdminAccount: (payload: { email: string; displayName?: string; password?: string }) =>
    apiFetch<{ user: UserProfile }>('/api/admin/admins', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAdminUserPlan: (
    userId: string,
    payload: { subscriptionPlan: SubscriptionPlanId; subscriptionStatus?: SubscriptionStatus }
  ) =>
    apiFetch<{ user: UserProfile }>(`/api/admin/users/${encodeURIComponent(userId)}/plan`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  toggleAdminUserVip: (userId: string, isVip: boolean) =>
    apiFetch<{ user: UserProfile }>(`/api/admin/users/${encodeURIComponent(userId)}/vip`, {
      method: 'PUT',
      body: JSON.stringify({ isVip }),
    }),

  updateAdminUserStatus: (
    userId: string,
    payload: { accountStatus: 'active' | 'suspended'; role?: 'creator' | 'admin' | 'super_admin' }
  ) =>
    apiFetch<{ user: UserProfile }>(`/api/admin/users/${encodeURIComponent(userId)}/status`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteAdminUser: (userId: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/users/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
    }),

  reviewAdminPayment: (paymentId: string, decision: 'approve' | 'reject') =>
    apiFetch<{ ok: boolean; status: string }>(
      `/api/admin/payments/${encodeURIComponent(paymentId)}/review`,
      {
        method: 'POST',
        body: JSON.stringify({ decision }),
      }
    ),

  updateAdminPaymentConfig: (payload: {
    moncashNumber: string;
    natcashNumber: string;
    beneficiaryName: string;
    moncashMode: 'live' | 'sandbox';
    tranzakMode: 'live' | 'sandbox';
    tranzakCurrency: 'HTG' | 'USD';
  }) =>
    apiFetch<{ ok: boolean; paymentConfig: PaymentConfig }>('/api/admin/payment-config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  testAdminMonCashConnection: () =>
    apiFetch<{ ok: boolean; mode: string; message: string }>('/api/admin/payments/moncash/test', {
      method: 'POST',
    }),

  verifyAdminMonCashPayment: (paymentId: string, transactionId?: string) =>
    apiFetch<{ ok: boolean; transactionId: string; amount: number }>(
      `/api/admin/payments/${encodeURIComponent(paymentId)}/verify-moncash`,
      {
        method: 'POST',
        body: JSON.stringify(transactionId ? { transactionId } : {}),
      }
    ),

  testAdminTranzakConnection: () =>
    apiFetch<{ ok: boolean; mode: string; currency: string; message: string }>(
      '/api/admin/payments/tranzak/test',
      {
        method: 'POST',
      }
    ),

  verifyAdminTranzakPayment: (paymentId: string, requestId?: string) =>
    apiFetch<{ ok: boolean; requestId: string; amount: number; currencyCode: string }>(
      `/api/admin/payments/${encodeURIComponent(paymentId)}/verify-tranzak`,
      {
        method: 'POST',
        body: JSON.stringify(requestId ? { requestId } : {}),
      }
    ),

  stopAdminLiveStream: (streamId: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/live/${encodeURIComponent(streamId)}/stop`, {
      method: 'POST',
    }),

  updateAdminPlatforms: (disabledPlatforms: SocialPlatform[]) =>
    apiFetch<{ ok: boolean; disabledPlatforms: SocialPlatform[] }>('/api/admin/platforms', {
      method: 'PUT',
      body: JSON.stringify({ disabledPlatforms }),
    }),

  createAdminNetwork: (payload: {
    name: string;
    slug?: string;
    accentHex?: string;
    oauthAuthorizeUrl?: string;
    apiDocsUrl?: string;
    maxChars?: number;
    supportsTextOnly?: boolean;
    supportsImages?: boolean;
    supportsVideo?: boolean;
    supportsLive?: boolean;
  }) =>
    apiFetch<{ network: CustomNetworkDefinition }>('/api/admin/networks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAdminNetwork: (networkId: string, payload: { enabled: boolean }) =>
    apiFetch<{ network: CustomNetworkDefinition }>(
      `/api/admin/networks/${encodeURIComponent(networkId)}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    ),

  deleteAdminNetwork: (networkId: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/networks/${encodeURIComponent(networkId)}`, {
      method: 'DELETE',
    }),

  deleteAdminPost: (postId: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/posts/${postId}`, { method: 'DELETE' }),

  createAdminNotification: (payload: {
    title: string;
    message: string;
    severity: NotificationSeverity;
    targetAudience: NotificationAudience;
    targetEmail?: string;
  }) =>
    apiFetch<{ notification: AppNotification }>('/api/admin/notifications', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteAdminNotification: (notificationId: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/notifications/${encodeURIComponent(notificationId)}`, {
      method: 'DELETE',
    }),

  replyAdminSupportTicket: (
    ticketId: string,
    payload: { adminReply?: string; status?: SupportTicketStatus }
  ) =>
    apiFetch<{ ticket: SupportTicket }>(
      `/api/admin/support/${encodeURIComponent(ticketId)}/reply`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  updateAdminMasterControls: (payload: Partial<MasterAppControls>) =>
    apiFetch<{ ok: boolean; masterControls: MasterAppControls }>('/api/admin/master-controls', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  triggerAdminRecoverySnapshot: () =>
    apiFetch<{
      ok: boolean;
      filename: string;
      sizeBytes: number;
      exportedAt: string;
      platformActivity: any[];
      recoverySummary: any;
    }>('/api/admin/recovery/snapshot', {
      method: 'POST',
    }),

  downloadAdminRecoveryExport: async () => {
    const token = getSessionToken();
    const res = await fetch('/api/admin/recovery/export', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
    });
    if (!res.ok) {
      throw new Error('Pa kapab telechaje fichye backup la.');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `influ-recovery-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  },

  getNotifications: () =>
    apiFetch<{ notifications: AppNotification[]; unreadCount: number }>('/api/notifications'),

  markAllNotificationsRead: () =>
    apiFetch<{ ok: boolean }>('/api/notifications/read-all', { method: 'POST' }),

  markNotificationRead: (notificationId: string) =>
    apiFetch<{ ok: boolean }>(`/api/notifications/${encodeURIComponent(notificationId)}/read`, {
      method: 'POST',
    }),

  getSupportTickets: () => apiFetch<{ tickets: SupportTicket[] }>('/api/support/tickets'),

  createSupportTicket: (payload: {
    subject: string;
    category: SupportTicketCategory;
    message: string;
  }) =>
    apiFetch<{ ticket: SupportTicket }>('/api/support/tickets', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  askAiCoach: (payload: {
    message: string;
    history: AiCoachMessage[];
    useWebResearch?: boolean;
  }) =>
    apiFetch<{ reply: string; sources?: AiCoachSource[]; serpConnected?: boolean }>('/api/ai/coach', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  searchSerpTrends: (payload: { query: string; engine?: SerpResearchEngine }) =>
    apiFetch<SerpResearchResponse>('/api/ai/serp-research', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  generateHashtags: (content: string) =>
    apiFetch<{ hashtags: string[] }>('/api/hashtags', {
      method: 'POST',
      body: JSON.stringify({ content }),
    }),

  uploadMediaFile: async (
    file: File,
    durationSeconds?: number
  ): Promise<{ url: string; attachment: InfluAttachment }> => {
    const qs = new URLSearchParams({
      filename: file.name || 'file',
      mimeType: file.type || 'application/octet-stream',
    });
    if (typeof durationSeconds === 'number' && Number.isFinite(durationSeconds) && durationSeconds >= 0) {
      qs.set('durationSeconds', String(Math.round(durationSeconds)));
    }
    const headers = new Headers();
    headers.set('Content-Type', 'application/octet-stream');
    if (inMemoryToken) {
      headers.set('Authorization', `Bearer ${inMemoryToken}`);
    }
    const res = await fetch(`/api/uploads/media?${qs.toString()}`, {
      method: 'POST',
      headers,
      body: file,
      credentials: 'include',
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || `Erè pandan telechajman fichye (${res.status})`);
    }
    return data as { url: string; attachment: InfluAttachment };
  },

  getPosts: () => apiFetch<{ posts: PostRecord[] }>('/api/posts'),

  createPost: (payload: {
    format: PostFormat;
    contentMode?: string;
    contentCategory?: PostContentCategory;
    autoPromote?: boolean;
    publishToInflu?: boolean;
    title?: string;
    content: string;
    mediaUrls: string[];
    aspectRatio: string;
    thumbnailUrl?: string;
    action: 'publish' | 'schedule' | 'draft';
    scheduledFor?: string | null;
    platforms: SocialPlatform[];
  }) =>
    apiFetch<{
      post: PostRecord;
      results: PublishResultItem[];
      promotionCampaign?: PromotionCampaignRecord | null;
      influNetworkPost?: InfluNetworkPost | null;
      influMagneticUrl?: string;
      publicFeedShareUrls?: {
        facebookFeed: string;
        xFeed: string;
        linkedinFeed: string;
        whatsapp: string;
      };
      creditsBalance?: number;
    }>('/api/posts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  publishExistingPost: (postId: string) =>
    apiFetch<{
      post: PostRecord;
      results: PublishResultItem[];
      influMagneticUrl?: string;
      creditsBalance?: number;
    }>(`/api/posts/${postId}/publish-now`, { method: 'POST' }),

  syncAllPostsEngagement: () =>
    apiFetch<EngagementSyncResponse>('/api/posts/sync-engagement', { method: 'POST' }),

  syncPostEngagement: (postId: string) =>
    apiFetch<EngagementSyncResponse>(`/api/posts/${encodeURIComponent(postId)}/sync-engagement`, {
      method: 'POST',
    }),

  remoteDeletePost: (postId: string, deleteLocal = true) =>
    apiFetch<RemoteDeleteResponse>(`/api/posts/${encodeURIComponent(postId)}/remote-delete`, {
      method: 'POST',
      body: JSON.stringify({ deleteLocal }),
    }),

  deletePost: (postId: string) =>
    apiFetch<{ ok: boolean }>(`/api/posts/${postId}`, { method: 'DELETE' }),

  getLiveSession: () => apiFetch<{ liveSession: LiveStreamSession }>('/api/live'),

  rotateLiveKey: () =>
    apiFetch<{ streamKeyRaw: string; streamKeyMasked: string }>('/api/live/rotate-key', {
      method: 'POST',
    }),

  revealLiveKey: () => apiFetch<{ streamKeyRaw: string }>('/api/live/reveal-key', { method: 'POST' }),

  startLive: (payload: {
    title: string;
    platforms: SocialPlatform[];
    autoPromote?: boolean;
    publishToInflu?: boolean;
  }) =>
    apiFetch<{
      liveSession: LiveStreamSession;
      broadcastResults: any[];
      promotionCampaign?: PromotionCampaignRecord | null;
      influNetworkPost?: InfluNetworkPost | null;
      influMagneticUrl?: string;
      creditsBalance?: number;
    }>('/api/live/start', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  stopLive: (peakViewers: number) =>
    apiFetch<{ liveSession: LiveStreamSession }>('/api/live/stop', {
      method: 'POST',
      body: JSON.stringify({ peakViewers }),
    }),

  getLiveChat: (params?: { liveStreamId?: string; facebookLiveVideoId?: string }) => {
    const qs = new URLSearchParams();
    if (params?.liveStreamId) qs.set('liveStreamId', params.liveStreamId);
    if (params?.facebookLiveVideoId) qs.set('facebookLiveVideoId', params.facebookLiveVideoId);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiFetch<{
      liveStreamId: string;
      activeViewers: number;
      messages: LiveChatMessageItem[];
    }>(`/api/live/chat${suffix}`);
  },

  sendLiveChatMessage: (payload: {
    liveStreamId?: string;
    message: string;
    platform?: string;
  }) =>
    apiFetch<{ ok: boolean; message: LiveChatMessageItem }>('/api/live/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getFacebookEncoderSettings: (params: FacebookEncoderSettingsParams) => {
    const qs = new URLSearchParams({
      video_type: params.videoType,
      input_video_width: String(params.inputVideoWidth),
      input_video_height: String(params.inputVideoHeight),
      input_video_framerate: String(params.inputVideoFramerate),
      input_video_bitrate: String(params.inputVideoBitrate),
      input_audio_channels: String(params.inputAudioChannels),
      input_audio_samplerate: String(params.inputAudioSamplerate),
      cap_streaming_protocols: params.capStreamingProtocols,
      cap_video_codecs: params.capVideoCodecs,
      cap_audio_codecs: params.capAudioCodecs,
    });
    return apiFetch<FacebookEncoderSettingsResult>(
      `/api/live/facebook/encoder-settings?${qs.toString()}`
    );
  },

  getFacebookBroadcasts: () =>
    apiFetch<{ broadcasts: FacebookLiveVideo[] }>('/api/live/facebook/broadcasts'),

  createFacebookBroadcast: (payload: {
    targetType: 'page' | 'user';
    title: string;
    description: string;
    status: Extract<FacebookLiveStatus, 'LIVE_NOW' | 'PREVIEW'>;
    inbandGoLive?: boolean;
  }) =>
    apiFetch<{ broadcast: FacebookLiveVideo; endpointUrl: string; graphApiVersion: string }>(
      '/api/live/facebook/broadcasts',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  createFacebookMeLiveVideo: (payload?: {
    title?: string;
    description?: string;
    status?: Extract<FacebookLiveStatus, 'LIVE_NOW' | 'PREVIEW'>;
    inbandGoLive?: boolean;
  }) => {
    const status = payload?.status || 'LIVE_NOW';
    return apiFetch<{ broadcast: FacebookLiveVideo; endpointUrl: string; graphApiVersion: string }>(
      `/api/v27.0/me/live_videos?status=${encodeURIComponent(status)}`,
      {
        method: 'POST',
        body: JSON.stringify(payload || { status }),
      }
    );
  },

  enableFacebookInbandGoLive: (liveVideoId: string) =>
    apiFetch<{ broadcast: FacebookLiveVideo; endpointUrl: string }>(
      `/api/live/facebook/broadcasts/${encodeURIComponent(liveVideoId)}/inband-go-live`,
      { method: 'POST' }
    ),

  promoteFacebookBroadcastLive: (liveVideoId: string) =>
    apiFetch<{ broadcast: FacebookLiveVideo; endpointUrl: string }>(
      `/api/live/facebook/broadcasts/${encodeURIComponent(liveVideoId)}/go-live`,
      { method: 'POST' }
    ),

  getFacebookStreamData: (liveVideoId: string) =>
    apiFetch<{
      id: string;
      ingest_streams: FacebookIngestStream[];
      endpointUrl: string;
      source: string;
    }>(`/api/live/facebook/broadcasts/${encodeURIComponent(liveVideoId)}/stream-data`),

  getFacebookBroadcastErrors: (liveVideoId: string) =>
    apiFetch<{
      id: string;
      errors: { data: FacebookBroadcastErrorItem[] };
      endpointUrl: string;
      source: string;
    }>(`/api/live/facebook/broadcasts/${encodeURIComponent(liveVideoId)}/errors`),

  endFacebookBroadcast: (liveVideoId: string) =>
    apiFetch<{
      id: string;
      broadcast: FacebookLiveVideo;
      confirmedStatus: { id: string; status: FacebookLiveStatus };
      endEndpoint: string;
      statusEndpoint: string;
    }>(`/api/v27.0/${encodeURIComponent(liveVideoId)}?end_live_video=true`, {
      method: 'POST',
    }),

  deleteFacebookBroadcast: (liveVideoId: string) =>
    apiFetch<{ success: boolean; id: string; deleteEndpoint: string }>(
      `/api/live/facebook/broadcasts/${encodeURIComponent(liveVideoId)}`,
      { method: 'DELETE' }
    ),

  // INFLU Social Network, Public Audience Retention, Admissions & Monetization
  getInfluNetworkFeed: (track = false) =>
    apiFetch<{
      posts: InfluNetworkPost[];
      featuredAdminPost: InfluNetworkPost | null;
      subscriberCount: number;
      uniqueVisitorsCount: number;
      isSubscribed: boolean;
    }>(`/api/influ-network/feed${track ? '?track=1' : ''}`),

  getInfluNetworkPost: (id: string, track = true) =>
    apiFetch<{
      post: InfluNetworkPost;
      comments: InfluNetworkComment[];
      featuredAdminPost: InfluNetworkPost | null;
      subscriberCount: number;
      isSubscribed: boolean;
    }>(`/api/influ-network/posts/${encodeURIComponent(id)}${track ? '' : '?track=0'}`),

  publishToInfluNetwork: (payload: {
    title?: string;
    content: string;
    mediaUrls?: string[];
    attachments?: InfluAttachment[];
    contentType?: InfluContentType;
    category?: PostContentCategory;
    externalSourceUrl?: string;
    priceHtg?: number;
    autoPromote?: boolean;
  }) =>
    apiFetch<{
      post: InfluNetworkPost;
      promotionCampaign?: PromotionCampaignRecord | null;
      creditsBalance?: number;
    }>('/api/influ-network/posts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getPublicPaymentConfig: () =>
    apiFetch<{ paymentConfig: PaymentConfig }>('/api/payments/public-config'),

  checkoutPostMonetization: (
    postId: string,
    payload: {
      txType: ContentMonetizationTxType;
      paymentMethod: 'Tranzak' | 'MonCash' | 'NatCash';
      amountHtg?: number;
      buyerName?: string;
      payerPhone?: string;
      referenceCode?: string;
      note?: string;
    }
  ) =>
    apiFetch<{
      ok: boolean;
      mode: 'redirect' | 'manual_pending';
      provider: 'tranzak_api' | 'moncash_api' | 'manual';
      redirectUrl?: string | null;
      requestId?: string | null;
      orderId?: string | null;
      transaction: ContentTransactionRecord;
    }>(`/api/influ-network/posts/${encodeURIComponent(postId)}/checkout`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  verifyPostMonetizationPayment: (
    postId: string,
    payload: { txId: string; transactionId?: string }
  ) =>
    apiFetch<{
      ok: boolean;
      status: string;
      transaction: ContentTransactionRecord;
      post: InfluNetworkPost | null;
    }>(`/api/influ-network/posts/${encodeURIComponent(postId)}/verify-payment`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getCreatorWallet: () =>
    apiFetch<{ wallet: CreatorWalletSummary }>('/api/creator/wallet'),

  updateCreatorPayoutAccount: (payload: {
    payoutMethod: 'MonCash' | 'NatCash' | 'Tranzak';
    payoutAccount: string;
  }) =>
    apiFetch<{ ok: boolean; wallet: CreatorWalletSummary }>('/api/creator/wallet/payout-account', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  requestCreatorWithdrawal: (payload: {
    amountHtg: number;
    payoutMethod: 'MonCash' | 'NatCash' | 'Tranzak';
    payoutAccount?: string;
  }) =>
    apiFetch<{
      ok: boolean;
      withdrawal: CreatorWithdrawalRecord;
      wallet: CreatorWalletSummary;
    }>('/api/creator/wallet/withdraw', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getCreditPricing: () =>
    apiFetch<{
      pricing: CreditPricingConfig;
      creditsBalance?: number;
      totalCreditsPurchased?: number;
      totalCreditsSpent?: number;
      isExemptSuperAdmin?: boolean;
      creditTransactions?: CreditTransactionRecord[];
    }>('/api/credits/pricing'),

  createCreditCheckout: (payload: {
    packsCount: number;
    paymentMethod: 'Tranzak' | 'MonCash' | 'NatCash';
    payerPhone?: string;
    referenceCode?: string;
    manualTransfer?: boolean;
  }) =>
    apiFetch<{
      ok: boolean;
      mode: 'redirect' | 'manual_pending';
      provider: 'tranzak_api' | 'moncash_api' | 'manual';
      orderId?: string;
      requestId?: string;
      redirectUrl?: string;
      transaction: CreditTransactionRecord;
      message?: string;
    }>('/api/credits/checkout', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  verifyCreditPayment: (payload: {
    txId?: string;
    orderId?: string;
    requestId?: string;
    transactionId?: string;
  }) =>
    apiFetch<{
      ok: boolean;
      transaction?: CreditTransactionRecord;
      wallet: CreatorWalletSummary;
    }>('/api/credits/verify-payment', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAdminCreditPricing: (payload: Partial<CreditPricingConfig>) =>
    apiFetch<{ ok: boolean; pricing: CreditPricingConfig }>('/api/admin/credits-pricing', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  adjustAdminUserCredits: (
    userId: string,
    payload: { mode: 'add' | 'deduct' | 'set'; creditsAmount: number; note?: string }
  ) =>
    apiFetch<{ ok: boolean; balanceAfter: number; transaction: CreditTransactionRecord }>(
      `/api/admin/users/${encodeURIComponent(userId)}/credits`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  reviewAdminCreditTransaction: (txId: string, action: 'approve' | 'reject') =>
    apiFetch<{ ok: boolean; transaction: CreditTransactionRecord }>(
      `/api/admin/credit-transactions/${encodeURIComponent(txId)}/review`,
      {
        method: 'POST',
        body: JSON.stringify({ action }),
      }
    ),

  likeInfluNetworkPost: (id: string) =>
    apiFetch<{ active: boolean; likesCount: number; resharesCount: number }>(
      `/api/influ-network/posts/${encodeURIComponent(id)}/like`,
      { method: 'POST' }
    ),

  reshareInfluNetworkPost: (id: string) =>
    apiFetch<{ active: boolean; likesCount: number; resharesCount: number }>(
      `/api/influ-network/posts/${encodeURIComponent(id)}/reshare`,
      { method: 'POST' }
    ),

  shareInfluNetworkPost: (id: string) =>
    apiFetch<{ sharesCount: number }>(
      `/api/influ-network/posts/${encodeURIComponent(id)}/share`,
      { method: 'POST' }
    ),

  commentInfluNetworkPost: (id: string, payload: { authorName?: string; commentText: string }) =>
    apiFetch<{ comment: InfluNetworkComment }>(
      `/api/influ-network/posts/${encodeURIComponent(id)}/comments`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  followInfluNetwork: (networkPostId?: string) =>
    apiFetch<{ subscribed: boolean; subscriberCount: number }>('/api/influ-network/follow', {
      method: 'POST',
      body: JSON.stringify(networkPostId ? { networkPostId } : {}),
    }),

  requestInfluAdmission: (note?: string) =>
    apiFetch<{ ok: boolean; user: UserProfile }>('/api/influ-network/admission/request', {
      method: 'POST',
      body: JSON.stringify(note ? { note } : {}),
    }),

  getInfluMonetization: () =>
    apiFetch<{ summary: InfluMonetizationSummary; scope: 'all' | 'creator' }>(
      '/api/influ-network/monetization'
    ),

  reviewInfluAdmission: (userId: string, decision: 'approve' | 'reject' | 'revoke') =>
    apiFetch<{ ok: boolean; user: UserProfile }>(
      `/api/admin/influ-network/admissions/${encodeURIComponent(userId)}`,
      {
        method: 'POST',
        body: JSON.stringify({ decision }),
      }
    ),

  updateInfluMonetizationRates: (rates: Partial<InfluMonetizationRates>) =>
    apiFetch<{
      ok: boolean;
      rates: InfluMonetizationRates;
      summary: InfluMonetizationSummary;
    }>('/api/admin/influ-network/monetization-rates', {
      method: 'PUT',
      body: JSON.stringify(rates),
    }),

  getKryptinfluWallet: () =>
    apiFetch<{ wallet: KryptinfluWalletSummary }>('/api/admin/kryptinflu-wallet'),

  claimKryptinfluWallet: (payload?: { amountHtg?: number; note?: string }) =>
    apiFetch<{ ok: boolean; entry: KryptinfluLedgerEntry; wallet: KryptinfluWalletSummary }>(
      '/api/admin/kryptinflu-wallet/claim',
      {
        method: 'POST',
        body: JSON.stringify(payload || {}),
      }
    ),

  withdrawKryptinfluWallet: (payload: {
    amountKri: number;
    payoutMethod: 'Tranzak' | 'MonCash' | 'NatCash' | 'DirectVault';
    payoutAccount?: string;
    note?: string;
  }) =>
    apiFetch<{ ok: boolean; entry: KryptinfluLedgerEntry; wallet: KryptinfluWalletSummary }>(
      '/api/admin/kryptinflu-wallet/withdraw',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  resolveKryptinfluWithdrawal: (entryId: string, action: 'settle' | 'cancel') =>
    apiFetch<{ ok: boolean; entry: KryptinfluLedgerEntry; wallet: KryptinfluWalletSummary }>(
      `/api/admin/kryptinflu-wallet/withdrawals/${encodeURIComponent(entryId)}/resolve`,
      {
        method: 'POST',
        body: JSON.stringify({ action }),
      }
    ),

  reviewAdminContentTransaction: (txId: string, decision: 'approve' | 'reject') =>
    apiFetch<{ ok: boolean; transaction: ContentTransactionRecord }>(
      `/api/admin/content-transactions/${encodeURIComponent(txId)}/review`,
      {
        method: 'POST',
        body: JSON.stringify({ decision }),
      }
    ),

  resolveAdminCreatorWithdrawal: (
    withdrawalId: string,
    payload: { action: 'paid' | 'reject'; payoutReference?: string; adminNote?: string }
  ) =>
    apiFetch<{ ok: boolean; withdrawal: CreatorWithdrawalRecord }>(
      `/api/admin/creator-withdrawals/${encodeURIComponent(withdrawalId)}/resolve`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  updateAdminRealMonetizationSettings: (payload: {
    creatorSharePercent?: number;
    adsensePublisherId?: string;
  }) =>
    apiFetch<{
      ok: boolean;
      creatorSharePercent: number;
      adsensePublisherId: string;
      paymentConfig: PaymentConfig;
    }>('/api/admin/monetization/real-settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getInfluDmThreads: () =>
    apiFetch<{ threads: InfluDmThread[] }>('/api/influ-network/dm/threads'),

  getInfluDmRecipients: () =>
    apiFetch<{ recipients: InfluDmRecipient[] }>('/api/influ-network/dm/recipients'),

  startInfluDmThread: (target: string | { postId?: string; recipientUserId?: string }) => {
    const body = typeof target === 'string' ? { postId: target } : target;
    return apiFetch<{ thread: InfluDmThread }>('/api/influ-network/dm/threads', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  getInfluDmMessages: (threadId: string) =>
    apiFetch<{ thread: InfluDmThread; messages: InfluDmMessage[] }>(
      `/api/influ-network/dm/threads/${encodeURIComponent(threadId)}/messages`
    ),

  sendInfluDmMessage: (threadId: string, body: string) =>
    apiFetch<{ thread: InfluDmThread; message: InfluDmMessage }>(
      `/api/influ-network/dm/threads/${encodeURIComponent(threadId)}/messages`,
      {
        method: 'POST',
        body: JSON.stringify({ body }),
      }
    ),

  blockInfluDmThread: (threadId: string) =>
    apiFetch<{ ok: boolean; thread: InfluDmThread }>(
      `/api/influ-network/dm/threads/${encodeURIComponent(threadId)}/block`,
      { method: 'POST' }
    ),

  unblockInfluDmThread: (threadId: string) =>
    apiFetch<{ ok: boolean; thread: InfluDmThread }>(
      `/api/influ-network/dm/threads/${encodeURIComponent(threadId)}/unblock`,
      { method: 'POST' }
    ),

  reportInfluAbuse: (payload: {
    targetType: 'post' | 'comment' | 'dm_thread' | 'dm_message';
    targetId: string;
    reason: InfluSafetyCategory;
    details?: string;
  }) =>
    apiFetch<{ ok: boolean; report: InfluAbuseReport }>('/api/influ-network/report', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  resolveAdminInfluReport: (reportId: string, status: 'resolved' | 'dismissed') =>
    apiFetch<{ ok: boolean; report: InfluAbuseReport }>(
      `/api/admin/influ-network/reports/${encodeURIComponent(reportId)}/resolve`,
      {
        method: 'POST',
        body: JSON.stringify({ status }),
      }
    ),

  unrestrictAdminInfluUser: (userId: string) =>
    apiFetch<{ ok: boolean }>(
      `/api/admin/influ-network/users/${encodeURIComponent(userId)}/unrestrict`,
      { method: 'POST' }
    ),

  deleteAdminInfluPost: (postId: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/influ-network/posts/${encodeURIComponent(postId)}`, {
      method: 'DELETE',
    }),

  getAdminAds: () => apiFetch<{ ads: AdPlacement[] }>('/api/admin/ads'),

  createAdminAd: (payload: {
    title: string;
    description: string;
    ctaLabel?: string;
    targetUrl: string;
    imageUrl?: string;
    videoUrl?: string;
    sponsorName?: string;
    placement?: AdPlacement['placement'];
    active?: boolean;
  }) =>
    apiFetch<{ ad: AdPlacement }>('/api/admin/ads', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAdminAd: (
    adId: string,
    payload: Partial<
      Pick<AdPlacement, 'title' | 'description' | 'ctaLabel' | 'targetUrl' | 'imageUrl' | 'videoUrl' | 'sponsorName' | 'placement' | 'active'>
    >
  ) =>
    apiFetch<{ ad: AdPlacement }>(`/api/admin/ads/${encodeURIComponent(adId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteAdminAd: (adId: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/ads/${encodeURIComponent(adId)}`, {
      method: 'DELETE',
    }),

  updateChristmasConfig: (payload: Partial<ChristmasPromoConfig>) =>
    apiFetch<{ ok: boolean; config: ChristmasPromoConfig }>('/api/admin/christmas-config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getMyAdRequests: () => apiFetch<{ requests: AdCampaignRequest[] }>('/api/ad-requests/mine'),

  submitAdRequest: (payload: {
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
    acceptedAllTerms: boolean;
    acceptedTermsCount: number;
    signatureName: string;
  }) =>
    apiFetch<{ ok: boolean; request: AdCampaignRequest }>('/api/ad-requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getAdminAdRequests: () => apiFetch<{ requests: AdCampaignRequest[] }>('/api/admin/ad-requests'),

  reviewAdminAdRequest: (
    requestId: string,
    payload: { status: AdRequestStatus; adminNote?: string }
  ) =>
    apiFetch<{ ok: boolean; request: AdCampaignRequest }>(
      `/api/admin/ad-requests/${encodeURIComponent(requestId)}/review`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
};
