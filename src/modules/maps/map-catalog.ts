export const MAP_MODES = [
  'control',
  'escort',
  'hybrid',
  'push',
  'flashpoint',
  'clash',
  'assault',
] as const;
export type MapMode = (typeof MAP_MODES)[number];

interface MapModeInfo {
  label: string;
  emoji: string;
  /** Standard modes are in the pool from the start. */
  isStandard: boolean;
  maps: string[];
}

/** Checked in December 2026. Map names are unique and serve as their ids. */
export const MAP_CATALOG: Record<MapMode, MapModeInfo> = {
  control: {
    label: 'Control',
    emoji: '🎯',
    isStandard: true,
    maps: [
      'Antarctic Peninsula',
      'Busan',
      'Ilios',
      'Lijiang Tower',
      'Nepal',
      'Oasis',
      'Samoa',
    ],
  },
  escort: {
    label: 'Escort',
    emoji: '🚚',
    isStandard: true,
    maps: [
      'Circuit Royal',
      'Dorado',
      'Grímsvötn',
      'Havana',
      'Junkertown',
      'Rialto',
      'Route 66',
      'Shambali Monastery',
      'Watchpoint: Gibraltar',
    ],
  },
  hybrid: {
    label: 'Hybrid',
    emoji: '🔀',
    isStandard: true,
    maps: [
      'Blizzard World',
      'Eichenwalde',
      'Hollywood',
      "King's Row",
      'Midtown',
      'Neon Junction',
      'Numbani',
      'Paraíso',
    ],
  },
  push: {
    label: 'Push',
    emoji: '🤖',
    isStandard: true,
    maps: ['Colosseo', 'Esperança', 'New Queen Street', 'Runasapi'],
  },
  flashpoint: {
    label: 'Flashpoint',
    emoji: '⚡',
    isStandard: true,
    maps: ['Aatlis', 'New Junk City', 'Suravasa'],
  },
  clash: {
    label: 'Clash',
    emoji: '⚔️',
    isStandard: false,
    maps: ['Hanaoka', 'Throne of Anubis'],
  },
  assault: {
    label: 'Assault',
    emoji: '🏯',
    isStandard: false,
    maps: [
      'Hanamura',
      'Horizon Lunar Colony',
      'Paris',
      'Temple of Anubis',
      'Volskaya Industries',
    ],
  },
};

const MODE_OF_MAP = new Map(
  MAP_MODES.flatMap((mode) =>
    MAP_CATALOG[mode].maps.map((map) => [map, mode] as const),
  ),
);

export function modeOf(map: string): MapMode {
  const mode = MODE_OF_MAP.get(map);
  if (!mode) throw new Error(`Unknown map "${map}"`);
  return mode;
}

export function standardMaps(): string[] {
  return MAP_MODES.filter((mode) => MAP_CATALOG[mode].isStandard).flatMap(
    (mode) => MAP_CATALOG[mode].maps,
  );
}
