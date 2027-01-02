import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Play, Square, RotateCcw, Volume2, VolumeX, Repeat } from 'lucide-react';
import FeatureModal from './FeatureModal';
import { CLEF_CONFIGS } from './config';
import { buildSongTimeline, formatNoteLabel } from './helper';
import { PLAY_ALONG_SONGS } from './songs/index.js';
import { useMetronomeEngine } from './useMetronomeEngine';

const TEMPO_SCALES = [0.6, 0.75, 0.9, 1];
const BARS_PER_SYSTEM = 4;

const PlayAlongModal = ({
  isOpen,
  onClose,
  audioEnabled = true,
  namingSystem = 'solfege'
}) => {
  const [selectedSongId, setSelectedSongId] = useState(PLAY_ALONG_SONGS[0].id);
  const [tempoScale, setTempoScale] = useState(1);
  const [countInBars, setCountInBars] = useState(1);
  const [loopSong, setLoopSong] = useState(true);
  const [synthNotes, setSynthNotes] = useState(true);
  const [activeBeatPos, setActiveBeatPos] = useState(null);
  const [statusLabel, setStatusLabel] = useState('Ready');

  const song = useMemo(
    () => PLAY_ALONG_SONGS.find((s) => s.id === selectedSongId) || PLAY_ALONG_SONGS[0],
    [selectedSongId]
  );

  const { items, totalBeats } = useMemo(() => buildSongTimeline(song), [song]);

  const beatsPerBar = song.beatsPerBar || 4;
  const beatsPerSystem = beatsPerBar * BARS_PER_SYSTEM;
  const totalBars = Math.max(1, Math.ceil(totalBeats / beatsPerBar));
  const totalSystems = Math.max(1, Math.ceil(totalBars / BARS_PER_SYSTEM));

  const systems = useMemo(() => {
    return Array.from({ length: totalSystems }, (_, sysIdx) => {
      const startBeat = sysIdx * beatsPerSystem;
      const endBeat = Math.min(totalBeats, startBeat + beatsPerSystem);
      const startBar = sysIdx * BARS_PER_SYSTEM;
      const endBar = Math.min(totalBars, startBar + BARS_PER_SYSTEM);
      const notes = items
        .filter((n) => n.startBeat >= startBeat && n.startBeat < endBeat)
        .map((n) => ({
          ...n,
          relStartBeat: n.startBeat - startBeat
        }));

      return {
        sysIdx,
        startBeat,
        endBeat,
        startBar,
        barCount: endBar - startBar,
        notes
      };
    });
  }, [items, totalBeats, totalBars, totalSystems, beatsPerSystem]);

  const beatCursorRef = useRef(0);
  const lastTriggeredIndexRef = useRef(-1);
  const synthCtxRef = useRef(null);
  const systemRefs = useRef([]);
  const lastScrolledSystemRef = useRef(-1);

  const playNoteTone = useCallback(
    (midi, durationSec = 0.45) => {
      if (!audioEnabled || !synthNotes) return;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!synthCtxRef.current && AudioCtx) {
          synthCtxRef.current = new AudioCtx();
        }
        const ctx = synthCtxRef.current;
        if (!ctx) return;
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});

        const now = ctx.currentTime;
        const freq = 440 * Math.pow(2, (midi - 69) / 12);
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.16, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + Math.max(0.15, durationSec));
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + Math.max(0.16, durationSec + 0.02));
      } catch {
        // Ignore Web Audio errors
      }
    },
    [audioEnabled, synthNotes]
  );

  const engine = useMetronomeEngine({
    audioEnabled,
    onBeat: ({ songBeat, isCountIn }) => {
      if (isCountIn) {
        setActiveBeatPos(null);
        setStatusLabel(`Count-in (${Math.abs(songBeat)})`);
        return;
      }

      if (songBeat >= totalBeats) {
        if (loopSong) {
          beatCursorRef.current = 0;
          lastTriggeredIndexRef.current = -1;
          lastScrolledSystemRef.current = -1;
          engine.start({
            owner: 'playalong',
            bpm: Math.round(song.defaultBpm * tempoScale),
            beatsPerBar,
            accentFirst: true,
            soundEnabled: true,
            countInBars: 0,
            startAtBeat: 0
          });
        } else {
          engine.stop('playalong');
          setActiveBeatPos(null);
          setStatusLabel('Finished');
        }
        return;
      }

      beatCursorRef.current = songBeat;
      setActiveBeatPos(songBeat);
      const currentBar = Math.floor(songBeat / beatsPerBar) + 1;
      setStatusLabel(`Bar ${currentBar}/${totalBars}`);

      const currentIdx = items.findIndex(
        (n) => songBeat >= n.startBeat && songBeat < n.endBeat
      );
      if (currentIdx !== -1 && currentIdx !== lastTriggeredIndexRef.current) {
        lastTriggeredIndexRef.current = currentIdx;
        const note = items[currentIdx];
        const secPerBeat = 60 / Math.max(30, song.defaultBpm * tempoScale);
        playNoteTone(note.midi, note.beats * secPerBeat * 0.85);
      }
    }
  });

  const activeIndex =
    activeBeatPos === null
      ? -1
      : items.findIndex((n) => activeBeatPos >= n.startBeat && activeBeatPos < n.endBeat);

  const activeSystemIndex =
    activeBeatPos === null ? -1 : Math.floor(activeBeatPos / beatsPerSystem);

  useEffect(() => {
    if (!engine.isPlaying || activeSystemIndex < 0) return;
    if (lastScrolledSystemRef.current === activeSystemIndex) return;
    lastScrolledSystemRef.current = activeSystemIndex;
    systemRefs.current[activeSystemIndex]?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest'
    });
  }, [engine.isPlaying, activeSystemIndex]);

  const handlePlay = () => {
    lastTriggeredIndexRef.current = -1;
    lastScrolledSystemRef.current = -1;
    engine.start({
      owner: 'playalong',
      bpm: Math.round(song.defaultBpm * tempoScale),
      beatsPerBar,
      accentFirst: true,
      soundEnabled: true,
      countInBars,
      startAtBeat: beatCursorRef.current
    });
  };

  const handleJumpToBar = (barIdx) => {
    const targetBeat = barIdx * beatsPerBar;
    beatCursorRef.current = targetBeat;
    lastTriggeredIndexRef.current = -1;
    lastScrolledSystemRef.current = -1;
    setActiveBeatPos(targetBeat);
    setStatusLabel(`Bar ${barIdx + 1}/${totalBars}`);

    if (engine.isPlaying) {
      engine.start({
        owner: 'playalong',
        bpm: Math.round(song.defaultBpm * tempoScale),
        beatsPerBar,
        accentFirst: true,
        soundEnabled: true,
        countInBars: 0,
        startAtBeat: targetBeat
      });
    }
  };

  const handleRestart = () => {
    beatCursorRef.current = 0;
    lastTriggeredIndexRef.current = -1;
    lastScrolledSystemRef.current = -1;
    setActiveBeatPos(null);
    setStatusLabel('Ready');
    engine.start({
      owner: 'playalong',
      bpm: Math.round(song.defaultBpm * tempoScale),
      beatsPerBar,
      accentFirst: true,
      soundEnabled: true,
      countInBars,
      startAtBeat: 0
    });
  };

  const handleClose = useCallback(() => {
    engine.stop('playalong');
    beatCursorRef.current = 0;
    lastTriggeredIndexRef.current = -1;
    lastScrolledSystemRef.current = -1;
    setActiveBeatPos(null);
    setStatusLabel('Ready');
    onClose();
  }, [engine, onClose]);

  useEffect(() => {
    if (!isOpen) {
      engine.stop('playalong');
      setActiveBeatPos(null);
      lastScrolledSystemRef.current = -1;
    }
  }, [isOpen, engine]);

  const clefMeta = CLEF_CONFIGS[song.clef] || CLEF_CONFIGS.treble;
  const lineSpacing = 14;
  const stepHeight = lineSpacing / 2;
  const topY = 54;
  const startX = 116;
  const beatWidth = 42;

  return (
    <FeatureModal
      isOpen={isOpen}
      onClose={handleClose}
      title="Play-Along Studio"
      subtitle={`${song.title} • ${song.book}`}
      maxWidth="max-w-5xl"
    >
      <div className="space-y-4">
        {/* Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedSongId}
              onChange={(e) => {
                engine.stop('playalong');
                beatCursorRef.current = 0;
                lastScrolledSystemRef.current = -1;
                setActiveBeatPos(null);
                setSelectedSongId(e.target.value);
              }}
              className="text-xs font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-800 dark:text-slate-100"
            >
              {PLAY_ALONG_SONGS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>

            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl gap-1">
              {TEMPO_SCALES.map((scale) => (
                <button
                  key={scale}
                  type="button"
                  onClick={() => {
                    setTempoScale(scale);
                    engine.updateConfig({ bpm: Math.round(song.defaultBpm * scale) });
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                    tempoScale === scale
                      ? 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {Math.round(scale * 100)}%
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setCountInBars((c) => (c === 0 ? 1 : 0))}
              className={`px-3 py-2 rounded-xl text-xs font-bold border transition ${
                countInBars > 0
                  ? 'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700'
              }`}
            >
              Count-in: {countInBars ? '1 bar' : 'Off'}
            </button>

            <button
              type="button"
              onClick={() => setLoopSong((l) => !l)}
              className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold border transition ${
                loopSong
                  ? 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700'
              }`}
            >
              <Repeat className="w-3.5 h-3.5" />
              <span>Loop</span>
            </button>

            <button
              type="button"
              onClick={() => setSynthNotes((s) => !s)}
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
              title={synthNotes ? 'Mute guide notes' : 'Unmute guide notes'}
            >
              {synthNotes && audioEnabled ? (
                <Volume2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-400" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400 px-2">
              {Math.round(song.defaultBpm * tempoScale)} BPM • {statusLabel}
            </span>
            {!engine.isPlaying ? (
              <button
                type="button"
                onClick={handlePlay}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Play</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => engine.stop('playalong')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Stop</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleRestart}
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
              title="Restart from bar 1"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Bar Jump Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1 shrink-0">
            Bars
          </span>
          {Array.from({ length: totalBars }, (_, barIdx) => {
            const currentBarIdx =
              activeBeatPos === null ? -1 : Math.floor(activeBeatPos / beatsPerBar);
            const isCurrent = barIdx === currentBarIdx;
            return (
              <button
                key={barIdx}
                type="button"
                onClick={() => handleJumpToBar(barIdx)}
                className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold shrink-0 transition ${
                  isCurrent
                    ? 'bg-amber-500 text-white'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-indigo-400'
                }`}
              >
                {barIdx + 1}
              </button>
            );
          })}
        </div>

        {/* Stacked Systems */}
        <div className="max-h-[58vh] overflow-y-auto space-y-3 pr-1">
          {systems.map((sys) => {
            const systemBeats = sys.barCount * beatsPerBar;
            const svgWidth = Math.max(640, startX + systemBeats * beatWidth + 32);
            const isActiveSystem = sys.sysIdx === activeSystemIndex;

            return (
              <div
                key={sys.sysIdx}
                ref={(el) => {
                  systemRefs.current[sys.sysIdx] = el;
                }}
                className={`bg-white dark:bg-slate-900 rounded-3xl border p-3 overflow-x-auto transition-colors ${
                  isActiveSystem
                    ? 'border-amber-400/80 dark:border-amber-500/70'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <svg
                  width={svgWidth}
                  height={176}
                  viewBox={`0 0 ${svgWidth} 176`}
                  className="select-none"
                >
                  {/* System bar number */}
                  <text
                    x={24}
                    y={24}
                    fontSize="11"
                    fontWeight="700"
                    className="fill-slate-400 dark:fill-slate-500"
                  >
                    m.{sys.startBar + 1}
                  </text>

                  {/* Left barline + 5 staff lines */}
                  <line
                    x1={62}
                    y1={topY}
                    x2={62}
                    y2={topY + 4 * lineSpacing}
                    className="stroke-slate-900 dark:stroke-slate-100"
                    strokeWidth="2.2"
                  />
                  {[0, 1, 2, 3, 4].map((i) => {
                    const y = topY + i * lineSpacing;
                    return (
                      <line
                        key={i}
                        x1={62}
                        y1={y}
                        x2={svgWidth - 20}
                        y2={y}
                        className="stroke-slate-700 dark:stroke-slate-300"
                        strokeWidth="1.5"
                      />
                    );
                  })}
                  <text
                    x={72}
                    y={topY + 54}
                    fontSize="78"
                    fontFamily="serif"
                    className="fill-slate-900 dark:fill-slate-100"
                  >
                    {clefMeta.symbol}
                  </text>

                  {/* Measure barlines inside system */}
                  {Array.from({ length: sys.barCount + 1 }, (_, bIdx) => {
                    const bx =
                      bIdx === sys.barCount
                        ? svgWidth - 20
                        : startX + bIdx * beatsPerBar * beatWidth - 16;
                    return (
                      <line
                        key={`bar-${sys.sysIdx}-${bIdx}`}
                        x1={bx}
                        y1={topY}
                        x2={bx}
                        y2={topY + 4 * lineSpacing}
                        className="stroke-slate-400 dark:stroke-slate-600"
                        strokeWidth={bIdx === sys.barCount ? '2' : '1.2'}
                      />
                    );
                  })}

                  {/* Notes (color-only active state) */}
                  {sys.notes.map((note) => {
                    const isActive = note.index === activeIndex;
                    const noteX =
                      startX + note.relStartBeat * beatWidth + (note.beats * beatWidth) / 2;
                    const stepsFromTop = clefMeta.topLineDiatonic - note.diatonicIndex;
                    const noteY = topY + stepsFromTop * stepHeight;
                    const middleLine = clefMeta.topLineDiatonic - 4;
                    const stemDown = note.diatonicIndex >= middleLine;
                    const stemX = stemDown ? noteX - 8 : noteX + 8;
                    const stemY2 = stemDown ? noteY + 38 : noteY - 38;
                    const colorClass = isActive
                      ? 'fill-amber-500 stroke-amber-500 dark:fill-amber-400 dark:stroke-amber-400'
                      : 'fill-slate-900 stroke-slate-900 dark:fill-slate-100 dark:stroke-slate-100';

                    return (
                      <g key={note.id} className="transition-colors duration-150">
                        <line
                          x1={stemX}
                          y1={noteY}
                          x2={stemX}
                          y2={stemY2}
                          className={colorClass}
                          strokeWidth="2"
                        />
                        <ellipse
                          cx={noteX}
                          cy={noteY}
                          rx="9"
                          ry="6.5"
                          transform={`rotate(-16 ${noteX} ${noteY})`}
                          className={colorClass}
                        />
                        {note.bowing && (
                          <text
                            x={noteX}
                            y={topY - 12}
                            textAnchor="middle"
                            fontSize="11"
                            fontWeight="700"
                            className={
                              isActive
                                ? 'fill-amber-500 dark:fill-amber-400'
                                : 'fill-slate-500 dark:fill-slate-400'
                            }
                          >
                            {note.bowing === 'D' ? '∏' : 'V'}
                          </text>
                        )}
                        <text
                          x={noteX}
                          y={topY + 4 * lineSpacing + 24}
                          textAnchor="middle"
                          fontSize="11"
                          fontWeight="700"
                          className={
                            isActive
                              ? 'fill-amber-500 dark:fill-amber-400'
                              : 'fill-slate-400 dark:fill-slate-500'
                          }
                        >
                          {formatNoteLabel(note.letter, note.accidental, '', namingSystem)}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            );
          })}
        </div>

        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {song.sourceNote}
        </p>
      </div>
    </FeatureModal>
  );
};

export default PlayAlongModal;