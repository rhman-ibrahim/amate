import { useState, useEffect, useRef, useCallback } from 'react';

const SUBDIVISION_STEP = 0.25; // 16th-note beat resolution
const BEAT_EPSILON = 1e-6;

export function useMetronomeEngine({
  audioEnabled = true,
  onBeat // ({ beatIndex, barIndex, songBeat, isCountIn, isDownbeat, isMainBeat, time }) => void
} = {}) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentBeat, setCurrentBeat] = useState(0);
  const [currentBar, setCurrentBar] = useState(0);

  const audioCtxRef = useRef(null);
  const timerIdRef = useRef(null);
  const visualTimersRef = useRef([]);

  const nextNoteTimeRef = useRef(0);
  const totalBeatsScheduledRef = useRef(0);
  const ownerRef = useRef(null);

  const configRef = useRef({
    bpm: 80,
    beatsPerBar: 4,
    accentFirst: true,
    soundEnabled: true,
    countInBars: 0
  });

  const onBeatRef = useRef(onBeat);
  useEffect(() => {
    onBeatRef.current = onBeat;
  }, [onBeat]);

  const clearScheduledVisuals = useCallback(() => {
    visualTimersRef.current.forEach(clearTimeout);
    visualTimersRef.current = [];
  }, []);

  const stop = useCallback(
    (owner = null) => {
      if (owner && ownerRef.current && ownerRef.current !== owner) return;
      ownerRef.current = null;
      setIsPlaying(false);
      if (timerIdRef.current) {
        clearInterval(timerIdRef.current);
        timerIdRef.current = null;
      }
      clearScheduledVisuals();
      setCurrentBeat(0);
      setCurrentBar(0);
    },
    [clearScheduledVisuals]
  );

  const start = useCallback(
    ({
      owner = 'modal',
      bpm = 80,
      beatsPerBar = 4,
      accentFirst = true,
      soundEnabled = true,
      countInBars = 0,
      startAtBeat = 0
    } = {}) => {
      stop();
      ownerRef.current = owner;
      configRef.current = { bpm, beatsPerBar, accentFirst, soundEnabled, countInBars };

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!audioCtxRef.current && AudioCtx) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      const countInBeats = Math.max(0, countInBars) * beatsPerBar;
      totalBeatsScheduledRef.current = startAtBeat - countInBeats;
      nextNoteTimeRef.current = (ctx ? ctx.currentTime : 0) + 0.05;

      setIsPlaying(true);

      timerIdRef.current = setInterval(() => {
        const currentCtx = audioCtxRef.current;
        const now = currentCtx ? currentCtx.currentTime : 0;
        const {
          bpm: activeBpm,
          beatsPerBar: activeBeats,
          accentFirst: activeAccent,
          soundEnabled: activeSound
        } = configRef.current;

        const secondsPerBeat = 60 / Math.max(30, Math.min(240, activeBpm));

        while (nextNoteTimeRef.current < now + 0.12) {
          const rawBeat = Number(totalBeatsScheduledRef.current.toFixed(6));
          const isCountIn = rawBeat < -BEAT_EPSILON;
          const beatFloor = Math.floor(rawBeat + BEAT_EPSILON);
          const isMainBeat = Math.abs(rawBeat - beatFloor) < BEAT_EPSILON;

          const normalizedBeat = isCountIn
            ? ((beatFloor % activeBeats) + activeBeats) % activeBeats
            : beatFloor % activeBeats;
          const barIndex = Math.floor(beatFloor / activeBeats);
          const isDownbeat = isMainBeat && activeAccent && normalizedBeat === 0;
          const eventTime = nextNoteTimeRef.current;

          if (isMainBeat && audioEnabled && activeSound && currentCtx) {
            const osc = currentCtx.createOscillator();
            const gain = currentCtx.createGain();

            osc.type = isCountIn ? 'sine' : 'triangle';
            const freq = isCountIn ? 920 : isDownbeat ? 1100 : 720;
            osc.frequency.setValueAtTime(freq, eventTime);

            const peak = isCountIn ? 0.14 : isDownbeat ? 0.28 : 0.16;
            gain.gain.setValueAtTime(0.001, eventTime);
            gain.gain.linearRampToValueAtTime(peak, eventTime + 0.004);
            gain.gain.exponentialRampToValueAtTime(0.0008, eventTime + 0.075);

            osc.connect(gain);
            gain.connect(currentCtx.destination);
            osc.start(eventTime);
            osc.stop(eventTime + 0.085);
          }

          const delayMs = Math.max(0, (eventTime - now) * 1000);
          const timeoutId = setTimeout(() => {
            if (isMainBeat) {
              setCurrentBeat(normalizedBeat);
              setCurrentBar(barIndex);
            }
            onBeatRef.current?.({
              beatIndex: normalizedBeat,
              barIndex,
              songBeat: rawBeat,
              isCountIn,
              isDownbeat,
              isMainBeat,
              time: eventTime
            });
          }, delayMs);
          visualTimersRef.current.push(timeoutId);

          nextNoteTimeRef.current += secondsPerBeat * SUBDIVISION_STEP;
          totalBeatsScheduledRef.current += SUBDIVISION_STEP;
        }
      }, 25);
    },
    [audioEnabled, stop]
  );

  const updateConfig = useCallback((partial) => {
    configRef.current = { ...configRef.current, ...partial };
  }, []);

  useEffect(() => {
    return () => {
      if (timerIdRef.current) clearInterval(timerIdRef.current);
      clearScheduledVisuals();
    };
  }, [clearScheduledVisuals]);

  return {
    isPlaying,
    currentBeat,
    currentBar,
    owner: ownerRef.current,
    start,
    stop,
    updateConfig
  };
}