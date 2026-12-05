import {
  ALL_PLATFORMS,
  CustomNetworkDefinition,
  PLAN_CATALOG,
  PLATFORM_SPECS,
  PlatformSpec,
  SocialPlatform,
  UserProfile,
} from '../types';

export type ComposerContentMode = 'text_only' | 'photo' | 'video' | 'live';

export const CONTENT_MODE_PLATFORMS: Record<ComposerContentMode, SocialPlatform[]> = {
  text_only: ['facebook', 'x', 'linkedin'],
  photo: ['instagram', 'tiktok', 'facebook', 'x', 'linkedin', 'pinterest'],
  video: ['youtube', 'tiktok', 'instagram', 'facebook', 'x', 'linkedin', 'pinterest'],
  live: ['youtube', 'twitch', 'facebook', 'instagram'],
};

export const CONTENT_MODE_META: Record<
  ComposerContentMode,
  { label: string; description: string }
> = {
  text_only: {
    label: 'Text Only',
    description: 'Facebook, X & LinkedIn (+ rezo tèks custom)',
  },
  photo: {
    label: 'Photo / Image',
    description: 'Instagram, TikTok, Facebook, X, LinkedIn & Pinterest',
  },
  video: {
    label: 'Video',
    description: 'YouTube, TikTok, Instagram, Facebook, X, LinkedIn & Pinterest',
  },
  live: {
    label: 'Go Live',
    description: 'YouTube, Twitch, Facebook & Instagram Live (Plan 2,000 Gdes / VIP)',
  },
};

export function hasFullPlanAccess(user?: UserProfile | null): boolean {
  if (!user) return false;
  if (user.role === 'super_admin' || user.role === 'admin' || user.isVip) {
    return true;
  }
  return user.subscriptionStatus === 'active' && user.subscriptionPlan === 'pro_1000';
}

export function isChristmasPlanActive(user?: UserProfile | null): boolean {
  if (!user) return false;
  return user.subscriptionStatus === 'active' && user.subscriptionPlan === 'christmas_apk';
}

export function canUseLiveAndPromote(user?: UserProfile | null): boolean {
  return hasFullPlanAccess(user);
}

export function canPromoteOnInfluOrFeed(user?: UserProfile | null): boolean {
  return hasFullPlanAccess(user) || isChristmasPlanActive(user);
}

export function getAllAvailablePlatforms(
  customNetworks: CustomNetworkDefinition[] = []
): SocialPlatform[] {
  const customSlugs = customNetworks.filter((n) => n.enabled).map((n) => n.slug);
  return [...ALL_PLATFORMS, ...customSlugs];
}

export function getCompatiblePlatformsForMode(
  mode: ComposerContentMode,
  customNetworks: CustomNetworkDefinition[] = []
): SocialPlatform[] {
  const base = [...CONTENT_MODE_PLATFORMS[mode]];
  for (const net of customNetworks) {
    if (!net.enabled) continue;
    const matches =
      (mode === 'text_only' && net.supportsTextOnly) ||
      (mode === 'photo' && net.supportsImages) ||
      (mode === 'video' && net.supportsVideo) ||
      (mode === 'live' && net.supportsLive);
    if (matches && !base.includes(net.slug)) {
      base.push(net.slug);
    }
  }
  return base;
}

export function getPlatformSpecSafe(
  platform: SocialPlatform,
  customNetworks: CustomNetworkDefinition[] = []
): PlatformSpec {
  if (PLATFORM_SPECS[platform]) {
    return PLATFORM_SPECS[platform];
  }
  const custom = customNetworks.find((n) => n.slug === platform);
  if (custom) {
    return {
      id: custom.slug,
      name: custom.name,
      maxChars: custom.maxChars || 2000,
      supportsImages: custom.supportsImages,
      supportsVideo: custom.supportsVideo,
      supportsLive: custom.supportsLive,
      supportsTextOnly: custom.supportsTextOnly,
      accentHex: custom.accentHex || '#6366F1',
      oauthAuthorizeUrl: custom.oauthAuthorizeUrl || '',
      developerPortalUrl: custom.apiDocsUrl || '',
      apiDocsUrl: custom.apiDocsUrl || '',
      scopes: ['publish'],
      envVars: [],
      notes: 'Custom social network added by Influ Admin.',
    };
  }
  return {
    id: platform,
    name: String(platform).replace(/(^\w|_\w)/g, (m) => m.replace('_', ' ').toUpperCase()),
    maxChars: 2000,
    supportsImages: true,
    supportsVideo: true,
    supportsLive: false,
    supportsTextOnly: true,
    accentHex: '#6366F1',
    oauthAuthorizeUrl: '',
    developerPortalUrl: '',
    apiDocsUrl: '',
    scopes: [],
    envVars: [],
    notes: 'Custom social network.',
  };
}

export function getUserAllowedPlatforms(
  user?: UserProfile | null,
  disabledPlatforms: SocialPlatform[] = [],
  customNetworks: CustomNetworkDefinition[] = []
): SocialPlatform[] {
  const disabled = new Set(disabledPlatforms);
  if (!user) return [];
  if (hasFullPlanAccess(user)) {
    return getAllAvailablePlatforms(customNetworks).filter((p) => !disabled.has(p));
  }
  if (user.subscriptionStatus !== 'active' || user.subscriptionPlan === 'none') {
    return [];
  }
  const planDef = PLAN_CATALOG[user.subscriptionPlan];
  if (!planDef) return [];
  return planDef.allowedPlatforms.filter((p) => !disabled.has(p));
}
