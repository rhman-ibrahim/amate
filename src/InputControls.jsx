import React, { useMemo } from 'react';
import { Keyboard } from 'lucide-react';
import { NATURAL_LETTERS } from './config';
import { formatNoteLabel, buildKeyboardLayout } from './helper';

const CHROMATIC_PAIRS = [
  { letter: 'C', acc: '#', altLetter: 'D', altAcc: 'b' },
  { letter: 'D', acc: '#', altLetter: 'E', altAcc: 'b' },
  { letter: 'F', acc: '#', altLetter: 'G', altAcc: 'b' },
  { letter: 'G', acc: '#', altLetter: 'A', altAcc: 'b' },
  { letter: 'A', acc: '#', altLetter: 'B', altAcc: 'b' }
];

const InputControls = ({
  inputMode,
  onSetInputMode,
  namingSystem,
  showKeyLabels,
  includeAccidentals,
  highlightedKey,
  disabled,
  midiStatus,
  onAnswer
}) => {
  const { whiteKeys, blackKeys } = useMemo(() => buildKeyboardLayout(), []);
  const totalWhites = whiteKeys.length;
  const whiteWidthPct = 100 / totalWhites;

  return (
    <section
      className={`bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 shadow-xs transition-opacity ${
        disabled ? 'opacity-60 pointer-events-none' : ''
      }`}
    >
      {/* Top Input Mode Switcher & MIDI Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3 px-1">
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200/60">
            <button
              type="button"
              onClick={() => onSetInputMode('piano')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                inputMode === 'piano'
                  ? 'bg-white text-indigo-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              3-Octave Piano
            </button>
            <button
              type="button"
              onClick={() => onSetInputMode('buttons')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                inputMode === 'buttons'
                  ? 'bg-white text-indigo-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Note Buttons ({namingSystem === 'solfege' ? 'Do–Si' : 'C–B'})
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-400">
          <Keyboard className="w-3.5 h-3.5" />
          <span>{midiStatus.connected ? midiStatus.label : 'C3 – B5 Range'}</span>
        </div>
      </div>

      {/* Piano Keyboard View */}
      {inputMode === 'piano' ? (
        <div className="overflow-x-auto pb-1.5">
          <div className="relative h-40 sm:h-44 min-w-[680px] w-full select-none flex rounded-b-xl overflow-hidden border border-slate-300 bg-slate-200 p-0.5 gap-0.5">
            {whiteKeys.map((wk) => {
              const isHighlighted = highlightedKey?.midi === wk.midi;
              const highlightBg =
                isHighlighted && highlightedKey.status === 'correct'
                  ? '!bg-emerald-400'
                  : isHighlighted && highlightedKey.status === 'error'
                  ? '!bg-rose-400'
                  : 'bg-white hover:bg-slate-50';

              const label = showKeyLabels
                ? formatNoteLabel(
                    wk.letter,
                    '',
                    wk.letter === 'C' ? wk.octave : '',
                    namingSystem
                  )
                : wk.midi === 60
                ? formatNoteLabel('C', '', 4, namingSystem)
                : '';

              return (
                <button
                  key={wk.midi}
                  type="button"
                  disabled={disabled}
                  onClick={() => onAnswer({ midi: wk.midi, source: 'piano' })}
                  className={`relative flex-1 h-full ${highlightBg} rounded-b-lg flex flex-col justify-end items-center pb-2.5 cursor-pointer transition-colors shadow-[inset_0_-4px_0_#cbd5e1] active:translate-y-0.5 focus:outline-none`}
                >
                  <span
                    className={`text-[11px] font-bold pointer-events-none ${
                      wk.midi === 60
                        ? 'text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded'
                        : 'text-slate-400'
                    }`}
                  >
                    {label}
                  </span>
                </button>
              );
            })}

            {blackKeys.map((bk) => {
              const leftPct = (bk.afterWhiteIdx + 0.68) * whiteWidthPct;
              const widthPct = whiteWidthPct * 0.64;
              const isHighlighted = highlightedKey?.midi === bk.midi;
              const highlightBg =
                isHighlighted && highlightedKey.status === 'correct'
                  ? '!bg-emerald-500'
                  : isHighlighted && highlightedKey.status === 'error'
                  ? '!bg-rose-500'
                  : 'bg-slate-900 hover:bg-slate-800';

              const label = showKeyLabels
                ? formatNoteLabel(bk.sharpLetter, '#', '', namingSystem)
                : '';

              return (
                <button
                  key={bk.midi}
                  type="button"
                  disabled={disabled}
                  onClick={(e) => {
                    e.stopPropagation();
                    onAnswer({ midi: bk.midi, source: 'piano' });
                  }}
                  style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                  className={`absolute top-0 h-[58%] ${highlightBg} rounded-b-md z-10 flex flex-col justify-end items-center pb-2 cursor-pointer transition-colors shadow-[inset_0_-4px_0_#020617,0_3px_6px_rgba(0,0,0,0.35)] active:translate-y-0.5 focus:outline-none`}
                >
                  <span className="text-[9px] font-semibold text-slate-300 pointer-events-none">
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        /* Note Name Buttons View */
        <div className="space-y-3 py-1">
          {includeAccidentals && (
            <div className="grid grid-cols-5 gap-2 max-w-md mx-auto">
              {CHROMATIC_PAIRS.map((pair) => (
                <button
                  key={pair.letter}
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    onAnswer({ letter: pair.letter, accidental: '#', source: 'button' })
                  }
                  className="py-2.5 px-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition shadow-xs active:scale-95 flex flex-col items-center leading-tight"
                >
                  <span>{formatNoteLabel(pair.letter, '#', '', namingSystem)}</span>
                  <span className="text-[10px] text-slate-400 font-medium">
                    {formatNoteLabel(pair.altLetter, 'b', '', namingSystem)}
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-7 gap-2">
            {NATURAL_LETTERS.map((letter) => (
              <button
                key={letter}
                type="button"
                disabled={disabled}
                onClick={() =>
                  onAnswer({ letter, accidental: '', source: 'button' })
                }
                className="py-4 px-2 rounded-2xl bg-slate-50 hover:bg-indigo-50 active:bg-indigo-100 border-2 border-slate-200 hover:border-indigo-400 text-slate-800 hover:text-indigo-700 font-extrabold text-sm sm:text-base transition shadow-2xs active:scale-95"
              >
                {formatNoteLabel(letter, '', '', namingSystem)}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};

export default InputControls;