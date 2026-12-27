import * as THREE from 'three';

export interface ProceduralTextures {
  cobbleMap: THREE.CanvasTexture;
  cobbleBump: THREE.CanvasTexture;
  cobbleRough: THREE.CanvasTexture;
  woodWallMap: THREE.CanvasTexture;
  woodWallBump: THREE.CanvasTexture;
  roofShingleMap: THREE.CanvasTexture;
  roofShingleBump: THREE.CanvasTexture;
  snowGrainMap: THREE.CanvasTexture;
  snowBumpMap: THREE.CanvasTexture;
  bladeMetalMap: THREE.CanvasTexture;
  bladeMetalBump: THREE.CanvasTexture;
  awningMap: THREE.CanvasTexture;
  windowGlowMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  warmGlowPoolMap: THREE.CanvasTexture;
  shadowStretchMap: THREE.CanvasTexture;
  smokePuffMap: THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeColorTex(tex: THREE.CanvasTexture, anisotropy: number, rx = 1, ry = 1): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function finalizeDataTex(tex: THREE.CanvasTexture, anisotropy: number, rx = 1, ry = 1): THREE.CanvasTexture {
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function makeSeededRand(seedInit: number): () => number {
  let seed = seedInit;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function makeCobbleTextures(anisotropy: number) {
  const size = 512;
  const c = document.createElement('canvas');
  const b = document.createElement('canvas');
  const r = document.createElement('canvas');
  c.width = b.width = r.width = size;
  c.height = b.height = r.height = size;
  const ctx = c.getContext('2d')!;
  const bCtx = b.getContext('2d')!;
  const rCtx = r.getContext('2d')!;

  ctx.fillStyle = '#332f2e';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#141414';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#ececec';
  rCtx.fillRect(0, 0, size, size);

  const rand = makeSeededRand(1337);
  const rows = 9;
  const cols = 7;
  const rowH = size / rows;
  const colW = size / cols;

  // Frost specks deep in mortar grooves
  for (let i = 0; i < 720; i++) {
    ctx.fillStyle = `rgba(218, 232, 248, ${0.1 + rand() * 0.14})`;
    ctx.fillRect(rand() * size, rand() * size, 2 + rand() * 3, 2);
  }

  for (let row = 0; row < rows; row++) {
    const offset = row % 2 === 0 ? 0 : colW * 0.5;
    for (let col = -1; col <= cols; col++) {
      const jx = (rand() - 0.5) * 6;
      const jy = (rand() - 0.5) * 4;
      const x = col * colW + offset + 4.5 + jx;
      const y = row * rowH + 4.5 + jy;
      const w = colW - 9;
      const h = rowH - 9;

      const warm = rand();
      const tint = rand();
      const baseR = Math.round(108 + warm * 40 + (tint > 0.7 ? 14 : 0));
      const baseG = Math.round(96 + warm * 32 + (tint > 0.7 ? 7 : 0));
      const baseB = Math.round(88 + warm * 24 + (tint < 0.25 ? 10 : 0));

      const rad = 11;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, rad);
      ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
      ctx.fill();

      const g = ctx.createLinearGradient(x, y, x, y + h);
      g.addColorStop(0, 'rgba(255,244,228,0.24)');
      g.addColorStop(0.5, 'rgba(255,255,255,0)');
      g.addColorStop(1, 'rgba(14,10,8,0.34)');
      ctx.fillStyle = g;
      ctx.fill();

      if (rand() > 0.62) {
        ctx.strokeStyle = 'rgba(225,235,248,0.24)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      bCtx.beginPath();
      bCtx.roundRect(x, y, w, h, rad);
      const bh = Math.round(188 + rand() * 54);
      const bg = bCtx.createRadialGradient(x + w * 0.45, y + h * 0.4, 2, x + w * 0.5, y + h * 0.5, Math.max(w, h) * 0.65);
      bg.addColorStop(0, `rgb(${Math.min(255, bh + 18)},${Math.min(255, bh + 18)},${Math.min(255, bh + 18)})`);
      bg.addColorStop(1, `rgb(${bh - 48},${bh - 48},${bh - 48})`);
      bCtx.fillStyle = bg;
      bCtx.fill();

      rCtx.beginPath();
      rCtx.roundRect(x + 2, y + 2, w - 4, h - 4, rad - 1);
      const rv = Math.round(98 + rand() * 64);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fill();
    }
  }

  for (let i = 0; i < 2400; i++) {
    const px = rand() * size;
    const py = rand() * size;
    ctx.fillStyle = rand() > 0.5 ? `rgba(255,246,232,${0.03 + rand() * 0.06})` : `rgba(18,14,12,${0.05 + rand() * 0.07})`;
    ctx.fillRect(px, py, 2, 2);
  }

  return {
    map: finalizeColorTex(new THREE.CanvasTexture(c), anisotropy, 7, 7),
    bump: finalizeDataTex(new THREE.CanvasTexture(b), anisotropy, 7, 7),
    rough: finalizeDataTex(new THREE.CanvasTexture(r), anisotropy, 7, 7),
  };
}

function makeWoodWallTextures(anisotropy: number) {
  const size = 512;
  const c = document.createElement('canvas');
  const b = document.createElement('canvas');
  c.width = b.width = size;
  c.height = b.height = size;
  const ctx = c.getContext('2d')!;
  const bCtx = b.getContext('2d')!;
  const rand = makeSeededRand(2048);

  ctx.fillStyle = '#3d2417';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#181818';
  bCtx.fillRect(0, 0, size, size);

  const planks = 10;
  const h = size / planks;
  for (let i = 0; i < planks; i++) {
    const tone = (rand() - 0.5) * 28;
    const r = Math.round(118 + tone);
    const g = Math.round(74 + tone * 0.72);
    const bl = Math.round(46 + tone * 0.52);

    const grad = ctx.createLinearGradient(0, i * h, 0, (i + 1) * h);
    grad.addColorStop(0, `rgb(${r + 16},${g + 11},${bl + 7})`);
    grad.addColorStop(0.5, `rgb(${r},${g},${bl})`);
    grad.addColorStop(1, `rgb(${r - 22},${g - 16},${bl - 12})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, i * h + 2, size, h - 4);

    for (let s = 0; s < 30; s++) {
      const sy = i * h + 3 + rand() * (h - 6);
      ctx.fillStyle = rand() > 0.45 ? 'rgba(28,14,8,0.2)' : 'rgba(235,186,140,0.09)';
      ctx.fillRect(0, sy, size, 1 + rand() * 1.4);
    }

    if (rand() > 0.42) {
      const kx = 40 + rand() * (size - 80);
      const ky = i * h + h * (0.3 + rand() * 0.4);
      ctx.fillStyle = 'rgba(28,14,6,0.34)';
      ctx.beginPath();
      ctx.ellipse(kx, ky, 10 + rand() * 8, 4 + rand() * 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const bg = bCtx.createLinearGradient(0, i * h, 0, (i + 1) * h);
    bg.addColorStop(0, '#282828');
    bg.addColorStop(0.22, '#dedede');
    bg.addColorStop(0.5, '#f6f6f6');
    bg.addColorStop(0.78, '#c8c8c8');
    bg.addColorStop(1, '#222222');
    bCtx.fillStyle = bg;
    bCtx.fillRect(0, i * h, size, h);
  }

  return {
    map: finalizeColorTex(new THREE.CanvasTexture(c), anisotropy, 2, 1),
    bump: finalizeDataTex(new THREE.CanvasTexture(b), anisotropy, 2, 1),
  };
}

function makeRoofShingleTextures(anisotropy: number) {
  const size = 256;
  const c = document.createElement('canvas');
  const b = document.createElement('canvas');
  c.width = b.width = size;
  c.height = b.height = size;
  const ctx = c.getContext('2d')!;
  const bCtx = b.getContext('2d')!;
  const rand = makeSeededRand(3311);

  ctx.fillStyle = '#241816';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#181818';
  bCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 8;
  const rh = size / rows;
  const cw = size / cols;
  for (let row = 0; row < rows; row++) {
    const off = (row % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const shade = (rand() - 0.5) * 28;
      ctx.fillStyle = `rgb(${Math.round(76 + shade)},${Math.round(52 + shade * 0.7)},${Math.round(44 + shade * 0.6)})`;
      ctx.fillRect(col * cw + off + 1, row * rh + 1, cw - 2, rh - 2);
      ctx.fillStyle = 'rgba(10,6,6,0.48)';
      ctx.fillRect(col * cw + off, (row + 1) * rh - 3, cw, 3);
      if (rand() > 0.68) {
        ctx.fillStyle = 'rgba(232,242,252,0.24)';
        ctx.fillRect(col * cw + off + 2, row * rh + 1, cw - 4, 4);
      }

      const bg = bCtx.createLinearGradient(0, row * rh, 0, (row + 1) * rh);
      bg.addColorStop(0, '#969696');
      bg.addColorStop(0.85, '#efefef');
      bg.addColorStop(1, '#242424');
      bCtx.fillStyle = bg;
      bCtx.fillRect(col * cw + off + 1, row * rh + 1, cw - 2, rh - 2);
    }
  }

  return {
    map: finalizeColorTex(new THREE.CanvasTexture(c), anisotropy, 2, 2),
    bump: finalizeDataTex(new THREE.CanvasTexture(b), anisotropy, 2, 2),
  };
}

function makeSnowTextures(anisotropy: number) {
  const size = 512;
  const c = document.createElement('canvas');
  const b = document.createElement('canvas');
  c.width = b.width = size;
  c.height = b.height = size;
  const ctx = c.getContext('2d')!;
  const bCtx = b.getContext('2d')!;
  const rand = makeSeededRand(4242);

  ctx.fillStyle = '#eef4fc';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 180; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 20 + rand() * 44;
    const g = ctx.createRadialGradient(x, y, 2, x, y, rad);
    if (rand() > 0.45) {
      g.addColorStop(0, 'rgba(255, 255, 255, 0.4)');
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    } else {
      g.addColorStop(0, 'rgba(155, 185, 224, 0.22)');
      g.addColorStop(1, 'rgba(155, 185, 224, 0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();

    const bg = bCtx.createRadialGradient(x, y, 2, x, y, rad);
    bg.addColorStop(0, rand() > 0.5 ? 'rgba(220,220,220,0.36)' : 'rgba(55,55,55,0.28)');
    bg.addColorStop(1, 'rgba(128,128,128,0)');
    bCtx.fillStyle = bg;
    bCtx.beginPath();
    bCtx.arc(x, y, rad, 0, Math.PI * 2);
    bCtx.fill();
  }

  for (let i = 0; i < 2000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = rand() > 0.28 ? 'rgba(255,255,255,0.55)' : 'rgba(170,198,232,0.18)';
    ctx.fillRect(x, y, 2, 2);
  }

  return {
    map: finalizeColorTex(new THREE.CanvasTexture(c), anisotropy, 6, 6),
    bump: finalizeDataTex(new THREE.CanvasTexture(b), anisotropy, 6, 6),
  };
}

function makeBladeMetalTextures(anisotropy: number) {
  const size = 256;
  const c = document.createElement('canvas');
  const b = document.createElement('canvas');
  c.width = b.width = size;
  c.height = b.height = size;
  const ctx = c.getContext('2d')!;
  const bCtx = b.getContext('2d')!;
  const rand = makeSeededRand(7777);

  const g = ctx.createLinearGradient(0, 0, 0, size);
  g.addColorStop(0, '#e8a82e');
  g.addColorStop(0.72, '#c8841c');
  g.addColorStop(1, '#8d9ba8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 260; i++) {
    const sx = rand() * size;
    const sy = rand() * size;
    const len = 10 + rand() * 48;
    ctx.fillStyle = rand() > 0.4 ? 'rgba(255,244,218,0.18)' : 'rgba(48,30,14,0.18)';
    ctx.fillRect(sx, sy, len, 1.5);
    bCtx.fillStyle = rand() > 0.5 ? 'rgba(190,190,190,0.22)' : 'rgba(55,55,55,0.28)';
    bCtx.fillRect(sx, sy, len, 1.5);
  }

  return {
    map: finalizeColorTex(new THREE.CanvasTexture(c), anisotropy, 1, 1),
    bump: finalizeDataTex(new THREE.CanvasTexture(b), anisotropy, 1, 1),
  };
}

function makeWindowGlowTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const g = ctx.createRadialGradient(size / 2, size * 0.62, 6, size / 2, size / 2, size * 0.72);
  g.addColorStop(0, '#fff5d4');
  g.addColorStop(0.42, '#ffbe4e');
  g.addColorStop(1, '#ba5e18');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#2e1b10';
  ctx.fillRect(size / 2 - 4, 0, 8, size);
  ctx.fillRect(0, size / 2 - 4, size, 8);
  ctx.strokeStyle = '#2e1b10';
  ctx.lineWidth = 10;
  ctx.strokeRect(0, 0, size, size);

  return finalizeColorTex(new THREE.CanvasTexture(c), anisotropy, 1, 1);
}

function makeAwningTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const stripes = 8;
  const w = size / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#a82d1f' : '#f2e9da';
    ctx.fillRect(i * w, 0, w, size);
    ctx.fillStyle = 'rgba(0,0,0,0.1)';
    ctx.fillRect(i * w + w - 2, 0, 2, size);
  }
  return finalizeColorTex(new THREE.CanvasTexture(c), anisotropy, 1, 1);
}

function makeContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(18, 29, 48, 0.72)');
  grad.addColorStop(0.5, 'rgba(24, 38, 62, 0.34)');
  grad.addColorStop(1, 'rgba(24, 38, 62, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeShadowStretchTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  // Cool blue-indigo winter directional drop shadow fading smoothly away from base
  const grad = ctx.createRadialGradient(size * 0.35, size * 0.5, 4, size * 0.5, size * 0.5, size * 0.48);
  grad.addColorStop(0, 'rgba(24, 42, 72, 0.46)');
  grad.addColorStop(0.55, 'rgba(34, 58, 96, 0.2)');
  grad.addColorStop(1, 'rgba(34, 58, 96, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeWarmGlowPoolTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 200, 102, 0.52)');
  grad.addColorStop(0.45, 'rgba(255, 168, 72, 0.2)');
  grad.addColorStop(1, 'rgba(255, 150, 50, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeSmokePuffTexture(): THREE.CanvasTexture {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(248, 244, 238, 0.82)');
  grad.addColorStop(0.55, 'rgba(226, 228, 234, 0.34)');
  grad.addColorStop(1, 'rgba(226, 228, 234, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextures {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const cobble = makeCobbleTextures(maxAniso);
  const wood = makeWoodWallTextures(maxAniso);
  const roof = makeRoofShingleTextures(maxAniso);
  const snow = makeSnowTextures(maxAniso);
  const blade = makeBladeMetalTextures(maxAniso);
  const awningMap = makeAwningTexture(maxAniso);
  const windowGlowMap = makeWindowGlowTexture(maxAniso);
  const contactShadowMap = makeContactShadowTexture();
  const warmGlowPoolMap = makeWarmGlowPoolTexture();
  const shadowStretchMap = makeShadowStretchTexture();
  const smokePuffMap = makeSmokePuffTexture();

  return {
    cobbleMap: cobble.map,
    cobbleBump: cobble.bump,
    cobbleRough: cobble.rough,
    woodWallMap: wood.map,
    woodWallBump: wood.bump,
    roofShingleMap: roof.map,
    roofShingleBump: roof.bump,
    snowGrainMap: snow.map,
    snowBumpMap: snow.bump,
    bladeMetalMap: blade.map,
    bladeMetalBump: blade.bump,
    awningMap,
    windowGlowMap,
    contactShadowMap,
    warmGlowPoolMap,
    shadowStretchMap,
    smokePuffMap,
    dispose: () => {
      cobble.map.dispose();
      cobble.bump.dispose();
      cobble.rough.dispose();
      wood.map.dispose();
      wood.bump.dispose();
      roof.map.dispose();
      roof.bump.dispose();
      snow.map.dispose();
      snow.bump.dispose();
      blade.map.dispose();
      blade.bump.dispose();
      awningMap.dispose();
      windowGlowMap.dispose();
      contactShadowMap.dispose();
      warmGlowPoolMap.dispose();
      shadowStretchMap.dispose();
      smokePuffMap.dispose();
    },
  };
}
