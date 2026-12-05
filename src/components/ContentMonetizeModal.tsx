import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  CreditCard,
  ExternalLink,
  Flame,
  Lock,
  Phone,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  ContentMonetizationTxType,
  ContentTransactionRecord,
  InfluNetworkPost,
  PaymentConfig,
} from '../types';

interface ContentMonetizeModalProps {
  post: InfluNetworkPost | null;
  initialAction?: ContentMonetizationTxType;
  defaultBuyerName?: string;
  onClose: () => void;
  onCompleted: (updatedPost?: InfluNetworkPost | null) => void;
}

export const ContentMonetizeModal: React.FC<ContentMonetizeModalProps> = ({
  post,
  initialAction = 'tip',
  defaultBuyerName = '',
  onClose,
  onCompleted,
}) => {
  const [action, setAction] = useState<ContentMonetizationTxType>(initialAction);
  const [paymentMethod, setPaymentMethod] = useState<'Tranzak' | 'MonCash' | 'NatCash'>('MonCash');
  const [amountHtg, setAmountHtg] = useState<number>(100);
  const [buyerName, setBuyerName] = useState(defaultBuyerName);
  const [payerPhone, setPayerPhone] = useState('');
  const [referenceCode, setReferenceCode] = useState('');
  const [note, setNote] = useState('');
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfig | null>(null);
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingTx, setPendingTx] = useState<ContentTransactionRecord | null>(null);
  const [redirectUrl, setRedirectUrl] = useState<string | null>(null);
  const [transactionIdInput, setTransactionIdInput] = useState('');
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!post) return;
    const resolvedAction: ContentMonetizationTxType =
      initialAction === 'unlock' && post.isLocked
        ? 'unlock'
        : initialAction === 'boost' && post.isMine
          ? 'boost'
          : initialAction === 'unlock' && !post.isLocked
            ? 'tip'
            : initialAction;
    setAction(resolvedAction);
    setError(null);
    setSuccessMsg(null);
    setPendingTx(null);
    setRedirectUrl(null);
    setReferenceCode('');
    setTransactionIdInput('');
    setBuyerName(defaultBuyerName);
    if (resolvedAction === 'unlock') {
      setAmountHtg(Math.max(25, Number(post.priceHtg || 100)));
    } else if (resolvedAction === 'boost') {
      setAmountHtg(250);
    } else {
      setAmountHtg(100);
    }
  }, [post, initialAction, defaultBuyerName]);

  useEffect(() => {
    if (!post) return;
    setLoadingConfig(true);
    api
      .getPublicPaymentConfig()
      .then((res) => {
        setPaymentConfig(res.paymentConfig);
        if (res.paymentConfig.tranzakApiConfigured) {
          setPaymentMethod('Tranzak');
        } else {
          setPaymentMethod('MonCash');
        }
      })
      .catch(() => {})
      .finally(() => setLoadingConfig(false));
  }, [post]);

  if (!post) return null;

  const creatorSharePct = Number(paymentConfig?.creatorSharePercent || 80);
  const lockedPrice = Math.max(25, Number(post.priceHtg || 0));
  const effectiveAmount = action === 'unlock' ? lockedPrice : Math.max(25, Number(amountHtg || 0));

  const usingApiRedirect =
    (paymentMethod === 'Tranzak' && Boolean(paymentConfig?.tranzakApiConfigured)) ||
    (paymentMethod === 'MonCash' && Boolean(paymentConfig?.moncashApiConfigured));

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!usingApiRedirect && referenceCode.trim().length < 4) {
      setError('Antre kòd referans SMS MonCash oswa NatCash la (omwen 4 karaktè).');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.checkoutPostMonetization(post.id, {
        txType: action,
        paymentMethod,
        amountHtg: effectiveAmount,
        buyerName: buyerName.trim() || undefined,
        payerPhone: payerPhone.trim() || undefined,
        referenceCode: referenceCode.trim() || undefined,
        note: note.trim() || undefined,
      });
      setPendingTx(res.transaction);
      if (res.mode === 'redirect' && res.redirectUrl) {
        setRedirectUrl(res.redirectUrl);
        try {
          window.open(res.redirectUrl, '_blank', 'noopener,noreferrer');
        } catch {
          // user can click manual link below
        }
      } else {
        setSuccessMsg(
          'Peman an anrejistre! Admin lan ap verifye referans SMS la rapid pou konfime lajan reyèl la epi debloke konteni an.'
        );
      }
    } catch (err: any) {
      setError(err.message || 'Pa kapab kòmanse peman an.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyRedirectPayment = async () => {
    if (!pendingTx) return;
    setVerifying(true);
    setError(null);
    try {
      const res = await api.verifyPostMonetizationPayment(post.id, {
        txId: pendingTx.id,
        transactionId: transactionIdInput.trim() || undefined,
      });
      setPendingTx(res.transaction);
      if (res.status === 'completed') {
        setSuccessMsg(
          `Peman ${res.transaction.grossAmountHtg.toLocaleString()} HTG konfime ak siksè!`
        );
        onCompleted(res.post);
      } else {
        setError('Peman an poko konfime bò Tranzak/MonCash. Fini peye nan fenèt la epi re-eseye.');
      }
    } catch (err: any) {
      setError(err.message || 'Verifikasyon echwe.');
    } finally {
      setVerifying(false);
    }
  };

  const receiveNumber =
    paymentMethod === 'NatCash'
      ? paymentConfig?.natcashNumber || ''
      : paymentConfig?.moncashNumber || '';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#1C2333] border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              {action === 'unlock' ? (
                <Lock className="w-4 h-4 text-amber-500 shrink-0" />
              ) : action === 'boost' ? (
                <Flame className="w-4 h-4 text-orange-500 shrink-0" />
              ) : (
                <Coins className="w-4 h-4 text-emerald-500 shrink-0" />
              )}
              <span className="truncate">
                {action === 'unlock'
                  ? `Debloke Konteni Peye (${lockedPrice.toLocaleString()} HTG)`
                  : action === 'boost'
                    ? 'Boust Piblikasyon an tèt Fil INFLU'
                    : `Sipòte ${post.authorName} ak Lajan Reyèl`}
              </span>
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {post.title || post.content || 'Piblikasyon Rezo INFLU'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fèmen"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {/* Action switcher */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                setAction('tip');
                setAmountHtg(100);
                setPendingTx(null);
              }}
              className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                action === 'tip'
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-slate-50 dark:bg-[#131A26] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
              }`}
            >
              Sipò / Tip
            </button>
            <button
              type="button"
              disabled={!post.isLocked && !(Number(post.priceHtg || 0) > 0)}
              onClick={() => {
                setAction('unlock');
                setAmountHtg(lockedPrice);
                setPendingTx(null);
              }}
              className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors disabled:opacity-40 ${
                action === 'unlock'
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-slate-50 dark:bg-[#131A26] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
              }`}
            >
              Debloke ({lockedPrice > 0 ? `${lockedPrice} HTG` : 'Gratis'})
            </button>
            <button
              type="button"
              disabled={!post.isMine}
              onClick={() => {
                setAction('boost');
                setAmountHtg(250);
                setPendingTx(null);
              }}
              className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors disabled:opacity-40 ${
                action === 'boost'
                  ? 'bg-orange-600 text-white border-orange-600'
                  : 'bg-slate-50 dark:bg-[#131A26] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
              }`}
            >
              Boust Pòs
            </button>
          </div>

          {successMsg && (
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div>{successMsg}</div>
                <button
                  type="button"
                  onClick={() => {
                    onCompleted();
                    onClose();
                  }}
                  className="font-semibold underline"
                >
                  Fèmen &amp; Aktyalize Fil la
                </button>
              </div>
            </div>
          )}

          {pendingTx && redirectUrl && pendingTx.status !== 'completed' && (
            <div className="p-4 rounded-xl bg-indigo-500/10 border border-indigo-500/30 space-y-3">
              <div className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                Peman {pendingTx.paymentMethod} Kreye ({pendingTx.grossAmountHtg.toLocaleString()} HTG)
              </div>
              <a
                href={redirectUrl}
                target="_blank"
                rel="noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1877F2] hover:bg-[#166FE5] text-white text-xs font-bold"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Ouvri Paj Peman {pendingTx.paymentMethod} la</span>
              </a>

              {pendingTx.paymentMethod === 'MonCash' && (
                <input
                  type="text"
                  value={transactionIdInput}
                  onChange={(e) => setTransactionIdInput(e.target.value)}
                  placeholder="Transaction ID MonCash (si w genyen l)"
                  className="w-full px-3 py-2 text-xs rounded-lg bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              )}

              <button
                type="button"
                disabled={verifying}
                onClick={handleVerifyRedirectPayment}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${verifying ? 'animate-spin' : ''}`} />
                <span>{verifying ? 'Ap Verifye...' : 'Mwen Fini Peye — Verifye Kounye a'}</span>
              </button>
            </div>
          )}

          {!successMsg && !(pendingTx && redirectUrl) && (
            <form onSubmit={handleCheckout} className="space-y-4">
              {/* Amount selection */}
              {action === 'unlock' ? (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between text-xs">
                  <span className="font-medium text-amber-800 dark:text-amber-200">
                    Pri fikse pa kreyatè a
                  </span>
                  <span className="font-mono font-bold text-amber-700 dark:text-amber-300 text-sm">
                    {lockedPrice.toLocaleString()} HTG
                  </span>
                </div>
              ) : (
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {action === 'boost'
                      ? 'Bidjè Boust (250 HTG = 3j · 500 HTG = 7j · 1000+ HTG = 14j an tèt)'
                      : 'Chwazi Montan Sipò Reyèl (HTG)'}
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(action === 'boost' ? [250, 500, 1000, 2500] : [50, 100, 250, 500]).map(
                      (preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setAmountHtg(preset)}
                          className={`py-1.5 rounded-lg text-xs font-mono font-semibold border ${
                            effectiveAmount === preset
                              ? 'bg-[#1877F2] text-white border-[#1877F2]'
                              : 'bg-slate-50 dark:bg-[#131A26] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {preset} HTG
                        </button>
                      )
                    )}
                  </div>
                  <input
                    type="number"
                    min={25}
                    max={500000}
                    value={amountHtg}
                    onChange={(e) => setAmountHtg(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
              )}

              {/* Split disclosure */}
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#131A26] border border-slate-200 dark:border-slate-700/80 text-[11px] text-slate-600 dark:text-slate-300 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  {action === 'boost'
                    ? '100% boust reyèl pou pouse piblikasyon ou an tèt'
                    : `${creatorSharePct}% ale dirèkteman nan bous reyèl kreyatè a (${100 - creatorSharePct}% frè platfòm)`}
                </span>
                <span className="font-mono font-bold text-slate-900 dark:text-white shrink-0">
                  {effectiveAmount.toLocaleString()} HTG
                </span>
              </div>

              {/* Payment method selector */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Metòd Peman Reyèl
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Tranzak', 'MonCash', 'NatCash'] as const).map((method) => {
                    const isApi =
                      (method === 'Tranzak' && paymentConfig?.tranzakApiConfigured) ||
                      (method === 'MonCash' && paymentConfig?.moncashApiConfigured);
                    const disabled = method === 'Tranzak' && !paymentConfig?.tranzakApiConfigured;
                    return (
                      <button
                        key={method}
                        type="button"
                        disabled={disabled}
                        onClick={() => setPaymentMethod(method)}
                        className={`p-2 rounded-xl border text-left transition-colors disabled:opacity-40 ${
                          paymentMethod === method
                            ? 'bg-[#1877F2]/10 border-[#1877F2] text-[#1877F2] dark:text-blue-400'
                            : 'bg-slate-50 dark:bg-[#131A26] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <div className="text-xs font-bold flex items-center gap-1">
                          {method === 'Tranzak' ? (
                            <CreditCard className="w-3.5 h-3.5" />
                          ) : (
                            <Smartphone className="w-3.5 h-3.5" />
                          )}
                          <span>{method}</span>
                        </div>
                        <div className="text-[10px] opacity-75 mt-0.5">
                          {isApi ? 'Peman Dirèk API' : method === 'Tranzak' ? 'Pa konfigire' : 'Transfè SMS'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Direct SMS instructions when not using API redirect */}
              {!loadingConfig && !usingApiRedirect && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-2 text-xs">
                  <div className="font-semibold text-amber-800 dark:text-amber-200">
                    Voye {effectiveAmount.toLocaleString()} HTG sou {paymentMethod}:
                  </div>
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white/80 dark:bg-[#0B0F17] border border-amber-500/20">
                    <span className="inline-flex items-center gap-1.5 font-mono font-bold text-slate-900 dark:text-white">
                      <Phone className="w-3.5 h-3.5 text-amber-500" />
                      {receiveNumber || 'Kontakte Admin'}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {paymentConfig?.beneficiaryName || 'INFLU'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={payerPhone}
                      onChange={(e) => setPayerPhone(e.target.value)}
                      placeholder="Nimewo ki voye kòb la"
                      className="px-3 py-2 text-xs rounded-lg bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    />
                    <input
                      type="text"
                      required
                      value={referenceCode}
                      onChange={(e) => setReferenceCode(e.target.value)}
                      placeholder="Kòd Referans / ID SMS la *"
                      className="px-3 py-2 text-xs rounded-lg bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="Non ou (opsyonèl)"
                  className="px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={action === 'tip' ? 'Yon ti mesaj ankourajman...' : 'Nòt (opsyonèl)'}
                  className="px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              {error && (
                <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs">
                  {error}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  Anile
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold transition-colors"
                >
                  {submitting
                    ? 'Ap Trete...'
                    : usingApiRedirect
                      ? `Peye ${effectiveAmount.toLocaleString()} HTG ak ${paymentMethod}`
                      : `Konfime Peman ${effectiveAmount.toLocaleString()} HTG`}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
