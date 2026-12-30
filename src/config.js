// ============================================================================
// SHARED MUSIC THEORY CONSTANTS & CONFIGURATIONS
// ============================================================================

export const NATURAL_LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

export const SOLFEGE_MAP = {
  C: 'Do',
  D: 'Ré',
  E: 'Mi',
  F: 'Fa',
  G: 'Sol',
  A: 'La',
  B: 'Si'
};

export const LETTER_TO_SEMITONE = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11
};

// Complete library of natural notes from C2 (MIDI 36) to C6 (MIDI 84)
export const ALL_NATURAL_NOTES = (() => {
  const notes = [];
  for (let oct = 2; oct <= 6; oct++) {
    for (let i = 0; i < NATURAL_LETTERS.length; i++) {
      if (oct === 6 && i > 0) break;
      const letter = NATURAL_LETTERS[i];
      const diatonicIndex = oct * 7 + i;
      const midi = (oct + 1) * 12 + LETTER_TO_SEMITONE[letter];
      notes.push({
        id: `${letter}${oct}`,
        letter,
        accidental: '',
        octave: oct,
        diatonicIndex,
        midi
      });
    }
  }
  return notes;
})();

export const CLEF_CONFIGS = {
  treble: {
    name: 'Treble Clef',
    symbol: '𝄞',
    topLineDiatonic: 38,    // F5
    bottomLineDiatonic: 30, // E4
    presets: {
      beginner: { min: 'C4', max: 'G4' },
      intermediate: { min: 'C4', max: 'A5' },
      advanced: { min: 'A3', max: 'C6' }
    }
  },
  bass: {
    name: 'Bass Clef',
    symbol: '𝄢',
    topLineDiatonic: 26,    // A3
    bottomLineDiatonic: 18, // G2
    presets: {
      beginner: { min: 'F3', max: 'C4' },
      intermediate: { min: 'E2', max: 'C4' },
      advanced: { min: 'C2', max: 'E4' }
    }
  },
  grand: {
    name: 'Grand Staff',
    symbol: '🎹',
    presets: {
      beginner: { min: 'F3', max: 'G4' },
      intermediate: { min: 'G2', max: 'F5' },
      advanced: { min: 'C2', max: 'C6' }
    }
  },
  alto: {
    name: 'Alto Clef',
    symbol: '𝄡',
    topLineDiatonic: 32,    // G4
    bottomLineDiatonic: 24, // F3
    presets: {
      beginner: { min: 'A3', max: 'E4' },
      intermediate: { min: 'F3', max: 'G4' },
      advanced: { min: 'C3', max: 'C5' }
    }
  },
  tenor: {
    name: 'Tenor Clef',
    symbol: '𝄡',
    topLineDiatonic: 30,    // E4
    bottomLineDiatonic: 22, // D3
    presets: {
      beginner: { min: 'F3', max: 'C4' },
      intermediate: { min: 'D3', max: 'E4' },
      advanced: { min: 'B2', max: 'A4' }
    }
  }
};

export const MODES = [
  { id: 'untimed', label: 'Untimed Practice' },
  { id: 'sprint', label: 'Timed Sprint' },
  { id: 'weak', label: 'Weak-Note Focus' }
];

export const SPRINT_DURATION = 60;