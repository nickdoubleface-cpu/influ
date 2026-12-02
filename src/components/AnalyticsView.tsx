import React, { useMemo } from 'react';
import { Rocket } from 'lucide-react';
import { TranslationDict } from '../i18n';
import {
  ConnectedAccount,
  CustomNetworkDefinition,
  PostRecord,
  PromotionCampaignRecord,
  SocialPlatform,
} from '../types';
import { getAllAvailablePlatforms, getPlatformSpecSafe } from '../utils/planAccess';
import { getPlatformColorClass, PlatformIcon } from './PlatformIcon';

interface AnalyticsViewProps {
  posts: PostRecord[];
  accounts: ConnectedAccount[];
  customNetworks?: CustomNetworkDefinition[];
  promotions?: PromotionCampaignRecord[];
  t: TranslationDict;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  posts,
  accounts,
  customNetworks = [],
  promotions = [],
  t,
}) => {
  const allPlatforms = useMemo(() => getAllAvailablePlatforms(customNetworks), [customNetworks]);

  const stats = useMemo(() => {
    let totalImpressions = 0;
    let totalLikes = 0;
    let totalComments = 0;
    const byPlatform: Record<
      string,
      { impressions: number; likes: number; comments: number; posts: number }
    > = {};

    for (const p of allPlatforms) {
      byPlatform[p] = { impressions: 0, likes: 0, comments: 0, posts: 0 };
    }

    for (const post of posts) {
      for (const ps of post.platforms) {
        if (ps.status !== 'published') continue;
        totalImpressions += ps.impressions;
        totalLikes += ps.likes;
        totalComments += ps.comments;
        if (!byPlatform[ps.platform]) {
          byPlatform[ps.platform] = { impressions: 0, likes: 0, comments: 0, posts: 0 };
        }
        byPlatform[ps.platform].impressions += ps.impressions;
        byPlatform[ps.platform].likes += ps.likes;
        byPlatform[ps.platform].comments += ps.comments;
        byPlatform[ps.platform].posts += 1;
      }
    }

    const totalFollowers = accounts
      .filter((a) => a.connected)
      .reduce((acc, a) => acc + a.followersCount, 0);

    const publishedPostsCount = posts.filter((p) => p.status === 'published').length;
    const maxImp = Math.max(1, ...allPlatforms.map((p) => byPlatform[p]?.impressions || 0));
    const totalBoostedReach = promotions.reduce((acc, p) => acc + (p.boostReach || 0), 0);

    return {
      totalImpressions,
      totalEngagements: totalLikes + totalComments,
      publishedPostsCount,
      totalFollowers,
      byPlatform,
      maxImp,
      totalBoostedReach,
    };
  }, [posts, accounts, allPlatforms, promotions]);

  const topPosts = useMemo(() => {
    return [...posts]
      .filter((p) => p.status === 'published')
      .map((p) => {
        const impressions = p.platforms.reduce((s, item) => s + item.impressions, 0);
        const engagements = p.platforms.reduce((s, item) => s + item.likes + item.comments, 0);
        return { post: p, impressions, engagements };
      })
      .sort((a, b) => b.impressions - a.impressions);
  }, [posts]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
          {t.analyticsTitle}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {t.analyticsSub}
        </p>
      </div>

      {/* 5 KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Total Impressions</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {stats.totalImpressions.toLocaleString()}
          </div>
          <div className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1">
            Across all published releases
          </div>
        </div>

        <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Total Engagements</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {stats.totalEngagements.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Likes & comments combined
          </div>
        </div>

        <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Connected Audience</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {stats.totalFollowers.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {accounts.filter((a) => a.connected).length} active networks
          </div>
        </div>

        <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Published Releases</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {stats.publishedPostsCount}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {posts.filter((p) => p.status === 'scheduled').length} queued in schedule
          </div>
        </div>

        <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-4 col-span-2 lg:col-span-1">
          <div className="text-xs text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-1">
            <Rocket className="w-3.5 h-3.5 text-indigo-500" />
            <span>Auto-Promoted Reach</span>
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-indigo-500">
            +{stats.totalBoostedReach.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {promotions.length} kanpay pwomosyon aktif
          </div>
        </div>
      </div>

      {/* Network Distribution Breakdown */}
      <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
          Reach by Network
        </h3>
        <div className="space-y-3">
          {allPlatforms.map((platform) => {
            const data = stats.byPlatform[platform] || {
              impressions: 0,
              likes: 0,
              comments: 0,
              posts: 0,
            };
            const spec = getPlatformSpecSafe(platform, customNetworks);
            const pct = Math.round((data.impressions / stats.maxImp) * 100);
            return (
              <div key={platform} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <PlatformIcon
                      platform={platform}
                      className={`w-4 h-4 ${getPlatformColorClass(platform)}`}
                    />
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {spec.name}
                    </span>
                    <span className="text-slate-400" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {data.posts} {data.posts === 1 ? 'post' : 'posts'}
                    </span>
                  </div>
                  <div className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {data.impressions.toLocaleString()} views · {(data.likes + data.comments).toLocaleString()} eng.
                  </div>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-indigo-500 transition-all duration-300"
                    style={{ width: `${data.impressions > 0 ? Math.max(4, pct) : 0}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Top Performing Posts Table */}
      <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Top Performing Releases
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#0E1420] text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-5 font-medium">Release</th>
                <th className="py-3 px-4 font-medium">Networks</th>
                <th className="py-3 px-4 font-medium text-right">Impressions</th>
                <th className="py-3 px-5 font-medium text-right">Engagements</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {topPosts.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    Publish your first post to collect cross-platform metrics.
                  </td>
                </tr>
              ) : (
                topPosts.map(({ post, impressions, engagements }) => (
                  <tr
                    key={post.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-900/30 transition-colors"
                  >
                    <td className="py-3 px-5 max-w-md">
                      <div className="font-medium text-slate-900 dark:text-white truncate">
                        {post.title || post.content}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5">
                        {post.platforms.map((ps) => (
                          <PlatformIcon
                            key={ps.id}
                            platform={ps.platform}
                            className={`w-3.5 h-3.5 ${getPlatformColorClass(ps.platform)}`}
                          />
                        ))}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {impressions.toLocaleString()}
                    </td>
                    <td className="py-3 px-5 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {engagements.toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
