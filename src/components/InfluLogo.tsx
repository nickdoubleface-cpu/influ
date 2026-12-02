import React, { useEffect, useState } from 'react';
import {
  ExtractedInfluLogos,
  INFLU_LOGO_SOURCE_URL,
  loadExtractedInfluLogos,
} from '../lib/logoExtractor';

interface InfluLogoProps {
  variant?: 'mark' | 'compact' | 'lockup';
  theme?: 'auto' | 'dark' | 'light';
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showTagline?: boolean;
  taglineText?: string;
  className?: string;
}

const MARK_SIZE_CLASSES: Record<NonNullable<InfluLogoProps['size']>, string> = {
  xs: 'w-6 h-6',
  sm: 'w-8 h-8',
  md: 'w-9 h-9',
  lg: 'w-12 h-12',
  xl: 'w-16 h-16',
};

const LOCKUP_HEIGHT_CLASSES: Record<NonNullable<InfluLogoProps['size']>, string> = {
  xs: 'h-10',
  sm: 'h-14',
  md: 'h-20',
  lg: 'h-28',
  xl: 'h-36',
};

export const InfluLogo: React.FC<InfluLogoProps> = ({
  variant = 'mark',
  theme = 'auto',
  size = 'md',
  showTagline = false,
  taglineText,
  className = '',
}) => {
  const [logos, setLogos] = useState<ExtractedInfluLogos | null>(null);

  useEffect(() => {
    let mounted = true;
    loadExtractedInfluLogos().then((res) => {
      if (mounted && res) setLogos(res);
    });
    return () => {
      mounted = false;
    };
  }, []);

  if (variant === 'lockup') {
    const heightCls = LOCKUP_HEIGHT_CLASSES[size];
    return (
      <div className={`inline-flex items-center justify-center shrink-0 ${className}`}>
        {logos ? (
          theme === 'auto' ? (
            <>
              <img
                src={logos.lockupDarkDataUrl}
                alt="INFLU — Multisocial Publishing Hub"
                referrerPolicy="no-referrer"
                className={`${heightCls} w-auto object-contain select-none dark:hidden`}
              />
              <img
                src={logos.lockupLightDataUrl}
                alt="INFLU — Multisocial Publishing Hub"
                referrerPolicy="no-referrer"
                className={`${heightCls} w-auto object-contain select-none hidden dark:block`}
              />
            </>
          ) : (
            <img
              src={theme === 'dark' ? logos.lockupLightDataUrl : logos.lockupDarkDataUrl}
              alt="INFLU — Multisocial Publishing Hub"
              referrerPolicy="no-referrer"
              className={`${heightCls} w-auto object-contain select-none`}
            />
          )
        ) : (
          <img
            src={INFLU_LOGO_SOURCE_URL}
            alt="INFLU — Multisocial Publishing Hub"
            referrerPolicy="no-referrer"
            className={`${heightCls} w-auto object-contain rounded-lg select-none`}
          />
        )}
      </div>
    );
  }

  const markSizeCls = MARK_SIZE_CLASSES[size];
  const markImg = (
    <div className={`${markSizeCls} shrink-0 flex items-center justify-center`}>
      {logos ? (
        <img
          src={logos.emblemDataUrl}
          alt="INFLU logo"
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain select-none"
        />
      ) : (
        <img
          src={INFLU_LOGO_SOURCE_URL}
          alt="INFLU logo"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover rounded-lg select-none"
        />
      )}
    </div>
  );

  if (variant === 'mark') {
    return <div className={`inline-flex items-center shrink-0 ${className}`}>{markImg}</div>;
  }

  // variant === 'compact': official emblem + bold INFLU typography (+ optional tagline)
  const wordmarkColor =
    theme === 'dark'
      ? 'text-white'
      : theme === 'light'
        ? 'text-slate-900'
        : 'text-slate-900 dark:text-white';
  const subColor =
    theme === 'dark'
      ? 'text-slate-400'
      : theme === 'light'
        ? 'text-slate-500'
        : 'text-slate-500 dark:text-slate-400';

  return (
    <div className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      {markImg}
      <div className="min-w-0">
        <span
          className={`font-display text-lg font-bold tracking-tight whitespace-nowrap block leading-none ${wordmarkColor}`}
        >
          INFLU
        </span>
        {showTagline && (
          <span className={`text-[10px] truncate block max-w-[155px] mt-0.5 ${subColor}`}>
            {taglineText || 'MULTISOCIAL PUBLISHING HUB'}
          </span>
        )}
      </div>
    </div>
  );
};
