import React, { useEffect, useRef, useState } from 'react';
import {
  Clapperboard,
  Coins,
  ExternalLink,
  Flag,
  Flame,
  Heart,
  Lock,
  Mail,
  MessageCircle,
  Pause,
  Play,
  Repeat2,
  Share2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { formatDurationHms, formatFileSize } from '../lib/mediaUtils';
import { InfluNetworkPost } from '../types';

interface InfluReelPlayerProps {
  src: string;
  post: InfluNetworkPost;
  mode: 'reel' | 'feed';
  globalMuted: boolean;
  onToggleGlobalMute: () => void;
  durationSeconds?: number;
  sizeBytes?: number;
  attachmentName?: string;
  busy?: boolean;
  startingDm?: boolean;
  onLike: () => void;
  onComment: () => void;
  onReshare: () => void;
  onShare: () => void;
  onMessageAuthor: () => void;
  showMessage?: boolean;
  onReport: () => void;
  onOpenReelMode?: () => void;
  onMonetize?: (action: 'tip' | 'unlock' | 'boost') => void;
}

export const InfluReelPlayer: React.FC<InfluReelPlayerProps> = ({
  src,
  post,
  mode,
  globalMuted,
  onToggleGlobalMute,
  durationSeconds,
  sizeBytes,
  attachmentName,
  busy = false,
  startingDm = false,
  onLike,
  onComment,
  onReshare,
  onShare,
  onMessageAuthor,
  showMessage = true,
  onReport,
  onOpenReelMode,
  onMonetize,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentSec, setCurrentSec] = useState(0);
  const [totalSec, setTotalSec] = useState(durationSeconds || 0);
  const [expandedCaption, setExpandedCaption] = useState(false);
  const [showCenterFeedback, setShowCenterFeedback] = useState<'play' | 'pause' | null>(null);
  const [mediaError, setMediaError] = useState(false);

  useEffect(() => {
    setMediaError(false);
  }, [src]);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.muted = globalMuted;
  }, [globalMuted]);

  // Reel autoplay when scrolled into viewport, auto-pause when scrolled away
  useEffect(() => {
    const vid = videoRef.current;
    const box = containerRef.current;
    if (!vid || !box || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.55) {
            vid.muted = globalMuted;
            vid.play().catch(() => {
              vid.muted = true;
              vid.play().catch(() => {});
            });
          } else {
            vid.pause();
          }
        }
      },
      { threshold: [0.25, 0.55, 0.8] }
    );

    observer.observe(box);
    return () => observer.disconnect();
  }, [src, globalMuted]);

  const handleTogglePlay = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid.play().catch(() => {});
      setShowCenterFeedback('play');
    } else {
      vid.pause();
      setShowCenterFeedback('pause');
    }
    setTimeout(() => setShowCenterFeedback(null), 650);
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const vid = videoRef.current;
    if (!vid || !vid.duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    vid.currentTime = ratio * vid.duration;
  };

  const handleTimeUpdate = () => {
    const vid = videoRef.current;
    if (!vid) return;
    const dur = vid.duration && Number.isFinite(vid.duration) ? vid.duration : totalSec;
    if (dur > 0) {
      setTotalSec(dur);
      setCurrentSec(vid.currentTime);
      setProgress((vid.currentTime / dur) * 100);
    }
  };

  if (mode === 'reel') {
    return (
      <div
        ref={containerRef}
        className="relative w-full max-w-[400px] mx-auto aspect-[9/16] max-h-[620px] min-h-[440px] rounded-2xl overflow-hidden bg-black border border-slate-200 dark:border-[#3A3B3C] shadow-md select-none group"
      >
        {post.isLocked ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-white bg-gradient-to-b from-slate-900 to-black gap-3">
            <div className="w-12 h-12 rounded-full bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-400">
              <Lock className="w-6 h-6" />
            </div>
            <div className="text-sm font-bold">
              Konteni Peye · {Number(post.priceHtg || 0).toLocaleString()} HTG
            </div>
            <p className="text-[11px] text-white/75 max-w-xs leading-relaxed">
              Peye yon sèl fwa ak Tranzak, MonCash oswa NatCash pou w gade videyo Reel sa a ak tout detay li yo.
            </p>
            {onMonetize && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onMonetize('unlock');
                }}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
              >
                Debloke Konteni ({Number(post.priceHtg || 0).toLocaleString()} HTG)
              </button>
            )}
          </div>
        ) : mediaError ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-white/85 bg-slate-950 gap-2">
            <Clapperboard className="w-8 h-8 text-[#1877F2]" />
            <div className="text-xs font-semibold">
              {attachmentName || post.title || 'Videyo Reel'}
            </div>
            <p className="text-[11px] text-white/65 max-w-xs leading-relaxed">
              Fichye videyo sa a pa sou disk sèvè a ankò apre redemarraj la, men tout done piblikasyon an ak estatistik li yo konsève.
            </p>
            {(totalSec > 0 || sizeBytes) && (
              <div className="text-[10px] font-mono text-white/50">
                {totalSec > 0 ? formatDurationHms(Math.round(totalSec)) : ''}
                {sizeBytes ? `${totalSec > 0 ? ' · ' : ''}${formatFileSize(sizeBytes)}` : ''}
              </div>
            )}
          </div>
        ) : (
          <video
            ref={videoRef}
            src={src}
            loop
            playsInline
            muted={globalMuted}
            preload="auto"
            onClick={handleTogglePlay}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onError={() => setMediaError(true)}
            onTimeUpdate={handleTimeUpdate}
            onLoadedMetadata={() => {
              if (videoRef.current?.duration && Number.isFinite(videoRef.current.duration)) {
                setTotalSec(videoRef.current.duration);
              }
            }}
            className="w-full h-full object-cover cursor-pointer"
          />
        )}

        {/* Top gradient scrim */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/75 via-black/30 to-transparent" />

        {/* Top Reel Header */}
        <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2 z-10">
          <div className="flex items-center gap-2 text-xs text-white min-w-0">
            <Clapperboard className="w-4 h-4 text-[#1877F2] shrink-0" />
            <span className="font-semibold shrink-0">Reels</span>
            {post.isBoosted && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-orange-500/90 text-white text-[10px] font-bold shrink-0">
                <Flame className="w-3 h-3" />
                <span>Boost</span>
              </span>
            )}
            <span aria-hidden="true">·</span>
            <span className="font-mono font-semibold truncate">{post.authorName}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleGlobalMute();
              }}
              aria-label={globalMuted ? 'Limen son' : 'Koupe son'}
              title={globalMuted ? 'Limen son' : 'Koupe son'}
              className="min-w-[40px] min-h-[40px] rounded-full bg-black/60 hover:bg-black/80 text-white border border-white/20 flex items-center justify-center backdrop-blur-sm transition-colors"
            >
              {globalMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <a
              href={`/p/${encodeURIComponent(post.id)}`}
              target="_blank"
              rel="noreferrer"
              aria-label="Ouvri paj piblik la"
              title="Ouvri paj piblik la"
              className="min-w-[40px] min-h-[40px] rounded-full bg-black/60 hover:bg-black/80 text-white border border-white/20 flex items-center justify-center backdrop-blur-sm transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </div>

        {/* Center Play / Pause Feedback */}
        {(!isPlaying || showCenterFeedback) && (
          <button
            type="button"
            onClick={handleTogglePlay}
            aria-label={isPlaying ? 'Poze videyo a' : 'Jwe videyo a'}
            className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-black/60 text-white border border-white/25 flex items-center justify-center backdrop-blur-sm transition-opacity"
          >
            {showCenterFeedback === 'play' || isPlaying ? (
              <Pause className="w-6 h-6" />
            ) : (
              <Play className="w-6 h-6 ml-0.5" />
            )}
          </button>
        )}

        {/* Right-Hand Vertical Reels Action Rail */}
        <div className="absolute right-2.5 bottom-16 z-10 flex flex-col items-center gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={(e) => {
              e.stopPropagation();
              onLike();
            }}
            className="flex flex-col items-center gap-0.5 text-white"
            aria-label="Renmen"
          >
            <span
              className={`w-11 h-11 rounded-full flex items-center justify-center backdrop-blur-sm border transition-colors ${
                post.likedByMe
                  ? 'bg-[#1877F2] border-[#1877F2] text-white'
                  : 'bg-black/55 hover:bg-black/75 border-white/20 text-white'
              }`}
            >
              <Heart className={`w-5 h-5 ${post.likedByMe ? 'fill-current' : ''}`} />
            </span>
            <span className="text-[11px] font-mono tabular-nums font-semibold drop-shadow">
              {post.likesCount}
            </span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onComment();
            }}
            className="flex flex-col items-center gap-0.5 text-white"
            aria-label="Kòmantè"
          >
            <span className="w-11 h-11 rounded-full bg-black/55 hover:bg-black/75 border border-white/20 flex items-center justify-center backdrop-blur-sm transition-colors">
              <MessageCircle className="w-5 h-5" />
            </span>
            <span className="text-[11px] font-mono tabular-nums font-semibold drop-shadow">
              {post.commentsCount}
            </span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={(e) => {
              e.stopPropagation();
              onReshare();
            }}
            className="flex flex-col items-center gap-0.5 text-white"
            aria-label="Repataje"
          >
            <span
              className={`w-11 h-11 rounded-full flex items-center justify-center backdrop-blur-sm border transition-colors ${
                post.resharedByMe
                  ? 'bg-emerald-600 border-emerald-500 text-white'
                  : 'bg-black/55 hover:bg-black/75 border-white/20 text-white'
              }`}
            >
              <Repeat2 className="w-5 h-5" />
            </span>
            <span className="text-[11px] font-mono tabular-nums font-semibold drop-shadow">
              {post.resharesCount}
            </span>
          </button>

          {showMessage && (
            <button
              type="button"
              disabled={startingDm}
              onClick={(e) => {
                e.stopPropagation();
                onMessageAuthor();
              }}
              aria-label={post.isMine ? 'Mesaj DM' : 'Voye mesaj'}
              title={post.isMine ? 'Louvri bwat mesaj DM' : 'Voye mesaj'}
              className="flex flex-col items-center gap-0.5 text-white"
            >
              <span className="w-11 h-11 rounded-full bg-[#0084FF] hover:bg-[#0073E6] disabled:opacity-50 border border-white/25 text-white flex items-center justify-center backdrop-blur-sm transition-colors">
                <Mail className="w-5 h-5" />
              </span>
              <span className="text-[11px] font-semibold drop-shadow">Mesaj</span>
            </button>
          )}

          {onMonetize && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onMonetize(post.isLocked ? 'unlock' : 'tip');
              }}
              aria-label={post.isLocked ? 'Debloke' : 'Sipòte kreyatè a'}
              title={post.isLocked ? 'Debloke konteni an' : 'Voye yon sipò reyèl (HTG)'}
              className="flex flex-col items-center gap-0.5 text-white"
            >
              <span className="w-11 h-11 rounded-full bg-emerald-600/90 hover:bg-emerald-500 border border-white/25 text-white flex items-center justify-center backdrop-blur-sm transition-colors">
                {post.isLocked ? <Lock className="w-5 h-5" /> : <Coins className="w-5 h-5" />}
              </span>
              <span className="text-[11px] font-mono font-semibold drop-shadow">
                {post.isLocked
                  ? `${Number(post.priceHtg || 0)}G`
                  : (post.realRevenueHtg || 0) > 0
                    ? `${Math.round(post.realRevenueHtg || 0)}G`
                    : 'Sipò'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onShare();
            }}
            className="flex flex-col items-center gap-0.5 text-white"
            aria-label="Pataje"
          >
            <span className="w-11 h-11 rounded-full bg-black/55 hover:bg-black/75 border border-white/20 flex items-center justify-center backdrop-blur-sm transition-colors">
              <Share2 className="w-5 h-5" />
            </span>
            <span className="text-[11px] font-mono tabular-nums font-semibold drop-shadow">
              {post.sharesCount}
            </span>
          </button>

          {!post.isMine && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onReport();
              }}
              aria-label="Siyale"
              title="Siyale"
              className="w-10 h-10 rounded-full bg-black/55 hover:bg-rose-600/80 border border-white/20 text-white flex items-center justify-center backdrop-blur-sm transition-colors"
            >
              <Flag className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Bottom Scrim & Metadata Overlay */}
        <div className="absolute inset-x-0 bottom-0 pt-14 pb-4 px-4 pr-16 bg-gradient-to-t from-black/90 via-black/55 to-transparent text-white space-y-1.5">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-mono font-bold">{post.authorName}</span>
            <span aria-hidden="true">·</span>
            <span className="text-white/75 text-[11px] tabular-nums">
              {post.viewsCount} Vi
            </span>
            {totalSec > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-[11px] text-white/75">
                  {formatDurationHms(Math.round(currentSec))} / {formatDurationHms(Math.round(totalSec))}
                </span>
              </>
            )}
          </div>
          {post.title && (
            <div className="text-sm font-semibold leading-snug">{post.title}</div>
          )}
          {post.content && (
            <p
              onClick={(e) => {
                e.stopPropagation();
                setExpandedCaption((prev) => !prev);
              }}
              className={`text-xs text-white/90 leading-relaxed cursor-pointer ${
                expandedCaption ? '' : 'line-clamp-2'
              }`}
            >
              {post.content}
            </p>
          )}
        </div>

        {/* Scrubbable Reel Progress Bar */}
        <div
          onClick={handleSeek}
          role="slider"
          aria-label="Pozisyon videyo"
          aria-valuenow={Math.round(progress)}
          aria-valuemin={0}
          aria-valuemax={100}
          className="absolute inset-x-0 bottom-0 h-2 bg-white/20 cursor-pointer z-20"
        >
          <div
            className="h-full bg-[#1877F2] transition-[width] duration-100"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    );
  }

  // Feed-mode Reel player (auto-plays on scroll in main Facebook feed)
  return (
    <div
      ref={containerRef}
      className="rounded-xl overflow-hidden border border-slate-200 dark:border-[#3A3B3C] bg-black relative select-none"
    >
      {post.isLocked ? (
        <div className="w-full py-12 px-6 flex flex-col items-center justify-center text-center text-white bg-gradient-to-b from-slate-900 to-black gap-3">
          <Lock className="w-8 h-8 text-amber-400" />
          <div className="text-sm font-bold">
            Videyo Peye · {Number(post.priceHtg || 0).toLocaleString()} HTG
          </div>
          {onMonetize && (
            <button
              type="button"
              onClick={() => onMonetize('unlock')}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
            >
              Debloke Konteni sa a
            </button>
          )}
        </div>
      ) : mediaError ? (
        <div className="w-full py-12 px-6 flex flex-col items-center justify-center text-center text-white/85 bg-slate-950 gap-2">
          <Clapperboard className="w-7 h-7 text-[#1877F2]" />
          <div className="text-xs font-semibold">
            {attachmentName || post.title || 'Videyo Reel'}
          </div>
          <p className="text-[11px] text-white/65 max-w-md leading-relaxed">
            Fichye videyo sa a pa sou disk sèvè a ankò apre redemarraj la, men done piblikasyon an, liké ak estatistik li yo konsève.
          </p>
        </div>
      ) : (
        <video
          ref={videoRef}
          src={src}
          loop
          playsInline
          muted={globalMuted}
          preload="auto"
          onClick={handleTogglePlay}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onError={() => setMediaError(true)}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={() => {
            if (videoRef.current?.duration && Number.isFinite(videoRef.current.duration)) {
              setTotalSec(videoRef.current.duration);
            }
          }}
          className="w-full max-h-[500px] object-contain mx-auto block cursor-pointer"
        />
      )}

      {/* Top overlay controls */}
      <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-black/65 text-white text-[11px] font-semibold backdrop-blur-sm">
          <Clapperboard className="w-3.5 h-3.5 text-[#1877F2]" />
          <span>Reel</span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          {onOpenReelMode && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenReelMode();
              }}
              className="min-h-[36px] px-2.5 py-1 rounded-md bg-black/65 hover:bg-black/85 text-white border border-white/20 text-[11px] font-semibold backdrop-blur-sm whitespace-nowrap shrink-0"
            >
              Ouvri nan Reels
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleGlobalMute();
            }}
            aria-label={globalMuted ? 'Limen son' : 'Koupe son'}
            title={globalMuted ? 'Limen son' : 'Koupe son'}
            className="min-w-[36px] min-h-[36px] rounded-full bg-black/65 hover:bg-black/85 text-white border border-white/20 flex items-center justify-center backdrop-blur-sm"
          >
            {globalMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {(!isPlaying || showCenterFeedback) && (
        <button
          type="button"
          onClick={handleTogglePlay}
          aria-label={isPlaying ? 'Poze videyo a' : 'Jwe videyo a'}
          className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-black/65 text-white border border-white/25 flex items-center justify-center backdrop-blur-sm"
        >
          {showCenterFeedback === 'play' || isPlaying ? (
            <Pause className="w-6 h-6" />
          ) : (
            <Play className="w-6 h-6 ml-0.5" />
          )}
        </button>
      )}

      {/* Scrubbable progress bar */}
      <div
        onClick={handleSeek}
        role="slider"
        aria-label="Pozisyon videyo"
        aria-valuenow={Math.round(progress)}
        aria-valuemin={0}
        aria-valuemax={100}
        className="w-full h-1.5 bg-white/20 cursor-pointer"
      >
        <div
          className="h-full bg-[#1877F2] transition-[width] duration-100"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="px-3 py-1.5 bg-slate-50 dark:bg-[#18191A] flex items-center justify-between text-[11px] text-slate-600 dark:text-[#B0B3B8]">
        <span className="truncate">{attachmentName || post.title || 'Videyo Reel'}</span>
        <span className="font-mono tabular-nums shrink-0">
          {totalSec > 0 ? `${formatDurationHms(Math.round(currentSec))} / ${formatDurationHms(Math.round(totalSec))}` : ''}
          {sizeBytes ? `${totalSec > 0 ? ' · ' : ''}${formatFileSize(sizeBytes)}` : ''}
        </span>
      </div>
    </div>
  );
};
