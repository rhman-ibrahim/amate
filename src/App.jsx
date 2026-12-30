import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { CLEF_CONFIGS, NATURAL_LETTERS, SPRINT_DURATION } from './config';
import { buildActivePool, pickNextNote, evaluateAnswer, computeAccuracy, formatNoteLabel } from './helper';
import StaffDisplay from './StaffDisplay';
import InputControls from './InputControls';
import StatsDashboard from './StatsDashboard';
import SettingsModal from './SettingsModal';
import NavBar from './NavBar';


export default function App() {

    // Configuration State
    const [clef, setClef] = useState('treble');
    const [mode, setMode] = useState('untimed');
    const [difficulty, setDifficulty] = useState('beginner');
    const [minNoteId, setMinNoteId] = useState('C4');
    const [maxNoteId, setMaxNoteId] = useState('G4');
    const [includeAccidentals, setIncludeAccidentals] = useState(false);
    const [namingSystem, setNamingSystem] = useState('en');
    const [inputMode, setInputMode] = useState('piano');
    const [showKeyLabels, setShowKeyLabels] = useState(true);
    const [audioEnabled, setAudioEnabled] = useState(true);
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);

    // Active Note & Feedback State
    const [currentNote, setCurrentNote] = useState(null);
    const [mistakeOnCurrent, setMistakeOnCurrent] = useState(false);
    const [feedback, setFeedback] = useState(
        {
            type: 'neutral',
            message: 'Identify the note on the staff'
        }
    );
    
    const [shakeTrigger, setShakeTrigger] = useState(0);
    const [highlightedKey, setHighlightedKey] = useState(null);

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

  // MIDI Status
  const [midiStatus, setMidiStatus] = useState({
    connected: false,
    label: 'MIDI: Ready'
  });

  const audioCtxRef = useRef(null);

  // Active Note Pool
  const activePool = useMemo(
    () => buildActivePool(minNoteId, maxNoteId, includeAccidentals),
    [minNoteId, maxNoteId, includeAccidentals]
  );

  // Web Audio Synthesizer
  const playPianoMidi = useCallback(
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
        const elapsedMin = Math.max((Date.now() - stats.sessionStartTime) / 60000, 1 / 60);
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
        playPianoMidi(currentNote.midi, false);
        if (input.midi !== undefined) {
          setHighlightedKey({ midi: input.midi, status: 'correct' });
          setTimeout(() => setHighlightedKey(null), 240);
        }

        const updatedHistory = { ...stats.noteHistory };
        const rec = updatedHistory[currentNote.id] || { attempts: 0, correct: 0 };
        if (!mistakeOnCurrent) {
          updatedHistory[currentNote.id] = {
            attempts: rec.attempts + 1,
            correct: rec.correct + 1
          };
        }

        setStats((prev) => {
          const nextStreak = prev.streak + 1;
          return {
            ...prev,
            correct: !mistakeOnCurrent ? prev.correct + 1 : prev.correct,
            attempts: !mistakeOnCurrent ? prev.attempts + 1 : prev.attempts,
            streak: nextStreak,
            bestStreak: Math.max(prev.bestStreak, nextStreak),
            noteHistory: updatedHistory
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
        playPianoMidi(playedMidi, true);
        if (input.midi !== undefined) {
          setHighlightedKey({ midi: input.midi, status: 'error' });
          setTimeout(() => setHighlightedKey(null), 260);
        }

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
                [currentNote.id]: { attempts: rec.attempts + 1, correct: rec.correct }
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
      playPianoMidi,
      stats.noteHistory,
      mistakeOnCurrent,
      namingSystem,
      selectNextNote,
      activePool,
      clef
    ]
  );

  // Physical Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      if (isSettingsOpen || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toUpperCase();
      if (NATURAL_LETTERS.includes(key)) {
        handleAnswer({
          letter: key,
          accidental: e.shiftKey ? '#' : '',
          source: 'keyboard'
        });
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (currentNote) playPianoMidi(currentNote.midi, false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSettingsOpen, handleAnswer, currentNote, playPianoMidi]);

  // Web MIDI Support
  useEffect(() => {
    if (!navigator.requestMIDIAccess) {
      setMidiStatus({ connected: false, label: 'MIDI: Unsupported' });
      return;
    }
    navigator
      .requestMIDIAccess()
      .then((access) => {
        const syncDevices = () => {
          const inputs = Array.from(access.inputs.values());
          if (inputs.length > 0) {
            setMidiStatus({
              connected: true,
              label: `MIDI: ${inputs[0].name.slice(0, 16)}`
            });
            inputs.forEach((input) => {
              input.onmidimessage = (ev) => {
                const [cmd, midiNote, vel] = ev.data;
                if ((cmd & 0xf0) === 0x90 && vel > 0) {
                  handleAnswer({ midi: midiNote, source: 'midi' });
                }
              };
            });
          } else {
            setMidiStatus({ connected: false, label: 'MIDI: No Device' });
          }
        };
        syncDevices();
        access.onstatechange = syncDevices;
      })
      .catch(() => setMidiStatus({ connected: false, label: 'MIDI: Blocked' }));
  }, [handleAnswer]);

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

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <NavBar
        mode={mode}
        onSelectMode={handleSelectMode}
        sprintStatus={sprintStatus}
        sprintRemaining={sprintRemaining}
        onStartSprint={handleStartSprint}
        onPauseSprint={handlePauseSprint}
        onResetSprint={handleResetSprint}
        audioEnabled={audioEnabled}
        onToggleAudio={() => setAudioEnabled((a) => !a)}
        midiStatus={midiStatus}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
        <StaffDisplay
          clef={clef}
          currentNote={currentNote}
          mistakeOnCurrent={mistakeOnCurrent}
          feedback={feedback}
          shakeTrigger={shakeTrigger}
          mode={mode}
          sprintStatus={sprintStatus}
          sprintSummary={sprintSummary}
          onStartSprint={handleStartSprint}
          onResetSprint={handleResetSprint}
          onPlayReference={() => currentNote && playPianoMidi(currentNote.midi, false)}
          namingSystem={namingSystem}
          minNoteId={minNoteId}
          maxNoteId={maxNoteId}
        />
        <InputControls
          inputMode={inputMode}
          onSetInputMode={setInputMode}
          namingSystem={namingSystem}
          showKeyLabels={showKeyLabels}
          includeAccidentals={includeAccidentals}
          highlightedKey={highlightedKey}
          disabled={isInputDisabled}
          midiStatus={midiStatus}
          onAnswer={handleAnswer}
        />
        <StatsDashboard
          stats={stats}
          npm={npm}
          activePool={activePool}
          namingSystem={namingSystem}
          mode={mode}
          onSwitchToWeakMode={() => handleSelectMode('weak')}
          onResetStats={() =>
            setStats((prev) => ({
              ...prev,
              correct: 0,
              attempts: 0,
              streak: 0,
              bestStreak: 0,
              sessionStartTime: Date.now()
            }))
          }
        />
      </main>
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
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
        showKeyLabels={showKeyLabels}
        onToggleKeyLabels={setShowKeyLabels}
      />
    </div>
  );
}