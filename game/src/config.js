// Aurora Labyrinth — realm definitions: five prism vaults, each a harder maze
// with its own palette, sentinel count and par time. The exit portal always
// burns gold-white so it stays findable in every realm.
export const VIEW = { width: 1280, height: 720 };
export const BOARD = { x: 26, y: 94, width: 806, height: 600 };
export const PANEL = { x: 852, y: 94, width: 402, height: 600 };

export const REALMS = [
  {
    name: 'Aurora Ice', cols: 21, rows: 15, keys: 2, gems: 14, sentinels: 2,
    parSeconds: 75, sentinelSpeed: 2.05,
    sky: ['#071a33', '#0b2f52', '#123f63'], floorA: '#10283f', floorB: '#0d2136',
    wall: '#37e0ff', wallCore: '#d9fbff', accent: '#7dffcb', trail: '#2ee6a8',
    gem: '#4df3ff', sentinel: '#ff4d7e', panel: '#0a2038',
  },
  {
    name: 'Ember Deep', cols: 23, rows: 17, keys: 3, gems: 16, sentinels: 3,
    parSeconds: 95, sentinelSpeed: 2.3,
    sky: ['#2a0d08', '#47150a', '#5f1e0c'], floorA: '#33150d', floorB: '#2a110a',
    wall: '#ff8a3c', wallCore: '#ffe9c9', accent: '#ffd23c', trail: '#ffb03c',
    gem: '#ffe14d', sentinel: '#ff3c5e', panel: '#2c120b',
  },
  {
    name: 'Verdant Hollow', cols: 25, rows: 17, keys: 3, gems: 18, sentinels: 3,
    parSeconds: 110, sentinelSpeed: 2.5,
    sky: ['#06231a', '#0a3a28', '#0e4d33'], floorA: '#0d2e20', floorB: '#0a261b',
    wall: '#3ce88a', wallCore: '#e2ffe9', accent: '#c6ff4d', trail: '#57f2a0',
    gem: '#a6ff4d', sentinel: '#ff5e3c', panel: '#0a2a1e',
  },
  {
    name: 'Violet Void', cols: 27, rows: 19, keys: 3, gems: 20, sentinels: 4,
    parSeconds: 130, sentinelSpeed: 2.7,
    sky: ['#170a33', '#2a1152', '#3d1a6e'], floorA: '#211040', floorB: '#1b0d36',
    wall: '#b45cff', wallCore: '#f3e2ff', accent: '#ff5ce1', trail: '#c95cff',
    gem: '#ff5ce1', sentinel: '#ffb03c', panel: '#1e0e3d',
  },
  {
    name: 'Solar Crown', cols: 29, rows: 19, keys: 4, gems: 22, sentinels: 5,
    parSeconds: 155, sentinelSpeed: 2.95,
    sky: ['#2e1c04', '#4d2f06', '#6e4208'], floorA: '#38230a', floorB: '#2f1d08',
    wall: '#ffc93c', wallCore: '#fff6d9', accent: '#ff8a3c', trail: '#ffd23c',
    gem: '#fff04d', sentinel: '#ff3c3c', panel: '#33200a',
  },
];

export const PLAYER = {
  radius: 0.31, speed: 5.4, dashMultiplier: 1.95,
  dashSeconds: 0.42, dashCooldown: 1.6,
  pulseRadius: 3.6, pulseCooldown: 6, pulseStunSeconds: 3.2,
  invulnerableSeconds: 2.2, startHearts: 3, maxHearts: 5,
};

export const SCORE = {
  gem: 50, key: 250, heart: 100, portal: 25,
  sentinelHitPenalty: 150, levelClear: 500, parBonusPerSecond: 8,
};

export const REALM_COUNT = REALMS.length;

export function realmForLevel(levelIndex) {
  return REALMS[Math.min(levelIndex, REALMS.length - 1)];
}

export function formatClock(totalSeconds) {
  const whole = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(whole / 60);
  const seconds = whole % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function formatScore(score) {
  return Math.max(0, Math.round(score)).toLocaleString('en-US');
}
