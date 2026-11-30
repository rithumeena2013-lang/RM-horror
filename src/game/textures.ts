import * as THREE from 'three';
import { GhostVariant } from '../types/game';

function configureTexture(tex: THREE.CanvasTexture, repeatX = 1, repeatY = 1, isColor = true, maxAnisotropy = 4) {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createSchoolFloorTexture(isDark: boolean, maxAniso: number): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const rc = document.createElement('canvas');
  rc.width = size;
  rc.height = size;
  const rctx = rc.getContext('2d')!;

  ctx.fillStyle = isDark ? '#1e2124' : '#6c6a61';
  ctx.fillRect(0, 0, size, size);

  rctx.fillStyle = '#999999';
  rctx.fillRect(0, 0, size, size);

  const tiles = 4;
  const tileSize = size / tiles;
  for (let y = 0; y < tiles; y++) {
    for (let x = 0; x < tiles; x++) {
      const shade = ((x + y) % 2 === 0 ? 1 : -1) * (isDark ? 6 : 10) + (Math.random() * 8 - 4);
      const base = isDark ? 34 : 112;
      const v = Math.max(12, Math.min(200, Math.round(base + shade)));
      ctx.fillStyle = `rgb(${v}, ${v + 1}, ${v - 2})`;
      ctx.fillRect(x * tileSize + 2, y * tileSize + 2, tileSize - 4, tileSize - 4);

      // Terrazzo speckles
      for (let s = 0; s < 40; s++) {
        const sx = x * tileSize + Math.random() * tileSize;
        const sy = y * tileSize + Math.random() * tileSize;
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.28)' : 'rgba(200,195,180,0.12)';
        ctx.fillRect(sx, sy, 2, 2);
      }

      // Moisture patches in roughness map
      const rVal = 110 + Math.floor(Math.random() * 110);
      rctx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      rctx.fillRect(x * tileSize + 2, y * tileSize + 2, tileSize - 4, tileSize - 4);
    }
  }

  // Grime / dark puddle streaks & glossy blood stains in haunted chapters
  for (let i = 0; i < (isDark ? 14 : 6); i++) {
    const gx = Math.random() * size;
    const gy = Math.random() * size;
    const isBlood = isDark && i >= 4;
    const radius = isBlood ? 24 + Math.random() * 48 : 55;
    const grad = ctx.createRadialGradient(gx, gy, 3, gx, gy, radius);
    if (isBlood) {
      grad.addColorStop(0, 'rgba(82, 4, 6, 0.88)');
      grad.addColorStop(0.55, 'rgba(48, 3, 5, 0.58)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
    } else {
      grad.addColorStop(0, isDark ? 'rgba(8, 6, 6, 0.55)' : 'rgba(30, 26, 20, 0.22)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const rgrad = rctx.createRadialGradient(gx, gy, 3, gx, gy, radius);
    rgrad.addColorStop(0, isBlood ? 'rgba(18,18,18,0.95)' : 'rgba(35,35,35,0.8)');
    rgrad.addColorStop(1, 'rgba(0,0,0,0)');
    rctx.fillStyle = rgrad;
    rctx.fillRect(0, 0, size, size);
  }

  // Dragged blood streaks across tiles in haunted chapters
  if (isDark) {
    ctx.strokeStyle = 'rgba(72, 4, 6, 0.72)';
    ctx.lineWidth = 4;
    for (let d = 0; d < 5; d++) {
      const sx = Math.random() * size;
      const sy = Math.random() * size;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (Math.random() - 0.5) * 90, sy + 60 + Math.random() * 110);
      ctx.stroke();
    }
  }

  // Grout lines & tile bevel relief for normalMap
  const nCanvas = document.createElement('canvas');
  nCanvas.width = size;
  nCanvas.height = size;
  const nctx = nCanvas.getContext('2d')!;
  nctx.fillStyle = 'rgb(128,128,255)';
  nctx.fillRect(0, 0, size, size);
  for (let i = 0; i < tiles; i++) {
    const pos = i * tileSize;
    nctx.fillStyle = 'rgb(128,70,220)';
    nctx.fillRect(0, pos, size, 3);
    nctx.fillStyle = 'rgb(128,185,220)';
    nctx.fillRect(0, pos + 3, size, 2);
    nctx.fillStyle = 'rgb(70,128,220)';
    nctx.fillRect(pos, 0, 3, size);
    nctx.fillStyle = 'rgb(185,128,220)';
    nctx.fillRect(pos + 3, 0, 2, size);
  }

  return {
    map: configureTexture(new THREE.CanvasTexture(c), 12, 12, true, maxAniso),
    roughnessMap: configureTexture(new THREE.CanvasTexture(rc), 12, 12, false, maxAniso),
    normalMap: configureTexture(new THREE.CanvasTexture(nCanvas), 12, 12, false, maxAniso),
  };
}

export function createSchoolWallTexture(isDark: boolean, maxAniso: number): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const bc = document.createElement('canvas');
  bc.width = size;
  bc.height = size;
  const bctx = bc.getContext('2d')!;

  const nc = document.createElement('canvas');
  nc.width = size;
  nc.height = size;
  const nctx = nc.getContext('2d')!;

  // Upper plaster
  ctx.fillStyle = isDark ? '#323638' : '#8a8679';
  ctx.fillRect(0, 0, size, size * 0.56);

  // Lower institutional wainscot: pale cracked hospital/school tiles in haunted levels so bloody handprints pop
  ctx.fillStyle = isDark ? '#545b5f' : '#4a5a52';
  ctx.fillRect(0, size * 0.56, size, size * 0.44);

  if (isDark) {
    // Ceramic tile grid on lower wainscot
    const tileCols = 8;
    const tileRows = 4;
    const tw = size / tileCols;
    const th = (size * 0.44) / tileRows;
    for (let r = 0; r < tileRows; r++) {
      for (let col = 0; col < tileCols; col++) {
        const tx = col * tw;
        const ty = size * 0.56 + r * th;
        const shade = 74 + Math.floor(Math.random() * 18);
        ctx.fillStyle = `rgb(${shade}, ${shade + 5}, ${shade + 8})`;
        ctx.fillRect(tx + 2, ty + 2, tw - 4, th - 4);
      }
    }
    ctx.strokeStyle = 'rgba(12, 16, 18, 0.72)';
    ctx.lineWidth = 2;
    for (let cIdx = 0; cIdx <= tileCols; cIdx++) {
      ctx.beginPath();
      ctx.moveTo(cIdx * tw, size * 0.56);
      ctx.lineTo(cIdx * tw, size);
      ctx.stroke();
    }
    for (let rIdx = 0; rIdx <= tileRows; rIdx++) {
      ctx.beginPath();
      ctx.moveTo(0, size * 0.56 + rIdx * th);
      ctx.lineTo(size, size * 0.56 + rIdx * th);
      ctx.stroke();
    }
  }

  // Trim rail
  ctx.fillStyle = isDark ? '#14191c' : '#2d3531';
  ctx.fillRect(0, size * 0.548, size, 12);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#b0b0b0';
  bctx.fillRect(0, size * 0.548, size, 12);

  nctx.fillStyle = 'rgb(128,128,255)';
  nctx.fillRect(0, 0, size, size);
  nctx.fillStyle = 'rgb(128,200,235)';
  nctx.fillRect(0, size * 0.545, size, 6);
  nctx.fillStyle = 'rgb(128,55,235)';
  nctx.fillRect(0, size * 0.57, size, 6);

  // Peeling paint, water leaks, vertical grime
  for (let i = 0; i < 45; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const w = 6 + Math.random() * 28;
    const h = 25 + Math.random() * 140;
    ctx.fillStyle = isDark ? 'rgba(8, 10, 8, 0.28)' : 'rgba(40, 38, 30, 0.14)';
    ctx.fillRect(x, y, w, h);

    bctx.fillStyle = Math.random() > 0.5 ? 'rgba(40,40,40,0.4)' : 'rgba(200,200,200,0.25)';
    bctx.fillRect(x, y, w * 0.7, h * 0.5);

    nctx.fillStyle = Math.random() > 0.5 ? 'rgba(155,115,245,0.45)' : 'rgba(100,145,245,0.45)';
    nctx.fillRect(x, y, w * 0.65, h * 0.45);
  }

  // Bloody drips & 4-finger claw smears in haunted levels
  if (isDark) {
    for (let s = 0; s < 10; s++) {
      const bx = 30 + Math.random() * (size - 60);
      const by = 140 + Math.random() * 240;
      const g = ctx.createRadialGradient(bx, by, 2, bx, by, 34);
      g.addColorStop(0, 'rgba(88, 5, 8, 0.75)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(bx - 36, by - 36, 72, 72);

      ctx.strokeStyle = 'rgba(78, 4, 6, 0.78)';
      ctx.lineWidth = 3;
      for (let f = 0; f < 4; f++) {
        ctx.beginPath();
        ctx.moveTo(bx - 12 + f * 7, by);
        ctx.lineTo(bx - 10 + f * 7 + (Math.random() - 0.5) * 6, by + 38 + Math.random() * 65);
        ctx.stroke();
      }
    }
  }

  // Hairline cracks
  ctx.strokeStyle = isDark ? 'rgba(5,5,5,0.65)' : 'rgba(35,32,28,0.4)';
  ctx.lineWidth = 1.5;
  bctx.strokeStyle = '#1a1a1a';
  bctx.lineWidth = 2;
  for (let k = 0; k < 8; k++) {
    let cx = Math.random() * size;
    let cy = Math.random() * size;
    ctx.beginPath();
    bctx.beginPath();
    ctx.moveTo(cx, cy);
    bctx.moveTo(cx, cy);
    for (let seg = 0; seg < 6; seg++) {
      cx += (Math.random() - 0.5) * 32;
      cy += Math.random() * 28;
      ctx.lineTo(cx, cy);
      bctx.lineTo(cx, cy);
    }
    ctx.stroke();
    bctx.stroke();
  }

  return {
    map: configureTexture(new THREE.CanvasTexture(c), 4, 1, true, maxAniso),
    bumpMap: configureTexture(new THREE.CanvasTexture(bc), 4, 1, false, maxAniso),
    normalMap: configureTexture(new THREE.CanvasTexture(nc), 4, 1, false, maxAniso),
  };
}

export function createLockerTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Weathered institutional slate-blue metal lockers
  ctx.fillStyle = '#244156';
  ctx.fillRect(0, 0, 256, 512);
  ctx.strokeStyle = '#0e1b24';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 240, 496);

  // Subtle vertical wear highlight
  const sheen = ctx.createLinearGradient(0, 0, 256, 0);
  sheen.addColorStop(0, 'rgba(255,255,255,0.06)');
  sheen.addColorStop(0.5, 'rgba(0,0,0,0.04)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, 256, 512);

  // Louver vents at top and bottom
  ctx.fillStyle = '#081016';
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(44, 48 + i * 16, 168, 7);
    ctx.fillRect(44, 372 + i * 16, 168, 7);
  }

  // Rust & blood grime streaks
  const rust = ctx.createLinearGradient(0, 200, 0, 512);
  rust.addColorStop(0, 'rgba(92, 32, 18, 0.08)');
  rust.addColorStop(1, 'rgba(58, 16, 12, 0.52)');
  ctx.fillStyle = rust;
  ctx.fillRect(0, 0, 256, 512);

  // Handle plate
  ctx.fillStyle = '#6c7a86';
  ctx.fillRect(198, 232, 22, 54);

  return configureTexture(new THREE.CanvasTexture(c), 1, 1, true, maxAniso);
}

export function createWoodTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#3c291b';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(20,12,8,0.28)' : 'rgba(95,66,42,0.16)';
    ctx.fillRect(0, Math.random() * 256, 256, 2 + Math.random() * 5);
  }
  return configureTexture(new THREE.CanvasTexture(c), 1, 1, true, maxAniso);
}

/**
 * Generates ultra-scary, uncanny hyper-detailed procedural Ghost Face textures (albedo + bump)
 * designed to catch flashlight beams with wet specular skin pores, sunken blackened sockets,
 * stretched cracked grins, and unnatural asymmetry.
 */
export function createUncannyGhostFaceTexture(
  variant: GhostVariant,
  maxAniso: number
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const bc = document.createElement('canvas');
  bc.width = size;
  bc.height = size;
  const bctx = bc.getContext('2d')!;

  const rc = document.createElement('canvas');
  rc.width = size;
  rc.height = size;
  const rctx = rc.getContext('2d')!;

  // Base corpse skin tone per variant — pale spectral ash for the haunted student/schoolgirl look
  const baseSkin =
    variant === 'hollow_student'
      ? '#c8c4bc'
      : variant === 'porcelain_grin'
      ? '#dad7cf'
      : variant === 'weeping_void'
      ? '#a8aeae'
      : '#7d6b64';

  ctx.fillStyle = baseSkin;
  ctx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  rctx.fillStyle = variant === 'porcelain_grin' ? '#484848' : '#707070'; // clammy wet sheen
  rctx.fillRect(0, 0, size, size);

  // Mottled bruising, veins, and corpse lividity
  for (let i = 0; i < 160; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 8 + Math.random() * 44;
    const grad = ctx.createRadialGradient(x, y, 1, x, y, r);
    const dark = Math.random() > 0.35;
    grad.addColorStop(0, dark ? 'rgba(32, 26, 28, 0.24)' : 'rgba(195, 190, 178, 0.14)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  // Skin pores & wrinkled furrows in bump map
  for (let p = 0; p < 1600; p++) {
    const px = Math.random() * size;
    const py = Math.random() * size;
    bctx.fillStyle = Math.random() > 0.5 ? 'rgba(30,30,30,0.45)' : 'rgba(220,220,220,0.22)';
    bctx.fillRect(px, py, 2, 2);
  }

  // Fine branching dark veins across temples & cheeks
  ctx.strokeStyle = variant === 'burnt_principal' ? 'rgba(40, 8, 8, 0.65)' : 'rgba(42, 34, 48, 0.48)';
  bctx.strokeStyle = '#505050';
  for (let v = 0; v < 24; v++) {
    let vx = Math.random() * size;
    let vy = Math.random() * size;
    ctx.lineWidth = 1 + Math.random() * 1.4;
    bctx.lineWidth = 1.5;
    ctx.beginPath();
    bctx.beginPath();
    ctx.moveTo(vx, vy);
    bctx.moveTo(vx, vy);
    for (let s = 0; s < 5; s++) {
      vx += (Math.random() - 0.5) * 45;
      vy += (Math.random() - 0.5) * 45;
      ctx.lineTo(vx, vy);
      bctx.lineTo(vx, vy);
    }
    ctx.stroke();
    bctx.stroke();
  }

  // Deep sunken asymmetrical eye sockets (UV center around x=175, 337; y=195)
  const drawSocket = (cx: number, cy: number, rx: number, ry: number, tilt: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);
    const g = ctx.createRadialGradient(0, 0, 6, 0, 0, rx);
    g.addColorStop(0, '#040305');
    g.addColorStop(0.55, 'rgba(18, 12, 16, 0.92)');
    g.addColorStop(1, 'rgba(45, 30, 32, 0)');
    ctx.fillStyle = g;
    ctx.scale(1, ry / rx);
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    bctx.save();
    bctx.translate(cx, cy);
    bctx.rotate(tilt);
    const bg = bctx.createRadialGradient(0, 0, 4, 0, 0, rx);
    bg.addColorStop(0, '#080808');
    bg.addColorStop(1, 'rgba(128,128,128,0)');
    bctx.fillStyle = bg;
    bctx.scale(1, ry / rx);
    bctx.beginPath();
    bctx.arc(0, 0, rx, 0, Math.PI * 2);
    bctx.fill();
    bctx.restore();
  };

  drawSocket(178, 198, 56, 68, -0.14);
  drawSocket(334, 190, 58, 74, 0.19); // Unsettling asymmetry!

  // Weeping dark ichor / tears running down cheeks
  const tearStreaks = variant === 'weeping_void' ? 8 : 4;
  for (let t = 0; t < tearStreaks; t++) {
    const tx = (t % 2 === 0 ? 172 : 336) + (Math.random() - 0.5) * 28;
    const ty = 225;
    const len = 90 + Math.random() * 140;
    const tg = ctx.createLinearGradient(tx, ty, tx, ty + len);
    tg.addColorStop(0, 'rgba(10, 4, 6, 0.9)');
    tg.addColorStop(0.7, 'rgba(30, 6, 8, 0.65)');
    tg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = tg;
    ctx.fillRect(tx - 4, ty, 8 + Math.random() * 5, len);

    // Wet glossy tear trail in roughness map
    rctx.fillStyle = '#181818';
    rctx.fillRect(tx - 3, ty, 6, len * 0.85);
  }

  // Gaunt hollowed nasal cavity & cheekbones
  ctx.fillStyle = 'rgba(14, 10, 12, 0.88)';
  ctx.beginPath();
  ctx.moveTo(256, 232);
  ctx.lineTo(234, 286);
  ctx.lineTo(252, 278);
  ctx.lineTo(256, 290);
  ctx.lineTo(260, 278);
  ctx.lineTo(278, 286);
  ctx.closePath();
  ctx.fill();

  // Stretched unnatural mouth slit almost ear-to-ear with bloodied cracks
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(106, 316);
  ctx.quadraticCurveTo(256, 430, 406, 304);
  ctx.quadraticCurveTo(256, 368, 106, 316);
  ctx.fillStyle = '#070203';
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(112, 8, 12, 0.92)';
  ctx.stroke();
  ctx.restore();

  // Smeared crimson cheek lacerations & bizarre stitched scars
  ctx.strokeStyle = 'rgba(102, 6, 10, 0.85)';
  ctx.lineWidth = 2.6;
  for (let s = 0; s < 10; s++) {
    const sx = 122 + s * 28;
    const sy = 328 + Math.sin((s / 9) * Math.PI) * 44;
    ctx.beginPath();
    ctx.moveTo(sx - 5, sy - 16);
    ctx.lineTo(sx + 5, sy + 18);
    ctx.stroke();
  }

  // Strange hollowed vertical forehead fracture / third-eye scar
  ctx.fillStyle = 'rgba(18, 4, 6, 0.9)';
  ctx.beginPath();
  ctx.ellipse(256, 114, 11, 26, 0.08, 0, Math.PI * 2);
  ctx.fill();
  rctx.fillStyle = '#141414';
  rctx.fillRect(244, 88, 24, 54);

  // Jagged uneven blood-stained teeth along upper & lower rim
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const tx = 132 + t * 248;
    const ty = 326 + Math.sin(t * Math.PI) * 34;
    ctx.fillStyle = i % 3 === 0 ? '#7a5248' : '#d2cab6';
    ctx.fillRect(tx - 4, ty - 2, 8, 16 + (i % 2) * 5);
    ctx.fillRect(tx - 3, ty + 20, 7, 14);
  }

  // Porcelain cracks or burn scars
  if (variant === 'porcelain_grin' || variant === 'burnt_principal') {
    ctx.strokeStyle = variant === 'burnt_principal' ? 'rgba(28, 6, 4, 0.9)' : 'rgba(15, 15, 18, 0.85)';
    ctx.lineWidth = 2.5;
    bctx.strokeStyle = '#111111';
    bctx.lineWidth = 3;
    for (let cIdx = 0; cIdx < 6; cIdx++) {
      let cx = 120 + Math.random() * 270;
      let cy = 110 + Math.random() * 260;
      ctx.beginPath();
      bctx.beginPath();
      ctx.moveTo(cx, cy);
      bctx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += (Math.random() - 0.5) * 40;
        cy += (Math.random() - 0.5) * 40;
        ctx.lineTo(cx, cy);
        bctx.lineTo(cx, cy);
      }
      ctx.stroke();
      bctx.stroke();
    }
  }

  return {
    map: configureTexture(new THREE.CanvasTexture(c), 1, 1, true, maxAniso),
    bumpMap: configureTexture(new THREE.CanvasTexture(bc), 1, 1, false, maxAniso),
    roughnessMap: configureTexture(new THREE.CanvasTexture(rc), 1, 1, false, maxAniso),
  };
}

export function createBloodshotEyeTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  // Darkened ring fading into piercing spectral glowing white center
  ctx.fillStyle = '#12080a';
  ctx.fillRect(0, 0, 128, 128);

  const glow = ctx.createRadialGradient(64, 64, 4, 64, 64, 52);
  glow.addColorStop(0, '#ffffff');
  glow.addColorStop(0.32, '#e6f6ff');
  glow.addColorStop(0.58, 'rgba(175, 210, 230, 0.55)');
  glow.addColorStop(1, 'rgba(12, 8, 10, 1)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(64, 64, 54, 0, Math.PI * 2);
  ctx.fill();

  return configureTexture(new THREE.CanvasTexture(c), 1, 1, true, maxAniso);
}

export function createBloodiedUniformTexture(maxAniso: number, darkCoat = false): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = darkCoat ? '#1f1a1a' : '#b7b2a6';
  ctx.fillRect(0, 0, size, size);

  // Subtle fabric pleats & grime wrinkles
  for (let x = 0; x < size; x += 28) {
    ctx.fillStyle = darkCoat ? 'rgba(0,0,0,0.28)' : 'rgba(40,36,32,0.18)';
    ctx.fillRect(x, 0, 8, size);
  }
  for (let i = 0; i < 65; i++) {
    const gx = Math.random() * size;
    const gy = Math.random() * size;
    const r = 18 + Math.random() * 52;
    const g = ctx.createRadialGradient(gx, gy, 2, gx, gy, r);
    g.addColorStop(0, 'rgba(28, 24, 20, 0.32)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }

  // Heavy dried & fresh blood splatters across torso/skirt
  for (let b = 0; b < 36; b++) {
    const bx = Math.random() * size;
    const by = Math.random() * size;
    const rad = 10 + Math.random() * 48;
    const g = ctx.createRadialGradient(bx, by, 2, bx, by, rad);
    g.addColorStop(0, 'rgba(54, 3, 4, 0.92)');
    g.addColorStop(0.55, 'rgba(92, 6, 8, 0.72)');
    g.addColorStop(1, 'rgba(92, 6, 8, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(bx, by, rad, rad * (0.7 + Math.random() * 0.9), Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  return configureTexture(new THREE.CanvasTexture(c), 1, 1, true, maxAniso);
}

export function createClassroomSignTexture(maxAniso: number, label = 'CLASSROOM 101 →'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#1f1b19';
  ctx.fillRect(0, 0, 512, 256);

  // Rusted metallic border
  ctx.strokeStyle = '#7b746a';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 488, 232);

  // Grime & rust mottling
  for (let i = 0; i < 45; i++) {
    const rx = Math.random() * 512;
    const ry = Math.random() * 256;
    const rr = 14 + Math.random() * 44;
    const g = ctx.createRadialGradient(rx, ry, 2, rx, ry, rr);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(72, 28, 12, 0.45)' : 'rgba(8, 8, 8, 0.45)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);
  }

  ctx.fillStyle = '#cfc9bd';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 54px sans-serif';
  const parts = label.split(' ');
  if (parts.length >= 2) {
    ctx.fillText(parts[0], 256, 90);
    ctx.font = 'bold 62px sans-serif';
    ctx.fillText(parts.slice(1).join(' '), 256, 170);
  } else {
    ctx.fillText(label, 256, 128);
  }

  // Dripping dried blood down edge of sign
  ctx.fillStyle = 'rgba(74, 4, 6, 0.85)';
  for (let d = 0; d < 6; d++) {
    const dx = 45 + d * 82;
    ctx.fillRect(dx, 200, 6, 56);
  }

  const tex = configureTexture(new THREE.CanvasTexture(c), 1, 1, true, maxAniso);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export interface BloodDecalTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

export function createHighResBloodDecalTexture(
  variant: number,
  maxAniso: number
): BloodDecalTextureSet {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const rc = document.createElement('canvas');
  rc.width = size;
  rc.height = size;
  const rctx = rc.getContext('2d')!;

  const bc = document.createElement('canvas');
  bc.width = size;
  bc.height = size;
  const bctx = bc.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  // Roughness base: matte outside blood, wet glossy (dark value) where blood sits
  rctx.fillStyle = '#e5e5e5';
  rctx.fillRect(0, 0, size, size);
  // Bump base: flat mid-low outside blood, thick raised coagulated ridges inside
  bctx.fillStyle = '#202020';
  bctx.fillRect(0, 0, size, size);

  let seed = (variant + 1) * 9173 + 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const paintBloodBlob = (
    x: number,
    y: number,
    rx: number,
    ry: number,
    rot: number,
    alpha: number,
    darkCore = true
  ) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    const g = ctx.createRadialGradient(0, 0, Math.min(rx, ry) * 0.12, 0, 0, Math.max(rx, ry));
    g.addColorStop(0, darkCore ? `rgba(38, 2, 3, ${alpha})` : `rgba(112, 8, 10, ${alpha})`);
    g.addColorStop(0.55, `rgba(96, 6, 8, ${alpha * 0.92})`);
    g.addColorStop(0.85, `rgba(138, 14, 14, ${alpha * 0.55})`);
    g.addColorStop(1, 'rgba(138, 14, 14, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    rctx.save();
    rctx.translate(x, y);
    rctx.rotate(rot);
    rctx.fillStyle = `rgba(18, 18, 18, ${Math.min(1, alpha * 0.9)})`;
    rctx.beginPath();
    rctx.ellipse(0, 0, rx * 0.85, ry * 0.85, 0, 0, Math.PI * 2);
    rctx.fill();
    rctx.restore();

    bctx.save();
    bctx.translate(x, y);
    bctx.rotate(rot);
    bctx.fillStyle = `rgba(210, 210, 210, ${alpha * 0.72})`;
    bctx.beginPath();
    bctx.ellipse(0, 0, rx * 0.78, ry * 0.78, 0, 0, Math.PI * 2);
    bctx.fill();
    bctx.restore();
  };

  const paintGravityDrip = (x: number, y: number, len: number, width: number, alpha: number) => {
    const grad = ctx.createLinearGradient(x, y, x, y + len);
    grad.addColorStop(0, `rgba(48, 3, 4, ${alpha})`);
    grad.addColorStop(0.65, `rgba(105, 8, 9, ${alpha * 0.88})`);
    grad.addColorStop(1, `rgba(42, 2, 3, ${alpha * 0.95})`);

    ctx.strokeStyle = grad;
    ctx.lineCap = 'round';
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    let cx = x;
    const steps = 6;
    for (let s = 1; s <= steps; s++) {
      cx += (rand() - 0.5) * width * 0.9;
      ctx.lineTo(cx, y + (len * s) / steps);
    }
    ctx.stroke();

    // Thick coagulated droplet bulb at bottom tip
    paintBloodBlob(cx, y + len, width * 0.95, width * 1.35, 0, alpha, true);

    rctx.strokeStyle = `rgba(14, 14, 14, ${alpha * 0.95})`;
    rctx.lineCap = 'round';
    rctx.lineWidth = width * 0.95;
    rctx.beginPath();
    rctx.moveTo(x, y);
    rctx.lineTo(cx, y + len);
    rctx.stroke();

    bctx.strokeStyle = `rgba(225, 225, 225, ${alpha * 0.75})`;
    bctx.lineCap = 'round';
    bctx.lineWidth = width * 0.85;
    bctx.beginPath();
    bctx.moveTo(x, y);
    bctx.lineTo(cx, y + len);
    bctx.stroke();
  };

  const mode = Math.abs(variant) % 4;

  if (mode === 0) {
    // Variant 0: Smudged bloody handprint with splayed fingers & downward drag drips
    paintBloodBlob(248, 250, 62, 74, -0.1, 0.92, true);
    paintBloodBlob(268, 285, 44, 58, 0.22, 0.85, true);
    // Heel smear below palm
    for (let i = 0; i < 4; i++) {
      paintGravityDrip(215 + i * 24 + (rand() - 0.5) * 8, 290, 95 + rand() * 90, 5 + rand() * 4, 0.85);
    }
    // 5 fingers splayed + smudged downward slightly
    const fingers: Array<[number, number, number, number, number]> = [
      [172, 228, 16, 46, -0.58], // thumb
      [205, 148, 15, 58, -0.18], // index
      [246, 128, 16, 66, -0.02], // middle
      [288, 142, 15, 58, 0.14],  // ring
      [322, 174, 13, 46, 0.34],  // pinky
    ];
    fingers.forEach(([fx, fy, rx, ry, rot]) => {
      paintBloodBlob(fx, fy, rx, ry, rot, 0.9, true);
      paintBloodBlob(fx, fy + 26, rx * 0.85, ry * 0.65, rot, 0.72, false);
      paintGravityDrip(fx, fy + ry * 0.6, 55 + rand() * 75, 4 + rand() * 3, 0.78);
    });
  } else if (mode === 1) {
    // Variant 1: Violent arterial spray splatter with radial droplets and gravity runs
    paintBloodBlob(240, 200, 68, 52, -0.35, 0.94, true);
    paintBloodBlob(285, 225, 42, 36, 0.4, 0.86, false);
    for (let i = 0; i < 48; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = 24 + Math.pow(rand(), 0.75) * 180;
      const px = 250 + Math.cos(ang) * dist;
      const py = 205 + Math.sin(ang) * dist * 0.82;
      const rad = 3 + rand() * (dist < 90 ? 18 : 8);
      paintBloodBlob(px, py, rad * 1.45, rad * 0.75, ang, 0.55 + rand() * 0.4, dist < 100);
    }
    for (let d = 0; d < 14; d++) {
      const dx = 145 + rand() * 220;
      const dy = 175 + rand() * 75;
      paintGravityDrip(dx, dy, 65 + rand() * 160, 2.5 + rand() * 5.5, 0.75 + rand() * 0.22);
    }
  } else if (mode === 2) {
    // Variant 2: Four desperate clawed fingernail gouges dragging down the plaster
    for (let f = 0; f < 4; f++) {
      const startX = 155 + f * 58 + (rand() - 0.5) * 12;
      const startY = 85 + Math.abs(f - 1.5) * 18;
      const endX = startX + 34 + (rand() - 0.5) * 18;
      const endY = 395 + (rand() - 0.5) * 35;

      for (let t = 0; t <= 26; t++) {
        const u = t / 26;
        const px = startX + (endX - startX) * u + Math.sin(u * 5 + f) * 5;
        const py = startY + (endY - startY) * u;
        const w = (1 - u * 0.55) * (15 + rand() * 5);
        paintBloodBlob(px, py, w, w * 1.45, 0.14, 0.88 - u * 0.22, u < 0.45);
      }
      paintGravityDrip(endX - 6, endY - 12, 45 + rand() * 65, 3.5 + rand() * 3, 0.82);
    }
  } else {
    // Variant 3: Wide dragged body/palm wipe smear across corridor wall
    for (let s = 0; s < 32; s++) {
      const u = s / 31;
      const sx = 85 + u * 335;
      const sy = 195 + Math.sin(u * Math.PI * 1.2) * 36 + (rand() - 0.5) * 26;
      const rx = 28 + rand() * 24;
      const ry = 22 + (1 - u * 0.45) * 34;
      paintBloodBlob(sx, sy, rx, ry, -0.18 + (rand() - 0.5) * 0.3, 0.78 - u * 0.28, u < 0.55);
      if (s % 3 === 0) {
        paintGravityDrip(sx, sy + ry * 0.4, 55 + rand() * 145, 3 + rand() * 4.5, 0.72 + rand() * 0.22);
      }
    }
  }

  // Fine mist micro-droplets around all variants for photorealistic edge breakup
  for (let m = 0; m < 75; m++) {
    const mx = 40 + rand() * (size - 80);
    const my = 40 + rand() * (size - 80);
    const mr = 1.2 + rand() * 3.8;
    paintBloodBlob(mx, my, mr, mr * (0.8 + rand() * 0.6), rand() * Math.PI, 0.35 + rand() * 0.45, false);
  }

  const configureDecal = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = configureTexture(new THREE.CanvasTexture(canvas), 1, 1, isColor, maxAniso);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  };

  return {
    map: configureDecal(c, true),
    roughnessMap: configureDecal(rc, false),
    bumpMap: configureDecal(bc, false),
  };
}

