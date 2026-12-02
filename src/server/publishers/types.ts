import { PostFormat, SocialPlatform } from '../../types.ts';

export interface AccountCredentials {
  platform: SocialPlatform;
  accountHandle: string;
  accountName: string;
  profileUrl?: string;
  accessToken: string | null;
  externalAccountId: string | null;
  mode: 'live_api' | 'sandbox';
  useFacebookGraphHost?: boolean;
}

export interface PublishPayload {
  format: PostFormat;
  title?: string;
  content: string;
  mediaUrls: string[];
  thumbnailUrl?: string;
  appUrl: string;
  magneticBarUrl?: string;
}

export interface PublishResult {
  platform: SocialPlatform;
  status: 'published' | 'failed';
  externalPostId?: string;
  externalUrl?: string;
  channelUrl?: string;
  detail: string;
  mode: 'live_api' | 'sandbox';
}

export interface LiveBroadcastResult {
  platform: SocialPlatform;
  status: 'ready' | 'failed';
  rtmpUrl?: string;
  streamKeyMasked?: string;
  watchUrl?: string;
  detail: string;
}

export interface EngagementFetchResult {
  platform: SocialPlatform;
  status: 'synced' | 'sandbox' | 'unsupported' | 'error';
  impressions?: number;
  likes?: number;
  comments?: number;
  shares?: number;
  detail: string;
}

export interface RemoteDeleteResult {
  platform: SocialPlatform;
  status: 'deleted' | 'unsupported' | 'sandbox' | 'error';
  detail: string;
}

export interface SocialPlatformAdapter {
  platform: SocialPlatform;
  isEnvConfigured(): boolean;
  publish(account: AccountCredentials, payload: PublishPayload): Promise<PublishResult>;
  createLiveBroadcast?(
    account: AccountCredentials,
    title: string
  ): Promise<LiveBroadcastResult>;
  fetchEngagement?(
    account: AccountCredentials,
    externalPostId: string
  ): Promise<EngagementFetchResult>;
  deletePost?(
    account: AccountCredentials,
    externalPostId: string
  ): Promise<RemoteDeleteResult>;
}
