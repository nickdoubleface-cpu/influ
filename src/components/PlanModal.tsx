import React, { useEffect, useState } from 'react';
import {
  Check,
  CreditCard,
  Crown,
  Download,
  ExternalLink,
  Gift,
  Loader2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  ChristmasPromoConfig,
  CustomNetworkDefinition,
  PLAN_CATALOG,
  PaymentConfig,
  SubscriptionPlanId,
  UserProfile,
} from '../types';
import { CURRENCY_CONVERSION_NOTE, formatMultiCurrency } from '../utils/currency';
import { getPlatformSpecSafe, hasFullPlanAccess } from '../utils/planAccess';
import { getPlatformColorClass, PlatformIcon } from './PlatformIcon';
import { PrivacyPolicyModal } from './PrivacyPolicyView';
import { RealAppSharePanel } from './RealAppSharePanel';

interface PlanModalProps {
  isOpen: boolean;
  user: UserProfile;
  customNetworks?: CustomNetworkDefinition[];
  highlightedPlan?: Exclude<SubscriptionPlanId, 'none'>;
  onClose: () => void;
  onPlanUpdated: (user: UserProfile) => void;
}

export const PlanModal: React.FC<PlanModalProps> = ({
  isOpen,
  user,
  customNetworks = [],
  highlightedPlan,
  onClose,
  onPlanUpdated,
}) => {
  const [selectedPlan, setSelectedPlan] = useState<Exclude<SubscriptionPlanId, 'none'>>(
    highlightedPlan || (user.subscriptionPlan === 'none' ? 'christmas_apk' : user.subscriptionPlan)
  );
  const [paymentMethod, setPaymentMethod] = useState<'MonCash' | 'NatCash' | 'Tranzak' | 'Card'>(
    'MonCash'
  );
  const [referenceCode, setReferenceCode] = useState('');
  const [payerPhone, setPayerPhone] = useState('');
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfig | null>(null);
  const [christmasConfig, setChristmasConfig] = useState<ChristmasPromoConfig | null>(null);
  const [pendingOrderId, setPendingOrderId] = useState('');
  const [moncashCheckoutUrl, setMoncashCheckoutUrl] = useState<string | null>(null);
  const [pendingTranzakRequestId, setPendingTranzakRequestId] = useState('');
  const [tranzakCheckoutUrl, setTranzakCheckoutUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [verifyingMoncash, setVerifyingMoncash] = useState(false);
  const [verifyingTranzak, setVerifyingTranzak] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (highlightedPlan) {
      setSelectedPlan(highlightedPlan);
    }
  }, [highlightedPlan, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    api
      .getBillingPlans()
      .then((res) => {
        if (res.paymentConfig) setPaymentConfig(res.paymentConfig);
        if (res.christmasConfig) setChristmasConfig(res.christmasConfig);
      })
      .catch(() => {});
  }, [isOpen]);

  if (!isOpen) return null;

  const showChristmasPlan = christmasConfig ? christmasConfig.christmasPromoEnabled : true;
  const plans = [
    ...(showChristmasPlan ? [PLAN_CATALOG.christmas_apk] : []),
    PLAN_CATALOG.starter_500,
    PLAN_CATALOG.pro_1000,
  ];
  const currentActivePlan = user.subscriptionStatus === 'active' ? user.subscriptionPlan : 'none';
  const isVipFull =
    hasFullPlanAccess(user) &&
    (user.isVip || user.role === 'admin' || user.role === 'super_admin');
  const enabledCustom = customNetworks.filter((n) => n.enabled);
  const selectedCurrency = formatMultiCurrency(PLAN_CATALOG[selectedPlan].priceHtg);

  const hasDirectNumber =
    (paymentMethod === 'MonCash' && Boolean(paymentConfig?.moncashNumber)) ||
    (paymentMethod === 'NatCash' && Boolean(paymentConfig?.natcashNumber));
  const receivingNumber =
    paymentMethod === 'MonCash'
      ? paymentConfig?.moncashNumber || ''
      : paymentMethod === 'NatCash'
        ? paymentConfig?.natcashNumber || ''
        : '';

  const handleStartMonCashApi = async () => {
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await api.createMonCashCheckout(selectedPlan);
      setPendingOrderId(res.orderId);
      setMoncashCheckoutUrl(res.redirectUrl);
      setSuccessMsg(
        `Lyen MonCash kreye (Order: ${res.orderId}). Klike sou lyen anba a pou peye, epi retounen pou verifye.`
      );
    } catch (err: any) {
      setErrorMsg(err.message || 'Pa kapab kreye lyen MonCash la.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyMonCash = async () => {
    if (!pendingOrderId && !referenceCode.trim()) {
      setErrorMsg('Antre Transaction ID MonCash la oswa kreye yon peman dabò.');
      return;
    }
    setVerifyingMoncash(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await api.verifyMonCashPayment({
        orderId: pendingOrderId || undefined,
        transactionId: referenceCode.trim() || undefined,
      });
      onPlanUpdated(res.user);
      setSuccessMsg(
        `Peman MonCash konfime! ${PLAN_CATALOG[selectedPlan].name} (${selectedCurrency.fullText}) aktive.`
      );
      setTimeout(() => onClose(), 1000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Verifikasyon MonCash la echwe.');
    } finally {
      setVerifyingMoncash(false);
    }
  };

  const handleStartTranzakApi = async () => {
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await api.createTranzakCheckout(selectedPlan);
      setPendingOrderId(res.orderId);
      setPendingTranzakRequestId(res.requestId);
      setTranzakCheckoutUrl(res.redirectUrl);
      setSuccessMsg(
        `Lyen Tranzak kreye (${res.amount} ${res.currencyCode} · Ref: ${res.orderId}). Klike "Ouvri Paj Tranzak" pou peye, epi verifye apre.`
      );
    } catch (err: any) {
      setErrorMsg(err.message || 'Pa kapab kreye lyen Tranzak la.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyTranzak = async () => {
    if (!pendingTranzakRequestId && !pendingOrderId && !referenceCode.trim()) {
      setErrorMsg('Kreye yon peman Tranzak dabò oswa antre Request ID / Order ID la.');
      return;
    }
    setVerifyingTranzak(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const refInput = referenceCode.trim();
      const res = await api.verifyTranzakPayment({
        requestId: pendingTranzakRequestId || (refInput.startsWith('REQ') ? refInput : undefined),
        orderId: pendingOrderId || (!refInput.startsWith('REQ') && refInput ? refInput : undefined),
      });
      onPlanUpdated(res.user);
      setSuccessMsg(
        `Peman Tranzak konfime! ${PLAN_CATALOG[selectedPlan].name} (${selectedCurrency.fullText}) aktive.`
      );
      setTimeout(() => onClose(), 1000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Verifikasyon Tranzak la echwe.');
    } finally {
      setVerifyingTranzak(false);
    }
  };

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedPlan === 'christmas_apk') {
      setErrorMsg(
        'Itilize bouton pataj WhatsApp, Facebook, Telegram oswa App Pataj anlè yo pou pataje app la reyèlman anvan ou jwenn aksè.'
      );
      return;
    }
    if (paymentMethod === 'Tranzak') {
      if (paymentConfig?.tranzakApiConfigured) {
        await handleStartTranzakApi();
      } else {
        setErrorMsg(
          'Peman Tranzak poko aktive. Itilize MonCash oswa NatCash pou aktive plan ou touswit.'
        );
      }
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const requiresManualApproval = hasDirectNumber;
      if (requiresManualApproval && referenceCode.trim().length < 4) {
        setErrorMsg(
          'Antre referans / ID tranzaksyon SMS ou resevwa apre w fin voye kòb la (omwen 4 karaktè).'
        );
        setSubmitting(false);
        return;
      }
      const res = await api.subscribePlan({
        planId: selectedPlan,
        paymentMethod,
        referenceCode: referenceCode.trim() || undefined,
        payerPhone: payerPhone.trim() || undefined,
        manualApproval: requiresManualApproval,
      });
      onPlanUpdated(res.user);
      if (requiresManualApproval) {
        setSuccessMsg(
          `Demann peman ${paymentMethod} anrejistre (${res.payment.referenceCode}). Admin lan ap verifye SMS la pou aktive plan ou.`
        );
      } else {
        setSuccessMsg(
          `${PLAN_CATALOG[selectedPlan].name} (${formatMultiCurrency(PLAN_CATALOG[selectedPlan].priceHtg).fullText}) aktive!`
        );
        setTimeout(() => {
          onClose();
        }, 900);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Could not activate plan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs overflow-y-auto">
      <div className="w-full max-w-4xl bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden my-auto">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600/15 text-indigo-500 flex items-center justify-center">
              <Crown className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Plan Nwèl Gratis & Abònman Influ (Gdes / USD)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {CURRENCY_CONVERSION_NOTE}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubscribe} className="p-6 space-y-6">
          {isVipFull && (
            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-3 text-xs text-amber-700 dark:text-amber-300">
              <div className="flex items-center gap-2">
                <Crown className="w-4 h-4 shrink-0" />
                <span>
                  <strong>Kont VIP Full Access aktif:</strong> Ou gentan gen aksè konplè sou tout rezo yo, Live Streaming, ak Pwomosyon Otomatik gratis.
                </span>
              </div>
            </div>
          )}

          <div
            className={`grid grid-cols-1 gap-4 ${
              plans.length === 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'
            }`}
          >
            {plans.map((plan) => {
              const isSelected = selectedPlan === plan.id;
              const isCurrent = currentActivePlan === plan.id;
              const isChristmas = plan.id === 'christmas_apk';
              const isPro = plan.id === 'pro_1000';
              const money = formatMultiCurrency(plan.priceHtg);
              const displayPlatforms = isPro
                ? [...plan.allowedPlatforms, ...enabledCustom.map((c) => c.slug)]
                : plan.allowedPlatforms;

              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => {
                    setSelectedPlan(plan.id);
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
                  className={`text-left rounded-xl border p-4 transition-all flex flex-col justify-between gap-3 ${
                    isSelected
                      ? isChristmas
                        ? 'border-emerald-500 bg-emerald-500/10 ring-2 ring-emerald-500/30'
                        : 'border-indigo-500 bg-indigo-600/10 ring-2 ring-indigo-500/30'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B0F17] hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[11px] font-semibold uppercase tracking-wider ${
                          isChristmas
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-indigo-600 dark:text-indigo-400'
                        }`}
                      >
                        {plan.name}
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-md shrink-0 ${
                          isChristmas
                            ? 'bg-emerald-600 text-white'
                            : isPro
                              ? 'bg-indigo-600 text-white'
                              : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {plan.badge}
                      </span>
                    </div>

                    {/* HTG Price with USD directly below */}
                    <div>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                          {plan.priceHtg === 0 ? 'GRATIS (0' : plan.priceHtg.toLocaleString()}
                        </span>
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          {plan.priceHtg === 0 ? 'Gdes · Desanm)' : 'Gdes / mwa'}
                        </span>
                      </div>
                      <div className="text-xs font-mono font-semibold text-indigo-600 dark:text-indigo-300 mt-0.5">
                        {money.usdText} {plan.priceHtg === 0 ? '· Pataje APK' : '/ mwa'}
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      {plan.description}
                    </p>

                    <div className="space-y-1 text-[11px]">
                      <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                        <Check className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {isChristmas
                            ? 'Rezo INFLU, Google & Fil Aktyalite Piblik'
                            : 'Piblikasyon Tèks, Foto & Videyo'}
                        </span>
                      </div>
                      <div
                        className={`flex items-center gap-1.5 ${
                          plan.includesAutoPromote || isChristmas
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-400 line-through'
                        }`}
                      >
                        {plan.includesAutoPromote || isChristmas ? (
                          <Check className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <X className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>
                          {isChristmas
                            ? 'Pwomosyon Desanm sou Fil Aktyalite'
                            : 'Diffizyon Live + Pwomosyon Otomatik'}
                        </span>
                      </div>
                      <div
                        className={`flex items-center gap-1.5 ${
                          plan.includesCustomNetworks
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-400 line-through'
                        }`}
                      >
                        {plan.includesCustomNetworks ? (
                          <Check className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <X className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>Full Access Tout Rezo & Rezo Custom (Apre Nwèl)</span>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80 space-y-1.5">
                      <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                        {isChristmas
                          ? 'Fil Piblikasyon Nwèl (Rezo Piblik):'
                          : `Rezo ki enkli (${displayPlatforms.length}):`}
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {displayPlatforms.map((p) => {
                          const spec = getPlatformSpecSafe(p, customNetworks);
                          return (
                            <span
                              key={p}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 text-[10px] font-medium text-slate-800 dark:text-slate-200"
                            >
                              <PlatformIcon
                                platform={p}
                                className={`w-3 h-3 ${getPlatformColorClass(p)}`}
                              />
                              <span>{spec.name.split(' ')[0]}</span>
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1 text-xs font-semibold">
                    {isCurrent ? (
                      <span className="inline-flex items-center gap-1 text-emerald-500">
                        <Check className="w-3.5 h-3.5" />
                        <span>Plan aktif kounya</span>
                      </span>
                    ) : isSelected ? (
                      <span
                        className={`inline-flex items-center gap-1 ${
                          isChristmas ? 'text-emerald-500' : 'text-indigo-500'
                        }`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Chwazi</span>
                      </span>
                    ) : (
                      <span className="text-slate-400">Klike pou chwazi</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {selectedPlan === 'christmas_apk' ? (
            <div className="p-5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <Gift className="w-4 h-4 text-emerald-500" />
                    <span>Pataje APK a pou Debloke Plan Nwèl Gratis ($0.00 USD)</span>
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Plan Nwèl Desanm nan gratis nèt: sèl kondisyon se pataje lyen APK INFLU a ak zanmi ou yo.
                    Piblikasyon ou yo ap parèt sou <strong>Rezo INFLU</strong>, <strong>Google</strong>, ak fil aktyalite piblik Facebook ak lòt rezo yo pandan Mòd Nwèl la — tout sèvis konplè yo ap disponib biento.
                  </p>
                </div>
                <a
                  href="/apk"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#131A26] border border-emerald-500/40 text-xs font-semibold text-emerald-600 dark:text-emerald-300"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Paj APK (/apk)</span>
                </a>
              </div>

              <RealAppSharePanel
                isUnlocked={currentActivePlan === 'christmas_apk'}
                onUnlocked={(updatedUser) => {
                  onPlanUpdated(updatedUser);
                  setSuccessMsg(
                    'Bravo! Pataj app la konfime — Plan Nwèl Gratis ($0.00 USD) debloke!'
                  );
                  setTimeout(() => onClose(), 1200);
                }}
              />
            </div>
          ) : (
            /* Payment Method & Confirmation for 1,000 Gdes & 2,000 Gdes plans */
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Metòd Peman
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(['MonCash', 'NatCash', 'Tranzak', 'Card'] as const).map((method) => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => {
                          setPaymentMethod(method);
                          setErrorMsg(null);
                        }}
                        className={`py-2 px-2.5 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                          paymentMethod === method
                            ? 'border-indigo-500 bg-indigo-600/15 text-indigo-600 dark:text-indigo-300'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A26] text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {method === 'Card' || method === 'Tranzak' ? (
                          <CreditCard className="w-3.5 h-3.5" />
                        ) : (
                          <Smartphone className="w-3.5 h-3.5" />
                        )}
                        <span>{method}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    {hasDirectNumber
                      ? 'Referans / ID Tranzaksyon SMS la *'
                      : paymentMethod === 'Tranzak'
                        ? 'Tranzak Request ID / Order ID (opsyonèl)'
                        : 'Referans Tranzaksyon (opsyonèl)'}
                  </label>
                  <input
                    type="text"
                    value={referenceCode}
                    onChange={(e) => setReferenceCode(e.target.value)}
                    placeholder={
                      hasDirectNumber
                        ? 'egz. 1559482019 (ID SMS)'
                        : paymentMethod === 'Tranzak'
                          ? 'egz. REQ... oswa TRZ...'
                          : 'egz. MC-849201'
                    }
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              {paymentMethod === 'Tranzak' && (
                <div className="p-3.5 rounded-lg bg-indigo-500/10 border border-indigo-500/25 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-slate-700 dark:text-slate-200">
                      <strong>Tranzak Checkout ({paymentConfig?.tranzakCurrency || 'HTG'}):</strong>{' '}
                      {paymentConfig?.tranzakApiConfigured
                        ? 'Peye ak Kat (Visa/Mastercard), MonCash, NatCash oswa Wallet sou Tranzak pou debloke plan ou otomatikman.'
                        : 'Peman Tranzak la ap prepare. Ou ka peye ak MonCash oswa NatCash touswit.'}
                    </div>
                    {paymentConfig?.tranzakApiConfigured ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={handleStartTranzakApi}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors"
                        >
                          {submitting ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <CreditCard className="w-3.5 h-3.5" />
                          )}
                          <span>Peye ak Tranzak</span>
                        </button>
                        {tranzakCheckoutUrl && (
                          <a
                            href={tranzakCheckoutUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors"
                          >
                            <span>Ouvri Paj Tranzak</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        {(pendingTranzakRequestId || pendingOrderId || referenceCode.trim().length > 0) && (
                          <button
                            type="button"
                            disabled={verifyingTranzak}
                            onClick={handleVerifyTranzak}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-indigo-500/40 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/10 text-xs font-semibold transition-colors"
                          >
                            {verifyingTranzak && <Loader2 className="w-3 h-3 animate-spin" />}
                            <span>Verifye Peman Tranzak</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <span className="px-2.5 py-1 rounded text-[11px] font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30">
                        Itilize MonCash / NatCash
                      </span>
                    )}
                  </div>
                </div>
              )}

              {paymentMethod === 'MonCash' && paymentConfig?.moncashApiConfigured && (
                <div className="p-3 rounded-lg bg-indigo-500/10 border border-indigo-500/25 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-700 dark:text-slate-200">
                    <strong>Checkout Otomatik MonCash Business:</strong> Jenere yon lyen peman ofisyèl epi debloke plan ou otomatikman.
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleStartMonCashApi}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold transition-colors"
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>Kreye Lyen MonCash</span>
                    </button>
                    {moncashCheckoutUrl && (
                      <a
                        href={moncashCheckoutUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors"
                      >
                        <span>Ouvri Paj MonCash</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                    {(pendingOrderId || referenceCode.trim().length > 0) && (
                      <button
                        type="button"
                        disabled={verifyingMoncash}
                        onClick={handleVerifyMonCash}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-indigo-500/40 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/10 text-xs font-semibold transition-colors"
                      >
                        {verifyingMoncash && <Loader2 className="w-3 h-3 animate-spin" />}
                        <span>Verifye Peman</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {hasDirectNumber && (
                <div className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/30 space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-amber-800 dark:text-amber-300">
                      Voye {selectedCurrency.gdesText} ({selectedCurrency.usdText}) sou nimewo {paymentMethod} sa a:
                    </span>
                    <span className="font-mono font-bold text-sm text-slate-900 dark:text-white bg-white dark:bg-[#131A26] px-2.5 py-1 rounded border border-amber-500/30">
                      {receivingNumber}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300">
                    Benefisyè: <strong>{paymentConfig?.beneficiaryName || 'INFLU Publishing Hub'}</strong> · Apre transfè a, antre ID tranzaksyon SMS la anwo a ak nimewo telefòn ou anba a pou Admin lan konfime plan ou.
                  </div>
                  <input
                    type="text"
                    value={payerPhone}
                    onChange={(e) => setPayerPhone(e.target.value)}
                    placeholder="Nimewo telefòn ki voye kòb la (egz. +509 3700-0000)"
                    className="w-full sm:w-72 px-3 py-1.5 text-xs font-mono rounded-lg bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              )}

              {errorMsg && (
                <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-500">
                  {errorMsg}
                </div>
              )}
              {successMsg && (
                <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-500">
                  {successMsg}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Total pou peye:{' '}
                  <strong className="text-slate-900 dark:text-white font-mono">
                    {selectedCurrency.gdesText} ({selectedCurrency.usdText}) / mwa
                  </strong>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPrivacyOpen(true)}
                    className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline mr-1"
                  >
                    Politik Konfidansyalite &amp; Sekirite Peman
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    Anile
                  </button>
                  <button
                    type="submit"
                    disabled={
                      submitting || (paymentMethod === 'Tranzak' && !paymentConfig?.tranzakApiConfigured)
                    }
                    className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
                  >
                    {submitting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ShieldCheck className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {submitting
                        ? 'Anrejistreman...'
                        : paymentMethod === 'Tranzak'
                          ? `Peye ak Tranzak (${selectedCurrency.compactText})`
                          : hasDirectNumber
                            ? `Soumèt Peman (${selectedCurrency.compactText})`
                            : `Aktive (${selectedCurrency.compactText})`}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </form>
      </div>
      <PrivacyPolicyModal isOpen={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </div>
  );
};

