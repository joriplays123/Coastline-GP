import { TRACK_HALF_WIDTH, TRACK_SEGMENTS } from './data';
import type { CarRig } from './carBuilder';
import type { ControlInputs, GhostSample, SurfaceType, TunedCarSpec, WeatherPreset } from './types';
import type { TrackWorld } from './worldBuilder';

export interface RacerState {
  id: string;
  name: string;
  carIndex: number;
  isPlayer: boolean;
  isAI: boolean;
  remote: boolean;
  dropped: boolean;
  spec: TunedCarSpec;
  rig: CarRig;
  x: number;
  y: number;
  z: number;
  h: number;
  pitch: number;
  bank: number;
  surface: SurfaceType;
  surfaceLabel: string;
  surfaceGripMult: number;
  surfaceSpeedMult: number;
  lastBoostPad: number;
  vx: number;
  vz: number;
  vf: number;
  vl: number;
  steerS: number;
  idx: number;
  u: number;
  maxU: number;
  maxFine: number;
  lat: number;
  off: boolean;
  wrongWay: boolean;
  laps: number;
  nextGate: number;
  cpShown: number;
  lapStart: number;
  best: number;
  lapTimes: number[];
  finished: boolean;
  finishTime: number | null;
  top: number;
  nitro: number;
  nitroOn: boolean;
  drifting: boolean;
  driftScore: number;
  chain: number;
  drafting: boolean;
  braking: boolean;
  reversing: boolean;
  damage: number;
  pickupBonus: number;
  jumpTimer: number;
  jumpDuration: number;
  jumpPeak: number;
  jumpHeight: number;
  jumpCooldown: number;
  lastRamp: number;
  stuck: number;
  skill: number;
  aiRubber: number;
  aiDriftCooldown: number;
  laneBase: number;
  lane: number;
  // Remote interpolation targets
  rx?: number;
  ry?: number;
  rz?: number;
  rh?: number;
  rvf?: number;
  rnitro?: boolean;
  rdrift?: boolean;
}

export function wrapAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export interface StepEvents {
  wallHitIntensity: number;
  rampLaunched: boolean;
  driftBanked: number;
}

export function stepCar(
  r: RacerState,
  inp: ControlInputs,
  dt: number,
  weather: WeatherPreset,
  isMultiplayer: boolean,
  allRacers: RacerState[],
  onDamage: (r: RacerState, amt: number) => void
): StepEvents {
  const events: StepEvents = {
    wallHitIntensity: 0,
    rampLaunched: false,
    driftBanked: 0,
  };

  const s = r.spec;
  r.steerS += (inp.steer - r.steerS) * Math.min(1, dt * 9.5);

  let fx = Math.sin(r.h);
  let fz = Math.cos(r.h);
  let rx = Math.cos(r.h);
  let rz = -Math.sin(r.h);
  let vf = r.vx * fx + r.vz * fz;

  // Nitro boost
  r.nitroOn = !!inp.nitro && r.nitro > 0 && vf > 5;
  const nitroCap = s.nitroCapacity || s.nitro || 100;
  if (r.nitroOn) {
    r.nitro = Math.max(0, r.nitro - 32 * dt);
  } else {
    r.nitro = Math.min(nitroCap, r.nitro + (s.nitroRecharge || 2) * dt);
  }

  // Drift state
  const wantDrift =
    !!inp.drift &&
    vf > 22 &&
    (Math.abs(r.steerS) > 0.22 || (r.drifting && Math.abs(r.vl) > 4.5));
  r.drifting = wantDrift;

  // Steering (inverts smoothly when reversing)
  const sf = Math.min(1, Math.abs(vf) / 11);
  const dir = vf >= -0.4 ? 1 : -1;
  const rate = s.steer * (r.drifting ? 1.32 : 1) / (1 + (Math.abs(vf) / s.max) * 0.52);
  r.h += r.steerS * rate * sf * dir * dt;

  fx = Math.sin(r.h);
  fz = Math.cos(r.h);
  rx = Math.cos(r.h);
  rz = -Math.sin(r.h);
  vf = r.vx * fx + r.vz * fz;
  let vl = r.vx * rx + r.vz * rz;

  const rainGrip = !isMultiplayer && weather === 'rain' ? 0.87 : 1;
  const wear = 1 - clamp((r.damage || 0) * 0.002, 0, 0.2);

  // Slipstream drafting check
  r.drafting = false;
  for (const other of allRacers) {
    if (other === r || other.dropped || other.finished) continue;
    const dx = other.x - r.x;
    const dz = other.z - r.z;
    const forward = dx * fx + dz * fz;
    const lateral = Math.abs(dx * rx + dz * rz);
    if (forward > 4 && forward < 25 && lateral < 3.6 && Math.abs(other.vf) > Math.max(8, vf - 10)) {
      r.drafting = true;
      break;
    }
  }

  const aiRubberMax = r.isAI ? clamp(r.aiRubber || 1, 0.88, 1.24) : 1;
  const aiRubberAcc = r.isAI ? clamp(0.95 + ((r.aiRubber || 1) - 0.95) * 1.25, 0.92, 1.32) : 1;
  const aiRubberGrip = r.isAI ? clamp(1 + Math.max(0, (r.aiRubber || 1) - 1) * 0.5, 1, 1.15) : 1;

  const maxS =
    s.max *
    wear *
    (r.nitroOn ? 1.3 : 1) *
    (r.drafting ? 1.045 : 1) *
    (r.off ? 0.52 : 1) *
    (r.surfaceSpeedMult || 1) *
    aiRubberMax;
  const acc = s.acc * wear * (r.nitroOn ? 1.82 : 1) * (r.drafting ? 1.12 : 1) * aiRubberAcc;

  r.braking = false;
  r.reversing = false;

  if (inp.thr > 0) {
    if (vf < -1) {
      // Braking out of reverse
      vf = Math.min(0, vf + (s.brake || 60) * dt);
      r.braking = true;
    } else if (vf < maxS) {
      vf += acc * inp.thr * dt * (1.15 - 0.9 * (Math.max(vf, 0) / maxS));
    }
  }

  if (vf > maxS) {
    vf = Math.max(maxS, vf - 30 * dt);
  }

  if (inp.brk > 0) {
    const brakePower =
      (s.brake || 60) *
      (1 - clamp((r.damage || 0) * 0.003, 0, 0.3)) *
      (!isMultiplayer && weather === 'rain' ? 0.92 : 1);
    if (vf > 1.2) {
      vf = Math.max(0, vf - brakePower * inp.brk * dt);
      r.braking = true;
    } else {
      // Smooth reverse gear once stopped
      const reverseMax = -24;
      vf = Math.max(reverseMax, vf - 26 * inp.brk * dt);
      r.reversing = true;
    }
  }

  // Rolling drag when coasting
  if (inp.thr <= 0 && inp.brk <= 0) {
    vf -= Math.sign(vf) * Math.min(Math.abs(vf), 14 * dt);
  }
  if (r.off) {
    vf -= Math.sign(vf) * Math.min(Math.abs(vf), 22 * dt);
  }

  const latGrip =
    (r.drifting ? s.drift : s.grip) *
    wear *
    rainGrip *
    (r.off ? 0.7 : 1) *
    (r.surfaceGripMult || 1) *
    aiRubberGrip;
  vl *= Math.exp(-latGrip * dt);

  if (r.drifting) {
    const pts = Math.abs(vl) * Math.abs(vf) * 0.16 * dt;
    r.chain += pts;
    r.nitro = Math.min(nitroCap, r.nitro + (14 + (r.drafting ? 4 : 0)) * dt);
  } else if (r.chain > 0) {
    r.driftScore += r.chain;
    if (r.chain > 110) {
      events.driftBanked = Math.round(r.chain);
      r.nitro = Math.min(nitroCap, r.nitro + 8);
    }
    r.chain = 0;
  }

  r.vf = vf;
  r.vl = vl;
  r.vx = fx * vf + rx * vl;
  r.vz = fz * vf + rz * vl;
  r.x += r.vx * dt;
  r.z += r.vz * dt;
  r.top = Math.max(r.top, Math.abs(vf));

  if (r.jumpCooldown > 0) r.jumpCooldown = Math.max(0, r.jumpCooldown - dt);
  if (r.jumpTimer > 0) {
    r.jumpTimer = Math.max(0, r.jumpTimer - dt);
    const phase = 1 - r.jumpTimer / Math.max(0.01, r.jumpDuration);
    r.jumpHeight = Math.sin(phase * Math.PI) * r.jumpPeak;
  } else {
    r.jumpHeight = 0;
  }

  void onDamage;
  return events;
}

export function locateRacer(
  r: RacerState,
  world: TrackWorld,
  isMultiplayer: boolean,
  onDamage: (r: RacerState, amt: number) => void
): { wallImpact: number; rampLaunched: boolean; boostPadHit: boolean } {
  const N = TRACK_SEGMENTS;
  const C = world.C;
  const T = world.T;
  const NR = world.NR;

  let best = 1e18;
  let bi = r.idx;
  for (let k = -24; k <= 36; k++) {
    const i = (r.idx + k + N) % N;
    const dx = r.x - C[i].x;
    const dz = r.z - C[i].z;
    const d = dx * dx + dz * dz;
    if (d < best) {
      best = d;
      bi = i;
    }
  }

  let d = bi - r.idx;
  if (d > N / 2) d -= N;
  if (d < -N / 2) d += N;
  r.idx = bi;
  r.u += d;
  if (r.u > r.maxU) r.maxU = r.u;

  const dx = r.x - C[bi].x;
  const dz = r.z - C[bi].z;
  r.lat = dx * NR[bi].x + dz * NR[bi].z;
  const along = (dx * T[bi].x + dz * T[bi].z) / world.SP;
  const fine = r.u + along;
  if (fine > r.maxFine) r.maxFine = fine;

  const segHalf = world.halfWidths[bi] ?? TRACK_HALF_WIDTH;
  const wallOff = segHalf + 8;

  // Height + pitch + banking superelevation from spline
  const hp = world.getHeightAndPitch(bi, along);
  r.bank = world.banks[bi] ?? 0;
  r.y = hp.y + clamp(r.lat, -wallOff, wallOff) * Math.sin(r.bank);
  r.pitch = hp.pitch;

  // Surface sector properties
  r.surface = world.segSurface[bi] ?? 'tarmac';
  r.surfaceLabel = world.segSurfaceLabel[bi] ?? 'Tarmac';
  r.surfaceGripMult = world.segGrip[bi] ?? 1;
  r.surfaceSpeedMult = world.segSpeed[bi] ?? 1;

  // Wrong-way detection (facing > 105 degrees opposite tangent while moving forward)
  const headingDot = Math.sin(r.h) * T[bi].x + Math.cos(r.h) * T[bi].z;
  r.wrongWay = r.vf > 6 && headingDot < -0.28;

  // Wall collision
  let wallImpact = 0;
  if (Math.abs(r.lat) > wallOff) {
    const sg = Math.sign(r.lat);
    const push = Math.abs(r.lat) - wallOff;
    r.x -= NR[bi].x * sg * push;
    r.z -= NR[bi].z * sg * push;

    const vn = (r.vx * NR[bi].x + r.vz * NR[bi].z) * sg;
    if (vn > 0) {
      r.vx -= NR[bi].x * sg * vn * 1.3;
      r.vz -= NR[bi].z * sg * vn * 1.3;
      r.vx *= 0.92;
      r.vz *= 0.92;
      if (vn > 6) {
        wallImpact = clamp(vn / 30, 0, 1);
        if (!isMultiplayer) {
          onDamage(r, clamp((vn - 5) * 0.58, 0, 18));
        }
      }
    }
    r.lat = sg * wallOff;
  }

  r.off = Math.abs(r.lat) > segHalf;

  // Road-embedded Neon Boost Pads
  let boostPadHit = false;
  let nearPad = -1;
  let nearPadDist = 99;
  for (const pid of world.boostPads) {
    const pdist = Math.min((bi - pid + N) % N, (pid - bi + N) % N);
    if (pdist < nearPadDist) {
      nearPadDist = pdist;
      nearPad = pid;
    }
  }
  if (
    nearPad >= 0 &&
    nearPadDist <= 1 &&
    r.lastBoostPad !== nearPad &&
    Math.abs(r.lat) < 5.0 &&
    r.vf > 10
  ) {
    r.lastBoostPad = nearPad;
    const surge = Math.max(r.vf, r.spec.max * 1.18);
    const fx = Math.sin(r.h);
    const fz = Math.cos(r.h);
    const rx = Math.cos(r.h);
    const rz = -Math.sin(r.h);
    r.vf = surge;
    r.vx = fx * surge + rx * r.vl;
    r.vz = fz * surge + rz * r.vl;
    const cap = r.spec.nitroCapacity || r.spec.nitro || 100;
    r.nitro = Math.min(cap, r.nitro + 24);
    boostPadHit = true;
  }
  if (nearPadDist > 5) r.lastBoostPad = -1;

  // Boost ramps
  let rampLaunched = false;
  let nearby = -1;
  let nearDist = 99;
  for (const id of world.ramps) {
    const dist = Math.min((bi - id + N) % N, (id - bi + N) % N);
    if (dist < nearDist) {
      nearDist = dist;
      nearby = id;
    }
  }
  if (
    nearby >= 0 &&
    nearDist <= 2 &&
    r.lastRamp !== nearby &&
    Math.abs(r.vf) > 24 &&
    Math.abs(r.lat) < segHalf * 0.74 &&
    r.jumpCooldown <= 0
  ) {
    r.lastRamp = nearby;
    r.jumpTimer = 0.88;
    r.jumpDuration = 0.88;
    r.jumpPeak = clamp(0.85 + Math.abs(r.vf) * 0.036, 1.5, 2.75);
    r.jumpCooldown = 4;
    rampLaunched = true;
  }
  if (nearDist > 9) r.lastRamp = -1;

  return { wallImpact, rampLaunched, boostPadHit };
}

export type LapEvent =
  | { type: 'checkpoint'; sector: number }
  | { type: 'lap'; lapNumber: number; lapTime: number; isBest: boolean }
  | { type: 'finish'; lapTime: number; finishTime: number };

export function evaluateLapLogic(
  r: RacerState,
  raceTime: number,
  totalLaps: number,
  isFreeDrive: boolean
): LapEvent[] {
  const N = TRACK_SEGMENTS;
  const gates = [0.25, 0.5, 0.75, 1];
  const out: LapEvent[] = [];

  while (r.nextGate <= 4) {
    const target = r.laps * N + gates[r.nextGate - 1] * N;
    if (r.maxFine + 0.5 < target) break;

    if (r.nextGate < 4) {
      r.cpShown = r.nextGate;
      out.push({ type: 'checkpoint', sector: r.cpShown });
      r.nextGate++;
    } else {
      const lapTime = raceTime - r.lapStart;
      r.lapStart = raceTime;
      r.lapTimes.push(lapTime);
      const isBest = lapTime < r.best;
      if (isBest) r.best = lapTime;
      r.laps++;
      r.nextGate = 1;
      r.cpShown = 0;

      if (!isFreeDrive && r.laps >= totalLaps) {
        r.finished = true;
        r.finishTime = raceTime;
        out.push({ type: 'finish', lapTime, finishTime: raceTime });
        break;
      } else {
        out.push({ type: 'lap', lapNumber: r.laps + 1, lapTime, isBest });
      }
    }
  }
  return out;
}

export function computeAiInputs(
  r: RacerState,
  world: TrackWorld,
  racers: RacerState[],
  player: RacerState | null,
  dt: number
): ControlInputs {
  const N = TRACK_SEGMENTS;
  const C = world.C;
  const T = world.T;
  const NR = world.NR;

  // Find leading human racer (handles both solo and AI-filled multiplayer)
  let refRacer: RacerState | null = player;
  for (const o of racers) {
    if (!o.isAI && !o.dropped) {
      if (!refRacer || o.maxFine > refRacer.maxFine) {
        refRacer = o;
      }
    }
  }

  const gapSegs = refRacer ? refRacer.maxFine - r.maxFine : 0;
  const gapLaps = gapSegs / N;
  const refSpeedRatio = refRacer
    ? clamp(refRacer.spec.max / Math.max(1, r.spec.max), 0.94, 1.18)
    : 1;

  // Smooth adaptive rubber banding: catches back up briskly when behind, softens gently when ahead
  let targetRubber = refSpeedRatio;
  if (gapLaps > 0) {
    targetRubber *= 1 + clamp(gapLaps * 1.45, 0, 0.24);
  } else {
    targetRubber *= 1 + clamp(gapLaps * 0.65, -0.11, 0);
  }
  targetRubber = clamp(targetRubber, 0.89, 1.24);
  r.aiRubber = (r.aiRubber || 1) + (targetRubber - (r.aiRubber || 1)) * Math.min(1, dt * 1.8);

  const curHalf = world.halfWidths[r.idx] ?? TRACK_HALF_WIDTH;
  const laSteer = Math.round(5 + Math.abs(r.vf) * 0.14);
  const laMid = Math.round(9 + Math.abs(r.vf) * 0.2);
  const laFar = Math.round(16 + Math.abs(r.vf) * 0.26);

  const hNow = Math.atan2(T[r.idx].x, T[r.idx].z);
  const hMid = Math.atan2(T[(r.idx + laMid) % N].x, T[(r.idx + laMid) % N].z);
  const hFar = Math.atan2(T[(r.idx + laFar) % N].x, T[(r.idx + laFar) % N].z);
  const signedCurv = wrapAngle(hFar - hNow);
  const curv = Math.max(Math.abs(wrapAngle(hMid - hNow)), Math.abs(signedCurv));

  // Apex-hugging racing line (+ slight grid lane individuality)
  const apexBias = -Math.sign(signedCurv) * clamp(curv * 9.5, 0, curHalf * 0.45);
  let target = r.laneBase * 0.45 + apexBias;

  // Align for road-embedded neon boost pads ahead
  for (const pid of world.boostPads) {
    const ahead = (pid - r.idx + N) % N;
    if (ahead >= 2 && ahead <= 18) {
      target *= 0.22;
      break;
    }
  }

  // Dynamic overtaking around slower traffic ahead
  const sh = Math.sin(r.h);
  const ch = Math.cos(r.h);
  for (const o of racers) {
    if (o === r || o.dropped) continue;
    const dx = o.x - r.x;
    const dz = o.z - r.z;
    const fw = dx * sh + dz * ch;
    if (fw > 0 && fw < 34) {
      const sd = dx * ch - dz * sh;
      if (Math.abs(sd) < 5.0) {
        const goLeft = r.lat - sd < 0 ? r.lat + 6.8 : r.lat - 6.8;
        const alt = goLeft > curHalf - 3.2 ? r.lat - 6.8 : goLeft < -(curHalf - 3.2) ? r.lat + 6.8 : goLeft;
        target = alt;
        break;
      }
    }
  }

  target = clamp(target, -(curHalf - 3), curHalf - 3);
  r.lane += (target - r.lane) * Math.min(1, dt * 3.8);

  const i = (r.idx + laSteer) % N;
  const tx = C[i].x + NR[i].x * r.lane;
  const tz = C[i].z + NR[i].z * r.lane;
  const diff = wrapAngle(Math.atan2(tx - r.x, tz - r.z) - r.h);

  const cornerFactor = 1 - clamp(curv * 0.26, 0, 0.16);
  const ts = r.spec.max * r.skill * cornerFactor * (r.off ? 0.72 : 1) * (r.surfaceSpeedMult || 1);

  if (r.aiDriftCooldown > 0) r.aiDriftCooldown = Math.max(0, r.aiDriftCooldown - dt);
  const wantDrift =
    Math.abs(diff) > 0.34 &&
    r.vf > 38 &&
    !r.off &&
    Math.abs(r.lat) < curHalf * 0.72 &&
    r.aiDriftCooldown <= 0;
  if (!wantDrift && r.drifting) {
    r.aiDriftCooldown = 0.55;
  }

  const nearBattle = Math.abs(gapSegs) < 22;
  const wantNitro =
    curv < 0.18 &&
    Math.abs(diff) < 0.22 &&
    !r.off &&
    r.nitro > 32 &&
    (gapLaps > 0.012 || nearBattle || r.nitro > 84);

  const inp: ControlInputs = {
    thr: r.vf < ts + 3 || r.vf < 8 ? 1 : 0,
    brk: r.vf > ts + 11 || (Math.abs(diff) > 0.88 && r.vf > 30) ? 1 : 0,
    steer: clamp(diff * 2.55, -1, 1),
    drift: wantDrift,
    nitro: wantNitro,
  };

  if (Math.abs(r.vf) < 3.5) r.stuck += dt;
  else r.stuck = 0;

  if (r.stuck > 1.4) {
    const idx = r.idx;
    r.x = C[idx].x;
    r.y = C[idx].y;
    r.z = C[idx].z;
    r.h = Math.atan2(T[idx].x, T[idx].z);
    r.vx = r.vz = r.vf = r.vl = 0;
    r.stuck = 0;
  }

  return inp;
}

export function resolveCarCollisions(
  racers: RacerState[],
  isMultiplayer: boolean,
  onDamage: (r: RacerState, amt: number) => void
): number {
  let playerBump = 0;
  for (let a = 0; a < racers.length; a++) {
    for (let b = a + 1; b < racers.length; b++) {
      const p = racers[a];
      const q = racers[b];
      if (p.dropped || q.dropped) continue;
      if (Math.abs(p.y - q.y) > 3.5) continue;

      const wp = p.remote ? 0 : 1;
      const wq = q.remote ? 0 : 1;
      const wt = wp + wq;
      if (!wt) continue;

      const dx = q.x - p.x;
      const dz = q.z - p.z;
      const d = Math.hypot(dx, dz);
      const min = 3.6;
      if (d < min && d > 0.001) {
        const nx = dx / d;
        const nz = dz / d;
        const ov = min - d;
        p.x -= (nx * ov * wp) / wt;
        p.z -= (nz * ov * wp) / wt;
        q.x += (nx * ov * wq) / wt;
        q.z += (nz * ov * wq) / wt;

        const vn = (p.vx - q.vx) * nx + (p.vz - q.vz) * nz;
        if (vn > 0) {
          const kp = (1.2 * wp) / wt;
          const kq = (1.2 * wq) / wt;
          p.vx -= nx * vn * kp;
          p.vz -= nz * vn * kp;
          q.vx += nx * vn * kq;
          q.vz += nz * vn * kq;
          if (!p.remote) {
            p.vx *= 0.98;
            p.vz *= 0.98;
          }
          if (!q.remote) {
            q.vx *= 0.98;
            q.vz *= 0.98;
          }
          if (vn > 5) {
            if (!isMultiplayer) {
              onDamage(p, clamp((vn - 4) * 0.42, 0, 12));
              onDamage(q, clamp((vn - 4) * 0.42, 0, 12));
            }
            if (p.isPlayer || q.isPlayer) {
              playerBump = Math.max(playerBump, clamp(vn / 25, 0.2, 0.85));
            }
          }
        }
      }
    }
  }
  return playerBump;
}

export function sampleGhostAt(
  samples: GhostSample[],
  t: number
): { x: number; y: number; z: number; h: number; progress: number } | null {
  if (!samples || samples.length === 0) return null;
  if (t <= samples[0].t) return samples[0];
  const last = samples[samples.length - 1];
  if (t >= last.t) return last;

  let lo = 0;
  let hi = samples.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].t <= t) lo = mid;
    else hi = mid;
  }
  const a = samples[lo];
  const b = samples[hi];
  const frac = (t - a.t) / Math.max(0.0001, b.t - a.t);
  return {
    x: a.x + (b.x - a.x) * frac,
    y: a.y + (b.y - a.y) * frac,
    z: a.z + (b.z - a.z) * frac,
    h: a.h + wrapAngle(b.h - a.h) * frac,
    progress: a.progress + (b.progress - a.progress) * frac,
  };
}
