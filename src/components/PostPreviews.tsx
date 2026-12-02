import React, { useState } from 'react';
import {
  Bookmark,
  Heart,
  MessageCircle,
  Play,
  Repeat2,
  Share2,
  ThumbsUp,
} from 'lucide-react';
import {
  ConnectedAccount,
  CustomNetworkDefinition,
  PostFormat,
  SocialPlatform,
  UserProfile,
} from '../types';
import { getPlatformSpecSafe } from '../utils/planAccess';
import { MediaThumb } from './MediaThumb';
import { getPlatformColorClass, PlatformIcon } from './PlatformIcon';

interface PostPreviewsProps {
  selectedPlatforms: SocialPlatform[];
  accounts: ConnectedAccount[];
  customNetworks?: CustomNetworkDefinition[];
  user: UserProfile;
  format: PostFormat;
  title: string;
  content: string;
  mediaUrls: string[];
  videoPreviewUrl: string | null;
  thumbnailUrl: string;
  aspectRatio: string;
}

function getAspectClass(ratio: string): string {
  switch (ratio) {
    case '1:1':
      return 'aspect-square';
    case '4:5':
      return 'aspect-[4/5]';
    case '16:9':
      return 'aspect-video';
    default:
      return 'aspect-[4/3]';
  }
}

export const PostPreviews: React.FC<PostPreviewsProps> = ({
  selectedPlatforms,
  accounts,
  customNetworks = [],
  user,
  format,
  title,
  content,
  mediaUrls,
  videoPreviewUrl,
  thumbnailUrl,
  aspectRatio,
}) => {
  const [activePreview, setActivePreview] = useState<'all' | SocialPlatform>('all');

  const accountMap = new Map(accounts.map((a) => [a.platform, a]));
  const previewTargets =
    activePreview === 'all'
      ? selectedPlatforms
      : selectedPlatforms.includes(activePreview)
        ? [activePreview]
        : selectedPlatforms;

  const displayCaption =
    content.trim() ||
    'Your caption will render here in real time across every selected social network.';
  const primaryImage = mediaUrls[0] || thumbnailUrl || '';

  return (
    <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Live Multi-Platform Preview
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {selectedPlatforms.length === 0
              ? 'Select a platform to preview formatting'
              : `Rendering ${selectedPlatforms.length} ${selectedPlatforms.length === 1 ? 'network' : 'networks'}`}
          </p>
        </div>

        {selectedPlatforms.length > 1 && (
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => setActivePreview('all')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                activePreview === 'all'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Side-by-Side
            </button>
            {selectedPlatforms.map((p) => {
              const spec = getPlatformSpecSafe(p, customNetworks);
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setActivePreview(p)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors ${
                    activePreview === p
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <PlatformIcon platform={p} className={`w-3.5 h-3.5 ${getPlatformColorClass(p)}`} />
                  <span>{spec.name.split(' ')[0]}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {selectedPlatforms.length === 0 ? (
        <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
          Toggle one or more connected platforms above to inspect live post previews.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 max-h-[680px] overflow-y-auto pr-1">
          {previewTargets.map((platform) => {
            const acc = accountMap.get(platform);
            const spec = getPlatformSpecSafe(platform, customNetworks);
            const handle = acc?.accountHandle || user.handle;
            const displayName = acc?.accountName || user.displayName;
            const overXLimit = platform === 'x' && content.length > 280;

            return (
              <div
                key={platform}
                className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-slate-50 dark:bg-[#0E1420]"
              >
                {/* Preview Network Header */}
                <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131A26]">
                  <div className="flex items-center gap-2 min-w-0">
                    <PlatformIcon
                      platform={platform}
                      className={`w-4 h-4 shrink-0 ${getPlatformColorClass(platform)}`}
                    />
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {spec.name}
                    </span>
                    <span className="text-slate-400" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {handle}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                    {content.length}/{spec.maxChars}
                  </span>
                </div>

                {/* Network-Specific Card Body */}
                <div className="p-3.5 space-y-3">
                  {/* Author row */}
                  <div className="flex items-center gap-2.5">
                    <MediaThumb
                      src={user.avatarUrl}
                      alt={displayName}
                      className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {displayName}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {handle} · Just now
                      </div>
                    </div>
                  </div>

                  {/* Title for YouTube / Facebook / TikTok / Pinterest */}
                  {(format === 'video' || format === 'live' || platform === 'pinterest') && title && (
                    <div className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                      {title}
                    </div>
                  )}

                  {/* X / LinkedIn / Facebook put text above media */}
                  {(platform === 'x' || platform === 'linkedin' || platform === 'facebook') && (
                    <p
                      className={`text-xs leading-relaxed whitespace-pre-wrap break-words ${
                        overXLimit
                          ? 'text-red-500 dark:text-red-400'
                          : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {overXLimit
                        ? `${displayCaption.slice(0, 280)} [truncated: +${content.length - 280} chars over 280 limit]`
                        : displayCaption}
                    </p>
                  )}

                  {/* Media Frame */}
                  {format === 'video' && (videoPreviewUrl || primaryImage) && (
                    <div className="relative rounded-lg overflow-hidden bg-black aspect-video">
                      {videoPreviewUrl ? (
                        <video
                          src={videoPreviewUrl}
                          poster={thumbnailUrl || undefined}
                          controls
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <>
                          <MediaThumb
                            src={primaryImage}
                            alt="Video thumbnail"
                            className="w-full h-full object-cover opacity-85"
                          />
                          <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                            <div className="w-10 h-10 rounded-full bg-white/90 text-slate-900 flex items-center justify-center">
                              <Play className="w-4 h-4 fill-current ml-0.5" />
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {format === 'text_image' && mediaUrls.length > 0 && (
                    <div
                      className={`grid gap-1.5 rounded-lg overflow-hidden ${
                        mediaUrls.length > 1 ? 'grid-cols-2' : 'grid-cols-1'
                      }`}
                    >
                      {mediaUrls.slice(0, 4).map((url, idx) => (
                        <div
                          key={`${url}-${idx}`}
                          className={`overflow-hidden bg-slate-200 dark:bg-slate-800 ${getAspectClass(
                            aspectRatio
                          )}`}
                        >
                          <MediaThumb src={url} alt={`Attachment ${idx + 1}`} />
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Instagram / TikTok / YouTube put caption below media */}
                  {platform !== 'x' && platform !== 'linkedin' && platform !== 'facebook' && (
                    <p className="text-xs leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words">
                      <span className="font-semibold mr-1.5">{handle}</span>
                      {displayCaption}
                    </p>
                  )}

                  {/* Footer Engagement Icons */}
                  <div className="flex items-center justify-between pt-2 border-t border-slate-200/80 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    {platform === 'x' ? (
                      <>
                        <MessageCircle className="w-3.5 h-3.5" />
                        <Repeat2 className="w-3.5 h-3.5" />
                        <Heart className="w-3.5 h-3.5" />
                        <Share2 className="w-3.5 h-3.5" />
                      </>
                    ) : platform === 'linkedin' || platform === 'facebook' ? (
                      <>
                        <ThumbsUp className="w-3.5 h-3.5" />
                        <MessageCircle className="w-3.5 h-3.5" />
                        <Share2 className="w-3.5 h-3.5" />
                      </>
                    ) : (
                      <>
                        <div className="flex items-center gap-3">
                          <Heart className="w-3.5 h-3.5" />
                          <MessageCircle className="w-3.5 h-3.5" />
                          <Share2 className="w-3.5 h-3.5" />
                        </div>
                        <Bookmark className="w-3.5 h-3.5" />
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
