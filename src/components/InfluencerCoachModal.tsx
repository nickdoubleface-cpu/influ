import React, { useEffect, useRef, useState } from 'react';
import { Bot, Send, Sparkles, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';
import { AiCoachMessage, ConnectedAccount, UserProfile } from '../types';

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

export const InfluencerCoachModal: React.FC<InfluencerCoachModalProps> = ({
  isOpen,
  user,
  accounts,
  aiCoachEnabled,
  onClose,
}) => {
  const [messages, setMessages] = useState<AiCoachMessage[]>([
    {
      role: 'assistant',
      text: `Bonjou ${user.displayName}! Mwen se Konseye Enfliyansè INFLU ou. Mwen ka ede w kreye hooks viral, planifye semèn piblikasyon ou, epi fè odyans ou grandi sou tout rezo ou yo. Kisa ou ta renmen travay sou li jodi a?`,
      createdAt: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [isOpen, messages, sending]);

  if (!isOpen) return null;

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
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setError(null);
    setSending(true);

    try {
      const { reply } = await api.askAiCoach({
        message: clean,
        history: messages,
      });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: reply,
          createdAt: new Date().toISOString(),
        },
      ]);
    } catch (err: any) {
      setError(err?.message || 'Konseye a pa ka reponn kounye a.');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg h-[85vh] sm:h-[620px] bg-white dark:bg-[#111724] border border-slate-200 dark:border-slate-800 sm:rounded-2xl rounded-t-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D121D] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white shadow-sm">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                <span>Konseye Enfliyansè</span>
                <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {connectedCount} rezo konekte · Estrateji & Kwasans Kreyatè
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setError(null);
                setMessages([
                  {
                    role: 'assistant',
                    text: `Konvèsasyon an rekòmanse! Poze m nenpòt kesyon sou kwasans, videyo viral, Live, oswa monetizasyon, ${user.displayName}.`,
                    createdAt: new Date().toISOString(),
                  },
                ]);
              }}
              title="Efase konvèsasyon"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fèmen"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Messages */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-indigo-600 text-white rounded-br-sm'
                    : 'bg-slate-100 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 rounded-bl-sm'
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}

          {sending && (
            <div className="flex justify-start">
              <div className="px-3.5 py-2.5 rounded-2xl rounded-bl-sm bg-slate-100 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                Konseye a ap analize estrateji ou...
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
          <div className="px-4 pb-2 flex gap-1.5 overflow-x-auto">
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
          className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D121D] flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            disabled={sending || blockedByAdmin}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              blockedByAdmin
                ? 'Konseye a an poz pa Admin...'
                : 'Mande konsèy sou konteni, hooks, Live, oswa kwasans...'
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
  const [messages, setMessages] = useState<AiCoachMessage[]>([
    {
      role: 'assistant',
      text: `Bonjou ${user.displayName}! Mwen se Konseye Enfliyansè INFLU ou. Mwen ka ede w kreye hooks viral, planifye semèn piblikasyon ou, epi fè odyans ou grandi sou tout rezo ou yo. Kisa ou ta renmen travay sou li jodi a?`,
      createdAt: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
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
      const { reply } = await api.askAiCoach({
        message: clean,
        history: messages,
      });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: reply,
          createdAt: new Date().toISOString(),
        },
      ]);
    } catch (err: any) {
      setError(err?.message || 'Konseye a pa ka reponn kounye a.');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  return (
    <div className="bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col min-h-[560px] max-h-[75vh]">
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D121D] flex items-center justify-between gap-3">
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
              {connectedCount} rezo konekte · Estrateji & Kwasans Kreyatè
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setError(null);
            setMessages([
              {
                role: 'assistant',
                text: `Konvèsasyon an rekòmanse! Poze m nenpòt kesyon sou kwasans, videyo viral, Live, oswa monetizasyon, ${user.displayName}.`,
                createdAt: new Date().toISOString(),
              },
            ]);
          }}
          title="Efase konvèsasyon"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Nouvo Konvèsasyon</span>
        </button>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 space-y-3">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                m.role === 'user'
                  ? 'bg-indigo-600 text-white rounded-br-sm'
                  : 'bg-slate-100 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 rounded-bl-sm'
              }`}
            >
              {m.text}
            </div>
          </div>
        ))}

        {sending && (
          <div className="flex justify-start">
            <div className="px-3.5 py-2.5 rounded-2xl rounded-bl-sm bg-slate-100 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
              Konseye a ap analize estrateji ou...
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

      {messages.length <= 2 && !blockedByAdmin && (
        <div className="px-5 pb-2.5 flex gap-2 overflow-x-auto">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={sending}
              onClick={() => sendMessage(q)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-[11px] text-slate-700 dark:text-slate-300 hover:border-indigo-500 whitespace-nowrap shrink-0 transition-colors"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D121D] flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          disabled={sending || blockedByAdmin}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            blockedByAdmin
              ? 'Konseye a an poz pa Admin...'
              : 'Mande konsèy sou konteni, hooks, Live, oswa kwasans...'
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
