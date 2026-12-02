import React, { useRef, useState } from 'react';
import { Check, Crown, Globe, Moon, Sun, Upload } from 'lucide-react';
import { LanguageCode, SUPPORTED_LANGUAGES, TranslationDict } from '../i18n';
import { api } from '../lib/api';
import {
  CustomNetworkDefinition,
  PLAN_CATALOG,
  SocialPlatform,
  UserProfile,
} from '../types';
import { CURRENCY_CONVERSION_NOTE, formatMultiCurrency } from '../utils/currency';
import { hasFullPlanAccess } from '../utils/planAccess';
import { MediaThumb } from './MediaThumb';

interface SettingsViewProps {
  user: UserProfile;
  customNetworks?: CustomNetworkDefinition[];
  theme: 'dark' | 'light';
  language: LanguageCode;
  t: TranslationDict;
  appUrl?: string;
  envReadiness?: Partial<Record<SocialPlatform, boolean>>;
  onToggleTheme: () => void;
  onChangeLanguage: (lang: LanguageCode) => void;
  onUserUpdated: (user: UserProfile) => void;
  onOpenPlanModal?: (highlight?: 'starter_500' | 'pro_1000') => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  theme,
  language,
  t,
  onToggleTheme,
  onChangeLanguage,
  onUserUpdated,
  onOpenPlanModal,
}) => {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [handle, setHandle] = useState(user.handle);
  const [bio, setBio] = useState(user.bio);
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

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
      setErrorMsg(err.message);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    setSavedNotice(false);
    try {
      const { user: updated } = await api.updateProfile({
        displayName,
        handle,
        bio,
        avatarUrl,
      });
      onUserUpdated(updated);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
          {t.settingsTitle}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {t.settingsSub}
        </p>
      </div>

      {/* Creator Profile Form */}
      <form
        onSubmit={handleSave}
        className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center gap-4">
          <div className="w-16 h-16 rounded-full overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0">
            <MediaThumb src={avatarUrl} alt={displayName} />
          </div>
          <div className="space-y-1.5">
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              Creator Avatar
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
                <span>Upload Photo</span>
              </button>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {user.email}
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Display Name
            </label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Creator Handle
            </label>
            <input
              type="text"
              required
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              className="w-full px-3.5 py-2 text-sm rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
            Creator Bio
          </label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full px-3.5 py-2 text-sm rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {errorMsg && <div className="text-xs text-red-500">{errorMsg}</div>}

        <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
            {savedNotice && (
              <>
                <Check className="w-4 h-4" />
                <span>Profile saved</span>
              </>
            )}
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
          >
            {saving ? 'Saving...' : t.saveProfileBtn}
          </button>
        </div>
      </form>

      {/* Subscription Plan Card */}
      <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Crown className="w-4 h-4 text-indigo-500" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Abònman & Plan (Gdes · $HT · USD)
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {user.role === 'super_admin' || user.role === 'admin'
              ? 'Kont Admin (VIP Par Defo) — aksè konplè sou tout rezo yo, Live Streaming, ak Pwomosyon Otomatik.'
              : user.isVip
                ? 'Kont VIP Full Access — aksè konplè sou tout rezo yo, Live Streaming, ak Pwomosyon Otomatik.'
                : user.subscriptionStatus === 'active' && user.subscriptionPlan !== 'none'
                  ? `${PLAN_CATALOG[user.subscriptionPlan].name} (${formatMultiCurrency(PLAN_CATALOG[user.subscriptionPlan].priceHtg).fullText}) — ${PLAN_CATALOG[user.subscriptionPlan].description}`
                  : `Okenn plan aktif. Chwazi ${formatMultiCurrency(500).fullText} oswa ${formatMultiCurrency(1000).fullText}.`}
          </p>
          <p className="text-[11px] font-mono text-slate-400">
            {CURRENCY_CONVERSION_NOTE}
          </p>
        </div>
        {onOpenPlanModal && !hasFullPlanAccess(user) && (
          <button
            type="button"
            onClick={() =>
              onOpenPlanModal(user.subscriptionPlan === 'starter_500' ? 'pro_1000' : 'starter_500')
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Crown className="w-3.5 h-3.5" />
            <span>Chwazi / Upgrade Plan</span>
          </button>
        )}
        {onOpenPlanModal && hasFullPlanAccess(user) && user.role === 'creator' && !user.isVip && (
          <button
            type="button"
            onClick={() => onOpenPlanModal('pro_1000')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-indigo-500/40 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Crown className="w-3.5 h-3.5" />
            <span>Jere Plan</span>
          </button>
        )}
      </div>

      {/* Appearance & 20-Language Selector */}
      <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Interface Appearance
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Currently using {theme === 'dark' ? 'Charcoal Dark' : 'Crisp Light'} studio theme
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-500" />}
            <span>Switch to {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
          </button>
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Globe className="w-4 h-4 text-indigo-500" />
              <span>{t.languageLabel}</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              20 languages supported including Kreyòl Ayisyen
            </p>
          </div>
          <select
            value={language}
            onChange={(e) => onChangeLanguage(e.target.value as LanguageCode)}
            className="px-3.5 py-2 text-xs font-medium rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.nativeName} ({lang.name})
              </option>
            ))}
          </select>
        </div>
      </div>

    </div>
  );
};
