import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  ExternalLink,
  Globe,
  Search,
  Send,
  Sparkles,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  AiCoachMessage,
  ConnectedAccount,
  SerpResearchEngine,
  SerpResearchResponse,
  UserProfile,
} from '../types';

interface InfluencerCoachModalProps {
  isOpen: boolean;
  user: UserProfile;
  accounts: ConnectedAccount[];
  aiCoachEnabled: boolean;
  onClose: () => void;
}

const QUICK_PROMPTS = [
  'Kijan pou m ogmante reach mwen sou TikTok ak Instagram Reels?',
  'Ban m yon plan piblikasyon 7 jou pou m grandi odyans mwen.',
  'Kijan pou m fè yon hook 3 segonn ki kenbe moun gade videyo m?',
  'Ki pi bon fason pou m monetize konteni m ak Live sou INFLU?',
];

const SERP_ENGINES: Array<{ id: SerpResearchEngine; label: string }> = [
  { id: 'google', label: 'Google Web' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'google_trends', label: 'Trends' },
  { id: 'google_news', label: 'Nouvèl' },
];

function getSafeExternalUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Invalid URL
  }
  return null;
}

interface CoachWorkspaceProps {
  user: UserProfile;
  accounts: ConnectedAccount[];
  aiCoachEnabled: boolean;
  isModal?: boolean;
  onClose?: () => void;
}

const CoachWorkspace: React.FC<CoachWorkspaceProps> = ({
  user,
  accounts,
  aiCoachEnabled,
  isModal = false,
  onClose,
}) => {
  const [messages, setMessages] = useState<AiCoachMessage[]>([
    {
      role: 'assistant',
      text: `Bonjou ${user.displayName}! Mwen se Konseye Enfliyansè INFLU ou. Mwen konekte ak rechèch Google/YouTube an dirèk pou ede w kreye hooks viral, jwenn tandans cho yo, planifye semèn piblikasyon ou, epi monetize konteni ou. Kisa ou ta renmen travay sou li jodi a?`,
      createdAt: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [useWebResearch, setUseWebResearch] = useState(true);

  const [showSerpPanel, setShowSerpPanel] = useState(false);
  const [serpQuery, setSerpQuery] = useState('');
  const [serpEngine, setSerpEngine] = useState<SerpResearchEngine>('google');
  const [serpLoading, setSerpLoading] = useState(false);
  const [serpError, setSerpError] = useState<string | null>(null);
  const [serpData, setSerpData] = useState<SerpResearchResponse | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending]);

  const connectedCount = accounts.filter((a) => a.connected).length;
  const isAdmin = user.role === 'super_admin' || user.role === 'admin';
  const blockedByAdmin = !aiCoachEnabled && !isAdmin;

  const sendMessage = async (textToSend: string) => {
    const clean = textToSend.trim();
    if (!clean || sending || blockedByAdmin) return;

    const userMsg: AiCoachMessage = {
      role: 'user',
      text: clean,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setError(null);
    setSending(true);

    try {
      const { reply, sources } = await api.askAiCoach({
        message: clean,
        history: messages,
        useWebResearch,
      });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: reply,
          sources: Array.isArray(sources) && sources.length > 0 ? sources : undefined,
          createdAt: new Date().toISOString(),
        },
      ]);
    } catch (err: any) {
      setError(err?.message || 'Konseye a pa ka reponn kounye a.');
    } finally {
      setSending(false);
    }
  };

  const handleSerpSearch = async (e?: React.FormEvent, overrideQuery?: string) => {
    if (e) e.preventDefault();
    const q = (overrideQuery ?? serpQuery).trim();
    if (q.length < 2 || serpLoading || blockedByAdmin) return;
    setSerpLoading(true);
    setSerpError(null);
    try {
      const data = await api.searchSerpTrends({ query: q, engine: serpEngine });
      setSerpData(data);
    } catch (err: any) {
      setSerpError(err?.message || 'Rechèch tandans echwe.');
    } finally {
      setSerpLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleReset = () => {
    setError(null);
    setMessages([
      {
        role: 'assistant',
        text: `Konvèsasyon an rekòmanse! Poze m nenpòt kesyon sou kwasans, tandans Google/YouTube, hooks viral, Live, oswa monetizasyon, ${user.displayName}.`,
        createdAt: new Date().toISOString(),
      },
    ]);
  };

  return (
    <div
      className={
        isModal
          ? 'w-full sm:max-w-2xl h-[88vh] sm:h-[680px] bg-white dark:bg-[#111724] border border-slate-200 dark:border-slate-800 sm:rounded-2xl rounded-t-2xl shadow-2xl flex flex-col overflow-hidden'
          : 'bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col min-h-[600px] max-h-[80vh]'
      }
    >
      {/* Header */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D121D] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white shadow-sm">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
              <span>Konseye Enfliyansè IA</span>
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {connectedCount} rezo konekte · Google &amp; YouTube Live Search
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setUseWebResearch((v) => !v)}
            title="Aktive oswa dezaktive rechèch web otomatik nan repons IA yo"
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition-colors ${
              useWebResearch
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{useWebResearch ? 'Web Live: ON' : 'Web Live: OFF'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSerpPanel((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition-colors ${
              showSerpPanel
                ? 'border-indigo-500 bg-indigo-600 text-white'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Tandans Web</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            title="Efase konvèsasyon"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800"
          >
            <Trash2 className="w-4 h-4" />
          </button>

          {isModal && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Fèmen"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Live SerpApi Research Drawer */}
      {showSerpPanel && !blockedByAdmin && (
        <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-[#0B0F17] space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {SERP_ENGINES.map((eng) => (
              <button
                key={eng.id}
                type="button"
                onClick={() => setSerpEngine(eng.id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                  serpEngine === eng.id
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {eng.label}
              </button>
            ))}
          </div>

          <form onSubmit={(e) => handleSerpSearch(e)} className="flex items-center gap-2">
            <input
              type="text"
              value={serpQuery}
              onChange={(e) => setSerpQuery(e.target.value)}
              placeholder="Chèche sijè, konpetitè, oswa tandans (egz: komedi kreyòl, vlog Haiti)..."
              className="flex-1 min-w-0 px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="submit"
              disabled={serpLoading || serpQuery.trim().length < 2}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold shrink-0"
            >
              <Search className="w-3.5 h-3.5" />
              <span>{serpLoading ? 'Ap chèche...' : 'Chèche'}</span>
            </button>
          </form>

          {serpError && (
            <div className="text-[11px] text-amber-600 dark:text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-2.5 py-1.5">
              {serpError}
            </div>
          )}

          {serpData && (
            <div className="max-h-44 overflow-y-auto space-y-2 pr-1">
              {serpData.relatedSearches.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {serpData.relatedSearches.slice(0, 6).map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => {
                        setShowSerpPanel(false);
                        sendMessage(`Ban m 3 lide videyo ak hooks viral pou sijè tandans sa a: "${term}"`);
                      }}
                      className="px-2 py-0.5 rounded-md bg-indigo-500/10 border border-indigo-500/30 text-[11px] text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/20"
                    >
                      + {term}
                    </button>
                  ))}
                </div>
              )}

              {serpData.results.map((item, idx) => {
                const safeHref = getSafeExternalUrl(item.link);
                return (
                  <div
                    key={`${item.link}-${idx}`}
                    className="p-2 rounded-lg bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-slate-900 dark:text-white truncate">
                        {item.title}
                      </div>
                      {item.snippet && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                          {item.snippet}
                        </div>
                      )}
                      {item.source && (
                        <div className="text-[10px] text-slate-400 mt-0.5">{item.source}</div>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setShowSerpPanel(false);
                          sendMessage(
                            `Analize tandans sa a epi ban m yon hook ak plan konteni pou li: "${item.title}"`
                          );
                        }}
                        className="px-2 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-semibold"
                      >
                        Analize
                      </button>
                      {safeHref && (
                        <a
                          href={safeHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Ouvri sous la"
                          className="p-1 rounded border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-indigo-500"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}

              {serpData.results.length === 0 && serpData.relatedSearches.length === 0 && (
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Pa gen rezilta pou rechèch sa a. Eseye yon lòt mo kle.
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'} gap-1.5`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-3.5 sm:px-4 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                m.role === 'user'
                  ? 'bg-indigo-600 text-white rounded-br-sm'
                  : 'bg-slate-100 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 rounded-bl-sm'
              }`}
            >
              {m.text}
            </div>

            {m.role === 'assistant' && Array.isArray(m.sources) && m.sources.length > 0 && (
              <div className="max-w-[85%] flex flex-wrap gap-1.5">
                {m.sources.map((src, sIdx) => {
                  const safeHref = getSafeExternalUrl(src.link);
                  if (!safeHref) return null;
                  return (
                    <a
                      key={`${safeHref}-${sIdx}`}
                      href={safeHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-[10px] text-indigo-600 dark:text-indigo-300 hover:border-indigo-500 max-w-[220px]"
                    >
                      <Globe className="w-2.5 h-2.5 shrink-0" />
                      <span className="truncate">{src.title}</span>
                      <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                    </a>
                  );
                })}
              </div>
            )}
          </div>
        ))}

        {sending && (
          <div className="flex justify-start">
            <div className="px-3.5 py-2.5 rounded-2xl rounded-bl-sm bg-slate-100 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
              Konseye a ap analize estrateji ou ak tandans web an dirèk...
            </div>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-500 dark:text-red-400">
            {error}
          </div>
        )}

        {blockedByAdmin && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-500 dark:text-amber-300">
            Administrasyon INFLU mete Konseye a an poz pou kounye a.
          </div>
        )}
      </div>

      {/* Quick Prompts */}
      {messages.length <= 2 && !blockedByAdmin && (
        <div className="px-4 sm:px-5 pb-2.5 flex gap-1.5 overflow-x-auto">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={sending}
              onClick={() => sendMessage(q)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-[11px] text-slate-700 dark:text-slate-300 hover:border-indigo-500 whitespace-nowrap shrink-0 transition-colors"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="p-3 sm:p-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D121D] flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          disabled={sending || blockedByAdmin}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            blockedByAdmin
              ? 'Konseye a an poz pa Admin...'
              : 'Mande konsèy sou konteni, hooks, tandans, Live, oswa kwasans...'
          }
          className="flex-1 min-w-0 px-3.5 py-2 text-xs rounded-xl bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <button
          type="submit"
          disabled={sending || !input.trim() || blockedByAdmin}
          aria-label="Voye"
          className="p-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white transition-colors shrink-0"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};

export const InfluencerCoachModal: React.FC<InfluencerCoachModalProps> = ({
  isOpen,
  user,
  accounts,
  aiCoachEnabled,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div onClick={(e) => e.stopPropagation()} className="w-full sm:max-w-2xl">
        <CoachWorkspace
          user={user}
          accounts={accounts}
          aiCoachEnabled={aiCoachEnabled}
          isModal
          onClose={onClose}
        />
      </div>
    </div>
  );
};

interface InfluencerCoachPageProps {
  user: UserProfile;
  accounts: ConnectedAccount[];
  aiCoachEnabled: boolean;
}

export const InfluencerCoachPage: React.FC<InfluencerCoachPageProps> = ({
  user,
  accounts,
  aiCoachEnabled,
}) => {
  return (
    <CoachWorkspace
      user={user}
      accounts={accounts}
      aiCoachEnabled={aiCoachEnabled}
      isModal={false}
    />
  );
};
