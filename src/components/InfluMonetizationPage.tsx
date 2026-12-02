import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Coins,
  Crown,
  ExternalLink,
  Eye,
  Heart,
  Lock,
  RefreshCw,
  Repeat2,
  Sparkles,
  Users,
} from 'lucide-react';
import { api } from '../lib/api';
import { InfluMonetizationSummary, UserProfile } from '../types';

interface InfluMonetizationPageProps {
  user: UserProfile;
  onUserUpdated: (user: UserProfile) => void;
  onOpenInfluFeed: () => void;
}

export const InfluMonetizationPage: React.FC<InfluMonetizationPageProps> = ({
  user,
  onUserUpdated,
  onOpenInfluFeed,
}) => {
  const [summary, setSummary] = useState<InfluMonetizationSummary | null>(null);
  const [scope, setScope] = useState<'all' | 'creator'>('creator');
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getInfluMonetization();
      setSummary(res.summary);
      setScope(res.scope);
    } catch (err: any) {
      setError(err?.message || 'Pa kapab chaje done monetizasyon yo.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user.id, user.canPublishToInflu]);

  const handleRequestAdmission = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.requestInfluAdmission(note.trim());
      onUserUpdated(res.user);
      setNote('');
      setNotice('Demand admisyon ou a voye bay Super Admin INFLU!');
    } catch (err: any) {
      setError(err?.message || 'Erè pandan voye demand admisyon an.');
    } finally {
      setSubmitting(false);
    }
  };

  const isAdmin = user.role === 'super_admin' || user.role === 'admin';
  if (!isAdmin) {
    return null;
  }

  const hasAccess = user.role === 'super_admin' || Boolean(user.canPublishToInflu);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Coins className="w-5 h-5 text-emerald-500" />
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Monetizasyon Rezo INFLU & Revni Piblikasyon
            </h2>
            {scope === 'all' && (
              <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-500 text-[11px] font-semibold">
                Super Admin Global
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Chak piblikasyon sou paj Admin nan ak rezo INFLU jenere kòb (HTG & USD) selon vi, liké, partage, ak abòne li rasanble.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Aktyalize</span>
          </button>
          <a
            href="https://dashboard.tranzak.co/customer/payment-methods"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
          >
            <span>Payout Tranzak</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-600 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-500">
          {error}
        </div>
      )}

      {/* Admission Status / Request Banner */}
      {!hasAccess ? (
        <div className="bg-white dark:bg-[#131A26] border border-amber-500/30 rounded-xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-amber-500" />
              <span className="text-sm font-semibold text-slate-900 dark:text-white">
                Admisyon Obligatwa pou Pibliye & Touche sou Rezo INFLU
              </span>
            </div>
            {user.influAdmissionStatus === 'pending' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-500/15 text-amber-500 text-xs font-semibold">
                <Clock className="w-3.5 h-3.5" />
                <span>Demand Annatant Revizyon Admin</span>
              </span>
            )}
          </div>

          {user.influAdmissionStatus !== 'pending' && (
            <form onSubmit={handleRequestAdmission} className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ekri motivasyon ou oswa nich konteni ou..."
                className="flex-1 px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{submitting ? 'Ap voye...' : 'Mande Admisyon pou Pibliye sou INFLU'}</span>
              </button>
            </form>
          )}
        </div>
      ) : (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-700 dark:text-emerald-300">
          <div className="flex items-center gap-2">
            <Crown className="w-4 h-4 shrink-0" />
            <span>
              <strong>Monetizasyon Aktif:</strong> Kont ou gen aksè pibliye sou Rezo INFLU epi touche sou chak piblikasyon.
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenInfluFeed}
            className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
          >
            Pibliye sou Rezo INFLU →
          </button>
        </div>
      )}

      {/* KPI Metrics */}
      {summary && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Revni Total Jenere</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-emerald-500">
                {summary.totalRevenueHtg.toLocaleString()} HTG
              </div>
              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-1">
                ${summary.totalRevenueUsd.toFixed(2)} USD
              </div>
            </div>

            <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Vi & Vizitè Piblik</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white flex items-center gap-2">
                <Eye className="w-5 h-5 text-sky-500" />
                <span>{summary.totalViews.toLocaleString()}</span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {summary.totalUniqueVisitors.toLocaleString()} vizitè inik retni
              </div>
            </div>

            <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Likes & Repartages</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white flex items-center gap-2">
                <Heart className="w-5 h-5 text-rose-500" />
                <span>{summary.totalLikes.toLocaleString()}</span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {summary.totalReshares} Repartages · {summary.totalShares} Shares
              </div>
            </div>

            <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Abòne Rezo INFLU</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-indigo-500 flex items-center gap-2">
                <Users className="w-5 h-5" />
                <span>{summary.totalSubscribers.toLocaleString()}</span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {summary.totalNetworkPosts} piblikasyon monetize
              </div>
            </div>
          </div>

          {/* Rates Bar */}
          <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="font-semibold text-slate-900 dark:text-white">
              Tarif Monetizasyon Aktif:
            </span>
            <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-slate-600 dark:text-slate-300">
              <span>{summary.rates.perViewHtg} HTG / Vi</span>
              <span>·</span>
              <span>{summary.rates.perLikeHtg} HTG / Like</span>
              <span>·</span>
              <span>{summary.rates.perShareHtg} HTG / Share</span>
              <span>·</span>
              <span>{summary.rates.perSubscribeHtg} HTG / Abòne</span>
              <span>·</span>
              <span>1 USD = {summary.rates.htgPerUsd} HTG</span>
            </div>
          </div>

          {/* Per-Publication Revenue Table */}
          <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Revni chak Piblikasyon ({summary.posts.length})
              </h3>
              <span className="text-[11px] text-slate-400 font-mono">
                Kalkile an tan reyèl
              </span>
            </div>

            {summary.posts.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                Poko gen piblikasyon monetize sou Rezo INFLU pou kont sa a.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-[#0B0F17] text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-3 px-5 font-medium">Piblikasyon</th>
                      <th className="py-3 px-4 font-medium text-right">Vi / Vizitè</th>
                      <th className="py-3 px-4 font-medium text-right">Likes / Repartages</th>
                      <th className="py-3 px-4 font-medium text-right">Abòne</th>
                      <th className="py-3 px-5 font-medium text-right">Revni (HTG / USD)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {summary.posts.map((post) => (
                      <tr key={post.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/30">
                        <td className="py-3 px-5">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-900 dark:text-white truncate max-w-[260px]">
                              {post.title || post.content.slice(0, 60)}
                            </span>
                            {post.isFeaturedAdmin && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-500 text-[10px] font-semibold">
                                Admin
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-mono text-slate-400 flex items-center gap-2">
                            <span>{post.contentType}</span>
                            <a
                              href={`/p/${encodeURIComponent(post.id)}`}
                              target="_blank"
                              rel="noreferrer"
                              className="text-indigo-500 hover:underline inline-flex items-center gap-0.5"
                            >
                              <span>/p/{post.id.slice(0, 10)}</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {post.viewsCount} / {post.uniqueVisitorsCount}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          <span className="inline-flex items-center gap-1 mr-2">
                            <Heart className="w-3 h-3 text-rose-500" />
                            {post.likesCount}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Repeat2 className="w-3 h-3 text-emerald-500" />
                            {post.resharesCount + post.sharesCount}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          +{post.subscribersGained}
                        </td>
                        <td className="py-3 px-5 text-right font-mono tabular-nums">
                          <div className="font-semibold text-emerald-500">
                            {post.revenueHtg.toLocaleString()} HTG
                          </div>
                          <div className="text-[11px] text-slate-400">
                            ${post.revenueUsd.toFixed(2)} USD
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
