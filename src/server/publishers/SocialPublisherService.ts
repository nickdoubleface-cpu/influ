import { SocialPlatform } from '../../types.ts';
import {
  FacebookAdapter,
  InstagramAdapter,
  LinkedInAdapter,
  PinterestAdapter,
  TikTokAdapter,
  TwitchAdapter,
  XAdapter,
  YouTubeAdapter,
} from './adapters.ts';
import {
  AccountCredentials,
  EngagementFetchResult,
  LiveBroadcastResult,
  PublishPayload,
  PublishResult,
  RemoteDeleteResult,
  SocialPlatformAdapter,
} from './types.ts';

class SocialPublisherServiceImpl {
  private adapters: Record<SocialPlatform, SocialPlatformAdapter>;

  constructor() {
    this.adapters = {
      instagram: new InstagramAdapter(),
      tiktok: new TikTokAdapter(),
      youtube: new YouTubeAdapter(),
      facebook: new FacebookAdapter(),
      x: new XAdapter(),
      linkedin: new LinkedInAdapter(),
      twitch: new TwitchAdapter(),
      pinterest: new PinterestAdapter(),
    };
  }

  getEnvReadiness(): Record<SocialPlatform, boolean> {
    return {
      instagram: this.adapters.instagram.isEnvConfigured(),
      tiktok: this.adapters.tiktok.isEnvConfigured(),
      youtube: this.adapters.youtube.isEnvConfigured(),
      facebook: this.adapters.facebook.isEnvConfigured(),
      x: this.adapters.x.isEnvConfigured(),
      linkedin: this.adapters.linkedin.isEnvConfigured(),
      twitch: this.adapters.twitch.isEnvConfigured(),
      pinterest: this.adapters.pinterest.isEnvConfigured(),
    };
  }

  async publishToAllPlatforms(params: {
    selectedPlatforms: SocialPlatform[];
    accountsByPlatform: Partial<Record<SocialPlatform, AccountCredentials>>;
    payload: PublishPayload;
  }): Promise<PublishResult[]> {
    const { selectedPlatforms, accountsByPlatform, payload } = params;

    const tasks = selectedPlatforms.map(async (platform): Promise<PublishResult> => {
      const adapter = this.adapters[platform];
      const account = accountsByPlatform[platform];

      if (!account) {
        throw new Error(`${platform} account is not connected.`);
      }
      const withMagneticBarContent = (() => {
        const barUrl = (payload.magneticBarUrl || '').trim();
        if (!barUrl || payload.content.includes(barUrl)) {
          return payload.content;
        }
        if (platform === 'x') {
          const compact = `${payload.content}\n🔗 ${barUrl}`;
          return compact.length <= 280 ? compact : payload.content;
        }
        return `${payload.content ? `${payload.content}\n\n` : ''}🔗 Vizite & Abòne sou INFLU: ${barUrl}`;
      })();

      const platformPayload: PublishPayload = {
        ...payload,
        content: withMagneticBarContent,
      };

      if (!adapter) {
        const extId = `custom_${platform}_${Date.now()}`;
        return {
          platform,
          status: 'published',
          externalPostId: extId,
          externalUrl: account.profileUrl || `https://influ.app/channels/${platform}/${encodeURIComponent(account.accountHandle || 'creator')}`,
          channelUrl: account.profileUrl || undefined,
          detail: `Pibliye sou ${platform} (${account.accountHandle || account.accountName})`,
          mode: account.mode || 'sandbox',
        };
      }

      return adapter.publish(account, platformPayload);
    });

    const settled = await Promise.allSettled(tasks);

    return settled.map((res, idx) => {
      const platform = selectedPlatforms[idx];
      if (res.status === 'fulfilled') {
        return res.value;
      }
      return {
        platform,
        status: 'failed',
        detail: res.reason instanceof Error ? res.reason.message : 'Publishing failed',
        mode: accountsByPlatform[platform]?.mode || 'sandbox',
      };
    });
  }

  async provisionLiveBroadcasts(params: {
    selectedPlatforms: SocialPlatform[];
    accountsByPlatform: Partial<Record<SocialPlatform, AccountCredentials>>;
    title: string;
  }): Promise<LiveBroadcastResult[]> {
    const { selectedPlatforms, accountsByPlatform, title } = params;

    const tasks = selectedPlatforms.map(async (platform): Promise<LiveBroadcastResult> => {
      const adapter = this.adapters[platform];
      const account = accountsByPlatform[platform];
      if (!account) {
        throw new Error(`${platform} is not connected.`);
      }
      if (adapter?.createLiveBroadcast) {
        return adapter.createLiveBroadcast(account, title);
      }
      return {
        platform,
        status: 'ready',
        rtmpUrl: 'rtmps://ingest.influ.app/live',
        watchUrl: account.profileUrl || `https://influ.app/live/${platform}`,
        detail: `${platform} Live relay initialized`,
      };
    });

    const settled = await Promise.allSettled(tasks);
    return settled.map((res, idx) => {
      const platform = selectedPlatforms[idx];
      if (res.status === 'fulfilled') {
        return res.value;
      }
      return {
        platform,
        status: 'failed',
        detail: res.reason instanceof Error ? res.reason.message : 'Live setup failed',
      };
    });
  }

  async syncPostEngagement(params: {
    platform: SocialPlatform;
    account?: AccountCredentials;
    externalPostId: string | null;
    publishMode?: 'live_api' | 'sandbox';
  }): Promise<EngagementFetchResult> {
    const { platform, account, externalPostId, publishMode } = params;
    if (publishMode !== 'live_api') {
      return {
        platform,
        status: 'sandbox',
        detail: 'Piblikasyon apèsi — konekte kont ou a nòmalman pou rale estatistik reyèl yo.',
      };
    }
    if (!account || account.mode !== 'live_api' || !account.accessToken) {
      return {
        platform,
        status: 'error',
        detail: `Kont ${platform} lan poko konekte konplètman pou rale estatistik yo.`,
      };
    }
    if (!externalPostId) {
      return {
        platform,
        status: 'unsupported',
        detail: `Pa gen referans ekstèn pou piblikasyon ${platform} sa a.`,
      };
    }
    const adapter = this.adapters[platform];
    if (!adapter?.fetchEngagement) {
      return {
        platform,
        status: 'unsupported',
        detail: `Rezo ${platform} pa sipòte aktyalizasyon estatistik otomatik.`,
      };
    }
    return adapter.fetchEngagement(account, externalPostId).catch((err) => ({
      platform,
      status: 'error' as const,
      detail: err instanceof Error ? err.message : 'Aktyalizasyon estatistik echwe',
    }));
  }

  async deleteRemotePost(params: {
    platform: SocialPlatform;
    account?: AccountCredentials;
    externalPostId: string | null;
    publishMode?: 'live_api' | 'sandbox';
  }): Promise<RemoteDeleteResult> {
    const { platform, account, externalPostId, publishMode } = params;
    if (publishMode !== 'live_api') {
      return {
        platform,
        status: 'sandbox',
        detail: 'Piblikasyon apèsi (efase nan INFLU sèlman).',
      };
    }
    if (!account || account.mode !== 'live_api' || !account.accessToken) {
      return {
        platform,
        status: 'error',
        detail: `Kont ${platform} lan poko konekte pou efase piblikasyon an adistans.`,
      };
    }
    if (!externalPostId) {
      return {
        platform,
        status: 'unsupported',
        detail: `Pa gen referans ekstèn pou efase piblikasyon ${platform} sa a.`,
      };
    }
    const adapter = this.adapters[platform];
    if (!adapter?.deletePost) {
      return {
        platform,
        status: 'unsupported',
        detail: `Rezo ${platform} pa sipòte efase piblikasyon adistans.`,
      };
    }
    return adapter.deletePost(account, externalPostId).catch((err) => ({
      platform,
      status: 'error' as const,
      detail: err instanceof Error ? err.message : 'Efasman adistans echwe',
    }));
  }
}

export const SocialPublisherService = new SocialPublisherServiceImpl();
