import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Megaphone, Volume2, VolumeX } from 'lucide-react';
import { api } from '../lib/api';
import { AdPlacement } from '../types';

interface AdBannerSlotProps {
  placement: AdPlacement['placement'];
  bottomLoop?: boolean;
  onRequestAd?: () => void;
  className?: string;
}

const FALLBACK_AD_IMAGE = '/assets/aistudio/Gemini_Generated_Image_1mte8p1mte8p1mte_5ad1944c.jpeg';

export const AdBannerSlot: React.FC<AdBannerSlotProps> = ({
  placement,
  bottomLoop = false,
  onRequestAd,
  className = '',
}) => {
  const [ads, setAds] = useState<AdPlacement[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(true);
  const [imgFailed, setImgFailed] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let mounted = true;
    api
      .getActiveAds(placement)
      .then((res) => {
        if (mounted && Array.isArray(res.ads)) {
          setAds(res.ads);
          setActiveIndex(0);
          setImgFailed(false);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [placement]);

  const currentAd = ads.length > 0 ? ads[activeIndex % ads.length] : null;
  const hasVideo = Boolean(currentAd?.videoUrl);

  useEffect(() => {
    setImgFailed(false);
  }, [currentAd?.id, currentAd?.imageUrl]);

  // Automatic sequential loop: 7s for image ads, or 25s max / onEnded for video ads
  useEffect(() => {
    if (ads.length <= 1) return;
    const intervalMs = hasVideo ? 25000 : bottomLoop ? 7000 : 10000;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % ads.length);
    }, intervalMs);
    return () => clearInterval(timer);
  }, [ads.length, hasVideo, bottomLoop, activeIndex]);

  // Autoplay video smoothly when visible
  useEffect(() => {
    const vid = videoRef.current;
    const box = containerRef.current;
    if (!vid || !hasVideo) return;

    vid.muted = isMuted;
    vid.play().catch(() => {
      vid.muted = true;
      setIsMuted(true);
      vid.play().catch(() => {});
    });

    if (typeof IntersectionObserver === 'undefined' || !box) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            vid.play().catch(() => {});
          } else {
            vid.pause();
          }
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(box);
    return () => observer.disconnect();
  }, [currentAd?.id, currentAd?.videoUrl, hasVideo, isMuted]);

  const handleRequestAdClick = () => {
    if (onRequestAd) {
      onRequestAd();
      return;
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('influ:open-ad-request'));
    }
  };

  const handleToggleMute = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const vid = videoRef.current;
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (vid) {
      vid.muted = nextMuted;
      if (vid.paused) {
        vid.play().catch(() => {});
      }
    }
  };

  if (!currentAd) return null;

  const targetHref = currentAd.targetUrl || '/apk';
  const displayImage = !imgFailed && currentAd.imageUrl ? currentAd.imageUrl : FALLBACK_AD_IMAGE;

  return (
    <div
      ref={containerRef}
      data-testid={bottomLoop ? 'bottom-loop-ads-bar' : 'inline-ad-mini-screen'}
      className={
        bottomLoop
          ? `sticky bottom-2 z-30 mx-4 sm:mx-6 lg:mx-8 mb-2 ${className}`
          : `w-full ${className}`
      }
    >
      {/* Single button placed directly on top of the ad mini-screen */}
      <div className="flex justify-end mb-1">
        <button
          type="button"
          onClick={handleRequestAdClick}
          data-testid={bottomLoop ? 'bottom-request-ad-btn' : 'inline-request-ad-btn'}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-semibold shadow-sm transition-colors whitespace-nowrap shrink-0"
        >
          <Megaphone className="w-3 h-3 shrink-0" />
          <span>Mande Admin Fè Piblisite Pou Ou</span>
        </button>
      </div>

      {/* Compact mini-screen matching the bar dimensions: video or image only, zero titles */}
      <div
        className={`relative w-full overflow-hidden rounded-xl border border-amber-500/35 bg-black shadow-xl ${
          bottomLoop ? 'h-14 sm:h-16' : 'h-20 sm:h-24'
        }`}
      >
        <a
          href={targetHref}
          target="_blank"
          rel="noopener noreferrer sponsored"
          aria-label="Piblisite"
          onClick={() => {
            api.trackAdClick(currentAd.id).catch(() => {});
          }}
          className="block w-full h-full"
        >
          {currentAd.videoUrl ? (
            <video
              key={currentAd.id + ':' + currentAd.videoUrl}
              ref={videoRef}
              src={currentAd.videoUrl}
              poster={displayImage}
              autoPlay
              muted={isMuted}
              loop={ads.length <= 1}
              playsInline
              preload="auto"
              onEnded={() => {
                if (ads.length > 1) {
                  setActiveIndex((prev) => (prev + 1) % ads.length);
                }
              }}
              className="w-full h-full object-cover block"
            />
          ) : (
            <img
              src={displayImage}
              alt="Piblisite INFLU"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover block"
            />
          )}
        </a>

        {/* Minimal media-only icon controls (no text, no titles) */}
        <div className="absolute bottom-1.5 right-1.5 flex items-center gap-1 z-10">
          {ads.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setActiveIndex((prev) => (prev - 1 + ads.length) % ads.length);
                }}
                aria-label="Piblisite anvan an"
                className="w-6 h-6 rounded-full bg-black/65 hover:bg-black/85 text-white border border-white/20 flex items-center justify-center backdrop-blur-xs transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setActiveIndex((prev) => (prev + 1) % ads.length);
                }}
                aria-label="Piblisite apre a"
                className="w-6 h-6 rounded-full bg-black/65 hover:bg-black/85 text-white border border-white/20 flex items-center justify-center backdrop-blur-xs transition-colors"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          {hasVideo && (
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={isMuted ? 'Limen son piblisite a' : 'Koupe son piblisite a'}
              className="w-6 h-6 rounded-full bg-black/65 hover:bg-black/85 text-white border border-white/20 flex items-center justify-center backdrop-blur-xs transition-colors"
            >
              {isMuted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
