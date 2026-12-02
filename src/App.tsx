import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Bot,
  CalendarClock,
  Coins,
  Crown,
  Eye,
  Globe,
  Info,
  LayoutDashboard,
  LifeBuoy,
  Link2,
  Lock,
  LogOut,
  Menu,
  Moon,
  PenSquare,
  Radio,
  Settings,
  Shield,
  Sun,
  UserCheck,
  UserCog,
  X,
} from 'lucide-react';
import { AnalyticsView } from './components/AnalyticsView';
import { AuthLandingGate } from './components/AuthLandingGate';
import { AuthModal } from './components/AuthModal';
import { CinematicIntro } from './components/CinematicIntro';
import { ConnectedAccountsHub } from './components/ConnectedAccountsHub';
import { CreatorProfileHub } from './components/CreatorProfileHub';
import { InfluLogo } from './components/InfluLogo';
import { InfluMagneticBar } from './components/InfluMagneticBar';
import { InfluMonetizationPage } from './components/InfluMonetizationPage';
import { InfluNetworkPage } from './components/InfluNetworkPage';
import { InfluencerCoachPage } from './components/InfluencerCoachModal';
import { LiveStudio } from './components/LiveStudio';
import { MediaThumb } from './components/MediaThumb';
import { PlanModal } from './components/PlanModal';
import { PostComposer } from './components/PostComposer';
import { QueueHistory } from './components/QueueHistory';
import { SettingsView } from './components/SettingsView';
import { SuperAdminPortal } from './components/SuperAdminPortal';
import { UserDashboard, WorkspaceStatusMode } from './components/UserDashboard';
import { AboutPage, NotificationsPage, SupportPage } from './components/WorkspaceSupportPanels';
import {
  getTranslations,
  LanguageCode,
  SUPPORTED_LANGUAGES,
  TranslationDict,
} from './i18n';
import { api, setSessionToken } from './lib/api';
import {
  AppNotification,
  ConnectedAccount,
  CustomNetworkDefinition,
  InfluNetworkPost,
  MasterAppControls,
  PLAN_CATALOG,
  PostRecord,
  PromotionCampaignRecord,
  SocialPlatform,
  UserProfile,
} from './types';
import { formatMultiCurrency } from './utils/currency';
import { getAllAvailablePlatforms } from './utils/planAccess';

type NavTab =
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
  | 'settings';

function isValidLanguage(code: string | undefined): code is LanguageCode {
  return Boolean(code && SUPPORTED_LANGUAGES.some((l) => l.code === code));
}

export default function App() {
  const [portalMode, setPortalMode] = useState<'client' | 'admin'>(() =>
    typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')
      ? 'admin'
      : 'client'
  );
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [authStage, setAuthStage] = useState<'auth' | 'networks' | 'workspace'>('auth');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [workspaceStatus, setWorkspaceStatus] = useState<WorkspaceStatusMode>('visitor');
  const [accounts, setAccounts] = useState<ConnectedAccount[]>([]);
  const [posts, setPosts] = useState<PostRecord[]>([]);
  const [customNetworks, setCustomNetworks] = useState<CustomNetworkDefinition[]>([]);
  const [promotions, setPromotions] = useState<PromotionCampaignRecord[]>([]);
  const [envReadiness, setEnvReadiness] = useState<Partial<Record<SocialPlatform, boolean>>>({});
  const [disabledPlatforms, setDisabledPlatforms] = useState<SocialPlatform[]>([]);
  const [appUrl, setAppUrl] = useState<string>('');
  const [loadingWorkspace, setLoadingWorkspace] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);

  const [draftToLoad, setDraftToLoad] = useState<PostRecord | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [highlightedPlan, setHighlightedPlan] = useState<'starter_500' | 'pro_1000' | undefined>(
    undefined
  );
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [loadingNotifications, setLoadingNotifications] = useState(false);
  const [syncingEngagement, setSyncingEngagement] = useState(false);
  const [syncSummary, setSyncSummary] = useState<string | null>(null);
  const [influPosts, setInfluPosts] = useState<InfluNetworkPost[]>([]);
  const [influFeaturedPost, setInfluFeaturedPost] = useState<InfluNetworkPost | null>(null);
  const [influSubscribersCount, setInfluSubscribersCount] = useState(0);
  const [influUniqueVisitorsCount, setInfluUniqueVisitorsCount] = useState(0);
  const [influSubscribed, setInfluSubscribed] = useState(false);
  const [focusedInfluPostId, setFocusedInfluPostId] = useState<string | null>(null);
  const [masterControls, setMasterControls] = useState<MasterAppControls>({
    maintenanceMode: false,
    maintenanceMessage: '',
    registrationsEnabled: true,
    aiCoachEnabled: true,
    liveStreamingEnabled: true,
    autoPromoteGlobalEnabled: true,
  });

  const userExitedAdminRef = useRef(false);
  const [showIntro, setShowIntro] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    if (window.location.pathname.startsWith('/admin')) return false;
    if (window.location.search.includes('google_auth=1')) return false;
    return true;
  });

  const openPlanModal = (highlight?: 'starter_500' | 'pro_1000') => {
    setHighlightedPlan(highlight);
    setPlanModalOpen(true);
  };

  const t: TranslationDict = getTranslations(language);

  const navigatePortal = useCallback((target: 'client' | 'admin') => {
    setPortalMode(target);
    const nextPath = target === 'admin' ? '/admin' : '/';
    if (typeof window !== 'undefined' && window.location.pathname !== nextPath) {
      window.history.pushState({ portalMode: target }, '', nextPath);
    }
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setPortalMode(window.location.pathname.startsWith('/admin') ? 'admin' : 'client');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Sync Tailwind dark class and RTL/LTR direction on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.dir = language === 'ar' ? 'rtl' : 'ltr';
    root.lang = language;
  }, [theme, language]);

  const loadWorkspaceData = useCallback(async () => {
    const [accRes, postRes, promoRes, notifRes, healthRes, influRes] = await Promise.all([
      api.getAccounts(),
      api.getPosts(),
      api.getPromotions().catch(() => ({ promotions: [] as PromotionCampaignRecord[] })),
      api.getNotifications().catch(() => ({ notifications: [] as AppNotification[], unreadCount: 0 })),
      api.getHealth().catch(() => null),
      api.getInfluNetworkFeed(false).catch(() => null),
    ]);
    setAccounts(accRes.accounts);
    setEnvReadiness(accRes.envReadiness);
    setDisabledPlatforms(accRes.disabledPlatforms || []);
    setCustomNetworks(accRes.customNetworks || []);
    setAppUrl(accRes.appUrl);
    setPosts(postRes.posts);
    setPromotions(promoRes.promotions || []);
    setNotifications(notifRes.notifications || []);
    setUnreadNotifCount(notifRes.unreadCount || 0);
    if (healthRes?.masterControls) {
      setMasterControls(healthRes.masterControls);
    }
    if (influRes) {
      setInfluPosts(influRes.posts || []);
      setInfluFeaturedPost(influRes.featuredAdminPost || null);
      setInfluSubscribersCount(influRes.subscriberCount || 0);
      setInfluUniqueVisitorsCount(influRes.uniqueVisitorsCount || 0);
      setInfluSubscribed(Boolean(influRes.isSubscribed));
    }
  }, []);

  const refreshInfluFeed = useCallback(async () => {
    try {
      const influRes = await api.getInfluNetworkFeed(false);
      setInfluPosts(influRes.posts || []);
      setInfluFeaturedPost(influRes.featuredAdminPost || null);
      setInfluSubscribersCount(influRes.subscriberCount || 0);
      setInfluUniqueVisitorsCount(influRes.uniqueVisitorsCount || 0);
      setInfluSubscribed(Boolean(influRes.isSubscribed));
    } catch {
      // ignore transient error
    }
  }, []);

  const refreshNotifications = useCallback(async () => {
    try {
      const nRes = await api.getNotifications();
      setNotifications(nRes.notifications || []);
      setUnreadNotifCount(nRes.unreadCount || 0);
    } catch {
      // ignore transient error
    }
  }, []);

  const handleSyncEngagement = useCallback(async () => {
    setSyncingEngagement(true);
    setSyncSummary(null);
    try {
      const res = await api.syncAllPostsEngagement();
      setPosts(res.posts);
      setSyncSummary(res.summary);
      await refreshNotifications();
    } catch (err: any) {
      setSyncSummary(err?.message || 'Erè pandan sync angajman.');
    } finally {
      setSyncingEngagement(false);
    }
  }, [refreshNotifications]);

  // Load public server health metadata and restore cookie session (e.g. after Google OAuth redirect)
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [health, sessionRes] = await Promise.all([
          api.getHealth(),
          api.getSession().catch(() => ({ authenticated: false as const, masterControls: undefined })),
        ]);
        if (!mounted) return;
        setAppUrl(health.appUrl);
        setEnvReadiness(health.envReadiness);
        if (sessionRes.masterControls) {
          setMasterControls(sessionRes.masterControls);
        } else if (health.masterControls) {
          setMasterControls(health.masterControls);
        }

        if (sessionRes.authenticated && sessionRes.user) {
          const isAdminAccount =
            sessionRes.user.role === 'super_admin' || sessionRes.user.role === 'admin';
          setUser(sessionRes.user);
          setWorkspaceStatus(isAdminAccount ? 'admin' : 'creator');
          if (isValidLanguage(sessionRes.user.preferredLanguage)) {
            setLanguage(sessionRes.user.preferredLanguage);
          }
          await loadWorkspaceData();
          if (mounted) {
            setAuthStage('workspace');
            if (isAdminAccount && !userExitedAdminRef.current) {
              setShowIntro(false);
              navigatePortal('admin');
            }
          }
        }
        if (typeof window !== 'undefined') {
          const qs = new URLSearchParams(window.location.search);
          if (qs.has('tranzak_status') || qs.has('requestId')) {
            const reqId = qs.get('requestId') || undefined;
            const ord = qs.get('orderId') || undefined;
            if (sessionRes.authenticated && (reqId || ord) && qs.get('tranzak_status') !== 'cancelled') {
              const verified = await api
                .verifyTranzakPayment({ requestId: reqId, orderId: ord })
                .catch(() => null);
              if (verified?.user && mounted) {
                setUser(verified.user);
              }
            }
            window.history.replaceState({}, '', window.location.pathname || '/');
          } else if (qs.has('moncash_status') || qs.has('transactionId') || qs.has('orderId')) {
            const txn = qs.get('transactionId') || undefined;
            const ord = qs.get('orderId') || undefined;
            if (sessionRes.authenticated && (txn || ord)) {
              const verified = await api
                .verifyMonCashPayment({ transactionId: txn, orderId: ord })
                .catch(() => null);
              if (verified?.user && mounted) {
                setUser(verified.user);
              }
            }
            window.history.replaceState({}, '', window.location.pathname || '/');
          } else if (window.location.search.includes('google_auth=1')) {
            window.history.replaceState({}, '', window.location.pathname || '/');
          }
        }
      } catch (err: any) {
        if (mounted) setBootError(err.message || 'Failed to reach Influ server.');
      } finally {
        if (mounted) setLoadingWorkspace(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [loadWorkspaceData, navigatePortal]);

  const handleAuthenticated = async (
    authedUser: UserProfile,
    isNewRegistration = false
  ) => {
    const isAdminAccount = authedUser.role === 'super_admin' || authedUser.role === 'admin';
    setUser(authedUser);
    setWorkspaceStatus(isAdminAccount ? 'admin' : 'creator');
    if (isValidLanguage(authedUser.preferredLanguage)) {
      setLanguage(authedUser.preferredLanguage);
    }
    setLoadingWorkspace(true);
    try {
      await loadWorkspaceData();
      if (isAdminAccount) {
        userExitedAdminRef.current = false;
        setShowIntro(false);
        setAuthStage('workspace');
        navigatePortal('admin');
      } else {
        setAuthStage(isNewRegistration ? 'networks' : 'workspace');
      }
    } finally {
      setLoadingWorkspace(false);
    }
  };

  const handleSignOut = async () => {
    await api.logout().catch(() => {});
    userExitedAdminRef.current = false;
    setSessionToken(null);
    setUser(null);
    setWorkspaceStatus('visitor');
    setAccounts([]);
    setPosts([]);
    setCustomNetworks([]);
    setPromotions([]);
    setDisabledPlatforms([]);
    setNotifications([]);
    setUnreadNotifCount(0);
    setInfluPosts([]);
    setInfluFeaturedPost(null);
    setInfluSubscribersCount(0);
    setInfluUniqueVisitorsCount(0);
    setInfluSubscribed(false);
    setFocusedInfluPostId(null);
    setDraftToLoad(null);
    setPlanModalOpen(false);
    setAuthStage('auth');
    setMobileNavOpen(false);
  };

  const handleChangeLanguage = async (nextLang: LanguageCode) => {
    setLanguage(nextLang);
    if (user) {
      try {
        const { user: updated } = await api.updateProfile({
          displayName: user.displayName,
          handle: user.handle,
          bio: user.bio,
          category: user.category,
          website: user.website,
          location: user.location,
          preferredLanguage: nextLang,
          avatarUrl: user.avatarUrl,
        });
        setUser(updated);
      } catch {
        // Keep local UI language active even if network sync fails
      }
    }
  };

  const handleAccountUpdated = (updated: ConnectedAccount) => {
    setAccounts((prev) => prev.map((a) => (a.platform === updated.platform ? updated : a)));
  };

  const handleAllAccountsUpdated = (updatedList: ConnectedAccount[]) => {
    setAccounts(updatedList);
  };

  const handlePostCreated = (created: PostRecord) => {
    setPosts((prev) => [created, ...prev]);
  };

  const handleDuplicateToComposer = (post: PostRecord) => {
    setDraftToLoad(post);
    setActiveTab('compose');
  };

  // Completely detached Super Admin portal (/admin) — zero client pages or client sidebar
  if (portalMode === 'admin') {
    return (
      <SuperAdminPortal
        currentUser={user}
        onAuthenticatedAdmin={async (adminUser) => {
          userExitedAdminRef.current = false;
          setUser(adminUser);
          setAuthStage('workspace');
          await loadWorkspaceData().catch(() => {});
        }}
        onExitToClient={() => {
          userExitedAdminRef.current = true;
          if (user) {
            setAuthStage('workspace');
            loadWorkspaceData().catch(() => {});
          } else {
            setAuthStage('auth');
          }
          navigatePortal('client');
        }}
        onSignedOut={() => {
          userExitedAdminRef.current = false;
          setSessionToken(null);
          setUser(null);
          setAccounts([]);
          setPosts([]);
          setDisabledPlatforms([]);
          setAuthStage('auth');
          navigatePortal('client');
        }}
      />
    );
  }

  const isAdminUser = user?.role === 'super_admin' || user?.role === 'admin';

  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'dashboard', label: 'Tablodbò', icon: LayoutDashboard },
    { id: 'influ_feed', label: 'Rezo INFLU & Google', icon: Globe },
    { id: 'compose', label: t.navCreatePost, icon: PenSquare },
    { id: 'history', label: t.navScheduledHistory, icon: CalendarClock },
    { id: 'live', label: t.navLiveStudio, icon: Radio },
    { id: 'accounts', label: t.navConnectedAccounts, icon: Link2 },
    { id: 'profile', label: t.navProfileNetworks, icon: UserCog },
    { id: 'analytics', label: t.navAnalytics, icon: BarChart3 },
    ...(isAdminUser
      ? [{ id: 'monetization' as NavTab, label: 'Monetizasyon & Admisyon', icon: Coins }]
      : []),
    ...(masterControls.aiCoachEnabled || isAdminUser
      ? [{ id: 'coach' as NavTab, label: 'Konseye IA', icon: Bot }]
      : []),
    { id: 'notifications', label: 'Notifikasyon', icon: Bell },
    { id: 'support', label: 'Sipò', icon: LifeBuoy },
    { id: 'about', label: 'Apropo', icon: Info },
    { id: 'settings', label: t.navSettings, icon: Settings },
  ];

  const activeNavMeta = navItems.find((n) => n.id === activeTab) || navItems[0];
  const allAvailablePlatforms = getAllAvailablePlatforms(customNetworks);
  const connectedCount = accounts.filter((a) => a.connected).length;

  useEffect(() => {
    const pageTitle = activeNavMeta?.label
      ? `${activeNavMeta.label} — INFLU`
      : 'INFLU — Multisocial Publishing & Live Studio';
    document.title = pageTitle;
    const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
    let canonicalEl = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonicalEl) {
      canonicalEl = document.createElement('link');
      canonicalEl.rel = 'canonical';
      document.head.appendChild(canonicalEl);
    }
    canonicalEl.href = canonicalUrl;
    const ogUrl = document.querySelector('meta[property="og:url"]') as HTMLMetaElement | null;
    if (ogUrl) ogUrl.content = canonicalUrl;
    const ogTitle = document.querySelector('meta[property="og:title"]') as HTMLMetaElement | null;
    if (ogTitle) ogTitle.content = pageTitle;
  }, [activeNavMeta?.label]);

  const handleChangeWorkspaceStatus = (next: WorkspaceStatusMode) => {
    if (next === 'admin' && !isAdminUser) {
      return;
    }
    setWorkspaceStatus(next);
  };

  if (loadingWorkspace && !user) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F17] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="h-5 w-32 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
          <div className="h-24 w-full bg-slate-100 dark:bg-slate-900 rounded-lg animate-pulse" />
          <div className="h-10 w-full bg-slate-100 dark:bg-slate-900 rounded-lg animate-pulse" />
        </div>
      </div>
    );
  }

  if (bootError && !user && authStage !== 'workspace') {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F17] flex items-center justify-center p-6">
        <div className="max-w-md bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3 text-center">
          <h1 className="text-base font-semibold text-slate-900 dark:text-white">
            Unable to load Influ workspace
          </h1>
          <p className="text-xs text-red-500">{bootError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  // Pre-Home Sign-In / Sign-Up Gate & Post-Registration Per-Network Onboarding
  if (authStage !== 'workspace' || !user) {
    return (
      <>
        {showIntro && <CinematicIntro onComplete={() => setShowIntro(false)} />}
        <AuthLandingGate
          stage={authStage === 'networks' && user ? 'networks' : 'auth'}
          user={user}
          accounts={accounts}
          customNetworks={customNetworks}
          appUrl={appUrl}
          theme={theme}
          language={language}
          t={t}
          onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          onChangeLanguage={handleChangeLanguage}
          onSignedIn={handleAuthenticated}
          onUserUpdated={setUser}
          onAccountUpdated={handleAccountUpdated}
          onRefreshAccounts={loadWorkspaceData}
          onCompleteOnboarding={() => setAuthStage('workspace')}
          onOpenAdminPortal={
            isAdminUser
              ? () => {
                  userExitedAdminRef.current = false;
                  navigatePortal('admin');
                }
              : undefined
          }
        />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 flex">
      {showIntro && <CinematicIntro onComplete={() => setShowIntro(false)} />}
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          onClick={() => setMobileNavOpen(false)}
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
        />
      )}

      {/* Left Sidebar (248px) — Client Pages Only */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-[248px] bg-white dark:bg-[#0F1520] border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-5 space-y-5 flex-1 overflow-y-auto">
          {/* Brand Wordmark */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                setActiveTab('dashboard');
                setMobileNavOpen(false);
              }}
              className="flex items-center gap-2.5 text-left"
            >
              <InfluLogo variant="compact" size="md" showTagline taglineText={t.tagline} />
            </button>

            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="lg:hidden p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Primary Navigation */}
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileNavOpen(false);
                    if (item.id === 'notifications') {
                      setLoadingNotifications(true);
                      api
                        .getNotifications()
                        .then((res) => {
                          setNotifications(res.notifications || []);
                          setUnreadNotifCount(res.unreadCount || 0);
                        })
                        .catch(() => {})
                        .finally(() => setLoadingNotifications(false));
                    }
                  }}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </div>
                  {item.id === 'influ_feed' && influPosts.length > 0 && (
                    <span
                      className={`text-[11px] font-mono tabular-nums ${
                        isActive ? 'text-indigo-100' : 'text-slate-400'
                      }`}
                    >
                      {influPosts.length}
                    </span>
                  )}
                  {item.id === 'accounts' && (
                    <span
                      className={`text-[11px] font-mono tabular-nums ${
                        isActive ? 'text-indigo-100' : 'text-slate-400'
                      }`}
                    >
                      {connectedCount}/{allAvailablePlatforms.length}
                    </span>
                  )}
                  {item.id === 'history' && posts.length > 0 && (
                    <span
                      className={`text-[11px] font-mono tabular-nums ${
                        isActive ? 'text-indigo-100' : 'text-slate-400'
                      }`}
                    >
                      {posts.length}
                    </span>
                  )}
                  {item.id === 'notifications' && unreadNotifCount > 0 && (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold font-mono flex items-center justify-center">
                      {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Creator Card */}
        {user && (
          <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0">
                <MediaThumb src={user.avatarUrl} alt={user.displayName} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                  {user.displayName}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {user.handle}
                </div>
              </div>
            </div>
            {!isAdminUser && !user.isVip ? (
              <button
                type="button"
                onClick={() => openPlanModal()}
                className={`w-full flex items-center justify-between gap-2 py-2 px-3 rounded-lg border text-xs font-semibold transition-colors ${
                  user.subscriptionStatus === 'active' && user.subscriptionPlan !== 'none'
                    ? 'bg-indigo-600/10 border-indigo-500/30 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-600/20'
                    : 'bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-300 hover:bg-amber-500/20'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 truncate">
                  <Crown className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {user.subscriptionStatus === 'active' &&
                    user.subscriptionPlan !== 'none'
                      ? `${PLAN_CATALOG[user.subscriptionPlan].priceHtg.toLocaleString()} Gdes · ${formatMultiCurrency(PLAN_CATALOG[user.subscriptionPlan].priceHtg).usdText}`
                      : 'Chwazi Plan (Gdes/USD)'}
                  </span>
                </span>
                <span className="text-[10px] uppercase tracking-wide shrink-0 opacity-80">
                  {user.subscriptionStatus === 'active' && user.subscriptionPlan !== 'none'
                    ? 'Plan'
                    : 'Aktive'}
                </span>
              </button>
            ) : (
              <div className="w-full flex items-center justify-between gap-2 py-2 px-3 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300 text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5 truncate">
                  <Crown className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">VIP Par Defo · Full Access</span>
                </span>
              </div>
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors min-w-0"
              >
                <UserCheck className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{t.switchAccount}</span>
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                title={t.signOutBtn}
                aria-label={t.signOutBtn}
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-red-500 hover:border-red-500/40 hover:bg-red-500/5 transition-colors shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
            {isAdminUser ? (
              <button
                type="button"
                onClick={() => {
                  userExitedAdminRef.current = false;
                  setMobileNavOpen(false);
                  navigatePortal('admin');
                }}
                className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-indigo-600/10 border border-indigo-500/30 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-600/20 transition-colors"
              >
                <Shield className="w-3.5 h-3.5 shrink-0" />
                <span>Ouvri Paj Admin (/admin)</span>
              </button>
            ) : (
              <button
                type="button"
                disabled
                title="Bouton Admin lan ouvè sèlman lè se email admin nan ki konekte"
                className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-[#0B0F17] text-xs font-medium text-slate-400 dark:text-slate-500 cursor-not-allowed"
              >
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Admin (Fèmen)</span>
              </button>
            )}
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Workspace Header */}
        <header className="h-14 px-4 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0F1520]/90 backdrop-blur-xs flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-xs min-w-0">
              <span className="text-slate-400 dark:text-slate-500 hidden sm:inline">
                Influ
              </span>
              <span className="text-slate-400 dark:text-slate-600 hidden sm:inline">/</span>
              <h1 className="font-display text-sm font-semibold text-slate-900 dark:text-white truncate">
                {activeNavMeta.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Notifikasyon */}
            <button
              type="button"
              onClick={() => {
                setActiveTab('notifications');
                setLoadingNotifications(true);
                api
                  .getNotifications()
                  .then((res) => {
                    setNotifications(res.notifications || []);
                    setUnreadNotifCount(res.unreadCount || 0);
                  })
                  .catch(() => {})
                  .finally(() => setLoadingNotifications(false));
              }}
              title="Notifikasyon"
              aria-label="Notifikasyon"
              className={`relative inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                activeTab === 'notifications'
                  ? 'border-indigo-500/40 bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Bell className="w-3.5 h-3.5 text-indigo-500" />
              <span className="hidden xl:inline">Notifikasyon</span>
              {unreadNotifCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold font-mono flex items-center justify-center">
                  {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                </span>
              )}
            </button>

            {/* Sipò */}
            <button
              type="button"
              onClick={() => setActiveTab('support')}
              title="Sipò"
              aria-label="Sipò"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                activeTab === 'support'
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <LifeBuoy className="w-3.5 h-3.5 text-emerald-500" />
              <span className="hidden md:inline">Sipò</span>
            </button>

            {/* Apropo */}
            <button
              type="button"
              onClick={() => setActiveTab('about')}
              title="Apropo INFLU"
              aria-label="Apropo"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                activeTab === 'about'
                  ? 'border-sky-500/40 bg-sky-500/15 text-sky-600 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Info className="w-3.5 h-3.5 text-sky-500" />
              <span className="hidden md:inline">Apropo</span>
            </button>

            {/* Konseye Enfliyansè IA */}
            {(masterControls.aiCoachEnabled || isAdminUser) && (
              <button
                type="button"
                onClick={() => setActiveTab('coach')}
                title="Konseye Enfliyansè IA"
                aria-label="Konseye Enfliyansè IA"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                  activeTab === 'coach'
                    ? 'border-indigo-500 bg-indigo-600 text-white'
                    : 'border-indigo-500/30 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/20'
                }`}
              >
                <Bot className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Konseye IA</span>
              </button>
            )}

            {/* Status Selector (Admin / Creator / Visitor) */}
            <div className="relative flex items-center">
              <span className="pointer-events-none absolute left-2.5 flex items-center">
                {workspaceStatus === 'admin' ? (
                  <Shield className="w-3.5 h-3.5 text-indigo-500" />
                ) : workspaceStatus === 'visitor' ? (
                  <Eye className="w-3.5 h-3.5 text-amber-500" />
                ) : (
                  <UserCheck className="w-3.5 h-3.5 text-emerald-500" />
                )}
              </span>
              <select
                aria-label="Estati Itilizatè"
                value={workspaceStatus}
                onChange={(e) => handleChangeWorkspaceStatus(e.target.value as WorkspaceStatusMode)}
                className="pl-8 pr-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131A26] text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="admin" disabled={!isAdminUser}>
                  {isAdminUser ? 'Estati: Admin' : 'Admin (Fèmen)'}
                </option>
                <option value="creator">Estati: Creator</option>
                <option value="visitor">Estati: Visitor</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label="Toggle color theme"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-indigo-500" />
              )}
            </button>

            {/* 20-Language Selector (Top-Right Slot) */}
            <div className="relative flex items-center">
              <Globe className="w-3.5 h-3.5 text-indigo-500 absolute left-2.5 pointer-events-none" />
              <select
                aria-label={t.languageLabel}
                value={language}
                onChange={(e) => handleChangeLanguage(e.target.value as LanguageCode)}
                className="pl-7 pr-2.5 py-1.5 text-xs font-semibold rounded-lg border border-indigo-500/40 bg-indigo-500/10 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 max-w-[140px]"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code} className="bg-white dark:bg-[#131A26]">
                    {lang.nativeName}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </header>

        {/* Global Maintenance Banner */}
        {masterControls.maintenanceMode && (
          <div className="px-4 sm:px-6 py-2.5 bg-amber-500/15 border-b border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs flex items-center justify-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              <strong>Mòd Antretyen Aktive:</strong> {masterControls.maintenanceMessage}
            </span>
          </div>
        )}

        {/* Workspace Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto pb-6">
          {user && activeTab === 'dashboard' && (
            <UserDashboard
              user={user}
              accounts={accounts}
              posts={posts}
              customNetworks={customNetworks}
              promotions={promotions}
              disabledPlatforms={disabledPlatforms}
              workspaceStatus={workspaceStatus}
              isAdminUser={isAdminUser}
              onChangeStatus={handleChangeWorkspaceStatus}
              onNavigateTab={(tab) => setActiveTab(tab)}
              onOpenPlanModal={openPlanModal}
              onOpenAdminPortal={() => {
                if (!isAdminUser) return;
                userExitedAdminRef.current = false;
                navigatePortal('admin');
              }}
              onPostsChange={setPosts}
              onPromotionsChange={setPromotions}
              onDuplicateToComposer={handleDuplicateToComposer}
            />
          )}

          {user && activeTab === 'influ_feed' && (
            <InfluNetworkPage
              user={user}
              posts={influPosts}
              featuredAdminPost={influFeaturedPost}
              subscriberCount={influSubscribersCount}
              uniqueVisitorsCount={influUniqueVisitorsCount}
              isSubscribed={influSubscribed}
              focusedPostId={focusedInfluPostId}
              onClearFocusedPost={() => setFocusedInfluPostId(null)}
              onUserUpdated={setUser}
              onRefreshFeed={refreshInfluFeed}
              onOpenMonetization={() => setActiveTab('monetization')}
            />
          )}

          {user && activeTab === 'compose' && (
            <PostComposer
              accounts={accounts}
              user={user}
              t={t}
              customNetworks={customNetworks}
              disabledPlatforms={disabledPlatforms}
              workspaceStatus={workspaceStatus}
              draftToLoad={draftToLoad}
              onClearDraftLoad={() => setDraftToLoad(null)}
              onPostCreated={handlePostCreated}
              onUserUpdated={setUser}
              onInfluPublished={refreshInfluFeed}
              onPromotionCreated={(campaign) =>
                setPromotions((prev) => [campaign, ...prev.filter((c) => c.id !== campaign.id)])
              }
              onNavigateAccounts={() => setActiveTab('accounts')}
              onOpenPlanModal={openPlanModal}
            />
          )}

          {user && activeTab === 'profile' && (
            <CreatorProfileHub
              user={user}
              accounts={accounts}
              customNetworks={customNetworks}
              t={t}
              onUserUpdated={setUser}
              onAccountUpdated={handleAccountUpdated}
              onAllAccountsUpdated={handleAllAccountsUpdated}
              onGoToCompose={() => setActiveTab('compose')}
            />
          )}

          {activeTab === 'accounts' && (
            <ConnectedAccountsHub
              accounts={accounts}
              user={user}
              customNetworks={customNetworks}
              disabledPlatforms={disabledPlatforms}
              isVisitor={workspaceStatus === 'visitor'}
              envReadiness={envReadiness}
              appUrl={appUrl}
              t={t}
              onAccountUpdated={handleAccountUpdated}
              onAllAccountsUpdated={handleAllAccountsUpdated}
              onRefreshAccounts={loadWorkspaceData}
              onNavigateProfileHub={() => setActiveTab('profile')}
              onOpenPlanModal={openPlanModal}
            />
          )}

          {activeTab === 'history' && (
            <QueueHistory
              posts={posts}
              accounts={accounts}
              user={user}
              customNetworks={customNetworks}
              t={t}
              onPostsChange={setPosts}
              onPromotionCreated={(campaign) =>
                setPromotions((prev) => [campaign, ...prev.filter((c) => c.id !== campaign.id)])
              }
              onEngagementSynced={() => {
                refreshNotifications();
              }}
              onDuplicateToComposer={handleDuplicateToComposer}
              onNavigateCompose={() => setActiveTab('compose')}
              onOpenPlanModal={openPlanModal}
            />
          )}

          {user && activeTab === 'live' && (
            <LiveStudio
              accounts={accounts}
              user={user}
              t={t}
              customNetworks={customNetworks}
              disabledPlatforms={disabledPlatforms}
              workspaceStatus={workspaceStatus}
              onPromotionCreated={(campaign) =>
                setPromotions((prev) => [campaign, ...prev.filter((c) => c.id !== campaign.id)])
              }
              onUserUpdated={setUser}
              onInfluPublished={refreshInfluFeed}
              onOpenPlanModal={openPlanModal}
              onNavigateAccounts={() => setActiveTab('accounts')}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsView
              posts={posts}
              accounts={accounts}
              customNetworks={customNetworks}
              promotions={promotions}
              t={t}
            />
          )}

          {user && activeTab === 'monetization' && isAdminUser && (
            <InfluMonetizationPage
              user={user}
              onUserUpdated={setUser}
              onOpenInfluFeed={() => setActiveTab('influ_feed')}
            />
          )}

          {user && activeTab === 'coach' && (
            <InfluencerCoachPage
              user={user}
              accounts={accounts}
              aiCoachEnabled={masterControls.aiCoachEnabled}
            />
          )}

          {activeTab === 'notifications' && (
            <NotificationsPage
              notifications={notifications}
              unreadCount={unreadNotifCount}
              loading={loadingNotifications}
              syncingEngagement={syncingEngagement}
              syncSummary={syncSummary}
              onSyncEngagement={handleSyncEngagement}
              onMarkAllRead={async () => {
                await api.markAllNotificationsRead().catch(() => {});
                setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
                setUnreadNotifCount(0);
              }}
              onMarkOneRead={async (id) => {
                await api.markNotificationRead(id).catch(() => {});
                setNotifications((prev) => {
                  const next = prev.map((n) => (n.id === id ? { ...n, isRead: true } : n));
                  setUnreadNotifCount(next.filter((n) => !n.isRead).length);
                  return next;
                });
              }}
            />
          )}

          {activeTab === 'support' && <SupportPage />}

          {activeTab === 'about' && (
            <AboutPage envReadiness={envReadiness} customNetworks={customNetworks} />
          )}

          {user && activeTab === 'settings' && (
            <SettingsView
              user={user}
              customNetworks={customNetworks}
              theme={theme}
              language={language}
              t={t}
              appUrl={appUrl}
              envReadiness={envReadiness}
              onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              onChangeLanguage={handleChangeLanguage}
              onUserUpdated={setUser}
              onOpenPlanModal={openPlanModal}
            />
          )}
        </main>

        {/* Sticky Magnetic INFLU Bottom Bar */}
        <InfluMagneticBar
          featuredPost={influFeaturedPost}
          subscriberCount={influSubscribersCount}
          isSubscribed={influSubscribed}
          onVisitInflu={() => setActiveTab('influ_feed')}
          onOpenFeaturedPost={(postId) => {
            setFocusedInfluPostId(postId);
            setActiveTab('influ_feed');
          }}
          onFeedUpdated={refreshInfluFeed}
        />
      </div>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />

      {user && (
        <PlanModal
          isOpen={planModalOpen}
          user={user}
          customNetworks={customNetworks}
          highlightedPlan={highlightedPlan}
          onClose={() => setPlanModalOpen(false)}
          onPlanUpdated={(updatedUser) => {
            setUser(updatedUser);
            loadWorkspaceData().catch(() => {});
          }}
        />
      )}
    </div>
  );
}
