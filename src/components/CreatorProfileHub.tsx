import React, { useRef, useState } from 'react';
import {
  Check,
  ExternalLink,
  Link2,
  ShieldCheck,
  Sparkles,
  Upload,
  Zap,
} from 'lucide-react';
import { TranslationDict } from '../i18n';
import { api } from '../lib/api';
import {
  ConnectedAccount,
  CustomNetworkDefinition,
  SocialPlatform,
  UserProfile,
} from '../types';
import { getAllAvailablePlatforms, getPlatformSpecSafe } from '../utils/planAccess';
import { MediaThumb } from './MediaThumb';
import { getPlatformColorClass, PlatformIcon } from './PlatformIcon';

interface CreatorProfileHubProps {
  user: UserProfile;
  accounts: ConnectedAccount[];
  customNetworks?: CustomNetworkDefinition[];
  t: TranslationDict;
  onUserUpdated: (user: UserProfile) => void;
  onAccountUpdated: (account: ConnectedAccount) => void;
  onAllAccountsUpdated: (accounts: ConnectedAccount[]) => void;
  onGoToCompose: () => void;
}

interface NetworkDraft {
  accountHandle: string;
  accountName: string;
  profileUrl: string;
  networkBio: string;
  followersCount: number;
  externalAccountId: string;
  accessToken: string;
  bridgeEnabled: boolean;
  connected: boolean;
}

export const CreatorProfileHub: React.FC<CreatorProfileHubProps> = ({
  user,
  accounts,
  customNetworks = [],
  t,
  onUserUpdated,
  onAccountUpdated,
  onAllAccountsUpdated,
  onGoToCompose,
}) => {
  const allPlatforms = React.useMemo(
    () => getAllAvailablePlatforms(customNetworks),
    [customNetworks]
  );

  // Creator Identity State
  const [displayName, setDisplayName] = useState(user.displayName);
  const [handle, setHandle] = useState(user.handle);
  const [category, setCategory] = useState(user.category || 'Digital Creator');
  const [website, setWebsite] = useState(user.website || '');
  const [location, setLocation] = useState(user.location || '');
  const [bio, setBio] = useState(user.bio || '');
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  // Per-network editable drafts
  const [selectedPlatform, setSelectedPlatform] = useState<SocialPlatform>('instagram');
  const [drafts, setDrafts] = useState<Record<SocialPlatform, NetworkDraft>>(() => {
    const initial = {} as Record<SocialPlatform, NetworkDraft>;
    for (const p of allPlatforms) {
      const acc = accounts.find((a) => a.platform === p);
      const spec = getPlatformSpecSafe(p, customNetworks);
      initial[p] = {
        accountHandle: acc?.accountHandle || user.handle || '',
        accountName: acc?.accountName || `${user.displayName} (${spec.name})`,
        profileUrl: acc?.profileUrl || '',
        networkBio: acc?.networkBio || '',
        followersCount: acc?.followersCount || 0,
        externalAccountId: acc?.externalAccountId || '',
        accessToken: '',
        bridgeEnabled: acc?.bridgeEnabled ?? true,
        connected: acc?.connected ?? false,
      };
    }
    return initial;
  });

  // Sync drafts when accounts list or customNetworks update externally
  React.useEffect(() => {
    setDrafts((prev) => {
      const next = { ...prev };
      for (const p of allPlatforms) {
        const acc = accounts.find((a) => a.platform === p);
        const spec = getPlatformSpecSafe(p, customNetworks);
        const current = next[p] || {
          accountHandle: user.handle || '',
          accountName: `${user.displayName} (${spec.name})`,
          profileUrl: '',
          networkBio: '',
          followersCount: 0,
          externalAccountId: '',
          accessToken: '',
          bridgeEnabled: true,
          connected: false,
        };
        next[p] = acc
          ? {
              ...current,
              accountHandle: acc.accountHandle || current.accountHandle,
              accountName: acc.accountName || current.accountName,
              profileUrl: acc.profileUrl || current.profileUrl,
              networkBio: acc.networkBio || current.networkBio,
              followersCount: acc.followersCount,
              externalAccountId: acc.externalAccountId || current.externalAccountId,
              bridgeEnabled: acc.bridgeEnabled,
              connected: acc.connected,
            }
          : current;
      }
      return next;
    });
  }, [accounts, allPlatforms, customNetworks, user.displayName, user.handle]);

  const [savingNetwork, setSavingNetwork] = useState(false);
  const [networkNotice, setNetworkNotice] = useState<string | null>(null);
  const [networkError, setNetworkError] = useState<string | null>(null);
  const [connectingAll, setConnectingAll] = useState(false);

  const handleAvatarUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    try {
      const file = files[0];
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read image'));
        reader.readAsDataURL(file);
      });
      const res = await api.uploadImage(dataUrl);
      setAvatarUrl(res.url);
    } catch (err: any) {
      setProfileError(err.message);
    }
  };

  const handleSaveCreatorProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileError(null);
    setProfileSaved(false);
    try {
      const { user: updated } = await api.updateProfile({
        displayName,
        handle,
        bio,
        category,
        website,
        location,
        avatarUrl,
      });
      onUserUpdated(updated);
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 2500);
    } catch (err: any) {
      setProfileError(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const updateDraftField = <K extends keyof NetworkDraft>(
    platform: SocialPlatform,
    field: K,
    value: NetworkDraft[K]
  ) => {
    setDrafts((prev) => ({
      ...prev,
      [platform]: {
        ...prev[platform],
        [field]: value,
      },
    }));
  };

  const handleSaveNetworkBridge = async (e: React.FormEvent) => {
    e.preventDefault();
    const draft = drafts[selectedPlatform];
    setSavingNetwork(true);
    setNetworkError(null);
    setNetworkNotice(null);
    try {
      const { account } = await api.saveNetworkProfile(selectedPlatform, {
        accountHandle: draft.accountHandle,
        accountName: draft.accountName,
        profileUrl: draft.profileUrl,
        networkBio: draft.networkBio,
        followersCount: Number(draft.followersCount) || 0,
        externalAccountId: draft.externalAccountId,
        accessToken: draft.accessToken || undefined,
        bridgeEnabled: draft.bridgeEnabled,
        connected: true,
      });
      onAccountUpdated(account);
      updateDraftField(selectedPlatform, 'accessToken', '');
      updateDraftField(selectedPlatform, 'connected', true);
      setNetworkNotice(
        `${getPlatformSpecSafe(selectedPlatform, customNetworks).name} saved & linked to Influ publisher.`
      );
    } catch (err: any) {
      setNetworkError(err.message);
    } finally {
      setSavingNetwork(false);
    }
  };

  const handleConnectAll = async () => {
    setConnectingAll(true);
    setNetworkError(null);
    try {
      const { accounts: updatedList } = await api.connectAllAccounts();
      onAllAccountsUpdated(updatedList);
      setNetworkNotice(`All ${allPlatforms.length} authorized networks are connected and linked to your Influ publisher.`);
    } catch (err: any) {
      setNetworkError(err.message);
    } finally {
      setConnectingAll(false);
    }
  };

  const activeDraft = drafts[selectedPlatform] || {
    accountHandle: user.handle || '',
    accountName: user.displayName || '',
    profileUrl: '',
    networkBio: '',
    followersCount: 0,
    externalAccountId: '',
    accessToken: '',
    bridgeEnabled: true,
    connected: false,
  };
  const activeAccount = accounts.find((a) => a.platform === selectedPlatform);
  const linkedCount = accounts.filter((a) => a.connected && a.bridgeEnabled).length;

  return (
    <div className="space-y-6">
      {/* Header + Influ Bridge Summary Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            {t.profileHubTitle}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t.profileHubSub}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={connectingAll}
            onClick={handleConnectAll}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Zap className="w-3.5 h-3.5 text-indigo-500" />
            <span>{connectingAll ? 'Linking...' : t.connectAllNetworks}</span>
          </button>

          <button
            type="button"
            onClick={onGoToCompose}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {t.publishNow} ({linkedCount}/{allPlatforms.length})
            </span>
          </button>
        </div>
      </div>

      {/* Influ <-> Networks Bridge Indicator */}
      <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-500 shrink-0">
            <Link2 className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-900 dark:text-white">
              {t.influBridgeTitle} · {linkedCount}/{allPlatforms.length} {t.connectedLabel}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {t.influBridgeActiveDesc}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {allPlatforms.map((p) => {
            const acc = accounts.find((a) => a.platform === p);
            const active = Boolean(acc?.connected && acc?.bridgeEnabled);
            const spec = getPlatformSpecSafe(p, customNetworks);
            return (
              <button
                key={p}
                type="button"
                onClick={() => setSelectedPlatform(p)}
                className={`p-2 rounded-lg border transition-colors ${
                  selectedPlatform === p
                    ? 'border-indigo-500 bg-indigo-500/10'
                    : active
                      ? 'border-emerald-500/30 bg-emerald-500/5'
                      : 'border-slate-200 dark:border-slate-800 opacity-50'
                }`}
                title={`${spec.name}: ${active ? t.connectedLabel : t.notConnectedLabel}`}
              >
                <PlatformIcon platform={p} className={`w-4 h-4 ${getPlatformColorClass(p)}`} />
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left 5 Columns: Main Creator Profile Form */}
        <form
          onSubmit={handleSaveCreatorProfile}
          className="xl:col-span-5 bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center gap-4 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div className="w-16 h-16 rounded-full overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0">
              <MediaThumb src={avatarUrl} alt={displayName} />
            </div>
            <div className="space-y-1.5 min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                {displayName}
              </div>
              <div className="flex items-center gap-2">
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handleAvatarUpload(e.target.files)}
                />
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Avatar</span>
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Display Name
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Global Handle
              </label>
              <input
                type="text"
                required
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Creator Category
              </label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Video, Tech, Music..."
                className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Location
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Port-au-Prince / NYC"
                className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Website / Link-in-Bio
            </label>
            <input
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://yoursite.com"
              className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Creator Bio
            </label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {profileError && <div className="text-xs text-red-500">{profileError}</div>}

          <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="text-xs text-emerald-500 flex items-center gap-1">
              {profileSaved && (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Saved</span>
                </>
              )}
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
            >
              {savingProfile ? 'Saving...' : t.saveProfileBtn}
            </button>
          </div>
        </form>

        {/* Right 7 Columns: Per-Network Credentials & Influ Publishing Bridge Editor */}
        <div className="xl:col-span-7 bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              {t.networkIdentityTitle}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t.networkIdentitySub}
            </p>
          </div>

          {/* Network Selector Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-[#0B0F17] rounded-xl">
            {allPlatforms.map((p) => {
              const isSelected = selectedPlatform === p;
              const acc = accounts.find((a) => a.platform === p);
              const spec = getPlatformSpecSafe(p, customNetworks);
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    setSelectedPlatform(p);
                    setNetworkNotice(null);
                    setNetworkError(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    isSelected
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <PlatformIcon platform={p} className={`w-3.5 h-3.5 ${getPlatformColorClass(p)}`} />
                  <span>{spec.name.split(' ')[0]}</span>
                  {acc?.connected && (
                    <Check className="w-3 h-3 text-emerald-500" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Active Network Control Form */}
          <form onSubmit={handleSaveNetworkBridge} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <PlatformIcon
                  platform={selectedPlatform}
                  className={`w-4 h-4 ${getPlatformColorClass(selectedPlatform)}`}
                />
                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                  {getPlatformSpecSafe(selectedPlatform, customNetworks).name}
                </span>
                <span className="text-slate-400" aria-hidden="true">
                  ·
                </span>
                <span
                  className={`text-xs font-medium ${
                    activeAccount?.connected ? 'text-emerald-500' : 'text-slate-500'
                  }`}
                >
                  {activeAccount?.connected ? t.connectedLabel : t.notConnectedLabel}
                </span>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={activeDraft.bridgeEnabled}
                  onChange={(e) =>
                    updateDraftField(selectedPlatform, 'bridgeEnabled', e.target.checked)
                  }
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>Influ Auto-Publish Link</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Account Handle / Username
                </label>
                <input
                  type="text"
                  required
                  value={activeDraft.accountHandle}
                  onChange={(e) =>
                    updateDraftField(selectedPlatform, 'accountHandle', e.target.value)
                  }
                  placeholder="@yourhandle"
                  className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Channel / Page Display Name
                </label>
                <input
                  type="text"
                  value={activeDraft.accountName}
                  onChange={(e) =>
                    updateDraftField(selectedPlatform, 'accountName', e.target.value)
                  }
                  placeholder="Creator Studio"
                  className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Profile / Page URL
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="url"
                    value={activeDraft.profileUrl}
                    onChange={(e) =>
                      updateDraftField(selectedPlatform, 'profileUrl', e.target.value)
                    }
                    placeholder={`https://${selectedPlatform}.com/yourhandle`}
                    className="flex-1 px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  {activeDraft.profileUrl && (
                    <a
                      href={activeDraft.profileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-indigo-500"
                      title="Open profile URL"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Followers / Subscribers
                </label>
                <input
                  type="number"
                  min={0}
                  value={activeDraft.followersCount}
                  onChange={(e) =>
                    updateDraftField(selectedPlatform, 'followersCount', Number(e.target.value) || 0)
                  }
                  className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Network Bio / Default Signature
              </label>
              <textarea
                rows={2}
                value={activeDraft.networkBio}
                onChange={(e) =>
                  updateDraftField(selectedPlatform, 'networkBio', e.target.value)
                }
                placeholder="Bio or tagline specific to this social network..."
                className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {networkNotice && (
              <div className="px-3.5 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>{networkNotice}</span>
              </div>
            )}
            {networkError && (
              <div className="px-3.5 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-500">
                {networkError}
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Status: {activeAccount?.connected ? 'Connected & Ready' : 'Not Connected'}
              </span>
              <button
                type="submit"
                disabled={savingNetwork}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>{savingNetwork ? 'Linking...' : t.saveNetworkBridgeBtn}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
