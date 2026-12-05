import React from 'react';
import { ArrowRight, Globe, Moon, ShieldCheck, Sparkles, Sun, UserCog } from 'lucide-react';
import { LanguageCode, SUPPORTED_LANGUAGES, TranslationDict } from '../i18n';
import {
  CustomNetworkDefinition,
  InfluNetworkPost,
  SocialPlatform,
  SubscriptionPlanId,
  UserProfile,
} from '../types';
import { InfluMagneticBar } from './InfluMagneticBar';

interface SettingsViewProps {
  user: UserProfile;
  customNetworks?: CustomNetworkDefinition[];
  theme: 'dark' | 'light';
  language: LanguageCode;
  t: TranslationDict;
  appUrl?: string;
  envReadiness?: Partial<Record<SocialPlatform, boolean>>;
  isVisitor?: boolean;
  magneticBarProps?: {
    featuredPost: InfluNetworkPost | null;
    subscriberCount: number;
    isSubscribed: boolean;
    onVisitInflu: () => void;
    onOpenFeaturedPost: (postId: string) => void;
    onFeedUpdated: () => void;
  };
  onToggleTheme: () => void;
  onChangeLanguage: (lang: LanguageCode) => void;
  onUserUpdated: (user: UserProfile) => void;
  onOpenPlanModal?: (highlight?: Exclude<SubscriptionPlanId, 'none'>) => void;
  onNavigateProfile?: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  theme,
  language,
  t,
  isVisitor = false,
  magneticBarProps,
  onToggleTheme,
  onChangeLanguage,
  onNavigateProfile,
}) => {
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
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-indigo-500" />
            )}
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

      {/* Bar Mayetik INFLU (moved inside Settings per layout organization) */}
      {magneticBarProps && (
        <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-indigo-500" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Bar Mayetik INFLU &amp; Aksè Rapid Piblik
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Like, repataje, abòne, pataje, oswa kopye lyen Rezo INFLU a dirèkteman isit la nan paramèt yo.
              </p>
            </div>
          </div>
          <InfluMagneticBar embedded {...magneticBarProps} />
        </div>
      )}

      {/* Dedicated Separation Notice: Profile lives inside Pwofil */}
      {!isVisitor && onNavigateProfile && (
        <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-500 shrink-0">
              <UserCog className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Pwofil Kreyatè &amp; Abònman
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tout modifikasyon foto pwofil, non, handle, bio ak abònman ou yo jere sèlman nan paj Pwofil la.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onNavigateProfile}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <span>Ale nan Pwofil</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Privacy & Session Security Card */}
      <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-500 shrink-0">
          <ShieldCheck className="w-4 h-4" />
        </div>
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Pwoteksyon Konfidansyalite &amp; Sesyon INFLU
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Sou Rezo INFLU a, idantite pèsonèl ou rete konfidansyèl (ID-XXXX sèlman) epi tout kominikasyon prive pwoteje kont move konteni, vyolans, ak enfiltrasyon.
          </p>
        </div>
      </div>
    </div>
  );
};
