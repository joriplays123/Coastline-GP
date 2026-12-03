import * as THREE from 'three';
import {
  TRACK_HALF_WIDTH,
  TRACK_SEGMENTS,
  TRACKS,
} from './data';
import {
  createAsphaltTexture,
  createBoostPadTexture,
  createBuildingFacadeTexture,
  createFinishLineTexture,
  createStartBannerTexture,
  createTerrainTexture,
} from './textures';
import type { SurfaceType, TrackId } from './types';

export interface PickupItem {
  mesh: THREE.Group;
  gem: THREE.Mesh;
  ring: THREE.Mesh;
  credit: boolean;
  x: number;
  y: number;
  z: number;
  respawn: number;
  active: boolean;
  seed: number;
}

export interface TrackWorld {
  trackId: TrackId;
  reverse: boolean;
  group: THREE.Group;
  C: THREE.Vector3[];
  T: THREE.Vector3[];
  NR: { x: number; z: number }[];
  SP: number;
  halfWidths: number[];
  banks: number[];
  segSurface: SurfaceType[];
  segSurfaceLabel: string[];
  segGrip: number[];
  segSpeed: number[];
  ramps: number[];
  boostPads: number[];
  surfWaves: THREE.Mesh[];
  oceanMesh: THREE.Mesh | null;
  minimapTransform: (x: number, z: number, width: number) => [number, number];
  minimapPoints: [number, number][];
  getHeightAndPitch: (idx: number, alongFrac: number) => { y: number; pitch: number };
  dispose: () => void;
}

function wrapAng(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function buildTexturedRangeRibbon(
  C: THREE.Vector3[],
  NR: { x: number; z: number }[],
  banks: number[],
  o0Arr: number[],
  o1Arr: number[],
  yOffset: number,
  iStart: number,
  iEnd: number,
  repeatPerSeg = 0.25
): THREE.BufferGeometry {
  const N = C.length;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let v = 0;

  for (let i = iStart; i < iEnd; i++) {
    const j = (i + 1) % N;
    const a = C[i];
    const b = C[j];
    const na = NR[i];
    const nb = NR[j];
    const sa0 = o0Arr[i];
    const sa1 = o1Arr[i];
    const sb0 = o0Arr[j];
    const sb1 = o1Arr[j];
    const sinA = Math.sin(banks[i]);
    const sinB = Math.sin(banks[j]);
    const v0 = i * repeatPerSeg;
    const v1 = (i + 1) * repeatPerSeg;

    pos.push(
      a.x + na.x * sa0, a.y + yOffset + sa0 * sinA, a.z + na.z * sa0,
      a.x + na.x * sa1, a.y + yOffset + sa1 * sinA, a.z + na.z * sa1,
      b.x + nb.x * sb0, b.y + yOffset + sb0 * sinB, b.z + nb.z * sb0,
      b.x + nb.x * sb1, b.y + yOffset + sb1 * sinB, b.z + nb.z * sb1
    );
    uv.push(0, v0, 1, v0, 0, v1, 1, v1);
    idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    v += 4;
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function buildColoredRibbon(
  C: THREE.Vector3[],
  NR: { x: number; z: number }[],
  banks: number[],
  o0Arr: number[],
  o1Arr: number[],
  yOffset: number,
  colFn: (i: number) => THREE.Color
): THREE.BufferGeometry {
  const N = C.length;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  let v = 0;

  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    const a = C[i];
    const b = C[j];
    const na = NR[i];
    const nb = NR[j];
    const sa0 = o0Arr[i];
    const sa1 = o1Arr[i];
    const sb0 = o0Arr[j];
    const sb1 = o1Arr[j];
    const sinA = Math.sin(banks[i]);
    const sinB = Math.sin(banks[j]);
    const c = colFn(i);

    pos.push(
      a.x + na.x * sa0, a.y + yOffset + sa0 * sinA, a.z + na.z * sa0,
      a.x + na.x * sa1, a.y + yOffset + sa1 * sinA, a.z + na.z * sa1,
      b.x + nb.x * sb0, b.y + yOffset + sb0 * sinB, b.z + nb.z * sb0,
      b.x + nb.x * sb1, b.y + yOffset + sb1 * sinB, b.z + nb.z * sb1
    );
    for (let k = 0; k < 4; k++) col.push(c.r, c.g, c.b);
    idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    v += 4;
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function buildWallRibbon(
  C: THREE.Vector3[],
  NR: { x: number; z: number }[],
  banks: number[],
  offsetArr: number[],
  height: number,
  colA: THREE.Color,
  colB: THREE.Color
): THREE.BufferGeometry {
  const N = C.length;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  let v = 0;

  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    const a = C[i];
    const b = C[j];
    const na = NR[i];
    const nb = NR[j];
    const oa = offsetArr[i];
    const ob = offsetArr[j];
    const ya = oa * Math.sin(banks[i]);
    const yb = ob * Math.sin(banks[j]);
    const c = Math.floor(i / 6) % 2 === 0 ? colA : colB;

    pos.push(
      a.x + na.x * oa, a.y + ya - 0.15, a.z + na.z * oa,
      a.x + na.x * oa, a.y + ya + height, a.z + na.z * oa,
      b.x + nb.x * ob, b.y + yb - 0.15, b.z + nb.z * ob,
      b.x + nb.x * ob, b.y + yb + height, b.z + nb.z * ob
    );
    for (let k = 0; k < 4; k++) col.push(c.r, c.g, c.b);
    idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    v += 4;
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function buildTrackWorld(
  trackId: TrackId,
  reverse: boolean,
  maxAnisotropy: number
): TrackWorld {
  const def = TRACKS[trackId];
  const N = TRACK_SEGMENTS;
  const HALF = TRACK_HALF_WIDTH;
  const group = new THREE.Group();

  const flipSpan = (span: [number, number]): [number, number] =>
    reverse ? [1 - span[1], 1 - span[0]] : span;

  // Compute spline points; keep first point fixed as start line and reverse winding if toggled
  const rawPts = def.points.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const orderedPts = reverse ? [rawPts[0], ...rawPts.slice(1).reverse()] : rawPts;
  const curve = new THREE.CatmullRomCurve3(orderedPts, true, 'centripetal');
  const C = curve.getSpacedPoints(N);
  C.pop();

  const bridgeRange = def.bridgeSpan ? flipSpan(def.bridgeSpan) : null;

  // Apply smooth undulating elevation + arched bridge span; flatten smoothly near Start/Finish grid
  for (let i = 0; i < N; i++) {
    const u = i / N;
    const distFromStart = Math.min(i, N - i);
    const gridFlat = Math.min(1, Math.max(0, (distFromStart - 16) / 28));
    const smoothGate = gridFlat * gridFlat * (3 - 2 * gridFlat);
    let wave =
      (Math.sin(u * Math.PI * 2 * def.elevationFreq) * 0.65 +
        Math.sin(u * Math.PI * 2 * (def.elevationFreq * 2 - 1) + 0.9) * 0.35 +
        0.55) *
      def.elevationAmp;
    if (bridgeRange && u >= bridgeRange[0] && u <= bridgeRange[1]) {
      const bt = (u - bridgeRange[0]) / Math.max(0.01, bridgeRange[1] - bridgeRange[0]);
      wave += Math.sin(bt * Math.PI) * 6.5;
    }
    C[i].y = Math.max(0.05, wave * smoothGate);
  }

  const T: THREE.Vector3[] = [];
  const NR: { x: number; z: number }[] = [];
  for (let i = 0; i < N; i++) {
    const a = C[(i + N - 1) % N];
    const b = C[(i + 1) % N];
    const tx = b.x - a.x;
    const ty = b.y - a.y;
    const tz = b.z - a.z;
    const l3 = Math.hypot(tx, ty, tz) || 1;
    const l2 = Math.hypot(tx, tz) || 1;
    T.push(new THREE.Vector3(tx / l3, ty / l3, tz / l3));
    NR.push({ x: tz / l2, z: -tx / l2 });
  }

  let SP = 0;
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    SP += Math.hypot(C[j].x - C[i].x, C[j].z - C[i].z);
  }
  SP /= N;

  // Automatic smooth corner banking (superelevation)
  const rawCurv: number[] = new Array(N).fill(0);
  for (let i = 0; i < N; i++) {
    const prev = (i + N - 2) % N;
    const next = (i + 2) % N;
    const h0 = Math.atan2(T[prev].x, T[prev].z);
    const h1 = Math.atan2(T[next].x, T[next].z);
    rawCurv[i] = wrapAng(h1 - h0);
  }
  const banks: number[] = new Array(N).fill(0);
  for (let i = 0; i < N; i++) {
    let sum = 0;
    for (let k = -6; k <= 6; k++) {
      sum += rawCurv[(i + k + N) % N];
    }
    const avg = sum / 13;
    const distFromStart = Math.min(i, N - i);
    const gate = Math.min(1, Math.max(0, (distFromStart - 12) / 24));
    banks[i] = Math.max(-0.145, Math.min(0.145, -avg * 1.45 * gate));
  }

  // Per-segment surface zones & dynamic road width
  const segSurface: SurfaceType[] = new Array(N).fill(def.defaultSurface);
  const segSurfaceLabel: string[] = new Array(N).fill(def.surfaceLabel);
  const segGrip: number[] = new Array(N).fill(1.0);
  const segSpeed: number[] = new Array(N).fill(1.0);
  const halfWidths: number[] = new Array(N).fill(HALF);

  for (const z of def.zones) {
    const [u0, u1] = flipSpan(z.span);
    const i0 = Math.max(0, Math.floor(u0 * N));
    const i1 = Math.min(N - 1, Math.floor(u1 * N));
    for (let i = i0; i <= i1; i++) {
      segSurface[i] = z.surface;
      segSurfaceLabel[i] = z.label;
      segGrip[i] = z.gripMult;
      segSpeed[i] = z.speedMult;
    }
    if (z.widthBonus && z.widthBonus > 0) {
      const rampSegs = 10;
      for (let i = Math.max(0, i0 - rampSegs); i <= Math.min(N - 1, i1 + rampSegs); i++) {
        let f = 1;
        if (i < i0) f = (i - (i0 - rampSegs)) / rampSegs;
        else if (i > i1) f = ((i1 + rampSegs) - i) / rampSegs;
        const smooth = f * f * (3 - 2 * f);
        halfWidths[i] = Math.max(halfWidths[i], HALF + z.widthBonus * smooth);
      }
    }
  }

  const roadLeft = halfWidths.map((h) => -h);
  const roadRight = halfWidths.map((h) => h);
  const curbInL = halfWidths.map((h) => -h - 1.9);
  const curbInR = halfWidths.map((h) => h + 1.9);
  const wallL = halfWidths.map((h) => -(h + 8));
  const wallR = halfWidths.map((h) => h + 8);
  const embL = halfWidths.map((h) => -(h + 9.5));
  const embR = halfWidths.map((h) => h + 9.5);

  // Ground plane
  const groundTex = createTerrainTexture(trackId, maxAnisotropy);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(3200, 3200),
    new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: 0.94,
      metalness: 0.02,
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.15;
  ground.receiveShadow = true;
  group.add(ground);

  // Tropical coast ocean + sandy beach + animated surf bands
  const surfWaves: THREE.Mesh[] = [];
  let oceanMesh: THREE.Mesh | null = null;
  if (trackId === 'coast') {
    const sand = new THREE.Mesh(
      new THREE.PlaneGeometry(115, 2100),
      new THREE.MeshStandardMaterial({ color: 0xedd59d, roughness: 0.9, metalness: 0.02 })
    );
    sand.rotation.x = -Math.PI / 2;
    sand.position.set(-402, -0.09, 0);
    sand.receiveShadow = true;
    group.add(sand);

    oceanMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1900, 3200),
      new THREE.MeshStandardMaterial({
        color: 0x0d74b8,
        roughness: 0.22,
        metalness: 0.35,
      })
    );
    oceanMesh.rotation.x = -Math.PI / 2;
    oceanMesh.position.set(-1400, -0.05, 0);
    group.add(oceanMesh);

    const surfMat = new THREE.MeshBasicMaterial({
      color: 0xaef8f0,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    let sSeed = 313;
    const sRnd = () => ((sSeed = (sSeed * 16807) % 2147483647) / 2147483647);
    for (let k = 0; k < 38; k++) {
      const wave = new THREE.Mesh(
        new THREE.PlaneGeometry(18 + sRnd() * 24, 0.7 + sRnd() * 0.7),
        surfMat
      );
      wave.rotation.x = -Math.PI / 2;
      wave.rotation.z = sRnd() * 0.08;
      wave.position.set(-445 - sRnd() * 720, -0.01, (sRnd() - 0.5) * 1650);
      wave.userData.baseX = wave.position.x;
      wave.userData.phase = sRnd() * Math.PI * 2;
      group.add(wave);
      surfWaves.push(wave);
    }
  } else if (trackId === 'jungle') {
    const midIdx = Math.floor(N * 0.5);
    const riverYaw = Math.atan2(NR[midIdx].x, NR[midIdx].z);
    const riverBank = new THREE.Mesh(
      new THREE.PlaneGeometry(118, 1650),
      new THREE.MeshStandardMaterial({ color: 0x4b3822, roughness: 0.94, metalness: 0.02 })
    );
    riverBank.rotation.order = 'YXZ';
    riverBank.rotation.y = riverYaw;
    riverBank.rotation.x = -Math.PI / 2;
    riverBank.position.set(C[midIdx].x, -0.09, C[midIdx].z);
    riverBank.receiveShadow = true;
    group.add(riverBank);

    const riverWater = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 1650),
      new THREE.MeshStandardMaterial({
        color: 0x137a68,
        roughness: 0.16,
        metalness: 0.42,
      })
    );
    riverWater.rotation.order = 'YXZ';
    riverWater.rotation.y = riverYaw;
    riverWater.rotation.x = -Math.PI / 2;
    riverWater.position.set(C[midIdx].x, -0.03, C[midIdx].z);
    group.add(riverWater);
  }

  // Track road bed (raised embankment matching dynamic road widths & bank)
  const embankment = new THREE.Mesh(
    buildColoredRibbon(C, NR, banks, embL, embR, -0.18, () =>
      new THREE.Color(
        trackId === 'canyon'
          ? 0x7c4f31
          : trackId === 'city'
            ? 0x161f2e
            : trackId === 'jungle'
              ? 0x263a29
              : 0x2e3b38
      )
    ),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide })
  );
  embankment.receiveShadow = true;
  group.add(embankment);

  // Multi-surface textured road ribbons (partitioned by contiguous surface zone)
  const texCache = new Map<SurfaceType, THREE.CanvasTexture>();
  const getSurfaceMat = (surf: SurfaceType) => {
    let tex = texCache.get(surf);
    if (!tex) {
      tex = createAsphaltTexture(surf, maxAnisotropy);
      texCache.set(surf, tex);
    }
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness:
        surf === 'ice'
          ? 0.16
          : surf === 'glass'
            ? 0.18
            : surf === 'dirt' || surf === 'sandstone'
              ? 0.94
              : surf === 'boardwalk'
                ? 0.84
                : 0.74,
      metalness: surf === 'glass' ? 0.62 : surf === 'ice' ? 0.28 : 0.06,
      emissive: surf === 'glass' ? 0x052836 : 0x000000,
      emissiveIntensity: surf === 'glass' ? 0.45 : 0,
      side: THREE.DoubleSide,
    });
  };

  let runStart = 0;
  while (runStart < N) {
    const surf = segSurface[runStart];
    let runEnd = runStart + 1;
    while (runEnd < N && segSurface[runEnd] === surf) runEnd++;
    const segMesh = new THREE.Mesh(
      buildTexturedRangeRibbon(C, NR, banks, roadLeft, roadRight, 0.03, runStart, runEnd, 0.24),
      getSurfaceMat(surf)
    );
    segMesh.receiveShadow = true;
    group.add(segMesh);
    runStart = runEnd;
  }

  // Rumble curbs
  const curbA = new THREE.Color(
    trackId === 'city' ? 0x22e3d2 : trackId === 'jungle' ? 0xffb347 : 0xff3b48
  );
  const curbB = new THREE.Color(
    trackId === 'city' ? 0x101829 : trackId === 'jungle' ? 0x26382b : 0xf8fafc
  );
  const curbMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.6,
    side: THREE.DoubleSide,
  });
  group.add(
    new THREE.Mesh(
      buildColoredRibbon(C, NR, banks, roadRight, curbInR, 0.05, (i) =>
        Math.floor(i / 3) % 2 === 0 ? curbA : curbB
      ),
      curbMat
    )
  );
  group.add(
    new THREE.Mesh(
      buildColoredRibbon(C, NR, banks, curbInL, roadLeft, 0.05, (i) =>
        Math.floor(i / 3) % 2 === 0 ? curbA : curbB
      ),
      curbMat
    )
  );

  // Safety walls / neon barriers
  const wa = new THREE.Color(
    trackId === 'city'
      ? 0x22e3d2
      : trackId === 'canyon'
        ? 0xff9f43
        : trackId === 'alpine'
          ? 0x38bdf8
          : trackId === 'jungle'
            ? 0x4ade80
            : 0x22e3d2
  );
  const wb = new THREE.Color(
    trackId === 'canyon' ? 0x45281c : trackId === 'jungle' ? 0x203025 : 0x111d36
  );
  const wallMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.45,
    metalness: 0.3,
    side: THREE.DoubleSide,
  });
  group.add(new THREE.Mesh(buildWallRibbon(C, NR, banks, wallR, 1.35, wa, wb), wallMat));
  group.add(new THREE.Mesh(buildWallRibbon(C, NR, banks, wallL, 1.35, wa, wb), wallMat));

  // Elevated Bridge Architecture (piers + portal arches)
  if (bridgeRange) {
    const bStart = Math.max(0, Math.floor(bridgeRange[0] * N));
    const bEnd = Math.min(N - 1, Math.floor(bridgeRange[1] * N));
    const isCyber = trackId === 'city';
    const pierMat = new THREE.MeshStandardMaterial({
      color: isCyber ? 0x182b44 : trackId === 'coast' ? 0x6f5034 : 0x5c432d,
      roughness: isCyber ? 0.35 : 0.85,
      metalness: isCyber ? 0.65 : 0.15,
    });
    const archMat = new THREE.MeshStandardMaterial({
      color: isCyber ? 0x22e3d2 : trackId === 'canyon' ? 0xb8683a : 0x8b613c,
      emissive: isCyber ? 0x0b7870 : 0x000000,
      emissiveIntensity: isCyber ? 0.65 : 0,
      roughness: 0.42,
      metalness: isCyber ? 0.55 : 0.25,
    });

    for (let i = bStart; i <= bEnd; i += 8) {
      const bg = new THREE.Group();
      bg.position.set(C[i].x, C[i].y, C[i].z);
      bg.rotation.y = Math.atan2(T[i].x, T[i].z);
      const spanW = halfWidths[i] + 3.2;
      const pierH = Math.max(2, C[i].y + 1.5);
      for (const side of [-1, 1]) {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(1.4, pierH, 1.4), pierMat);
        pier.position.set(side * spanW, -pierH / 2 - 0.1, 0);
        bg.add(pier);

        const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.95, 7.4, 0.95), archMat);
        pylon.position.set(side * spanW, 3.7, 0);
        bg.add(pylon);
      }
      const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(spanW * 2 + 1.0, 0.85, 0.9), archMat);
      crossBeam.position.set(0, 7.4, 0);
      bg.add(crossBeam);
      group.add(bg);
    }
  }

  // Checkered start/finish line + illuminated overhead gantry
  const finishTex = createFinishLineTexture();
  const finishLine = new THREE.Mesh(
    new THREE.PlaneGeometry(HALF * 2, 3.4),
    new THREE.MeshBasicMaterial({ map: finishTex })
  );
  finishLine.rotation.x = -Math.PI / 2;
  const finishGroup = new THREE.Group();
  finishGroup.add(finishLine);
  finishGroup.position.set(C[0].x, C[0].y + 0.07, C[0].z);
  finishGroup.rotation.y = Math.atan2(T[0].x, T[0].z);
  group.add(finishGroup);

  const gantry = new THREE.Group();
  gantry.position.set(C[0].x, C[0].y, C[0].z);
  gantry.rotation.y = Math.atan2(T[0].x, T[0].z);
  const darkSteel = new THREE.MeshStandardMaterial({
    color: 0x132436,
    metalness: 0.6,
    roughness: 0.35,
  });
  const header = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2 + 4.4, 2.2, 1.6), darkSteel);
  header.position.y = 13.2;
  gantry.add(header);
  for (const x of [-HALF - 2, HALF + 2]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.95, 13.5, 1.1), darkSteel);
    leg.position.set(x, 6.75, 0);
    gantry.add(leg);
  }
  const signTex = createStartBannerTexture(`COASTLINE GP  ·  ${def.name.toUpperCase()}`);
  const signMat = new THREE.MeshBasicMaterial({
    map: signTex,
    transparent: true,
    side: THREE.DoubleSide,
  });
  for (const zOff of [0.86, -0.86]) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2 + 2.4, 2.7), signMat);
    sign.position.set(0, 13.2, zOff);
    if (zOff < 0) sign.rotation.y = Math.PI;
    gantry.add(sign);
  }
  group.add(gantry);

  // Sector gates (25%, 50%, 75%)
  const gateIndices = [Math.floor(N * 0.25), Math.floor(N * 0.5), Math.floor(N * 0.75)];
  const gateMat = new THREE.MeshStandardMaterial({
    color: 0x22e3d2,
    emissive: 0x129a91,
    emissiveIntensity: 0.85,
    metalness: 0.4,
    roughness: 0.3,
  });
  for (const gi of gateIndices) {
    const gg = new THREE.Group();
    gg.position.set(C[gi].x, C[gi].y, C[gi].z);
    gg.rotation.y = Math.atan2(T[gi].x, T[gi].z);
    const w = halfWidths[gi] + 2.9;
    for (const side of [-w, w]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, 7.6, 10), gateMat);
      post.position.set(side, 3.8, 0);
      gg.add(post);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w * 2, 0.9, 0.9), gateMat);
    bar.position.set(0, 7.6, 0);
    gg.add(bar);
    group.add(gg);
  }

  // Optional tunnel arches (city / canyon / jungle)
  if (def.tunnelSpan) {
    const [ts0, ts1] = flipSpan(def.tunnelSpan);
    const iStart = Math.floor(N * ts0);
    const iEnd = Math.floor(N * ts1);
    const tunnelMat = new THREE.MeshStandardMaterial({
      color: trackId === 'city' ? 0x101c2e : trackId === 'jungle' ? 0x3b4d3c : 0x5c3624,
      metalness: trackId === 'city' ? 0.35 : 0.1,
      roughness: 0.72,
      side: THREE.DoubleSide,
    });
    const stripNeon = new THREE.MeshBasicMaterial({
      color: trackId === 'city' ? 0x22e3d2 : 0xffb357,
    });
    for (let i = iStart; i < iEnd; i += 2) {
      const wOff = halfWidths[i] + 8;
      const arch = new THREE.Group();
      arch.position.set(C[i].x, C[i].y, C[i].z);
      arch.rotation.y = Math.atan2(T[i].x, T[i].z);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(wOff * 2 + 1.5, 1.1, SP * 2.2), tunnelMat);
      roof.position.y = 8.4;
      arch.add(roof);
      for (const s of [-1, 1]) {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(1.1, 8.6, SP * 2.2), tunnelMat);
        wall.position.set(s * (wOff + 0.4), 4.3, 0);
        arch.add(wall);
      }
      if (i % 4 === 0) {
        const lightBar = new THREE.Mesh(new THREE.BoxGeometry(halfWidths[i] * 1.4, 0.25, 0.5), stripNeon);
        lightBar.position.y = 7.75;
        arch.add(lightBar);
      }
      group.add(arch);
    }
  }

  // Road-embedded Neon Speed Boost Pads
  const boostPads = def.boostPads.map((u) => {
    const nu = reverse ? 1 - u : u;
    return Math.floor(nu * N) % N;
  });
  const boostTex = createBoostPadTexture(maxAnisotropy);
  const boostMat = new THREE.MeshBasicMaterial({
    map: boostTex,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  for (const bi of boostPads) {
    const bp = new THREE.Group();
    bp.position.set(C[bi].x, C[bi].y + 0.08, C[bi].z);
    bp.rotation.order = 'YXZ';
    bp.rotation.y = Math.atan2(T[bi].x, T[bi].z);
    bp.rotation.x = -Math.asin(Math.max(-0.4, Math.min(0.4, T[bi].y)));
    bp.rotation.z = banks[bi];
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 11.5), boostMat);
    strip.rotation.x = -Math.PI / 2;
    strip.rotation.z = Math.PI;
    bp.add(strip);
    group.add(bp);
  }

  // Two Boost Ramps per circuit
  const ramps = [Math.floor(N * 0.29), Math.floor(N * 0.71)];
  const rampDeckMat = new THREE.MeshStandardMaterial({
    color: 0x223646,
    metalness: 0.5,
    roughness: 0.42,
  });
  ramps.forEach((ri, rIdx) => {
    const rg = new THREE.Group();
    rg.position.set(C[ri].x, C[ri].y + 0.04, C[ri].z);
    rg.rotation.order = 'YXZ';
    rg.rotation.y = Math.atan2(T[ri].x, T[ri].z);
    rg.rotation.z = banks[ri];
    const deck = new THREE.Mesh(new THREE.BoxGeometry(HALF * 1.35, 0.42, 9.2), rampDeckMat);
    deck.rotation.x = -0.15;
    deck.position.y = 0.24;
    rg.add(deck);
    const lip = new THREE.Mesh(
      new THREE.BoxGeometry(HALF * 1.35, 0.2, 0.65),
      new THREE.MeshBasicMaterial({ color: rIdx === 0 ? 0xff9f38 : 0x22e3d2 })
    );
    lip.rotation.x = -0.15;
    lip.position.set(0, 1.04, 4.3);
    rg.add(lip);
    group.add(rg);
  });

  // Trackside Instanced Props (trees / skyscrapers / cones / rocks / pylons)
  let seed = 17 + (reverse ? 7 : 0);
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const dummy = new THREE.Object3D();

  // Cones (80 instanced)
  const coneCount = 80;
  const coneMesh = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.55, 1.65, 6),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }),
    coneCount
  );
  const cCyan = new THREE.Color(0x22e3d2);
  const cOrange = new THREE.Color(0xff7a2f);
  for (let k = 0; k < coneCount; k++) {
    const idx = (k * 6) % N;
    const side = k % 2 === 0 ? 1 : -1;
    const distEdge = halfWidths[idx] + 3.8;
    const px = C[idx].x + NR[idx].x * side * distEdge;
    const pz = C[idx].z + NR[idx].z * side * distEdge;
    dummy.position.set(px, C[idx].y + distEdge * side * Math.sin(banks[idx]) + 0.82, pz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    coneMesh.setMatrixAt(k, dummy.matrix);
    coneMesh.setColorAt(k, k % 5 === 0 ? cCyan : cOrange);
  }
  coneMesh.instanceMatrix.needsUpdate = true;
  if (coneMesh.instanceColor) coneMesh.instanceColor.needsUpdate = true;
  group.add(coneMesh);

  // Rocks (120 instanced)
  const rockCount = 120;
  const rockMesh = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({
      color:
        trackId === 'canyon'
          ? 0xa4663c
          : trackId === 'alpine'
            ? 0x62736d
            : trackId === 'jungle'
              ? 0x4b5c4d
              : trackId === 'city'
                ? 0x263245
                : 0x8fa1a0,
      flatShading: true,
      roughness: 0.9,
    }),
    rockCount
  );
  for (let k = 0; k < rockCount; k++) {
    const idx = Math.floor(rnd() * N);
    const side = rnd() > 0.5 ? 1 : -1;
    const d = halfWidths[idx] + 8 + 14 + rnd() * 68;
    const px = C[idx].x + NR[idx].x * side * d;
    const pz = C[idx].z + NR[idx].z * side * d;
    if (trackId === 'coast' && px < -380) {
      dummy.position.set(px + 200, -50, pz);
      dummy.scale.setScalar(0.01);
    } else {
      const s = 1.4 + rnd() * 4.2;
      dummy.position.set(px, s * 0.22, pz);
      dummy.rotation.set(rnd() * 0.4, rnd() * Math.PI * 2, rnd() * 0.4);
      dummy.scale.set(s * (0.7 + rnd() * 0.6), s * (0.4 + rnd() * 0.6), s * (0.7 + rnd() * 0.6));
    }
    dummy.updateMatrix();
    rockMesh.setMatrixAt(k, dummy.matrix);
  }
  rockMesh.instanceMatrix.needsUpdate = true;
  group.add(rockMesh);

  // Trees or City Skyscrapers (Instanced Multi-Part Models!)
  const sceneryPositions: { x: number; z: number; s: number; h: number; w: number; d: number }[] = [];
  let tries = 0;
  const midIdx = Math.floor(N * 0.5);
  const inJungleRiver = (px: number, pz: number) => {
    if (trackId !== 'jungle') return false;
    const dx = px - C[midIdx].x;
    const dz = pz - C[midIdx].z;
    const across = Math.abs(dx * T[midIdx].x + dz * T[midIdx].z);
    return across < 45;
  };

  while (sceneryPositions.length < 165 && tries < 3600) {
    tries++;
    const x = (rnd() - 0.5) * 1140;
    const z = (rnd() - 0.5) * 1060;
    if (trackId === 'coast' && x < -420) continue;
    if (inJungleRiver(x, z)) continue;
    let clear = true;
    for (let i = 0; i < N; i += 3) {
      const dx = x - C[i].x;
      const dz = z - C[i].z;
      if (dx * dx + dz * dz < 35 * 35) {
        clear = false;
        break;
      }
    }
    if (!clear) continue;
    sceneryPositions.push({
      x,
      z,
      s: 0.85 + rnd() * 0.9,
      h: 22 + rnd() * 76,
      w: 11 + rnd() * 17,
      d: 11 + rnd() * 17,
    });
  }

  const count = sceneryPositions.length;
  if (count > 0) {
    if (trackId === 'city') {
      const facadeTex = createBuildingFacadeTexture();
      const bMesh = new THREE.InstancedMesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshStandardMaterial({
          map: facadeTex,
          roughness: 0.55,
          metalness: 0.38,
        }),
        count
      );
      const bPalette = [
        new THREE.Color(0x9fb8d4),
        new THREE.Color(0x88a9cc),
        new THREE.Color(0xb6c6dc),
        new THREE.Color(0x7c98b6),
      ];
      for (let i = 0; i < count; i++) {
        const sp = sceneryPositions[i];
        dummy.position.set(sp.x, sp.h / 2 - 0.15, sp.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(sp.w, sp.h, sp.d);
        dummy.updateMatrix();
        bMesh.setMatrixAt(i, dummy.matrix);
        bMesh.setColorAt(i, bPalette[i % bPalette.length]);
      }
      bMesh.instanceMatrix.needsUpdate = true;
      if (bMesh.instanceColor) bMesh.instanceColor.needsUpdate = true;
      group.add(bMesh);
    } else if (trackId === 'coast') {
      // Sculpted Tropical Palms: 2-segment curving trunk + 6 arched palm fronds + coconuts
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5334, roughness: 0.88 });
      const frondMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.72,
        side: THREE.DoubleSide,
      });
      const trunkLow = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.36, 0.54, 1, 7),
        trunkMat,
        count
      );
      const trunkTop = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.24, 0.36, 1, 7),
        trunkMat,
        count
      );
      const frondsPerTree = 6;
      const frondMesh = new THREE.InstancedMesh(
        new THREE.ConeGeometry(0.62, 4.3, 4),
        frondMat,
        count * frondsPerTree
      );
      const fCols = [new THREE.Color(0x27b856), new THREE.Color(0x1b9644), new THREE.Color(0x3ec95e)];

      for (let i = 0; i < count; i++) {
        const sp = sceneryPositions[i];
        const yaw = rnd() * Math.PI * 2;
        const lean = 0.08 + rnd() * 0.14;
        const h1 = 4.2 * sp.s;
        const h2 = 4.0 * sp.s;

        // Lower trunk
        dummy.position.set(sp.x, h1 * 0.48 - 0.1, sp.z);
        dummy.rotation.set(0, yaw, lean);
        dummy.scale.set(sp.s, h1, sp.s);
        dummy.updateMatrix();
        trunkLow.setMatrixAt(i, dummy.matrix);

        // Upper curved trunk
        const leanDx = -Math.sin(lean) * Math.cos(yaw) * (h1 * 0.48);
        const leanDz = Math.sin(lean) * Math.sin(yaw) * (h1 * 0.48);
        const topX = sp.x + leanDx * 1.6;
        const topZ = sp.z + leanDz * 1.6;
        const crownY = h1 + h2 * 0.86;
        dummy.position.set(sp.x + leanDx * 0.9, h1 + h2 * 0.42, sp.z + leanDz * 0.9);
        dummy.rotation.set(0, yaw, lean * 1.85);
        dummy.scale.set(sp.s, h2, sp.s);
        dummy.updateMatrix();
        trunkTop.setMatrixAt(i, dummy.matrix);

        // Radiating palm fronds
        for (let f = 0; f < frondsPerTree; f++) {
          const fa = yaw + (f / frondsPerTree) * Math.PI * 2 + (rnd() - 0.5) * 0.2;
          const idxF = i * frondsPerTree + f;
          const fDist = 1.85 * sp.s;
          dummy.position.set(
            topX + Math.sin(fa) * fDist,
            crownY + 0.15 * sp.s,
            topZ + Math.cos(fa) * fDist
          );
          dummy.rotation.set(0, fa, 0);
          dummy.rotateX(Math.PI * 0.62);
          dummy.scale.set(sp.s * 1.1, sp.s, sp.s * 0.35);
          dummy.updateMatrix();
          frondMesh.setMatrixAt(idxF, dummy.matrix);
          frondMesh.setColorAt(idxF, fCols[(i + f) % fCols.length]);
        }
      }
      trunkLow.instanceMatrix.needsUpdate = true;
      trunkTop.instanceMatrix.needsUpdate = true;
      frondMesh.instanceMatrix.needsUpdate = true;
      if (frondMesh.instanceColor) frondMesh.instanceColor.needsUpdate = true;
      group.add(trunkLow, trunkTop, frondMesh);
    } else if (trackId === 'alpine') {
      // Multi-tiered Alpine Pines (trunk + 3 stacked bough cones)
      const trunkMesh = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.32, 0.64, 1, 7),
        new THREE.MeshStandardMaterial({ color: 0x523b28, roughness: 0.9 }),
        count
      );
      const tier0 = new THREE.InstancedMesh(
        new THREE.ConeGeometry(2.85, 4.2, 8),
        new THREE.MeshStandardMaterial({ color: 0x1b4735, roughness: 0.85, flatShading: true }),
        count
      );
      const tier1 = new THREE.InstancedMesh(
        new THREE.ConeGeometry(2.2, 3.8, 8),
        new THREE.MeshStandardMaterial({ color: 0x225a41, roughness: 0.84, flatShading: true }),
        count
      );
      const tier2 = new THREE.InstancedMesh(
        new THREE.ConeGeometry(1.45, 3.2, 8),
        new THREE.MeshStandardMaterial({ color: 0x357554, roughness: 0.8, flatShading: true }),
        count
      );

      for (let i = 0; i < count; i++) {
        const sp = sceneryPositions[i];
        const th = 10.5 * sp.s;
        const yaw = rnd() * Math.PI * 2;
        dummy.position.set(sp.x, th * 0.35 - 0.1, sp.z);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(sp.s, th * 0.72, sp.s);
        dummy.updateMatrix();
        trunkMesh.setMatrixAt(i, dummy.matrix);

        dummy.position.set(sp.x, th * 0.5, sp.z);
        dummy.scale.setScalar(sp.s);
        dummy.updateMatrix();
        tier0.setMatrixAt(i, dummy.matrix);

        dummy.position.set(sp.x, th * 0.76, sp.z);
        dummy.rotation.set(0, yaw + 0.4, 0);
        dummy.updateMatrix();
        tier1.setMatrixAt(i, dummy.matrix);

        dummy.position.set(sp.x, th * 0.99, sp.z);
        dummy.rotation.set(0, yaw + 0.8, 0);
        dummy.updateMatrix();
        tier2.setMatrixAt(i, dummy.matrix);
      }
      trunkMesh.instanceMatrix.needsUpdate = true;
      tier0.instanceMatrix.needsUpdate = true;
      tier1.instanceMatrix.needsUpdate = true;
      tier2.instanceMatrix.needsUpdate = true;
      group.add(trunkMesh, tier0, tier1, tier2);
    } else if (trackId === 'jungle') {
      // Emerald Jungle: Towering Rainforest Canopy Trees + Hanging Vines
      const trunkMesh = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.48, 0.88, 1, 8),
        new THREE.MeshStandardMaterial({ color: 0x543c26, roughness: 0.92 }),
        count
      );
      const canopyLow = new THREE.InstancedMesh(
        new THREE.DodecahedronGeometry(3.6, 1),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84, flatShading: true }),
        count
      );
      const canopyHigh = new THREE.InstancedMesh(
        new THREE.DodecahedronGeometry(2.6, 1),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, flatShading: true }),
        count
      );
      const vineMesh = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.055, 0.035, 4.6, 5),
        new THREE.MeshStandardMaterial({ color: 0x3b8a3f, roughness: 0.85 }),
        count * 2
      );
      const jColsLow = [
        new THREE.Color(0x1b6b33),
        new THREE.Color(0x237d3b),
        new THREE.Color(0x17592b),
      ];
      const jColsHigh = [
        new THREE.Color(0x2f9943),
        new THREE.Color(0x41b04d),
        new THREE.Color(0x25823b),
      ];

      for (let i = 0; i < count; i++) {
        const sp = sceneryPositions[i];
        const ts = sp.s * 1.15;
        const th = 12.5 * ts;
        const yaw = rnd() * Math.PI * 2;

        dummy.position.set(sp.x, th * 0.44 - 0.1, sp.z);
        dummy.rotation.set(0, yaw, (rnd() - 0.5) * 0.08);
        dummy.scale.set(ts, th * 0.88, ts);
        dummy.updateMatrix();
        trunkMesh.setMatrixAt(i, dummy.matrix);

        dummy.position.set(sp.x, th * 0.82, sp.z);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(ts * 1.18, ts * 0.46, ts * 1.18);
        dummy.updateMatrix();
        canopyLow.setMatrixAt(i, dummy.matrix);
        canopyLow.setColorAt(i, jColsLow[i % jColsLow.length]);

        dummy.position.set(sp.x + Math.cos(yaw) * 0.9 * ts, th * 1.0, sp.z + Math.sin(yaw) * 0.9 * ts);
        dummy.rotation.set(0, yaw + 0.6, 0);
        dummy.scale.set(ts * 1.08, ts * 0.52, ts * 1.08);
        dummy.updateMatrix();
        canopyHigh.setMatrixAt(i, dummy.matrix);
        canopyHigh.setColorAt(i, jColsHigh[i % jColsHigh.length]);

        for (let v = 0; v < 2; v++) {
          const va = yaw + v * 2.2 + 0.5;
          const vDist = 2.4 * ts;
          dummy.position.set(
            sp.x + Math.cos(va) * vDist,
            th * 0.66,
            sp.z + Math.sin(va) * vDist
          );
          dummy.rotation.set(0, va, (rnd() - 0.5) * 0.08);
          dummy.scale.set(ts, ts, ts);
          dummy.updateMatrix();
          vineMesh.setMatrixAt(i * 2 + v, dummy.matrix);
        }
      }
      trunkMesh.instanceMatrix.needsUpdate = true;
      canopyLow.instanceMatrix.needsUpdate = true;
      canopyHigh.instanceMatrix.needsUpdate = true;
      vineMesh.instanceMatrix.needsUpdate = true;
      if (canopyLow.instanceColor) canopyLow.instanceColor.needsUpdate = true;
      if (canopyHigh.instanceColor) canopyHigh.instanceColor.needsUpdate = true;
      group.add(trunkMesh, canopyLow, canopyHigh, vineMesh);
    } else {
      // Redline Canyon: Dual-Arm Saguaro Cacti
      const cactusMat = new THREE.MeshStandardMaterial({ color: 0x377a48, roughness: 0.82 });
      const stemMesh = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.45, 0.55, 1, 8),
        cactusMat,
        count
      );
      const armMesh = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.28, 0.32, 2.2, 7),
        cactusMat,
        count * 2
      );
      for (let i = 0; i < count; i++) {
        const sp = sceneryPositions[i];
        const h = 4.6 * sp.s;
        const yaw = rnd() * Math.PI * 2;
        dummy.position.set(sp.x, h / 2 - 0.1, sp.z);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(sp.s, h, sp.s);
        dummy.updateMatrix();
        stemMesh.setMatrixAt(i, dummy.matrix);

        const c = Math.cos(yaw);
        const s = Math.sin(yaw);
        // Left & Right upward Saguaro arms
        for (let side = 0; side < 2; side++) {
          const dir = side === 0 ? 1 : -1;
          const armY = (side === 0 ? 2.8 : 2.15) * sp.s;
          dummy.position.set(sp.x + c * dir * 0.92 * sp.s, armY, sp.z - s * dir * 0.92 * sp.s);
          dummy.rotation.set(0, yaw, dir * 0.32);
          dummy.scale.set(sp.s, sp.s, sp.s);
          dummy.updateMatrix();
          armMesh.setMatrixAt(i * 2 + side, dummy.matrix);
        }
      }
      stemMesh.instanceMatrix.needsUpdate = true;
      armMesh.instanceMatrix.needsUpdate = true;
      group.add(stemMesh, armMesh);
    }
  }

  // 3D Instanced Trackside Grass Blades / Jungle Ferns (replaces flat ground voids)
  const tuftCount = trackId === 'jungle' ? 560 : trackId === 'city' ? 140 : 480;
  const bladeGeo = new THREE.ConeGeometry(0.28, 1.35, 3);
  bladeGeo.translate(0, 0.65, 0);
  const tuftMesh = new THREE.InstancedMesh(
    bladeGeo,
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.85,
      flatShading: true,
    }),
    tuftCount * 3
  );
  const grassPalette =
    trackId === 'canyon'
      ? [new THREE.Color(0x7c8044), new THREE.Color(0x9a884d), new THREE.Color(0x5b6b3c)]
      : trackId === 'alpine'
        ? [new THREE.Color(0x2e6b48), new THREE.Color(0x418258), new THREE.Color(0x214f36)]
        : trackId === 'jungle'
          ? [new THREE.Color(0x249445), new THREE.Color(0x3ec454), new THREE.Color(0x186e33)]
          : trackId === 'city'
            ? [new THREE.Color(0x1f7a5c), new THREE.Color(0x25a179), new THREE.Color(0x185c48)]
            : [new THREE.Color(0x45b854), new THREE.Color(0x63cf58), new THREE.Color(0x2f9442)];

  for (let k = 0; k < tuftCount; k++) {
    const idx = Math.floor(rnd() * N);
    const side = rnd() > 0.5 ? 1 : -1;
    const dist = halfWidths[idx] + 8 + 3.2 + rnd() * 54;
    const bx = C[idx].x + NR[idx].x * side * dist;
    const bz = C[idx].z + NR[idx].z * side * dist;
    const by =
      (trackId === 'coast' && bx < -385) || inJungleRiver(bx, bz)
        ? -50
        : C[idx].y * 0.25 - 0.1;
    const s = (trackId === 'jungle' ? 1.05 : 0.75) + rnd() * (trackId === 'jungle' ? 1.45 : 1.1);

    for (let b = 0; b < 3; b++) {
      const mIdx = k * 3 + b;
      const ba = (b / 3) * Math.PI * 2 + rnd() * 0.6;
      dummy.position.set(bx + Math.cos(ba) * 0.28, by, bz + Math.sin(ba) * 0.28);
      dummy.rotation.set((rnd() - 0.5) * 0.35, ba, (rnd() - 0.5) * 0.35);
      dummy.scale.set(s, s * (0.75 + rnd() * 0.65), s);
      dummy.updateMatrix();
      tuftMesh.setMatrixAt(mIdx, dummy.matrix);
      tuftMesh.setColorAt(mIdx, grassPalette[(k + b) % grassPalette.length]);
    }
  }
  tuftMesh.instanceMatrix.needsUpdate = true;
  if (tuftMesh.instanceColor) tuftMesh.instanceColor.needsUpdate = true;
  group.add(tuftMesh);

  // Distant mountains / mesas ring
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    const r = 930 + (k % 3) * 85;
    if (trackId === 'coast' && Math.cos(a) < -0.55) continue;
    const hh =
      trackId === 'alpine'
        ? 220 + (k % 3) * 85
        : trackId === 'jungle'
          ? 190 + (k % 3) * 75
          : trackId === 'city'
            ? 110 + (k % 2) * 50
            : 155 + (k % 3) * 65;
    const mCol =
      trackId === 'alpine'
        ? k % 2
          ? 0x3d5c57
          : 0x6f8a78
        : trackId === 'jungle'
          ? k % 2
            ? 0x1e4532
            : 0x2c5e42
          : trackId === 'canyon'
            ? k % 2
              ? 0x8f4a2a
              : 0xab623c
            : trackId === 'city'
              ? k % 2
                ? 0x101c31
                : 0x1d2e47
              : k % 2
                ? 0x526e8d
                : 0x6684a3;
    const mtn = new THREE.Mesh(
      new THREE.ConeGeometry(145 + (k % 4) * 35, hh, 7),
      new THREE.MeshStandardMaterial({ color: mCol, flatShading: true, roughness: 0.95 })
    );
    mtn.position.set(Math.cos(a) * r, hh / 2 - 4, Math.sin(a) * r);
    group.add(mtn);
  }

  // Precompute minimap transform
  let mnx = 1e9,
    mxx = -1e9,
    mnz = 1e9,
    mxz = -1e9;
  for (const p of C) {
    mnx = Math.min(mnx, p.x);
    mxx = Math.max(mxx, p.x);
    mnz = Math.min(mnz, p.z);
    mxz = Math.max(mxz, p.z);
  }
  const spanX = Math.max(1, mxx - mnx);
  const spanZ = Math.max(1, mxz - mnz);
  const cx = (mnx + mxx) / 2;
  const cz = (mnz + mxz) / 2;

  const minimapTransform = (x: number, z: number, width: number): [number, number] => {
    const sc = Math.min((width * 0.84) / spanX, (width * 0.84) / spanZ);
    return [(x - cx) * sc + width / 2, (z - cz) * sc + width / 2];
  };
  const minimapPoints: [number, number][] = C.map((p) => [(p.x - cx) / Math.max(spanX, spanZ), (p.z - cz) / Math.max(spanX, spanZ)]);

  const getHeightAndPitch = (idx: number, alongFrac: number) => {
    const i0 = ((idx % N) + N) % N;
    const i1 = (i0 + 1) % N;
    const t = Math.max(0, Math.min(1, alongFrac + 0.5));
    const y = C[i0].y + (C[i1].y - C[i0].y) * t;
    const pitch = Math.atan2(C[i1].y - C[i0].y, SP);
    return { y, pitch };
  };

  const dispose = () => {
    group.traverse((child) => {
      const m = child as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
      for (const mat of mats) {
        if (!mat) continue;
        const std = mat as THREE.MeshStandardMaterial;
        if (std.map) std.map.dispose();
        mat.dispose();
      }
    });
  };

  return {
    trackId,
    reverse,
    group,
    C,
    T,
    NR,
    SP,
    halfWidths,
    banks,
    segSurface,
    segSurfaceLabel,
    segGrip,
    segSpeed,
    ramps,
    boostPads,
    surfWaves,
    oceanMesh,
    minimapTransform,
    minimapPoints,
    getHeightAndPitch,
    dispose,
  };
}
