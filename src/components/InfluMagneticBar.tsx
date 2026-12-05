import React, { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  Heart,
  Repeat2,
  Share2,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { api } from '../lib/api';
import { InfluNetworkPost } from '../types';

interface InfluMagneticBarProps {
  featuredPost: InfluNetworkPost | null;
  subscriberCount: number;
  isSubscribed: boolean;
  embedded?: boolean;
  onVisitInflu: () => void;
  onOpenFeaturedPost: (postId: string) => void;
  onFeedUpdated: () => void;
}

export const InfluMagneticBar: React.FC<InfluMagneticBarProps> = ({
  featuredPost,
  subscriberCount,
  isSubscribed,
  embedded = false,
  onVisitInflu,
  onOpenFeaturedPost,
  onFeedUpdated,
}) => {
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const targetPostId = featuredPost?.id || null;
  const featuredHref = targetPostId ? `/p/${encodeURIComponent(targetPostId)}` : '/feed';

  const handleCopyLink = async () => {
    const shareUrl = `${window.location.origin}${featuredHref}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleLike = async () => {
    if (!targetPostId || busyAction) return;
    setBusyAction('like');
    try {
      await api.likeInfluNetworkPost(targetPostId);
      onFeedUpdated();
    } catch {
      // ignore transient error
    } finally {
      setBusyAction(null);
    }
  };

  const handleReshare = async () => {
    if (!targetPostId || busyAction) return;
    setBusyAction('reshare');
    try {
      await api.reshareInfluNetworkPost(targetPostId);
      onFeedUpdated();
    } catch {
      // ignore transient error
    } finally {
      setBusyAction(null);
    }
  };

  const handleFollow = async () => {
    if (busyAction) return;
    setBusyAction('follow');
    try {
      await api.followInfluNetwork(targetPostId || undefined);
      onFeedUpdated();
    } catch {
      // ignore transient error
    } finally {
      setBusyAction(null);
    }
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}${featuredHref}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: featuredPost?.title || 'INFLU Network — Akèy Piblik',
          text: featuredPost?.content?.slice(0, 140) || 'Dekouvri piblikasyon yo sou INFLU Network!',
          url: shareUrl,
        });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
      }
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 1800);
      if (targetPostId) {
        await api.shareInfluNetworkPost(targetPostId).catch(() => {});
        onFeedUpdated();
      }
    } catch {
      // ignore cancelled native share
    }
  };

  return (
    <div
      data-testid="influ-magnetic-bar"
      className={
        embedded
          ? 'rounded-xl border border-indigo-500/35 bg-slate-50 dark:bg-[#0B0F17] p-4 flex flex-wrap items-center justify-between gap-2.5'
          : 'sticky bottom-3 z-30 mx-4 sm:mx-6 lg:mx-8 mb-3 rounded-xl border border-indigo-500/40 bg-white/95 dark:bg-[#0E1525]/95 backdrop-blur-md shadow-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5'
      }
    >
      {/* Left: Brand & Public Feed Link */}
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={onVisitInflu}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
        >
          <Globe className="w-3.5 h-3.5" />
          <span>Vizite INFLU</span>
        </button>

        <a
          href="/feed"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-indigo-500 transition-colors"
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          <span>Akèy Piblik INFLU</span>
          <ExternalLink className="w-3 h-3 opacity-70" />
        </a>
      </div>

      {/* Right: Interactive Like, Repartager, Abòne, Partager, Kopye Lyen */}
      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
        <button
          type="button"
          disabled={!targetPostId || busyAction === 'like'}
          onClick={handleLike}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors disabled:opacity-50 ${
            featuredPost?.likedByMe
              ? 'border-rose-500/50 bg-rose-500/15 text-rose-600 dark:text-rose-300'
              : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Heart className={`w-3.5 h-3.5 ${featuredPost?.likedByMe ? 'fill-current' : ''}`} />
          <span>Liké</span>
          {featuredPost && (
            <span className="font-mono text-[11px] tabular-nums opacity-80">
              {featuredPost.likesCount}
            </span>
          )}
        </button>

        <button
          type="button"
          disabled={!targetPostId || busyAction === 'reshare'}
          onClick={handleReshare}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors disabled:opacity-50 ${
            featuredPost?.resharedByMe
              ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
              : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Repeat2 className="w-3.5 h-3.5" />
          <span>Repartager</span>
          {featuredPost && (
            <span className="font-mono text-[11px] tabular-nums opacity-80">
              {featuredPost.resharesCount}
            </span>
          )}
        </button>

        <button
          type="button"
          disabled={busyAction === 'follow'}
          onClick={handleFollow}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors disabled:opacity-50 ${
            isSubscribed
              ? 'border-indigo-500 bg-indigo-600 text-white'
              : 'border-indigo-500/40 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/20'
          }`}
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>{isSubscribed ? 'Abòne ✓' : '+ Abòne'}</span>
          <span className="font-mono text-[11px] tabular-nums opacity-85">{subscriberCount}</span>
        </button>

        <button
          type="button"
          onClick={handleShare}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          {copiedShare ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-500" />
              <span className="text-emerald-600 dark:text-emerald-400">Pataje!</span>
            </>
          ) : (
            <>
              <Share2 className="w-3.5 h-3.5 text-sky-500" />
              <span>Partager</span>
              {featuredPost && (
                <span className="font-mono text-[11px] tabular-nums opacity-80">
                  {featuredPost.sharesCount}
                </span>
              )}
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleCopyLink}
          title="Kopye lyen Bar Mayetik INFLU a"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          {copiedLink ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-500" />
              <span className="text-emerald-600 dark:text-emerald-400">Lyen Kopye!</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 text-indigo-500" />
              <span>Kopye Lyen</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
