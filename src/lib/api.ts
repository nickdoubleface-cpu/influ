import {
  AdminOverviewData,
  AiCoachMessage,
  AppNotification,
  ConnectedAccount,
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
  PaymentConfig,
  PlanDefinition,
  PlanPaymentRecord,
  PostContentCategory,
  PostFormat,
  PostRecord,
  PromotionCampaignRecord,
  RemoteDeleteResponse,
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
    throw err;
  }
  return data as T;
}

export interface HealthInfo {
  ok: boolean;
  appUrl: string;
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
    }>('/api/billing/plans'),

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
    apiFetch<{ campaign: PromotionCampaignRecord }>('/api/promotions', {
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

  askAiCoach: (payload: { message: string; history: AiCoachMessage[] }) =>
    apiFetch<{ reply: string }>('/api/ai/coach', {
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
    }>('/api/posts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  publishExistingPost: (postId: string) =>
    apiFetch<{ post: PostRecord; results: PublishResultItem[]; influMagneticUrl?: string }>(
      `/api/posts/${postId}/publish-now`,
      { method: 'POST' }
    ),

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
    }>('/api/live/start', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  stopLive: (peakViewers: number) =>
    apiFetch<{ liveSession: LiveStreamSession }>('/api/live/stop', {
      method: 'POST',
      body: JSON.stringify({ peakViewers }),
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
  }) =>
    apiFetch<{ post: InfluNetworkPost }>('/api/influ-network/posts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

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

  deleteAdminInfluPost: (postId: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/influ-network/posts/${encodeURIComponent(postId)}`, {
      method: 'DELETE',
    }),
};
