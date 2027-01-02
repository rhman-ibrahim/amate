const modules = import.meta.glob('./*.json', { eager: true });
export const PLAY_ALONG_SONGS = Object.values(modules)
  .map((m) => m.default ?? m)
  .filter((song) => song && Array.isArray(song.events));