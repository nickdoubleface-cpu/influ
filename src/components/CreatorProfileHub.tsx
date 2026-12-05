import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Coins,
  Crown,
  Mail,
  MapPin,
  Newspaper,
  RefreshCw,
  Share2,
  ShieldCheck,
  Sparkles,
  Upload,
  UserCog,
  Wallet,
} from 'lucide-react';
import { TranslationDict } from '../i18n';
import { api } from '../lib/api';
import {
  ConnectedAccount,
  CreditPricingConfig,
  CreatorWalletSummary,
  CustomNetworkDefinition,
  PLAN_CATALOG,
  SubscriptionPlanId,
  UserProfile,
} from '../types';
import { CURRENCY_CONVERSION_NOTE, formatMultiCurrency } from '../utils/currency';
import { hasFullPlanAccess } from '../utils/planAccess';
import { MediaThumb } from './MediaThumb';

interface CreatorProfileHubProps {
  user: UserProfile;
  accounts?: ConnectedAccount[];
  customNetworks?: CustomNetworkDefinition[];
  t: TranslationDict;
  creditsBalance?: number;
  creditPricing?: CreditPricingConfig | null;
  onCreditsBalanceChange?: (newBalance: number) => void;
  onOpenCreditTopup?: () => void;
  onOpenShareApp?: () => void;
  onGoToFeed?: () => void;
  onUserUpdated: (user: UserProfile) => void;
  onAccountUpdated?: (account: ConnectedAccount) => void;
  onAllAccountsUpdated?: (accounts: ConnectedAccount[]) => void;
  onGoToCompose: () => void;
  onOpenPlanModal?: (highlight?: Exclude<SubscriptionPlanId, 'none'>) => void;
}

export const CreatorProfileHub: React.FC<CreatorProfileHubProps> = ({
  user,
  t,
  creditsBalance,
  creditPricing,
  onCreditsBalanceChange,
  onOpenCreditTopup,
  onOpenShareApp,
  onGoToFeed,
  onUserUpdated,
  onGoToCompose,
  onOpenPlanModal,
}) => {
  const isAdminUser = user.role === 'super_admin' || user.role === 'admin';
  const isSuperAdmin = user.role === 'super_admin';

  // Creator Identity State (Consolidated here — zero profile controls inside Settings)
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

  // Real Cash Creator Wallet & Withdrawal State
  const [creatorWallet, setCreatorWallet] = useState<CreatorWalletSummary | null>(null);
  const [loadingWallet, setLoadingWallet] = useState(true);
  const [payoutMethod, setPayoutMethod] = useState<'MonCash' | 'NatCash' | 'Tranzak'>('MonCash');
  const [payoutAccount, setPayoutAccount] = useState('');
  const [savingPayoutAccount, setSavingPayoutAccount] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('250');
  const [requestingWithdraw, setRequestingWithdraw] = useState(false);
  const [walletNotice, setWalletNotice] = useState<string | null>(null);
  const [walletError, setWalletError] = useState<string | null>(null);

  const loadCreatorWallet = useCallback(async () => {
    setLoadingWallet(true);
    try {
      const res = await api.getCreatorWallet();
      setCreatorWallet(res.wallet);
      setPayoutMethod(res.wallet.payoutMethod);
      setPayoutAccount(res.wallet.payoutAccount || '');
      if (typeof res.wallet.creditsBalance === 'number') {
        onCreditsBalanceChange?.(res.wallet.creditsBalance);
      }
    } catch {
      // silent if unavailable
    } finally {
      setLoadingWallet(false);
    }
  }, [onCreditsBalanceChange]);

  useEffect(() => {
    loadCreatorWallet();
  }, [loadCreatorWallet]);

  const handleSavePayoutAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPayoutAccount(true);
    setWalletError(null);
    setWalletNotice(null);
    try {
      const res = await api.updateCreatorPayoutAccount({
        payoutMethod,
        payoutAccount,
      });
      setCreatorWallet(res.wallet);
      setWalletNotice('Kont pou resevwa lajan reyèl ou a anrejistre ak siksè!');
    } catch (err: any) {
      setWalletError(err?.message || 'Pa kapab sove nimewo peman an.');
    } finally {
      setSavingPayoutAccount(false);
    }
  };

  const handleRequestWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    setRequestingWithdraw(true);
    setWalletError(null);
    setWalletNotice(null);
    try {
      const res = await api.requestCreatorWithdrawal({
        amountHtg: Number(withdrawAmount),
        payoutMethod,
        payoutAccount: payoutAccount.trim() || undefined,
      });
      setCreatorWallet(res.wallet);
      setWalletNotice(
        `Demand retrè ${res.withdrawal.amountHtg.toLocaleString()} HTG voye bay administrasyon an!`
      );
    } catch (err: any) {
      setWalletError(err?.message || 'Pa kapab soumèt demand retrè a.');
    } finally {
      setRequestingWithdraw(false);
    }
  };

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

  const activePlan =
    user.subscriptionStatus === 'active' && user.subscriptionPlan !== 'none'
      ? PLAN_CATALOG[user.subscriptionPlan]
      : null;

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <UserCog className="w-5 h-5 text-indigo-500" />
            <span>Pwofil Mwen</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tout enfòmasyon pwofil ou, foto, biyografi ak plan abònman ou reyini nan espas sa a.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToCompose}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{t.publishNow}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Creator Profile Form */}
        <form
          onSubmit={handleSaveCreatorProfile}
          className="lg:col-span-7 bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center gap-4 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div className="w-16 h-16 rounded-full overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0">
              <MediaThumb src={avatarUrl} alt={displayName} />
            </div>
            <div className="space-y-1.5 min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                {displayName}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {handle} · {user.email}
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
                  <span>Chanje Foto Pwofil</span>
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Non Afichaj (Display Name)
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
                Handle (@nom)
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
                Kategori Kreyatè
              </label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Videyo, Mizik, Teknoloji..."
                className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Zòn / Vil (Pou Periferi DM)
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Pòtoprens / Kap-Ayisyen..."
                className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Sit Web / Lyen Pèsonèl
            </label>
            <input
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://sitou.com"
              className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Biyografi Kreyatè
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
                  <span>Pwofil la anrejistre!</span>
                </>
              )}
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
            >
              {savingProfile ? 'Ap Sove...' : t.saveProfileBtn}
            </button>
          </div>
        </form>

        {/* Right 5 Columns: Account Summary, Anonymity & Subscription Plan */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Crown className="w-4 h-4 text-indigo-500" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Abònman &amp; Plan Ou
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {isAdminUser
                ? 'Kont Administratè (VIP Par Defo) — aksè konplè sou tout espas ak zouti platfòm nan.'
                : user.isVip
                  ? 'Kont VIP Full Access — aksè konplè debloke.'
                  : activePlan
                    ? `${activePlan.name} (${formatMultiCurrency(activePlan.priceHtg).fullText}) — ${activePlan.description}`
                    : `Okenn plan aktif. Chwazi Plan Nwèl Gratis ($0.00 · Pataje APK), ${formatMultiCurrency(1000).fullText}, oswa ${formatMultiCurrency(2000).fullText}.`}
            </p>
            <div className="text-[11px] font-mono text-slate-400">
              {CURRENCY_CONVERSION_NOTE}
            </div>
            {onOpenPlanModal && !isAdminUser && (
              <button
                type="button"
                onClick={() =>
                  onOpenPlanModal(
                    hasFullPlanAccess(user)
                      ? 'pro_1000'
                      : user.subscriptionPlan === 'starter_500' ||
                          user.subscriptionPlan === 'christmas_apk'
                        ? 'pro_1000'
                        : 'christmas_apk'
                  )
                }
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors"
              >
                <Crown className="w-3.5 h-3.5" />
                <span>{hasFullPlanAccess(user) ? 'Jere Plan Ou' : 'Chwazi / Upgrade Plan'}</span>
              </button>
            )}
          </div>

          <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Detay Idantite &amp; Periferi
              </h3>
            </div>
            <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
              <div className="flex items-center justify-between gap-2 py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400 inline-flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5" />
                  Imèl Prive
                </span>
                <span className="font-mono text-[11px] text-slate-900 dark:text-white truncate">
                  {user.email}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 py-1.5 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400 inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" />
                  Zòn Periferi
                </span>
                <span className="font-medium text-slate-900 dark:text-white truncate">
                  {location || 'Detekte Otomatikman pa Rezo'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed pt-1">
                Sou Rezo INFLU a, imèl ou pa janm parèt. Lòt itilizatè yo wè sèlman ID anonim ou an lè y ap voye mesaj prive (DM).
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Bous Kredi Piblikasyon Mwen (Pou Creator ak Lòt Admin yo) */}
      {(() => {
        const effectivePricing = creatorWallet?.creditPricing || creditPricing;
        const effectiveBalance =
          typeof creatorWallet?.creditsBalance === 'number'
            ? creatorWallet.creditsBalance
            : creditsBalance ?? 0;
        const costs =
          user.role === 'admin'
            ? effectivePricing?.otherAdminCosts
            : effectivePricing?.creatorCosts;
        const packHtg = effectivePricing?.packPriceHtg ?? 50;
        const packCredits = effectivePricing?.packCredits ?? 10;
        const minPublishCost = costs?.publishPost ?? 3;
        const pubsPerPack = minPublishCost > 0 ? Math.floor(packCredits / minPublishCost) : 0;
        const hasEnoughToPublish = isSuperAdmin || effectiveBalance >= minPublishCost;

        return (
          <div className="bg-white dark:bg-[#131A26] border border-amber-500/35 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Coins className="w-4 h-4 text-amber-500" />
                  <span>
                    Bous Kredi Piblikasyon Mwen ({user.role === 'admin' ? 'Admin Delege' : isSuperAdmin ? 'Super Admin' : 'Kreyatè'})
                  </span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isSuperAdmin
                    ? 'Super Admin gen aksè ilimite san kredi.'
                    : `${packHtg} Gdes = ${packCredits} Kredi (${pubsPerPack} piblikasyon) · Chak pataj app la = +1 Kredi gratis!`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!isSuperAdmin && onOpenShareApp && (
                  <button
                    type="button"
                    onClick={onOpenShareApp}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Pataje App (+1 Kredi)</span>
                  </button>
                )}
                {!isSuperAdmin && onOpenCreditTopup && (
                  <button
                    type="button"
                    onClick={onOpenCreditTopup}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Rechaje Kredi ({packHtg} Gdes = {packCredits} Kredi)</span>
                  </button>
                )}
              </div>
            </div>

            {!hasEnoughToPublish && (
              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-700 dark:text-rose-300">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
                  <span>
                    Ou pa gen ase kredi ({effectiveBalance} Kredi) pou pibliye kounye a. Ou ka gade fil aktyalite a sèlman oswa rechaje bous kredi w la.
                  </span>
                </div>
                {onGoToFeed && (
                  <button
                    type="button"
                    onClick={onGoToFeed}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shrink-0"
                  >
                    <Newspaper className="w-3.5 h-3.5" />
                    <span>Gade Fil Aktyalite</span>
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Kredi Disponib</div>
                <div className="text-lg font-bold font-mono tabular-nums text-amber-500 mt-0.5">
                  {isSuperAdmin ? 'Ilimite' : `${effectiveBalance} Kredi`}
                </div>
                {!isSuperAdmin && minPublishCost > 0 && (
                  <div className="text-[10px] font-mono text-slate-400">
                    ≈ {Math.floor(effectiveBalance / minPublishCost)} piblikasyon disponib
                  </div>
                )}
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Total Kredi Achte</div>
                <div className="text-lg font-bold font-mono tabular-nums text-emerald-500 mt-0.5">
                  {(creatorWallet?.totalCreditsPurchased || 0).toLocaleString()}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Kredi Itilize</div>
                <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                  {(creatorWallet?.totalCreditsSpent || 0).toLocaleString()}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Pri Aksyon Yo</div>
                <div className="text-[11px] font-mono text-slate-700 dark:text-slate-300 mt-1 space-y-0.5">
                  <div>Pòs/INFLU: {costs?.publishPost ?? 3} kr</div>
                  <div>Live: {costs?.startLive ?? 5} kr · Turbo: {costs?.autoPromote ?? 4} kr</div>
                </div>
              </div>
            </div>

            {(creatorWallet?.creditTransactions?.length || 0) > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Istwa Bous Kredi ({creatorWallet?.creditTransactions?.length})
                </div>
                <div className="space-y-1.5 max-h-44 overflow-y-auto">
                  {creatorWallet?.creditTransactions?.slice(0, 10).map((ctx) => (
                    <div
                      key={ctx.id}
                      className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0 truncate text-slate-700 dark:text-slate-300">
                        <span className="font-semibold text-slate-900 dark:text-white">{ctx.note || ctx.actionKey}</span>
                        {ctx.paymentMethod ? ` · ${ctx.paymentMethod}` : ''}
                      </div>
                      <div className="flex items-center gap-2 shrink-0 font-mono">
                        <span className={ctx.creditsDelta >= 0 ? 'text-emerald-500 font-bold' : 'text-rose-500 font-bold'}>
                          {ctx.creditsDelta >= 0 ? `+${ctx.creditsDelta}` : ctx.creditsDelta} kr
                        </span>
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded ${
                            ctx.status === 'completed'
                              ? 'bg-emerald-500/15 text-emerald-500'
                              : ctx.status === 'rejected'
                                ? 'bg-rose-500/15 text-rose-500'
                                : 'bg-amber-500/15 text-amber-500'
                          }`}
                        >
                          {ctx.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* Real Cash Creator Wallet (Tips, Paid Content Sales & Withdrawals) */}
      <div className="bg-white dark:bg-[#131A26] border border-emerald-500/30 rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Wallet className="w-4 h-4 text-emerald-500" />
              <span>Bous Lajan Reyèl Mwen (Tips, Konteni Peye &amp; Retrè)</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Ou touche{' '}
              <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                {creatorWallet?.creatorSharePercent ?? 80}%
              </span>{' '}
              nan chak tip oswa deblokaj konteni peye fanatik ou yo peye ak Tranzak, MonCash oswa NatCash.
            </p>
          </div>
          <button
            type="button"
            disabled={loadingWallet}
            onClick={loadCreatorWallet}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingWallet ? 'animate-spin' : ''}`} />
            <span>Aktyalize</span>
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Disponib pou Retire</div>
            <div className="text-lg font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
              {(creatorWallet?.availableBalanceHtg || 0).toLocaleString()} HTG
            </div>
            <div className="text-[10px] font-mono text-slate-400">
              ≈ ${(creatorWallet?.availableBalanceUsd || 0).toFixed(2)} USD
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Retrè Annatant</div>
            <div className="text-lg font-bold font-mono tabular-nums text-amber-500 mt-0.5">
              {(creatorWallet?.pendingWithdrawalHtg || 0).toLocaleString()} HTG
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Total Ou Fè</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
              {(creatorWallet?.totalEarnedHtg || 0).toLocaleString()} HTG
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Deja Retire</div>
            <div className="text-lg font-bold font-mono tabular-nums text-indigo-500 mt-0.5">
              {(creatorWallet?.totalWithdrawnHtg || 0).toLocaleString()} HTG
            </div>
          </div>
        </div>

        {walletNotice && (
          <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-600 dark:text-emerald-300">
            {walletNotice}
          </div>
        )}
        {walletError && (
          <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400">
            {walletError}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <form
            onSubmit={handleSavePayoutAccount}
            className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 space-y-3"
          >
            <div className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Coins className="w-4 h-4 text-emerald-500" />
              <span>Konfigire Kont Peman Ou (MonCash / NatCash / Tranzak)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                value={payoutMethod}
                onChange={(e) => setPayoutMethod(e.target.value as 'MonCash' | 'NatCash' | 'Tranzak')}
                className="px-2.5 py-2 text-xs rounded-lg bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              >
                <option value="MonCash">MonCash</option>
                <option value="NatCash">NatCash</option>
                <option value="Tranzak">Tranzak</option>
              </select>
              <input
                type="text"
                required
                value={payoutAccount}
                onChange={(e) => setPayoutAccount(e.target.value)}
                placeholder="+509... oswa ID Tranzak"
                className="sm:col-span-2 px-3 py-2 text-xs font-mono rounded-lg bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>
            <button
              type="submit"
              disabled={savingPayoutAccount}
              className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold"
            >
              {savingPayoutAccount ? 'Ap Sove...' : 'Anrejistre Nimewo Peman'}
            </button>
          </form>

          <form
            onSubmit={handleRequestWithdrawal}
            className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 space-y-3"
          >
            <div className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
              <ArrowUpRight className="w-4 h-4 text-indigo-500" />
              <span>
                Mande Retrè Reyèl (Min {creatorWallet?.minWithdrawalHtg || 250} HTG)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={creatorWallet?.minWithdrawalHtg || 250}
                max={Math.max(creatorWallet?.minWithdrawalHtg || 250, creatorWallet?.availableBalanceHtg || 250)}
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value)}
                className="flex-1 px-3 py-2 text-xs font-mono rounded-lg bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                disabled={
                  requestingWithdraw ||
                  (creatorWallet?.availableBalanceHtg || 0) < (creatorWallet?.minWithdrawalHtg || 250)
                }
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold whitespace-nowrap"
              >
                {requestingWithdraw ? 'Ap Voye...' : 'Retire Lajan Reyèl'}
              </button>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Peman yo voye dirèkteman sou {payoutMethod} ({payoutAccount || 'konfigire nimewo w'}) apre verifikasyon.
            </p>
          </form>
        </div>

        {(creatorWallet?.transactions?.length || 0) > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Dènye Revni Konteni ({creatorWallet?.transactions.length})
            </div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {creatorWallet?.transactions.slice(0, 10).map((tx) => (
                <div
                  key={tx.id}
                  className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {tx.txType === 'unlock' ? 'Deblokaj' : tx.txType === 'boost' ? 'Boust' : 'Tip'}
                    </span>{' '}
                    <span className="text-slate-500 dark:text-slate-400 truncate">
                      · {tx.postTitle || tx.postId} ({tx.paymentMethod})
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 font-mono">
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                      +{tx.creatorShareHtg.toLocaleString()} HTG
                    </span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded ${
                        tx.status === 'completed'
                          ? 'bg-emerald-500/15 text-emerald-500'
                          : tx.status === 'rejected'
                            ? 'bg-rose-500/15 text-rose-500'
                            : 'bg-amber-500/15 text-amber-500'
                      }`}
                    >
                      {tx.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {(creatorWallet?.withdrawals?.length || 0) > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Istwa Demand Retrè ({creatorWallet?.withdrawals.length})
            </div>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {creatorWallet?.withdrawals.map((wd) => (
                <div
                  key={wd.id}
                  className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">
                      {wd.amountHtg.toLocaleString()} HTG
                    </span>{' '}
                    <span className="text-slate-500 dark:text-slate-400">
                      via {wd.payoutMethod} ({wd.payoutAccount})
                    </span>
                  </div>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                      wd.status === 'paid'
                        ? 'bg-emerald-500/15 text-emerald-500'
                        : wd.status === 'rejected'
                          ? 'bg-rose-500/15 text-rose-500'
                          : 'bg-amber-500/15 text-amber-500'
                    }`}
                  >
                    {wd.status === 'paid'
                      ? `Peye (${wd.payoutReference})`
                      : wd.status === 'rejected'
                        ? 'Refize'
                        : 'Annatant'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
