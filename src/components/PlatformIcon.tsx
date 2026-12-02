import React from 'react';
import { Globe } from 'lucide-react';
import { SocialPlatform } from '../types';

interface PlatformIconProps {
  platform: SocialPlatform;
  className?: string;
}

export const PlatformIcon: React.FC<PlatformIconProps> = ({ platform, className = 'w-4 h-4' }) => {
  switch (platform) {
    case 'instagram':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="5.5" stroke="currentColor" strokeWidth="2" />
          <circle cx="12" cy="12" r="4.2" stroke="currentColor" strokeWidth="2" />
          <circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" />
        </svg>
      );
    case 'tiktok':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M16.8 3c.4 2.4 1.9 4.1 4.2 4.4v3.1c-1.6.1-3.1-.4-4.3-1.2v6.1a5.6 5.6 0 1 1-4.8-5.5v3.2a2.5 2.5 0 1 0 1.7 2.4V3h3.2z" />
        </svg>
      );
    case 'youtube':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M21.6 7.2a2.7 2.7 0 0 0-1.9-1.9C18 4.8 12 4.8 12 4.8s-6 0-7.7.5a2.7 2.7 0 0 0-1.9 1.9A28.6 28.6 0 0 0 2 12a28.6 28.6 0 0 0 .4 4.8 2.7 2.7 0 0 0 1.9 1.9c1.7.5 7.7.5 7.7.5s6 0 7.7-.5a2.7 2.7 0 0 0 1.9-1.9A28.6 28.6 0 0 0 22 12a28.6 28.6 0 0 0-.4-4.8zM10 15V9l5.2 3-5.2 3z" />
        </svg>
      );
    case 'facebook':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M13.5 21v-8.2h2.7l.4-3.2h-3.1V7.6c0-.9.3-1.6 1.6-1.6h1.7V3.1c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.5-4 4.1v2.5H7.7v3.2h2.7V21h3.1z" />
        </svg>
      );
    case 'x':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      );
    case 'linkedin':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M6.5 8.5H3.3V19h3.2V8.5zm.2-3.2a1.85 1.85 0 1 0-3.7 0 1.85 1.85 0 0 0 3.7 0zM20.7 12.6c0-3.1-1.7-4.5-4-4.5-1.8 0-2.6 1-3.1 1.7V8.5H10.5V19h3.2v-5.7c0-1.5.3-2.9 2.1-2.9 1.8 0 1.8 1.7 1.8 3V19h3.1v-6.4z" />
        </svg>
      );
    case 'twitch':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M4.3 3L3 6.4v13.2h4.7V22h2.6l2.4-2.4h3.7L21 15V3H4.3zm14.9 11.1l-2.8 2.8h-4.4l-2.4 2.4v-2.4H5.8V4.8h13.4v9.3zm-3.2-5.9v4.6h-1.8V8.2H16zm-4.7 0v4.6H9.5V8.2h1.8z" />
        </svg>
      );
    case 'pinterest':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 2C6.48 2 2 6.48 2 12c0 4.24 2.65 7.86 6.39 9.29-.09-.78-.17-1.98.04-2.83.18-.77 1.18-5.01 1.18-5.01s-.3-.6-.3-1.49c0-1.4.81-2.44 1.82-2.44.86 0 1.27.64 1.27 1.42 0 .86-.55 2.15-.83 3.35-.24 1 .5 1.82 1.49 1.82 1.79 0 3.17-1.89 3.17-4.61 0-2.41-1.73-4.1-4.21-4.1-2.87 0-4.55 2.15-4.55 4.37 0 .87.33 1.79.75 2.3.08.1.09.19.07.29-.08.31-.25 1-.28 1.14-.04.19-.15.23-.34.14-1.26-.59-2.05-2.43-2.05-3.91 0-3.18 2.31-6.11 6.67-6.11 3.5 0 6.22 2.5 6.22 5.83 0 3.48-2.19 6.28-5.24 6.28-1.02 0-1.98-.53-2.31-1.16l-.63 2.4c-.23.88-.84 1.98-1.26 2.65.95.29 1.96.45 3 .45 5.52 0 10-4.48 10-10S17.52 2 12 2z" />
        </svg>
      );
    default:
      return <Globe className={className} aria-hidden="true" />;
  }
};

export function getPlatformColorClass(platform: SocialPlatform): string {
  switch (platform) {
    case 'instagram':
      return 'text-pink-500';
    case 'tiktok':
      return 'text-teal-400';
    case 'youtube':
      return 'text-red-500';
    case 'facebook':
      return 'text-blue-500';
    case 'x':
      return 'text-slate-700 dark:text-slate-200';
    case 'linkedin':
      return 'text-sky-500';
    case 'twitch':
      return 'text-violet-400';
    case 'pinterest':
      return 'text-red-600 dark:text-red-500';
    default:
      return 'text-indigo-400';
  }
}
