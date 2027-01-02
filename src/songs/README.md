# Song JSON Authoring Guide (`src/songs/`)

This guide defines the schema and conventions for adding repertoire and test fixtures to the Play-Along module so `buildSongTimeline`, `useMetronomeEngine`, and `VexFlowSystem` render and play reliably without bundler or engraving errors.

## File Placement & Naming

- Store song files under `src/songs/` using kebab-case `.json` names (for example, `happy-farmer-test.json`).
- Keep JSON strictly valid: **no comments, no trailing commas, and double-quoted keys/strings**.
- Keep synthetic slur/tie fixtures clearly labeled in `id` and `title` (or separate them from published repertoire).

## Top-Level Schema

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | `string` | Yes | -- | Unique slug used for selection state (`selectedSongId`). |
| `title` | `string` | Yes | -- | Display title shown in the song dropdown and modal header. |
| `book` | `string` | Yes | -- | Source method or collection (e.g., `"Suzuki Book 1"`). |
| `keySignature` | `string` | No | `"C"` | VexFlow key spec (`"C"`, `"G"`, `"D"`, `"A"`, `"E"`, `"B"`, `"F"`, `"Bb"`, `"Eb"`, `"Ab"`, `"Am"`, `"Em"`, `"Dm"`, etc.). |
| `sourceNote` | `string` | Recommended | -- | Edition, arrangement, or test-fixture disclaimer displayed at the bottom of the modal. |
| `clef` | `string` | Yes | -- | Clef passed to VexFlow staves. |
| `beatsPerBar` | `number` | Yes | -- | Meter numerator (e.g., `4` for `4/4`). |
| `defaultBpm` | `number` | Yes | -- | Base tempo before applying tempo scale presets. |
| `events` | `Event[]` | Yes | -- | Ordered array of notes and rests forming the timeline. Events are auto-indexed in code (do not add per-event `id`). |

## Event Object Schema

Each item in `events` represents one timeline item:

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `note` | `string` | Yes | Pitch in scientific notation (e.g., `"C5"`, `"F#4"`, `"Bb4"`). For rests, still provide a placeholder pitch (e.g., `"F4"`). |
| `beats` | `number` | Yes | Duration in beats (e.g., `0.25` for sixteenth, `0.375` for dotted sixteenth, `0.5` for eighth, `0.75` for dotted eighth, `1` for quarter, `1.5` for dotted quarter, `3` for dotted half). |
| `type` | `"note" \| "rest"` | No | Defaults to `"note"`. Set `"rest"` for rests. |
| `accidental` | `"#" \| "b" \| "n"` | No | Explicit accidental rendered via VexFlow `Accidental`; `"n"` cancels key-signature accidentals in MIDI calculation. |
| `bows` | `"D" \| "U"` | No | Down-bow (`"D"`, rendered with `a|`) or up-bow (`"U"`, rendered with `av`). |
| `staccato` | `boolean` | No | When `true` on a non-rest event, attaches a VexFlow staccato articulation (`a.`). |
| `dynamics` | `string` | No | Dynamic marking rendered below the note via `Annotation` (e.g., `"pp"`, `"p"`, `"mp"`, `"mf"`, `"f"`, `"ff"`). |
| `hairpin` | `"crescendo" \| "decrescendo"` | No | Draws a `<` (`"crescendo"`) or `>` (`"decrescendo"`) hairpin after the event toward the next note or staff edge. |
| `slurGroup` | `string` | No | Groups two or more notes into a slur (`Curve`). |
| `tieNext` | `boolean` | No | When `true`, ties this note to the next non-rest note of the same pitch (`StaveTie`). |

## Example

```json
{
  "id": "happy-farmer-slur-test",
  "title": "The Happy Farmer (Slur Test Fixture)",
  "book": "Suzuki Book 1 Reference / Test Fixture",
  "keySignature": "C",
  "sourceNote": "Synthetic test JSON for VexFlow slurGroup, tieNext, dynamics, and hairpin rendering.",
  "clef": "treble",
  "beatsPerBar": 4,
  "defaultBpm": 104,
  "events": [
    { "note": "C5", "beats": 0.5, "bows": "U", "slurGroup": "s1" },
    { "note": "F5", "beats": 1.5, "bows": "D", "slurGroup": "s1", "dynamics": "mf" },
    { "note": "E4", "beats": 1, "bows": "D", "staccato": true, "tieNext": true },
    { "note": "E4", "beats": 1, "bows": "U", "hairpin": "decrescendo" },
    { "note": "F4", "beats": 1, "type": "rest" }
  ]
}
```

## Slur, Tie, Sub-Beat, and Engraving Gotchas

1. **Same-system slurs:** `slurGroup` curves are collected per system (`VexFlowSystem`). If a `slurGroup` spans a system boundary, only the notes inside that system slice are paired.
2. **Ties & rests:** Avoid setting `tieNext: true` into a rest or across mismatched pitches; `StaveTie` expects valid `firstNote` / `lastNote` endpoints.
3. **Modifier ordering:** Attach `Dot`, `Accidental`, `Articulation`, and `Annotation` modifiers inside the `staveNotes` creation loop **before** `Formatter.format()` to avoid `UnformattedNote` errors.
4. **Dotted durations & beaming:** `beatsToVfDuration` in `helper.js` maps dotted values (`qd`, `8d`, `16d`, `hd`) and `Dot.buildAndAttach` draws augmentation dots. Beaming strips trailing `d` so dotted 8ths/16ths still group by beat bucket.
5. **Dynamics, hairpins & theming:** `VexFlowSystem` expands stave height when `dynamics` or `hairpin` are present, draws hairpins on the SVG context, and recolors `<path>`, `<line>`, and `<text>` nodes to `inkColor` for light/dark themes.
6. **Playback resolution:** `useMetronomeEngine` ticks on `0.25`-beat subdivisions while keeping audible clicks on main beats.
7. **Bar & system math:** Ensure cumulative `beats` align with `beatsPerBar` (accounting for intentional pickups) so `startBeat` maps to bars and `relStartBeat` maps within each system.

## Build-Safety Checklist

- [ ] JSON parses cleanly (`node -e "JSON.parse(require('fs').readFileSync('src/songs/<file>.json','utf8'))"`).
- [ ] `id` is unique across all files in `src/songs/`.
- [ ] Exported/registered in `src/songs/index.js` with matching case-sensitive path.
- [ ] `PLAY_ALONG_SONGS` remains non-empty so `PlayAlongModal` has a fallback song.
- [ ] Production build passes (`npm run build`).