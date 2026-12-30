import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Square, Minus, Plus, Volume2, VolumeX } from 'lucide-react';

const TIME_SIGNATURES = [
  { label: '2/4', beats: 2 },
  { label: '3/4', beats: 3 },
  { label: '4/4', beats: 4 },
  { label: '6/8', beats: 6 }
];

const Metronome = ({ audioEnabled = true }) => {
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

  useEffect(() => {
    bpmRef.current = bpm;
  }, [bpm]);

  useEffect(() => {
    beatsRef.current = beatsPerBar;
  }, [beatsPerBar]);

  useEffect(() => {
    accentRef.current = accentFirst;
  }, [accentFirst]);

  useEffect(() => {
    soundRef.current = soundEnabled && audioEnabled;
  }, [soundEnabled, audioEnabled]);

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
    const id = setTimeout(() => {
      setCurrentBeat(beatIndex);
    }, delayMs);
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
    if (ctx && ctx.state === 'suspended') {
      ctx.resume();
    }

    beatRef.current = 0;
    nextNoteTimeRef.current = (ctx ? ctx.currentTime : 0) + 0.05;

    const lookaheadMs = 25;
    const scheduleAheadSec = 0.12;

    timerIdRef.current = setInterval(() => {
      const currentTime = ctx ? ctx.currentTime : 0;
      const secondsPerBeat = 60 / bpmRef.current;

      while (nextNoteTimeRef.current < currentTime + scheduleAheadSec) {
        const beat = beatRef.current % beatsRef.current;
        scheduleClick(beat, nextNoteTimeRef.current);
        nextNoteTimeRef.current += secondsPerBeat;
        beatRef.current += 1;
      }
    }, lookaheadMs);

    return () => {
      clearInterval(timerIdRef.current);
      visualTimersRef.current.forEach(clearTimeout);
      visualTimersRef.current = [];
    };
  }, [isPlaying, scheduleClick]);

  const adjustBpm = (delta) => {
    setBpm((prev) => Math.min(240, Math.max(30, prev + delta)));
  };

  return (
    <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs transition-colors">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Start / Stop + BPM Readout */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white shadow-xs transition active:scale-95 ${
              isPlaying
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-indigo-600 hover:bg-indigo-700'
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

          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 rounded-xl p-1 border border-slate-200/70 dark:border-slate-700">
            <button
              type="button"
              onClick={() => adjustBpm(-1)}
              className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-900 text-slate-700 dark:text-slate-200 transition"
              aria-label="Decrease BPM"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <div className="px-2 text-center min-w-[72px]">
              <span className="font-mono font-extrabold text-sm text-slate-900 dark:text-slate-100">
                {bpm}
              </span>
              <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 ml-1">
                BPM
              </span>
            </div>
            <button
              type="button"
              onClick={() => adjustBpm(1)}
              className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-900 text-slate-700 dark:text-slate-200 transition"
              aria-label="Increase BPM"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <input
            type="range"
            min="30"
            max="240"
            value={bpm}
            onChange={(e) => setBpm(Number(e.target.value))}
            aria-label="Tempo slider"
            className="hidden sm:block w-28 accent-indigo-600 cursor-pointer"
          />
        </div>

        {/* Beat Dots + Meter + Accent/Click Toggles */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5" aria-label="Beat indicator">
            {Array.from({ length: beatsPerBar }).map((_, idx) => {
              const active = isPlaying && currentBeat === idx;
              const isDown = idx === 0 && accentFirst;
              return (
                <span
                  key={idx}
                  className={`w-3 h-3 rounded-full transition-transform duration-75 ${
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

          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 border border-slate-200/70 dark:border-slate-700">
            {TIME_SIGNATURES.map((sig) => (
              <button
                key={sig.label}
                type="button"
                onClick={() => setBeatsPerBar(sig.beats)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                  beatsPerBar === sig.beats
                    ? 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {sig.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setAccentFirst((a) => !a)}
            className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition ${
              accentFirst
                ? 'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
            }`}
            title="Accent beat 1"
          >
            1st Accent
          </button>

          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition"
            title={soundEnabled ? 'Mute Metronome Click' : 'Unmute Metronome Click'}
          >
            {soundEnabled && audioEnabled ? (
              <Volume2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400 dark:text-slate-500" />
            )}
          </button>
        </div>
      </div>
    </section>
  );
};

export default Metronome;