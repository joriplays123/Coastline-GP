import * as THREE from 'three';
import { CARS, PAINT_PALETTE, RACE_NUMBERS } from './data';
import type { CarCustomization } from './types';

export interface WheelRig {
  pivot: THREE.Group;
  tyre: THREE.Mesh;
  rim: THREE.Mesh;
  spoke: THREE.Mesh;
  front: boolean;
}

export interface CarRig {
  root: THREE.Group;
  inner: THREE.Group;
  wheels: WheelRig[];
  flame: THREE.Mesh;
  flameMat: THREE.MeshBasicMaterial;
  tailMat: THREE.MeshStandardMaterial;
  reverseMat: THREE.MeshBasicMaterial;
  headMat: THREE.MeshStandardMaterial;
  headBeams: THREE.Group;
  underglow: THREE.Mesh;
  underglowMat: THREE.MeshBasicMaterial;
  shadow: THREE.Mesh;
}

const MODEL_PROFILES = [
  { w: 1.0, l: 2.58, roof: 1.0, nose: 0, wing: 1.0, hood: 0 },
  { w: 1.04, l: 2.78, roof: 0.91, nose: 1, wing: 1.12, hood: 1 },
  { w: 1.08, l: 2.64, roof: 1.04, nose: 2, wing: 1.04, hood: 2 },
  { w: 1.02, l: 2.43, roof: 0.88, nose: 3, wing: 1.22, hood: 3 },
  { w: 0.98, l: 2.53, roof: 0.95, nose: 4, wing: 0.92, hood: 4 },
  { w: 0.94, l: 2.7, roof: 0.9, nose: 5, wing: 0.96, hood: 5 },
  { w: 1.12, l: 2.72, roof: 1.02, nose: 6, wing: 1.08, hood: 6 },
  { w: 1.0, l: 2.86, roof: 0.82, nose: 7, wing: 1.25, hood: 7 },
  { w: 0.96, l: 2.55, roof: 0.94, nose: 8, wing: 0.98, hood: 8 },
  { w: 1.06, l: 2.82, roof: 1.0, nose: 9, wing: 1.02, hood: 9 },
  { w: 0.98, l: 2.62, roof: 0.86, nose: 10, wing: 0.9, hood: 10 },
  { w: 1.08, l: 2.76, roof: 0.92, nose: 11, wing: 1.18, hood: 11 },
  // 7 New Models (IDs 12-18)
  { w: 1.14, l: 2.74, roof: 1.01, nose: 6, wing: 1.1, hood: 2 },   // Corsair V8
  { w: 1.02, l: 2.52, roof: 0.98, nose: 4, wing: 1.16, hood: 0 },  // Zenith EVO
  { w: 1.08, l: 2.84, roof: 0.86, nose: 3, wing: 1.24, hood: 1 },  // Cobra Apex
  { w: 1.04, l: 2.94, roof: 0.78, nose: 7, wing: 1.32, hood: 3 },  // Mirage Proto (LMP)
  { w: 1.01, l: 2.7, roof: 0.84, nose: 10, wing: 1.08, hood: 2 },  // Spectre RS-E
  { w: 1.11, l: 2.88, roof: 0.85, nose: 11, wing: 1.34, hood: 1 }, // Valkyrie GT
  { w: 1.06, l: 2.96, roof: 0.77, nose: 7, wing: 1.38, hood: 3 },  // Hyperion R
];

export function disposeObject3D(obj: THREE.Object3D): void {
  const seenGeo = new Set<THREE.BufferGeometry>();
  const seenMat = new Set<THREE.Material>();
  const seenTex = new Set<THREE.Texture>();

  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry && !seenGeo.has(mesh.geometry)) {
      seenGeo.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    const mats = Array.isArray(mesh.material)
      ? mesh.material
      : mesh.material
        ? [mesh.material]
        : [];
    for (const m of mats) {
      if (!m || seenMat.has(m)) continue;
      seenMat.add(m);
      const std = m as THREE.MeshStandardMaterial;
      if (std.map && !seenTex.has(std.map)) {
        seenTex.add(std.map);
        std.map.dispose();
      }
      m.dispose();
    }
  });
}

function buildHullGeometry(ring: [number, number, number][], bottom: number): THREE.BufferGeometry {
  const v: number[] = [];
  const ix: number[] = [];
  const n = ring.length;
  for (const q of ring) v.push(q[0], q[2], q[1]);
  for (const q of ring) v.push(q[0], bottom, q[1]);
  const avgY = ring.reduce((a, b) => a + b[2], 0) / n;
  v.push(0, avgY, 0);

  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    ix.push(2 * n, i, j);
    ix.push(i, i + n, j + n, i, j + n, j);
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  geom.setIndex(ix);
  geom.computeVertexNormals();
  return geom;
}

export function buildCarRig(
  modelIndex: number,
  custom: CarCustomization,
  shadowTex: THREE.Texture,
  castShadow = true
): CarRig {
  const idx = ((modelIndex % CARS.length) + CARS.length) % CARS.length;
  const spec = CARS[idx];
  const kind = spec.kind;
  const profile = MODEL_PROFILES[idx % MODEL_PROFILES.length];

  const paintHex = PAINT_PALETTE[custom.paint % PAINT_PALETTE.length]?.hex ?? 0x19c3ff;
  const colorObj = new THREE.Color(paintHex);

  const root = new THREE.Group();
  const inner = new THREE.Group();
  root.add(inner);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: paintHex,
    metalness: 0.45,
    roughness: 0.26,
    clearcoat: 0.92,
    clearcoatRoughness: 0.12,
    flatShading: true,
  });

  const paintDarkMat = new THREE.MeshStandardMaterial({
    color: colorObj.clone().multiplyScalar(0.58),
    metalness: 0.38,
    roughness: 0.42,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: custom.tint ? 0x06101a : 0x0d2b40,
    metalness: 0.2,
    roughness: 0.08,
    clearcoat: 1.0,
    transparent: true,
    opacity: custom.tint ? 0.96 : 0.88,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x0c131d,
    metalness: 0.25,
    roughness: 0.55,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xb4c2d0,
    metalness: 0.88,
    roughness: 0.2,
  });

  const lampColors = [
    0xc4fbff, 0x9edfff, 0xffd7a1, 0xd7f5ff, 0x8fffe9, 0xc5d9ff,
    0xffd19a, 0xa7f5ff, 0xffffff, 0xe4f5ff, 0x70fff0, 0xffe0b5,
  ];
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: lampColors[idx % 12],
    emissiveIntensity: 1.25,
    roughness: 0.2,
  });

  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff3b48,
    emissive: 0xff2434,
    emissiveIntensity: 1.15,
    roughness: 0.25,
  });

  const reverseMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    visible: false,
  });

  const len = profile.l;
  const outline: [number, number, number][] = [
    [-0.78 * profile.w, len, 0.66],
    [0.78 * profile.w, len, 0.66],
    [1.02 * profile.w, len - 0.65, 0.91],
    [1.05 * profile.w, 0.9, 1.03],
    [1.05 * profile.w, -1.25, 1.02],
    [0.94 * profile.w, -len, 0.8],
    [-0.94 * profile.w, -len, 0.8],
    [-1.05 * profile.w, -1.25, 1.02],
    [-1.05 * profile.w, 0.9, 1.03],
    [-1.02 * profile.w, len - 0.65, 0.91],
  ];

  const bodyMesh = new THREE.Mesh(buildHullGeometry(outline, 0.36), paintMat);
  bodyMesh.castShadow = castShadow;
  bodyMesh.receiveShadow = true;
  inner.add(bodyMesh);

  // Front splitter & rear diffuser
  const splitter = new THREE.Mesh(
    new THREE.BoxGeometry(1.98 * profile.w, 0.12, 0.28),
    carbonMat
  );
  splitter.position.set(0, 0.4, len + 0.05);
  inner.add(splitter);

  const diffuser = new THREE.Mesh(
    new THREE.BoxGeometry(1.94 * profile.w, 0.24, 0.36),
    carbonMat
  );
  diffuser.position.set(0, 0.49, -len + 0.12);
  inner.add(diffuser);

  // Cabin glass canopy
  const roofRing: [number, number, number][] = [
    [-0.68 * profile.w, 0.58, 1.34 * profile.roof],
    [0.68 * profile.w, 0.58, 1.34 * profile.roof],
    [0.75 * profile.w, 0.16, 1.5 * profile.roof],
    [0.75 * profile.w, -0.93, 1.5 * profile.roof],
    [0.63 * profile.w, -1.25, 1.32 * profile.roof],
    [-0.63 * profile.w, -1.25, 1.32 * profile.roof],
    [-0.75 * profile.w, -0.93, 1.5 * profile.roof],
    [-0.75 * profile.w, 0.16, 1.5 * profile.roof],
  ];
  const cabinMesh = new THREE.Mesh(buildHullGeometry(roofRing, 0.99), glassMat);
  cabinMesh.castShadow = castShadow;
  inner.add(cabinMesh);

  const roofPanel = new THREE.Mesh(
    new THREE.BoxGeometry(1.22 * profile.w, 0.045, 0.92),
    paintDarkMat
  );
  roofPanel.position.set(0, 1.51 * profile.roof, -0.34);
  inner.add(roofPanel);

  // Side wing mirrors
  for (const side of [-1, 1]) {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.15), carbonMat);
    mirror.position.set(side * (1.08 * profile.w), 1.07, 0.42);
    inner.add(mirror);
  }

  // Front grille & headlamps
  const noseMat = new THREE.MeshStandardMaterial({ color: 0x07121b, metalness: 0.4, roughness: 0.4 });
  const noseWidth = [1.18, 1.45, 1.3, 1.62, 1.08, 1.2, 1.58, 1.36, 1.16, 1.42, 1.12, 1.5][idx % 12];
  const grille = new THREE.Mesh(new THREE.BoxGeometry(noseWidth, 0.19, 0.08), noseMat);
  grille.position.set(0, 0.57, len + 0.04);
  inner.add(grille);

  const lampShape = [0.34, 0.22, 0.42, 0.18, 0.28, 0.48, 0.38, 0.16, 0.3, 0.24, 0.44, 0.2][idx % 12];
  for (const side of [-1, 1]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(lampShape, 0.095, 0.08), headMat);
    lamp.position.set(side * (0.72 * profile.w), 0.78, len + 0.04);
    lamp.rotation.y = side * 0.12;
    inner.add(lamp);

    const lowLamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.08), headMat);
    lowLamp.position.set(side * (0.68 * profile.w), 0.68, len + 0.02);
    inner.add(lowLamp);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.09), tailMat);
    tail.position.set(side * (0.7 * profile.w), 0.75, -len - 0.02);
    inner.add(tail);

    const rev = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.09), reverseMat);
    rev.position.set(side * (0.4 * profile.w), 0.75, -len - 0.025);
    inner.add(rev);
  }

  // Hood styling per model
  const hoodStyle = idx % 4;
  if (hoodStyle === 0 || hoodStyle === 2) {
    const scoop = new THREE.Mesh(
      new THREE.BoxGeometry(hoodStyle === 0 ? 0.36 : 0.72, 0.12, 0.68),
      carbonMat
    );
    scoop.position.set(0, 0.91, 0.8);
    inner.add(scoop);
  } else if (hoodStyle === 1) {
    for (const side of [-1, 1]) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.72), carbonMat);
      vent.position.set(side * 0.43, 0.91, 0.74);
      inner.add(vent);
    }
  } else {
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 1.05), paintDarkMat);
    ridge.position.set(0, 0.91, 0.74);
    inner.add(ridge);
  }

  // Prototype & Hypercar signature dorsal fin + front dive planes (models 14-18)
  if (idx === 15 || idx === 17 || idx === 18) {
    const dorsalFin = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.36, 1.35),
      carbonMat
    );
    dorsalFin.position.set(0, 1.44 * profile.roof, -1.35);
    inner.add(dorsalFin);
  }
  if (idx >= 14) {
    for (const side of [-1, 1]) {
      const canard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.045, 0.34), carbonMat);
      canard.position.set(side * (1.06 * profile.w), 0.56, len - 0.16);
      canard.rotation.z = side * 0.22;
      inner.add(canard);
    }
  }

  // Rear exhaust pipes (up to quad pipes for hypercars)
  const exhaustCount = idx >= 15 ? 4 : 1 + (idx % 3);
  for (let n = 0; n < exhaustCount; n++) {
    const x = (n - (exhaustCount - 1) / 2) * (exhaustCount === 4 ? 0.26 : 0.42);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.2, 12), chromeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(x, 0.48, -len - 0.1);
    inner.add(pipe);
  }

  // Wheels + brake calipers
  const wheels: WheelRig[] = [];
  const rimPalette = [0xb0becb, 0x151e2c, 0xd8dfe6, 0xb88350];
  const rimStyle = Math.max(0, Math.min(3, custom.rimStyle));
  const caliperMat = new THREE.MeshStandardMaterial({
    color: rimStyle === 1 ? 0xff3b5c : 0x22e3d2,
    metalness: 0.4,
    roughness: 0.4,
  });

  for (const x of [-1.07 * profile.w, 1.07 * profile.w]) {
    for (const z of [1.46, -1.49]) {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.49, z);
      inner.add(pivot);

      const tyre = new THREE.Mesh(
        new THREE.CylinderGeometry(0.49, 0.49, 0.34, 20),
        carbonMat
      );
      tyre.rotation.z = Math.PI / 2;
      tyre.castShadow = castShadow;
      pivot.add(tyre);

      const rimMat = new THREE.MeshStandardMaterial({
        color: rimPalette[rimStyle],
        metalness: 0.85,
        roughness: 0.22,
      });
      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(
          rimStyle === 2 ? 0.34 : 0.31,
          rimStyle === 2 ? 0.34 : 0.31,
          0.36,
          [10, 14, 18, 8][rimStyle]
        ),
        rimMat
      );
      rim.rotation.z = Math.PI / 2;
      pivot.add(rim);

      const spokeMat = new THREE.MeshStandardMaterial({
        color: rimStyle === 3 ? 0xe6a85d : paintDarkMat.color,
        metalness: 0.72,
        roughness: 0.3,
      });
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.365, 5), spokeMat);
      spoke.rotation.z = Math.PI / 2;
      spoke.visible = rimStyle !== 2;
      pivot.add(spoke);

      const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.18), caliperMat);
      caliper.position.set(x > 0 ? -0.1 : 0.1, 0.08, 0.12);
      pivot.add(caliper);

      wheels.push({ pivot, tyre, rim, spoke, front: z > 0 });
    }
  }

  // Spoiler + posts
  const spoilerHeight = kind === 2 ? 1.72 : kind === 3 ? 1.55 : 1.59;
  const spoilerStyle = Math.max(0, Math.min(2, custom.spoilerStyle));
  const spoilerY =
    spoilerHeight + (spoilerStyle === 1 ? 0.13 : spoilerStyle === 2 ? 0.23 : 0);

  for (const x of [-0.7 * profile.w, 0.7 * profile.w]) {
    const postH = 0.55 * (spoilerStyle === 1 ? 1.24 : spoilerStyle === 2 ? 1.38 : 1);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, postH, 0.12), carbonMat);
    post.position.set(
      x,
      spoilerY - postH * 0.5 + 0.04,
      -len + 0.24
    );
    inner.add(post);
  }
  const wingW =
    (kind === 1 ? 2.5 : 2.27) *
    profile.w *
    profile.wing *
    (spoilerStyle === 1 ? 1.18 : spoilerStyle === 2 ? 1.3 : 1);
  const spoiler = new THREE.Mesh(
    new THREE.BoxGeometry(
      wingW,
      spoilerStyle === 2 ? 0.13 : 0.11,
      spoilerStyle === 1 ? 0.34 : spoilerStyle === 2 ? 0.54 : 0.45
    ),
    spoilerStyle === 2 || kind === 3 ? paintMat : carbonMat
  );
  spoiler.position.set(0, spoilerY, -len + 0.22);
  spoiler.castShadow = castShadow;
  inner.add(spoiler);

  const centerStop = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.055, 0.07), tailMat);
  centerStop.position.set(0, spoilerY, -len + 0.48);
  inner.add(centerStop);

  // Body kit (skirts + widebody flares)
  const kit = Math.max(0, Math.min(2, custom.bodyKit));
  if (kit > 0) {
    for (const side of [-1, 1]) {
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 2.88), carbonMat);
      skirt.position.set(side * (1.08 * profile.w), 0.4, -0.05);
      inner.add(skirt);
      if (kit === 2) {
        const frontFlare = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.38, 1.16), paintDarkMat);
        frontFlare.position.set(side * (1.12 * profile.w), 0.64, 1.22);
        inner.add(frontFlare);
        const rearFlare = frontFlare.clone();
        rearFlare.position.z = -1.27;
        inner.add(rearFlare);
      }
    }
  }

  // Decals
  const decal = Math.max(0, Math.min(3, custom.decal));
  if (decal > 0 || kind === 3) {
    const stripeHex =
      decal > 0
        ? [0xffffff, 0xffa24b, 0x22e3d2, 0x101820][decal - 1]
        : 0x101b23;
    const stripeMat = new THREE.MeshStandardMaterial({
      color: stripeHex,
      metalness: 0.2,
      roughness: 0.4,
    });
    const centerStripe = new THREE.Mesh(
      new THREE.BoxGeometry(decal === 3 ? 0.56 : 0.28, 0.025, 1.35),
      stripeMat
    );
    centerStripe.position.set(0, 0.96, 1.66);
    inner.add(centerStripe);

    if (decal === 2 || decal === 3) {
      for (const side of [-1, 1]) {
        const sideStripe = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.025, 3.6),
          new THREE.MeshBasicMaterial({ color: decal === 2 ? 0xffa24b : 0x101820 })
        );
        sideStripe.position.set(side * 0.78 * profile.w, 1.045, -0.05);
        inner.add(sideStripe);
      }
    }
  }

  // Racing number plates
  const raceNumber = Math.max(0, Math.min(5, custom.raceNumber));
  if (raceNumber > 0) {
    const nc = document.createElement('canvas');
    nc.width = 256;
    nc.height = 128;
    const ng = nc.getContext('2d')!;
    ng.fillStyle = 'rgba(7, 16, 28, 0.9)';
    ng.fillRect(8, 12, 240, 104);
    ng.strokeStyle = '#22e3d2';
    ng.lineWidth = 6;
    ng.strokeRect(10, 14, 236, 100);
    ng.fillStyle = '#f8fafc';
    ng.font = '700 84px "Chakra Petch", sans-serif';
    ng.textAlign = 'center';
    ng.textBaseline = 'middle';
    ng.fillText(RACE_NUMBERS[raceNumber], 128, 66);

    const tex = new THREE.CanvasTexture(nc);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const nMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    for (const side of [-1, 1]) {
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.4), nMat);
      plate.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      plate.position.set(side * (1.06 * profile.w), 0.88, -0.18);
      inner.add(plate);
    }
  }

  // Ride height adjustment
  inner.position.y = Math.max(-2, Math.min(2, custom.rideHeight)) * 0.055;

  // Soft contact shadow decal
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4 * profile.w, len * 2.45),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.05;
  root.add(shadow);

  // Underglow
  const glowHex =
    custom.underglow === 1
      ? 0x22e3d2
      : custom.underglow === 2
        ? 0xff9f38
        : colorObj.clone().lerp(new THREE.Color(0x22e3d2), 0.35).getHex();
  const underglowMat = new THREE.MeshBasicMaterial({
    color: glowHex,
    transparent: true,
    opacity: custom.underglow > 0 ? 0.24 : 0.1,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const underglow = new THREE.Mesh(new THREE.PlaneGeometry(2.55 * profile.w, 4.2), underglowMat);
  underglow.rotation.x = -Math.PI / 2;
  underglow.position.y = 0.06;
  root.add(underglow);

  // Subtle night headlight cones
  const headBeams = new THREE.Group();
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xdffbff,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (const side of [-1, 1]) {
    const beam = new THREE.Mesh(new THREE.ConeGeometry(2.2, 16, 12, 1, true), beamMat);
    beam.rotation.x = Math.PI / 2;
    beam.position.set(side * 0.7 * profile.w, 0.55, len + 8);
    headBeams.add(beam);
  }
  headBeams.visible = false;
  inner.add(headBeams);

  // Nitro flame
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x5effec,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.44, 2.1, 10), flameMat);
  flame.rotation.x = -Math.PI / 2;
  flame.position.set(0, 0.58, -len - 1.05);
  flame.visible = false;
  inner.add(flame);

  return {
    root,
    inner,
    wheels,
    flame,
    flameMat,
    tailMat,
    reverseMat,
    headMat,
    headBeams,
    underglow,
    underglowMat,
    shadow,
  };
}

export function buildGhostCar(modelIndex: number): THREE.Group {
  const idx = ((modelIndex % CARS.length) + CARS.length) % CARS.length;
  const profile = MODEL_PROFILES[idx % MODEL_PROFILES.length];
  const grp = new THREE.Group();

  const ghostMat = new THREE.MeshBasicMaterial({
    color: 0x3ef7e4,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const wireMat = new THREE.LineBasicMaterial({
    color: 0x8efcf0,
    transparent: true,
    opacity: 0.65,
  });

  const len = profile.l;
  const outline: [number, number, number][] = [
    [-0.78 * profile.w, len, 0.66],
    [0.78 * profile.w, len, 0.66],
    [1.02 * profile.w, len - 0.65, 0.91],
    [1.05 * profile.w, 0.9, 1.03],
    [1.05 * profile.w, -1.25, 1.02],
    [0.94 * profile.w, -len, 0.8],
    [-0.94 * profile.w, -len, 0.8],
    [-1.05 * profile.w, -1.25, 1.02],
    [-1.05 * profile.w, 0.9, 1.03],
    [-1.02 * profile.w, len - 0.65, 0.91],
  ];
  const bodyGeom = buildHullGeometry(outline, 0.36);
  grp.add(new THREE.Mesh(bodyGeom, ghostMat));
  grp.add(new THREE.LineSegments(new THREE.EdgesGeometry(bodyGeom, 18), wireMat));

  const roofGeom = buildHullGeometry(
    [
      [-0.68 * profile.w, 0.58, 1.34 * profile.roof],
      [0.68 * profile.w, 0.58, 1.34 * profile.roof],
      [0.75 * profile.w, 0.16, 1.5 * profile.roof],
      [0.75 * profile.w, -0.93, 1.5 * profile.roof],
      [0.63 * profile.w, -1.25, 1.32 * profile.roof],
      [-0.63 * profile.w, -1.25, 1.32 * profile.roof],
      [-0.75 * profile.w, -0.93, 1.5 * profile.roof],
      [-0.75 * profile.w, 0.16, 1.5 * profile.roof],
    ],
    0.99
  );
  grp.add(new THREE.Mesh(roofGeom, ghostMat));
  grp.add(new THREE.LineSegments(new THREE.EdgesGeometry(roofGeom, 18), wireMat));

  return grp;
}

export function buildDriverTag(name: string): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(7, 15, 29, 0.82)';
  g.fillRect(6, 8, 244, 48);
  g.strokeStyle = 'rgba(34, 227, 210, 0.6)';
  g.lineWidth = 3;
  g.strokeRect(7, 9, 242, 46);
  g.font = '700 28px "Plus Jakarta Sans", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#f8fafc';
  g.fillText(name.slice(0, 14), 128, 33, 226);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, fog: false })
  );
  sprite.scale.set(5.8, 1.45, 1);
  sprite.position.y = 3.2;
  return sprite;
}
