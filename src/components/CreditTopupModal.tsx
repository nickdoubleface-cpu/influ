import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  CreditCard,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { CreditPricingConfig, PaymentConfig, UserProfile } from '../types';

interface CreditTopupModalProps {
  isOpen: boolean;
  user: UserProfile;
  creditsBalance: number;
  pricing: CreditPricingConfig;
  onClose: () => void;
  onCreditsUpdated: (newBalance: number) => void;
}

export const CreditTopupModal: React.FC<CreditTopupModalProps> = ({
  isOpen,
  user,
  creditsBalance,
  pricing,
  onClose,
  onCreditsUpdated,
}) => {
  const [packsCount, setPacksCount] = useState<number>(1);
  const [paymentMethod, setPaymentMethod] = useState<'Tranzak' | 'MonCash' | 'NatCash'>('Tranzak');
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfig | null>(null);
  const [payerPhone, setPayerPhone] = useState('');
  const [referenceCode, setReferenceCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [pendingTx, setPendingTx] = useState<{
    txId: string;
    orderId?: string;
    requestId?: string;
    redirectUrl?: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setStatusMsg(null);
    api
      .getPublicPaymentConfig()
      .then((res) => {
        setPaymentConfig(res.paymentConfig);
        if (res.paymentConfig.tranzakApiConfigured) {
          setPaymentMethod('Tranzak');
        } else if (res.paymentConfig.moncashApiConfigured || res.paymentConfig.moncashNumber) {
          setPaymentMethod('MonCash');
        } else {
          setPaymentMethod('NatCash');
        }
      })
      .catch(() => {});
  }, [isOpen]);

  if (!isOpen) return null;

  const isOtherAdmin = user.role === 'admin';
  const costs = isOtherAdmin ? pricing.otherAdminCosts : pricing.creatorCosts;
  const totalHtg = Number((packsCount * pricing.packPriceHtg).toFixed(2));
  const totalCredits = Number((packsCount * pricing.packCredits).toFixed(2));
  const pubsPerPack =
    costs.publishPost > 0 ? Math.floor(pricing.packCredits / costs.publishPost) : 0;

  const isApiMethod =
    (paymentMethod === 'Tranzak' && Boolean(paymentConfig?.tranzakApiConfigured)) ||
    (paymentMethod === 'MonCash' && Boolean(paymentConfig?.moncashApiConfigured));

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await api.createCreditCheckout({
        packsCount,
        paymentMethod,
        payerPhone: payerPhone.trim() || undefined,
        referenceCode: referenceCode.trim() || undefined,
      });

      if (res.mode === 'redirect' && res.redirectUrl) {
        setPendingTx({
          txId: res.transaction.id,
          orderId: res.orderId,
          requestId: res.requestId,
          redirectUrl: res.redirectUrl,
        });
        setStatusMsg(
          `Paj peman ${paymentMethod} lan pare! Klike sou bouton ki anba a pou peye ${totalHtg.toLocaleString()} HTG epi verifye imedyatman.`
        );
      } else {
        setStatusMsg(
          res.message ||
            'Demann rechaj kredi ou an anrejistre! Kredi yo ap disponib kou Super Admin verifye SMS la.'
        );
        setReferenceCode('');
      }
    } catch (err: any) {
      setError(err?.message || 'Pa kapab lanse rechaj kredi a.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyPending = async () => {
    if (!pendingTx) return;
    setVerifying(true);
    setError(null);
    try {
      const res = await api.verifyCreditPayment({
        txId: pendingTx.txId,
        orderId: pendingTx.orderId,
        requestId: pendingTx.requestId,
      });
      onCreditsUpdated(res.wallet.creditsBalance);
      setStatusMsg(
        `Bravo! +${totalCredits} Kredi ajoute nan bous ou. Nouvo balans: ${res.wallet.creditsBalance} Kredi.`
      );
      setPendingTx(null);
    } catch (err: any) {
      setError(err?.message || 'Peman an poko konfime sou rezo a.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Rechaje Bous Kredi INFLU"
    >
      <div className="w-full max-w-xl bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden my-auto">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-gradient-to-r from-indigo-600/10 via-amber-500/10 to-emerald-500/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Bous Kredi Piblikasyon ({isOtherAdmin ? 'Admin Delege' : 'Kreyatè'})
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Balans aktyèl: <strong className="text-amber-600 dark:text-amber-400">{creditsBalance} Kredi</strong>
                {' · '}
                {pricing.packPriceHtg} Gdes = {pricing.packCredits} Kredi ({pubsPerPack} piblikasyon)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fèmen"
            className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleCheckout} className="p-5 space-y-4">
          {/* Action cost reference */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 rounded-xl p-2.5 text-[11px]">
            <div>
              <div className="text-slate-400">Pòs Sosyal</div>
              <div className="font-bold text-slate-900 dark:text-white">{costs.publishPost} kr</div>
            </div>
            <div>
              <div className="text-slate-400">Rezo INFLU</div>
              <div className="font-bold text-slate-900 dark:text-white">{costs.publishInflu} kr</div>
            </div>
            <div>
              <div className="text-slate-400">Live Studio</div>
              <div className="font-bold text-slate-900 dark:text-white">{costs.startLive} kr</div>
            </div>
            <div>
              <div className="text-slate-400">Pwomosyon Turbo</div>
              <div className="font-bold text-indigo-600 dark:text-indigo-400">{costs.autoPromote} kr</div>
            </div>
            <div>
              <div className="text-slate-400">Demand Pub</div>
              <div className="font-bold text-slate-900 dark:text-white">{costs.adRequest} kr</div>
            </div>
          </div>

          {/* Pack Selector */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Chwazi Kantite Pak Kredi
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[1, 2, 5, 10].map((qty) => {
                const kr = Number((qty * pricing.packCredits).toFixed(2));
                const htg = Number((qty * pricing.packPriceHtg).toFixed(2));
                const pubs = costs.publishPost > 0 ? Math.floor(kr / costs.publishPost) : 0;
                const active = packsCount === qty;
                return (
                  <button
                    key={qty}
                    type="button"
                    onClick={() => setPacksCount(qty)}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      active
                        ? 'border-amber-500 bg-amber-500/10 ring-1 ring-amber-500'
                        : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-white">
                      <span>{kr} Kredi</span>
                      <Coins className="w-3.5 h-3.5 text-amber-500" />
                    </div>
                    <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      {htg.toLocaleString()} Gdes
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      ~{pubs} piblikasyon
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Payment Method */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Metòd Peman Reyèl
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['Tranzak', 'MonCash', 'NatCash'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPaymentMethod(m)}
                  className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                    paymentMethod === m
                      ? 'border-indigo-500 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {m === 'Tranzak' ? (
                    <CreditCard className="w-3.5 h-3.5" />
                  ) : (
                    <Smartphone className="w-3.5 h-3.5" />
                  )}
                  <span>{m}</span>
                </button>
              ))}
            </div>
          </div>

          {!isApiMethod && (paymentMethod === 'MonCash' || paymentMethod === 'NatCash') && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 space-y-2.5 text-xs">
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                Voye <strong className="text-slate-900 dark:text-white">{totalHtg.toLocaleString()} Gdes</strong> sou nimewo{' '}
                <strong>{paymentMethod}</strong>:{' '}
                <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                  {paymentMethod === 'MonCash'
                    ? paymentConfig?.moncashNumber || 'Nimewo poko konfigire'
                    : paymentConfig?.natcashNumber || 'Nimewo poko konfigire'}
                </span>
                {paymentConfig?.beneficiaryName ? ` (${paymentConfig.beneficiaryName})` : ''}, epi antre kòd referans SMS la anba a:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="tel"
                  value={payerPhone}
                  onChange={(e) => setPayerPhone(e.target.value)}
                  placeholder="Telefòn ou (opsyonèl)"
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0F17] text-xs"
                />
                <input
                  type="text"
                  required
                  value={referenceCode}
                  onChange={(e) => setReferenceCode(e.target.value)}
                  placeholder={`Referans SMS ${paymentMethod}`}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0F17] text-xs"
                />
              </div>
            </div>
          )}

          {error && (
            <div className="px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          {statusMsg && (
            <div className="px-3 py-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300 space-y-2">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{statusMsg}</span>
              </div>
              {pendingTx?.redirectUrl && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <a
                    href={pendingTx.redirectUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-500"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Peye sou {paymentMethod}</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleVerifyPending}
                    disabled={verifying}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-500 disabled:opacity-60"
                  >
                    {verifying ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" />
                    )}
                    <span>Verifye Peman An</span>
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-3 pt-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span>Total: {totalHtg.toLocaleString()} HTG → +{totalCredits} Kredi</span>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>Achte {totalCredits} Kredi ({totalHtg} Gdes)</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
