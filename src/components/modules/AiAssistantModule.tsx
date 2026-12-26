import React, { useEffect, useState } from 'react';
import { AlertTriangle, Bot, Send } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiRequest, ApiError } from '../../lib/api';
import { ModuleHeader, Panel } from '../common/SharedUI';

interface ChatMessage {
  role: 'user' | 'assistant' | 'error';
  content: string;
  cached?: boolean;
}

interface AiStatus {
  configured: boolean;
  model: string;
  requestsUsedToday: number;
  dailyCap: number;
  cacheHits: number;
  quotaTemporarilyUnavailable: boolean;
}

const SAMPLE_PROMPTS = [
  'Which domains occur most frequently in the current dataset?',
  'Which indicators appear across multiple complaints?',
  'What are the major red flags observed?',
  'Which cases currently require human verification?',
];

export const AiAssistantModule: React.FC = () => {
  const { data, language, t } = useApp();
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const loadStatus = async () => {
    try {
      const res = await apiRequest<AiStatus>('/api/ai/status');
      setStatus(res);
    } catch {
      // Status remains hidden if unreachable
    }
  };

  useEffect(() => {
    void loadStatus();
  }, []);

  const buildContextSummary = () => {
    const casesText = data.cases
      .slice(0, 30)
      .map((c) => `[${c.caseCode}] ${c.category} | ${c.district} | ${c.riskLevel} (${c.riskScore}%) | status: ${c.status}${c.isSampleData ? ' [SAMPLE]' : ''} | ${c.title}`)
      .join('\n');
    const indText = data.indicators
      .slice(0, 60)
      .map((i) => `[${i.type}] ${i.value} (${i.occurrences}x, ${i.riskLevel} ${i.riskScore}%, case:${i.caseId})`)
      .join('\n');
    return `CASES (${data.cases.length} total, showing up to 30):\n${casesText || 'None'}\n\nINDICATORS (${data.indicators.length} total, showing up to 60):\n${indText || 'None'}`;
  };

  const askQuestion = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || loading) return;
    setMessages((prev) => [...prev, { role: 'user', content: trimmed }]);
    setQuestion('');
    setLoading(true);
    try {
      const res = await apiRequest<{
        answer: string;
        cached: boolean;
        requestsUsedToday: number;
        dailyCap: number;
      }>('/api/ai/assistant', {
        method: 'POST',
        body: {
          question: trimmed,
          contextSummary: buildContextSummary(),
          language,
        },
      });
      setMessages((prev) => [...prev, { role: 'assistant', content: res.answer, cached: res.cached }]);
      setStatus((prev) =>
        prev
          ? { ...prev, requestsUsedToday: res.requestsUsedToday, dailyCap: res.dailyCap }
          : prev
      );
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'AI service is temporarily unavailable. All non-AI modules remain active.';
      setMessages((prev) => [...prev, { role: 'error', content: msg }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <ModuleHeader
        title={t.nav.assistant}
        description={t.modules.assistantDesc}
        note={t.disclaimer.aiNote}
      />

      {status && (
        <div className="mb-4 flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
          <span className="font-mono tabular-nums">
            Daily usage: {status.requestsUsedToday} / {status.dailyCap}
          </span>
          <span>·</span>
          <span className="font-mono tabular-nums">Cache hits: {status.cacheHits}</span>
          {status.quotaTemporarilyUnavailable && (
            <span className="text-amber-700 dark:text-amber-400 inline-flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" />
              Quota temporarily unavailable — non-AI modules continue normally.
            </span>
          )}
        </div>
      )}

      <Panel className="p-5 flex flex-col min-h-[460px]">
        <div className="flex flex-wrap gap-2 mb-4 pb-3 border-b border-slate-200 dark:border-slate-800">
          {SAMPLE_PROMPTS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => void askQuestion(p)}
              disabled={loading}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-left"
            >
              {p}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto space-y-3 mb-4 max-h-[380px]">
          {messages.length === 0 && (
            <div className="py-12 text-center text-xs text-slate-500">
              <Bot className="w-8 h-8 mx-auto mb-2 text-slate-400" />
              Ask an evidence-based question about your accessible cases and extracted indicators.
            </div>
          )}
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`rounded-lg p-3.5 text-xs whitespace-pre-wrap leading-relaxed ${
                m.role === 'user'
                  ? 'ml-auto max-w-xl bg-[#0B5FFF] text-white'
                  : m.role === 'error'
                    ? 'max-w-2xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-300'
                    : 'max-w-3xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070E1B] text-slate-800 dark:text-slate-200'
              }`}
            >
              {m.content}
              {m.cached && (
                <p className="mt-2 text-[10px] text-slate-400">Served from server cache to preserve quota.</p>
              )}
            </div>
          ))}
          {loading && (
            <p className="text-xs text-slate-500">Analysing authorised dataset...</p>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void askQuestion(question);
          }}
          className="flex gap-2"
        >
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about repeated domains, red flags, or pending verification cases..."
            className="flex-1 px-3.5 py-2.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]"
          />
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#0B5FFF] text-white hover:bg-[#094ED1] disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            Ask
          </button>
        </form>
      </Panel>
    </div>
  );
};
