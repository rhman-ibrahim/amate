// ============================================================================
// PURE UTILITY FUNCTIONS
// ============================================================================

import {
  NATURAL_LETTERS,
  SOLFEGE_MAP,
  LETTER_TO_SEMITONE,
  ALL_NATURAL_NOTES
} from './config';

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
 * Build the 3-octave piano keyboard layout (C3–B5).
 */
export const buildKeyboardLayout = () => {
  const whites = [];
  const blacks = [];
  let whiteIdx = 0;

  for (let oct = 3; oct <= 5; oct++) {
    NATURAL_LETTERS.forEach((letter) => {
      const midi = (oct + 1) * 12 + LETTER_TO_SEMITONE[letter];
      whites.push({ letter, octave: oct, midi, whiteIdx });
      if (['C', 'D', 'F', 'G', 'A'].includes(letter)) {
        blacks.push({
          sharpLetter: letter,
          octave: oct,
          midi: midi + 1,
          afterWhiteIdx: whiteIdx
        });
      }
      whiteIdx++;
    });
  }
  return { whiteKeys: whites, blackKeys: blacks };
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

  if (input.midi !== undefined) {
    playedMidi = input.midi;
    if (input.source === 'piano' && (currentNote.midi < 48 || currentNote.midi > 83)) {
      isCorrect = input.midi % 12 === currentNote.midi % 12;
    } else {
      isCorrect = input.midi === currentNote.midi;
    }
  } else if (input.letter !== undefined) {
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