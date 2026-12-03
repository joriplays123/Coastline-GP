import * as THREE from 'three';
import { buildCarRig, disposeObject3D } from './carBuilder';
import { cleanCustomization } from './data';
import { createContactShadowTexture } from './textures';
import type { CarCustomization } from './types';

const THUMB_CACHE = new Map<string, string>();

const SHOWCASE_CUSTOM_BY_CAR: Record<number, Partial<CarCustomization>> = {
  14: { paint: 5, rimStyle: 1, spoilerStyle: 2, bodyKit: 2, decal: 1 }, // Cobra Apex - Corsa Crimson
  15: { paint: 0, rimStyle: 2, spoilerStyle: 2, bodyKit: 2, decal: 2 }, // Mirage Proto - Tidal Cyan
  16: { paint: 3, rimStyle: 1, spoilerStyle: 1, bodyKit: 1, decal: 3 }, // Spectre RS-E - Ultraviolet
  17: { paint: 6, rimStyle: 3, spoilerStyle: 2, bodyKit: 2, decal: 1 }, // Valkyrie GT - Solar Gold
  18: { paint: 2, rimStyle: 2, spoilerStyle: 2, bodyKit: 2, decal: 2 }, // Hyperion R - Glacier Pearl
};

export function getCarShowcaseCustom(carId: number): CarCustomization {
  return cleanCustomization(SHOWCASE_CUSTOM_BY_CAR[carId] ?? { paint: carId % 8 });
}

export function renderBatchCarThumbnails(carIds: number[]): Record<number, string> {
  const uniqueIds = Array.from(new Set(carIds));
  const result: Record<number, string> = {};
  const pending: number[] = [];

  for (const id of uniqueIds) {
    const key = `car_${id}`;
    const cached = THUMB_CACHE.get(key);
    if (cached) {
      result[id] = cached;
    } else {
      pending.push(id);
    }
  }

  if (pending.length === 0 || typeof document === 'undefined') {
    return result;
  }

  let renderer: THREE.WebGLRenderer | null = null;
  let shadowTex: THREE.CanvasTexture | null = null;

  try {
    const width = 240;
    const height = 136;
    renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
    });
    renderer.setSize(width, height, false);
    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 60);
    camera.position.set(4.55, 2.0, 5.25);
    camera.lookAt(0, 0.68, 0.1);

    const hemi = new THREE.HemisphereLight(0xdff6ff, 0x16243a, 1.35);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.1);
    keyLight.position.set(6, 9, 7);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x22e3d2, 1.25);
    rimLight.position.set(-7, 4, -5);
    scene.add(rimLight);

    const warmFill = new THREE.DirectionalLight(0xffb469, 0.65);
    warmFill.position.set(4, 2, -6);
    scene.add(warmFill);

    shadowTex = createContactShadowTexture();

    for (const id of pending) {
      const rig = buildCarRig(id, getCarShowcaseCustom(id), shadowTex, false);
      rig.root.rotation.y = 0.22;
      rig.underglowMat.opacity = 0.22;
      scene.add(rig.root);

      renderer.render(scene, camera);
      const dataUrl = renderer.domElement.toDataURL('image/png');
      THUMB_CACHE.set(`car_${id}`, dataUrl);
      result[id] = dataUrl;

      scene.remove(rig.root);
      disposeObject3D(rig.root);
    }
  } catch {
    // Graceful fallback if WebGL context cannot be created
  } finally {
    if (shadowTex) shadowTex.dispose();
    if (renderer) {
      const gl = renderer.getContext();
      renderer.dispose();
      try {
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      } catch {
        // ignore context lose errors
      }
    }
  }

  return result;
}
