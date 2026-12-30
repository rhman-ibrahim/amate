import React from 'react';
import { Sliders, X } from 'lucide-react';
import { CLEF_CONFIGS, ALL_NATURAL_NOTES } from './config';
import { formatNoteLabel } from './helper';

const SettingsModal = ({
  isOpen,
  onClose,
  clef,
  onSelectClef,
  difficulty,
  onSelectDifficulty,
  minNoteId,
  maxNoteId,
  onChangeRange,
  includeAccidentals,
  onToggleAccidentals,
  namingSystem,
  onSelectNamingSystem,
  showKeyLabels,
  onToggleKeyLabels
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden animate-[fadeIn_0.15s_ease-out]"
      >
        {/* Header */}
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-indigo-600" />
            <h2 id="settings-modal-title" className="font-extrabold text-slate-900 text-base">
              Training Configuration
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* 1. Clef Selection */}
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
              Clef Selection
            </label>
            <div className="grid grid-cols-3 gap-2">
              {Object.entries(CLEF_CONFIGS).map(([key, cfg]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => onSelectClef(key)}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition ${
                    clef === key
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {cfg.symbol} {cfg.name.replace(' Clef', '')}
                </button>
              ))}
            </div>
          </div>

          {/* 2. Difficulty Presets */}
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
              Range Difficulty Preset
            </label>
            <div className="grid grid-cols-3 gap-2">
              {['beginner', 'intermediate', 'advanced'].map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => onSelectDifficulty(lvl)}
                  className={`py-2 px-3 rounded-xl text-xs font-bold capitalize border transition ${
                    difficulty === lvl
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          {/* 3. Custom Octave / Note Range */}
          <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80 space-y-2">
            <span className="block text-xs font-bold text-slate-600 uppercase tracking-wider">
              Custom Octave / Note Range
            </span>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  Lowest Note
                </label>
                <select
                  value={minNoteId}
                  onChange={(e) => onChangeRange(e.target.value, maxNoteId)}
                  className="w-full text-xs font-bold bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-800 focus:outline-none focus:border-indigo-500"
                >
                  {ALL_NATURAL_NOTES.map((n) => (
                    <option key={n.id} value={n.id}>
                      {formatNoteLabel(n.letter, '', n.octave, namingSystem)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  Highest Note
                </label>
                <select
                  value={maxNoteId}
                  onChange={(e) => onChangeRange(minNoteId, e.target.value)}
                  className="w-full text-xs font-bold bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-800 focus:outline-none focus:border-indigo-500"
                >
                  {ALL_NATURAL_NOTES.map((n) => (
                    <option key={n.id} value={n.id}>
                      {formatNoteLabel(n.letter, '', n.octave, namingSystem)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* 4. Naming System */}
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
              Note Naming System
            </label>
            <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => onSelectNamingSystem('en')}
                className={`py-2 text-xs font-bold rounded-lg transition ${
                  namingSystem === 'en'
                    ? 'bg-white text-indigo-700 shadow-2xs'
                    : 'text-slate-600'
                }`}
              >
                English (C D E F G A B)
              </button>
              <button
                type="button"
                onClick={() => onSelectNamingSystem('solfege')}
                className={`py-2 text-xs font-bold rounded-lg transition ${
                  namingSystem === 'solfege'
                    ? 'bg-white text-indigo-700 shadow-2xs'
                    : 'text-slate-600'
                }`}
              >
                Solfège (Do Ré Mi Fa Sol La Si)
              </button>
            </div>
          </div>

          {/* 5. Toggles */}
          <div className="space-y-2.5 pt-1">
            <label className="flex items-center justify-between bg-slate-50 px-4 py-3 rounded-2xl border border-slate-200/80 cursor-pointer">
              <span className="text-xs font-bold text-slate-700">
                Include Sharps & Flats (♯ / ♭)
              </span>
              <input
                type="checkbox"
                checked={includeAccidentals}
                onChange={(e) => onToggleAccidentals(e.target.checked)}
                className="w-4 h-4 accent-indigo-600 rounded"
              />
            </label>

            <label className="flex items-center justify-between bg-slate-50 px-4 py-3 rounded-2xl border border-slate-200/80 cursor-pointer">
              <span className="text-xs font-bold text-slate-700">
                Show Note Labels on Piano Keys
              </span>
              <input
                type="checkbox"
                checked={showKeyLabels}
                onChange={(e) => onToggleKeyLabels(e.target.checked)}
                className="w-4 h-4 accent-indigo-600 rounded"
              />
            </label>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

export default SettingsModal;