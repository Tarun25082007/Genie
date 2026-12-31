// Classic Djinn Chamber Static Backdrop Cache (Offscreen Canvas) & Genie Renderer
import { drawProceduralRelic } from '../data/themes.js';

export const CHAMBER_WIDTH = 960;
export const CHAMBER_HEIGHT = 540;

let backdropCacheKey = null;
let backdropCacheCanvas = null;

function drawBrickRect(ctx, bx, by, bw, bh, brickPrimary, brickSecondary, brickW = 24, brickH = 12) {
  ctx.fillStyle = brickPrimary;
  ctx.fillRect(bx, by, bw, bh);
  const rows = Math.ceil(bh / brickH);
  for (let r = 0; r < rows; r++) {
    const py = by + r * brickH;
    const offset = (r % 2) * (brickW / 2);
    for (let px = bx - offset; px < bx + bw; px += brickW) {
      const x0 = Math.max(bx, px);
      const x1 = Math.min(bx + bw, px + brickW - 1);
      const y1 = Math.min(by + bh, py + brickH - 1);
      if (x1 <= x0 || y1 <= py) continue;
      const hash = ((r * 31 + Math.floor(px / brickW) * 17) & 7);
      ctx.fillStyle = hash < 3 ? brickSecondary : hash === 7 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect(x0 + 1, py + 1, Math.max(0, x1 - x0 - 1), Math.max(0, y1 - py - 1));
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(bx, py, bw, 1);
  }
}

function buildStaticBackdropCanvas(chamber) {
  const offscreen = document.createElement('canvas');
  offscreen.width = CHAMBER_WIDTH;
  offscreen.height = CHAMBER_HEIGHT;
  const ctx = offscreen.getContext('2d');
  if (!ctx) return null;

  const bgTop = chamber.bgTop || '#140c1c';
  const bgBottom = chamber.bgBottom || '#2d162c';
  const brickPrimary = chamber.brickPrimary || '#1f1633';
  const brickSecondary = chamber.brickSecondary || '#2c2046';
  const accentHex = chamber.accentHex || '#f59e0b';

  // Chamber gradient backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, 0, CHAMBER_HEIGHT);
  bgGrad.addColorStop(0, bgTop);
  bgGrad.addColorStop(1, bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, CHAMBER_WIDTH, CHAMBER_HEIGHT);

  // Subtle architectural stone archways & chamber pillars
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  [140, 480, 820].forEach((ax) => {
    ctx.beginPath();
    ctx.moveTo(ax - 72, 504);
    ctx.lineTo(ax - 72, 180);
    ctx.arc(ax, 180, 72, Math.PI, 0, false);
    ctx.lineTo(ax + 72, 504);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.lineWidth = 2;
    ctx.stroke();
  });

  // Soft radial mysticism halo behind the lamp/genie side
  const lampHalo = ctx.createRadialGradient(220, 470, 6, 220, 470, 140);
  lampHalo.addColorStop(0, `${accentHex}26`);
  lampHalo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = lampHalo;
  ctx.beginPath();
  ctx.arc(220, 470, 140, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Static walls & ceiling brickwork
  drawBrickRect(ctx, 0, 0, 36, CHAMBER_HEIGHT, brickPrimary, brickSecondary, 18, 12);
  drawBrickRect(ctx, CHAMBER_WIDTH - 36, 0, 36, CHAMBER_HEIGHT, brickPrimary, brickSecondary, 18, 12);
  drawBrickRect(ctx, 0, 0, CHAMBER_WIDTH, 36, brickPrimary, brickSecondary, 28, 12);

  return offscreen;
}

/**
 * Renders the cached static chamber backdrop (walls, ceiling, arches, radial halo)
 * plus the dynamic floor slab / pit state.
 */
export function renderChamberBackdrop(ctx, chamber = {}, deleteFloor = false) {
  const key = [
    chamber.bgTop,
    chamber.bgBottom,
    chamber.brickPrimary,
    chamber.brickSecondary,
    chamber.accentHex
  ].join('|');

  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    if (!backdropCacheCanvas || backdropCacheKey !== key) {
      const built = buildStaticBackdropCanvas(chamber);
      if (built) {
        backdropCacheCanvas = built;
        backdropCacheKey = key;
      }
    }
  }

  if (backdropCacheCanvas) {
    ctx.drawImage(backdropCacheCanvas, 0, 0);
  } else {
    // Fallback if offscreen canvas unavailable
    ctx.fillStyle = chamber.bgTop || '#140c1c';
    ctx.fillRect(0, 0, CHAMBER_WIDTH, CHAMBER_HEIGHT);
  }

  // Floor rendering (respects DELETE_FLOOR modifier)
  if (!deleteFloor) {
    drawBrickRect(
      ctx,
      0,
      504,
      CHAMBER_WIDTH,
      36,
      chamber.brickPrimary || '#1f1633',
      chamber.brickSecondary || '#2c2046',
      32,
      12
    );
    ctx.fillStyle = chamber.accentHex ? `${chamber.accentHex}44` : 'rgba(255, 209, 102, 0.25)';
    ctx.fillRect(36, 504, CHAMBER_WIDTH - 72, 2);
  } else {
    ctx.fillStyle = '#2b0938';
    ctx.fillRect(0, 504, CHAMBER_WIDTH, 36);
  }

  // Inner arena trim border
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1;
  ctx.strokeRect(36.5, 36.5, CHAMBER_WIDTH - 73, 467);
}

/**
 * Clears the cached backdrop canvas (e.g., on unmount or tests).
 */
export function resetChamberBackdropCache() {
  backdropCacheCanvas = null;
  backdropCacheKey = null;
}

/**
 * Renders animated wall torches with radial lighting glow.
 */
export function renderChamberTorches(ctx, chamber = {}, currentTime = 0, reducedMotion = false) {
  const flameFlicker = reducedMotion ? 0 : Math.sin(currentTime * 0.014) * 4;
  const flameColor = chamber.torchFlame || '#f97316';

  [50, CHAMBER_WIDTH - 50].forEach((tx) => {
    const torchLight = ctx.createRadialGradient(tx, 220, 4, tx, 220, 115 + flameFlicker);
    torchLight.addColorStop(0, `${flameColor}55`);
    torchLight.addColorStop(0.5, `${flameColor}15`);
    torchLight.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = torchLight;
    ctx.beginPath();
    ctx.arc(tx, 220, 115 + flameFlicker, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#475569';
    ctx.fillRect(tx - 3, 224, 6, 14);

    ctx.fillStyle = flameColor;
    ctx.beginPath();
    ctx.moveTo(tx - 5, 224);
    ctx.quadraticCurveTo(tx + flameFlicker * 0.5, 206 - Math.abs(flameFlicker), tx, 200);
    ctx.quadraticCurveTo(tx - flameFlicker * 0.5, 206, tx + 5, 224);
    ctx.fill();

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(tx, 218, 2.5, 0, Math.PI * 2);
    ctx.fill();
  });
}

/**
 * Renders the grounded contact shadows beneath the lamp and player ragdoll.
 */
export function renderContactShadows(ctx, genieX, ragdoll) {
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(genieX, 504, 28, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (ragdoll?.parts?.torso) {
    const rx = Math.max(52, Math.min(908, ragdoll.parts.torso.position.x));
    const heightAboveFloor = Math.max(0, 440 - ragdoll.parts.torso.position.y);
    const shadowScale = Math.max(0.35, 1 - heightAboveFloor / 360);
    ctx.globalAlpha = 0.48 * shadowScale;
    ctx.beginPath();
    ctx.ellipse(rx, 504, 22 * shadowScale, 4 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Renders the classic Al-Qadim Smoke Djinn entity and brass magic lamp.
 */
export function renderGenieEntity(ctx, genie, theme, genieCustom = {}, isCasting = false, currentTime = 0, reducedMotion = false) {
  ctx.save();
  const primary = genieCustom.primaryColor || theme?.genieDefaults?.primaryColor || '#06b6d4';
  const secondary = genieCustom.secondaryColor || theme?.genieDefaults?.secondaryColor || '#f59e0b';
  const eyeColor = genieCustom.eyeColor || theme?.genieDefaults?.eyeColor || '#fef08a';

  // Brass magic lamp on ground below Genie
  drawProceduralRelic(ctx, 'MAGIC_LAMP', genie.x - 24, 456, 48, genieCustom);

  // Radiant glow rings when casting
  if (isCasting) {
    const relicPulse = reducedMotion ? 0 : Math.sin(currentTime * 0.008) * 8;
    ctx.save();
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.arc(genie.x, 480, 24 + relicPulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Cosmic energy lightning conduit to prop spawn rift
    ctx.save();
    ctx.strokeStyle = primary;
    ctx.lineWidth = 3;
    ctx.shadowColor = primary;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(genie.x + 24, genie.y - 24);
    const steps = 7;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const jitterX = reducedMotion ? 0 : Math.sin(currentTime * 0.02 + s * 2.7) * 8;
      const jitterY = reducedMotion ? 0 : Math.cos(currentTime * 0.023 + s * 3.1) * 8;
      const lx = (genie.x + 24) + (480 - (genie.x + 24)) * t + jitterX;
      const ly = (genie.y - 24) + (80 - (genie.y - 24)) * t + jitterY;
      ctx.lineTo(lx, ly);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Smoke tail particles
  genie.smokeParticles.forEach((sp) => {
    ctx.save();
    ctx.globalAlpha = sp.alpha;
    ctx.fillStyle = sp.color;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, sp.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Swirling smoky tail curve
  ctx.save();
  ctx.strokeStyle = primary;
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.moveTo(genie.x, 470);
  ctx.bezierCurveTo(genie.x - 45, 380, genie.x - 30, genie.y + 70, genie.x, genie.y + 30);
  ctx.stroke();
  ctx.restore();

  // Genie torso & head
  ctx.save();
  ctx.translate(genie.x, genie.y);

  // Aura glow
  const auraRadius = isCasting ? 85 : 65;
  const aura = ctx.createRadialGradient(0, 0, 8, 0, 0, auraRadius);
  aura.addColorStop(0, primary + (isCasting ? 'bb' : '88'));
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, auraRadius, 0, Math.PI * 2);
  ctx.fill();

  // Torso
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.ellipse(0, 10, 26, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  // Arms: spellcasting stance vs crossed idle arms
  if (isCasting) {
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-16, 8);
    ctx.quadraticCurveTo(-34, -10, -26, -24);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(16, 8);
    ctx.quadraticCurveTo(34, -10, 26, -24);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = secondary;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(-26, -24, 6, 0, Math.PI * 2);
    ctx.arc(26, -24, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Rotating arcane summoning glyphs
    const glyphs = ['✦', '◈', '✵', '⚝', '❖', '✴'];
    const time = reducedMotion ? 0 : currentTime * 0.0035;
    glyphs.forEach((gl, idx) => {
      const gAngle = time + (idx / glyphs.length) * Math.PI * 2;
      const gx = Math.cos(gAngle) * 50;
      const gy = -26 + Math.sin(gAngle) * 14;
      const gScale = 0.7 + Math.sin(gAngle + Math.PI / 2) * 0.35;
      ctx.save();
      ctx.font = `bold ${Math.floor(14 * gScale)}px sans-serif`;
      ctx.fillStyle = secondary;
      ctx.shadowColor = secondary;
      ctx.shadowBlur = 10;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(gl, gx, gy);
      ctx.restore();
    });
  } else {
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 16, 20, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }

  // Head
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.arc(0, -26, 15, 0, Math.PI * 2);
  ctx.fill();

  // Turban crest jewel
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.arc(0, -40, 4, 0, Math.PI * 2);
  ctx.fill();

  // Glowing eyes
  ctx.fillStyle = eyeColor;
  ctx.beginPath();
  ctx.arc(-5, -26, 3, 0, Math.PI * 2);
  ctx.arc(5, -26, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}
