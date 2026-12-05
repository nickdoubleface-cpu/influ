import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Copy,
  ExternalLink,
  Loader2,
  Share2,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../lib/api';
import { UserProfile } from '../types';

interface RealAppSharePanelProps {
  compact?: boolean;
  isUnlocked: boolean;
  alwaysShowShareControls?: boolean;
  onUnlocked: (user: UserProfile) => void;
  onCreditsAwarded?: (creditsBalance: number, creditsAwarded: number) => void;
}

type ShareChannel = 'native' | 'whatsapp' | 'facebook_feed' | 'telegram';

export const RealAppSharePanel: React.FC<RealAppSharePanelProps> = ({
  compact = false,
  isUnlocked,
  alwaysShowShareControls = false,
  onUnlocked,
  onCreditsAwarded,
}) => {
  const defaultApkUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/apk` : '/apk';
  const [challengeId, setChallengeId] = useState('');
  const [shareUrl, setShareUrl] = useState(defaultApkUrl);
  const [whatsappUrl, setWhatsappUrl] = useState('');
  const [facebookUrl, setFacebookUrl] = useState('');
  const [telegramUrl, setTelegramUrl] = useState('');
  const [pendingChannel, setPendingChannel] = useState<ShareChannel | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [copied, setCopied] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const challengeIdRef = useRef('');
  const pendingStartRef = useRef<number | null>(null);
  const leftAppAtRef = useRef<number | null>(null);
  const accumulatedAwayMsRef = useRef<number>(0);
  const lastKnownBalanceRef = useRef<number | null>(null);
  const lastKnownShareCountRef = useRef<number | null>(null);

  challengeIdRef.current = challengeId;

  const ensureChallenge = useCallback(async (channel = 'pending', forceFresh = false) => {
    const res = await api.createChristmasShareIntent({
      channel,
      challengeId: forceFresh ? undefined : challengeIdRef.current || undefined,
    });
    challengeIdRef.current = res.challengeId;
    setChallengeId(res.challengeId);
    setShareUrl(res.shareUrl);
    setWhatsappUrl(res.whatsappUrl);
    setFacebookUrl(res.facebookUrl);
    setTelegramUrl(res.telegramUrl);
    return res;
  }, []);

  useEffect(() => {
    if (isUnlocked && !alwaysShowShareControls) return;
    ensureChallenge('pending').catch(() => {});
  }, [isUnlocked, alwaysShowShareControls, ensureChallenge]);

  const attemptVerifyShare = useCallback(
    async (channel: ShareChannel, overrideChallengeId?: string, nativeConfirmed = false) => {
      const cid = overrideChallengeId || challengeIdRef.current;
      if (!cid) return;
      setVerifying(true);
      setErrorMsg(null);
      try {
        const now = Date.now();
        let awayMs = accumulatedAwayMsRef.current;
        if (leftAppAtRef.current) {
          awayMs += Math.max(0, now - leftAppAtRef.current);
          leftAppAtRef.current = null;
        }
        if (pendingStartRef.current && awayMs === 0) {
          awayMs = Math.max(0, now - pendingStartRef.current);
        }

        if (!isUnlocked) {
          const res = await api.unlockChristmasPlan({
            channel,
            challengeId: cid,
            awayMs,
            nativeConfirmed,
          });
          setPendingChannel(null);
          const awarded = Number(res.creditsAwarded ?? 0);
          const bal = Number(res.creditsBalance ?? 0);
          lastKnownBalanceRef.current = bal;
          setStatusMsg(
            awarded > 0
              ? `Pataj app la konfime! +${awarded} Kredi ajoute nan bous ou (Balans: ${bal} Kredi) ak Plan Nwèl Gratis debloke.`
              : 'Pataj app la konfime! Sèvis ak Plan Nwèl Gratis ($0.00 USD) debloke.'
          );
          onUnlocked(res.user);
          if (awarded > 0) {
            onCreditsAwarded?.(bal, awarded);
          }
          if (alwaysShowShareControls) {
            ensureChallenge('pending', true).catch(() => {});
          }
        } else {
          const res = await api.claimAppShareCredit({
            channel,
            challengeId: cid,
            awayMs,
            nativeConfirmed,
          });
          setPendingChannel(null);
          lastKnownBalanceRef.current = res.creditsBalance;
          setStatusMsg(
            res.awarded
              ? `+${res.creditsAwarded} Kredi ajoute pou pataj sa a! Balans kounye a: ${res.creditsBalance} Kredi.`
              : res.message || 'Pataj sa a deja konte.'
          );
          onUnlocked(res.user);
          if (res.awarded) {
            onCreditsAwarded?.(res.creditsBalance, res.creditsAwarded);
          }
          // Generate a fresh challengeId immediately so the user can share again for +1 credit
          ensureChallenge('pending', true).catch(() => {});
        }
      } catch (err: any) {
        setErrorMsg(
          err?.message ||
            'Pataj la poko finalize. Voye app la reyèlman epi retounen pou verifye (+1 Kredi).'
        );
      } finally {
        setVerifying(false);
      }
    },
    [isUnlocked, alwaysShowShareControls, onUnlocked, onCreditsAwarded, ensureChallenge]
  );

  // Measure real time user leaves the app to complete external WhatsApp / Facebook / Telegram share
  useEffect(() => {
    if (!pendingChannel) return;

    const handleLeave = () => {
      if (!leftAppAtRef.current) {
        leftAppAtRef.current = Date.now();
      }
    };

    const handleReturn = () => {
      if (document.visibilityState === 'hidden') {
        handleLeave();
        return;
      }
      if (leftAppAtRef.current) {
        accumulatedAwayMsRef.current += Math.max(0, Date.now() - leftAppAtRef.current);
        leftAppAtRef.current = null;
      }
      if (accumulatedAwayMsRef.current >= 3500) {
        attemptVerifyShare(pendingChannel);
      }
    };

    window.addEventListener('blur', handleLeave);
    window.addEventListener('focus', handleReturn);
    document.addEventListener('visibilitychange', handleReturn);
    return () => {
      window.removeEventListener('blur', handleLeave);
      window.removeEventListener('focus', handleReturn);
      document.removeEventListener('visibilitychange', handleReturn);
    };
  }, [pendingChannel, attemptVerifyShare]);

  // Poll server every 4s while panel is active so referral visits on /apk?ref=... update credits immediately
  useEffect(() => {
    if (isUnlocked && !alwaysShowShareControls) return;
    const timer = setInterval(() => {
      api
        .getChristmasStatus()
        .then((res) => {
          const nextBal =
            typeof res.creditsBalance === 'number' ? res.creditsBalance : undefined;
          const nextCount = Number(res.apkShareCount || 0);

          if (!isUnlocked && res.hasChristmasPlan && res.user) {
            setPendingChannel(null);
            setStatusMsg('Zanmi w ouvri lyen pataj la! +1 Kredi ajoute ak Plan Nwèl Gratis debloke.');
            onUnlocked(res.user);
            if (typeof nextBal === 'number') {
              onCreditsAwarded?.(nextBal, 1);
            }
          } else if (
            lastKnownShareCountRef.current !== null &&
            nextCount > lastKnownShareCountRef.current &&
            typeof nextBal === 'number'
          ) {
            const delta = Math.max(1, nextBal - (lastKnownBalanceRef.current ?? nextBal - 1));
            setStatusMsg(
              `Zanmi w ouvri lyen pataj ou a! +${delta} Kredi ajoute (Balans: ${nextBal} Kredi).`
            );
            if (res.user) onUnlocked(res.user);
            onCreditsAwarded?.(nextBal, delta);
          }

          if (typeof nextBal === 'number') lastKnownBalanceRef.current = nextBal;
          lastKnownShareCountRef.current = nextCount;
        })
        .catch(() => {});
    }, 4000);
    return () => clearInterval(timer);
  }, [isUnlocked, alwaysShowShareControls, onUnlocked, onCreditsAwarded]);

  const handleNativeShare = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const intent = await ensureChallenge('native').catch(() => ({
        challengeId: challengeIdRef.current,
        shareUrl,
      }));
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: 'INFLU — Telechaje & Pataje App la',
          text: 'Telechaje aplikasyon INFLU pou pibliye sou Rezo INFLU, Google ak fil aktyalite yo!',
          url: intent.shareUrl || shareUrl,
        });
        if (intent.challengeId) {
          await attemptVerifyShare('native', intent.challengeId, true);
        } else {
          setStatusMsg('Mèsi! Pataj aplikasyon INFLU la voye avèk siksè.');
        }
      } else {
        setErrorMsg(
          'Pataj natif pa disponib sou navigatè sa a. Itilize bouton WhatsApp, Facebook oswa Telegram anba a.'
        );
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        setErrorMsg('Ou anile pataj la. Fòk ou finalize pataj app la reyèlman pou resevwa +1 Kredi.');
      } else {
        setErrorMsg(err?.message || 'Pa kapab lanse pataj la.');
      }
    }
  };

  const handleExternalShareClick = (channel: 'whatsapp' | 'facebook_feed' | 'telegram') => {
    setErrorMsg(null);
    pendingStartRef.current = Date.now();
    leftAppAtRef.current = Date.now();
    accumulatedAwayMsRef.current = 0;
    setPendingChannel(channel);
    setStatusMsg(
      channel === 'whatsapp'
        ? 'Voye mesaj la sou WhatsApp epi retounen isit la pou resevwa +1 Kredi.'
        : channel === 'facebook_feed'
          ? 'Pibliye pòs la sou Facebook epi retounen isit la pou resevwa +1 Kredi.'
          : 'Voye lyen an sou Telegram epi retounen isit la pou resevwa +1 Kredi.'
    );
    ensureChallenge(channel).catch(() => {});
  };

  const handleCopyShareLink = async () => {
    setErrorMsg(null);
    const intent = challengeIdRef.current
      ? { shareUrl }
      : await ensureChallenge('copy').catch(() => ({ shareUrl }));
    const targetUrl = intent.shareUrl || shareUrl;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(targetUrl).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    setStatusMsg(
      'Lyen pèsonèl ou a kopye! Chak nouvo moun ki ouvri lyen ou a ap ba ou +1 Kredi otomatikman (oswa pataje via WhatsApp / Facebook / Telegram).'
    );
  };

  if (isUnlocked && !alwaysShowShareControls) {
    return (
      <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
        <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
        <span>Pataj app la konfime — Plan Nwèl Gratis &amp; +1 Kredi pou chak pataj aktive.</span>
      </div>
    );
  }

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const defaultShareText = `Telechaje ak pataje aplikasyon INFLU pou pibliye sou Rezo INFLU, Google ak fil aktyalite yo! ${shareUrl}`;
  const resolvedWhatsappUrl =
    whatsappUrl || `https://wa.me/?text=${encodeURIComponent(defaultShareText)}`;
  const resolvedFacebookUrl =
    facebookUrl ||
    `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}&quote=${encodeURIComponent(defaultShareText)}`;
  const resolvedTelegramUrl =
    telegramUrl ||
    `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent('Telechaje ak pataje aplikasyon INFLU!')}`;

  return (
    <div className={compact ? 'space-y-2.5' : 'space-y-3'}>
      <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
        <Coins className="w-4 h-4 shrink-0 text-amber-500" />
        <span>
          <strong>Chak pataj verifye = +1 Kredi</strong> nan bous ou (WhatsApp, Facebook, Telegram oswa nouvo vizitè sou lyen ou a).
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {canNativeShare && (
          <button
            type="button"
            disabled={verifying}
            onClick={handleNativeShare}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Pataje App la (+1 kr)</span>
          </button>
        )}

        <a
          href={resolvedWhatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => handleExternalShareClick('whatsapp')}
          className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>WhatsApp</span>
          <ExternalLink className="w-3 h-3" />
        </a>

        <a
          href={resolvedFacebookUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => handleExternalShareClick('facebook_feed')}
          className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1877F2] hover:bg-[#166FE5] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>Facebook</span>
        </a>

        <a
          href={resolvedTelegramUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => handleExternalShareClick('telegram')}
          className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>Telegram</span>
        </a>

        <button
          type="button"
          onClick={handleCopyShareLink}
          className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0F17] text-slate-700 dark:text-slate-200 hover:border-indigo-500 text-xs font-medium whitespace-nowrap shrink-0"
        >
          <Copy className="w-3.5 h-3.5" />
          <span>{copied ? 'Lyen Kopye!' : 'Kopye Lyen'}</span>
        </button>
      </div>

      {!compact && (
        <div className="flex items-center gap-2">
          <input
            type="text"
            readOnly
            value={shareUrl}
            aria-label="Lyen pataj aplikasyon INFLU"
            className="flex-1 min-w-[200px] px-3 py-2 text-xs font-mono rounded-lg bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200"
          />
        </div>
      )}

      {pendingChannel && (
        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-indigo-500/10 border border-indigo-500/30 text-xs text-indigo-700 dark:text-indigo-200">
          <span className="inline-flex items-center gap-1.5">
            {verifying ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            ) : (
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{statusMsg || 'Ap verifye pataj la...'}</span>
          </span>
          <button
            type="button"
            disabled={verifying}
            onClick={() => attemptVerifyShare(pendingChannel)}
            className="px-3 py-1.5 rounded-md bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap shrink-0"
          >
            {verifying ? 'Ap verifye...' : 'Mwen Fini Pataje · Verifye (+1 Kredi)'}
          </button>
        </div>
      )}

      {!pendingChannel && statusMsg && (
        <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300">
          {statusMsg}
        </div>
      )}

      {errorMsg && (
        <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-300">
          {errorMsg}
        </div>
      )}
    </div>
  );
};
