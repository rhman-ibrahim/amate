export const PLAY_ALONG_SONGS = [
  {
    id: 'twinkle-theme-a',
    title: 'Twinkle, Twinkle, Little Star (Theme A)',
    book: 'Public Domain / Book 1 Warmup',
    sourceNote: 'Traditional folk melody; verify publisher edition rules before adding copyrighted arrangements.',
    clef: 'treble',
    beatsPerBar: 4,
    defaultBpm: 72,
    events: [
      // Bar 1: G4 G4 D5 D5
      { id: 'n1', noteId: 'G4', beats: 1, bowing: 'D' },
      { id: 'n2', noteId: 'G4', beats: 1, bowing: 'U' },
      { id: 'n3', noteId: 'D5', beats: 1, bowing: 'D' },
      { id: 'n4', noteId: 'D5', beats: 1, bowing: 'U' },
      // Bar 2: E5 E5 D5 (half)
      { id: 'n5', noteId: 'E5', beats: 1, bowing: 'D' },
      { id: 'n6', noteId: 'E5', beats: 1, bowing: 'U' },
      { id: 'n7', noteId: 'D5', beats: 2, bowing: 'D' },
      // Bar 3: C5 C5 B4 B4
      { id: 'n8', noteId: 'C5', beats: 1, bowing: 'D' },
      { id: 'n9', noteId: 'C5', beats: 1, bowing: 'U' },
      { id: 'n10', noteId: 'B4', beats: 1, bowing: 'D' },
      { id: 'n11', noteId: 'B4', beats: 1, bowing: 'U' },
      // Bar 4: A4 A4 G4 (half)
      { id: 'n12', noteId: 'A4', beats: 1, bowing: 'D' },
      { id: 'n13', noteId: 'A4', beats: 1, bowing: 'U' },
      { id: 'n14', noteId: 'G4', beats: 2, bowing: 'D' }
    ]
  }
];