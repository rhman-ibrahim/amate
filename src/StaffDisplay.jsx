import React from 'react';
import { Play, Pause, RotateCcw, Clock, Award, Volume2, Infinity as InfinityIcon, Target } from 'lucide-react';
import { CLEF_CONFIGS, MODES, SPRINT_DURATION } from './config';
import { formatNoteLabel, formatClock } from './helper';

const MODE_ICONS = {
  untimed: InfinityIcon,
  sprint: Clock,
  weak: Target
};

const StaffDisplay = ({
  clef,
  currentNote,
  mistakeOnCurrent,
  feedback,
  shakeTrigger,
  mode,
  onSelectMode,
  sprintStatus,
  sprintRemaining,
  sprintSummary,
  onStartSprint,
  onPauseSprint,
  onResetSprint,
  onPlayReference,
  namingSystem,
  minNoteId,
  maxNoteId
}) => {
  const isGrand = clef === 'grand';
  const viewHeight = isGrand ? 310 : 210;
  const staffLeft = 70;
  const staffRight = 500;
  const lineSpacing = 14;
  const stepHeight = lineSpacing / 2;

  const isObscured =
    mode === 'sprint' && (sprintStatus === 'IDLE' || sprintStatus === 'PAUSED');

  const renderFiveLines = (topY) =>
    [0, 1, 2, 3, 4].map((i) => {
      const y = topY + i * lineSpacing;
      return (
        <line
          key={i}
          x1={staffLeft}
          y1={y}
          x2={staffRight}
          y2={y}
          className="stroke-slate-700 dark:stroke-slate-300"
          strokeWidth="1.6"
        />
      );
    });

  const renderClefGlyph = (clefType, topY) => {
    if (clefType === 'treble') {
      return (
        <text
          x={staffLeft + 14}
          y={topY + 54}
          fontSize="86"
          fontFamily="serif"
          className="fill-slate-900 dark:fill-slate-100 select-none"
        >
          𝄞
        </text>
      );
    }
    if (clefType === 'bass') {
      return (
        <text
          x={staffLeft + 14}
          y={topY + 46}
          fontSize="68"
          fontFamily="serif"
          className="fill-slate-900 dark:fill-slate-100 select-none"
        >
          𝄢
        </text>
      );
    }
    if (clefType === 'alto') {
      return (
        <text
          x={staffLeft + 14}
          y={topY + 52}
          fontSize="72"
          fontFamily="serif"
          className="fill-slate-900 dark:fill-slate-100 select-none"
        >
          𝄡
        </text>
      );
    }
    if (clefType === 'tenor') {
      return (
        <text
          x={staffLeft + 14}
          y={topY + 38}
          fontSize="72"
          fontFamily="serif"
          className="fill-slate-900 dark:fill-slate-100 select-none"
        >
          𝄡
        </text>
      );
    }
    return null;
  };

  const renderActiveNote = () => {
    if (!currentNote) return null;
    const activeClef = currentNote.staffSubClef;
    const clefMeta = CLEF_CONFIGS[activeClef];
    const topY = isGrand ? (activeClef === 'treble' ? 52 : 185) : 76;

    const stepsFromTop = clefMeta.topLineDiatonic - currentNote.diatonicIndex;
    const noteY = topY + stepsFromTop * stepHeight;
    const noteX = 310;

    const ledgers = [];
    if (currentNote.diatonicIndex > clefMeta.topLineDiatonic) {
      for (let d = clefMeta.topLineDiatonic + 2; d <= currentNote.diatonicIndex; d += 2) {
        const ly = topY + (clefMeta.topLineDiatonic - d) * stepHeight;
        ledgers.push(
          <line
            key={`up-${d}`}
            x1={noteX - 20}
            y1={ly}
            x2={noteX + 20}
            y2={ly}
            className="stroke-slate-700 dark:stroke-slate-300"
            strokeWidth="1.8"
          />
        );
      }
    }
    if (currentNote.diatonicIndex < clefMeta.bottomLineDiatonic) {
      for (let d = clefMeta.bottomLineDiatonic - 2; d >= currentNote.diatonicIndex; d -= 2) {
        const ly = topY + (clefMeta.topLineDiatonic - d) * stepHeight;
        ledgers.push(
          <line
            key={`dn-${d}`}
            x1={noteX - 20}
            y1={ly}
            x2={noteX + 20}
            y2={ly}
            className="stroke-slate-700 dark:stroke-slate-300"
            strokeWidth="1.8"
          />
        );
      }
    }

    const middleLineDiatonic = clefMeta.topLineDiatonic - 4;
    const stemDown = currentNote.diatonicIndex >= middleLineDiatonic;
    const stemX = stemDown ? noteX - 8.5 : noteX + 8.5;
    const stemY2 = stemDown ? noteY + 44 : noteY - 44;
    const noteColorClass = mistakeOnCurrent
      ? 'fill-rose-600 stroke-rose-600 dark:fill-rose-400 dark:stroke-rose-400'
      : 'fill-slate-900 stroke-slate-900 dark:fill-slate-100 dark:stroke-slate-100';

    return (
      <g
        key={`${currentNote.id}-${currentNote.staffSubClef}`}
        className="transition-transform duration-150"
      >
        {ledgers}
        {currentNote.accidental === '#' && (
          <text
            x={noteX - 30}
            y={noteY + 9}
            fontSize="30"
            fontFamily="serif"
            className={noteColorClass}
            fontWeight="bold"
          >
            ♯
          </text>
        )}
        {currentNote.accidental === 'b' && (
          <text
            x={noteX - 29}
            y={noteY + 7}
            fontSize="30"
            fontFamily="serif"
            className={noteColorClass}
            fontWeight="bold"
          >
            ♭
          </text>
        )}
        <line
          x1={stemX}
          y1={noteY}
          x2={stemX}
          y2={stemY2}
          className={noteColorClass}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <ellipse
          cx={noteX}
          cy={noteY}
          rx="9.5"
          ry="6.8"
          transform={`rotate(-16 ${noteX} ${noteY})`}
          className={noteColorClass}
        />
      </g>
    );
  };

  const rangeText = `${formatNoteLabel(
    minNoteId[0],
    '',
    minNoteId.slice(1),
    namingSystem
  )} – ${formatNoteLabel(maxNoteId[0], '', maxNoteId.slice(1), namingSystem)}`;

  const feedbackStyles = {
    neutral: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    correct: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300',
    error: 'bg-rose-100 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300'
  };

  return (
    <section
      key={shakeTrigger}
      className={`bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden relative transition-colors ${
        shakeTrigger > 0 && feedback.type === 'error' ? 'animate-[shake_0.32s_ease-in-out]' : ''
      }`}
    >
      {/* Top Status Strip */}
      <div className="px-5 py-3 bg-slate-50/90 dark:bg-slate-800/80 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 text-xs font-bold">
            {CLEF_CONFIGS[clef].name}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-slate-200/70 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold">
            Range: {rangeText}
          </span>

          {onSelectMode && (
            <div
              role="group"
              aria-label="Practice Modes"
              className="flex items-center bg-slate-200/70 dark:bg-slate-700/80 p-0.5 rounded-lg"
            >
              {MODES.map((m) => {
                const Icon = MODE_ICONS[m.id];
                const active = mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectMode(m.id)}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold transition ${
                      active
                        ? 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {Icon && <Icon className="w-3 h-3" />}
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {mode === 'sprint' && sprintRemaining !== undefined && (
            <div className="flex items-center gap-1.5 bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-200 dark:border-indigo-800 px-2.5 py-1 rounded-lg">
              <span
                className={`font-mono font-extrabold text-xs ${
                  sprintRemaining <= 10 && sprintStatus === 'RUNNING'
                    ? 'text-rose-600 dark:text-rose-400 animate-pulse'
                    : 'text-indigo-900 dark:text-indigo-200'
                }`}
              >
                {formatClock(sprintRemaining)}
              </span>
              {(sprintStatus === 'IDLE' || sprintStatus === 'PAUSED') && (
                <button
                  type="button"
                  onClick={onStartSprint}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>{sprintStatus === 'PAUSED' ? 'Resume' : 'Start'}</span>
                </button>
              )}
              {sprintStatus === 'RUNNING' && onPauseSprint && (
                <button
                  type="button"
                  onClick={onPauseSprint}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold transition"
                >
                  <Pause className="w-3 h-3 fill-current" />
                  <span>Pause</span>
                </button>
              )}
              {sprintStatus !== 'IDLE' && (
                <button
                  type="button"
                  onClick={onResetSprint}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-[11px] font-bold transition"
                  title={`Reset Sprint to ${SPRINT_DURATION}s`}
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              )}
            </div>
          )}

          <div
            className={`text-xs font-bold px-3 py-1 rounded-full transition-colors ${
              feedbackStyles[feedback.type]
            }`}
          >
            {feedback.message}
          </div>
        </div>
      </div>

      {/* Sprint IDLE / PAUSED Overlay */}
      {isObscured && (
        <div className="absolute inset-0 top-[49px] bg-white/90 dark:bg-slate-900/95 backdrop-blur-md z-20 flex flex-col items-center justify-center p-6 text-center">
          <div className="w-12 h-12 rounded-2xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-3">
            {sprintStatus === 'PAUSED' ? (
              <Pause className="w-6 h-6" />
            ) : (
              <Clock className="w-6 h-6" />
            )}
          </div>
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-slate-100">
            {sprintStatus === 'PAUSED'
              ? 'Sprint Paused'
              : 'Press Start to Begin 60s Sprint'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mt-1 mb-4">
            {sprintStatus === 'PAUSED'
              ? 'The staff is hidden while paused so you cannot read ahead. Click Resume when you are ready.'
              : 'The timer will not auto-start. Click Start below whenever you are ready to begin.'}
          </p>
          <button
            type="button"
            onClick={onStartSprint}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-lg shadow-indigo-500/25 transition active:scale-95"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{sprintStatus === 'PAUSED' ? 'Resume Sprint' : 'Start 60s Sprint'}</span>
          </button>
        </div>
      )}

      {/* Sprint FINISHED Summary Overlay */}
      {mode === 'sprint' && sprintStatus === 'FINISHED' && (
        <div className="absolute inset-0 top-[49px] bg-white/95 dark:bg-slate-900/95 backdrop-blur-md z-20 flex flex-col items-center justify-center p-6 text-center">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-2">
            <Award className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
            Sprint Complete! {sprintSummary.correct} Notes
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-md mt-1 mb-4">
            Accuracy: <strong>{sprintSummary.accuracy}%</strong> • Speed:{' '}
            <strong>{sprintSummary.npm} NPM</strong> • Best Streak:{' '}
            <strong>{sprintSummary.bestStreak}</strong>
          </p>
          <button
            type="button"
            onClick={onResetSprint}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-lg shadow-indigo-500/25 transition active:scale-95"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset & Play Again</span>
          </button>
        </div>
      )}

      {/* SVG Musical Staff Canvas */}
      <div
        className={`w-full flex items-center justify-center py-4 px-2 sm:px-6 bg-gradient-to-b from-white to-slate-50/40 dark:from-slate-900 dark:to-slate-950/60 transition duration-200 ${
          isObscured ? 'blur-md opacity-30 select-none pointer-events-none' : ''
        }`}
      >
        <svg
          className="w-full max-w-2xl h-auto select-none"
          viewBox={`0 0 560 ${viewHeight}`}
          preserveAspectRatio="xMidYMid meet"
        >
          {isGrand ? (
            <>
              <line
                x1={staffLeft}
                y1={52}
                x2={staffLeft}
                y2={185 + 4 * lineSpacing}
                className="stroke-slate-900 dark:stroke-slate-100"
                strokeWidth="2.5"
              />
              <text
                x={staffLeft - 26}
                y={185 + 46}
                fontSize="185"
                fontFamily="serif"
                className="fill-slate-800 dark:fill-slate-200"
                fontWeight="300"
              >
                {'{'}
              </text>
              {renderFiveLines(52)}
              {renderFiveLines(185)}
              {renderClefGlyph('treble', 52)}
              {renderClefGlyph('bass', 185)}
            </>
          ) : (
            <>
              <line
                x1={staffLeft}
                y1={76}
                x2={staffLeft}
                y2={76 + 4 * lineSpacing}
                className="stroke-slate-900 dark:stroke-slate-100"
                strokeWidth="2.2"
              />
              {renderFiveLines(76)}
              {renderClefGlyph(clef, 76)}
            </>
          )}
          {renderActiveNote()}
        </svg>
      </div>

      {/* Bottom Action Footer */}
      <div className="px-5 py-2.5 bg-slate-50/70 dark:bg-slate-800/60 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <button
          type="button"
          onClick={onPlayReference}
          disabled={isObscured}
          className="inline-flex items-center gap-1.5 font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 disabled:opacity-40 transition"
        >
          <Volume2 className="w-3.5 h-3.5" />
          <span>Hear Reference Pitch</span>
        </button>
        <span className="hidden sm:inline text-slate-400 dark:text-slate-500">
          Shortcut: <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-[10px] font-mono text-slate-600 dark:text-slate-300">A–G</kbd> keys • <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-[10px] font-mono text-slate-600 dark:text-slate-300">Space</kbd> replay pitch
        </span>
      </div>
    </section>
  );
};

export default StaffDisplay;