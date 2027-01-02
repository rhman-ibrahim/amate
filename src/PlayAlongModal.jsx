import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Play, Square, RotateCcw, Volume2, VolumeX, Repeat } from 'lucide-react';
import FeatureModal from './FeatureModal';
import { CLEF_CONFIGS } from './config';
import { buildSongTimeline, formatNoteLabel } from './helper';
import { PLAY_ALONG_SONGS } from './songs';
import { useMetronomeEngine } from './useMetronomeEngine';

const TEMPO_SCALES = [0.6, 0.75, 0.9, 1];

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

  const beatCursorRef = useRef(0);
  const lastTriggeredIndexRef = useRef(-1);
  const synthCtxRef = useRef(null);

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
          engine.start({
            owner: 'playalong',
            bpm: Math.round(song.defaultBpm * tempoScale),
            beatsPerBar: song.beatsPerBar,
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
      setStatusLabel(`Beat ${songBeat + 1} / ${totalBeats}`);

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

  const handlePlay = () => {
    lastTriggeredIndexRef.current = -1;
    engine.start({
      owner: 'playalong',
      bpm: Math.round(song.defaultBpm * tempoScale),
      beatsPerBar: song.beatsPerBar,
      accentFirst: true,
      soundEnabled: true,
      countInBars,
      startAtBeat: beatCursorRef.current
    });
  };

  const handleRestart = () => {
    beatCursorRef.current = 0;
    lastTriggeredIndexRef.current = -1;
    setActiveBeatPos(null);
    setStatusLabel('Ready');
    engine.start({
      owner: 'playalong',
      bpm: Math.round(song.defaultBpm * tempoScale),
      beatsPerBar: song.beatsPerBar,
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
    setActiveBeatPos(null);
    setStatusLabel('Ready');
    onClose();
  }, [engine, onClose]);

  useEffect(() => {
    if (!isOpen) {
      engine.stop('playalong');
      setActiveBeatPos(null);
    }
  }, [isOpen, engine]);

  const activeIndex =
    activeBeatPos === null
      ? -1
      : items.findIndex((n) => activeBeatPos >= n.startBeat && activeBeatPos < n.endBeat);

  const clefMeta = CLEF_CONFIGS[song.clef] || CLEF_CONFIGS.treble;
  const lineSpacing = 14;
  const stepHeight = lineSpacing / 2;
  const topY = 76;
  const startX = 120;
  const beatWidth = 34;
  const svgWidth = Math.max(620, startX + totalBeats * beatWidth + 60);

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

        {/* Score Staff Scroll Container */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-4 overflow-x-auto">
          <svg
            width={svgWidth}
            height={210}
            viewBox={`0 0 ${svgWidth} 210`}
            className="select-none"
          >
            {/* Left barline + 5 staff lines */}
            <line
              x1={70}
              y1={topY}
              x2={70}
              y2={topY + 4 * lineSpacing}
              className="stroke-slate-900 dark:stroke-slate-100"
              strokeWidth="2.2"
            />
            {[0, 1, 2, 3, 4].map((i) => {
              const y = topY + i * lineSpacing;
              return (
                <line
                  key={i}
                  x1={70}
                  y1={y}
                  x2={svgWidth - 24}
                  y2={y}
                  className="stroke-slate-700 dark:stroke-slate-300"
                  strokeWidth="1.5"
                />
              );
            })}
            <text
              x={82}
              y={topY + 54}
              fontSize="82"
              fontFamily="serif"
              className="fill-slate-900 dark:fill-slate-100"
            >
              {clefMeta.symbol}
            </text>

            {/* Measure barlines */}
            {Array.from({ length: Math.ceil(totalBeats / song.beatsPerBar) }).map((_, barIdx) => {
              const bx = startX + barIdx * song.beatsPerBar * beatWidth - 14;
              return (
                <line
                  key={`bar-${barIdx}`}
                  x1={bx}
                  y1={topY}
                  x2={bx}
                  y2={topY + 4 * lineSpacing}
                  className="stroke-slate-400 dark:stroke-slate-600"
                  strokeWidth="1.2"
                />
              );
            })}

            {/* Notes */}
            {items.map((note, idx) => {
              const isActive = idx === activeIndex;
              const noteX = startX + note.startBeat * beatWidth + (note.beats * beatWidth) / 2;
              const stepsFromTop = clefMeta.topLineDiatonic - note.diatonicIndex;
              const noteY = topY + stepsFromTop * stepHeight;
              const middleLine = clefMeta.topLineDiatonic - 4;
              const stemDown = note.diatonicIndex >= middleLine;
              const stemX = stemDown ? noteX - 8 : noteX + 8;
              const stemY2 = stemDown ? noteY + 40 : noteY - 40;
              const colorClass = isActive
                ? 'fill-indigo-600 stroke-indigo-600 dark:fill-indigo-400 dark:stroke-indigo-400'
                : 'fill-slate-900 stroke-slate-900 dark:fill-slate-100 dark:stroke-slate-100';

              return (
                <g key={note.id}>
                  {isActive && (
                    <rect
                      x={startX + note.startBeat * beatWidth - 6}
                      y={topY - 26}
                      width={note.beats * beatWidth - 4}
                      height={lineSpacing * 4 + 54}
                      rx="10"
                      className="fill-indigo-500/12"
                    />
                  )}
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
                      className="fill-slate-500 dark:fill-slate-400"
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
                        ? 'fill-indigo-600 dark:fill-indigo-400'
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

        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {song.sourceNote}
        </p>
      </div>
    </FeatureModal>
  );
};

export default PlayAlongModal;