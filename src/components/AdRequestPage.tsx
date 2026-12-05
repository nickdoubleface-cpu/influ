import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileCheck2,
  Film,
  Megaphone,
  ShieldCheck,
  Upload,
  XCircle,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  AdCampaignRequest,
  AdPlacement,
  CreditPricingConfig,
  KRYPTINFLU_HTG_RATE,
  UserProfile,
} from '../types';
import { formatMultiCurrency } from '../utils/currency';
import { InfluLogo } from './InfluLogo';

interface AdRequestPageProps {
  user: UserProfile | null;
  creditsBalance?: number;
  creditPricing?: CreditPricingConfig | null;
  onCreditsBalanceChange?: (newBalance: number) => void;
  onOpenCreditTopup?: () => void;
  onBack: () => void;
}

const PROFESSIONAL_AD_CLAUSES = [
  {
    num: '01',
    title: 'Konfòmite Legal, Etik & Okenn Konteni Entèdi',
    body: 'Tout piblisite (imaj, videyo, pwodui, sèvis, ak lyen destinasyon) dwe totalman legal. Okenn piblisite ki gen fwod finansye, sistèm piramid, fo pwomès medikal, vyolans, diskou rayisman, asèlman, chantaj, oswa materyèl pou granmoun p ap tolere.',
  },
  {
    num: '02',
    title: 'Estanda Teknik Ti Ekran Piblisite a (San Tit)',
    body: 'Piblisite sou INFLU parèt anndan yon ti ekran kompak san okenn tit tèks. Medya a (videyo ≤ 60s oswa imaj 16:9 klè) dwe lizib pou kont li, san tèks ki koupe sou bò, ak son pwòp ki pare pou jwe otomatikman an bouk.',
  },
  {
    num: '03',
    title: 'Validasyon Eksklizif Admin & Dwa Refi',
    body: 'Soumèt demann sa a pa garanti difizyon otomatik. Administrasyon INFLU la (Super Admin) egzamine chak dosye nan 24 a 48 èdtan, fikse pri final ak plasman an, epi konsève dwa pou refize oswa sispann nenpòt kanpay ki pa konfòm.',
  },
  {
    num: '04',
    title: 'Peman Davans & Politik Non-Ranbousman',
    body: 'Piblisite a aktive sèlman apre konfimasyon peman konplè via MonCash, NatCash, Tranzak, oswa Kryptinflu. Yon fwa difizyon an kòmanse sou ti ekran yo, kanpay la konsidere kòm konsome epi li pa ranbousab sof si gen yon pann teknik pwouve.',
  },
  {
    num: '05',
    title: 'Angajman Afichaj & Limit Responsablite',
    body: 'INFLU garanti rotasyon kontinyèl an bouk selon plasman ak dire yo apwouve a ansanm ak konte enpresyon ak klik reyèl, men li pa garanti rezilta lavant oswa konvèsyon sou sit ekstèn kliyan an.',
  },
  {
    num: '06',
    title: 'Dwa Otè, Endemnizasyon & Konfidansyalite',
    body: 'Kliyan an sètifye li posede tout dwa legal pou mak, mizik, imaj, ak videyo li soumèt yo epi li degaje INFLU anba tout reklamasyon twazyèm pati. Enfòmasyon kontak yo itilize sèlman pou swivi komèsyal ak bòdwo ak ekip Admin INFLU la.',
  },
];

export const AdRequestPage: React.FC<AdRequestPageProps> = ({
  user,
  creditsBalance = 0,
  creditPricing,
  onCreditsBalanceChange,
  onOpenCreditTopup,
  onBack,
}) => {
  const isSuperAdmin = user?.role === 'super_admin';
  const adCost =
    user?.role === 'admin'
      ? creditPricing?.otherAdminCosts?.adRequest ?? 2
      : creditPricing?.creatorCosts?.adRequest ?? 2;
  const insufficientCredits = Boolean(user && !isSuperAdmin && creditsBalance < adCost);
  const [advertiserName, setAdvertiserName] = useState(user?.displayName || '');
  const [contactEmail, setContactEmail] = useState(user?.email || '');
  const [contactPhone, setContactPhone] = useState('');
  const [companyWebsite, setCompanyWebsite] = useState(user?.website || '');
  const [mediaType, setMediaType] = useState<'video' | 'image' | 'both'>('video');
  const [desiredPlacement, setDesiredPlacement] = useState<AdPlacement['placement']>('all');
  const [durationDays, setDurationDays] = useState<number>(30);
  const [proposedBudgetHtg, setProposedBudgetHtg] = useState<number>(2500);
  const [targetUrl, setTargetUrl] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [campaignSummary, setCampaignSummary] = useState('');
  const [signatureName, setSignatureName] = useState('');

  const [checkAuthentic, setCheckAuthentic] = useState(false);
  const [checkModeration, setCheckModeration] = useState(false);
  const [checkBillingTerms, setCheckBillingTerms] = useState(false);

  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [myRequests, setMyRequests] = useState<AdCampaignRequest[]>([]);
  const [loadingMine, setLoadingMine] = useState(false);

  useEffect(() => {
    if (!user) return;
    setLoadingMine(true);
    api
      .getMyAdRequests()
      .then((res) => setMyRequests(res.requests || []))
      .catch(() => {})
      .finally(() => setLoadingMine(false));
  }, [user?.id]);

  const acceptedCount = [checkAuthentic, checkModeration, checkBillingTerms].filter(Boolean).length;
  const acceptedAllTerms = acceptedCount === 3;
  const budgetCurrency = formatMultiCurrency(Math.max(0, Number(proposedBudgetHtg || 0)));
  const budgetKri = (Math.max(0, Number(proposedBudgetHtg || 0)) / KRYPTINFLU_HTG_RATE).toFixed(2);

  const handleUploadMedia = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setUploadingMedia(true);
    setErrorMsg(null);
    try {
      const uploaded = await api.uploadMediaFile(file);
      setMediaUrl(uploaded.url);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Pa kapab telechaje fichye medya a.');
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!acceptedAllTerms) {
      setErrorMsg('Ou dwe koche tout 3 angajman kondisyon pwofesyonèl yo anvan ou voye demann lan.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.submitAdRequest({
        advertiserName,
        contactEmail,
        contactPhone,
        companyWebsite,
        mediaType,
        desiredPlacement,
        durationDays,
        proposedBudgetHtg,
        targetUrl,
        mediaUrl,
        campaignSummary,
        acceptedAllTerms: true,
        acceptedTermsCount: acceptedCount,
        signatureName,
      });
      setMyRequests((prev) => [res.request, ...prev]);
      if (typeof (res as any)?.creditsBalance === 'number') {
        onCreditsBalanceChange?.((res as any).creditsBalance);
      }
      setSuccessMsg(
        'Demann piblisite ou a anrejistre ak tout kondisyon pwofesyonèl yo! Admin INFLU la ap kontakte w nan 24–48 èdtan.'
      );
      setCampaignSummary('');
      setTargetUrl('');
      setMediaUrl('');
      setSignatureName('');
      setCheckAuthentic(false);
      setCheckModeration(false);
      setCheckBillingTerms(false);
    } catch (err: any) {
      if (typeof err?.balanceCredits === 'number') {
        onCreditsBalanceChange?.(err.balanceCredits);
      }
      setErrorMsg(err?.message || 'Erè pandan soumisyon demann piblisite a.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderStatusLabel = (status: AdCampaignRequest['status']) => {
    if (status === 'approved') {
      return (
        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Apwouve</span>
        </span>
      );
    }
    if (status === 'rejected') {
      return (
        <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 font-semibold">
          <XCircle className="w-3.5 h-3.5" />
          <span>Refize</span>
        </span>
      );
    }
    if (status === 'under_review') {
      return (
        <span className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400 font-semibold">
          <Clock className="w-3.5 h-3.5" />
          <span>An Etid</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold">
        <Clock className="w-3.5 h-3.5" />
        <span>Annatant</span>
      </span>
    );
  };

  const isVideoPreview = Boolean(
    mediaUrl && /\.(mp4|webm|mov|m4v|ogv)(\?|$)/i.test(mediaUrl)
  );

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-8">
      {/* Header strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131A26] hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Retounen</span>
          </button>
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight">
              Mande Admin Fè Piblisite Pou Ou
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Soumèt kanpay videyo oswa imaj ou ak akò pwofesyonèl ofisyèl rezo INFLU la
            </p>
          </div>
        </div>
        <InfluLogo variant="compact" size="sm" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left column: Mandatory Professional Terms & Conditions */}
        <section className="lg:col-span-6 bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 text-xs font-semibold">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Kondisyon Pwofesyonèl Obligatwa · Vèsyon 2026.1</span>
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Kontra &amp; Règ Ofisyèl Piblisite INFLU
              </h3>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
              6 Atik
            </span>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {PROFESSIONAL_AD_CLAUSES.map((clause) => (
              <div key={clause.num} className="py-3.5 first:pt-0 last:pb-0 space-y-1">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                  {clause.num}. {clause.title}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {clause.body}
                </p>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span>Referans To Echanj Kryptinflu</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                1 KRI = {KRYPTINFLU_HTG_RATE} HTG
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span>Delè Repons Administrasyon an</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                24 – 48 èdtan
              </span>
            </div>
          </div>
        </section>

        {/* Right column: Advertising Request Form */}
        <section className="lg:col-span-6 bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex items-center gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
            <Megaphone className="w-4 h-4 text-amber-500 shrink-0" />
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Fòmilè Demand Piblisite
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Ranpli tout chan obligatwa yo epi siyen kondisyon yo pou voye l bay Admin nan
              </p>
            </div>
          </div>

          {user && !isSuperAdmin && (
            <div
              className={`p-3 rounded-lg border text-xs flex flex-wrap items-center justify-between gap-2 ${
                insufficientCredits
                  ? 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200'
              }`}
            >
              <span>
                Balans Kredi: <strong className="font-mono">{creditsBalance} kr</strong> · Soumèt demand piblisite koute <strong className="font-mono">{adCost} kr</strong>
              </span>
              {onOpenCreditTopup && (
                <button
                  type="button"
                  onClick={onOpenCreditTopup}
                  className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold"
                >
                  Rechaje Kredi
                </button>
              )}
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-lg border border-red-500/30 bg-red-500/10 text-xs text-red-600 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-xs text-emerald-700 dark:text-emerald-300">
              {successMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Non Konplè oswa Non Biznis / Mak *
                </label>
                <input
                  type="text"
                  required
                  value={advertiserName}
                  onChange={(e) => setAdvertiserName(e.target.value)}
                  placeholder="Egz: Studio Lakay / Jean Pierre"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Imèl Pwofesyonèl *
                </label>
                <input
                  type="email"
                  required
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="kontak@biznis.com"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Telefòn / WhatsApp *
                </label>
                <input
                  type="tel"
                  required
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="+509 3700-0000"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Sitwèb oswa Rezo Ofisyèl
                </label>
                <input
                  type="text"
                  value={companyWebsite}
                  onChange={(e) => setCompanyWebsite(e.target.value)}
                  placeholder="https://makou.com"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Fòma Piblisite
                </label>
                <select
                  value={mediaType}
                  onChange={(e) => setMediaType(e.target.value as 'video' | 'image' | 'both')}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-white"
                >
                  <option value="video">Videyo Piblisite</option>
                  <option value="image">Imaj / Afich</option>
                  <option value="both">Videyo + Imaj</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Plasman Swete
                </label>
                <select
                  value={desiredPlacement}
                  onChange={(e) => setDesiredPlacement(e.target.value as AdPlacement['placement'])}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-white"
                >
                  <option value="all">Tout Kote (Rekòmande)</option>
                  <option value="feed">Rezo INFLU</option>
                  <option value="dashboard">Tablodbò</option>
                  <option value="public_feed">Fil Piblik Google</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Dire Kanpay la
                </label>
                <select
                  value={durationDays}
                  onChange={(e) => setDurationDays(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-white font-mono tabular-nums"
                >
                  <option value={7}>7 jou</option>
                  <option value={15}>15 jou</option>
                  <option value={30}>30 jou</option>
                  <option value={60}>60 jou</option>
                  <option value={90}>90 jou</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Bidjè Pwopoze (HTG) *
                </label>
                <input
                  type="number"
                  min={0}
                  step={100}
                  required
                  value={proposedBudgetHtg}
                  onChange={(e) => setProposedBudgetHtg(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-white font-mono tabular-nums"
                />
                <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  ≈ {budgetCurrency.usdText} · {budgetKri} KRI
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Lyen Destinasyon Lè Moun Klike
                </label>
                <input
                  type="text"
                  value={targetUrl}
                  onChange={(e) => setTargetUrl(e.target.value)}
                  placeholder="https://sitou.com/pwomosyon"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-white"
                />
              </div>
            </div>

            {/* Media URL or Direct Upload */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Videyo oswa Imaj Piblisite a (opsyonèl kounye a)
                </label>
                {user && (
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                    <Upload className="w-3 h-3" />
                    <span>{uploadingMedia ? 'Ap chaje...' : 'Chaje Videyo / Imaj'}</span>
                    <input
                      type="file"
                      accept="video/*,image/*"
                      disabled={uploadingMedia}
                      onChange={(e) => {
                        handleUploadMedia(e.target.files);
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
              <input
                type="text"
                value={mediaUrl}
                onChange={(e) => setMediaUrl(e.target.value)}
                placeholder="https://...mp4 oswa https://...jpg"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-white"
              />
              {mediaUrl && (
                <div className="h-16 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-black relative">
                  {isVideoPreview ? (
                    <video
                      src={mediaUrl}
                      autoPlay
                      muted
                      loop
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <img
                      src={mediaUrl}
                      alt="Apèsi piblisite"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Deskripsyon Pwodui / Sèvis ak Objektif Kanpay la *
              </label>
              <textarea
                rows={3}
                required
                minLength={15}
                value={campaignSummary}
                onChange={(e) => setCampaignSummary(e.target.value)}
                placeholder="Eksplike klèman ki sa w ap fè piblisite pou li, kibò kliyan an ap rive, ak objektif kanpay ou a..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-white"
              />
            </div>

            {/* Mandatory Professional Checkboxes + Signature */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="text-xs font-semibold text-slate-900 dark:text-white flex items-center justify-between">
                <span>Akseptasyon Kondisyon Pwofesyonèl yo *</span>
                <span className="font-mono tabular-nums text-[11px] text-amber-600 dark:text-amber-400">
                  {acceptedCount}/3
                </span>
              </div>

              <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={checkAuthentic}
                  onChange={(e) => setCheckAuthentic(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 dark:border-slate-600 text-amber-600"
                />
                <span>
                  Mwen sètifye tout enfòmasyon, mak, imaj ak videyo mwen soumèt yo legal epi mwen gen tout dwa otè sou yo (Atik 01 &amp; 06).
                </span>
              </label>

              <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={checkModeration}
                  onChange={(e) => setCheckModeration(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 dark:border-slate-600 text-amber-600"
                />
                <span>
                  Mwen aksepte estanda ti ekran san tit la (Atik 02) ak dwa Super Admin INFLU genyen pou verifye, refize oswa sispann kanpay la (Atik 03).
                </span>
              </label>

              <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={checkBillingTerms}
                  onChange={(e) => setCheckBillingTerms(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 dark:border-slate-600 text-amber-600"
                />
                <span>
                  Mwen aksepte règ peman davans, politik non-ranbousman apre difizyon, ak tout 6 Atik Kondisyon Pwofesyonèl Piblisite yo (Atik 04 &amp; 05).
                </span>
              </label>

              <div className="pt-2 space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Siyati Elektwonik (Ekri non konplè w pou siyen kontra a) *
                </label>
                <input
                  type="text"
                  required
                  value={signatureName}
                  onChange={(e) => setSignatureName(e.target.value)}
                  placeholder="Non konplè ou"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-white font-semibold"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || !acceptedAllTerms || insufficientCredits}
              className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-bold transition-colors"
            >
              <FileCheck2 className="w-4 h-4 shrink-0" />
              <span>
                {submitting
                  ? 'Ap Voye Demand lan...'
                  : 'Siyen & Voye Demand Piblisite bay Admin'}
              </span>
            </button>
          </form>
        </section>
      </div>

      {/* User's Submitted Ad Requests Status Table */}
      {user && (
        <section className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Film className="w-4 h-4 text-amber-500" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Demand Piblisite Ou Deja Voye Yo
              </h3>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {myRequests.length} dosye
            </span>
          </div>

          {loadingMine ? (
            <div className="p-6 space-y-2">
              <div className="h-9 rounded-lg bg-slate-100 dark:bg-slate-900 animate-pulse" />
              <div className="h-9 rounded-lg bg-slate-100 dark:bg-slate-900 animate-pulse" />
            </div>
          ) : myRequests.length === 0 ? (
            <div className="p-6 text-xs text-slate-500 dark:text-slate-400">
              Ou poko soumèt okenn demand piblisite. Sèvi ak fòmilè anwo a pou w voye premye kanpay ou bay Admin INFLU la.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#0B0F17] text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-3 px-5 font-medium">Mak / Demand</th>
                    <th className="py-3 px-4 font-medium">Fòma · Dire</th>
                    <th className="py-3 px-4 font-medium">Bidjè</th>
                    <th className="py-3 px-4 font-medium">Estati</th>
                    <th className="py-3 px-5 font-medium">Nòt Admin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {myRequests.map((req) => (
                    <tr key={req.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/40">
                      <td className="py-3 px-5">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {req.advertiserName}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                          {req.campaignSummary}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {req.mediaType} · {req.durationDays}j
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-900 dark:text-white whitespace-nowrap">
                        {req.proposedBudgetHtg.toLocaleString()} HTG
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">{renderStatusLabel(req.status)}</td>
                      <td className="py-3 px-5 text-slate-600 dark:text-slate-300">
                        {req.adminNote || 'Annatant revizyon Administrasyon'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
