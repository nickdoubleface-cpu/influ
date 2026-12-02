import React, { useState } from 'react';
import { FileArchive, FileText, Film, Image as ImageIcon, Music } from 'lucide-react';
import { inferMediaKind } from '../lib/mediaUtils';

interface MediaThumbProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export const MediaThumb: React.FC<MediaThumbProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel,
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-200 to-slate-300 dark:from-slate-800 dark:to-slate-900 text-slate-500 dark:text-slate-400 ${className}`}
      >
        <ImageIcon className="w-6 h-6 mb-1 opacity-70" />
        {fallbackLabel && <span className="text-xs font-medium px-2 text-center">{fallbackLabel}</span>}
      </div>
    );
  }

  const kind = inferMediaKind(src);

  if (kind === 'video') {
    return (
      <video
        src={src}
        controls
        preload="metadata"
        playsInline
        className={className}
      />
    );
  }

  if (kind === 'audio') {
    return (
      <div className={`flex flex-col items-center justify-center gap-2 p-3 bg-slate-900 text-slate-200 ${className}`}>
        <Music className="w-6 h-6 text-indigo-400" />
        <audio src={src} controls className="w-full max-w-full" />
      </div>
    );
  }

  if (kind === 'archive' || kind === 'document') {
    const fileName = decodeURIComponent(src.split('?')[0].split('/').pop() || alt || 'Fichye');
    return (
      <a
        href={src}
        target="_blank"
        rel="noreferrer"
        download
        className={`flex flex-col items-center justify-center gap-1.5 p-3 bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors ${className}`}
      >
        {kind === 'archive' ? (
          <FileArchive className="w-6 h-6 text-amber-500" />
        ) : (
          <FileText className="w-6 h-6 text-indigo-500" />
        )}
        <span className="text-[11px] font-medium text-center line-clamp-2 break-all">{fileName}</span>
      </a>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

