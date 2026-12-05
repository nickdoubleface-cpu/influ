import React, { useMemo } from 'react';
import {
  BarChart3,
  Crown,
  Eye,
  Globe,
  LogIn,
  PenSquare,
  Shield,
  Sparkles,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import {
  ConnectedAccount,
  CustomNetworkDefinition,
  PLAN_CATALOG,
  PostRecord,
  PromotionCampaignRecord,
  SocialPlatform,
  SubscriptionPlanId,
  UserProfile,
} from '../types';
import { CURRENCY_CONVERSION_NOTE, formatMultiCurrency } from '../utils/currency';
import {
  canPromoteOnInfluOrFeed,
  hasFullPlanAccess,
  isChristmasPlanActive,
} from '../utils/planAccess';
import { AdBannerSlot } from './AdBannerSlot';
import { InfluLogo } from './InfluLogo';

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
      | 'coach'
      | 'notifications'
      | 'support'
      | 'about'
      | 'privacy'
      | 'ad_request'
      | 'settings'
  ) => void;
  onOpenPlanModal: (highlight?: Exclude<SubscriptionPlanId, 'none'>) => void;
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onOpenAdminPortal: () => void;
  onPostsChange?: (posts: PostRecord[]) => void;
  onPromotionsChange?: (promotions: PromotionCampaignRecord[]) => void;
  onDuplicateToComposer?: (post: PostRecord) => void;
}

export const UserDashboard: React.FC<UserDashboardProps> = ({
  user,
  posts,
  promotions = [],
  workspaceStatus,
  isAdminUser,
  onNavigateTab,
  onOpenPlanModal,
  onOpenAuth,
  onOpenAdminPortal,
}) => {
  const isVisitor = workspaceStatus === 'visitor';
  const fullAccess = hasFullPlanAccess(user);
  const christmasActive = isChristmasPlanActive(user);
  const canPromoteAny = canPromoteOnInfluOrFeed(user);

  const stats = useMemo(() => {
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
      publishedCount,
      scheduledCount,
      draftCount,
      totalImpressions,
      boostedReach,
    };
  }, [posts, promotions]);

  const activePlan =
    user.subscriptionStatus === 'active' && user.subscriptionPlan !== 'none'
      ? PLAN_CATALOG[user.subscriptionPlan]
      : null;

  // VISITOR VIEW: Zero creator functions! Dedicated clean cards:
  // 1) App Description + Public Feed access
  // 2) Sponsored Ads
  // 3) Connect / Create Account options
  if (isVisitor) {
    return (
      <div className="space-y-6 max-w-5xl">
        {/* Card 1: Official App Description */}
        <section className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <InfluLogo variant="compact" size="md" showTagline taglineText="REZO & PIBLIKASYON" />
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold uppercase tracking-wide bg-amber-500/15 text-amber-500 border border-amber-500/30">
                <Eye className="w-3 h-3" />
                <span>Estati: Vizitè</span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('influ_feed')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1877F2] hover:bg-[#166FE5] text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Globe className="w-4 h-4" />
              <span>Vizite Rezo INFLU</span>
            </button>
          </div>

          <div className="space-y-2">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Byenvini sou INFLU — Rezo Sosyal Piblik ak Espas Kreyatè
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              INFLU se yon platfòm kote ou ka dekouvri videyo Reel, foto ak tèks sou fil aktyalite piblik la, pale an dirèk ak itilizatè ki nan menm periferi ak ou atravè Mesaj Prive (DM) san devwale idantite pèsonèl ou, epi pataje konteni ki pare pou Google Search. Kounye a se Mòd Nwèl la ki aktif.
            </p>
          </div>
        </section>

        {/* Card 2: Sponsored Ads */}
        <section className="space-y-2">
          <AdBannerSlot placement="dashboard" onRequestAd={() => onNavigateTab('ad_request')} />
        </section>

        {/* Card 3: Connect or Create Account */}
        <section className="bg-white dark:bg-[#131A26] border border-indigo-500/30 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Pare pou w patisipe oswa kreye pwòp kont pa w?
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Konekte sou kont ou oswa kreye yon nouvo kont pou w voye Mesaj DM, pibliye konteni, epi jere pwofil ou.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5 text-indigo-500" />
              <span>Konekte</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Kreye yon Kont</span>
            </button>
          </div>
        </section>
      </div>
    );
  }

  // CREATOR & ADMIN DASHBOARD (Cleanly scoped per role, zero duplicated full pages)
  return (
    <div className="space-y-6">
      {/* Status & Plan Overview Banner */}
      <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Tablodbò · {user.displayName}
            </h2>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold uppercase tracking-wide ${
                workspaceStatus === 'admin' && isAdminUser
                  ? 'bg-indigo-600/15 text-indigo-500 border border-indigo-500/30'
                  : 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30'
              }`}
            >
              {workspaceStatus === 'admin' && isAdminUser ? (
                <Shield className="w-3 h-3" />
              ) : (
                <UserCheck className="w-3 h-3" />
              )}
              <span>Estati: {workspaceStatus === 'admin' && isAdminUser ? 'Admin' : 'Creator'}</span>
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
              ? 'Aksè konplè aktif: tout fonksyon kreyatè ak pwomosyon yo debloke.'
              : christmasActive
                ? 'Plan Nwèl Gratis ($0.00 USD) aktif: ou ka pibliye sou Rezo INFLU ak Google Search.'
                : activePlan?.id === 'starter_500'
                  ? `Plan ${formatMultiCurrency(1000).gdesText} (${formatMultiCurrency(1000).usdText}) aktif.`
                  : `Pataje APK a pou Plan Nwèl Gratis ($0.00 USD) oswa chwazi yon plan abònman.`}
          </p>
          <p className="text-[11px] font-mono text-slate-400 dark:text-slate-500">
            {CURRENCY_CONVERSION_NOTE}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isAdminUser && (
            <button
              type="button"
              onClick={() =>
                onOpenPlanModal(
                  activePlan?.id === 'starter_500'
                    ? 'pro_1000'
                    : christmasActive
                      ? 'pro_1000'
                      : 'christmas_apk'
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Crown className="w-3.5 h-3.5" />
              <span>
                {fullAccess
                  ? 'Jere Plan (2,000 Gdes)'
                  : christmasActive
                    ? 'Plan Nwèl Aktif ($0.00) · Upgrade'
                    : 'Plan Nwèl Gratis / Abònman'}
              </span>
            </button>
          )}

          {isAdminUser && (
            <button
              type="button"
              onClick={onOpenAdminPortal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Ouvri Paj Admin (/admin)</span>
            </button>
          )}
        </div>
      </div>

      {/* 3 Core Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Piblikasyon Ou yo</div>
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
            Pèfòmans konteni ou sou INFLU
          </div>
        </div>

        <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Pwomosyon Aktif</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-indigo-500">
            {promotions.length}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {canPromoteAny
              ? `+${stats.boostedReach.toLocaleString()} Reach boost`
              : 'Plan Nwèl ($0.00) oswa 2,000 Gdes ($2.86 USD)'}
          </div>
        </div>
      </div>

      {/* Sponsored Ads Slot */}
      <AdBannerSlot placement="dashboard" onRequestAd={() => onNavigateTab('ad_request')} />

      {/* Quick Navigation Shortcuts to Dedicated Pages */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => onNavigateTab('influ_feed')}
          className="p-4 rounded-xl bg-white dark:bg-[#131A26] border border-indigo-500/30 hover:border-indigo-500 text-left transition-colors space-y-1.5"
        >
          <Globe className="w-5 h-5 text-indigo-500" />
          <div className="text-xs font-semibold text-slate-900 dark:text-white">
            Rezo INFLU &amp; Google
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Fil aktyalite, Reels, ak Mesaj Prive (DM)
          </div>
        </button>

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
            Pibliye tèks, foto, oswa videyo Reel
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('analytics')}
          className="p-4 rounded-xl bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 hover:border-indigo-500/60 text-left transition-colors space-y-1.5"
        >
          <BarChart3 className="w-5 h-5 text-sky-500" />
          <div className="text-xs font-semibold text-slate-900 dark:text-white">
            Estatistik &amp; Reach
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Swiv pèfòmans piblikasyon ou yo
          </div>
        </button>
      </div>

      {isAdminUser && (
        <div className="bg-indigo-600/10 border border-indigo-500/30 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-indigo-900 dark:text-indigo-200">
            <Sparkles className="w-4 h-4 text-indigo-500 shrink-0" />
            <span>
              <strong>Espas Admin Aktif:</strong> Ou gen aksè ak Diffizyon Live, Konekte Rezo, ak Paj Admin (/admin) an.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('accounts')}
            className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold whitespace-nowrap"
          >
            Konekte Rezo Sosyal →
          </button>
        </div>
      )}
    </div>
  );
};
