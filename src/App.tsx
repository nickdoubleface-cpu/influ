import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Bot,
  CalendarClock,
  ChevronDown,
  Coins,
  Crown,
  Eye,
  Globe,
  Info,
  LayoutDashboard,
  LifeBuoy,
  Link2,
  LogOut,
  Menu,
  MessageCircle,
  Moon,
  PenSquare,
  Radio,
  Settings,
  Share2,
  Shield,
  ShieldCheck,
  Sun,
  UserCheck,
  UserCog,
  X,
} from 'lucide-react';
import { AdBannerSlot } from './components/AdBannerSlot';
import { AdRequestPage } from './components/AdRequestPage';
import { AnalyticsView } from './components/AnalyticsView';
import { AuthLandingGate } from './components/AuthLandingGate';
import { AuthModal } from './components/AuthModal';
import { ChristmasModeBanner } from './components/ChristmasModeBanner';
import { CinematicIntro } from './components/CinematicIntro';
import { ConnectedAccountsHub } from './components/ConnectedAccountsHub';
import { CreatorProfileHub } from './components/CreatorProfileHub';
import { CreditTopupModal } from './components/CreditTopupModal';
import { InfluLogo } from './components/InfluLogo';
import { InfluNetworkPage } from './components/InfluNetworkPage';
import { InfluencerCoachPage } from './components/InfluencerCoachModal';
import { LiveStudio } from './components/LiveStudio';
import { MediaThumb } from './components/MediaThumb';
import { PlanModal } from './components/PlanModal';
import { PostComposer } from './components/PostComposer';
import { PrivacyPolicyPage } from './components/PrivacyPolicyView';
import { QueueHistory } from './components/QueueHistory';
import { RealAppSharePanel } from './components/RealAppSharePanel';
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
  ContentMonetizationTxType,
  CreditPricingConfig,
  CustomNetworkDefinition,
  InfluNetworkPost,
  MasterAppControls,
  PLAN_CATALOG,
  PostRecord,
  PromotionCampaignRecord,
  SocialPlatform,
  SubscriptionPlanId,
  UserProfile,
} from './types';
import { formatMultiCurrency } from './utils/currency';
import { getAllAvailablePlatforms, isChristmasPlanActive } from './utils/planAccess';

type NavTab =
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
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [osMenuOpen, setOsMenuOpen] = useState(false);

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
  const [canonicalDomainUrl, setCanonicalDomainUrl] = useState<string>('https://influ.com');
  const [loadingWorkspace, setLoadingWorkspace] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);

  const [draftToLoad, setDraftToLoad] = useState<PostRecord | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'register'>('login');
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [highlightedPlan, setHighlightedPlan] = useState<
    Exclude<SubscriptionPlanId, 'none'> | undefined
  >(undefined);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [loadingNotifications, setLoadingNotifications] = useState(false);
  const [syncingEngagement, setSyncingEngagement] = useState(false);
  const [syncSummary, setSyncSummary] = useState<string | null>(null);
  const [tranzakBanner, setTranzakBanner] = useState<{
    tone: 'success' | 'warning' | 'info';
    message: string;
  } | null>(null);
  const [influPosts, setInfluPosts] = useState<InfluNetworkPost[]>([]);
  const [influFeaturedPost, setInfluFeaturedPost] = useState<InfluNetworkPost | null>(null);
  const [influSubscribersCount, setInfluSubscribersCount] = useState(0);
  const [influUniqueVisitorsCount, setInfluUniqueVisitorsCount] = useState(0);
  const [influSubscribed, setInfluSubscribed] = useState(false);
  const [focusedInfluPostId, setFocusedInfluPostId] = useState<string | null>(null);
  const [unreadDmCount, setUnreadDmCount] = useState(0);
  const [openDmSignal, setOpenDmSignal] = useState<{ nonce: number; postId?: string } | null>(null);
  const [monetizeSignal, setMonetizeSignal] = useState<{
    nonce: number;
    postId: string;
    action?: ContentMonetizationTxType;
  } | null>(null);
  const [shareAppModalOpen, setShareAppModalOpen] = useState(false);
  const [creditsBalance, setCreditsBalance] = useState<number>(0);
  const [creditPricing, setCreditPricing] = useState<CreditPricingConfig>({
    packPriceHtg: 50,
    packCredits: 10,
    creatorCosts: {
      publishPost: 3,
      publishInflu: 3,
      startLive: 5,
      autoPromote: 4,
      adRequest: 2,
    },
    otherAdminCosts: {
      publishPost: 3,
      publishInflu: 3,
      startLive: 5,
      autoPromote: 4,
      adRequest: 2,
    },
  });
  const [creditTopupOpen, setCreditTopupOpen] = useState(false);
  const [masterControls, setMasterControls] = useState<MasterAppControls>({
    maintenanceMode: false,
    maintenanceMessage: '',
    registrationsEnabled: true,
    aiCoachEnabled: true,
    liveStreamingEnabled: true,
    autoPromoteGlobalEnabled: true,
  });

  const userExitedAdminRef = useRef(false);
  const osMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!osMenuOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (osMenuRef.current && !osMenuRef.current.contains(e.target as Node)) {
        setOsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [osMenuOpen]);

  useEffect(() => {
    const handleOpenAdReq = () => setActiveTab('ad_request');
    window.addEventListener('influ:open-ad-request', handleOpenAdReq);
    return () => window.removeEventListener('influ:open-ad-request', handleOpenAdReq);
  }, []);

  const [showIntro, setShowIntro] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    if (window.location.pathname.startsWith('/admin')) return false;
    if (window.location.search.includes('google_auth=1')) return false;
    return true;
  });

  const openPlanModal = (highlight?: Exclude<SubscriptionPlanId, 'none'>) => {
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
    const [accRes, postRes, promoRes, notifRes, healthRes, influRes, dmRes, creditRes] = await Promise.all([
      api.getAccounts(),
      api.getPosts(),
      api.getPromotions().catch(() => ({ promotions: [] as PromotionCampaignRecord[] })),
      api.getNotifications().catch(() => ({ notifications: [] as AppNotification[], unreadCount: 0 })),
      api.getHealth().catch(() => null),
      api.getInfluNetworkFeed(false).catch(() => null),
      api.getInfluDmThreads().catch(() => null),
      api.getCreditPricing().catch(() => null),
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
    if (healthRes?.canonicalDomainUrl) {
      setCanonicalDomainUrl(healthRes.canonicalDomainUrl);
    }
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
    if (dmRes?.threads) {
      setUnreadDmCount(
        dmRes.threads.reduce((sum, th) => sum + Number(th.unreadCount || 0), 0)
      );
    }
    if (creditRes) {
      if (creditRes.pricing) setCreditPricing(creditRes.pricing);
      if (typeof creditRes.creditsBalance === 'number') {
        setCreditsBalance(creditRes.creditsBalance);
      }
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
      setSyncSummary(err?.message || 'Erè pandan aktyalizasyon angajman.');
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
        if (health.canonicalDomainUrl) {
          setCanonicalDomainUrl(health.canonicalDomainUrl);
        }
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
            const rawStatus = qs.get('tranzak_status') || 'pending';
            const reqId = qs.get('requestId') || undefined;
            const ord = qs.get('orderId') || undefined;
            let resolvedStatus = rawStatus;
            const isCreditOrder = Boolean(ord && ord.startsWith('CRD'));
            if (sessionRes.authenticated && (reqId || ord) && rawStatus !== 'cancelled') {
              if (isCreditOrder) {
                const creditVerified = await api
                  .verifyCreditPayment({ requestId: reqId, orderId: ord })
                  .catch(() => null);
                if (creditVerified?.wallet && mounted) {
                  setCreditsBalance(creditVerified.wallet.creditsBalance);
                  resolvedStatus = 'success';
                }
              } else {
                const verified = await api
                  .verifyTranzakPayment({ requestId: reqId, orderId: ord })
                  .catch(() => null);
                if (verified?.user && mounted) {
                  setUser(verified.user);
                  resolvedStatus = 'success';
                }
              }
            }
            if (mounted) {
              if (resolvedStatus === 'success') {
                setTranzakBanner({
                  tone: 'success',
                  message: isCreditOrder
                    ? 'Peman kredi ou a konfime! Kredi yo ajoute nan bous ou kounye a.'
                    : 'Peman Tranzak ou an konfime! Plan abònman ou an aktive kounye a.',
                });
              } else if (resolvedStatus === 'cancelled') {
                setTranzakBanner({
                  tone: 'warning',
                  message:
                    'Peman Tranzak la te anile. Ou ka chwazi yon lòt metòd peman oswa eseye ankò nenpòt ki lè.',
                });
              } else {
                setTranzakBanner({
                  tone: 'info',
                  message:
                    'Peman Tranzak ou an ap trete. Li ap aktive otomatikman kou li konfime.',
                });
              }
            }
            window.history.replaceState({}, '', window.location.pathname || '/');
          } else if (qs.has('moncash_status') || qs.has('transactionId') || qs.has('orderId')) {
            const txn = qs.get('transactionId') || undefined;
            const ord = qs.get('orderId') || undefined;
            const isCreditOrder = Boolean(ord && ord.startsWith('CRD'));
            if (sessionRes.authenticated && (txn || ord)) {
              if (isCreditOrder) {
                const creditVerified = await api
                  .verifyCreditPayment({ transactionId: txn, orderId: ord })
                  .catch(() => null);
                if (creditVerified?.wallet && mounted) {
                  setCreditsBalance(creditVerified.wallet.creditsBalance);
                  setTranzakBanner({
                    tone: 'success',
                    message: 'Peman MonCash pou kredi ou a konfime! Kredi yo ajoute nan bous ou.',
                  });
                }
              } else {
                const verified = await api
                  .verifyMonCashPayment({ transactionId: txn, orderId: ord })
                  .catch(() => null);
                if (verified?.user && mounted) {
                  setUser(verified.user);
                }
              }
            }
            window.history.replaceState({}, '', window.location.pathname || '/');
          } else if (qs.has('monetizePost')) {
            const targetPostId = qs.get('monetizePost') || '';
            const rawAction = qs.get('monetizeAction');
            const parsedAction: ContentMonetizationTxType =
              rawAction === 'unlock' ? 'unlock' : rawAction === 'boost' ? 'boost' : 'tip';
            if (targetPostId && mounted) {
              setActiveTab('influ_feed');
              setFocusedInfluPostId(targetPostId);
              setMonetizeSignal({ nonce: Date.now(), postId: targetPostId, action: parsedAction });
            }
            window.history.replaceState({}, '', window.location.pathname || '/');
          } else if (qs.has('dmPost')) {
            const targetPostId = qs.get('dmPost') || '';
            if (targetPostId && sessionRes.authenticated && mounted) {
              setActiveTab('influ_feed');
              setFocusedInfluPostId(targetPostId);
              setOpenDmSignal({ nonce: Date.now(), postId: targetPostId });
            }
            window.history.replaceState({}, '', window.location.pathname || '/');
          } else if (qs.has('openDm')) {
            if (sessionRes.authenticated && mounted) {
              setActiveTab('influ_feed');
              setOpenDmSignal({ nonce: Date.now() });
            }
            window.history.replaceState({}, '', window.location.pathname || '/');
          } else if (qs.has('openAdRequest') || window.location.pathname === '/ad-request') {
            if (mounted) {
              setActiveTab('ad_request');
            }
            window.history.replaceState({}, '', '/');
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
    setCreditsBalance(0);
    setCreditTopupOpen(false);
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

  const isAdminUser = user?.role === 'super_admin' || user?.role === 'admin';
  const isVisitorStatus = workspaceStatus === 'visitor';
  const isEffectiveAdminMode = isAdminUser && workspaceStatus === 'admin';

  // Sidebar navigation strictly filtered by Role & Status (zero duplicate utility tabs, zero admin controls for non-admins)
  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = isVisitorStatus
    ? [
        { id: 'dashboard', label: 'Tablodbò', icon: LayoutDashboard },
        { id: 'influ_feed', label: 'Rezo INFLU & Google', icon: Globe },
        { id: 'settings', label: t.navSettings, icon: Settings },
      ]
    : [
        { id: 'dashboard', label: 'Tablodbò', icon: LayoutDashboard },
        { id: 'influ_feed', label: 'Rezo INFLU & Google', icon: Globe },
        { id: 'compose', label: t.navCreatePost, icon: PenSquare },
        { id: 'history', label: t.navScheduledHistory, icon: CalendarClock },
        { id: 'profile', label: 'Pwofil', icon: UserCog },
        { id: 'analytics', label: t.navAnalytics, icon: BarChart3 },
        ...(isEffectiveAdminMode
          ? [
              { id: 'live' as NavTab, label: t.navLiveStudio, icon: Radio },
              { id: 'accounts' as NavTab, label: t.navConnectedAccounts, icon: Link2 },
              ...(masterControls.aiCoachEnabled || isAdminUser
                ? [{ id: 'coach' as NavTab, label: 'Konseye IA', icon: Bot }]
                : []),
            ]
          : []),
        { id: 'settings', label: t.navSettings, icon: Settings },
      ];

  const osSecondaryTabs: Array<{ id: NavTab; label: string }> = [
    { id: 'notifications', label: 'Notifikasyon' },
    { id: 'support', label: 'Sipò' },
    { id: 'about', label: 'Apropo' },
    { id: 'privacy', label: 'Politik Konfidansyalite' },
    { id: 'ad_request', label: 'Mande Piblisite' },
    ...(isAdminUser ? [{ id: 'coach' as NavTab, label: 'Konseye IA' }] : []),
  ];

  const activeNavMeta =
    navItems.find((n) => n.id === activeTab) ||
    osSecondaryTabs.find((n) => n.id === activeTab) ||
    navItems[0];
  const allAvailablePlatforms = getAllAvailablePlatforms(customNetworks);
  const connectedCount = accounts.filter((a) => a.connected).length;

  useEffect(() => {
    if (workspaceStatus === 'admin' && !isAdminUser) {
      setWorkspaceStatus('creator');
    }
  }, [workspaceStatus, isAdminUser]);

  useEffect(() => {
    const allowedIds = new Set<NavTab>([
      ...navItems.map((n) => n.id),
      'notifications',
      'support',
      'about',
      'privacy',
      'ad_request',
      ...(isAdminUser ? (['coach'] as NavTab[]) : []),
    ]);
    if (!allowedIds.has(activeTab)) {
      setActiveTab('dashboard');
    }
  }, [activeTab, workspaceStatus, isAdminUser]);

  useEffect(() => {
    const pageTitle =
      portalMode === 'admin'
        ? 'Admin Portal — INFLU'
        : activeNavMeta?.label
          ? `${activeNavMeta.label} — INFLU`
          : 'INFLU — Multisocial Publishing & Live Studio';
    document.title = pageTitle;
    const baseCanonical = (canonicalDomainUrl || window.location.origin).replace(/\/+$/, '');
    const canonicalUrl = `${baseCanonical}${window.location.pathname}`;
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
  }, [activeNavMeta?.label, portalMode, canonicalDomainUrl]);

  const handleChangeWorkspaceStatus = (next: WorkspaceStatusMode) => {
    if (next === 'admin' && !isAdminUser) {
      return;
    }
    if (next === 'visitor') {
      setOpenDmSignal(null);
    }
    setWorkspaceStatus(next);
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
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 flex relative">
      {showIntro && <CinematicIntro onComplete={() => setShowIntro(false)} />}
      {!isAdminUser && (
        <div className="influ-snow-layer" aria-hidden="true">
          {[
            { left: '6%', size: 5, delay: '0s', duration: '14s' },
            { left: '14%', size: 4, delay: '3s', duration: '17s' },
            { left: '23%', size: 6, delay: '1.5s', duration: '15s' },
            { left: '32%', size: 4, delay: '6s', duration: '19s' },
            { left: '41%', size: 5, delay: '2s', duration: '16s' },
            { left: '52%', size: 6, delay: '4.5s', duration: '14s' },
            { left: '61%', size: 4, delay: '1s', duration: '18s' },
            { left: '70%', size: 5, delay: '5s', duration: '15s' },
            { left: '79%', size: 4, delay: '2.5s', duration: '17s' },
            { left: '88%', size: 6, delay: '0.8s', duration: '16s' },
            { left: '95%', size: 4, delay: '4s', duration: '18s' },
          ].map((flake, idx) => (
            <span
              key={idx}
              className="influ-snowflake"
              style={{
                left: flake.left,
                width: `${flake.size}px`,
                height: `${flake.size}px`,
                animationDelay: flake.delay,
                animationDuration: flake.duration,
              }}
            />
          ))}
        </div>
      )}
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          onClick={() => setMobileNavOpen(false)}
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
        />
      )}

      {/* Left Sidebar (248px) — Client Pages Only (collapsible on desktop & mobile via 3-bar menu) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-[248px] bg-white dark:bg-[#0F1520] border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between transition-all duration-200 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        } ${
          desktopSidebarOpen
            ? 'lg:static lg:translate-x-0'
            : 'lg:hidden'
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
            {!isVisitorStatus && (!isAdminUser && !user.isVip ? (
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
            ))}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setAuthInitialMode('login');
                  setAuthModalOpen(true);
                }}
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
            {isAdminUser && (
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
            )}
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Workspace Header — [☰] [☀] | [<OS>] [🔔] [Estati] [Lang] ([💬 Mesaj] for non-visitors) */}
        <header className="h-14 px-4 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0F1520]/90 backdrop-blur-xs flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
                  setDesktopSidebarOpen((prev) => !prev);
                } else {
                  setMobileNavOpen((prev) => !prev);
                }
              }}
              className="p-2 -ml-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Meni navigasyon"
              title="Meni navigasyon"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? 'Mòd Klè (Light)' : 'Mòd Nwa (Dark)'}
              title={theme === 'dark' ? 'Mòd Klè (Light)' : 'Mòd Nwa (Dark)'}
              data-testid="theme-sun-toggle"
              className="p-2 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131A26] hover:bg-amber-500/10 hover:border-amber-400/50 transition-colors shrink-0"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-indigo-500" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Consolidated <OS> Control Menu (Moved to Mesaj's previous slot) */}
            <div className="relative" ref={osMenuRef}>
              <button
                type="button"
                onClick={() => setOsMenuOpen((prev) => !prev)}
                aria-expanded={osMenuOpen}
                aria-haspopup="menu"
                data-testid="os-menu-button"
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-bold tracking-wide transition-colors whitespace-nowrap shrink-0 ${
                  osMenuOpen
                    ? 'border-indigo-500 bg-indigo-600 text-white'
                    : 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-[#131A26] text-slate-900 dark:text-white hover:border-indigo-500'
                }`}
              >
                <span className="font-mono">&lt;OS&gt;</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-80" />
              </button>

              {osMenuOpen && (
                <div
                  role="menu"
                  className="absolute left-0 mt-2 w-56 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A26] shadow-2xl p-1.5 z-50 space-y-0.5 text-xs"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOsMenuOpen(false);
                      setShareAppModalOpen(true);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left font-medium text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/10 transition-colors"
                  >
                    <Share2 className="w-4 h-4 shrink-0" />
                    <span>Pataje App</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOsMenuOpen(false);
                      setActiveTab('support');
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <LifeBuoy className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>Sipò</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOsMenuOpen(false);
                      setActiveTab('about');
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <Info className="w-4 h-4 text-sky-500 shrink-0" />
                    <span>Apropo INFLU</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOsMenuOpen(false);
                      setActiveTab('privacy');
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <ShieldCheck className="w-4 h-4 text-indigo-500 shrink-0" />
                    <span>Politik Konfidansyalite</span>
                  </button>

                  {isAdminUser && (
                    <div className="pt-1 mt-1 border-t border-slate-200 dark:border-slate-800 space-y-0.5">
                      {(masterControls.aiCoachEnabled || isAdminUser) && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setOsMenuOpen(false);
                            setActiveTab('coach');
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left font-semibold text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/10 transition-colors"
                        >
                          <Bot className="w-4 h-4 shrink-0" />
                          <span>Konseye IA</span>
                        </button>
                      )}
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setOsMenuOpen(false);
                          userExitedAdminRef.current = false;
                          navigatePortal('admin');
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left font-semibold text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/10 transition-colors"
                      >
                        <Shield className="w-4 h-4 shrink-0" />
                        <span>Paj Admin (/admin)</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Notification Bell Icon */}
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
              className={`relative p-2 rounded-full border transition-colors shrink-0 ${
                activeTab === 'notifications'
                  ? 'border-indigo-500/40 bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Bell className="w-4 h-4 text-indigo-500" />
              {unreadNotifCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold font-mono flex items-center justify-center">
                  {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                </span>
              )}
            </button>

            {/* Status Selector (Admin hidden completely from non-admins) */}
            <div className="relative flex items-center">
              <span className="pointer-events-none absolute left-2.5 flex items-center">
                {workspaceStatus === 'admin' && isAdminUser ? (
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
                {isAdminUser && <option value="admin">Estati: Admin</option>}
                <option value="creator">Estati: Creator</option>
                <option value="visitor">Estati: Visitor</option>
              </select>
            </div>

            {/* 20-Language Selector */}
            <div className="relative flex items-center">
              <Globe className="w-3.5 h-3.5 text-indigo-500 absolute left-2.5 pointer-events-none" />
              <select
                aria-label={t.languageLabel}
                value={language}
                onChange={(e) => handleChangeLanguage(e.target.value as LanguageCode)}
                className="pl-7 pr-2 py-1.5 text-xs font-semibold rounded-lg border border-indigo-500/40 bg-indigo-500/10 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 max-w-[125px]"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code} className="bg-white dark:bg-[#131A26]">
                    {lang.nativeName}
                  </option>
                ))}
              </select>
            </div>

            {/* Credit Wallet Badge for Creators AND Delegated Admins (Super Admin Exempt) */}
            {user && user.role !== 'super_admin' && (
              <button
                type="button"
                onClick={() => setCreditTopupOpen(true)}
                title="Bous Kredi Piblikasyon — Klike pou rechaje"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-mono font-bold transition-colors whitespace-nowrap shrink-0 ${
                  creditsBalance < (user.role === 'admin' ? creditPricing.otherAdminCosts.publishPost : creditPricing.creatorCosts.publishPost)
                    ? 'border-rose-500/40 bg-rose-500/15 text-rose-600 dark:text-rose-300 hover:bg-rose-500/25'
                    : 'border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300 hover:bg-amber-500/25'
                }`}
              >
                <Coins className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span>{creditsBalance} kr</span>
              </button>
            )}

            {/* Top-Right Messenger-style Message Icon (Hidden completely for Visitor status, placed in OS's previous slot) */}
            {!isVisitorStatus && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('influ_feed');
                  setOpenDmSignal({ nonce: Date.now() });
                }}
                title="Mesaj Prive (Messenger ID)"
                aria-label="Mesaj Prive"
                data-testid="header-messages-button"
                className={`relative p-2 rounded-full border transition-colors shrink-0 ${
                  activeTab === 'influ_feed'
                    ? 'border-[#0084FF]/40 bg-[#0084FF]/15 text-[#0084FF]'
                    : 'border-slate-200 dark:border-slate-700 text-[#0084FF] hover:bg-[#0084FF]/10'
                }`}
              >
                <MessageCircle className="w-4 h-4" />
                {unreadDmCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold font-mono flex items-center justify-center">
                    {unreadDmCount > 9 ? '9+' : unreadDmCount}
                  </span>
                )}
              </button>
            )}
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
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto pb-6 relative z-10">
          {tranzakBanner && (
            <div
              className={`mb-4 px-4 py-3 rounded-xl border text-xs flex items-center justify-between gap-3 ${
                tranzakBanner.tone === 'success'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                  : tranzakBanner.tone === 'warning'
                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300'
                    : 'bg-indigo-500/10 border-indigo-500/30 text-indigo-700 dark:text-indigo-300'
              }`}
            >
              <span>{tranzakBanner.message}</span>
              <button
                type="button"
                onClick={() => setTranzakBanner(null)}
                aria-label="Fèmen mesaj peman"
                className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          {user && !isAdminUser && (
            <ChristmasModeBanner
              user={user}
              onOpenPlanModal={openPlanModal}
              onOpenShareApp={() => setShareAppModalOpen(true)}
            />
          )}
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
              onOpenAuth={(mode) => {
                setAuthInitialMode(mode || 'login');
                setAuthModalOpen(true);
              }}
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
              isVisitor={isVisitorStatus}
              creditsBalance={creditsBalance}
              creditPricing={creditPricing}
              onCreditsBalanceChange={setCreditsBalance}
              onOpenCreditTopup={() => setCreditTopupOpen(true)}
              posts={influPosts}
              featuredAdminPost={influFeaturedPost}
              subscriberCount={influSubscribersCount}
              uniqueVisitorsCount={influUniqueVisitorsCount}
              isSubscribed={influSubscribed}
              focusedPostId={focusedInfluPostId}
              openDmSignal={isVisitorStatus ? null : openDmSignal}
              initialMonetizeSignal={monetizeSignal}
              onClearMonetizeSignal={() => setMonetizeSignal(null)}
              onClearFocusedPost={() => setFocusedInfluPostId(null)}
              onUnreadDmCountChange={setUnreadDmCount}
              onOpenShareApp={() => setShareAppModalOpen(true)}
              onRequestAd={() => setActiveTab('ad_request')}
              onUserUpdated={setUser}
              onRefreshFeed={refreshInfluFeed}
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
              creditsBalance={creditsBalance}
              creditPricing={creditPricing}
              onCreditsBalanceChange={setCreditsBalance}
              onOpenCreditTopup={() => setCreditTopupOpen(true)}
              onNavigateFeed={() => setActiveTab('influ_feed')}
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
              creditsBalance={creditsBalance}
              creditPricing={creditPricing}
              onCreditsBalanceChange={setCreditsBalance}
              onOpenCreditTopup={() => setCreditTopupOpen(true)}
              onOpenShareApp={() => setShareAppModalOpen(true)}
              onGoToFeed={() => setActiveTab('influ_feed')}
              onUserUpdated={setUser}
              onAccountUpdated={handleAccountUpdated}
              onAllAccountsUpdated={handleAllAccountsUpdated}
              onGoToCompose={() => setActiveTab('compose')}
              onOpenPlanModal={openPlanModal}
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
              onCreditsBalanceChange={setCreditsBalance}
              onOpenCreditTopup={() => setCreditTopupOpen(true)}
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
              creditsBalance={creditsBalance}
              creditPricing={creditPricing}
              onCreditsBalanceChange={setCreditsBalance}
              onOpenCreditTopup={() => setCreditTopupOpen(true)}
              onNavigateFeed={() => setActiveTab('influ_feed')}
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

          {activeTab === 'privacy' && (
            <PrivacyPolicyPage onOpenSupport={() => setActiveTab('support')} />
          )}

          {activeTab === 'ad_request' && (
            <AdRequestPage
              user={user}
              creditsBalance={creditsBalance}
              creditPricing={creditPricing}
              onCreditsBalanceChange={setCreditsBalance}
              onOpenCreditTopup={() => setCreditTopupOpen(true)}
              onBack={() => setActiveTab('dashboard')}
            />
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
              isVisitor={isVisitorStatus}
              magneticBarProps={{
                featuredPost: influFeaturedPost,
                subscriberCount: influSubscribersCount,
                isSubscribed: influSubscribed,
                onVisitInflu: () => setActiveTab('influ_feed'),
                onOpenFeaturedPost: (postId) => {
                  setFocusedInfluPostId(postId);
                  setActiveTab('influ_feed');
                },
                onFeedUpdated: refreshInfluFeed,
              }}
              onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              onChangeLanguage={handleChangeLanguage}
              onUserUpdated={setUser}
              onOpenPlanModal={openPlanModal}
              onNavigateProfile={() => setActiveTab('profile')}
            />
          )}
        </main>

        {/* Bottom Sequential Auto-Looping Ads Mini-Screen + Top Request Button */}
        {activeTab !== 'ad_request' && (
          <AdBannerSlot
            placement="all"
            bottomLoop
            onRequestAd={() => setActiveTab('ad_request')}
          />
        )}
      </div>

      <AuthModal
        isOpen={authModalOpen}
        initialMode={authInitialMode}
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

      {user && user.role !== 'super_admin' && (
        <CreditTopupModal
          isOpen={creditTopupOpen}
          user={user}
          creditsBalance={creditsBalance}
          pricing={creditPricing}
          onClose={() => setCreditTopupOpen(false)}
          onCreditsUpdated={(nextBalance) => {
            setCreditsBalance(nextBalance);
            loadWorkspaceData().catch(() => {});
          }}
        />
      )}

      {user && shareAppModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Pataje Aplikasyon INFLU"
        >
          <div className="w-full max-w-lg bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <Share2 className="w-4 h-4 text-[#1877F2]" />
                <span>Pataje Aplikasyon INFLU la</span>
              </div>
              <button
                type="button"
                onClick={() => setShareAppModalOpen(false)}
                aria-label="Fèmen"
                className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Voye lyen aplikasyon INFLU la sou WhatsApp, Facebook, Telegram oswa kopye lyen pèsonèl ou a (<span className="font-mono font-semibold text-amber-600 dark:text-amber-400">+1 Kredi pou chak pataj verifye</span>).
            </p>
            <RealAppSharePanel
              alwaysShowShareControls
              isUnlocked={
                isAdminUser ||
                isChristmasPlanActive(user) ||
                Boolean(user.canPublishToInflu)
              }
              onUnlocked={(updatedUser) => {
                setUser(updatedUser);
                loadWorkspaceData().catch(() => {});
              }}
              onCreditsAwarded={(nextBal) => {
                setCreditsBalance(nextBal);
                loadWorkspaceData().catch(() => {});
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
