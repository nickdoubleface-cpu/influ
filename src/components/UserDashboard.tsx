import React, { useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  Crown,
  Eye,
  FileText,
  Globe,
  Link2,
  Lock,
  PenSquare,
  Radio,
  Rocket,
  Send,
  Shield,
  Sparkles,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  ConnectedAccount,
  CustomNetworkDefinition,
  PLAN_CATALOG,
  PostRecord,
  PromotionCampaignRecord,
  SocialPlatform,
  UserProfile,
} from '../types';
import { CURRENCY_CONVERSION_NOTE, formatMultiCurrency } from '../utils/currency';
import {
  canUseLiveAndPromote,
  getAllAvailablePlatforms,
  getPlatformSpecSafe,
  getUserAllowedPlatforms,
  hasFullPlanAccess,
} from '../utils/planAccess';
import { getPlatformColorClass, PlatformIcon } from './PlatformIcon';

export type WorkspaceStatusMode = 'admin' | 'creator' | 'visitor';

interface UserDashboardProps {
  user: UserProfile;
  accounts: ConnectedAccount[];
  posts: PostRecord[];
  customNetworks?: CustomNetworkDefinition[];
  promotions?: PromotionCampaignRecord[];
  disabledPlatforms?: SocialPlatform[];
  workspaceStatus: WorkspaceStatusMode;
  isAdminUser: boolean;
  onChangeStatus: (next: WorkspaceStatusMode) => void;
  onNavigateTab: (
    tab:
      | 'dashboard'
      | 'influ_feed'
      | 'compose'
      | 'profile'
      | 'accounts'
      | 'history'
      | 'live'
      | 'analytics'
      | 'monetization'
      | 'coach'
      | 'notifications'
      | 'support'
      | 'about'
      | 'settings'
  ) => void;
  onOpenPlanModal: (highlight?: 'starter_500' | 'pro_1000') => void;
  onOpenAdminPortal: () => void;
  onPostsChange: (posts: PostRecord[]) => void;
  onPromotionsChange: (promotions: PromotionCampaignRecord[]) => void;
  onDuplicateToComposer: (post: PostRecord) => void;
}

export const UserDashboard: React.FC<UserDashboardProps> = ({
  user,
  accounts,
  posts,
  customNetworks = [],
  promotions = [],
  disabledPlatforms = [],
  workspaceStatus,
  isAdminUser,
  onChangeStatus,
  onNavigateTab,
  onOpenPlanModal,
  onOpenAdminPortal,
  onPostsChange,
  onPromotionsChange,
  onDuplicateToComposer,
}) => {
  const [busyPostId, setBusyPostId] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const isVisitor = workspaceStatus === 'visitor';
  const fullAccess = hasFullPlanAccess(user);
  const canLiveOrPromote = canUseLiveAndPromote(user);
  const allPlatforms = useMemo(() => getAllAvailablePlatforms(customNetworks), [customNetworks]);
  const allowedPlatforms = useMemo(
    () => getUserAllowedPlatforms(user, disabledPlatforms, customNetworks),
    [user, disabledPlatforms, customNetworks]
  );
  const allowedSet = new Set(allowedPlatforms);

  const stats = useMemo(() => {
    const connectedCount = accounts.filter((a) => a.connected).length;
    const publishedCount = posts.filter((p) => p.status === 'published').length;
    const scheduledCount = posts.filter((p) => p.status === 'scheduled').length;
    const draftCount = posts.filter((p) => p.status === 'draft').length;
    let totalImpressions = 0;
    for (const post of posts) {
      for (const ps of post.platforms) {
        if (ps.status === 'published') totalImpressions += ps.impressions;
      }
    }
    const boostedReach = promotions.reduce((acc, p) => acc + (p.boostReach || 0), 0);
    return {
      connectedCount,
      publishedCount,
      scheduledCount,
      draftCount,
      totalImpressions,
      boostedReach,
    };
  }, [accounts, posts, promotions]);

  const activePlan =
    user.subscriptionStatus === 'active' && user.subscriptionPlan !== 'none'
      ? PLAN_CATALOG[user.subscriptionPlan]
      : null;

  const handlePublishNow = async (postId: string) => {
    if (isVisitor) {
      setActionError('Ou nan mòd Visitor (lekti sèlman). Chanje estati sou Creator pou pibliye.');
      return;
    }
    setBusyPostId(postId);
    setActionError(null);
    setActionNotice(null);
    try {
      const { post } = await api.publishExistingPost(postId);
      onPostsChange(posts.map((p) => (p.id === postId ? post : p)));
      setActionNotice('Piblikasyon voye sou rezo sosyal yo!');
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setBusyPostId(null);
    }
  };

  const handlePromotePost = async (postId: string) => {
    if (isVisitor) {
      setActionError('Ou nan mòd Visitor (lekti sèlman). Chanje estati sou Creator pou pwomouvwa.');
      return;
    }
    if (!canLiveOrPromote) {
      onOpenPlanModal('pro_1000');
      return;
    }
    setBusyPostId(postId);
    setActionError(null);
    setActionNotice(null);
    try {
      const { campaign } = await api.promoteTarget({ targetType: 'post', targetId: postId });
      onPostsChange(
        posts.map((p) =>
          p.id === postId ? { ...p, autoPromoted: true, promotionCampaign: campaign } : p
        )
      );
      onPromotionsChange([campaign, ...promotions.filter((c) => c.id !== campaign.id)]);
      setActionNotice(
        `Pwomosyon aktive (+${campaign.boostReach.toLocaleString()} Reach)!`
      );
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setBusyPostId(null);
    }
  };

  const handleDeletePost = async (postId: string) => {
    if (isVisitor) {
      setActionError('Ou nan mòd Visitor (lekti sèlman). Chanje estati sou Creator pou efase.');
      return;
    }
    setBusyPostId(postId);
    setActionError(null);
    setActionNotice(null);
    try {
      await api.deletePost(postId);
      onPostsChange(posts.filter((p) => p.id !== postId));
      setActionNotice('Piblikasyon efase.');
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setBusyPostId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Hero / Status & Action Control Header */}
      <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Tablodbò Kontwòl · {user.displayName}
            </h2>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold uppercase tracking-wide ${
                workspaceStatus === 'admin'
                  ? 'bg-indigo-600/15 text-indigo-500 border border-indigo-500/30'
                  : workspaceStatus === 'visitor'
                    ? 'bg-amber-500/15 text-amber-500 border border-amber-500/30'
                    : 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30'
              }`}
            >
              {workspaceStatus === 'admin' && <Shield className="w-3 h-3" />}
              {workspaceStatus === 'creator' && <UserCheck className="w-3 h-3" />}
              {workspaceStatus === 'visitor' && <Eye className="w-3 h-3" />}
              <span>Estati: {workspaceStatus}</span>
            </span>
            {user.isVip && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-500 text-[11px] font-semibold">
                <Crown className="w-3 h-3" />
                <span>VIP Full Access</span>
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {fullAccess
              ? 'Full Access aktif: tout rezo yo, Live Streaming, ak Pwomosyon Otomatik debloke.'
              : activePlan?.id === 'starter_500'
                ? `Plan ${formatMultiCurrency(500).fullText} — Piblikasyon konteni sèlman sou YouTube, X ak Twitch.`
                : `Chwazi 500 Gdes (${formatMultiCurrency(500).usdText}) oswa 1,000 Gdes (${formatMultiCurrency(1000).usdText}) pou aktive aksyon ou yo.`}
          </p>
          <p className="text-[11px] font-mono text-slate-400 dark:text-slate-500">
            {CURRENCY_CONVERSION_NOTE}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isAdminUser && (
            <button
              type="button"
              onClick={() => onOpenPlanModal(activePlan?.id === 'starter_500' ? 'pro_1000' : 'starter_500')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Crown className="w-3.5 h-3.5" />
              <span>{fullAccess ? 'Jere Plan (1,000 Gdes)' : 'Pase nan Full Access (1,000 Gdes)'}</span>
            </button>
          )}

          {isAdminUser ? (
            <button
              type="button"
              onClick={onOpenAdminPortal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Ouvri Paj Admin (/admin)</span>
            </button>
          ) : (
            <button
              type="button"
              disabled
              title="Paj Admin lan ouvè sèlman lè email admin nan konekte"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#0B0F17] text-slate-400 text-xs font-medium cursor-not-allowed whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Admin (Fèmen)</span>
            </button>
          )}
        </div>
      </div>

      {/* Visitor Mode Read-Only Alert */}
      {isVisitor && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-700 dark:text-amber-300">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 shrink-0" />
            <span>
              <strong>Mòd Visitor aktif:</strong> W ap gade tablodbò a an lekti sèlman. Piblikasyon, pwomosyon, ak modifikasyon bloke jiskaske ou retounen sou Creator.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onChangeStatus(isAdminUser ? 'admin' : 'creator')}
            className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold whitespace-nowrap"
          >
            Retounen sou {isAdminUser ? 'Admin' : 'Creator'}
          </button>
        </div>
      )}

      {actionNotice && (
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-600 dark:text-emerald-400">
          {actionNotice}
        </div>
      )}
      {actionError && (
        <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-500">
          {actionError}
        </div>
      )}

      {/* 4 KPI Control Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Rezo Konekte</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {stats.connectedCount}/{allPlatforms.length}
          </div>
          <div className="text-[11px] text-indigo-500 mt-1">
            {allowedPlatforms.length} rezo otorize nan plan ou
          </div>
        </div>

        <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Piblikasyon & Fil</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {stats.publishedCount}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {stats.scheduledCount} pwograme · {stats.draftCount} bouyon
          </div>
        </div>

        <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Enpresyon Total</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {stats.totalImpressions.toLocaleString()}
          </div>
          <div className="text-[11px] text-emerald-500 mt-1">
            Pèfòmans sou tout platfòm yo
          </div>
        </div>

        <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Pwomosyon Otomatik</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-indigo-500">
            {promotions.length}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {canLiveOrPromote
              ? `+${stats.boostedReach.toLocaleString()} Reach boost`
              : 'Plan 1,000 Gdes ($1.43 USD) obligatwa'}
          </div>
        </div>
      </div>

      {/* Quick Action Control Center */}
      <div className={`grid grid-cols-2 md:grid-cols-3 ${isAdminUser ? 'lg:grid-cols-6' : 'lg:grid-cols-5'} gap-3`}>
        <button
          type="button"
          onClick={() => onNavigateTab('influ_feed')}
          className="p-4 rounded-xl bg-white dark:bg-[#131A26] border border-indigo-500/30 hover:border-indigo-500 text-left transition-colors space-y-1.5"
        >
          <Globe className="w-5 h-5 text-indigo-500" />
          <div className="text-xs font-semibold text-slate-900 dark:text-white">
            Rezo INFLU & Google
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Akèy piblik, admisyon & kominote
          </div>
        </button>

        {isAdminUser && (
          <button
            type="button"
            onClick={() => onNavigateTab('monetization')}
            className="p-4 rounded-xl bg-white dark:bg-[#131A26] border border-emerald-500/30 hover:border-emerald-500 text-left transition-colors space-y-1.5"
          >
            <Coins className="w-5 h-5 text-emerald-500" />
            <div className="text-xs font-semibold text-slate-900 dark:text-white">
              Monetizasyon (HTG)
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Revni pa piblikasyon & Tranzak
            </div>
          </button>
        )}

        <button
          type="button"
          onClick={() => onNavigateTab('compose')}
          className="p-4 rounded-xl bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 hover:border-indigo-500/60 text-left transition-colors space-y-1.5"
        >
          <PenSquare className="w-5 h-5 text-indigo-500" />
          <div className="text-xs font-semibold text-slate-900 dark:text-white">
            Kreye Piblikasyon
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Tèks, foto, oswa videyo sou rezo konpatib
          </div>
        </button>

        <button
          type="button"
          onClick={() => (canLiveOrPromote ? onNavigateTab('live') : onOpenPlanModal('pro_1000'))}
          className="p-4 rounded-xl bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 hover:border-indigo-500/60 text-left transition-colors space-y-1.5"
        >
          <div className="flex items-center justify-between">
            <Radio className="w-5 h-5 text-red-500" />
            {!canLiveOrPromote && <Lock className="w-3.5 h-3.5 text-amber-500" />}
          </div>
          <div className="text-xs font-semibold text-slate-900 dark:text-white">
            Diffizyon Live + Promo
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {canLiveOrPromote ? 'Ouvri Live Studio' : 'Plan 1,000 Gdes ($1.43 USD)'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('accounts')}
          className="p-4 rounded-xl bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 hover:border-indigo-500/60 text-left transition-colors space-y-1.5"
        >
          <Link2 className="w-5 h-5 text-emerald-500" />
          <div className="text-xs font-semibold text-slate-900 dark:text-white">
            Konekte Rezo Sosyal
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Koneksyon rapid, Email Portal, ak Pages Facebook
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('analytics')}
          className="p-4 rounded-xl bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 hover:border-indigo-500/60 text-left transition-colors space-y-1.5"
        >
          <BarChart3 className="w-5 h-5 text-sky-500" />
          <div className="text-xs font-semibold text-slate-900 dark:text-white">
            Kontwòl Estatistik
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Analiz Reach, enpresyon & kanpay
          </div>
        </button>
      </div>

      {/* Connected Networks Matrix */}
      <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-indigo-500" />
              <span>Eta Koneksyon Rezo Sosyal yo</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Kontwole ki rezo ki konekte ak sa ki otorize nan plan ou an.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('accounts')}
            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            Jere tout rezo yo →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {allPlatforms.map((p) => {
            const spec = getPlatformSpecSafe(p, customNetworks);
            const acc = accounts.find((a) => a.platform === p);
            const isAllowed = allowedSet.has(p);
            const connected = Boolean(acc?.connected);

            return (
              <div
                key={p}
                className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <PlatformIcon
                    platform={p}
                    className={`w-4 h-4 shrink-0 ${getPlatformColorClass(p)}`}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {spec.name}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {!isAllowed
                        ? 'Plan Pro (1,000 Gdes)'
                        : connected
                          ? acc?.accountHandle || 'Konekte'
                          : 'Pa konekte'}
                    </div>
                  </div>
                </div>

                {!isAllowed ? (
                  <Lock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                ) : connected ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigateTab('accounts')}
                    className="text-[11px] font-semibold text-indigo-500 hover:underline shrink-0"
                  >
                    Konekte
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent Actions & Post Control Table */}
      <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Kontwòl Dènye Aksyon & Piblikasyon yo
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pibliye bouyon, pwomouvwa konteni, oswa kopye nenpòt pòs dirèkteman isit la.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('history')}
            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            Tout Istorik →
          </button>
        </div>

        {posts.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
            <FileText className="w-7 h-7 mx-auto opacity-50" />
            <div>Ou poko gen okenn piblikasyon. Klike sou Kreye Piblikasyon pou kòmanse.</div>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {posts.slice(0, 6).map((post) => (
              <div
                key={post.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-900/30"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {post.status === 'published' && (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-500">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Published</span>
                      </span>
                    )}
                    {post.status === 'scheduled' && (
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-500">
                        <Clock className="w-3.5 h-3.5" />
                        <span>Scheduled</span>
                      </span>
                    )}
                    {post.status === 'draft' && (
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-400">
                        <FileText className="w-3.5 h-3.5" />
                        <span>Draft</span>
                      </span>
                    )}
                    {post.autoPromoted && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-500 text-[10px] font-semibold">
                        <Sparkles className="w-3 h-3" />
                        <span>Auto-Promoted</span>
                      </span>
                    )}
                    <span className="text-[11px] font-mono text-slate-400">
                      {new Date(post.publishedAt || post.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="text-xs font-medium text-slate-900 dark:text-white truncate">
                    {post.title || post.content}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {post.status !== 'published' && (
                    <button
                      type="button"
                      disabled={busyPostId === post.id || isVisitor}
                      onClick={() => handlePublishNow(post.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-[11px] font-semibold"
                    >
                      <Send className="w-3 h-3" />
                      <span>Pibliye</span>
                    </button>
                  )}

                  {post.status === 'published' && !post.autoPromoted && (
                    <button
                      type="button"
                      disabled={busyPostId === post.id || isVisitor}
                      onClick={() => handlePromotePost(post.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 hover:bg-indigo-500/20 disabled:opacity-50 text-indigo-600 dark:text-indigo-300 text-[11px] font-semibold"
                    >
                      <Rocket className="w-3 h-3" />
                      <span>{canLiveOrPromote ? 'Pwomouvwa' : 'Promo (1,000 Gdes)'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onDuplicateToComposer(post)}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    title="Duplicate into Composer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    disabled={busyPostId === post.id || isVisitor}
                    onClick={() => handleDeletePost(post.id)}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-red-500 disabled:opacity-50"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
