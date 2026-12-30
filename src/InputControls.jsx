import { NATURAL_LETTERS } from './config';
import { formatNoteLabel } from './helper';

const CHROMATIC_PAIRS = [
  { letter: 'C', acc: '#', altLetter: 'D', altAcc: 'b' },
  { letter: 'D', acc: '#', altLetter: 'E', altAcc: 'b' },
  { letter: 'F', acc: '#', altLetter: 'G', altAcc: 'b' },
  { letter: 'G', acc: '#', altLetter: 'A', altAcc: 'b' },
  { letter: 'A', acc: '#', altLetter: 'B', altAcc: 'b' }
];

const InputControls = (
    {
        namingSystem,
        includeAccidentals,
        disabled,
        onAnswer
    }
) => {

  return (
<section
      className={`bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs transition-opacity ${
        disabled ? 'opacity-60 pointer-events-none' : ''
      }`}
    >
        {/* Note Name Buttons View */}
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
                  className="py-2.5 px-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 dark:bg-slate-700 dark:hover:bg-slate-600 text-white font-bold text-xs transition shadow-xs active:scale-95 flex flex-col items-center leading-tight"
                >
                  <span>{formatNoteLabel(pair.letter, '#', '', namingSystem)}</span>
                  <span className="text-[10px] text-slate-400 dark:text-slate-300 font-medium">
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
                className="py-4 px-2 rounded-2xl bg-slate-50 hover:bg-indigo-50 active:bg-indigo-100 dark:bg-slate-800 dark:hover:bg-indigo-950/60 dark:active:bg-indigo-900/60 border-2 border-slate-200 hover:border-indigo-400 dark:border-slate-700 dark:hover:border-indigo-500 text-slate-800 hover:text-indigo-700 dark:text-slate-100 dark:hover:text-indigo-300 font-extrabold text-sm sm:text-base transition shadow-2xs active:scale-95"
              >
                {formatNoteLabel(letter, '', '', namingSystem)}
              </button>
            ))}
          </div>
        </div>
    </section>
  );
};

export default InputControls;