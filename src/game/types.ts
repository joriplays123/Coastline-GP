export type TrackId = 'coast' | 'city' | 'alpine' | 'canyon' | 'jungle';

export type RaceMode =
  | 'grandprix'
  | 'championship'
  | 'timetrial'
  | 'challenge'
  | 'freedrive'
  | 'multiplayer';

export type LightingPreset = 'day' | 'sunset' | 'night';
export type WeatherPreset = 'clear' | 'rain' | 'fog';

export type GameState =
  | 'title'
  | 'garage'
  | 'countdown'
  | 'racing'
  | 'finished';

export type ScreenView =
  | 'home'
  | 'race'
  | 'garage'
  | 'workshop'
  | 'season'
  | 'multiplayer'
  | 'career';

export type TunePartId =
  | 'engine'
  | 'turbo'
  | 'transmission'
  | 'handling'
  | 'grip'
  | 'tyres'
  | 'suspension'
  | 'brakes'
  | 'nitro';

export type TuneMap = Record<TunePartId, number>;

export interface CarBaseSpec {
  id: number;
  name: string;
  tag: string;
  max: number;
  acc: number;
  steer: number;
  grip: number;
  drift: number;
  brake: number;
  nitro: number;
  st: [number, number, number, number]; // Speed, Accel, Handling, Drift (1-5 display bars)
  kind: 0 | 1 | 2 | 3;
  unlockCost?: number;
  unlockLevel?: number;
  passTier?: number;
  passPro?: boolean;
}

export interface TunedCarSpec extends CarBaseSpec {
  nitroCapacity: number;
  nitroRecharge: number;
}

export interface CarCustomization {
  paint: number;
  rimStyle: number; // 0..3
  spoilerStyle: number; // 0..2
  bodyKit: number; // 0..2
  decal: number; // 0..3
  raceNumber: number; // 0..5
  rideHeight: number; // -2..2
  tint: number; // 0 | 1
  underglow: number; // 0..2 (0 = subtle match, 1 = cyan neon, 2 = amber neon)
}

export interface SavedDesign {
  id: string;
  name: string;
  custom: CarCustomization;
}

export type SurfaceType =
  | 'tarmac'
  | 'gravel'
  | 'redrock'
  | 'mossstone'
  | 'boardwalk'
  | 'dirt'
  | 'ice'
  | 'sandstone'
  | 'glass';

export interface TrackZoneSpec {
  span: [number, number];
  surface: SurfaceType;
  label: string;
  gripMult: number;
  speedMult: number;
  widthBonus?: number;
}

export interface TrackDefinition {
  id: TrackId;
  name: string;
  subtitle: string;
  badge: string;
  surfaceLabel: string;
  defaultSurface: SurfaceType;
  points: [number, number][];
  elevationAmp: number;
  elevationFreq: number;
  bridgeSpan?: [number, number]; // normalized 0..1 track progress span
  tunnelSpan?: [number, number];
  zones: TrackZoneSpec[];
  boostPads: number[]; // normalized 0..1 positions along track
}

export interface TrackRecord {
  bestLap?: number;
  bestRace?: number;
  car?: string;
}

export interface ChallengeBucket {
  races: number;
  podiums: number;
  drift: number;
  claimed: Record<string, boolean>;
}

export interface CareerProfile {
  driverName: string;
  credits: number;
  races: number;
  wins: number;
  podiums: number;
  earned: number;
  xp: number;
  records: Partial<Record<TrackId, TrackRecord>>;
  dailyStamp: string;
  daily: ChallengeBucket;
  weeklyStamp: string;
  weekly: ChallengeBucket;
}

export interface GhostSample {
  t: number;
  x: number;
  y: number;
  z: number;
  h: number;
  progress: number;
}

export interface GhostRecord {
  trackId: TrackId;
  reverse: boolean;
  carIndex: number;
  carName: string;
  bestLap: number;
  samples: GhostSample[];
}

export interface ControlInputs {
  thr: number;
  brk: number;
  steer: number;
  drift: boolean;
  nitro: boolean;
}

export interface HudSnapshot {
  state: GameState;
  paused: boolean;
  speedKmh: number;
  gear: string;
  rpmRatio: number;
  position: number;
  totalRacers: number;
  lap: number;
  totalLaps: number;
  raceTime: number;
  currentLapTime: number;
  bestLapTime: number;
  nitro: number;
  nitroCapacity: number;
  nitroActive: boolean;
  driftScore: number;
  driftChain: number;
  drifting: boolean;
  drafting: boolean;
  airborne: boolean;
  reversing: boolean;
  offTrack: boolean;
  wrongWay: boolean;
  surfaceType: SurfaceType;
  surfaceLabel: string;
  damage: number;
  countdownStep: number; // 3,2,1,0 (GO)
  bannerText: string;
  subBannerText: string;
  ghostEnabled: boolean;
  ghostHasRecord: boolean;
  ghostDelta: number | null; // negative = ahead of ghost, positive = behind
  camMode: number;
  muted: boolean;
  championshipRound: number;
  championshipRoundsTotal: number;
}

export interface RaceResultEntry {
  id: string;
  name: string;
  carName: string;
  isPlayer: boolean;
  isRemote?: boolean;
  rank: number;
  finishTime: number | null;
  bestLap: number | null;
  topSpeedKmh: number;
  driftScore: number;
  champRoundPoints?: number;
  champTotalPoints?: number;
}

export interface RaceRewardSummary {
  base: number;
  drift: number;
  pickupsAward: number;
  challengeBonus: number;
  award: number;
  xpAward: number;
  seasonXpAward: number;
  newRecordLap: boolean;
  newRecordRace: boolean;
  challengeCleared?: string[];
}

export interface SeasonPassReward {
  type: 'credits' | 'car';
  label: string;
  credits?: number;
  carIndex?: number;
}

export interface SeasonPassTier {
  tier: number;
  free: SeasonPassReward;
  pro: SeasonPassReward;
}

export interface SeasonPassState {
  xp: number;
  proUnlocked: boolean;
  claimedFree: Record<number, boolean>;
  claimedPro: Record<number, boolean>;
}

export interface MultiplayerLobbyMember {
  id: string;
  name: string;
  carIndex: number;
  custom: CarCustomization;
  ready: boolean;
  isHost: boolean;
}

export interface MultiplayerRoomState {
  code: string;
  hostId: string;
  trackId: TrackId;
  reverse: boolean;
  lighting: LightingPreset;
  weather: WeatherPreset;
  laps: number;
  fillAI: boolean;
  phase: 'lobby' | 'countdown' | 'racing';
  members: MultiplayerLobbyMember[];
  rematchVotes?: string[];
}
