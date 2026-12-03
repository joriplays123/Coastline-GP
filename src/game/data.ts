import type {
  CarBaseSpec,
  CarCustomization,
  SeasonPassTier,
  TrackDefinition,
  TrackId,
  TuneMap,
  TunePartId,
  TunedCarSpec,
} from './types';

export const TRACK_SEGMENTS = 480;
export const TRACK_HALF_WIDTH = 14;
export const TRACK_WALL_OFFSET = 22;
export const DEFAULT_RACE_LAPS = 3;
export const CHAMPIONSHIP_ROUNDS = 3;
export const CHAMPIONSHIP_POINTS = [12, 9, 7, 5, 4, 3];
export const DRIFT_CHALLENGE_TARGET = 1800;

export const SEASON_PASS_NAME = 'Season 01 · Apex Horizon';
export const SEASON_XP_PER_TIER = 400;
export const SEASON_PRO_COST = 1500;

export const SEASON_PASS_TIERS: SeasonPassTier[] = [
  { tier: 1, free: { type: 'credits', label: '+250 CR', credits: 250 }, pro: { type: 'credits', label: '+450 CR', credits: 450 } },
  { tier: 2, free: { type: 'credits', label: '+300 CR', credits: 300 }, pro: { type: 'credits', label: '+550 CR', credits: 550 } },
  { tier: 3, free: { type: 'car', label: 'Cobra Apex', carIndex: 14 }, pro: { type: 'credits', label: '+700 CR', credits: 700 } },
  { tier: 4, free: { type: 'credits', label: '+400 CR', credits: 400 }, pro: { type: 'credits', label: '+750 CR', credits: 750 } },
  { tier: 5, free: { type: 'credits', label: '+500 CR', credits: 500 }, pro: { type: 'car', label: 'Mirage Proto', carIndex: 15 } },
  { tier: 6, free: { type: 'credits', label: '+500 CR', credits: 500 }, pro: { type: 'credits', label: '+850 CR', credits: 850 } },
  { tier: 7, free: { type: 'credits', label: '+600 CR', credits: 600 }, pro: { type: 'credits', label: '+950 CR', credits: 950 } },
  { tier: 8, free: { type: 'car', label: 'Spectre RS-E', carIndex: 16 }, pro: { type: 'credits', label: '+1,050 CR', credits: 1050 } },
  { tier: 9, free: { type: 'credits', label: '+650 CR', credits: 650 }, pro: { type: 'credits', label: '+1,100 CR', credits: 1100 } },
  { tier: 10, free: { type: 'credits', label: '+750 CR', credits: 750 }, pro: { type: 'credits', label: '+1,250 CR', credits: 1250 } },
  { tier: 11, free: { type: 'credits', label: '+800 CR', credits: 800 }, pro: { type: 'car', label: 'Valkyrie GT', carIndex: 17 } },
  { tier: 12, free: { type: 'credits', label: '+900 CR', credits: 900 }, pro: { type: 'credits', label: '+1,400 CR', credits: 1400 } },
  { tier: 13, free: { type: 'credits', label: '+1,000 CR', credits: 1000 }, pro: { type: 'credits', label: '+1,550 CR', credits: 1550 } },
  { tier: 14, free: { type: 'credits', label: '+1,150 CR', credits: 1150 }, pro: { type: 'credits', label: '+1,800 CR', credits: 1800 } },
  { tier: 15, free: { type: 'car', label: 'Hyperion R', carIndex: 18 }, pro: { type: 'credits', label: '+2,500 CR', credits: 2500 } },
];

export const PAINT_PALETTE = [
  { hex: 0x19c3ff, css: '#19c3ff', name: 'Tidal Cyan' },
  { hex: 0xff7a1a, css: '#ff7a1a', name: 'Apex Tangelo' },
  { hex: 0xe8ecf4, css: '#e8ecf4', name: 'Glacier Pearl' },
  { hex: 0x9b5cff, css: '#9b5cff', name: 'Ultraviolet' },
  { hex: 0x2ee58a, css: '#2ee58a', name: 'Electric Mint' },
  { hex: 0xff3b5c, css: '#ff3b5c', name: 'Corsa Crimson' },
  { hex: 0xffd23f, css: '#ffd23f', name: 'Solar Gold' },
  { hex: 0x1e293b, css: '#1e293b', name: 'Stealth Carbon' },
] as const;

export const AI_NAMES = [
  'Rex Volta',
  'Mika Drift',
  'Juno Apex',
  'Dash Tanaka',
  'Sol Rivera',
] as const;

export const RACE_NUMBERS = ['NONE', '07', '12', '24', '33', '68'] as const;

export const RIM_STYLES = ['5-Spoke Alloy', 'Stealth Forged', 'Aero Disc', 'Bronze Split'] as const;
export const SPOILER_STYLES = ['Factory Wing', 'Street Carbon', 'GT High Wing'] as const;
export const BODY_KITS = ['Stock Aero', 'Track Skirts', 'Widebody Spec'] as const;
export const DECAL_STYLES = ['Clean Coat', 'Center Stripe', 'Sunset Dual', 'Stealth Sash'] as const;
export const UNDERGLOW_STYLES = ['Match Paint', 'Ice Cyan', 'Sunset Amber'] as const;

const RAW_CARS: CarBaseSpec[] = [
  { id: 0, name: 'Vortex GT', tag: 'Balanced', max: 78, acc: 34, steer: 2.3, grip: 7.0, drift: 2.2, brake: 60, nitro: 100, st: [3, 3, 3, 3], kind: 0 },
  { id: 1, name: 'Phantom X', tag: 'Top Speed', max: 88, acc: 28, steer: 2.0, grip: 6.0, drift: 2.0, brake: 60, nitro: 100, st: [5, 2, 2, 3], kind: 1 },
  { id: 2, name: 'Thunder RS', tag: 'Acceleration', max: 74, acc: 46, steer: 2.2, grip: 6.5, drift: 2.3, brake: 60, nitro: 100, st: [2, 5, 3, 3], kind: 2 },
  { id: 3, name: 'Drift King', tag: 'Drifting', max: 72, acc: 32, steer: 2.7, grip: 5.0, drift: 1.3, brake: 60, nitro: 100, st: [2, 3, 3, 5], kind: 3 },
  { id: 4, name: 'Apex R', tag: 'Handling', max: 75, acc: 36, steer: 2.9, grip: 8.5, drift: 2.8, brake: 60, nitro: 100, st: [3, 3, 5, 2], kind: 0 },
  { id: 5, name: 'Coastal S', tag: 'Lightweight', max: 76, acc: 39, steer: 2.8, grip: 8.0, drift: 2.5, brake: 60, nitro: 100, st: [3, 4, 5, 3], kind: 1 },
  { id: 6, name: 'Riptide V8', tag: 'Muscle', max: 82, acc: 43, steer: 1.9, grip: 6.2, drift: 2.4, brake: 60, nitro: 100, st: [4, 5, 3, 3], kind: 2 },
  { id: 7, name: 'Tempest X', tag: 'Hypercar', max: 96, acc: 48, steer: 2.4, grip: 8.1, drift: 2.6, brake: 60, nitro: 100, st: [5, 5, 4, 3], kind: 3 },
  { id: 8, name: 'Solstice R', tag: 'Precision Sport', max: 80, acc: 36, steer: 2.72, grip: 7.8, drift: 2.25, brake: 60, nitro: 100, st: [4, 4, 5, 3], kind: 0, unlockCost: 1250, unlockLevel: 2 },
  { id: 9, name: 'Monarch V12', tag: 'Grand Touring', max: 84, acc: 35, steer: 2.35, grip: 7.2, drift: 2.05, brake: 60, nitro: 100, st: [5, 4, 4, 2], kind: 1, unlockCost: 1650, unlockLevel: 3 },
  { id: 10, name: 'Kestrel E', tag: 'Electric Sprint', max: 78, acc: 40, steer: 2.5, grip: 7.1, drift: 2.0, brake: 60, nitro: 100, st: [4, 5, 4, 2], kind: 2, unlockCost: 2100, unlockLevel: 4 },
  { id: 11, name: 'Titan GT-R', tag: 'Track Special', max: 82, acc: 38, steer: 2.68, grip: 7.9, drift: 2.3, brake: 60, nitro: 100, st: [5, 4, 5, 3], kind: 3, unlockCost: 2600, unlockLevel: 5 },
  // Brand-new Garage & Season Pass Cars
  { id: 12, name: 'Corsair V8', tag: 'Twin-Turbo Muscle', max: 83, acc: 39, steer: 2.32, grip: 6.9, drift: 2.0, brake: 62, nitro: 110, st: [5, 5, 3, 4], kind: 2, unlockCost: 1450, unlockLevel: 2 },
  { id: 13, name: 'Zenith EVO', tag: 'Rally Coupe', max: 79, acc: 39, steer: 2.74, grip: 7.9, drift: 2.15, brake: 64, nitro: 105, st: [4, 5, 5, 4], kind: 0, unlockCost: 1850, unlockLevel: 3 },
  { id: 14, name: 'Cobra Apex', tag: 'Track Viper', max: 83, acc: 37, steer: 2.55, grip: 7.4, drift: 1.95, brake: 64, nitro: 108, st: [5, 4, 4, 4], kind: 3, passTier: 3, passPro: false },
  { id: 15, name: 'Mirage Proto', tag: 'Endurance LMP', max: 84, acc: 38, steer: 2.62, grip: 8.0, drift: 2.4, brake: 66, nitro: 112, st: [5, 5, 5, 3], kind: 1, passTier: 5, passPro: true },
  { id: 16, name: 'Spectre RS-E', tag: 'Hyper Electric', max: 82, acc: 40, steer: 2.68, grip: 7.8, drift: 2.1, brake: 65, nitro: 115, st: [4, 5, 5, 4], kind: 2, passTier: 8, passPro: false },
  { id: 17, name: 'Valkyrie GT', tag: 'GT1 Aero', max: 84, acc: 39, steer: 2.7, grip: 7.95, drift: 2.25, brake: 66, nitro: 112, st: [5, 5, 5, 3], kind: 3, passTier: 11, passPro: true },
  { id: 18, name: 'Hyperion R', tag: 'Apex Finale', max: 84, acc: 40, steer: 2.75, grip: 8.0, drift: 2.15, brake: 68, nitro: 118, st: [5, 5, 5, 4], kind: 1, passTier: 15, passPro: false },
];

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export const CARS: CarBaseSpec[] = RAW_CARS.map((c) => ({
  ...c,
  max: clamp(c.max, 76, 84),
  acc: clamp(c.acc, 33, 40),
  grip: clamp(c.grip, 6.0, 8.0),
  steer: clamp(c.steer, 2.05, 2.75),
  drift: clamp(c.drift, 1.85, 2.7),
}));

export const TRACKS: Record<TrackId, TrackDefinition> = {
  coast: {
    id: 'coast',
    name: 'Tropical Coast',
    subtitle: 'Ocean pier bridge · beach dirt shortcut · sweeping seaside S-bends',
    badge: 'OCEAN CIRCUIT',
    surfaceLabel: 'Coastal Asphalt',
    defaultSurface: 'tarmac',
    points: [
      [0, -305], [195, -285], [335, -165], [275, -25], [140, 20], [235, 145],
      [195, 275], [40, 315], [-115, 255], [-210, 155], [-335, 95], [-330, -85],
      [-215, -195], [-110, -240],
    ],
    elevationAmp: 5.2,
    elevationFreq: 2,
    bridgeSpan: [0.66, 0.79],
    zones: [
      {
        span: [0.22, 0.35],
        surface: 'dirt',
        label: 'Beach Sand Cut',
        gripMult: 0.79,
        speedMult: 0.95,
        widthBonus: 2.5,
      },
      {
        span: [0.66, 0.79],
        surface: 'boardwalk',
        label: 'Ocean Pier Bridge',
        gripMult: 0.94,
        speedMult: 1.02,
      },
    ],
    boostPads: [0.15, 0.55, 0.86],
  },
  city: {
    id: 'city',
    name: 'Neon City',
    subtitle: 'Glass skybridge · drift plaza chicane · downtown hairpin & tunnel',
    badge: 'METROPOLIS',
    surfaceLabel: 'Street Tarmac',
    defaultSurface: 'tarmac',
    points: [
      [0, -335], [155, -325], [285, -230], [345, -110], [215, -40], [355, 85],
      [300, 235], [140, 315], [-35, 290], [-145, 165], [-290, 210], [-365, 65],
      [-255, -75], [-295, -210], [-145, -310],
    ],
    elevationAmp: 8.2,
    elevationFreq: 2,
    bridgeSpan: [0.17, 0.31],
    tunnelSpan: [0.54, 0.65],
    zones: [
      {
        span: [0.17, 0.31],
        surface: 'glass',
        label: 'Skyline Glass Deck',
        gripMult: 1.07,
        speedMult: 1.04,
      },
      {
        span: [0.40, 0.52],
        surface: 'tarmac',
        label: 'Metro Drift Plaza',
        gripMult: 0.94,
        speedMult: 1.0,
        widthBonus: 6.0,
      },
    ],
    boostPads: [0.12, 0.37, 0.71],
  },
  alpine: {
    id: 'alpine',
    name: 'Alpine Rush',
    subtitle: 'Timberline dirt switchbacks · gorge bridge · glacier ice sheet',
    badge: 'MOUNTAIN PASS',
    surfaceLabel: 'Highland Gravel',
    defaultSurface: 'gravel',
    points: [
      [0, -355], [150, -335], [285, -255], [345, -135], [220, -45], [350, 75],
      [270, 210], [115, 165], [40, 310], [-115, 360], [-240, 260], [-330, 150],
      [-220, 45], [-360, -85], [-220, -245], [-85, -295],
    ],
    elevationAmp: 13.8,
    elevationFreq: 3,
    bridgeSpan: [0.38, 0.50],
    zones: [
      {
        span: [0.16, 0.30],
        surface: 'dirt',
        label: 'Timberline Dirt Stage',
        gripMult: 0.76,
        speedMult: 0.95,
        widthBonus: 2.0,
      },
      {
        span: [0.38, 0.50],
        surface: 'boardwalk',
        label: 'Gorge Timber Bridge',
        gripMult: 0.92,
        speedMult: 1.01,
      },
      {
        span: [0.66, 0.80],
        surface: 'ice',
        label: 'Glacier Ice Pass',
        gripMult: 0.62,
        speedMult: 0.98,
        widthBonus: 3.0,
      },
    ],
    boostPads: [0.11, 0.56, 0.87],
  },
  canyon: {
    id: 'canyon',
    name: 'Redline Canyon',
    subtitle: 'Sandstone river wash · mesa dirt hairpins · cavern tunnel',
    badge: 'DESERT CANYON',
    surfaceLabel: 'Sunbaked Asphalt',
    defaultSurface: 'redrock',
    points: [
      [0, -345], [175, -325], [320, -235], [370, -85], [260, 25], [155, 115],
      [275, 250], [95, 360], [-105, 315], [-265, 225], [-365, 65], [-255, -80],
      [-310, -205], [-150, -280],
    ],
    elevationAmp: 9.2,
    elevationFreq: 2,
    bridgeSpan: [0.18, 0.28],
    tunnelSpan: [0.76, 0.85],
    zones: [
      {
        span: [0.29, 0.43],
        surface: 'sandstone',
        label: 'Sandstone Canyon Wash',
        gripMult: 0.83,
        speedMult: 0.97,
        widthBonus: 4.5,
      },
      {
        span: [0.55, 0.68],
        surface: 'dirt',
        label: 'Mesa Dirt Switchback',
        gripMult: 0.77,
        speedMult: 0.95,
      },
    ],
    boostPads: [0.15, 0.49, 0.89],
  },
  jungle: {
    id: 'jungle',
    name: 'Emerald Jungle',
    subtitle: 'Canopy timber bridge · riverbed mud hairpin · ancient mossy temple',
    badge: 'RAINFOREST',
    surfaceLabel: 'Temple Stone',
    defaultSurface: 'mossstone',
    points: [
      [0, -345], [165, -330], [315, -245], [355, -90], [210, -15], [330, 125],
      [245, 285], [85, 225], [-30, 345], [-195, 315], [-335, 195], [-245, 55],
      [-365, -65], [-275, -235], [-135, -295],
    ],
    elevationAmp: 7.4,
    elevationFreq: 3,
    bridgeSpan: [0.44, 0.56],
    tunnelSpan: [0.74, 0.83],
    zones: [
      {
        span: [0.18, 0.33],
        surface: 'dirt',
        label: 'Riverbed Mud Trail',
        gripMult: 0.74,
        speedMult: 0.94,
        widthBonus: 4.5,
      },
      {
        span: [0.44, 0.56],
        surface: 'boardwalk',
        label: 'Canopy Timber Bridge',
        gripMult: 0.93,
        speedMult: 1.02,
      },
      {
        span: [0.72, 0.84],
        surface: 'tarmac',
        label: 'Temple Ruins Tunnel',
        gripMult: 1.03,
        speedMult: 1.01,
      },
    ],
    boostPads: [0.10, 0.50, 0.90],
  },
};

export const TRACK_LIST: TrackDefinition[] = [
  TRACKS.coast,
  TRACKS.city,
  TRACKS.alpine,
  TRACKS.canyon,
  TRACKS.jungle,
];

export const TUNE_PARTS: { id: TunePartId; label: string; desc: string; max: number }[] = [
  { id: 'engine', label: 'Engine Block', desc: 'Raises peak combustion output and top speed', max: 3 },
  { id: 'turbo', label: 'Twin Turbo', desc: 'Boosts mid-range torque and acceleration pull', max: 3 },
  { id: 'transmission', label: 'Gearbox', desc: 'Crisper short ratios for rapid corner exits', max: 3 },
  { id: 'handling', label: 'Steering Rack', desc: 'Sharpens turn-in bite and steering speed', max: 3 },
  { id: 'grip', label: 'Aero Downforce', desc: 'High-speed cornering stability and traction', max: 3 },
  { id: 'tyres', label: 'Semi-Slick Tyres', desc: 'Mechanical bite under hard braking and turns', max: 3 },
  { id: 'suspension', label: 'Coilover Kit', desc: 'Controlled weight transfer and drift transitions', max: 3 },
  { id: 'brakes', label: 'Carbon Brakes', desc: 'Cuts braking distance into tight hairpins', max: 3 },
  { id: 'nitro', label: 'Nitrous Core', desc: 'Expands boost tank and improves passive regen', max: 3 },
];

export function upgradeCost(level: number): number {
  return 180 * (level + 1) * (level + 1);
}

export function repairCost(damage: number): number {
  return Math.max(25, Math.round(damage * 4.5));
}

export function defaultTuneMap(): TuneMap {
  return {
    engine: 0,
    turbo: 0,
    transmission: 0,
    handling: 0,
    grip: 0,
    tyres: 0,
    suspension: 0,
    brakes: 0,
    nitro: 0,
  };
}

export function defaultCustomization(paint = 0): CarCustomization {
  return {
    paint,
    rimStyle: 0,
    spoilerStyle: 0,
    bodyKit: 0,
    decal: 0,
    raceNumber: 0,
    rideHeight: 0,
    tint: 0,
    underglow: 0,
  };
}

export function cleanCustomization(raw?: Partial<CarCustomization> | null): CarCustomization {
  const d = defaultCustomization();
  if (!raw || typeof raw !== 'object') return d;
  return {
    paint: clamp(Number(raw.paint) || 0, 0, PAINT_PALETTE.length - 1),
    rimStyle: clamp(Number(raw.rimStyle) || 0, 0, RIM_STYLES.length - 1),
    spoilerStyle: clamp(Number(raw.spoilerStyle) || 0, 0, SPOILER_STYLES.length - 1),
    bodyKit: clamp(Number(raw.bodyKit) || 0, 0, BODY_KITS.length - 1),
    decal: clamp(Number(raw.decal) || 0, 0, DECAL_STYLES.length - 1),
    raceNumber: clamp(Number(raw.raceNumber) || 0, 0, RACE_NUMBERS.length - 1),
    rideHeight: clamp(Number(raw.rideHeight) || 0, -2, 2),
    tint: raw.tint ? 1 : 0,
    underglow: clamp(Number(raw.underglow) || 0, 0, UNDERGLOW_STYLES.length - 1),
  };
}

export function computeTunedSpec(base: CarBaseSpec, tune: TuneMap): TunedCarSpec {
  return {
    ...base,
    max: base.max * (1 + tune.engine * 0.035 + tune.transmission * 0.008),
    acc: base.acc * (1 + tune.turbo * 0.07 + tune.transmission * 0.032),
    steer: base.steer * (1 + tune.handling * 0.055 + tune.suspension * 0.018),
    grip: base.grip * (1 + tune.grip * 0.045 + tune.tyres * 0.065 + tune.suspension * 0.025),
    brake: base.brake * (1 + tune.brakes * 0.14),
    drift: base.drift * (1 + tune.suspension * 0.025),
    nitroCapacity: base.nitro + tune.nitro * 12,
    nitroRecharge: 2 + tune.nitro * 0.28,
  };
}

export function driverLevel(xp: number): number {
  return 1 + Math.floor(Math.max(0, Number(xp) || 0) / 900);
}

export function driverLevelProgress(xp: number): number {
  return (Math.max(0, Number(xp) || 0) % 900) / 900;
}

export function formatLapTime(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds < 0) {
    return '--:--.--';
  }
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const cs = Math.floor((seconds * 100) % 100);
  return `${m}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export function formatDelta(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return '0.00s';
  const sign = seconds <= 0 ? '-' : '+';
  return `${sign}${Math.abs(seconds).toFixed(2)}s`;
}

export const DAILY_CHALLENGES = [
  { id: 'races' as const, label: 'Complete 1 Race', target: 1, reward: 120 },
  { id: 'podiums' as const, label: 'Score 2 Podiums', target: 2, reward: 300 },
  { id: 'drift' as const, label: 'Earn 1,000 Drift Pts', target: 1000, reward: 250 },
];

export const WEEKLY_CHALLENGES = [
  { id: 'races' as const, label: 'Complete 5 Races', target: 5, reward: 500 },
  { id: 'podiums' as const, label: 'Score 3 Podiums', target: 3, reward: 450 },
  { id: 'drift' as const, label: 'Earn 6,000 Drift Pts', target: 6000, reward: 500 },
];
