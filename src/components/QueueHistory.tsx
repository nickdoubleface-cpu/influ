import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  Heart,
  MessageSquare,
  RefreshCw,
  Rocket,
  Search,
  Send,
  Share2,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { TranslationDict } from '../i18n';
import { api } from '../lib/api';
import {
  ConnectedAccount,
  CONTENT_CATEGORIES,
  CustomNetworkDefinition,
  PostContentCategory,
  PostRecord,
  PostStatus,
  PromotionCampaignRecord,
  RemoteDeletePlatformResult,
  SocialPlatform,
  SubscriptionPlanId,
  UserProfile,
} from '../types';
import { resolveChannelUrl } from '../utils/channelUrl';
import {
  canPromoteOnInfluOrFeed,
  getAllAvailablePlatforms,
  getPlatformSpecSafe,
} from '../utils/planAccess';
import { MediaThumb } from './MediaThumb';
import { getPlatformColorClass, PlatformIcon } from './PlatformIcon';

interface QueueHistoryProps {
  posts: PostRecord[];
  accounts?: ConnectedAccount[];
  user?: UserProfile | null;
  customNetworks?: CustomNetworkDefinition[];
  t: TranslationDict;
  onPostsChange: (posts: PostRecord[]) => void;
  onPromotionCreated?: (campaign: PromotionCampaignRecord) => void;
  onEngagementSynced?: () => void;
  onCreditsBalanceChange?: (newBalance: number) => void;
  onOpenCreditTopup?: () => void;
  onDuplicateToComposer: (post: PostRecord) => void;
  onNavigateCompose: () => void;
  onOpenPlanModal?: (highlight?: Exclude<SubscriptionPlanId, 'none'>) => void;
}

export const QueueHistory: React.FC<QueueHistoryProps> = ({
  posts,
  accounts = [],
  user = null,
  customNetworks = [],
  t,
  onPostsChange,
  onPromotionCreated,
  onEngagementSynced,
  onCreditsBalanceChange,
  onOpenCreditTopup,
  onDuplicateToComposer,
  onNavigateCompose,
  onOpenPlanModal,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | PostStatus>('all');
  const [platformFilter, setPlatformFilter] = useState<'all' | SocialPlatform>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | PostContentCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [syncingAll, setSyncingAll] = useState(false);
  const [syncingPostId, setSyncingPostId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [remoteDeleteReport, setRemoteDeleteReport] = useState<RemoteDeletePlatformResult[] | null>(
    null
  );
  const [expandedLinksId, setExpandedLinksId] = useState<string | null>(null);
  const [promoNotice, setPromoNotice] = useState<string | null>(null);

  const allPlatforms = useMemo(() => getAllAvailablePlatforms(customNetworks), [customNetworks]);
  const canPromote = canPromoteOnInfluOrFeed(user);

  const filteredPosts = useMemo(() => {
    return posts.filter((post) => {
      if (statusFilter !== 'all' && post.status !== statusFilter) return false;
      if (
        categoryFilter !== 'all' &&
        (post.contentCategory || 'general') !== categoryFilter
      ) {
        return false;
      }
      if (
        platformFilter !== 'all' &&
        !post.platforms.some((p) => p.platform === platformFilter)
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          post.content.toLowerCase().includes(q) ||
          post.title.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [posts, statusFilter, platformFilter, categoryFilter, searchQuery]);

  const handlePublishNow = async (postId: string) => {
    setBusyId(postId);
    setPromoNotice(null);
    try {
      const { post, creditsBalance: nextCredits } = await api.publishExistingPost(postId);
      if (typeof nextCredits === 'number') {
        onCreditsBalanceChange?.(nextCredits);
      }
      onPostsChange(posts.map((p) => (p.id === postId ? post : p)));
    } catch (err: any) {
      if (typeof err?.balanceCredits === 'number') {
        onCreditsBalanceChange?.(err.balanceCredits);
      }
      setPromoNotice(err?.message || 'Pa kapab pibliye pòs sa a kounye a.');
      if (err?.code === 'INSUFFICIENT_CREDITS') {
        onOpenCreditTopup?.();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleSyncAllEngagement = async () => {
    setSyncingAll(true);
    setPromoNotice(null);
    setRemoteDeleteReport(null);
    try {
      const res = await api.syncAllPostsEngagement();
      onPostsChange(res.posts);
      onEngagementSynced?.();
      setPromoNotice(res.summary);
    } catch (err: any) {
      setPromoNotice(err?.message || 'Erè pandan aktyalizasyon angajman.');
    } finally {
      setSyncingAll(false);
    }
  };

  const handleSyncOneEngagement = async (postId: string) => {
    setSyncingPostId(postId);
    setPromoNotice(null);
    setRemoteDeleteReport(null);
    try {
      const res = await api.syncPostEngagement(postId);
      onPostsChange(res.posts);
      onEngagementSynced?.();
      setPromoNotice(res.summary);
    } catch (err: any) {
      setPromoNotice(err?.message || 'Erè pandan aktyalizasyon angajman.');
    } finally {
      setSyncingPostId(null);
    }
  };

  const handleDeleteLocal = async (postId: string) => {
    setBusyId(postId);
    setRemoteDeleteReport(null);
    try {
      await api.deletePost(postId);
      onPostsChange(posts.filter((p) => p.id !== postId));
      setConfirmDeleteId(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoteDelete = async (postId: string, deleteLocal: boolean) => {
    setBusyId(postId);
    setPromoNotice(null);
    setRemoteDeleteReport(null);
    try {
      const res = await api.remoteDeletePost(postId, deleteLocal);
      if (res.deletedLocally) {
        onPostsChange(posts.filter((p) => p.id !== postId));
      } else if (res.post) {
        onPostsChange(posts.map((p) => (p.id === postId ? res.post! : p)));
      }
      setConfirmDeleteId(null);
      setRemoteDeleteReport(res.results);
      const deletedCount = res.results.filter((r) => r.status === 'deleted').length;
      setPromoNotice(
        deletedCount > 0
          ? `Pòs la efase adistans sou ${deletedCount} rezo.`
          : 'Gade detay efase adistans pou chak rezo anba a.'
      );
    } catch (err: any) {
      setPromoNotice(err?.message || 'Erè pandan efase pòs la adistans.');
    } finally {
      setBusyId(null);
    }
  };

  const handlePromote = async (postId: string) => {
    if (!canPromote) {
      onOpenPlanModal?.('pro_1000');
      return;
    }
    setBusyId(postId);
    setPromoNotice(null);
    try {
      const { campaign, creditsBalance: nextCredits } = await api.promoteTarget({
        targetType: 'post',
        targetId: postId,
      });
      if (typeof nextCredits === 'number') {
        onCreditsBalanceChange?.(nextCredits);
      }
      onPostsChange(
        posts.map((p) =>
          p.id === postId ? { ...p, autoPromoted: true, promotionCampaign: campaign } : p
        )
      );
      onPromotionCreated?.(campaign);
      setPromoNotice(
        `Motè Pwomosyon Turbo aktive (+${campaign.boostReach.toLocaleString()} Reach)!`
      );
    } catch (err: any) {
      if (typeof err?.balanceCredits === 'number') {
        onCreditsBalanceChange?.(err.balanceCredits);
      }
      setPromoNotice(err.message);
      if (err?.code === 'INSUFFICIENT_CREDITS') {
        onOpenCreditTopup?.();
      }
    } finally {
      setBusyId(null);
    }
  };

  const formatDate = (iso: string | null) => {
    if (!iso) return '—';
    const d = new Date(iso);
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="space-y-5">
      {/* Header + Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            {t.historyTitle}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t.historySub}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={syncingAll}
            onClick={handleSyncAllEngagement}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-indigo-500/40 bg-indigo-500/10 hover:bg-indigo-500/20 disabled:opacity-50 text-indigo-600 dark:text-indigo-300 text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingAll ? 'animate-spin' : ''}`} />
            <span>{syncingAll ? 'Ap Aktyalize...' : 'Aktyalize Angajman & Notifikasyon'}</span>
          </button>
          <button
            type="button"
            onClick={onNavigateCompose}
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            + {t.navCreatePost}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-3">
        {/* Segmented Status Filter */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#0B0F17] rounded-lg">
          {(['all', 'published', 'scheduled', 'draft'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                statusFilter === status
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | PostContentCategory)}
            className="px-3 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">All Categories</option>
            {CONTENT_CATEGORIES.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.label}
              </option>
            ))}
          </select>

          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value as 'all' | SocialPlatform)}
            className="px-3 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">All Platforms</option>
            {allPlatforms.map((p) => (
              <option key={p} value={p}>
                {getPlatformSpecSafe(p, customNetworks).name}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search posts..."
              className="pl-8 pr-3 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 w-48"
            />
          </div>
        </div>
      </div>

      {promoNotice && (
        <div className="px-4 py-2.5 rounded-lg bg-indigo-500/10 border border-indigo-500/30 text-xs text-indigo-600 dark:text-indigo-300 space-y-2">
          <div>{promoNotice}</div>
          {remoteDeleteReport && remoteDeleteReport.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1 border-t border-indigo-500/20">
              {remoteDeleteReport.map((item) => (
                <div
                  key={item.platform}
                  className="text-[11px] flex items-center justify-between gap-2 px-2 py-1 rounded bg-white/60 dark:bg-[#0B0F17]"
                >
                  <span className="font-semibold uppercase">{item.platform}</span>
                  <span className="text-slate-600 dark:text-slate-300 truncate" title={item.detail}>
                    {item.detail}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Posts List / Table */}
      {filteredPosts.length === 0 ? (
        <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center space-y-3">
          <FileText className="w-8 h-8 text-slate-400 mx-auto" />
          <div className="text-sm font-semibold text-slate-900 dark:text-white">
            No matching posts found
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            Create a new multi-platform release or clear your active filters to view your history.
          </p>
          <button
            type="button"
            onClick={onNavigateCompose}
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
          >
            Compose New Post
          </button>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-200 dark:divide-slate-800">
          {filteredPosts.map((post) => {
            const thumb = post.mediaUrls[0] || post.thumbnailUrl;
            const dateDisplay =
              post.status === 'scheduled'
                ? formatDate(post.scheduledFor)
                : formatDate(post.publishedAt || post.createdAt);

            return (
              <div key={post.id} className="p-4 hover:bg-slate-50/70 dark:hover:bg-slate-900/30 transition-colors">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <div className="w-16 h-16 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 shrink-0 bg-slate-100 dark:bg-slate-900">
                      <MediaThumb src={thumb} alt={post.title || 'Post media'} />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        {post.status === 'published' && (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Published</span>
                          </span>
                        )}
                        {post.status === 'scheduled' && (
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Scheduled</span>
                          </span>
                        )}
                        {post.status === 'draft' && (
                          <span className="inline-flex items-center gap-1 font-semibold text-slate-500 dark:text-slate-400">
                            <FileText className="w-3.5 h-3.5" />
                            <span>Draft</span>
                          </span>
                        )}
                        <span className="text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {dateDisplay}
                        </span>
                        <span className="text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-slate-500 dark:text-slate-400 capitalize">
                          {post.format.replace('_', ' & ')}
                        </span>
                        <span className="text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-[10px] font-medium capitalize">
                          {CONTENT_CATEGORIES.find((c) => c.id === post.contentCategory)?.label ||
                            post.contentCategory ||
                            'General'}
                        </span>
                        {post.autoPromoted && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-semibold">
                            <Sparkles className="w-3 h-3" />
                            <span>Auto-Promoted</span>
                          </span>
                        )}
                      </div>

                      {post.title && (
                        <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {post.title}
                        </div>
                      )}

                      <p className="text-xs text-slate-700 dark:text-slate-300 line-clamp-2 leading-relaxed">
                        {post.content || '(Pòs ak medya sèlman)'}
                      </p>

                      {/* Network Status Row */}
                      <div className="flex flex-wrap items-center gap-2.5 pt-1">
                        {post.platforms.map((ps) => {
                          const acc = accounts.find((a) => a.platform === ps.platform);
                          const spec = getPlatformSpecSafe(ps.platform, customNetworks);
                          const isLivePost = ps.publishMode === 'live_api';
                          const channelHref = resolveChannelUrl(ps.platform, acc);
                          const targetUrl = isLivePost ? ps.externalUrl || channelHref : channelHref;
                          if (ps.status === 'published' && targetUrl) {
                            return (
                              <a
                                key={ps.id}
                                href={targetUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-indigo-500 hover:text-indigo-500 transition-colors"
                                title={
                                  isLivePost
                                    ? `View live post on ${spec.name}`
                                    : `Open ${spec.name} profile`
                                }
                              >
                                <PlatformIcon
                                  platform={ps.platform}
                                  className={`w-3.5 h-3.5 ${getPlatformColorClass(ps.platform)}`}
                                />
                                <span>
                                  {acc?.accountHandle || spec.name.split(' ')[0]}
                                </span>
                                <ExternalLink className="w-2.5 h-2.5 opacity-70" />
                              </a>
                            );
                          }
                          return (
                            <span
                              key={ps.id}
                              className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300"
                              title={ps.errorMessage || ps.status}
                            >
                              <PlatformIcon
                                platform={ps.platform}
                                className={`w-3.5 h-3.5 ${getPlatformColorClass(ps.platform)}`}
                              />
                              <span>{spec.name.split(' ')[0]}</span>
                              {ps.status === 'deleted' && (
                                <span className="text-[10px] text-amber-500 font-medium">
                                  (Efase adistans)
                                </span>
                              )}
                              {ps.status === 'failed' && (
                                <XCircle className="w-3 h-3 text-red-500" />
                              )}
                            </span>
                          );
                        })}
                      </div>

                      {post.status === 'published' && (
                        <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <Heart className="w-3 h-3 text-rose-500" />
                            <span>
                              {post.platforms
                                .reduce((s, p) => s + Number(p.likes || 0), 0)
                                .toLocaleString()}
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MessageSquare className="w-3 h-3 text-indigo-500" />
                            <span>
                              {post.platforms
                                .reduce((s, p) => s + Number(p.comments || 0), 0)
                                .toLocaleString()}
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Share2 className="w-3 h-3 text-emerald-500" />
                            <span>
                              {post.platforms
                                .reduce((s, p) => s + Number(p.shares || 0), 0)
                                .toLocaleString()}
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Eye className="w-3 h-3 text-sky-500" />
                            <span>
                              {post.platforms
                                .reduce((s, p) => s + Number(p.impressions || 0), 0)
                                .toLocaleString()}
                            </span>
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Quick Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0 self-end md:self-center">
                    {post.status !== 'published' && (
                      <button
                        type="button"
                        disabled={busyId === post.id}
                        onClick={() => handlePublishNow(post.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors"
                      >
                        <Send className="w-3 h-3" />
                        <span>Publish Now</span>
                      </button>
                    )}

                    {post.status === 'published' && (
                      <button
                        type="button"
                        disabled={syncingPostId === post.id}
                        onClick={() => handleSyncOneEngagement(post.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors"
                        title="Aktyalize Likes, Kòmantè & Shares"
                      >
                        <RefreshCw
                          className={`w-3 h-3 text-indigo-500 ${
                            syncingPostId === post.id ? 'animate-spin' : ''
                          }`}
                        />
                        <span>Aktyalize</span>
                      </button>
                    )}

                    {post.status === 'published' && !post.autoPromoted && (
                      <button
                        type="button"
                        disabled={busyId === post.id}
                        onClick={() => handlePromote(post.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 text-xs font-semibold transition-colors"
                      >
                        <Rocket className="w-3 h-3" />
                        <span>{canPromote ? 'Pwomouvwa' : 'Promo (Nwèl / 2,000 Gdes)'}</span>
                      </button>
                    )}

                    {post.platforms.some((p) => p.externalUrl) && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedLinksId(expandedLinksId === post.id ? null : post.id)
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Links</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onDuplicateToComposer(post)}
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      title="Duplicate into Composer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      disabled={busyId === post.id}
                      onClick={() =>
                        setConfirmDeleteId(confirmDeleteId === post.id ? null : post.id)
                      }
                      className={`p-2 rounded-lg border transition-colors ${
                        confirmDeleteId === post.id
                          ? 'border-red-500/50 bg-red-500/10 text-red-500'
                          : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-red-500 hover:border-red-500/40'
                      }`}
                      title="Efase pòs la"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {confirmDeleteId === post.id && (
                  <div className="mt-3 p-3 rounded-lg bg-red-500/5 border border-red-500/25 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-slate-700 dark:text-slate-200 font-medium">
                      Chwazi kijan pou efase pòs sa a (FB, X, YT, LinkedIn pèmèt efase adistans depi isit; IG/TikTok efase nan app yo):
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === post.id}
                        onClick={() => handleDeleteLocal(post.id)}
                        className="px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                      >
                        Efase nan INFLU sèlman
                      </button>
                      {post.status === 'published' && (
                        <button
                          type="button"
                          disabled={busyId === post.id}
                          onClick={() => handleRemoteDelete(post.id, true)}
                          className="px-2.5 py-1 rounded-md bg-red-600 hover:bg-red-500 text-white font-semibold"
                        >
                          Efase sou Rezo + INFLU
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1 rounded-md text-slate-500 hover:text-slate-800 dark:hover:text-white"
                      >
                        Anile
                      </button>
                    </div>
                  </div>
                )}

                {expandedLinksId === post.id && (
                  <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-3">
                    {post.platforms.map((ps) => {
                      const acc = accounts.find((a) => a.platform === ps.platform);
                      const isLivePost = ps.publishMode === 'live_api';
                      const channelHref = resolveChannelUrl(ps.platform, acc);
                      const viewHref = isLivePost ? ps.externalUrl || channelHref : channelHref;
                      return (
                        <div
                          key={ps.id}
                          className="flex items-center gap-2 text-xs px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800"
                        >
                          <PlatformIcon
                            platform={ps.platform}
                            className={`w-3.5 h-3.5 ${getPlatformColorClass(ps.platform)}`}
                          />
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            {getPlatformSpecSafe(ps.platform, customNetworks).name}
                          </span>
                          {ps.status === 'published' ? (
                            <a
                              href={viewHref}
                              target="_blank"
                              rel="noreferrer"
                              className="text-indigo-500 hover:underline inline-flex items-center gap-1"
                            >
                              <span>{isLivePost ? 'View Post' : 'Open Profile'}</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : (
                            <span className="text-red-500">{ps.errorMessage || ps.status}</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
