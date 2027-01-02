import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Music,
  Timer,
  BarChart3,
  Sliders,
  ArrowUpRight,
  PlayCircle
} from 'lucide-react';
import { CLEF_CONFIGS, NATURAL_LETTERS, SPRINT_DURATION, MODES } from './config';
import { buildActivePool, pickNextNote, evaluateAnswer, computeAccuracy, formatNoteLabel } from './helper';
import { PLAY_ALONG_SONGS } from './songs/index.js';
import FeatureModal from './FeatureModal';
import MetronomeModal from './Metronome';
import PlayAlongModal from './PlayAlongModal';
import StaffDisplay from './StaffDisplay';
import InputControls from './InputControls';
import StatsDashboard from './StatsDashboard';
import SettingsModal from './SettingsModal';
import NavBar from './NavBar';

export default function App() {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem('theme');
      if (saved === 'dark' || saved === 'light') return saved;
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem('theme', theme);
    } catch {}
  }, [theme]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  // Single modal controller: 'studio' | 'play-along' | 'metronome' | 'stats' | 'settings' | null
  const [activeModal, setActiveModal] = useState(null);

  // Configuration State
  const [clef, setClef] = useState('treble');
  const [mode, setMode] = useState('untimed');
  const [difficulty, setDifficulty] = useState('beginner');
  const [minNoteId, setMinNoteId] = useState('G3');
  const [maxNoteId, setMaxNoteId] = useState('A5');
  const [includeAccidentals, setIncludeAccidentals] = useState(false);
  const [namingSystem, setNamingSystem] = useState('solfege');
  const [audioEnabled, setAudioEnabled] = useState(true);

  // Active Note & Feedback State
  const [currentNote, setCurrentNote] = useState(null);
  const [mistakeOnCurrent, setMistakeOnCurrent] = useState(false);
  const [feedback, setFeedback] = useState({
    type: 'neutral',
    message: 'Identify the note on the staff'
  });

  const [shakeTrigger, setShakeTrigger] = useState(0);

  // Sprint Timer State
  const [sprintStatus, setSprintStatus] = useState('IDLE');
  const [sprintRemaining, setSprintRemaining] = useState(SPRINT_DURATION);
  const [sprintSummary, setSprintSummary] = useState({
    correct: 0,
    accuracy: 100,
    npm: 0,
    bestStreak: 0
  });

  // Telemetry State
  const [stats, setStats] = useState({
    correct: 0,
    attempts: 0,
    streak: 0,
    bestStreak: 0,
    sessionStartTime: Date.now(),
    noteHistory: {}
  });
  const [npm, setNpm] = useState(0);

  const audioCtxRef = useRef(null);

  // Active Note Pool
  const activePool = useMemo(
    () => buildActivePool(minNoteId, maxNoteId, includeAccidentals),
    [minNoteId, maxNoteId, includeAccidentals]
  );

  // Web Audio Synthesizer
  const playReferencePitch = useCallback(
    (midi, isError = false) => {
      if (!audioEnabled) return;
      try {
        if (!audioCtxRef.current) {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (AudioCtx) audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (!ctx) return;
        if (ctx.state === 'suspended') ctx.resume();

        const now = ctx.currentTime;
        const freq = 440 * Math.pow(2, (midi - 69) / 12);

        if (isError) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(140, now);
          osc.frequency.exponentialRampToValueAtTime(75, now + 0.18);
          gain.gain.setValueAtTime(0.16, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.22);
          return;
        }

        const masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(0.001, now);
        masterGain.gain.linearRampToValueAtTime(0.26, now + 0.015);
        masterGain.gain.exponentialRampToValueAtTime(0.0008, now + 1.05);
        masterGain.connect(ctx.destination);

        [
          { ratio: 1, type: 'triangle', weight: 0.7 },
          { ratio: 2, type: 'sine', weight: 0.22 },
          { ratio: 3, type: 'sine', weight: 0.08 }
        ].forEach((h) => {
          const osc = ctx.createOscillator();
          const hGain = ctx.createGain();
          osc.type = h.type;
          osc.frequency.setValueAtTime(freq * h.ratio, now);
          hGain.gain.setValueAtTime(h.weight, now);
          osc.connect(hGain);
          hGain.connect(masterGain);
          osc.start(now);
          osc.stop(now + 1.1);
        });
      } catch {
        // Ignore audio errors
      }
    },
    [audioEnabled]
  );

  // Pick Next Note
  const selectNextNote = useCallback(
    (
      overridePool = activePool,
      overrideMode = mode,
      overrideClef = clef,
      history = stats.noteHistory,
      prevNote = currentNote
    ) => {
      const chosen = pickNextNote(
        overridePool,
        overrideMode,
        overrideClef,
        history,
        prevNote
      );
      if (!chosen) return;
      setCurrentNote(chosen);
      setMistakeOnCurrent(false);
    },
    [activePool, mode, clef, stats.noteHistory, currentNote]
  );

  // Initialize first note
  useEffect(() => {
    selectNextNote(activePool, mode, clef, stats.noteHistory, null);
  }, [activePool, clef]);

  // Sprint Timer Effect
  useEffect(() => {
    if (mode !== 'sprint' || sprintStatus !== 'RUNNING') return;

    const timerId = setInterval(() => {
      setSprintRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timerId);
          setSprintStatus('FINISHED');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timerId);
  }, [mode, sprintStatus]);

  // Sprint Summary Snapshot
  useEffect(() => {
    if (sprintStatus === 'FINISHED') {
      setSprintSummary({
        correct: stats.correct,
        accuracy: computeAccuracy(stats),
        npm: stats.correct,
        bestStreak: stats.bestStreak
      });
    }
  }, [sprintStatus, stats]);

  // NPM Ticker
  useEffect(() => {
    const id = setInterval(() => {
      if (mode === 'sprint') {
        const elapsedSec = Math.max(SPRINT_DURATION - sprintRemaining, 1);
        setNpm(stats.attempts === 0 ? 0 : Math.round((stats.correct / elapsedSec) * 60));
      } else {
        const start = Number.isFinite(stats.sessionStartTime) ? stats.sessionStartTime : Date.now();
        const elapsedMin = Math.max((Date.now() - start) / 60000, 1 / 60);
        setNpm(stats.attempts === 0 ? 0 : Math.round(stats.correct / elapsedMin));
      }
    }, 1000);
    return () => clearInterval(id);
  }, [mode, sprintRemaining, stats]);

  // Sprint Handlers
  const handleStartSprint = () => {
    if (sprintStatus === 'IDLE') {
      setStats((prev) => ({
        ...prev,
        correct: 0,
        attempts: 0,
        streak: 0,
        bestStreak: 0,
        sessionStartTime: Date.now()
      }));
      setSprintRemaining(SPRINT_DURATION);
      selectNextNote(activePool, 'sprint', clef, stats.noteHistory, null);
    }
    setSprintStatus('RUNNING');
  };

  const handlePauseSprint = () => {
    if (sprintStatus === 'RUNNING') setSprintStatus('PAUSED');
  };

  const handleResetSprint = () => {
    setSprintStatus('IDLE');
    setSprintRemaining(SPRINT_DURATION);
    setStats((prev) => ({
      ...prev,
      correct: 0,
      attempts: 0,
      streak: 0,
      bestStreak: 0,
      sessionStartTime: Date.now()
    }));
    setFeedback({ type: 'neutral', message: 'Press Start to begin 60s Sprint' });
    selectNextNote(activePool, 'sprint', clef, stats.noteHistory, null);
  };

  const handleSelectMode = (newMode) => {
    setMode(newMode);
    if (newMode === 'sprint') {
      setSprintStatus('IDLE');
      setSprintRemaining(SPRINT_DURATION);
      setFeedback({ type: 'neutral', message: 'Press Start when ready' });
    } else {
      setSprintStatus('IDLE');
      setFeedback({ type: 'neutral', message: 'Identify the note on the staff' });
      selectNextNote(activePool, newMode, clef, stats.noteHistory, currentNote);
    }
  };

  // Evaluate Answer
  const handleAnswer = useCallback(
    (input) => {
      if (!currentNote) return;
      if (mode === 'sprint' && sprintStatus !== 'RUNNING') return;

      const { isCorrect, playedMidi } = evaluateAnswer(input, currentNote);

      if (isCorrect) {
        playReferencePitch(currentNote.midi, false);

        const updatedHistory = { ...stats.noteHistory };
        if (!mistakeOnCurrent) {
          const rec = updatedHistory[currentNote.id] || { attempts: 0, correct: 0 };
          updatedHistory[currentNote.id] = {
            attempts: rec.attempts + 1,
            correct: rec.correct + 1
          };
        }

        setStats((prev) => {
          const nextStreak = prev.streak + 1;
          const nextHistory = { ...prev.noteHistory };
          if (!mistakeOnCurrent) {
            const rec = nextHistory[currentNote.id] || { attempts: 0, correct: 0 };
            nextHistory[currentNote.id] = {
              attempts: rec.attempts + 1,
              correct: rec.correct + 1
            };
          }

          return {
            ...prev,
            correct: !mistakeOnCurrent ? prev.correct + 1 : prev.correct,
            attempts: !mistakeOnCurrent ? prev.attempts + 1 : prev.attempts,
            streak: nextStreak,
            bestStreak: Math.max(prev.bestStreak, nextStreak),
            noteHistory: nextHistory
          };
        });

        const noteLabel = formatNoteLabel(
          currentNote.letter,
          currentNote.accidental,
          currentNote.octave,
          namingSystem
        );
        setFeedback({ type: 'correct', message: `✓ Correct! ${noteLabel}` });
        selectNextNote(activePool, mode, clef, updatedHistory, currentNote);
      } else {
        playReferencePitch(playedMidi, true);

        if (!mistakeOnCurrent) {
          setMistakeOnCurrent(true);
          setStats((prev) => {
            const rec = prev.noteHistory[currentNote.id] || { attempts: 0, correct: 0 };
            return {
              ...prev,
              attempts: prev.attempts + 1,
              streak: 0,
              noteHistory: {
                ...prev.noteHistory,
                [currentNote.id]: {
                  attempts: rec.attempts + 1,
                  correct: rec.correct
                }
              }
            };
          });
        } else {
          setStats((prev) => ({ ...prev, streak: 0 }));
        }

        setShakeTrigger((n) => n + 1);
        setFeedback({ type: 'error', message: '✕ Incorrect — Try again' });
      }
    },
    [
      currentNote,
      mode,
      sprintStatus,
      playReferencePitch,
      stats.noteHistory,
      mistakeOnCurrent,
      namingSystem,
      selectNextNote,
      activePool,
      clef
    ]
  );

  // Physical Keyboard Shortcuts (active only in Studio modal)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (activeModal !== 'studio' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toUpperCase();
      if (NATURAL_LETTERS.includes(key)) {
        handleAnswer({
          letter: key,
          accidental: e.shiftKey ? '#' : '',
          source: 'keyboard'
        });
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (currentNote) playReferencePitch(currentNote.midi, false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, handleAnswer, currentNote, playReferencePitch]);

  // Settings Handlers
  const handleSelectClef = (newClef) => {
    setClef(newClef);
    if (difficulty !== 'custom') {
      const preset = CLEF_CONFIGS[newClef].presets[difficulty];
      setMinNoteId(preset.min);
      setMaxNoteId(preset.max);
    }
  };

  const handleSelectDifficulty = (newDiff) => {
    setDifficulty(newDiff);
    const preset = CLEF_CONFIGS[clef].presets[newDiff];
    setMinNoteId(preset.min);
    setMaxNoteId(preset.max);
    if (newDiff === 'advanced') setIncludeAccidentals(true);
    if (newDiff === 'beginner') setIncludeAccidentals(false);
  };

  const handleChangeRange = (newMin, newMax) => {
    setDifficulty('custom');
    setMinNoteId(newMin);
    setMaxNoteId(newMax);
  };

  const isInputDisabled = mode === 'sprint' && sprintStatus !== 'RUNNING';
  const isSprintRunning = mode === 'sprint' && sprintStatus === 'RUNNING';

  const handleResetStats = () => {
    const freshStats = {
      attempts: 0,
      correct: 0,
      streak: 0,
      bestStreak: 0,
      sessionStartTime: Date.now(),
      noteHistory: {}
    };

    setStats(freshStats);
    setNpm(0);
    setMistakeOnCurrent(false);
    setFeedback({ type: 'neutral', message: 'Identify the note on the staff' });

    try {
      localStorage.setItem('amate_stats', JSON.stringify(freshStats));
    } catch {
      // ignore storage errors
    }
  };

  const modeLabel = MODES.find((m) => m.id === mode)?.label ?? mode;
  const accuracy = computeAccuracy(stats);
  const rangeSummary = `${formatNoteLabel(minNoteId[0], '', minNoteId.slice(1), namingSystem)} – ${formatNoteLabel(maxNoteId[0], '', maxNoteId.slice(1), namingSystem)}`;

  const launcherCards = [
    {
      id: 'studio',
      title: 'Sight-Reading Studio',
      description: 'Interactive staff display, reference pitch playback, and note input controls.',
      meta: `${modeLabel} • ${CLEF_CONFIGS[clef].name}`,
      icon: Music,
      accent: 'from-indigo-600 to-violet-700'
    },
    {
      id: 'play-along',
      title: 'Play-Along Studio',
      description: 'Metronome-synced score playback with live note highlighting, bowing marks, and tempo scaling.',
      meta: `${PLAY_ALONG_SONGS.length} ${PLAY_ALONG_SONGS.length === 1 ? 'Piece' : 'Pieces'} • ${PLAY_ALONG_SONGS[0].defaultBpm} BPM`,
      icon: PlayCircle,
      accent: 'from-violet-600 to-fuchsia-700'
    },
    {
      id: 'metronome',
      title: 'Metronome',
      description: 'Tempo trainer with time signatures and downbeat accent (stops on close).',
      meta: '30–240 BPM',
      icon: Timer,
      accent: 'from-emerald-600 to-teal-700'
    },
    {
      id: 'stats',
      title: 'Stats Dashboard',
      description: 'Session accuracy, speed, streak telemetry, and per-note mastery.',
      meta: `${accuracy}% acc • ${npm} NPM`,
      icon: BarChart3,
      accent: 'from-amber-500 to-orange-600'
    },
    {
      id: 'settings',
      title: 'Settings',
      description: 'Clef, difficulty presets, custom note range, accidentals, and naming.',
      meta: `${rangeSummary} • ${namingSystem === 'solfege' ? 'Solfège' : 'English'}`,
      icon: Sliders,
      accent: 'from-slate-700 to-slate-900'
    }
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors">
      <NavBar
        theme={theme}
        onToggleTheme={handleToggleTheme}
        audioEnabled={audioEnabled}
        onToggleAudio={() => setAudioEnabled((a) => !a)}
      />

      {/* Dashboard Launcher Home */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8">
        <div className="mb-6">
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
            Practice Modules
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Select a module to open its workspace.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {launcherCards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => setActiveModal(card.id)}
                className="group text-left bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500 p-5 shadow-xs hover:shadow-md transition flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${card.accent} text-white flex items-center justify-center shadow-sm`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <ArrowUpRight className="w-5 h-5 text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition" />
                </div>

                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                    {card.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    {card.description}
                  </p>
                </div>

                <div className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 px-3 py-1 rounded-full self-start">
                  {card.meta}
                </div>
              </button>
            );
          })}
        </div>
      </main>

      {/* Modal 1: Settings */}
      <SettingsModal
        isOpen={activeModal === 'settings'}
        onClose={() => setActiveModal(null)}
        clef={clef}
        onSelectClef={handleSelectClef}
        difficulty={difficulty}
        onSelectDifficulty={handleSelectDifficulty}
        minNoteId={minNoteId}
        maxNoteId={maxNoteId}
        onChangeRange={handleChangeRange}
        includeAccidentals={includeAccidentals}
        onToggleAccidentals={setIncludeAccidentals}
        namingSystem={namingSystem}
        onSelectNamingSystem={setNamingSystem}
      />

      {/* Modal 2: Metronome */}
      <MetronomeModal
        isOpen={activeModal === 'metronome'}
        onClose={() => setActiveModal(null)}
        audioEnabled={audioEnabled}
      />

      {/* Modal 3: Staff Display & Input Controls */}
      <FeatureModal
        isOpen={activeModal === 'studio'}
        onClose={() => setActiveModal(null)}
        title="Sight-Reading Studio"
        subtitle={`${CLEF_CONFIGS[clef].name} • ${rangeSummary}`}
        maxWidth="max-w-4xl"
        preventClose={isSprintRunning}
      >
        <div className="space-y-5">
          <StaffDisplay
            clef={clef}
            currentNote={currentNote}
            mistakeOnCurrent={mistakeOnCurrent}
            feedback={feedback}
            shakeTrigger={shakeTrigger}
            mode={mode}
            onSelectMode={handleSelectMode}
            sprintStatus={sprintStatus}
            sprintRemaining={sprintRemaining}
            sprintSummary={sprintSummary}
            onStartSprint={handleStartSprint}
            onPauseSprint={handlePauseSprint}
            onResetSprint={handleResetSprint}
            onPlayReference={() => currentNote && playReferencePitch(currentNote.midi, false)}
            namingSystem={namingSystem}
            minNoteId={minNoteId}
            maxNoteId={maxNoteId}
          />
          <InputControls
            namingSystem={namingSystem}
            includeAccidentals={includeAccidentals}
            disabled={isInputDisabled}
            onAnswer={handleAnswer}
          />
        </div>
      </FeatureModal>

      {/* Modal 4: Stats Dashboard */}
      <FeatureModal
        isOpen={activeModal === 'stats'}
        onClose={() => setActiveModal(null)}
        title="Stats Dashboard"
        subtitle="Session telemetry and note mastery"
        maxWidth="max-w-4xl"
      >
        <StatsDashboard
          stats={stats}
          npm={npm}
          activePool={activePool}
          namingSystem={namingSystem}
          mode={mode}
          onSwitchToWeakMode={() => {
            handleSelectMode('weak');
            setActiveModal('studio');
          }}
          onResetStats={handleResetStats}
        />
      </FeatureModal>

      {/* Modal 5: Play-Along Studio */}
      <PlayAlongModal
        theme={theme}
        isOpen={activeModal === 'play-along'}
        onClose={() => setActiveModal(null)}
        audioEnabled={audioEnabled}
        namingSystem={namingSystem}
      />
    </div>
  );
}