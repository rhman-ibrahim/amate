# Song JSON Authoring Guide (`src/songs/`)

This guide defines the schema and conventions for adding repertoire and test fixtures to the Play-Along module so both `buildSongTimeline` and `VexFlowSystem` render reliably without bundler or engraving errors.

## File Placement & Naming

- Store song files under `src/songs/` using kebab-case `.json` names (for example, `happy-farmer-test.json`).
- Keep JSON strictly valid: **no comments, no trailing commas, and double-quoted keys/strings**.
- Keep synthetic slur/tie fixtures clearly labeled in `id` and `title` (or separate them from published repertoire).

## Top-Level Schema

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | -- |
| `id` | `string` | Yes | -- | Unique slug used for selection state (`selectedSongId`). |
| `title` | `string` | Yes| --  | Display title shown in the song dropdown and modal header. |
| `book` | `string` | Yes| --  | Source method or collection (e.g., `"Suzuki Book 1"`). |
|`keySignature`|`string`|No|`C`|VexFlow key spec (`"C"`, `"G"`, `"D"`, `"A"`, `"E"`, `"B"`, `"F"`, `"Bb"`, `"Eb"`, `"Ab"`, `"Am"`, `"Em"`, `"Dm"`, etc.)|
| `sourceNote` | `string` | Recommended | -- | Edition, arrangement, or test-fixture disclaimer displayed at the bottom of the modal. |
| `clef` | `string` | Yes | -- | Clef passed to VexFlow staves. |
| `beatsPerBar` | `number` | Yes | -- | Meter numerator (e.g., `4` for `4/4`). |
| `defaultBpm` | `number` | Yes | -- | Base tempo before applying tempo scale presets. |
| `events` | `Event[]` | Yes | --  | Ordered array of notes and rests forming the timeline. |

## Event Object Schema

Each item in `events` represents one timeline item:

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `id` | `string` | Yes | Unique event identifier (e.g., `"hf-0"`). |
| `noteId` | `string` | Yes | Pitch in scientific notation (e.g., `"C5"`, `"F#4"`, `"Bb4"`). For rests, still provide a placeholder pitch (e.g., `"F4"`). |
| `beats` | `number` | Yes | Duration in beats (e.g., `0.5` for eighth, `1` for quarter, `1.5` for dotted quarter). |
| `type` | `"note" \| "rest"` | No | Defaults to `"note"`. Set `"rest"` for rests. |
| `accidental` | `"#" \| "b"` | No | Explicit accidental rendered via VexFlow `Accidental`. |
| `bowing` | `"D" \| "U"` | No | Down-bow (`"D"`) or up-bow (`"U"`). |
| `slurGroup` | `string` | No | Groups two or more notes into a slur (`Curve`). |
| `tieNext` | `boolean` | No | When `true`, ties this note to the next non-rest note of the same pitch (`StaveTie`). |

## Example

```json
{
  "id": "happy-farmer-slur-test",
  "title": "The Happy Farmer (Slur Test Fixture)",
  "book": "Suzuki Book 1 Reference / Test Fixture",
  "sourceNote": "Synthetic test JSON for VexFlow slurGroup and tieNext rendering.",
  "clef": "treble",
  "beatsPerBar": 4,
  "defaultBpm": 104,
  "events": [
    { "id": "hf-0", "noteId": "C5", "beats": 0.5, "bowing": "U", "slurGroup": "s1" },
    { "id": "hf-1", "noteId": "F5", "beats": 1, "bowing": "D", "slurGroup": "s1" },
    { "id": "hf-2", "noteId": "E4", "beats": 1, "bowing": "D", "tieNext": true },
    { "id": "hf-3", "noteId": "E4", "beats": 1, "bowing": "U" },
    { "id": "hf-4", "noteId": "F4", "beats": 1, "type": "rest" }
  ]
}
```

## Slur, Tie, and Engraving Gotchas

1. **Same-system slurs:** `slurGroup` curves are collected per system (`VexFlowSystem`). If a `slurGroup` spans a system boundary, only the notes inside that system slice are paired.
2. **Ties & rests:** Avoid setting `tieNext: true` into a rest or across mismatched pitches; `StaveTie` expects valid `firstNote` / `lastNote` endpoints.
3. **Durations & rests:** Verify `beatsToVexDuration` in `helper.js` supports non-standard values (such as `1.5` dotted quarters or `0.5` rests) so voices format cleanly.
4. **Bar math:** Ensure cumulative `beats` align with `beatsPerBar` (accounting for intentional pickups) so `relStartBeat` maps bars predictably.

## Build-Safety Checklist

- [ ] JSON parses cleanly (`node -e "JSON.parse(require('fs').readFileSync('src/songs/<file>.json','utf8'))"`).
- [ ] `id` is unique across all files in `src/songs/`.
- [ ] Exported/registered in `src/songs/index.js` with matching case-sensitive path.
- [ ] `PLAY_ALONG_SONGS` remains non-empty so `PlayAlongModal` has a fallback song.
- [ ] Production build passes (`npm run build`).