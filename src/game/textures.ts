import * as THREE from 'three';
import type { LightingPreset, SurfaceType, TrackId } from './types';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

export function createAsphaltTexture(
  variant: SurfaceType,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);

  let seed = 42;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  if (variant === 'boardwalk') {
    ctx.fillStyle = '#754c29';
    ctx.fillRect(0, 0, 256, 256);
    const plankCount = 16;
    const ph = 256 / plankCount;
    for (let p = 0; p < plankCount; p++) {
      const y = p * ph;
      const shade = Math.floor((rnd() - 0.5) * 24);
      ctx.fillStyle = `rgb(${128 + shade}, ${84 + Math.floor(shade * 0.7)}, ${46 + Math.floor(shade * 0.5)})`;
      ctx.fillRect(0, y + 1, 256, ph - 2);
      ctx.fillStyle = 'rgba(30, 14, 4, 0.55)';
      ctx.fillRect(0, y, 256, 2);
      // Wood grain streaks
      ctx.fillStyle = 'rgba(40, 22, 8, 0.16)';
      for (let g = 0; g < 6; g++) {
        ctx.fillRect(Math.floor(rnd() * 200), y + 3 + rnd() * (ph - 6), 24 + rnd() * 48, 1.5);
      }
      // Edge rivets/bolts
      ctx.fillStyle = 'rgba(210, 195, 165, 0.65)';
      ctx.fillRect(10, y + ph * 0.4, 3, 3);
      ctx.fillRect(243, y + ph * 0.4, 3, 3);
    }
    ctx.fillStyle = 'rgba(255, 224, 170, 0.45)';
    ctx.fillRect(4, 0, 4, 256);
    ctx.fillRect(248, 0, 4, 256);
  } else if (variant === 'dirt') {
    ctx.fillStyle = '#7d5432';
    ctx.fillRect(0, 0, 256, 256);
    // Tire ruts
    ctx.fillStyle = 'rgba(54, 32, 16, 0.36)';
    ctx.fillRect(46, 0, 44, 256);
    ctx.fillRect(166, 0, 44, 256);
    for (let i = 0; i < 3600; i++) {
      const x = Math.floor(rnd() * 256);
      const y = Math.floor(rnd() * 256);
      ctx.fillStyle =
        rnd() > 0.48
          ? `rgba(212, 162, 112, ${(0.06 + rnd() * 0.14).toFixed(2)})`
          : `rgba(42, 24, 12, ${(0.08 + rnd() * 0.16).toFixed(2)})`;
      ctx.fillRect(x, y, 2 + Math.floor(rnd() * 3), 2 + Math.floor(rnd() * 4));
    }
    ctx.fillStyle = 'rgba(175, 132, 82, 0.55)';
    ctx.fillRect(4, 0, 6, 256);
    ctx.fillRect(246, 0, 6, 256);
  } else if (variant === 'ice') {
    const gr = ctx.createLinearGradient(0, 0, 256, 0);
    gr.addColorStop(0, '#bfe8fa');
    gr.addColorStop(0.5, '#dff6ff');
    gr.addColorStop(1, '#bfe8fa');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, 256, 256);
    // Ice sheen & crystalline fractures
    for (let i = 0; i < 65; i++) {
      ctx.strokeStyle =
        rnd() > 0.5 ? 'rgba(255, 255, 255, 0.68)' : 'rgba(92, 178, 224, 0.42)';
      ctx.lineWidth = 1 + rnd() * 1.5;
      const sx = rnd() * 256;
      const sy = rnd() * 256;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (rnd() - 0.5) * 58, sy + (rnd() - 0.5) * 58);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(110, 212, 255, 0.65)';
    ctx.fillRect(6, 0, 6, 256);
    ctx.fillRect(244, 0, 6, 256);
  } else if (variant === 'sandstone') {
    ctx.fillStyle = '#a8643a';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle =
        rnd() > 0.5 ? 'rgba(232, 174, 114, 0.16)' : 'rgba(116, 56, 28, 0.18)';
      ctx.fillRect(rnd() * 256, rnd() * 256, 10 + rnd() * 34, 2 + rnd() * 4);
    }
    ctx.fillStyle = 'rgba(255, 198, 128, 0.65)';
    ctx.fillRect(6, 0, 5, 256);
    ctx.fillRect(245, 0, 5, 256);
  } else if (variant === 'glass') {
    ctx.fillStyle = '#0c2336';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(34, 227, 210, 0.35)';
    ctx.lineWidth = 2;
    for (let y = 0; y < 256; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
    for (let x = 0; x <= 256; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();
    }
    ctx.fillStyle = '#22e3d2';
    ctx.fillRect(4, 0, 6, 256);
    ctx.fillRect(246, 0, 6, 256);
    ctx.fillStyle = 'rgba(255, 159, 56, 0.85)';
    ctx.fillRect(125, 16, 6, 48);
    ctx.fillRect(125, 144, 6, 48);
  } else if (variant === 'mossstone') {
    ctx.fillStyle = '#404c44';
    ctx.fillRect(0, 0, 256, 256);

    // Temple slab courses
    const rows = 8;
    const rh = 256 / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      const offset = (r % 2) * 32;
      for (let x = -32; x < 256; x += 64) {
        const shade = Math.floor((rnd() - 0.5) * 18);
        ctx.fillStyle = `rgb(${64 + shade}, ${78 + shade}, ${68 + shade})`;
        ctx.fillRect(x + offset + 2, y + 2, 60, rh - 4);
      }
      ctx.fillStyle = 'rgba(18, 28, 20, 0.55)';
      ctx.fillRect(0, y, 256, 2);
    }

    // Overgrown moss flecks along outer stone shoulders
    for (let i = 0; i < 650; i++) {
      const edge = rnd() > 0.5 ? rnd() * 52 : 204 + rnd() * 52;
      const y = rnd() * 256;
      ctx.fillStyle = rnd() > 0.4 ? 'rgba(46, 136, 62, 0.34)' : 'rgba(26, 78, 38, 0.38)';
      ctx.beginPath();
      ctx.arc(edge, y, 2 + rnd() * 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Carved stone curb trim & golden temple center markers
    ctx.fillStyle = 'rgba(104, 178, 92, 0.58)';
    ctx.fillRect(6, 0, 5, 256);
    ctx.fillRect(245, 0, 5, 256);
    ctx.fillStyle = 'rgba(255, 198, 92, 0.62)';
    ctx.fillRect(125, 18, 6, 44);
    ctx.fillRect(125, 146, 6, 44);
  } else {
    const base =
      variant === 'gravel'
        ? '#625d52'
        : variant === 'redrock'
          ? '#312b2f'
          : '#232934';
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle longitudinal tire tracks
    ctx.fillStyle = 'rgba(8, 12, 18, 0.16)';
    ctx.fillRect(48, 0, 42, 256);
    ctx.fillRect(166, 0, 42, 256);

    for (let i = 0; i < 3200; i++) {
      const x = Math.floor(rnd() * 256);
      const y = Math.floor(rnd() * 256);
      const bright = rnd() > 0.5;
      ctx.fillStyle = bright
        ? `rgba(255,255,255,${(0.02 + rnd() * 0.05).toFixed(3)})`
        : `rgba(0,0,0,${(0.03 + rnd() * 0.08).toFixed(3)})`;
      ctx.fillRect(x, y, 2, 2);
    }

    // Edge shoulder lines
    ctx.fillStyle = 'rgba(235, 245, 255, 0.72)';
    ctx.fillRect(6, 0, 5, 256);
    ctx.fillRect(245, 0, 5, 256);

    // Center dashed lane marker
    ctx.fillStyle = variant === 'redrock' ? 'rgba(255, 198, 112, 0.8)' : 'rgba(240, 248, 255, 0.72)';
    ctx.fillRect(126, 16, 4, 96);
    ctx.fillRect(126, 144, 4, 96);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBoostPadTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 256);
  ctx.fillStyle = '#071b2e';
  ctx.fillRect(0, 0, 128, 256);

  ctx.strokeStyle = '#22e3d2';
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, 120, 248);

  const chevrons = [196, 128, 60];
  chevrons.forEach((cy, idx) => {
    ctx.strokeStyle = idx === 2 ? '#ff9f38' : '#22e3d2';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(22, cy + 28);
    ctx.lineTo(64, cy - 18);
    ctx.lineTo(106, cy + 28);
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createTerrainTexture(trackId: TrackId, maxAnisotropy = 4): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const bg =
    trackId === 'canyon'
      ? '#b37440'
      : trackId === 'alpine'
        ? '#2d4f3b'
        : trackId === 'jungle'
          ? '#1e4a27'
          : trackId === 'city'
            ? '#161e2c'
            : '#388547';
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  let seed = 91;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  if (trackId === 'coast' || trackId === 'alpine' || trackId === 'jungle') {
    // Organic grass / rainforest moss patches & sunlit leaf strokes
    for (let i = 0; i < 480; i++) {
      const x = rnd() * 256;
      const y = rnd() * 256;
      ctx.fillStyle =
        rnd() > 0.48
          ? trackId === 'jungle'
            ? 'rgba(54, 138, 62, 0.3)'
            : trackId === 'alpine'
              ? 'rgba(72, 118, 86, 0.24)'
              : 'rgba(95, 178, 88, 0.28)'
          : 'rgba(12, 34, 18, 0.28)';
      ctx.beginPath();
      ctx.arc(x, y, 4 + rnd() * 11, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 2500; i++) {
      const x = rnd() * 256;
      const y = rnd() * 256;
      const h = 4 + rnd() * 8;
      ctx.strokeStyle =
        rnd() > 0.45
          ? trackId === 'jungle'
            ? 'rgba(84, 186, 86, 0.36)'
            : trackId === 'alpine'
              ? 'rgba(116, 165, 118, 0.34)'
              : 'rgba(148, 218, 108, 0.38)'
          : 'rgba(16, 46, 22, 0.36)';
      ctx.lineWidth = trackId === 'jungle' ? 1.5 : 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rnd() - 0.5) * 4, y - h);
      ctx.stroke();
    }
  } else if (trackId === 'canyon') {
    for (let i = 0; i < 1400; i++) {
      const x = rnd() * 256;
      const y = rnd() * 256;
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(235, 184, 122, 0.14)' : 'rgba(92, 42, 22, 0.14)';
      ctx.fillRect(x, y, 6 + rnd() * 14, 2 + rnd() * 3);
    }
  } else {
    // City grid plaza detail
    ctx.strokeStyle = 'rgba(34, 227, 210, 0.06)';
    ctx.lineWidth = 1;
    for (let g = 0; g < 256; g += 32) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, 256);
      ctx.moveTo(0, g);
      ctx.lineTo(256, g);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(40, 40);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createFinishLineTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 64);
  const cols = 16;
  const rows = 4;
  const cw = 256 / cols;
  const rh = 64 / rows;
  for (let x = 0; x < cols; x++) {
    for (let y = 0; y < rows; y++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#f8fafc' : '#0b1220';
      ctx.fillRect(x * cw, y * rh, cw, rh);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStartBannerTexture(title: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 128);
  const gr = ctx.createLinearGradient(0, 0, 1024, 0);
  gr.addColorStop(0, '#071422');
  gr.addColorStop(0.5, '#0e283b');
  gr.addColorStop(1, '#071422');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 1024, 128);

  ctx.strokeStyle = '#22e3d2';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 1008, 112);

  ctx.font = '700 54px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#e8fbff';
  ctx.fillText(title, 512, 66);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSkyGradientTexture(
  trackId: TrackId,
  lighting: LightingPreset
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8, 256);
  const gr = ctx.createLinearGradient(0, 0, 0, 256);
  let stops: string[];
  if (lighting === 'night') {
    stops =
      trackId === 'city'
        ? ['#030612', '#0a1530', '#182b4d', '#243a5a']
        : trackId === 'jungle'
          ? ['#020c0e', '#072226', '#0e3b38', '#1c4d3e']
          : ['#020814', '#08172e', '#102940', '#1a3548'];
  } else if (lighting === 'day') {
    stops =
      trackId === 'canyon'
        ? ['#0e5ca8', '#52a7e0', '#cde6f7', '#f5deb3']
        : trackId === 'jungle'
          ? ['#0c637a', '#35a6a1', '#9fe0ca', '#d6f2d8']
          : ['#1262a8', '#5cb4eb', '#bfe7fa', '#e5f2f4'];
  } else {
    // Sunset
    stops =
      trackId === 'alpine'
        ? ['#10263b', '#446d7a', '#ca9f78', '#f2cba0']
        : trackId === 'city'
          ? ['#070b1e', '#26345d', '#be5e7c', '#ef9c73']
          : trackId === 'canyon'
            ? ['#152546', '#724d69', '#e28450', '#ffd093']
            : trackId === 'jungle'
              ? ['#08242b', '#1b5748', '#d4945c', '#f5ce8d']
              : ['#081930', '#175478', '#e59a74', '#ffcf98'];
  }
  stops.forEach((hex, idx) => gr.addColorStop(idx / (stops.length - 1), hex));
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 8, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const gr = ctx.createRadialGradient(64, 64, 12, 64, 64, 62);
  gr.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  gr.addColorStop(0.55, 'rgba(0, 0, 0, 0.36)');
  gr.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSoftParticleTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 64);
  const gr = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  gr.addColorStop(0, 'rgba(255,255,255,0.95)');
  gr.addColorStop(0.45, 'rgba(255,255,255,0.45)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBuildingFacadeTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 256);
  ctx.fillStyle = '#141e2e';
  ctx.fillRect(0, 0, 128, 256);

  let seed = 211;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let y = 10; y < 246; y += 14) {
    for (let x = 10; x < 118; x += 18) {
      const lit = rnd();
      if (lit > 0.36) {
        ctx.fillStyle = lit > 0.78 ? '#3ef0e4' : lit > 0.56 ? '#ffd185' : '#9cc8ff';
        ctx.fillRect(x, y, 10, 7);
      } else {
        ctx.fillStyle = '#0c1320';
        ctx.fillRect(x, y, 10, 7);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
