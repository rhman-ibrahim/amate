const modules = import.meta.glob('./*.json', { eager: true });

export const PLAY_ALONG_SONGS = Object.entries(modules)
  .map(([path, mod]) => {
    const data = mod?.default ?? mod;
    return { ...data, _file: path };
  })
  .filter(
    (song) =>
      song &&
      typeof song.id === 'string' &&
      typeof song.title === 'string' &&
      Array.isArray(song.events) &&
      song.events.length > 0
  )
  .sort((a, b) => a.title.localeCompare(b.title));