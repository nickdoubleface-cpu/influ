import { SocialPlatform } from '../types.ts';

export interface ChannelUrlSource {
  profileUrl?: string | null;
  accountHandle?: string | null;
  externalAccountId?: string | null;
}

export function resolveChannelUrl(
  platform: SocialPlatform,
  source?: ChannelUrlSource | null
): string {
  let explicit = String(source?.profileUrl || '').trim();
  if (/^https?:\/\//i.test(explicit)) {
    if (platform === 'twitch') {
      explicit = explicit.replace(/^https?:\/\/(www\.)?twitch\.com\//i, 'https://www.twitch.tv/');
    }
    return explicit;
  }

  const rawHandle = String(source?.accountHandle || '').trim();
  const cleanHandle = rawHandle.replace(/^[@/]+/, '');
  const extId = String(source?.externalAccountId || '').trim();

  switch (platform) {
    case 'facebook':
      if (extId && !extId.startsWith('ext_') && /^\d+$/.test(extId)) {
        return `https://www.facebook.com/${encodeURIComponent(extId)}`;
      }
      // Without a verified Facebook Page URL or numeric Page ID, /me redirects logged-in users
      // to their own Facebook profile instead of hitting a broken guessed vanity URL.
      return 'https://www.facebook.com/me';

    case 'instagram':
      return cleanHandle
        ? `https://www.instagram.com/${encodeURIComponent(cleanHandle)}/`
        : 'https://www.instagram.com/';

    case 'tiktok':
      return cleanHandle
        ? `https://www.tiktok.com/@${encodeURIComponent(cleanHandle)}`
        : 'https://www.tiktok.com/';

    case 'youtube':
      if (rawHandle.startsWith('@')) {
        return `https://www.youtube.com/${rawHandle}`;
      }
      if (extId && !extId.startsWith('ext_')) {
        return `https://www.youtube.com/channel/${encodeURIComponent(extId)}`;
      }
      return cleanHandle
        ? `https://www.youtube.com/@${encodeURIComponent(cleanHandle)}`
        : 'https://www.youtube.com/';

    case 'x':
      return cleanHandle
        ? `https://x.com/${encodeURIComponent(cleanHandle)}`
        : 'https://x.com/';

    case 'linkedin':
      if (rawHandle.startsWith('in/')) {
        return `https://www.linkedin.com/${rawHandle}`;
      }
      return cleanHandle
        ? `https://www.linkedin.com/in/${encodeURIComponent(cleanHandle.replace(/^in\//, ''))}`
        : 'https://www.linkedin.com/';

    case 'twitch':
      return cleanHandle
        ? `https://www.twitch.tv/${encodeURIComponent(cleanHandle)}`
        : 'https://www.twitch.tv/';

    case 'pinterest':
      return cleanHandle
        ? `https://www.pinterest.com/${encodeURIComponent(cleanHandle)}/`
        : 'https://www.pinterest.com/';

    default:
      return cleanHandle
        ? `https://www.google.com/search?q=${encodeURIComponent(`${String(platform)} ${cleanHandle}`)}`
        : `https://www.google.com/search?q=${encodeURIComponent(String(platform))}`;
  }
}
