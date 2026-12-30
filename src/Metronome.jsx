import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Square, Minus, Plus, Volume2, VolumeX, Timer, X } from 'lucide-react';

const TIME_SIGNATURES = [
  { label: '2/4', beats: 2 },
  { label: '3/4', beats: 3 },
  { label: '4/4', beats: 4 },
  { label: '6/8', beats: 6 }
];

const MetronomeModal = ({ isOpen, onClose, audioEnabled = true }) => {
  const [bpm, setBpm] = useState(80);
  const [beatsPerBar, setBeatsPerBar] = useState(4);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentBeat, setCurrentBeat] = useState(0);
  const [accentFirst, setAccentFirst] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const audioCtxRef = useRef(null);
  const nextNoteTimeRef = useRef(0);
  const beatRef = useRef(0);
  const timerIdRef = useRef(null);
  const visualTimersRef = useRef([]);

  const bpmRef = useRef(bpm);
  const beatsRef = useRef(beatsPerBar);
  const accentRef = useRef(accentFirst);
  const soundRef = useRef(soundEnabled && audioEnabled);

  useEffect(() => { bpmRef.current = bpm; }, [bpm]);
  useEffect(() => { beatsRef.current = beatsPerBar; }, [beatsPerBar]);
  useEffect(() => { accentRef.current = accentFirst; }, [accentFirst]);
  useEffect(() => { soundRef.current = soundEnabled && audioEnabled; }, [soundEnabled, audioEnabled]);

  const scheduleClick = useCallback((beatIndex, time) => {
    if (soundRef.current) {
      const ctx = audioCtxRef.current;
      if (ctx) {
        const isDownbeat = accentRef.current && beatIndex === 0;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(isDownbeat ? 1100 : 720, time);

        gain.gain.setValueAtTime(0.001, time);
        gain.gain.linearRampToValueAtTime(isDownbeat ? 0.28 : 0.16, time + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0008, time + 0.075);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(time);
        osc.stop(time + 0.085);
      }
    }

    const delayMs = Math.max(0, (time - (audioCtxRef.current?.currentTime ?? 0)) * 1000);
    const id = setTimeout(() => setCurrentBeat(beatIndex), delayMs);
    visualTimersRef.current.push(id);
  }, []);

  useEffect(() => {
    if (!isPlaying) {
      if (timerIdRef.current) clearInterval(timerIdRef.current);
      visualTimersRef.current.forEach(clearTimeout);
      visualTimersRef.current = [];
      setCurrentBeat(0);
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!audioCtxRef.current && AudioCtx) {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx && ctx.state === 'suspended') ctx.resume();

    beatRef.current = 0;
    nextNoteTimeRef.current = (ctx ? ctx.currentTime : 0) + 0.05;

    timerIdRef.current = setInterval(() => {
      const currentTime = ctx ? ctx.currentTime : 0;
      const secondsPerBeat = 60 / bpmRef.current;

      while (nextNoteTimeRef.current < currentTime + 0.12) {
        const beat = beatRef.current % beatsRef.current;
        scheduleClick(beat, nextNoteTimeRef.current);
        nextNoteTimeRef.current += secondsPerBeat;
        beatRef.current += 1;
      }
    }, 25);

    return () => {
      clearInterval(timerIdRef.current);
      visualTimersRef.current.forEach(clearTimeout);
      visualTimersRef.current = [];
    };
  }, [isPlaying, scheduleClick]);

  useEffect(() => {
    if (!isOpen) {
      setIsPlaying(false);
    }
  }, [isOpen]);

  const handleClose = useCallback(() => {
    setIsPlaying(false);
    onClose();
  }, [onClose]);

  if (!isOpen) return null;

  const adjustBpm = (delta) => setBpm((prev) => Math.min(240, Math.max(30, prev + delta)));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-slate-950/75 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="metronome-modal-title"
        className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-md overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Timer className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h2 id="metronome-modal-title" className="font-extrabold text-slate-900 dark:text-slate-100 text-base">
              Metronome
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 dark:hover:text-slate-200 dark:hover:bg-slate-700 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {/* BPM Controls */}
          <div className="flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800/70 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-700">
            <button
              type="button"
              onClick={() => adjustBpm(-1)}
              className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
              aria-label="Decrease BPM"
            >
              <Minus className="w-4 h-4" />
            </button>
            <div className="text-center">
              <div className="font-mono font-extrabold text-3xl text-slate-900 dark:text-slate-100 leading-none">
                {bpm}
              </div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-1">
                BPM
              </div>
            </div>
            <button
              type="button"
              onClick={() => adjustBpm(1)}
              className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
              aria-label="Increase BPM"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <input
            type="range"
            min="30"
            max="240"
            value={bpm}
            onChange={(e) => setBpm(Number(e.target.value))}
            aria-label="Tempo slider"
            className="w-full accent-indigo-600 cursor-pointer"
          />

          {/* Beat Dots */}
          <div className="flex items-center justify-center gap-3 py-1" aria-label="Beat indicator">
            {Array.from({ length: beatsPerBar }).map((_, idx) => {
              const active = isPlaying && currentBeat === idx;
              const isDown = idx === 0 && accentFirst;
              return (
                <span
                  key={idx}
                  className={`w-4 h-4 rounded-full transition-transform duration-75 ${
                    active
                      ? isDown
                        ? 'bg-indigo-500 scale-125'
                        : 'bg-emerald-400 scale-125'
                      : isDown
                      ? 'bg-indigo-200 dark:bg-indigo-900'
                      : 'bg-slate-200 dark:bg-slate-700'
                  }`}
                />
              );
            })}
          </div>

          {/* Time Signature */}
          <div>
            <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              Time Signature
            </label>
            <div className="grid grid-cols-4 gap-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
              {TIME_SIGNATURES.map((sig) => (
                <button
                  key={sig.label}
                  type="button"
                  onClick={() => setBeatsPerBar(sig.beats)}
                  className={`py-2 rounded-lg text-xs font-bold transition ${
                    beatsPerBar === sig.beats
                      ? 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {sig.label}
                </button>
              ))}
            </div>
          </div>

          {/* Accent & Click Toggles */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAccentFirst((a) => !a)}
              className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold border transition ${
                accentFirst
                  ? 'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
              }`}
            >
              1st Accent: {accentFirst ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition"
              title={soundEnabled ? 'Mute Click' : 'Unmute Click'}
            >
              {soundEnabled && audioEnabled ? (
                <Volume2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-400 dark:text-slate-500" />
              )}
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className={`inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold text-white shadow-xs transition active:scale-95 ${
              isPlaying ? 'bg-rose-600 hover:bg-rose-700' : 'bg-indigo-600 hover:bg-indigo-700'
            }`}
          >
            {isPlaying ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Stop</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Start</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default MetronomeModal;