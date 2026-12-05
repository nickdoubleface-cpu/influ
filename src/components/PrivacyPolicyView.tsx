import React from 'react';
import { CheckCircle2, CreditCard, ExternalLink, Lock, ShieldCheck, Snowflake, Trash2, X } from 'lucide-react';
import { InfluLogo } from './InfluLogo';

interface PrivacyPolicyBodyProps {
  onOpenSupport?: () => void;
}

const PrivacyPolicyBody: React.FC<PrivacyPolicyBodyProps> = ({ onOpenSupport }) => {
  return (
    <div className="space-y-5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
      <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-start gap-3">
        <Snowflake className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <div className="font-semibold text-slate-900 dark:text-white">
            Mòd Nwèl Aktif · Politik Konfidansyalite Ofisyèl INFLU
          </div>
          <p>
            Pandan Mòd Nwèl la aktif, piblikasyon ou yo parèt sou Rezo INFLU, sou Google Search ak sou fil piblik nou yo. Lòt sèvis koneksyon rezo sosyal ak Live Studio yo rete fèmen pou tout itilizatè jiskaske yo ouvri konplètman aprè fèt la.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-indigo-500" />
            <span>1. Enfòmasyon Nou Kolekte</span>
          </div>
          <ul className="space-y-1.5 list-disc pl-4">
            <li>Non kreyatè ou, adrès imèl ou, foto pwofil ou ak lang ou chwazi.</li>
            <li>Tèks, foto, videyo ak deskripsyon ou deside pibliye sou Rezo INFLU ak Google Piblik.</li>
            <li>Estatistik vi, jèm, kòmantè ak pataj pou pòs piblik ou yo.</li>
          </ul>
        </section>

        <section className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-emerald-500" />
            <span>2. Sekirite Peman (MonCash, NatCash &amp; Tranzak)</span>
          </div>
          <p>
            Peman abònman yo pase atravè MonCash, NatCash oswa Tranzak. <strong>INFLU pa janm sove nimewo kat bankè, kòd CVV, ni kòd PIN bous ou sou sèvè li.</strong> Nou konsève sèlman nimewo kòmand ak estati verifikasyon peman an pou aktive plan ou an.
          </p>
        </section>

        <section className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Lock className="w-4 h-4 text-amber-500" />
            <span>3. Pwoteksyon Done &amp; Piblisite</span>
          </div>
          <p>
            INFLU pa vann ni lwe done pèsonèl ou bay okenn lòt moun oswa konpayi. Tout modpas ak koneksyon sekirite yo pwoteje sou sèvè nou yo san okenn enfòmasyon sansib ki ekspoze bay piblik la.
          </p>
        </section>

        <section className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Trash2 className="w-4 h-4 text-rose-500" />
            <span>4. Dwa Ou &amp; Efase Kont</span>
          </div>
          <p>
            Ou ka mande chanje oswa efase kont ou ak tout piblikasyon ou yo nenpòt ki lè via tab Sipò a oswa lè w ekri{' '}
            <span className="font-semibold text-slate-900 dark:text-white">support@influ.app</span>.
          </p>
        </section>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-3 text-[11px]">
          <a
            href="/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 hover:underline font-medium"
          >
            <span>Vèsyon Piblik Web</span>
            <ExternalLink className="w-3 h-3" />
          </a>
          <a
            href="/terms"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400 hover:underline"
          >
            <span>Kondisyon Itilizasyon</span>
            <ExternalLink className="w-3 h-3" />
          </a>
          <a
            href="/data-deletion"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400 hover:underline"
          >
            <span>Efase Done</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        {onOpenSupport && (
          <button
            type="button"
            onClick={onOpenSupport}
            className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors"
          >
            Kontakte Sipò
          </button>
        )}
      </div>
    </div>
  );
};

interface PrivacyPolicyPageProps {
  onOpenSupport?: () => void;
}

export const PrivacyPolicyPage: React.FC<PrivacyPolicyPageProps> = ({ onOpenSupport }) => {
  return (
    <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-600/15 border border-indigo-500/30 flex items-center justify-center text-indigo-500 dark:text-indigo-400">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Politik Konfidansyalite (Privacy Policy)
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Dènye mizajou : Desanm 2026 · Mòd Nwèl Aktif sou INFLU
            </p>
          </div>
        </div>
        <InfluLogo variant="mark" size="sm" />
      </div>

      <div className="p-5">
        <PrivacyPolicyBody onOpenSupport={onOpenSupport} />
      </div>
    </div>
  );
};

interface PrivacyPolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PrivacyPolicyModal: React.FC<PrivacyPolicyModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white dark:bg-[#111724] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600/15 border border-indigo-500/30 flex items-center justify-center text-indigo-500 dark:text-indigo-400">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Politik Konfidansyalite INFLU
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Pwoteksyon done itilizatè ak sekirite peman (Mòd Nwèl Aktif)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fèmen"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto">
          <PrivacyPolicyBody />
        </div>
      </div>
    </div>
  );
};
