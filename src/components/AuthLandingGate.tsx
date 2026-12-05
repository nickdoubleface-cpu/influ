import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  Crown,
  Eye,
  Globe,
  Layers,
  Lock,
  Mail,
  Moon,
  Radio,
  RefreshCw,
  Send,
  Shield,
  ShieldCheck,
  Snowflake,
  Sun,
} from 'lucide-react';
import { LanguageCode, SUPPORTED_LANGUAGES, TranslationDict } from '../i18n';
import { api } from '../lib/api';
import { signInWithGoogleFirebase } from '../lib/firebaseGoogleAuth';
import {
  ConnectedAccount,
  CustomNetworkDefinition,
  PLAN_CATALOG,
  SocialPlatform,
  UserProfile,
} from '../types';
import { CURRENCY_CONVERSION_NOTE, formatMultiCurrency } from '../utils/currency';
import {
  getAllAvailablePlatforms,
  getPlatformSpecSafe,
  getUserAllowedPlatforms,
} from '../utils/planAccess';
import { GoogleSignInButton } from './GoogleSignInButton';
import { InfluLogo } from './InfluLogo';
import { NativeNetworkAuthModal } from './NativeNetworkAuthModal';
import { getPlatformColorClass, PlatformIcon } from './PlatformIcon';
import { PrivacyPolicyModal } from './PrivacyPolicyView';
import { RealAppSharePanel } from './RealAppSharePanel';

interface AuthLandingGateProps {
  stage: 'auth' | 'networks';
  user: UserProfile | null;
  accounts: ConnectedAccount[];
  customNetworks?: CustomNetworkDefinition[];
  appUrl: string;
  theme: 'dark' | 'light';
  language: LanguageCode;
  t: TranslationDict;
  onToggleTheme: () => void;
  onChangeLanguage: (lang: LanguageCode) => void;
  onSignedIn: (user: UserProfile, isNewRegistration: boolean) => void;
  onUserUpdated?: (user: UserProfile) => void;
  onAccountUpdated: (account: ConnectedAccount) => void;
  onRefreshAccounts: () => void;
  onCompleteOnboarding: () => void;
  onOpenAdminPortal?: () => void;
}

export const AuthLandingGate: React.FC<AuthLandingGateProps> = ({
  stage,
  user,
  accounts,
  customNetworks = [],
  appUrl,
  theme,
  language,
  t,
  onToggleTheme,
  onChangeLanguage,
  onSignedIn,
  onUserUpdated,
  onAccountUpdated,
  onRefreshAccounts,
  onCompleteOnboarding,
  onOpenAdminPortal,
}) => {
  const [authTab, setAuthTab] = useState<'register' | 'login'>('register');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [nativeModalPlatform, setNativeModalPlatform] = useState<SocialPlatform | null>(null);
  const [discoveringEmail, setDiscoveringEmail] = useState(false);
  const [discoveryNotice, setDiscoveryNotice] = useState<string | null>(null);
  const [activatingPlanId, setActivatingPlanId] = useState<
    'christmas_apk' | 'starter_500' | 'pro_1000' | null
  >(null);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [showChristmasShareBox, setShowChristmasShareBox] = useState(false);

  const allPlatforms = getAllAvailablePlatforms(customNetworks);
  const allowedSet = new Set(getUserAllowedPlatforms(user, [], customNetworks));
  const isAdminConnected = user?.role === 'super_admin' || user?.role === 'admin';
  const networksLockedForChristmas = !isAdminConnected;

  const handleQuickSubscribe = async (planId: 'christmas_apk' | 'starter_500' | 'pro_1000') => {
    setDiscoveryNotice(null);
    if (planId === 'christmas_apk') {
      setShowChristmasShareBox((prev) => !prev);
      return;
    }
    setActivatingPlanId(planId);
    try {
      const res = await api.subscribePlan({ planId, paymentMethod: 'MonCash' });
      onUserUpdated?.(res.user);
      setDiscoveryNotice(
        `${PLAN_CATALOG[planId].name} (${PLAN_CATALOG[planId].intervalLabel}) aktive!`
      );
    } catch (err: any) {
      setDiscoveryNotice(err.message);
    } finally {
      setActivatingPlanId(null);
    }
  };

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'INFLU_SOCIAL_OAUTH_SUCCESS') {
        onRefreshAccounts();
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onRefreshAccounts]);

  const handleDiscoverOnboarding = async () => {
    setDiscoveringEmail(true);
    setDiscoveryNotice(null);
    try {
      const res = await api.discoverAccountsByEmail(user?.email);
      onRefreshAccounts();
      const connectedTotal = res.items.filter((i) => i.connected).length;
      setDiscoveryNotice(
        `Scanned ${res.email}: ${connectedTotal}/7 connected · ${res.discoveredLiveCount} channel(s) synced.`
      );
    } catch (err: any) {
      setDiscoveryNotice(err.message);
    } finally {
      setDiscoveringEmail(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      if (authTab === 'register') {
        const res = await api.register({
          email,
          password,
          displayName,
          preferredLanguage: language,
        });
        onSignedIn(res.user, true);
      } else {
        const res = await api.login({ email, password });
        onSignedIn(res.user, false);
      }
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleOAuth = async () => {
    setGoogleLoading(true);
    setErrorMsg(null);
    try {
      const fb = await signInWithGoogleFirebase();
      const res = await api.firebaseGoogleLogin(fb.accessToken, fb.idToken);
      onSignedIn(res.user, Boolean(res.isNewUser));
    } catch (err: any) {
      const code = err?.code as string | undefined;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setErrorMsg('Google sign-in popup was closed before completing authorization.');
      } else if (code === 'auth/popup-blocked') {
        setErrorMsg('Please allow popups in your browser to sign in with Google.');
      } else {
        setErrorMsg(err?.message || 'Google sign-in failed.');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const connectedCount = accounts.filter((a) => a.connected).length;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Clean 3-Zone Top Bar */}
      <header className="h-16 px-6 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0F1520]/90 backdrop-blur-xs flex items-center justify-between gap-4">
        <InfluLogo variant="compact" size="md" />

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-xs font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
            <Snowflake className="w-3.5 h-3.5 text-rose-500" />
            <span>Mòd Nwèl · Tout Sèvis Biento</span>
          </div>
          <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100/70 dark:bg-[#131A26] text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
            <Eye className="w-3.5 h-3.5 text-amber-500" />
            <span>Estati: {isAdminConnected ? 'Admin' : user ? 'Creator' : 'Visitor'}</span>
          </div>
          <div className="relative flex items-center">
            <Globe className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
            <select
              aria-label={t.languageLabel}
              value={language}
              onChange={(e) => onChangeLanguage(e.target.value as LanguageCode)}
              className="pl-7 pr-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131A26] text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 max-w-[160px]"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeName}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Toggle color theme"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-indigo-500" />
            )}
          </button>
        </div>
      </header>

      {stage === 'auth' ? (
        <main className="flex-1 flex items-center justify-center p-6 lg:p-10">
          <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            {/* Left 6 Columns: Influ Brand & Workflow Promise */}
            <div className="lg:col-span-6 flex flex-col justify-between bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-8 space-y-6">
              <div className="space-y-4">
                <div className="pb-1">
                  <InfluLogo variant="lockup" size="lg" />
                </div>
                <div className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                  7 Social Networks · 20 Languages
                </div>
                <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white text-balance leading-tight">
                  {t.welcomeHeadline}
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {t.welcomeSub}
                </p>
              </div>

              <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-500 flex items-center justify-center shrink-0">
                    <Layers className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      01. Create Your Influ Account
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Set up your creator workspace and choose your preferred language.
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-500 flex items-center justify-center shrink-0">
                    <Send className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      02. Connect or Create Social Accounts (Optional)
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Link Instagram, TikTok, YouTube, Facebook, X, LinkedIn, and Twitch directly.
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-500 flex items-center justify-center shrink-0">
                    <Radio className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      03. Publish & Go Live Everywhere
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Simultaneous distribution across text, images, videos, and live broadcasts.
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right 6 Columns: Pre-Home Sign Up / Sign In Form */}
            <div className="lg:col-span-6 bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-8 space-y-5 flex flex-col justify-center">
              <GoogleSignInButton
                loading={googleLoading}
                label={authTab === 'register' ? 'Sign up with Google' : 'Sign in with Google'}
                onClick={handleGoogleOAuth}
              />

              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                <span className="text-[11px] text-slate-400">or continue with email</span>
                <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#0B0F17] rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('register');
                    setErrorMsg(null);
                  }}
                  className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    authTab === 'register'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {t.createAccountTab}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('login');
                    setErrorMsg(null);
                  }}
                  className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    authTab === 'login'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {t.signInTab}
                </button>
              </div>

              <form onSubmit={handleAuthSubmit} className="space-y-4">
                {authTab === 'register' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Creator Display Name
                    </label>
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Jordan Blake"
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="creator@studio.com"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                {errorMsg && (
                  <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-500 break-words">
                    {errorMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2"
                >
                  <span>
                    {loading
                      ? 'Authenticating...'
                      : authTab === 'register'
                        ? t.createAccountTab
                        : t.signInTab}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </form>

              <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <div className="text-[11px] text-center text-slate-400 dark:text-slate-500 flex items-center justify-center gap-1.5 pt-1">
                  <Lock className="w-3 h-3" />
                  <span>Paj Admin lan ouvè sèlman lè email admin nan konekte</span>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  <button
                    type="button"
                    onClick={() => setPrivacyOpen(true)}
                    className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 hover:underline font-medium"
                  >
                    <ShieldCheck className="w-3 h-3" />
                    <span>Politik Konfidansyalite</span>
                  </button>
                  <span>·</span>
                  <a
                    href="/terms"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:underline"
                  >
                    Kondisyon Itilizasyon
                  </a>
                  <span>·</span>
                  <a
                    href="/data-deletion"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:underline"
                  >
                    Efase Done
                  </a>
                </div>
              </div>
            </div>
          </div>
        </main>
      ) : (
        /* Stage 2: Optional Per-Network Account Creation & Native Connection */
        <main className="flex-1 max-w-5xl w-full mx-auto p-6 lg:p-10 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
            <div className="space-y-1">
              <div className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                Welcome, {user?.displayName || 'Creator'} · {connectedCount}/7 {t.connectedLabel}
              </div>
              <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                {t.stepConnectNetworksTitle}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t.stepConnectNetworksSub}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {isAdminConnected && onOpenAdminPortal && (
                <button
                  type="button"
                  onClick={onOpenAdminPortal}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600/10 border border-indigo-500/30 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-600/20 transition-colors whitespace-nowrap"
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>Ouvri Paj Admin</span>
                </button>
              )}
              {isAdminConnected && user?.email && (
                <button
                  type="button"
                  disabled={discoveringEmail}
                  onClick={handleDiscoverOnboarding}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-indigo-500/40 bg-indigo-500/10 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/20 disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  {discoveringEmail ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Mail className="w-3.5 h-3.5" />
                  )}
                  <span>Scan via {user.email}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onCompleteOnboarding}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                {t.skipToDashboard}
              </button>
              <button
                type="button"
                onClick={onCompleteOnboarding}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <span>{t.continueToDashboard}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {discoveryNotice && (
            <div className="px-4 py-2.5 rounded-lg bg-indigo-500/10 border border-indigo-500/30 text-xs text-indigo-600 dark:text-indigo-300">
              {discoveryNotice}
            </div>
          )}

          {networksLockedForChristmas && (
            <div className="px-4 py-3 rounded-xl bg-gradient-to-r from-emerald-500/10 via-white/50 to-rose-500/10 dark:from-emerald-950/35 dark:via-[#131A26] dark:to-rose-950/30 border border-emerald-500/30 flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200">
              <Snowflake className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
              <div>
                <strong>Mòd Nwèl Aktif — Tout sèvis yo ap disponib biento:</strong> Bouton rezo sosyal dirèk yo fèmen pandan peryòd Nwèl la. Pibliye gratis sou <strong>Rezo INFLU</strong>, <strong>Google</strong> ak fil aktyalite piblik yo kounye a!
              </div>
            </div>
          )}

          {/* Plan Selection Cards (Plan Nwèl Gratis, 1,000 Gdes, 2,000 Gdes + USD below) */}
          <div className="space-y-2">
            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
              {CURRENCY_CONVERSION_NOTE}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {([
                PLAN_CATALOG.christmas_apk,
                PLAN_CATALOG.starter_500,
                PLAN_CATALOG.pro_1000,
              ] as const).map((plan) => {
                const isActive =
                  user?.subscriptionPlan === plan.id && user?.subscriptionStatus === 'active';
                const prices = formatMultiCurrency(plan.priceHtg);
                const isChristmas = plan.id === 'christmas_apk';
                return (
                  <div
                    key={plan.id}
                    className={`rounded-xl border p-4 flex flex-col justify-between gap-4 ${
                      isActive
                        ? 'border-indigo-500 bg-indigo-600/10'
                        : isChristmas
                          ? 'border-emerald-500/40 bg-emerald-500/5'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A26]'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Crown className="w-4 h-4 text-indigo-500" />
                          <span className="text-sm font-semibold text-slate-900 dark:text-white">
                            {plan.name}
                          </span>
                        </div>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                          {plan.badge}
                        </span>
                      </div>
                      <div>
                        <div className="text-sm font-mono font-bold text-slate-900 dark:text-white">
                          {plan.priceHtg === 0 ? 'GRATIS (0 Gdes)' : `${prices.gdesText} / mwa`}
                        </div>
                        <div className="text-xs font-mono font-semibold text-indigo-600 dark:text-indigo-300">
                          {prices.usdText} {plan.priceHtg === 0 ? '· Pataje APK' : '/ mwa'}
                        </div>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {plan.description}
                      </p>
                    </div>

                    {isChristmas && showChristmasShareBox && !isActive ? (
                      <RealAppSharePanel
                        compact
                        isUnlocked={isActive}
                        onUnlocked={(updatedUser) => {
                          onUserUpdated?.(updatedUser);
                          setShowChristmasShareBox(false);
                          setDiscoveryNotice(
                            'Pataj app la konfime! Sèvis ak Plan Nwèl Gratis ($0.00 USD) debloke.'
                          );
                        }}
                      />
                    ) : (
                      <button
                        type="button"
                        disabled={isActive || activatingPlanId !== null}
                        onClick={() => handleQuickSubscribe(plan.id)}
                        className={`w-full px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                          isActive
                            ? 'bg-emerald-500/15 text-emerald-500 cursor-default'
                            : isChristmas
                              ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                              : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                        }`}
                      >
                        {activatingPlanId === plan.id
                          ? 'Aktivasyon...'
                          : isActive
                            ? 'Plan Aktif'
                            : isChristmas
                              ? 'Pataje App la pou Debloke'
                              : 'Chwazi Plan'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {allPlatforms.map((platform) => {
              const acc = accounts.find((a) => a.platform === platform);
              const spec = getPlatformSpecSafe(platform, customNetworks);
              const isConnected = Boolean(acc?.connected);
              const isAllowed = allowedSet.has(platform);

              return (
                <div
                  key={platform}
                  className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 flex items-center justify-center shrink-0">
                        <PlatformIcon
                          platform={platform}
                          className={`w-5 h-5 ${getPlatformColorClass(platform)}`}
                        />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {spec.name}
                        </h3>
                        <div className="text-xs">
                          {isConnected ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                              <Check className="w-3.5 h-3.5" />
                              <span>{acc?.accountHandle || t.connectedLabel}</span>
                            </span>
                          ) : (
                            <span className="text-slate-500 dark:text-slate-400">
                              {t.notConnectedLabel}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {spec.notes}
                    </p>
                  </div>

                  {networksLockedForChristmas ? (
                    <button
                      type="button"
                      disabled
                      className="w-full py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-not-allowed"
                    >
                      <Lock className="w-3.5 h-3.5 text-rose-500" />
                      <span>Fèmen · Mòd Nwèl (Biento)</span>
                    </button>
                  ) : isAllowed ? (
                    <button
                      type="button"
                      onClick={() => setNativeModalPlatform(platform)}
                      className={`w-full py-2 rounded-lg text-xs font-semibold transition-colors ${
                        isConnected
                          ? 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                          : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                      }`}
                    >
                      {isConnected ? t.editNetworkBtn : t.createOrConnectBtn}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        handleQuickSubscribe(
                          user?.subscriptionPlan === 'starter_500' ? 'pro_1000' : 'starter_500'
                        )
                      }
                      className="w-full py-2 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>
                        {user?.subscriptionPlan === 'starter_500'
                          ? 'Aktive Plan Pro (2,000 Gdes)'
                          : 'Chwazi Plan anwo a'}
                      </span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </main>
      )}

      <NativeNetworkAuthModal
        platform={nativeModalPlatform}
        user={user}
        customNetworks={customNetworks}
        existingAccount={accounts.find((a) => a.platform === nativeModalPlatform)}
        appUrl={appUrl}
        onClose={() => setNativeModalPlatform(null)}
        onConnected={onAccountUpdated}
        onOAuthPopupSuccess={onRefreshAccounts}
      />

      <PrivacyPolicyModal isOpen={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </div>
  );
};
