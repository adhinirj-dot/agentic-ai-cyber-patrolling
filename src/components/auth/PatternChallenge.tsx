import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { apiRequest, ApiError } from '../../lib/api';
import { useApp } from '../../context/AppContext';

interface ChallengeResponse {
  challengeId: string;
  gridSize: 3 | 4;
  sequence: number[];
  createdAt: number;
  expiresAt: number;
  remainingMs: number;
  attemptsRemaining: number;
  notice: string;
}

function getNodeCoords(index: number, gridSize: number, size: number) {
  const pad = size / (gridSize * 2);
  const step = size / gridSize;
  const row = Math.floor(index / gridSize);
  const col = index % gridSize;
  return {
    x: pad + col * step,
    y: pad + row * step,
  };
}

export const PatternChallenge: React.FC = () => {
  const { completePatternChallenge, handleLogout, profile, theme, t } = useApp();
  const [gridSize, setGridSize] = useState<3 | 4>(3);
  const [challenge, setChallenge] = useState<ChallengeResponse | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [remainingSec, setRemainingSec] = useState(300);
  const [lockedSec, setLockedSec] = useState(0);
  const [attemptsRemaining, setAttemptsRemaining] = useState(5);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const clientKeyHeader: Record<string, string> = profile?.uid
    ? { 'x-client-key': profile.uid }
    : {};

  const fetchChallenge = useCallback(
    async (size: 3 | 4 = gridSize) => {
      setLoading(true);
      setError(null);
      setSuccess(null);
      setSelected([]);
      try {
        const res = await apiRequest<ChallengeResponse>(
          `/api/pattern/challenge?gridSize=${size}`,
          {
            method: 'GET',
            requireAuth: false,
            extraHeaders: clientKeyHeader,
          }
        );
        setChallenge(res);
        setRemainingSec(Math.max(1, Math.ceil(res.remainingMs / 1000)));
        setAttemptsRemaining(res.attemptsRemaining);
        setLockedSec(0);
      } catch (err) {
        if (err instanceof ApiError && err.status === 429 && err.lockedUntil) {
          const secs = Math.max(1, Math.ceil((err.lockedUntil - Date.now()) / 1000));
          setLockedSec(secs);
          setError(err.message);
        } else {
          setError(err instanceof Error ? err.message : 'Unable to load pattern challenge.');
        }
      } finally {
        setLoading(false);
      }
    },
    [gridSize, profile?.uid]
  );

  useEffect(() => {
    void fetchChallenge(gridSize);
  }, [gridSize]);

  // Countdown for 5-minute rotation & temporary lockout
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (lockedSec > 0) {
        setLockedSec((s) => {
          if (s <= 1) {
            void fetchChallenge(gridSize);
            return 0;
          }
          return s - 1;
        });
        return;
      }
      if (!challenge) return;
      const secs = Math.max(0, Math.ceil((challenge.expiresAt - Date.now()) / 1000));
      setRemainingSec(secs);
      if (secs === 0) {
        void fetchChallenge(gridSize);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [challenge, lockedSec, gridSize, fetchChallenge]);

  const formatMmSs = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const hitTestNode = (clientX: number, clientY: number): number | null => {
    const svg = svgRef.current;
    if (!svg || !challenge) return null;
    const rect = svg.getBoundingClientRect();
    const viewSize = 260;
    const x = ((clientX - rect.left) / rect.width) * viewSize;
    const y = ((clientY - rect.top) / rect.height) * viewSize;
    const total = challenge.gridSize * challenge.gridSize;
    const threshold = challenge.gridSize === 4 ? 26 : 34;

    for (let i = 0; i < total; i++) {
      const c = getNodeCoords(i, challenge.gridSize, viewSize);
      const dist = Math.hypot(x - c.x, y - c.y);
      if (dist <= threshold) return i;
    }
    return null;
  };

  const addNode = (node: number | null) => {
    if (node === null || lockedSec > 0 || submitting) return;
    setSelected((prev) => (prev.includes(node) ? prev : [...prev, node]));
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDrawing(true);
    setError(null);
    const node = hitTestNode(e.clientX, e.clientY);
    if (node !== null) {
      setSelected((prev) => (prev.length === 0 || !prev.includes(node) ? [...prev, node] : prev));
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDrawing) return;
    addNode(hitTestNode(e.clientX, e.clientY));
  };

  const handlePointerUp = () => {
    setIsDrawing(false);
  };

  const handleSubmit = async () => {
    if (!challenge || selected.length < 2 || lockedSec > 0) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiRequest<{ verified: boolean; challengePassToken: string }>(
        '/api/pattern/verify',
        {
          method: 'POST',
          requireAuth: false,
          extraHeaders: clientKeyHeader,
          body: {
            challengeId: challenge.challengeId,
            submittedSequence: selected,
          },
        }
      );
      if (res.verified && res.challengePassToken) {
        setSuccess(t.auth.patternSuccess);
        window.setTimeout(() => {
          completePatternChallenge(res.challengePassToken);
        }, 450);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        if (typeof err.attemptsRemaining === 'number') {
          setAttemptsRemaining(err.attemptsRemaining);
        }
        if (err.lockedUntil) {
          setLockedSec(Math.max(1, Math.ceil((err.lockedUntil - Date.now()) / 1000)));
        }
        if (err.status === 410 || err.status === 409) {
          void fetchChallenge(gridSize);
        }
      } else {
        setError('Verification failed. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const renderGridSvg = (
    sequence: number[],
    size: number,
    interactive: boolean,
    colorStroke: string
  ) => {
    const g = challenge?.gridSize || gridSize;
    const total = g * g;
    const nodes = Array.from({ length: total }, (_, i) => ({
      index: i,
      ...getNodeCoords(i, g, size),
      order: sequence.indexOf(i),
    }));

    return (
      <svg
        ref={interactive ? svgRef : undefined}
        viewBox={`0 0 ${size} ${size}`}
        className={`w-full h-full select-none ${interactive ? 'touch-none cursor-crosshair' : ''}`}
        onPointerDown={interactive ? handlePointerDown : undefined}
        onPointerMove={interactive ? handlePointerMove : undefined}
        onPointerUp={interactive ? handlePointerUp : undefined}
        onPointerCancel={interactive ? handlePointerUp : undefined}
      >
        {/* Connecting path segments */}
        {sequence.map((nodeIdx, idx) => {
          if (idx === 0) return null;
          const prev = getNodeCoords(sequence[idx - 1], g, size);
          const curr = getNodeCoords(nodeIdx, g, size);
          return (
            <line
              key={`${nodeIdx}-${idx}`}
              x1={prev.x}
              y1={prev.y}
              x2={curr.x}
              y2={curr.y}
              stroke={colorStroke}
              strokeWidth={interactive ? 4.5 : 3.5}
              strokeLinecap="round"
            />
          );
        })}

        {/* Nodes */}
        {nodes.map((node) => {
          const active = node.order !== -1;
          const isStart = node.order === 0;
          const r = interactive ? (active ? 17 : 12) : active ? 13 : 7;
          return (
            <g key={node.index}>
              {interactive && (
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={24}
                  fill="transparent"
                />
              )}
              <circle
                cx={node.x}
                cy={node.y}
                r={r}
                className={
                  active
                    ? isStart
                      ? 'fill-[#06B6D4] stroke-white dark:stroke-[#0A1426]'
                      : 'fill-[#0B5FFF] stroke-white dark:stroke-[#0A1426]'
                    : 'fill-slate-300 dark:fill-slate-700 stroke-slate-400 dark:stroke-slate-600'
                }
                strokeWidth={active ? 2.5 : 1.5}
              />
              {active && (
                <text
                  x={node.x}
                  y={node.y + 4}
                  textAnchor="middle"
                  className="fill-white font-mono text-[11px] font-bold pointer-events-none"
                >
                  {node.order + 1}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#070E1B] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1829] p-6 sm:p-8 shadow-sm">
        <div className="mb-5 flex justify-center">
          <img
            src={theme === 'dark' ? '/assets/aistudio/logo_transparent_dark.png' : '/assets/aistudio/logo_transparent.png'}
            alt="Agentic AI for Cyber Patrolling & Digital Intelligence"
            className="h-14 w-auto object-contain"
          />
        </div>
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <h1 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-50">
              {t.auth.patternTitle}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {t.auth.patternSubtitle}
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80">
            <button
              type="button"
              onClick={() => setGridSize(3)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                gridSize === 3
                  ? 'bg-white dark:bg-[#0D1829] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.auth.grid3x3}
            </button>
            <button
              type="button"
              onClick={() => setGridSize(4)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                gridSize === 4
                  ? 'bg-white dark:bg-[#0D1829] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.auth.grid4x4}
            </button>
          </div>
        </div>

        {/* Honest security disclaimer */}
        <div className="mb-5 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 p-3 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-300">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <p className="leading-relaxed">{t.auth.patternDisclaimer}</p>
        </div>

        {/* Timer & attempts meta row */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
            <Clock className="w-3.5 h-3.5" />
            {lockedSec > 0
              ? `${t.auth.lockedMessage} (${formatMmSs(lockedSec)})`
              : `${t.auth.expiresIn}: ${formatMmSs(remainingSec)}`}
          </span>
          <span className="font-mono tabular-nums">
            {t.auth.attemptsRemaining}: {attemptsRemaining}
          </span>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 px-3 py-2.5 text-xs text-rose-800 dark:text-rose-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="mb-4 rounded-lg border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2.5 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {/* Interactive Drawing Grid */}
        <div className="flex flex-col items-center">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
            {t.auth.drawHereLabel}
          </p>
          <div className="w-64 h-64 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070E1B] p-2">
            {loading ? (
              <div className="w-full h-full flex items-center justify-center text-xs text-slate-500">
                Loading pattern...
              </div>
            ) : (
              renderGridSvg(selected, 260, true, '#0B5FFF')
            )}
          </div>
          <p className="mt-2 text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
            Selected: {selected.length > 0 ? selected.map((n) => n + 1).join(' → ') : '—'}
          </p>

          {/* Controls */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setSelected([])}
              disabled={selected.length === 0 || submitting}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {t.clear}
            </button>
            <button
              type="button"
              onClick={() => void fetchChallenge(gridSize)}
              disabled={loading || lockedSec > 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {t.auth.newPattern}
            </button>
            <button
              type="button"
              onClick={() => void handleSubmit()}
              disabled={selected.length < 2 || submitting || lockedSec > 0}
              className="px-5 py-2 text-xs font-semibold rounded-lg bg-[#0B5FFF] text-white hover:bg-[#094ED1] disabled:opacity-50 transition-colors"
            >
              {submitting ? 'Verifying...' : t.auth.verifyPattern}
            </button>
          </div>
        </div>

        {/* Reference Pattern Clearly Displayed Below Grid */}
        <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 flex flex-col items-center">
          <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
            {t.auth.referencePatternLabel}
          </p>
          <div className="w-44 h-44 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070E1B] p-1.5">
            {challenge ? (
              renderGridSvg(challenge.sequence, 200, false, '#06B6D4')
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs text-slate-500">
                —
              </div>
            )}
          </div>
          {challenge && (
            <p className="mt-2 text-xs font-mono text-slate-600 dark:text-slate-400 tabular-nums">
              Sequence: {challenge.sequence.map((n) => n + 1).join(' → ')}
            </p>
          )}
        </div>

        <div className="mt-5 text-center">
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 underline-offset-2 hover:underline"
          >
            {t.logout} ({profile?.email})
          </button>
        </div>
      </div>
    </div>
  );
};
