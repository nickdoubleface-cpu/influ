import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Crown,
  ExternalLink,
  HelpCircle,
  Link2,
  Link2Off,
  Lock,
  Mail,
  Plus,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Zap,
} from 'lucide-react';
import { TranslationDict } from '../i18n';
import { api } from '../lib/api';
import {
  ConnectedAccount,
  CustomNetworkDefinition,
  EmailDiscoveryResult,
  FacebookPageInfo,
  PLAN_CATALOG,
  SocialPlatform,
  UserProfile,
} from '../types';
import { CURRENCY_CONVERSION_NOTE, formatMultiCurrency } from '../utils/currency';
import { resolveChannelUrl } from '../utils/channelUrl';
import {
  getAllAvailablePlatforms,
  getPlatformSpecSafe,
  getUserAllowedPlatforms,
  hasFullPlanAccess,
} from '../utils/planAccess';
import { NativeNetworkAuthModal } from './NativeNetworkAuthModal';
import { getPlatformColorClass, PlatformIcon } from './PlatformIcon';

interface ConnectedAccountsHubProps {
  accounts: ConnectedAccount[];
  user?: UserProfile | null;
  customNetworks?: CustomNetworkDefinition[];
  disabledPlatforms?: SocialPlatform[];
  isVisitor?: boolean;
  envReadiness: Partial<Record<SocialPlatform, boolean>>;
  appUrl: string;
  t: TranslationDict;
  onAccountUpdated: (account: ConnectedAccount) => void;
  onAllAccountsUpdated: (accounts: ConnectedAccount[]) => void;
  onRefreshAccounts: () => void;
  onNavigateProfileHub: () => void;
  onOpenPlanModal?: (highlight?: 'starter_500' | 'pro_1000') => void;
}

export const ConnectedAccountsHub: React.FC<ConnectedAccountsHubProps> = ({
  accounts,
  user = null,
  customNetworks = [],
  disabledPlatforms = [],
  isVisitor = false,
  envReadiness,
  appUrl,
  t,
  onAccountUpdated,
  onAllAccountsUpdated,
  onRefreshAccounts,
  onNavigateProfileHub,
  onOpenPlanModal,
}) => {
  const [modalPlatform, setModalPlatform] = useState<SocialPlatform | null>(null);
  const [connectingAll, setConnectingAll] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fbPages, setFbPages] = useState<FacebookPageInfo[]>([]);
  const [switchingPage, setSwitchingPage] = useState(false);
  const [syncingPages, setSyncingPages] = useState(false);
  const [linkingIgBusiness, setLinkingIgBusiness] = useState(false);
  const [fbSyncStatus, setFbSyncStatus] = useState<string | null>(null);
  const [portalEmail, setPortalEmail] = useState(user?.email || '');
  const [discovering, setDiscovering] = useState(false);
  const [discoveryResult, setDiscoveryResult] = useState<EmailDiscoveryResult | null>(null);
  const [verifyingIg, setVerifyingIg] = useState(false);
  const [igVerifyResult, setIgVerifyResult] = useState<{
    isProfessional: boolean;
    accountType: string;
    message: string;
  } | null>(null);
  const [showIgGuide, setShowIgGuide] = useState(false);

  useEffect(() => {
    if (user?.email) {
      setPortalEmail(user.email);
    }
  }, [user?.email]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const origin = event.origin;
      if (
        origin !== window.location.origin &&
        !origin.endsWith('.run.app') &&
        !origin.includes('localhost')
      ) {
        return;
      }
      if (event.data?.type === 'INFLU_SOCIAL_OAUTH_SUCCESS') {
        onRefreshAccounts();
        loadFbPages();
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onRefreshAccounts]);

  const loadFbPages = () => {
    api
      .getFacebookPages()
      .then(({ pages }) => setFbPages(pages))
      .catch(() => {});
  };

  useEffect(() => {
    const fbConnected = accounts.some((a) => a.platform === 'facebook' && a.connected);
    if (fbConnected) {
      loadFbPages();
    } else {
      setFbPages([]);
    }
  }, [accounts]);

  const allAvailablePlatforms = getAllAvailablePlatforms(customNetworks);
  const allowedPlatforms = getUserAllowedPlatforms(user, disabledPlatforms, customNetworks);
  const allowedSet = new Set(allowedPlatforms);
  const isAdminOrVip =
    user?.role === 'super_admin' || user?.role === 'admin' || Boolean(user?.isVip);
  const fullAccess = hasFullPlanAccess(user);

  const openConnectFlow = (platform: SocialPlatform) => {
    setErrorMsg(null);
    if (isVisitor) {
      setErrorMsg('Ou nan mòd Visitor (lekti sèlman). Chanje estati sou Creator pou konekte rezo.');
      return;
    }
    if (!allowedSet.has(platform)) {
      onOpenPlanModal?.(user?.subscriptionPlan === 'starter_500' ? 'pro_1000' : 'starter_500');
      return;
    }
    setModalPlatform(platform);
  };

  const handleDiscoverByEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isVisitor) {
      setErrorMsg('Ou nan mòd Visitor (lekti sèlman). Chanje estati sou Creator pou eskane kont.');
      return;
    }
    setDiscovering(true);
    setErrorMsg(null);
    try {
      const res = await api.discoverAccountsByEmail(portalEmail.trim() || undefined);
      setDiscoveryResult(res);
      onAllAccountsUpdated(res.accounts);
      loadFbPages();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setDiscovering(false);
    }
  };

  const handleLaunchDiscoveryOAuth = (platform: SocialPlatform, oauthUrl: string | null) => {
    if (isVisitor) {
      setErrorMsg('Ou nan mòd Visitor (lekti sèlman). Chanje estati sou Creator pou konekte rezo.');
      return;
    }
    if (!allowedSet.has(platform)) {
      onOpenPlanModal?.(user?.subscriptionPlan === 'starter_500' ? 'pro_1000' : 'starter_500');
      return;
    }
    if (oauthUrl) {
      window.open(oauthUrl, `oauth_${platform}`, 'width=600,height=720');
      return;
    }
    openConnectFlow(platform);
  };

  const handleConnectAll = async () => {
    if (isVisitor) {
      setErrorMsg('Ou nan mòd Visitor (lekti sèlman). Chanje estati sou Creator pou konekte tout rezo.');
      return;
    }
    if (allowedPlatforms.length === 0) {
      onOpenPlanModal?.('pro_1000');
      return;
    }
    setConnectingAll(true);
    setErrorMsg(null);
    try {
      const { accounts: updated } = await api.connectAllAccounts();
      onAllAccountsUpdated(updated);
    } catch (err: any) {
      if (err?.code === 'PLAN_REQUIRED' || err?.code === 'PLAN_UPGRADE_REQUIRED') {
        onOpenPlanModal?.('pro_1000');
      }
      setErrorMsg(err.message);
    } finally {
      setConnectingAll(false);
    }
  };

  const handleSelectFacebookPage = async (pageId: string) => {
    setSwitchingPage(true);
    setErrorMsg(null);
    try {
      const { account, pages } = await api.selectFacebookPage(pageId);
      setFbPages(pages);
      onAccountUpdated(account);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setSwitchingPage(false);
    }
  };

  const handleSyncFacebookAccounts = async () => {
    setSyncingPages(true);
    setErrorMsg(null);
    setFbSyncStatus(null);
    try {
      const res = await api.syncFacebookAccountsV27();
      setFbPages(res.pages);
      if (res.account) {
        onAccountUpdated(res.account);
      }
      setFbSyncStatus(`Synced ${res.pages.length} Facebook Page(s).`);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setSyncingPages(false);
    }
  };

  const handleLinkInstagramBusiness = async (pageId: string) => {
    setLinkingIgBusiness(true);
    setErrorMsg(null);
    setFbSyncStatus(null);
    try {
      const res = await api.resolvePageInstagramBusinessV27(pageId);
      setFbPages(res.pages);
      if (res.instagramAccount) {
        onAccountUpdated(res.instagramAccount);
      }
      setFbSyncStatus(
        `Linked Instagram Business (${res.instagram_business_account.username})`
      );
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLinkingIgBusiness(false);
    }
  };

  const handleVerifyInstagramProfessional = async () => {
    setVerifyingIg(true);
    setErrorMsg(null);
    try {
      const res = await api.verifyInstagramProfessional();
      if (res.account) {
        onAccountUpdated(res.account);
      }
      setIgVerifyResult({
        isProfessional: res.isProfessional,
        accountType: res.accountType,
        message: res.message,
      });
      if (!res.isProfessional) {
        setShowIgGuide(true);
      }
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setVerifyingIg(false);
    }
  };

  const handleDisconnect = async (platform: SocialPlatform) => {
    if (isVisitor) {
      setErrorMsg('Ou nan mòd Visitor (lekti sèlman).');
      return;
    }
    try {
      const { account } = await api.disconnectAccount(platform);
      onAccountUpdated(account);
      if (platform === 'instagram') {
        setIgVerifyResult(null);
      }
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const connectedCount = accounts.filter((a) => a.connected).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            {t.connectedAccountsTitle}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {connectedCount}/{accounts.length} {t.connectedLabel} · {t.connectedAccountsSub}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onNavigateProfileHub}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{t.editNetworkBtn}</span>
          </button>
          <button
            type="button"
            disabled={connectingAll}
            onClick={handleConnectAll}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>{connectingAll ? 'Connecting...' : t.connectAllNetworks}</span>
          </button>
        </div>
      </div>

      {errorMsg && !modalPlatform && (
        <div className="px-4 py-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-500">
          {errorMsg}
        </div>
      )}

      {/* Subscription Plan Banner (500 Gdes vs 1,000 Gdes + Multi-Currency) */}
      <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-500 shrink-0">
            <Crown className="w-4 h-4" />
          </div>
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-semibold text-slate-900 dark:text-white">
                {user?.role === 'super_admin' || user?.role === 'admin'
                  ? 'Admin VIP Par Defo · Full Access'
                  : user?.isVip
                    ? 'Kont VIP · Full Access'
                    : user?.subscriptionStatus === 'active' && user.subscriptionPlan !== 'none'
                      ? `${PLAN_CATALOG[user.subscriptionPlan].name} (${formatMultiCurrency(PLAN_CATALOG[user.subscriptionPlan].priceHtg).fullText})`
                      : 'Pa gen plan abònman aktif'}
              </span>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                {allowedPlatforms.length}/{allAvailablePlatforms.length} Rezo Otorize
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {fullAccess
                ? 'Foul aksè aktif: tout rezo yo (ak nouvo rezo admin ajoute), Live Streaming, ak Pwomosyon Otomatik debloke.'
                : user?.subscriptionPlan === 'starter_500' && user.subscriptionStatus === 'active'
                  ? `Plan ${formatMultiCurrency(500).fullText} bay piblikasyon konteni sèlman sou YouTube, X ak Twitch. Pase nan ${formatMultiCurrency(1000).fullText} pou Live + Pwomosyon + tout rezo yo.`
                  : `Chwazi ${formatMultiCurrency(500).fullText} (YouTube, X, Twitch) oswa ${formatMultiCurrency(1000).fullText} (Full Access).`}
            </p>
            <p className="text-[11px] font-mono text-slate-400 dark:text-slate-500">
              {CURRENCY_CONVERSION_NOTE}
            </p>
          </div>
        </div>

        {onOpenPlanModal && !isAdminOrVip && (
          <button
            type="button"
            onClick={() =>
              onOpenPlanModal(user?.subscriptionPlan === 'starter_500' ? 'pro_1000' : 'starter_500')
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold whitespace-nowrap transition-colors"
          >
            <Crown className="w-3.5 h-3.5" />
            <span>
              {user?.subscriptionPlan === 'pro_1000' && user.subscriptionStatus === 'active'
                ? 'Jere Plan'
                : user?.subscriptionPlan === 'starter_500'
                  ? 'Upgrade a 1,000 Gdes ($1.43 USD)'
                  : 'Chwazi Plan'}
            </span>
          </button>
        )}
      </div>

      {/* Email Identity Portal Discovery */}
      <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-500 shrink-0">
              <Mail className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Email Portal Account Discovery
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Use your signed-in email to scan your channels (YouTube, Facebook Pages, Instagram, Pinterest) and connect across all {allAvailablePlatforms.length} networks.
              </p>
            </div>
          </div>

          <form onSubmit={handleDiscoverByEmail} className="flex items-center gap-2 w-full sm:w-auto">
            <input
              type="email"
              value={portalEmail}
              onChange={(e) => setPortalEmail(e.target.value)}
              placeholder="creator@email.com"
              className="flex-1 sm:w-64 px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="submit"
              disabled={discovering}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${discovering ? 'animate-spin' : ''}`} />
              <span>{discovering ? 'Scanning...' : 'Find Accounts'}</span>
            </button>
          </form>
        </div>

        {discoveryResult && (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-600 dark:text-slate-300">
                Portal scan for <span className="font-mono font-semibold text-indigo-500">{discoveryResult.email}</span>: {discoveryResult.items.filter((i) => i.connected).length}/{discoveryResult.items.length} connected · {discoveryResult.discoveredLiveCount} channel(s) synced
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {discoveryResult.items.map((item) => {
                const spec = getPlatformSpecSafe(item.platform, customNetworks);
                return (
                  <div
                    key={item.platform}
                    className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <PlatformIcon
                        platform={item.platform}
                        className={`w-4 h-4 shrink-0 ${getPlatformColorClass(item.platform)}`}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {spec.name.split(' ')[0]}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate" title={item.detail}>
                          {item.accountHandle || item.detail}
                        </div>
                      </div>
                    </div>

                    {item.oauthUrl ? (
                      <button
                        type="button"
                        onClick={() => handleLaunchDiscoveryOAuth(item.platform, item.oauthUrl)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold whitespace-nowrap shrink-0"
                      >
                        <ShieldCheck className="w-3 h-3" />
                        <span>{item.connected ? 'Re-Sync' : 'Connect'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openConnectFlow(item.platform)}
                        className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                      >
                        {item.connected ? 'Edit' : 'Connect'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {accounts.map((acc) => {
          const spec = getPlatformSpecSafe(acc.platform, customNetworks);
          const isEnvReady = Boolean(envReadiness[acc.platform]);
          const isAllowed = allowedSet.has(acc.platform);
          const isGloballyDisabled = disabledPlatforms.includes(acc.platform);

          return (
            <div
              key={acc.platform}
              className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 flex items-center justify-center shrink-0">
                      <PlatformIcon
                        platform={acc.platform}
                        className={`w-5 h-5 ${getPlatformColorClass(acc.platform)}`}
                      />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {spec.name}
                      </h3>
                      <div className="flex items-center gap-1.5 text-xs flex-wrap">
                        {acc.connected ? (
                          <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
                            <Check className="w-3.5 h-3.5" />
                            <span>{t.connectedLabel}</span>
                          </span>
                        ) : (
                          <span className="text-slate-500 dark:text-slate-400">
                            {t.notConnectedLabel}
                          </span>
                        )}
                        <span className="text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {isEnvReady ? '1-Click Sign-In' : 'Ready'}
                        </span>
                        {acc.connected && (
                          <>
                            <span className="text-slate-400" aria-hidden="true">
                              ·
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 ${
                                acc.bridgeEnabled ? 'text-indigo-500' : 'text-amber-500'
                              }`}
                            >
                              <Link2 className="w-3 h-3" />
                              <span>{acc.bridgeEnabled ? 'Linked to Influ' : 'Paused'}</span>
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {acc.connected ? (
                  <div className="space-y-2.5">
                    <a
                      href={resolveChannelUrl(acc.platform, acc)}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800/80 hover:border-indigo-500/60 flex items-center justify-between gap-2 group transition-colors"
                      title={`Open ${spec.name} channel (${acc.accountHandle})`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-white group-hover:text-indigo-500 transition-colors truncate flex items-center gap-1.5">
                          <span className="truncate">{acc.accountHandle}</span>
                          <ExternalLink className="w-3 h-3 shrink-0 opacity-60 group-hover:opacity-100" />
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {acc.accountName}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-xs font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                          {acc.followersCount.toLocaleString()}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          followers
                        </div>
                      </div>
                    </a>

                    {acc.platform === 'facebook' && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            Active Facebook Page
                          </label>
                          <button
                            type="button"
                            disabled={syncingPages}
                            onClick={handleSyncFacebookAccounts}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline disabled:opacity-50"
                          >
                            <RefreshCw className={`w-3 h-3 ${syncingPages ? 'animate-spin' : ''}`} />
                            <span>Sync Pages</span>
                          </button>
                        </div>

                        {fbPages.length > 0 && (
                          <select
                            disabled={switchingPage}
                            value={fbPages.find((p) => p.isActive)?.pageId || fbPages[0].pageId}
                            onChange={(e) => handleSelectFacebookPage(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          >
                            {fbPages.map((page) => (
                              <option key={page.pageId} value={page.pageId}>
                                {page.pageName} ({page.category})
                              </option>
                            ))}
                          </select>
                        )}

                        {(() => {
                          const activePage = fbPages.find((p) => p.isActive) || fbPages[0];
                          const targetPageId = activePage?.pageId || acc.externalAccountId;
                          if (!targetPageId) return null;
                          return (
                            <div className="flex items-center justify-between gap-2 pt-0.5">
                              <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {activePage?.instagramBusinessAccountId
                                  ? 'Instagram Business Linked'
                                  : 'Instagram Business Ready'}
                              </span>
                              <button
                                type="button"
                                disabled={linkingIgBusiness}
                                onClick={() => handleLinkInstagramBusiness(targetPageId)}
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline disabled:opacity-50 whitespace-nowrap shrink-0"
                              >
                                <Link2 className="w-3 h-3" />
                                <span>{linkingIgBusiness ? 'Linking...' : 'Link IG Business'}</span>
                              </button>
                            </div>
                          );
                        })()}

                        {fbSyncStatus && (
                          <div className="text-[11px] text-emerald-600 dark:text-emerald-400">
                            {fbSyncStatus}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {spec.notes}
                  </p>
                )}

                {acc.platform === 'instagram' && (
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0B0F17] p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      {acc.connected &&
                      acc.mode === 'live_api' &&
                      (acc.accountType === 'BUSINESS' || acc.accountType === 'MEDIA_CREATOR') ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>
                            {acc.accountType === 'MEDIA_CREATOR'
                              ? 'Mòd Creator (Verifye)'
                              : 'Mòd Business (Verifye)'}
                          </span>
                        </span>
                      ) : acc.connected && acc.accountType === 'PERSONAL' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>Mòd Pèsonèl (Pase sou Creator/Business)</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                          <ShieldCheck className="w-3.5 h-3.5 text-pink-500" />
                          <span>Mande mòd Creator oswa Business ($0 Gratis)</span>
                        </span>
                      )}

                      {acc.connected && (
                        <button
                          type="button"
                          disabled={verifyingIg}
                          onClick={handleVerifyInstagramProfessional}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline disabled:opacity-50"
                        >
                          <RefreshCw className={`w-3 h-3 ${verifyingIg ? 'animate-spin' : ''}`} />
                          <span>{verifyingIg ? 'Verifikasyon...' : 'Verifye Mòd Creator/Business'}</span>
                        </button>
                      )}
                    </div>

                    {igVerifyResult && (
                      <div
                        className={`text-[11px] px-2.5 py-2 rounded-md border leading-relaxed ${
                          igVerifyResult.isProfessional
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-300'
                            : 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {igVerifyResult.message}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setShowIgGuide((v) => !v)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-indigo-500 transition-colors"
                    >
                      <HelpCircle className="w-3.5 h-3.5 text-pink-500" />
                      <span>
                        {showIgGuide
                          ? 'Kache gid Creator / Business'
                          : 'Kijan pou mete IG sou Creator / Business (Gratis)'}
                      </span>
                    </button>

                    {showIgGuide && (
                      <ol className="text-[11px] text-slate-600 dark:text-slate-300 space-y-1 pl-4 list-decimal leading-relaxed pt-1 border-t border-slate-200 dark:border-slate-800">
                        <li>
                          Ouvri aplikasyon <strong>Instagram</strong> -&gt; ale sou Pwofil ou -&gt; peze{' '}
                          <strong>☰ (Paramèt / Settings)</strong>.
                        </li>
                        <li>
                          Chwazi <strong>Account type and tools</strong> (<em>Type de compte et outils</em>).
                        </li>
                        <li>
                          Peze <strong>Switch to professional account</strong> -&gt; chwazi{' '}
                          <strong>Creator</strong> (Enfliyansè) oswa <strong>Business</strong> (<strong>$0 Gratis</strong>).
                        </li>
                        <li>
                          Retounen nan <strong>INFLU</strong> epi klike <strong>Konekte</strong> (oswa lye l via Paj Facebook ou ak <em>Link IG Business</em>), epi peze <strong>Verifye Mòd</strong>.
                        </li>
                      </ol>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/70">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {acc.connected ? 'Prè pou pibliye' : 'Koneksyon rapid'}
                </span>

                {!isAllowed ? (
                  <button
                    type="button"
                    disabled={isGloballyDisabled}
                    onClick={() =>
                      onOpenPlanModal?.(
                        user?.subscriptionPlan === 'starter_500' ? 'pro_1000' : 'starter_500'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 disabled:opacity-50 text-amber-700 dark:text-amber-300 text-xs font-semibold transition-colors"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>
                      {isGloballyDisabled
                        ? 'Disabled by Admin'
                        : user?.subscriptionPlan === 'starter_500'
                          ? 'Plan Pro (1,000 Gdes)'
                          : 'Chwazi Plan'}
                    </span>
                  </button>
                ) : acc.connected ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onNavigateProfileHub}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <SlidersHorizontal className="w-3 h-3" />
                      <span>{t.editNetworkBtn}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDisconnect(acc.platform)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-red-500/50 hover:text-red-500 transition-colors"
                    >
                      <Link2Off className="w-3.5 h-3.5" />
                      <span>{t.disconnectBtn}</span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => openConnectFlow(acc.platform)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t.connectBtn}</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <NativeNetworkAuthModal
        platform={modalPlatform}
        user={user}
        customNetworks={customNetworks}
        existingAccount={accounts.find((a) => a.platform === modalPlatform)}
        appUrl={appUrl}
        onClose={() => setModalPlatform(null)}
        onConnected={(account) => {
          onAccountUpdated(account);
          if (account.platform === 'facebook') {
            loadFbPages();
          }
        }}
        onOAuthPopupSuccess={() => {
          onRefreshAccounts();
          loadFbPages();
        }}
      />
    </div>
  );
};
