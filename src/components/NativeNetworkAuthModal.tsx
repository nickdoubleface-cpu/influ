import React, { useEffect, useState } from 'react';
import { Check, Lock, ShieldCheck, UserPlus, X } from 'lucide-react';
import { api } from '../lib/api';
import {
  ConnectedAccount,
  CustomNetworkDefinition,
  SocialPlatform,
  UserProfile,
} from '../types';
import { getPlatformSpecSafe } from '../utils/planAccess';
import { PlatformIcon } from './PlatformIcon';

interface NativeNetworkAuthModalProps {
  platform: SocialPlatform | null;
  user: UserProfile | null;
  existingAccount?: ConnectedAccount;
  customNetworks?: CustomNetworkDefinition[];
  appUrl: string;
  onClose: () => void;
  onConnected: (account: ConnectedAccount) => void;
  onOAuthPopupSuccess: () => void;
}

interface NetworkTheme {
  headerBg: string;
  ctaBg: string;
  ctaHover: string;
  subtitle: string;
  loginLabel: string;
  createLabel: string;
  handlePlaceholder: string;
  namePlaceholder: string;
  urlPrefix: string;
  identifierLabel: string;
}

const NETWORK_THEMES: Record<SocialPlatform, NetworkTheme> = {
  facebook: {
    headerBg: 'bg-[#1877F2] text-white',
    ctaBg: 'bg-[#1877F2]',
    ctaHover: 'hover:bg-[#166FE5]',
    subtitle: 'Connect your Facebook Pages to INFLU',
    loginLabel: 'Log into Facebook',
    createLabel: 'Create Facebook Page / Account',
    handlePlaceholder: '/yourpage',
    namePlaceholder: 'Your Creator Page',
    urlPrefix: 'https://facebook.com/',
    identifierLabel: 'Facebook Email or Phone',
  },
  instagram: {
    headerBg: 'bg-gradient-to-r from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white',
    ctaBg: 'bg-[#DD2A7B]',
    ctaHover: 'hover:bg-[#C7226E]',
    subtitle: 'Connect your Instagram Creator or Business account',
    loginLabel: 'Log in with Instagram',
    createLabel: 'Create Instagram Creator Account',
    handlePlaceholder: '@yourhandle',
    namePlaceholder: 'Your Instagram Name',
    urlPrefix: 'https://instagram.com/',
    identifierLabel: 'Phone number, username, or email',
  },
  tiktok: {
    headerBg: 'bg-[#0F0F0F] text-white border-b border-[#25F4EE]/40',
    ctaBg: 'bg-[#FE2C55]',
    ctaHover: 'hover:bg-[#E6234B]',
    subtitle: 'Connect your TikTok Creator account',
    loginLabel: 'Log in to TikTok',
    createLabel: 'Sign up for TikTok',
    handlePlaceholder: '@yourtiktok',
    namePlaceholder: 'TikTok Creator Name',
    urlPrefix: 'https://tiktok.com/@',
    identifierLabel: 'Email or TikTok username',
  },
  youtube: {
    headerBg: 'bg-[#CC0000] text-white',
    ctaBg: 'bg-[#CC0000]',
    ctaHover: 'hover:bg-[#B30000]',
    subtitle: 'Connect your Google / YouTube channel',
    loginLabel: 'Sign in with Google (YouTube)',
    createLabel: 'Create YouTube Channel',
    handlePlaceholder: '@YourChannel',
    namePlaceholder: 'Your YouTube Channel',
    urlPrefix: 'https://youtube.com/@',
    identifierLabel: 'Google Account Email',
  },
  x: {
    headerBg: 'bg-slate-950 text-white border-b border-slate-800',
    ctaBg: 'bg-slate-900 dark:bg-white dark:text-slate-900',
    ctaHover: 'hover:bg-slate-800 dark:hover:bg-slate-200',
    subtitle: 'Connect your X account',
    loginLabel: 'Sign in to X',
    createLabel: 'Create X Account',
    handlePlaceholder: '@yourxhandle',
    namePlaceholder: 'Display Name on X',
    urlPrefix: 'https://x.com/',
    identifierLabel: 'Phone, email, or @username',
  },
  linkedin: {
    headerBg: 'bg-[#0A66C2] text-white',
    ctaBg: 'bg-[#0A66C2]',
    ctaHover: 'hover:bg-[#0958A8]',
    subtitle: 'Connect your LinkedIn profile or Page',
    loginLabel: 'Sign in to LinkedIn',
    createLabel: 'Create LinkedIn Profile',
    handlePlaceholder: 'in/your-name',
    namePlaceholder: 'Full Name or Company Page',
    urlPrefix: 'https://linkedin.com/in/',
    identifierLabel: 'LinkedIn Email or Phone',
  },
  twitch: {
    headerBg: 'bg-[#9146FF] text-white',
    ctaBg: 'bg-[#9146FF]',
    ctaHover: 'hover:bg-[#7E34EB]',
    subtitle: 'Connect your Twitch channel & live streams',
    loginLabel: 'Log in to Twitch',
    createLabel: 'Sign up for Twitch',
    handlePlaceholder: '@yourchannel',
    namePlaceholder: 'Twitch Streamer Name',
    urlPrefix: 'https://twitch.tv/',
    identifierLabel: 'Twitch Username or Email',
  },
  pinterest: {
    headerBg: 'bg-[#E60023] text-white',
    ctaBg: 'bg-[#E60023]',
    ctaHover: 'hover:bg-[#AD081B]',
    subtitle: 'Connect your Pinterest profile & boards',
    loginLabel: 'Log in to Pinterest',
    createLabel: 'Create Pinterest Business / Creator Account',
    handlePlaceholder: '@yourpinterest',
    namePlaceholder: 'Pinterest Creator / Brand',
    urlPrefix: 'https://pinterest.com/',
    identifierLabel: 'Pinterest Email or Username',
  },
};

function getNetworkThemeSafe(
  platform: SocialPlatform,
  specName: string
): NetworkTheme {
  if (NETWORK_THEMES[platform]) {
    return NETWORK_THEMES[platform];
  }
  return {
    headerBg: 'bg-indigo-600 text-white',
    ctaBg: 'bg-indigo-600',
    ctaHover: 'hover:bg-indigo-500',
    subtitle: `Connect your ${specName} account`,
    loginLabel: `Log in to ${specName}`,
    createLabel: `Create ${specName} Account`,
    handlePlaceholder: '@yourhandle',
    namePlaceholder: `${specName} Profile`,
    urlPrefix: `https://${encodeURIComponent(String(platform))}.com/`,
    identifierLabel: `${specName} Email or Username`,
  };
}

export const NativeNetworkAuthModal: React.FC<NativeNetworkAuthModalProps> = ({
  platform,
  user,
  existingAccount,
  customNetworks = [],
  onClose,
  onConnected,
  onOAuthPopupSuccess,
}) => {
  const [flowMode, setFlowMode] = useState<'login' | 'create'>('login');
  const [oauthDetails, setOauthDetails] = useState<{
    configured: boolean;
    redirectUri: string;
    authorizeEndpoint: string;
    scopes: string[];
    metaConfigId?: string | null;
    url: string | null;
  } | null>(null);

  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [networkPassword, setNetworkPassword] = useState('');
  const [handleInput, setHandleInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [profileUrl, setProfileUrl] = useState('');
  const [networkBio, setNetworkBio] = useState('');
  const [allowPublish, setAllowPublish] = useState(true);
  const [allowAnalytics, setAllowAnalytics] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!platform) return;
    setErrorMsg(null);
    setFlowMode(existingAccount?.connected ? 'login' : 'login');

    const slug = (user?.handle || '@creator').replace(/^[@/]+/, '');
    const spec = getPlatformSpecSafe(platform, customNetworks);
    const theme = getNetworkThemeSafe(platform, spec.name);

    setLoginIdentifier(user?.email || '');
    setNetworkPassword('');
    setHandleInput(
      existingAccount?.accountHandle ||
        (platform === 'facebook'
          ? `/${slug}`
          : platform === 'linkedin'
            ? `in/${slug}`
            : `@${slug}`)
    );
    setNameInput(existingAccount?.accountName || user?.displayName || `${spec.name} Creator`);
    setProfileUrl(
      existingAccount?.profileUrl || (platform === 'facebook' ? '' : `${theme.urlPrefix}${slug}`)
    );
    setNetworkBio(existingAccount?.networkBio || user?.bio || '');
    setAllowPublish(true);
    setAllowAnalytics(true);

    api
      .getSocialOAuthUrl(platform)
      .then(setOauthDetails)
      .catch(() => {});
  }, [platform, user, existingAccount, customNetworks]);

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
        onOAuthPopupSuccess();
        onClose();
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onOAuthPopupSuccess, onClose]);

  if (!platform) return null;

  const isAdminUser = user?.role === 'super_admin' || user?.role === 'admin';
  if (!isAdminUser) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs">
        <div className="w-full max-w-md bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 shadow-2xl text-center">
          <div className="w-11 h-11 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-center text-rose-500 mx-auto">
            <Lock className="w-5 h-5" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Mòd Nwèl · Koneksyon Rezo Fèmen
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Koneksyon dirèk ak paramèt rezo sosyal yo fèmen pandan Mòd Nwèl la. Tout sèvis yo ap disponib biento! Ou ka kontinye pibliye sou Rezo INFLU, Google, ak fil aktyalite piblik yo.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors"
          >
            Fèmen
          </button>
        </div>
      </div>
    );
  }

  const spec = getPlatformSpecSafe(platform, customNetworks);
  const netTheme = getNetworkThemeSafe(platform, spec.name);

  const handleLaunchRealOAuth = () => {
    if (!oauthDetails?.url) return;
    window.open(oauthDetails.url, `oauth_${platform}`, 'width=600,height=720');
  };

  const handleNativeAuthorize = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const cleanHandle = handleInput.trim() || `@${(user?.handle || 'creator').replace(/^@/, '')}`;
      const cleanUrl =
        profileUrl.trim() ||
        (platform === 'facebook'
          ? ''
          : `${netTheme.urlPrefix}${cleanHandle.replace(/^[@/]+/, '').replace(/^in\//, '')}`);

      const { account } = await api.saveNetworkProfile(platform, {
        accountHandle: cleanHandle,
        accountName: nameInput.trim() || user?.displayName || spec.name,
        profileUrl: cleanUrl,
        networkBio: networkBio.trim(),
        followersCount: existingAccount?.followersCount || 0,
        externalAccountId: existingAccount?.externalAccountId || undefined,
        bridgeEnabled: true,
        connected: true,
      });
      onConnected(account);
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-2xl">
        {/* Platform-Native Branded Header */}
        <div className={`px-6 py-4 flex items-center justify-between ${netTheme.headerBg}`}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
              <PlatformIcon platform={platform} className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold truncate">
                {flowMode === 'login' ? netTheme.loginLabel : netTheme.createLabel}
              </h3>
              <p className="text-[11px] opacity-85 truncate">{netTheme.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md hover:bg-white/15 transition-colors"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Native Sign-In vs Create New Network Account Switch */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#0B0F17] rounded-lg">
            <button
              type="button"
              onClick={() => setFlowMode('login')}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors inline-flex items-center justify-center gap-1.5 ${
                flowMode === 'login'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Sign in on {spec.name}</span>
            </button>
            <button
              type="button"
              onClick={() => setFlowMode('create')}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors inline-flex items-center justify-center gap-1.5 ${
                flowMode === 'create'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Create {spec.name} Account</span>
            </button>
          </div>

          {/* Direct Sign-In Window if Available */}
          {oauthDetails?.configured && oauthDetails.url ? (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                <span>Sign in directly with {spec.name}</span>
              </div>
              {platform === 'instagram' && (
                <div className="p-2.5 rounded-lg bg-pink-500/10 border border-pink-500/25 text-[11px] text-slate-700 dark:text-slate-200 leading-relaxed">
                  <strong>Nòt enpòtan (Gratis):</strong> Kont Instagram ou dwe sou mòd{' '}
                  <strong>Creator</strong> oswa <strong>Business</strong> anvan ou konekte. Nan app Instagram:{' '}
                  <em>Paramèt (☰) &gt; Account type and tools &gt; Switch to professional account</em> ($0).
                </div>
              )}
              <button
                type="button"
                onClick={handleLaunchRealOAuth}
                className={`w-full py-2.5 rounded-lg text-white text-xs font-semibold transition-colors ${netTheme.ctaBg} ${netTheme.ctaHover}`}
              >
                Continue with {spec.name}
              </button>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-indigo-500/5 border border-indigo-500/20 text-[11px] text-slate-600 dark:text-slate-300">
              Ranpli detay pwofil {spec.name} ou anba a pou lye kont ou a ak INFLU imedyatman.
            </div>
          )}

          {/* Direct Native-Style Account Login / Creation + Consent Form */}
          <form onSubmit={handleNativeAuthorize} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  {netTheme.identifierLabel}
                </label>
                <input
                  type="text"
                  required
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(e.target.value)}
                  placeholder="name@email.com"
                  className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  {flowMode === 'create' ? `New ${spec.name} Password` : `${spec.name} Password`}
                </label>
                <input
                  type="password"
                  value={networkPassword}
                  onChange={(e) => setNetworkPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  {spec.name} Handle / Username
                </label>
                <input
                  type="text"
                  required
                  value={handleInput}
                  onChange={(e) => setHandleInput(e.target.value)}
                  placeholder={netTheme.handlePlaceholder}
                  className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  {platform === 'facebook' ? 'Facebook Page Name' : 'Channel / Profile Name'}
                </label>
                <input
                  type="text"
                  required
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder={netTheme.namePlaceholder}
                  className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                {spec.name} Profile / Page URL
              </label>
              <input
                type="url"
                value={profileUrl}
                onChange={(e) => setProfileUrl(e.target.value)}
                placeholder={`${netTheme.urlPrefix}yourhandle`}
                className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {/* Creator Permission Consent Box */}
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Otorizasyon INFLU sou {spec.name}
              </div>
              <div className="space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowPublish}
                    onChange={(e) => setAllowPublish(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Pibliye pòs, foto, videyo ak Live dirèkteman sou {spec.name}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowAnalytics}
                    onChange={(e) => setAllowAnalytics(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Afiche estatistik odyans, likes ak kòmantè nan tablodbò ou</span>
                </label>
              </div>
            </div>

            {errorMsg && (
              <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-500">
                {errorMsg}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-white text-xs font-semibold transition-colors disabled:opacity-50 ${netTheme.ctaBg} ${netTheme.ctaHover}`}
              >
                <Check className="w-3.5 h-3.5" />
                <span>
                  {submitting
                    ? 'Connecting...'
                    : flowMode === 'create'
                      ? `Create & Link ${spec.name}`
                      : `Authorize & Link ${spec.name}`}
                </span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
