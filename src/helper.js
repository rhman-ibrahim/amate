// ============================================================================
// PURE UTILITY FUNCTIONS
// ============================================================================

import {
  SOLFEGE_MAP,
  LETTER_TO_SEMITONE,
  ALL_NATURAL_NOTES
} from './config';

const KEY_SIGNATURE_ACCIDENTALS = {
  C: {},
  Am: {},
  G: { F: 1 },
  Em: { F: 1 },
  D: { F: 1, C: 1 },
  Bm: { F: 1, C: 1 },
  A: { F: 1, C: 1, G: 1 },
  'F#m': { F: 1, C: 1, G: 1 },
  E: { F: 1, C: 1, G: 1, D: 1 },
  'C#m': { F: 1, C: 1, G: 1, D: 1 },
  B: { F: 1, C: 1, G: 1, D: 1, A: 1 },
  'G#m': { F: 1, C: 1, G: 1, D: 1, A: 1 },
  'F#': { F: 1, C: 1, G: 1, D: 1, A: 1, E: 1 },
  'D#m': { F: 1, C: 1, G: 1, D: 1, A: 1, E: 1 },
  F: { B: -1 },
  Dm: { B: -1 },
  Bb: { B: -1, E: -1 },
  Gm: { B: -1, E: -1 },
  Eb: { B: -1, E: -1, A: -1 },
  Cm: { B: -1, E: -1, A: -1 },
  Ab: { B: -1, E: -1, A: -1, D: -1 },
  Fm: { B: -1, E: -1, A: -1, D: -1 },
  Db: { B: -1, E: -1, A: -1, D: -1, G: -1 },
  Bbm: { B: -1, E: -1, A: -1, D: -1, G: -1 },
  Gb: { B: -1, E: -1, A: -1, D: -1, G: -1, C: -1 },
  Ebm: { B: -1, E: -1, A: -1, D: -1, G: -1, C: -1 }
};

/**
 * Format a note label based on naming system.
 */
export const formatNoteLabel = (letter, accidental = '', octave = '', namingSystem = 'en') => {
  const base = namingSystem === 'solfege' ? SOLFEGE_MAP[letter] : letter;
  const accSymbol = accidental === '#' ? '♯' : accidental === 'b' ? '♭' : '';
  return `${base}${accSymbol}${octave !== '' ? octave : ''}`;
};

/**
 * Format seconds into MM:SS clock string.
 */
export const formatClock = (sec) => {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

/**
 * Build the active note pool from a range and accidental flag.
 */
export const buildActivePool = (minNoteId, maxNoteId, includeAccidentals) => {
  const minObj =
    ALL_NATURAL_NOTES.find((n) => n.id === minNoteId) || ALL_NATURAL_NOTES[14];
  const maxObj =
    ALL_NATURAL_NOTES.find((n) => n.id === maxNoteId) || ALL_NATURAL_NOTES[18];
  const lowIdx = Math.min(minObj.diatonicIndex, maxObj.diatonicIndex);
  const highIdx = Math.max(minObj.diatonicIndex, maxObj.diatonicIndex);

  const naturals = ALL_NATURAL_NOTES.filter(
    (n) => n.diatonicIndex >= lowIdx && n.diatonicIndex <= highIdx
  );

  const pool = [];
  naturals.forEach((nat) => {
    pool.push({ ...nat });
    if (includeAccidentals) {
      if (nat.letter !== 'E' && nat.letter !== 'B') {
        pool.push({
          id: `${nat.letter}#${nat.octave}`,
          letter: nat.letter,
          accidental: '#',
          octave: nat.octave,
          diatonicIndex: nat.diatonicIndex,
          midi: nat.midi + 1
        });
      }
      if (nat.letter !== 'C' && nat.letter !== 'F') {
        pool.push({
          id: `${nat.letter}b${nat.octave}`,
          letter: nat.letter,
          accidental: 'b',
          octave: nat.octave,
          diatonicIndex: nat.diatonicIndex,
          midi: nat.midi - 1
        });
      }
    }
  });
  return pool;
};

/**
 * Pick the next note from the pool (uniform or weak-note weighted).
 */
export const pickNextNote = (
  pool,
  mode,
  clef,
  noteHistory,
  prevNote
) => {
  if (!pool || pool.length === 0) return null;

  let chosen = null;
  if (mode === 'weak') {
    const weighted = pool.map((n) => {
      const rec = noteHistory[n.id];
      let weight = 5;
      if (rec && rec.attempts > 0) {
        const acc = rec.correct / rec.attempts;
        weight = Math.max(1, Math.round((1.15 - acc) * 18));
      }
      return { note: n, weight };
    });
    const total = weighted.reduce((s, item) => s + item.weight, 0);
    let r = Math.random() * total;
    for (const item of weighted) {
      r -= item.weight;
      if (r <= 0) {
        chosen = item.note;
        break;
      }
    }
    if (!chosen) chosen = weighted[0].note;
  } else {
    const candidates =
      pool.length > 1 && prevNote
        ? pool.filter((n) => n.id !== prevNote.id)
        : pool;
    chosen = candidates[Math.floor(Math.random() * candidates.length)];
  }

  const subClef =
    clef === 'grand'
      ? chosen.diatonicIndex >= 28
        ? 'treble'
        : 'bass'
      : clef;

  return { ...chosen, staffSubClef: subClef };
};

/**
 * Evaluate whether a user's answer matches the current note.
 * Returns { isCorrect, playedMidi }.
 */
export const evaluateAnswer = (input, currentNote) => {
  let isCorrect = false;
  let playedMidi = currentNote.midi;

  if (input.letter !== undefined) {
    const targetPc = currentNote.midi % 12;
    const inputPc =
      (LETTER_TO_SEMITONE[input.letter] +
        (input.accidental === '#' ? 1 : input.accidental === 'b' ? -1 : 0) +
        12) %
      12;
    isCorrect = targetPc === inputPc;
    playedMidi = (currentNote.octave + 1) * 12 + inputPc;
  }

  return { isCorrect, playedMidi };
};

/**
 * Compute accuracy percentage from stats.
 */
export const computeAccuracy = (stats) =>
  stats.attempts === 0
    ? 100
    : Math.round((stats.correct / stats.attempts) * 100);

    const DOTTED_MAP = [
  { beats: 3, code: 'hd' },
  { beats: 1.5, code: 'qd' },
  { beats: 0.75, code: '8d' },
  { beats: 0.375, code: '16d' }
];

const beatsToVfDuration = (beats, isRest = false) => {
  const suffix = isRest ? 'r' : '';
  const dotted = DOTTED_MAP.find((d) => Math.abs(beats - d.beats) < 1e-4);
  if (dotted) return `${dotted.code}${suffix}`;

  if (beats <= 0.25) return `16${suffix}`;
  if (beats <= 0.5) return `8${suffix}`;
  if (beats <= 1) return `q${suffix}`;
  if (beats <= 2) return `h${suffix}`;
  return `w${suffix}`;
};

const parseNoteString = (noteStr) => {
  const match = String(noteStr || '').trim().match(/^([A-Ga-g])([#b]?)(-?\d+)$/);
  if (!match) return null;
  return {
    letter: match[1].toUpperCase(),
    accidental: match[2] || '',
    octave: Number(match[3])
  };
};

/**
 * Expand song events with note metadata and cumulative beat spans.
 */
export const buildSongTimeline = (song) => {
  if (!song?.events?.length) return { items: [], totalBeats: 0 };

  const keySigMap = KEY_SIGNATURE_ACCIDENTALS[song.keySignature || 'C'] || {};
  let cursor = 0;

  const items = song.events.map((ev, index) => {
    const isRest = ev.type === 'rest' || ev.rest === true || ev.isRest === true;
    const parsed = parseNoteString(ev.note);
    const fallbackObj =
      ALL_NATURAL_NOTES.find((n) => n.id === ev.note) || ALL_NATURAL_NOTES[14];

    const letter = parsed?.letter || fallbackObj.letter;
    const octave = parsed?.octave ?? fallbackObj.octave;
    const naturalMatch =
      ALL_NATURAL_NOTES.find((n) => n.id === `${letter}${octave}`) || fallbackObj;

    const explicitAcc = ev.accidental ?? parsed?.accidental ?? '';
    const keyOffset = keySigMap[letter] || 0;
    const accOffset =
      explicitAcc === '#' ? 1 : explicitAcc === 'b' ? -1 : explicitAcc === 'n' ? 0 : keyOffset;

    const startBeat = cursor;
    const beats = Number(ev.beats) || 1;
    const endBeat = cursor + beats;
    cursor = endBeat;

    return {
      ...ev,
      index,
      isRest,
      beats,
      startBeat,
      endBeat,
      isDotted: ev.vfDuration?.includes('d') || DOTTED_MAP.some((d) => Math.abs(beats - d.beats) < 1e-4),
      vfDuration: ev.vfDuration || beatsToVfDuration(beats, isRest),
      letter,
      accidental: explicitAcc,
      octave,
      diatonicIndex: naturalMatch.diatonicIndex,
      midi: naturalMatch.midi + accOffset
    };
  });

  return { items, totalBeats: cursor };
};