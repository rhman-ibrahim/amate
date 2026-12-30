import React from 'react';
import { CheckCircle2, Flame, Zap } from 'lucide-react';
import { formatNoteLabel, computeAccuracy } from './helper';

const StatsDashboard = ({
  stats,
  npm,
  activePool,
  namingSystem,
  mode,
  onSwitchToWeakMode,
  onResetStats
}) => {

  const accuracy = computeAccuracy(stats);
  const hasNoteHistory = Object.keys(stats.noteHistory || {}).length > 0;

  return (
    <div className="space-y-4">
      {/* 4 Telemetry Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 shadow-xs flex flex-col justify-between transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Accuracy
            </span>
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
          </div>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">{accuracy}%</span>
            <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
              {stats.correct}/{stats.attempts}
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 shadow-xs flex flex-col justify-between transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Streak
            </span>
            <Flame className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
          </div>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-2xl font-extrabold text-amber-500 dark:text-amber-400">
              {stats.streak}
            </span>
            <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
              Best: {stats.bestStreak}
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 shadow-xs flex flex-col justify-between transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Speed
            </span>
            <Zap className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400" />
          </div>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-2xl font-extrabold text-indigo-600 dark:text-indigo-400">{npm}</span>
            <span className="text-xs font-medium text-slate-400 dark:text-slate-500">notes/min</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 shadow-xs flex flex-col justify-between transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Session
            </span>
            <button
              type="button"
              onClick={onResetStats}
              className="text-[11px] font-bold text-slate-400 hover:text-rose-600 dark:text-slate-500 dark:hover:text-rose-400 transition"
            >
              Reset
            </button>
          </div>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-2xl font-extrabold text-slate-800 dark:text-slate-100">
              {stats.correct}
            </span>
            <span className="text-xs font-medium text-slate-400 dark:text-slate-500">solved</span>
          </div>
        </div>
      </div>

      {/* Weak-Notes Per-Pitch Mastery Analytics */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="font-bold text-slate-800 dark:text-slate-100 text-sm flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-indigo-600 dark:bg-indigo-400" />
              Per-Note Mastery & Weak-Note Breakdown
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Low-accuracy notes are automatically prioritized when Weak-Note Focus is active.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            {mode !== 'weak' && (
              <button
                type="button"
                onClick={onSwitchToWeakMode}
                className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/70 dark:hover:bg-indigo-900/70 text-indigo-700 dark:text-indigo-300 text-xs font-bold transition"
              >
                Drill Weak Notes →
              </button>
            )}
            <button
              type="button"
              onClick={onResetStats}
              disabled={!hasNoteHistory && stats.attempts === 0}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/50 text-slate-600 hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-400 disabled:opacity-40 disabled:pointer-events-none text-xs font-bold transition"
              title="Reset session and per-note stats"
            >
              Reset All
            </button>
          </div>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-7 md:grid-cols-9 gap-2">
          {activePool.map((note) => {
            const rec = stats.noteHistory[note.id];
            const label = formatNoteLabel(
              note.letter,
              note.accidental,
              note.octave,
              namingSystem
            );
            let pctText = '—';
            let pctWidth = 0;
            let barColor = 'bg-slate-200 dark:bg-slate-700';
            let cardBorder = 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/50';

            if (rec && rec.attempts > 0) {
              const pct = Math.round((rec.correct / rec.attempts) * 100);
              pctText = `${pct}%`;
              pctWidth = pct;
              if (pct >= 85) {
                barColor = 'bg-emerald-500 dark:bg-emerald-400';
                cardBorder = 'border-emerald-200 bg-emerald-50/40 dark:border-emerald-800/80 dark:bg-emerald-950/40';
              } else if (pct >= 60) {
                barColor = 'bg-amber-500 dark:bg-amber-400';
                cardBorder = 'border-amber-200 bg-amber-50/40 dark:border-amber-800/80 dark:bg-amber-950/40';
              } else {
                barColor = 'bg-rose-500 dark:bg-rose-400';
                cardBorder = 'border-rose-200 bg-rose-50/50 dark:border-rose-800/80 dark:bg-rose-950/40';
              }
            }

            return (
              <div
                key={note.id}
                className={`rounded-xl border ${cardBorder} p-2 flex flex-col justify-between transition-colors`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                    {label}
                  </span>
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    {pctText}
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-200/80 dark:bg-slate-700 rounded-full overflow-hidden mt-1.5">
                  <div
                    className={`h-full ${barColor} transition-all duration-300`}
                    style={{ width: `${pctWidth}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default StatsDashboard;