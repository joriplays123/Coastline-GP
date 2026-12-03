import {
  CARS,
  cleanCustomization,
  DAILY_CHALLENGES,
  defaultTuneMap,
  TUNE_PARTS,
  WEEKLY_CHALLENGES,
} from './data';
import type {
  CarCustomization,
  CareerProfile,
  GhostRecord,
  LightingPreset,
  SavedDesign,
  SeasonPassState,
  TrackId,
  TuneMap,
  WeatherPreset,
} from './types';

const KEYS = {
  CAREER: 'coastline_gp_reforged_career_v2',
  SEASON_PASS: 'coastline_gp_season_pass_v1',
  TUNE: 'coastline_gp_stage_tuning_v1',
  OWNED_PARTS: 'coastline_gp_reforged_owned_v1',
  CUSTOM: 'coastline_gp_custom_parts_v1',
  DESIGNS: 'coastline_gp_saved_designs_v1',
  OWNED_CARS: 'coastline_gp_owned_cars_v1',
  DAMAGE: 'coastline_gp_vehicle_damage_v1',
  TRACK: 'coastline_gp_track',
  REVERSE: 'coastline_gp_reverse_v1',
  LIGHTING: 'coastline_gp_reforged_lighting',
  WEATHER: 'coastline_gp_weather_v1',
  SELECTED_CAR: 'coastline_gp_selected_car_v1',
  MUTED: 'coastline_gp_muted_v1',
} as const;

export function safeRead(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function safeWrite(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // ignore storage quota / privacy errors
  }
}

function getDailyStamp(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getWeekStamp(): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function loadCareer(): CareerProfile {
  const dailyStamp = getDailyStamp();
  const weeklyStamp = getWeekStamp();
  const base: CareerProfile = {
    driverName: 'Driver',
    credits: 850,
    races: 0,
    wins: 0,
    podiums: 0,
    earned: 0,
    xp: 0,
    records: {},
    dailyStamp,
    daily: { races: 0, podiums: 0, drift: 0, claimed: {} },
    weeklyStamp,
    weekly: { races: 0, podiums: 0, drift: 0, claimed: {} },
  };
  try {
    const raw = JSON.parse(safeRead(KEYS.CAREER) || 'null');
    if (raw && typeof raw === 'object') {
      Object.assign(base, raw);
      base.credits = Math.max(0, Math.min(10_000_000, Number(raw.credits) || 0));
      base.xp = Math.max(0, Number(raw.xp) || 0);
      base.driverName = typeof raw.driverName === 'string' && raw.driverName.trim() ? raw.driverName.trim().slice(0, 16) : 'Driver';
      base.records = raw.records && typeof raw.records === 'object' ? raw.records : {};
    }
  } catch {
    // use defaults
  }
  if (base.dailyStamp !== dailyStamp) {
    base.dailyStamp = dailyStamp;
    base.daily = { races: 0, podiums: 0, drift: 0, claimed: {} };
  }
  if (base.weeklyStamp !== weeklyStamp) {
    base.weeklyStamp = weeklyStamp;
    base.weekly = { races: 0, podiums: 0, drift: 0, claimed: {} };
  }
  return base;
}

export function saveCareer(career: CareerProfile): void {
  safeWrite(KEYS.CAREER, JSON.stringify(career));
}

export function evaluateChallenges(
  career: CareerProfile,
  rank: number,
  driftScore: number,
  isTeamRace: boolean
): string[] {
  const ds = getDailyStamp();
  const ws = getWeekStamp();
  if (career.dailyStamp !== ds) {
    career.dailyStamp = ds;
    career.daily = { races: 0, podiums: 0, drift: 0, claimed: {} };
  }
  if (career.weeklyStamp !== ws) {
    career.weeklyStamp = ws;
    career.weekly = { races: 0, podiums: 0, drift: 0, claimed: {} };
  }
  const d = Math.round(driftScore);
  career.daily.races += 1;
  career.weekly.races += 1;
  if (isTeamRace && rank <= 3) {
    career.daily.podiums += 1;
    career.weekly.podiums += 1;
  }
  career.daily.drift += d;
  career.weekly.drift += d;

  const cleared: string[] = [];
  for (const ch of DAILY_CHALLENGES) {
    if ((career.daily[ch.id] || 0) >= ch.target && !career.daily.claimed[ch.id]) {
      career.daily.claimed[ch.id] = true;
      career.credits += ch.reward;
      career.earned += ch.reward;
      cleared.push(`Daily: ${ch.label} (+${ch.reward} CR)`);
    }
  }
  for (const ch of WEEKLY_CHALLENGES) {
    if ((career.weekly[ch.id] || 0) >= ch.target && !career.weekly.claimed[ch.id]) {
      career.weekly.claimed[ch.id] = true;
      career.credits += ch.reward;
      career.earned += ch.reward;
      cleared.push(`Weekly: ${ch.label} (+${ch.reward} CR)`);
    }
  }
  return cleared;
}

export function loadOwnedCars(): Record<number, boolean> {
  const map: Record<number, boolean> = {};
  try {
    const raw = JSON.parse(safeRead(KEYS.OWNED_CARS) || '{}');
    if (raw && typeof raw === 'object') {
      for (const k of Object.keys(raw)) {
        if (raw[k]) map[Number(k)] = true;
      }
    }
  } catch {
    // ignore
  }
  for (let i = 0; i < Math.min(8, CARS.length); i++) {
    map[i] = true;
  }
  return map;
}

export function saveOwnedCars(owned: Record<number, boolean>): void {
  safeWrite(KEYS.OWNED_CARS, JSON.stringify(owned));
}

export function loadAllTunes(): Record<number, TuneMap> {
  const res: Record<number, TuneMap> = {};
  try {
    const raw = JSON.parse(safeRead(KEYS.TUNE) || '{}');
    if (raw && typeof raw === 'object') {
      for (const k of Object.keys(raw)) {
        const idx = Number(k);
        const t = defaultTuneMap();
        for (const p of TUNE_PARTS) {
          t[p.id] = Math.max(0, Math.min(p.max, Number(raw[k]?.[p.id]) || 0));
        }
        res[idx] = t;
      }
    }
  } catch {
    // ignore
  }
  return res;
}

export function saveAllTunes(tunes: Record<number, TuneMap>): void {
  safeWrite(KEYS.TUNE, JSON.stringify(tunes));
}

export function loadOwnedTuneParts(tunes: Record<number, TuneMap>): Record<number, TuneMap> {
  const res: Record<number, TuneMap> = {};
  try {
    const raw = JSON.parse(safeRead(KEYS.OWNED_PARTS) || '{}');
    if (raw && typeof raw === 'object') {
      for (const k of Object.keys(raw)) {
        const idx = Number(k);
        const t = defaultTuneMap();
        for (const p of TUNE_PARTS) {
          t[p.id] = Math.max(0, Math.min(p.max, Number(raw[k]?.[p.id]) || 0));
        }
        res[idx] = t;
      }
    }
  } catch {
    // ignore
  }
  // Ensure fitted upgrades are always marked owned
  for (const k of Object.keys(tunes)) {
    const idx = Number(k);
    const base = res[idx] || defaultTuneMap();
    for (const p of TUNE_PARTS) {
      base[p.id] = Math.max(base[p.id], tunes[idx][p.id]);
    }
    res[idx] = base;
  }
  return res;
}

export function saveOwnedTuneParts(owned: Record<number, TuneMap>): void {
  safeWrite(KEYS.OWNED_PARTS, JSON.stringify(owned));
}

export function loadCustomizations(): Record<number, CarCustomization> {
  const res: Record<number, CarCustomization> = {};
  try {
    const raw = JSON.parse(safeRead(KEYS.CUSTOM) || '{}');
    if (raw && typeof raw === 'object') {
      for (const k of Object.keys(raw)) {
        res[Number(k)] = cleanCustomization(raw[k]);
      }
    }
  } catch {
    // ignore
  }
  return res;
}

export function saveCustomizations(map: Record<number, CarCustomization>): void {
  safeWrite(KEYS.CUSTOM, JSON.stringify(map));
}

export function loadSavedDesigns(): Record<number, SavedDesign[]> {
  const res: Record<number, SavedDesign[]> = {};
  try {
    const raw = JSON.parse(safeRead(KEYS.DESIGNS) || '{}');
    if (raw && typeof raw === 'object') {
      for (const k of Object.keys(raw)) {
        if (Array.isArray(raw[k])) {
          res[Number(k)] = raw[k].slice(0, 5).map((item: Partial<SavedDesign>, i: number) => ({
            id: typeof item.id === 'string' ? item.id : `build_${i}`,
            name: typeof item.name === 'string' ? item.name.slice(0, 24) : `Build ${i + 1}`,
            custom: cleanCustomization(item.custom),
          }));
        }
      }
    }
  } catch {
    // ignore
  }
  return res;
}

export function saveSavedDesigns(designs: Record<number, SavedDesign[]>): void {
  safeWrite(KEYS.DESIGNS, JSON.stringify(designs));
}

export function loadDamageMap(): Record<number, number> {
  const res: Record<number, number> = {};
  try {
    const raw = JSON.parse(safeRead(KEYS.DAMAGE) || '{}');
    if (raw && typeof raw === 'object') {
      for (const k of Object.keys(raw)) {
        res[Number(k)] = Math.max(0, Math.min(100, Number(raw[k]) || 0));
      }
    }
  } catch {
    // ignore
  }
  return res;
}

export function saveDamageMap(damage: Record<number, number>): void {
  safeWrite(KEYS.DAMAGE, JSON.stringify(damage));
}

export function ghostStorageKey(trackId: TrackId, reverse: boolean): string {
  return `coastline_gp_tt_ghost_track_${trackId}${reverse ? '_rev' : ''}_v2`;
}

export function loadGhostRecord(trackId: TrackId, reverse: boolean): GhostRecord | null {
  try {
    const raw = JSON.parse(safeRead(ghostStorageKey(trackId, reverse)) || 'null');
    if (raw && Array.isArray(raw.samples) && raw.samples.length > 2 && Number.isFinite(raw.bestLap)) {
      return raw as GhostRecord;
    }
  } catch {
    // ignore
  }
  return null;
}

export function saveGhostRecord(record: GhostRecord): void {
  safeWrite(ghostStorageKey(record.trackId, record.reverse), JSON.stringify(record));
}

export function loadInitialPrefs(): {
  trackId: TrackId;
  reverse: boolean;
  lighting: LightingPreset;
  weather: WeatherPreset;
  selectedCar: number;
  muted: boolean;
} {
  const t = safeRead(KEYS.TRACK);
  const trackId: TrackId =
    t === 'coast' || t === 'city' || t === 'alpine' || t === 'canyon' || t === 'jungle'
      ? t
      : 'coast';
  const reverse = safeRead(KEYS.REVERSE) === '1';
  const l = safeRead(KEYS.LIGHTING);
  const lighting: LightingPreset = l === 'day' || l === 'sunset' || l === 'night' ? l : 'sunset';
  const w = safeRead(KEYS.WEATHER);
  const weather: WeatherPreset = w === 'clear' || w === 'rain' || w === 'fog' ? w : 'clear';
  const selectedCar = Math.max(0, Math.min(CARS.length - 1, Number(safeRead(KEYS.SELECTED_CAR)) || 0));
  const muted = safeRead(KEYS.MUTED) === '1';
  return { trackId, reverse, lighting, weather, selectedCar, muted };
}

export function persistTrackPref(trackId: TrackId, reverse: boolean): void {
  safeWrite(KEYS.TRACK, trackId);
  safeWrite(KEYS.REVERSE, reverse ? '1' : '0');
}

export function persistLightingPref(lighting: LightingPreset): void {
  safeWrite(KEYS.LIGHTING, lighting);
}

export function persistWeatherPref(weather: WeatherPreset): void {
  safeWrite(KEYS.WEATHER, weather);
}

export function persistSelectedCarPref(carIndex: number): void {
  safeWrite(KEYS.SELECTED_CAR, String(carIndex));
}

export function persistMutedPref(muted: boolean): void {
  safeWrite(KEYS.MUTED, muted ? '1' : '0');
}

export function loadSeasonPass(): SeasonPassState {
  const base: SeasonPassState = {
    xp: 0,
    proUnlocked: false,
    claimedFree: {},
    claimedPro: {},
  };
  try {
    const raw = JSON.parse(safeRead(KEYS.SEASON_PASS) || 'null');
    if (raw && typeof raw === 'object') {
      base.xp = Math.max(0, Number(raw.xp) || 0);
      base.proUnlocked = !!raw.proUnlocked;
      base.claimedFree = raw.claimedFree && typeof raw.claimedFree === 'object' ? raw.claimedFree : {};
      base.claimedPro = raw.claimedPro && typeof raw.claimedPro === 'object' ? raw.claimedPro : {};
    }
  } catch {
    // ignore
  }
  return base;
}

export function saveSeasonPass(pass: SeasonPassState): void {
  safeWrite(KEYS.SEASON_PASS, JSON.stringify(pass));
}

