import React from 'react';
import { Gift, Share2, Snowflake } from 'lucide-react';
import { SubscriptionPlanId, UserProfile } from '../types';
import { isChristmasPlanActive } from '../utils/planAccess';

interface ChristmasModeBannerProps {
  user: UserProfile;
  onOpenPlanModal?: (highlight?: Exclude<SubscriptionPlanId, 'none'>) => void;
  onOpenShareApp?: () => void;
}

export const ChristmasModeBanner: React.FC<ChristmasModeBannerProps> = ({
  user,
  onOpenPlanModal,
  onOpenShareApp,
}) => {
  const christmasActive = isChristmasPlanActive(user);

  return (
    <div className="mb-6 rounded-xl border border-emerald-500/30 bg-gradient-to-r from-emerald-50/90 via-white to-rose-50/80 dark:from-emerald-950/35 dark:via-[#131A26] dark:to-rose-950/30 p-4 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <div className="w-9 h-9 rounded-lg bg-rose-500/10 border border-rose-500/25 flex items-center justify-center text-rose-500 shrink-0 mt-0.5">
          <Snowflake className="w-4.5 h-4.5" />
        </div>
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Mòd Nwèl Aktif — Tout Sèvis yo Ap Disponib Biento
            </h2>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              <Gift className="w-3 h-3" />
              <span>Desanm Espesyal</span>
            </span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Espas sa a sou Mòd Nwèl: bouton koneksyon rezo sosyal dirèk yo ak Estidyo Live la fèmen tanporèman pandan tout sèvis konplè yo ap prepare pou biento. Ou ka pibliye gratis sou <strong>Rezo INFLU</strong>, <strong>Google</strong> ak fil aktyalite piblik yo kounye a!
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {onOpenShareApp && (
          <button
            type="button"
            onClick={onOpenShareApp}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1877F2] hover:bg-[#166FE5] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Pataje App (+1 Kredi)</span>
          </button>
        )}
        {!christmasActive && onOpenPlanModal && (
          <button
            type="button"
            onClick={() => onOpenPlanModal('christmas_apk')}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Gift className="w-3.5 h-3.5" />
            <span>Plan Nwèl Gratis ($0.00)</span>
          </button>
        )}
      </div>
    </div>
  );
};
