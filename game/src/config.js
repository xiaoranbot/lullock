// Lullock's constants: the five veils, the palette, and the pace of everything.
// Nothing here moves fast on purpose: the whole game is tuned to wind down.

/** One veil of the ring puzzle: how many dream tiles it holds, and how close a tile must be to its home to settle. */
export const VEILS = [
  { tiles: 6, toleranceDeg: 12, name: 'Veil I' },
  { tiles: 7, toleranceDeg: 10, name: 'Veil II' },
  { tiles: 8, toleranceDeg: 8, name: 'Veil III' },
  { tiles: 10, toleranceDeg: 6, name: 'Veil IV' },
  { tiles: 12, toleranceDeg: 5, name: 'Veil V' },
];

/** Total tiles settled across a whole session; the dimming and quieting are measured against it. */
export const TOTAL_TILES = VEILS.reduce((sum, veil) => sum + veil.tiles, 0);

/** The ring's own slow drift, degrees per second, when the player is not touching it. */
export const DRIFT_DEG_PER_SECOND = 4;
/** The fastest the ring is ever allowed to turn, degrees per second: a hard calm cap. */
export const MAX_TURN_DEG_PER_SECOND = 42;
/** How quickly a drag's momentum fades once the pointer lets go. */
export const TURN_FRICTION = 2.2;
/** How fast the dusk and the volume chase their targets (per second); small means no sudden jumps. */
export const DUSK_EASE = 0.25;
export const VOLUME_EASE = 0.2;

/** The dusk overlay's alpha at the end of the session; the scene never goes fully black. */
export const DUSK_MAX_ALPHA = 0.55;
/** The pad's loudness at the end of the session, as a fraction of its opening loudness. */
export const VOLUME_END = 0.4;

/** The closing breathing cue: seconds for in, hold, out; and how many slow rounds it runs. */
export const BREATH_IN_SECONDS = 4;
export const BREATH_HOLD_SECONDS = 4;
export const BREATH_OUT_SECONDS = 4;
export const BREATH_ROUNDS = 3;

/** The eight dream glyphs a tile can carry, drawn as canvas paths, never as images. */
export const GLYPHS = ['crescent', 'star', 'cloud', 'droplet', 'feather', 'leaf', 'bell', 'shell'];

/** The calm low-contrast palette: readable at the bright opening, still readable at the dim end. */
export const PALETTE = {
  skyTop: '#1b2340',
  skyBottom: '#2e3a5e',
  duskTop: '#0d1126',
  duskBottom: '#1a1f3a',
  moon: '#f2e9d8',
  moonGlow: 'rgba(242, 233, 216, 0.35)',
  ring: 'rgba(214, 222, 240, 0.4)',
  tile: '#3a4668',
  tileEdge: 'rgba(226, 232, 248, 0.55)',
  tileGlyph: '#e8ecf7',
  settledGlow: 'rgba(240, 214, 150, 0.85)',
  settledTile: '#6b5d3f',
  text: '#e9edf7',
  textDim: 'rgba(233, 237, 247, 0.6)',
  accent: '#f0d696',
};

/** Fixed step for the world, so a staged screenshot and a played session agree. */
export const STEP = 1 / 60;
