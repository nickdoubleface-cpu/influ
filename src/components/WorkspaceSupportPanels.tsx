import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  CheckCircle2,
  Crown,
  Info,
  LifeBuoy,
  MessageSquare,
  RefreshCw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  ALL_PLATFORMS,
  AppNotification,
  CustomNetworkDefinition,
  PLAN_CATALOG,
  PLATFORM_SPECS,
  SocialPlatform,
  SupportTicket,
  SupportTicketCategory,
} from '../types';
import { CURRENCY_CONVERSION_NOTE, formatMultiCurrency } from '../utils/currency';
import { InfluLogo } from './InfluLogo';
import { getPlatformColorClass, PlatformIcon } from './PlatformIcon';

interface NotificationsModalProps {
  isOpen: boolean;
  notifications: AppNotification[];
  unreadCount: number;
  loading: boolean;
  syncingEngagement?: boolean;
  syncSummary?: string | null;
  onSyncEngagement?: () => Promise<void>;
  onClose: () => void;
  onMarkAllRead: () => Promise<void>;
  onMarkOneRead: (id: string) => Promise<void>;
}

interface NotificationsPageProps {
  notifications: AppNotification[];
  unreadCount: number;
  loading: boolean;
  syncingEngagement?: boolean;
  syncSummary?: string | null;
  onSyncEngagement?: () => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  onMarkOneRead: (id: string) => Promise<void>;
}

export const NotificationsPage: React.FC<NotificationsPageProps> = ({
  notifications,
  unreadCount,
  loading,
  syncingEngagement = false,
  syncSummary = null,
  onSyncEngagement,
  onMarkAllRead,
  onMarkOneRead,
}) => {
  const getSeverityBadge = (sev: AppNotification['severity']) => {
    switch (sev) {
      case 'promo':
        return {
          label: 'Pwomosyon',
          cls: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30',
          Icon: Sparkles,
        };
      case 'success':
        return {
          label: 'Siksè',
          cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
          Icon: CheckCircle2,
        };
      case 'warning':
        return {
          label: 'Enpòtan',
          cls: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
          Icon: AlertTriangle,
        };
      default:
        return {
          label: 'Anons',
          cls: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
          Icon: Info,
        };
    }
  };

  return (
    <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-600/15 border border-indigo-500/30 flex items-center justify-center text-indigo-500 dark:text-indigo-400">
            <Bell className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Notifikasyon INFLU
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {unreadCount > 0
                ? `${unreadCount} notifikasyon poko li (Angajman & Anons)`
                : 'Tout notifikasyon Likes, Kòmantè, Shares & Anons a jou'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onSyncEngagement && (
            <button
              type="button"
              disabled={syncingEngagement}
              onClick={onSyncEngagement}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-indigo-500/30 bg-indigo-500/10 text-xs font-medium text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/20 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingEngagement ? 'animate-spin' : ''}`} />
              <span>{syncingEngagement ? 'Ap Aktyalize...' : 'Aktyalize Likes/Shares'}</span>
            </button>
          )}
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <CheckCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span>Make tout li</span>
            </button>
          )}
        </div>
      </div>

      <div className="p-5 space-y-3">
        {syncSummary && (
          <div className="p-3 rounded-lg bg-indigo-500/10 border border-indigo-500/30 text-xs text-indigo-600 dark:text-indigo-300">
            {syncSummary}
          </div>
        )}
        {loading && notifications.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            Chajman notifikasyon yo...
          </div>
        ) : notifications.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <Bell className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-700" />
            <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Poko gen okenn notifikasyon pou kont ou.
            </div>
            <div className="text-[11px] text-slate-400">
              Lè Administrasyon INFLU voye yon anons oswa mizajou, lap parèt isit la.
            </div>
          </div>
        ) : (
          notifications.map((n) => {
            const badge = getSeverityBadge(n.severity);
            const Icon = badge.Icon;
            return (
              <div
                key={n.id}
                onClick={() => {
                  if (!n.isRead) onMarkOneRead(n.id);
                }}
                className={`p-3.5 rounded-xl border transition-colors cursor-pointer ${
                  n.isRead
                    ? 'bg-slate-50 dark:bg-[#0B0F17] border-slate-200 dark:border-slate-800/80 opacity-80'
                    : 'bg-indigo-50/60 dark:bg-indigo-950/20 border-indigo-300 dark:border-indigo-500/40'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-semibold ${badge.cls}`}
                    >
                      <Icon className="w-3 h-3" />
                      <span>{badge.label}</span>
                    </span>
                    {!n.isRead && (
                      <span className="w-2 h-2 rounded-full bg-indigo-500" title="Poko li" />
                    )}
                  </div>
                  <span className="text-[10px] font-mono text-slate-400">
                    {new Date(n.createdAt).toLocaleString()}
                  </span>
                </div>
                <div className="mt-2 text-xs font-semibold text-slate-900 dark:text-white">
                  {n.title}
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                  {n.message}
                </p>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  isOpen,
  notifications,
  unreadCount,
  loading,
  syncingEngagement = false,
  syncSummary = null,
  onSyncEngagement,
  onClose,
  onMarkAllRead,
  onMarkOneRead,
}) => {
  if (!isOpen) return null;

  const getSeverityBadge = (sev: AppNotification['severity']) => {
    switch (sev) {
      case 'promo':
        return {
          label: 'Pwomosyon',
          cls: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30',
          Icon: Sparkles,
        };
      case 'success':
        return {
          label: 'Siksè',
          cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
          Icon: CheckCircle2,
        };
      case 'warning':
        return {
          label: 'Enpòtan',
          cls: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
          Icon: AlertTriangle,
        };
      default:
        return {
          label: 'Anons',
          cls: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
          Icon: Info,
        };
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-white dark:bg-[#111724] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600/15 border border-indigo-500/30 flex items-center justify-center text-indigo-500 dark:text-indigo-400">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Notifikasyon INFLU
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {unreadCount > 0
                  ? `${unreadCount} notifikasyon poko li (Angajman & Anons)`
                  : 'Tout notifikasyon Likes, Kòmantè, Shares & Anons a jou'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onSyncEngagement && (
              <button
                type="button"
                disabled={syncingEngagement}
                onClick={onSyncEngagement}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-indigo-500/30 bg-indigo-500/10 text-xs font-medium text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/20 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncingEngagement ? 'animate-spin' : ''}`} />
                <span>{syncingEngagement ? 'Ap Aktyalize...' : 'Aktyalize Likes/Shares'}</span>
              </button>
            )}
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <CheckCheck className="w-3.5 h-3.5 text-emerald-500" />
                <span>Make tout li</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fèmen"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 overflow-y-auto space-y-3">
          {syncSummary && (
            <div className="p-2.5 rounded-lg bg-indigo-500/10 border border-indigo-500/30 text-[11px] text-indigo-600 dark:text-indigo-300">
              {syncSummary}
            </div>
          )}
          {loading && notifications.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              Chajman notifikasyon yo...
            </div>
          ) : notifications.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Bell className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-700" />
              <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Poko gen okenn notifikasyon pou kont ou.
              </div>
              <div className="text-[11px] text-slate-400">
                Lè Administrasyon INFLU voye yon anons oswa mizajou, lap parèt isit la.
              </div>
            </div>
          ) : (
            notifications.map((n) => {
              const badge = getSeverityBadge(n.severity);
              const Icon = badge.Icon;
              return (
                <div
                  key={n.id}
                  onClick={() => {
                    if (!n.isRead) onMarkOneRead(n.id);
                  }}
                  className={`p-3.5 rounded-xl border transition-colors cursor-pointer ${
                    n.isRead
                      ? 'bg-slate-50 dark:bg-[#0B0F17] border-slate-200 dark:border-slate-800/80 opacity-80'
                      : 'bg-indigo-50/60 dark:bg-indigo-950/20 border-indigo-300 dark:border-indigo-500/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-semibold ${badge.cls}`}
                      >
                        <Icon className="w-3 h-3" />
                        <span>{badge.label}</span>
                      </span>
                      {!n.isRead && (
                        <span className="w-2 h-2 rounded-full bg-indigo-500" title="Poko li" />
                      )}
                    </div>
                    <span className="text-[10px] font-mono text-slate-400">
                      {new Date(n.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <div className="mt-2 text-xs font-semibold text-slate-900 dark:text-white">
                    {n.title}
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                    {n.message}
                  </p>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

interface SupportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SupportModal: React.FC<SupportModalProps> = ({ isOpen, onClose }) => {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(false);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<SupportTicketCategory>('general');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    setError(null);
    api
      .getSupportTickets()
      .then((res) => setTickets(res.tickets || []))
      .catch((err: any) => setError(err?.message || 'Pa kapab chaje tikè sipò yo.'))
      .finally(() => setLoading(false));
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const { ticket } = await api.createSupportTicket({ subject, category, message });
      setTickets((prev) => [ticket, ...prev]);
      setSubject('');
      setMessage('');
      setNotice('Mesaj sipò ou a voye bay Administrasyon INFLU!');
    } catch (err: any) {
      setError(err?.message || 'Erè pandan voye tikè a.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white dark:bg-[#111724] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-500 dark:text-emerald-400">
              <LifeBuoy className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Sant Sipò & Asistans INFLU
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Ekri ekip Admin nan pou kesyon sou peman MonCash/NatCash, koneksyon rezo, oswa Live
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

        <div className="p-5 overflow-y-auto space-y-5">
          {error && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-500 dark:text-red-400">
              {error}
            </div>
          )}
          {notice && (
            <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-600 dark:text-emerald-400">
              {notice}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 space-y-3"
          >
            <div className="text-xs font-semibold text-slate-900 dark:text-white">
              Ouvri yon Nouvo Demann Sipò
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  Sijè *
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Ex: Peman MonCash mwen poko aktive..."
                  className="w-full px-3 py-2 text-xs rounded-lg bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  Kategori
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as SupportTicketCategory)}
                  className="w-full px-3 py-2 text-xs rounded-lg bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                >
                  <option value="general">Jeneral</option>
                  <option value="payments">Peman / Plan</option>
                  <option value="oauth">Koneksyon Rezo Sosyal</option>
                  <option value="live">Live Studio</option>
                  <option value="vip">VIP / Aksè</option>
                  <option value="bug">Pwoblèm Teknik</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                Detay Mesaj la *
              </label>
              <textarea
                required
                minLength={5}
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Eksplike kisa w bezwen èd avèk li..."
                className="w-full px-3 py-2 text-xs rounded-lg bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white resize-none"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submitting ? 'Ap voye...' : 'Voye Bay Admin'}</span>
              </button>
            </div>
          </form>

          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <MessageSquare className="w-3.5 h-3.5 text-indigo-500" />
              <span>Demann Sipò Ou Yo ({tickets.length})</span>
            </div>
            {loading ? (
              <div className="py-6 text-center text-xs text-slate-500">Chajman tikè yo...</div>
            ) : tickets.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">
                Ou poko voye okenn demann sipò.
              </div>
            ) : (
              tickets.map((t) => (
                <div
                  key={t.id}
                  className="p-3.5 rounded-xl bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      {t.subject}
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold border uppercase ${
                        t.status === 'resolved'
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500'
                          : t.status === 'answered'
                            ? 'bg-indigo-500/10 border-indigo-500/30 text-indigo-400'
                            : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                      }`}
                    >
                      {t.status === 'resolved'
                        ? 'Rezoud'
                        : t.status === 'answered'
                          ? 'Admin Reponn'
                          : 'Annatant'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                    {t.message}
                  </p>
                  {t.adminReply && (
                    <div className="p-2.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-500/30 text-xs">
                      <div className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-300 mb-1">
                        Repons Admin ({t.repliedBy || 'Administrasyon INFLU'}):
                      </div>
                      <div className="text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                        {t.adminReply}
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface AboutModalProps {
  isOpen: boolean;
  envReadiness?: Partial<Record<SocialPlatform, boolean>>;
  customNetworks: CustomNetworkDefinition[];
  onClose: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({
  isOpen,
  customNetworks,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-white dark:bg-[#111724] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <InfluLogo variant="mark" size="sm" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Apropo INFLU — Multisocial Publishing Hub
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Kreye yon sèl fwa, pibliye & difize Live toupatou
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

        <div className="p-5 overflow-y-auto space-y-4 text-xs text-slate-600 dark:text-slate-300">
          <p className="leading-relaxed">
            <strong>INFLU</strong> se yon estidyo jesyon ak piblikasyon milti-platfòm ki fèt pou
            enfliyansè, kreyatè konteni, ak biznis yo. Pandan <strong>Mòd Nwèl</strong> la aktif,
            ou ka pibliye foto, videyo, tèks ak lyen dirèkteman sou Rezo INFLU ak Google Piblik,
            pandan koneksyon dirèk ak lòt rezo sosyal yo ak Live Studio ap prepare pou ouvri biento.
          </p>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Crown className="w-4 h-4 text-amber-400" />
              <span>Plan Abònman & Pri Multi-Deviz</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(['christmas_apk', 'starter_500', 'pro_1000'] as const).map((pid) => {
                const plan = PLAN_CATALOG[pid];
                const prices = formatMultiCurrency(plan.priceHtg);
                return (
                  <div
                    key={pid}
                    className="p-3 rounded-lg bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 space-y-1"
                  >
                    <div className="font-semibold text-slate-900 dark:text-white">{plan.name}</div>
                    <div className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                      {prices.gdesText}
                    </div>
                    <div className="font-mono text-[11px] font-semibold text-indigo-500 dark:text-indigo-400">
                      {prices.usdText}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {plan.description}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="text-[11px] font-mono text-slate-400">{CURRENCY_CONVERSION_NOTE}</div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-900 dark:text-white">
                Rezo Sosyal Sipòte sou INFLU ({ALL_PLATFORMS.length})
              </span>
              {customNetworks.length > 0 && (
                <span className="text-[11px] font-mono text-indigo-400">
                  +{customNetworks.length} rezo pèsonalize
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {ALL_PLATFORMS.map((p) => (
                <div
                  key={p}
                  className="px-2.5 py-2 rounded-lg bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 flex items-center gap-1.5"
                >
                  <PlatformIcon platform={p} className={`w-3.5 h-3.5 ${getPlatformColorClass(p)}`} />
                  <span className="text-[11px] font-medium truncate">
                    {PLATFORM_SPECS[p].name}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1 text-[11px]">
            <a
              href="/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="text-indigo-600 dark:text-indigo-400 hover:underline font-medium"
            >
              Politik Konfidansyalite
            </a>
            <a
              href="/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="text-slate-500 dark:text-slate-400 hover:underline"
            >
              Kondisyon Itilizasyon
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

export const SupportPage: React.FC = () => {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(false);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<SupportTicketCategory>('general');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    api
      .getSupportTickets()
      .then((res) => setTickets(res.tickets || []))
      .catch((err: any) => setError(err?.message || 'Pa kapab chaje tikè sipò yo.'))
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const { ticket } = await api.createSupportTicket({ subject, category, message });
      setTickets((prev) => [ticket, ...prev]);
      setSubject('');
      setMessage('');
      setNotice('Mesaj sipò ou a voye bay Administrasyon INFLU!');
    } catch (err: any) {
      setError(err?.message || 'Erè pandan voye tikè a.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-500 dark:text-emerald-400">
          <LifeBuoy className="w-4 h-4" />
        </div>
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Sant Sipò & Asistans INFLU
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Ekri ekip Admin nan pou kesyon sou peman MonCash/NatCash, koneksyon rezo, oswa Live
          </p>
        </div>
      </div>

      <div className="p-5 space-y-5">
        {error && (
          <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-500 dark:text-red-400">
            {error}
          </div>
        )}
        {notice && (
          <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-600 dark:text-emerald-400">
            {notice}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 space-y-3"
        >
          <div className="text-xs font-semibold text-slate-900 dark:text-white">
            Ouvri yon Nouvo Demann Sipò
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                Sijè *
              </label>
              <input
                type="text"
                required
                minLength={3}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Ex: Peman MonCash mwen poko aktive..."
                className="w-full px-3 py-2 text-xs rounded-lg bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                Kategori
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as SupportTicketCategory)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              >
                <option value="general">Jeneral</option>
                <option value="payments">Peman / Plan</option>
                <option value="oauth">Koneksyon Rezo Sosyal</option>
                <option value="live">Live Studio</option>
                <option value="vip">VIP / Aksè</option>
                <option value="bug">Pwoblèm Teknik</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
              Detay Mesaj la *
            </label>
            <textarea
              required
              minLength={5}
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Eksplike kisa w bezwen èd avèk li..."
              className="w-full px-3 py-2 text-xs rounded-lg bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white resize-none"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? 'Ap voye...' : 'Voye Bay Admin'}</span>
            </button>
          </div>
        </form>

        <div className="space-y-2.5">
          <div className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <MessageSquare className="w-3.5 h-3.5 text-indigo-500" />
            <span>Demann Sipò Ou Yo ({tickets.length})</span>
          </div>
          {loading ? (
            <div className="py-6 text-center text-xs text-slate-500">Chajman tikè yo...</div>
          ) : tickets.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">
              Ou poko voye okenn demann sipò.
            </div>
          ) : (
            tickets.map((t) => (
              <div
                key={t.id}
                className="p-3.5 rounded-xl bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">
                    {t.subject}
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold border uppercase ${
                      t.status === 'resolved'
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500'
                        : t.status === 'answered'
                          ? 'bg-indigo-500/10 border-indigo-500/30 text-indigo-400'
                          : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                    }`}
                  >
                    {t.status === 'resolved'
                      ? 'Rezoud'
                      : t.status === 'answered'
                        ? 'Admin Reponn'
                        : 'Annatant'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                  {t.message}
                </p>
                {t.adminReply && (
                  <div className="p-2.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-500/30 text-xs">
                    <div className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-300 mb-1">
                      Repons Admin ({t.repliedBy || 'Administrasyon INFLU'}):
                    </div>
                    <div className="text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                      {t.adminReply}
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

interface AboutPageProps {
  envReadiness?: Partial<Record<SocialPlatform, boolean>>;
  customNetworks: CustomNetworkDefinition[];
}

export const AboutPage: React.FC<AboutPageProps> = ({ customNetworks }) => {
  return (
    <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2.5">
        <InfluLogo variant="mark" size="sm" />
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Apropo INFLU — Multisocial Publishing Hub
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Kreye yon sèl fwa, pibliye & difize Live toupatou
          </p>
        </div>
      </div>

      <div className="p-5 space-y-4 text-xs text-slate-600 dark:text-slate-300">
        <p className="leading-relaxed">
          <strong>INFLU</strong> se yon estidyo jesyon ak piblikasyon milti-platfòm ki fèt pou
          enfliyansè, kreyatè konteni, ak biznis yo. Pandan <strong>Mòd Nwèl</strong> la aktif,
          ou ka pibliye sou Rezo INFLU ak Google Piblik, jere estatistik ou ak Konseye Enfliyansè IA a,
          pandan tout lòt koneksyon rezo sosyal ak Live Studio ap prepare pou ouvri biento.
        </p>

        <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
            <Crown className="w-4 h-4 text-amber-400" />
            <span>Plan Abònman & Pri Multi-Deviz</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {(['christmas_apk', 'starter_500', 'pro_1000'] as const).map((pid) => {
              const plan = PLAN_CATALOG[pid];
              const prices = formatMultiCurrency(plan.priceHtg);
              return (
                <div
                  key={pid}
                  className="p-3 rounded-lg bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 space-y-1"
                >
                  <div className="font-semibold text-slate-900 dark:text-white">{plan.name}</div>
                  <div className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                    {prices.gdesText}
                  </div>
                  <div className="font-mono text-[11px] font-semibold text-indigo-500 dark:text-indigo-400">
                    {prices.usdText}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {plan.description}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="text-[11px] font-mono text-slate-400">{CURRENCY_CONVERSION_NOTE}</div>
        </div>

        <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-900 dark:text-white">
              Rezo Sosyal Sipòte sou INFLU ({ALL_PLATFORMS.length})
            </span>
            {customNetworks.length > 0 && (
              <span className="text-[11px] font-mono text-indigo-400">
                +{customNetworks.length} rezo pèsonalize
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {ALL_PLATFORMS.map((p) => (
              <div
                key={p}
                className="px-2.5 py-2 rounded-lg bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 flex items-center gap-1.5"
              >
                <PlatformIcon platform={p} className={`w-3.5 h-3.5 ${getPlatformColorClass(p)}`} />
                <span className="text-[11px] font-medium truncate">
                  {PLATFORM_SPECS[p].name}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-1 text-[11px]">
          <a
            href="/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="text-indigo-600 dark:text-indigo-400 hover:underline font-medium"
          >
            Politik Konfidansyalite
          </a>
          <a
            href="/terms"
            target="_blank"
            rel="noopener noreferrer"
            className="text-slate-500 dark:text-slate-400 hover:underline"
          >
            Kondisyon Itilizasyon
          </a>
          <a
            href="/data-deletion"
            target="_blank"
            rel="noopener noreferrer"
            className="text-slate-500 dark:text-slate-400 hover:underline"
          >
            Efase Done
          </a>
        </div>
      </div>
    </div>
  );
};
