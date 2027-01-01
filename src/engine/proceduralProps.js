// Matter.js Rigid Body Prop Builder + Runtime Custom 16x16 Pixel Sprites + Pure Geometric Primitives
import Matter from 'matter-js';

const { Bodies, Body } = Matter;

const spriteCanvasCache = new Map();
const MAX_SPRITE_CANVAS_CACHE = 120;

export const VALID_SPRITE_DEFORMATIONS = new Set([
  'WALK_BOUNCE',
  'CHOMP',
  'FLAP_WINGS',
  'WOBBLE_SLIME',
  'SPIN_SAW',
  'PULSE_GLOW'
]);

export function normalizeSpriteDeformation(rawStyle) {
  if (rawStyle === null || rawStyle === undefined) return null;
  const upper = String(rawStyle).trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (!upper || upper === 'NONE' || upper === 'STATIC') return null;
  if (upper === 'FLOAT_WAVE') return 'PULSE_GLOW';
  return VALID_SPRITE_DEFORMATIONS.has(upper) ? upper : null;
}

/**
 * Generates a second 16x16 animation frame (matrix_frame2) by shifting stride/jaw/crest rows
 * while preserving exact 16x16 dimensions and '.' transparent palette symbols.
 */
export function buildSecondAnimationFrame(matrix = []) {
  if (!Array.isArray(matrix) || matrix.length !== 16) return null;
  return matrix.map((row, r) => {
    const clean = typeof row === 'string'
      ? (row.length === 16 ? row : row.slice(0, 16).padEnd(16, '.'))
      : '................';
    if (r >= 10 && r <= 14) {
      return clean.slice(1) + '.';
    }
    if (r >= 2 && r <= 4) {
      return '.' + clean.slice(0, 15);
    }
    return clean;
  });
}

export function computeSpriteDeformationTransform(style, timeMs = 0, body = null) {
  const normalized = normalizeSpriteDeformation(style);
  const cd = body?.customData || {};
  const phaseOffset = typeof cd.animPhaseOffset === 'number' ? cd.animPhaseOffset : 0;
  const vx = body?.velocity?.x || 0;
  const vy = body?.velocity?.y || 0;
  const speed = Math.hypot(vx, vy);
  const t = (Number.isFinite(timeMs) ? timeMs : 0) * 0.001;
  const phase = t * 8.5 + phaseOffset;

  const base = {
    style: normalized,
    scaleX: 1,
    scaleY: 1,
    offsetX: 0,
    offsetY: 0,
    angleOffset: 0,
    skewX: 0,
    jawAngle: 0,
    wingAngle: 0,
    glowAlpha: 0,
    glowRadiusScale: 1,
    facingDir: vx < -0.5 ? -1 : 1,
    accentColor: cd.customDef?.palette?.A || cd.customDef?.palette?.B || cd.color || '#ffd166'
  };

  if (!normalized) return base;

  switch (normalized) {
    case 'WALK_BOUNCE': {
      const moveFactor = Math.min(1.6, 0.75 + speed * 0.08);
      const walkPhase = t * (8.5 * moveFactor) + phaseOffset;
      const bounce = Math.abs(Math.sin(walkPhase));
      const squashWave = Math.cos(walkPhase * 2);
      const scaleX = 1 + squashWave * 0.09;
      return {
        ...base,
        offsetY: -bounce * (5.5 * moveFactor),
        angleOffset: Math.sin(walkPhase) * 0.14,
        scaleX,
        scaleY: 1 / Math.max(0.82, scaleX)
      };
    }

    case 'CHOMP': {
      const chompPhase = t * 9.5 + phaseOffset;
      const openWave = 0.5 + 0.5 * Math.sin(chompPhase);
      const jawOpen = Math.pow(openWave, 1.3);
      const snapPunch = openWave < 0.18 ? 0.11 : 0;
      return {
        ...base,
        jawAngle: jawOpen * 0.44,
        scaleX: 1 + snapPunch,
        scaleY: 1 - snapPunch * 0.75,
        offsetX: (openWave < 0.18 ? 2 : 0) * base.facingDir
      };
    }

    case 'FLAP_WINGS': {
      const flapPhase = t * 13.0 + phaseOffset;
      const hoverWave = Math.sin(t * 5.2 + phaseOffset);
      return {
        ...base,
        offsetY: hoverWave * 5.5,
        angleOffset: Math.sin(t * 4.0 + phaseOffset) * 0.08,
        wingAngle: Math.sin(flapPhase) * 0.54,
        scaleY: 1 + Math.sin(flapPhase) * 0.1
      };
    }

    case 'WOBBLE_SLIME': {
      const wobblePhase = t * 7.8 + phaseOffset;
      const stretch = Math.sin(wobblePhase) * 0.24;
      const scaleX = 1 + stretch;
      const scaleY = 1 / Math.max(0.7, scaleX);
      return {
        ...base,
        scaleX,
        scaleY,
        skewX: Math.sin(wobblePhase * 0.52) * 0.16,
        offsetY: (1 - scaleY) * 14
      };
    }

    case 'SPIN_SAW': {
      const spinDir = vx < -0.5 ? -1 : 1;
      return {
        ...base,
        angleOffset: (t * 15.0 * spinDir) + phaseOffset,
        offsetX: Math.sin(t * 95 + phaseOffset) * 1.2,
        offsetY: Math.cos(t * 110 + phaseOffset) * 1.2,
        glowAlpha: 0.24 + 0.14 * Math.sin(t * 32 + phaseOffset),
        glowRadiusScale: 1.15
      };
    }

    case 'PULSE_GLOW': {
      const pulse = Math.sin(phase * 0.85);
      const s = 1 + pulse * 0.11;
      return {
        ...base,
        scaleX: s,
        scaleY: s,
        offsetY: Math.sin(t * 4.5 + phaseOffset) * 3.5,
        glowAlpha: 0.36 + pulse * 0.24,
        glowRadiusScale: 1.3 + pulse * 0.35
      };
    }

    default:
      return base;
  }
}

/**
 * Converts a runtime 16x16 or 24x24 { matrix, palette } definition into an offscreen HTMLCanvasElement
 */
export function getOffscreenPixelSprite(spriteDef, pixelSize = 3) {
  if (!spriteDef || typeof spriteDef !== 'object' || !Array.isArray(spriteDef.matrix) || spriteDef.matrix.length === 0) {
    return null;
  }

  const matrix = spriteDef.matrix;
  const palette = spriteDef.palette && typeof spriteDef.palette === 'object' ? spriteDef.palette : {};
  const matrixStr = matrix.join('');
  const palStr = Object.keys(palette).sort().map((k) => `${k}:${palette[k]}`).join(',');
  const cacheKey = `${spriteDef.name || 'custom'}_${matrixStr}_${palStr}_${pixelSize}`;

  if (spriteCanvasCache.has(cacheKey)) return spriteCanvasCache.get(cacheKey);
  if (typeof document === 'undefined') return null;

  const rows = matrix.length;
  const cols = matrix[0]?.length || 16;

  const canvas = document.createElement('canvas');
  canvas.width = cols * pixelSize;
  canvas.height = rows * pixelSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;

  for (let r = 0; r < rows; r++) {
    const row = matrix[r];
    if (!row) continue;
    for (let c = 0; c < cols; c++) {
      const char = row[c];
      if (!char || char === '.') continue;
      const mapped = palette[char];
      if (mapped === null) continue;
      const color = mapped || '#ffd166';
      ctx.fillStyle = color;
      ctx.fillRect(c * pixelSize, r * pixelSize, pixelSize, pixelSize);
    }
  }

  if (spriteCanvasCache.size >= MAX_SPRITE_CANVAS_CACHE) {
    const oldestKey = spriteCanvasCache.keys().next().value;
    if (oldestKey !== undefined) spriteCanvasCache.delete(oldestKey);
  }
  spriteCanvasCache.set(cacheKey, canvas);
  return canvas;
}

/**
 * Builds Matter.js bodies according to SPAWN_OBJECT verb params & runtime customPropDef
 */
export function createPropFromVerb(params = {}, customPropDef = null) {
  const safeNum = (val, fallback) => {
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
  };
  const posNum = (val, fallback, min = 0.01, max = 5000) => {
    const n = Number(val);
    return Number.isFinite(n) && n >= min ? Math.min(max, n) : fallback;
  };
  const cleanScale = (fallback, min = 0.5, max = 12) => posNum(params.scale, fallback, min, max);
  const cleanMass = (fallback) => posNum(params.mass, fallback, 0.5, 5000);
  const cleanRest = (fallback) => Math.max(0, Math.min(0.95, safeNum(params.restitution, fallback)));

  const bodies = [];
  const count = Math.max(1, Math.min(20, Math.round(safeNum(params.count, 1))));
  const spreadX = safeNum(params.spread_x, 40);
  const startX = safeNum(params.x, 480);
  const startY = safeNum(params.y, 90);

  const isRenderableDef = (def) => Boolean(def && Array.isArray(def.matrix) && def.matrix.length > 0);
  const effectiveCustomProp = isRenderableDef(params.custom_prop)
    ? params.custom_prop
    : (isRenderableDef(customPropDef) ? customPropDef : null);

  for (let i = 0; i < count; i++) {
    const offsetX = count > 1 ? (i - (count - 1) / 2) * spreadX : 0;
    const rawX = startX + offsetX;
    const rawY = count === 1
      ? startY
      : startY + (startY > 240 ? -(i % 5) * 30 : (i % 5) * 28);
    let body;

    if (effectiveCustomProp) {
      // Render runtime 16x16 custom pixel sprite generated by the LLM Director
      const fallbackScale = posNum(effectiveCustomProp.scale, 4.5, 0.5, 12);
      const scale = cleanScale(fallbackScale);
      const w = 16 * scale;
      const h = 16 * scale;
      const clampedX = Math.max(36 + w / 2 + 4, Math.min(924 - w / 2 - 4, rawX));
      const clampedY = Math.max(36 + h / 2 + 4, Math.min(504 - h / 2 - 4, rawY));
      body = Bodies.rectangle(clampedX, clampedY, w, h, {
        mass: cleanMass(posNum(effectiveCustomProp.mass, 350, 0.5, 5000)),
        restitution: cleanRest(Number.isFinite(Number(effectiveCustomProp.restitution)) ? Number(effectiveCustomProp.restitution) : 0.1),
        friction: 0.8,
        label: `prop_${(effectiveCustomProp.name || 'custom').toLowerCase()}`
      });
      body.customData = {
        propType: 'custom_sprite',
        customDef: effectiveCustomProp,
        scale,
        width: w,
        height: h
      };
    } else {
      // Pure geometric primitive when no custom pixel matrix is supplied
      const scale = cleanScale(4);
      const rawColor = typeof params.color === 'string' ? params.color.trim() : '';
      const color = /^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(rawColor) ? rawColor : '#64748b';
      if (params.shape === 'circle') {
        const r = posNum(params.radius, 8 * scale, 6, 160);
        const clampedX = Math.max(36 + r + 4, Math.min(924 - r - 4, rawX));
        const clampedY = Math.max(36 + r + 4, Math.min(504 - r - 4, rawY));
        body = Bodies.circle(clampedX, clampedY, r, {
          mass: cleanMass(50),
          restitution: cleanRest(0.2),
          friction: 0.7,
          label: 'prop_geometric'
        });
        body.customData = { propType: 'geometric', radius: r, color, scale };
      } else {
        const w = posNum(params.width, 12 * scale, 12, 260);
        const h = posNum(params.height, 12 * scale, 12, 260);
        const clampedX = Math.max(36 + w / 2 + 4, Math.min(924 - w / 2 - 4, rawX));
        const clampedY = Math.max(36 + h / 2 + 4, Math.min(504 - h / 2 - 4, rawY));
        body = Bodies.rectangle(clampedX, clampedY, w, h, {
          mass: cleanMass(50),
          restitution: cleanRest(0.2),
          friction: 0.7,
          label: 'prop_geometric'
        });
        body.customData = { propType: 'geometric', width: w, height: h, color, scale };
      }
    }

    // Apply explicit LLM-supplied sprite deformation mode (no keyword guessing)
    const rawExplicitAnim = params.anim_style ?? params.deformation ?? params.sprite_anim;
    const isExplicitNone = typeof rawExplicitAnim === 'string' && /^(NONE|STATIC)$/i.test(rawExplicitAnim.trim());
    let animStyle = isExplicitNone ? null : normalizeSpriteDeformation(rawExplicitAnim);
    if (!animStyle && !isExplicitNone) {
      const customAnimRaw = effectiveCustomProp?.anim_style ?? effectiveCustomProp?.deformation;
      const customIsNone = typeof customAnimRaw === 'string' && /^(NONE|STATIC)$/i.test(customAnimRaw.trim());
      animStyle = customIsNone ? null : normalizeSpriteDeformation(customAnimRaw);
    }
    if (!body.customData) body.customData = {};
    body.customData.animStyle = animStyle;
    body.customData.animPhaseOffset = ((i * 1.73 + (body.position.x * 0.025)) % (Math.PI * 2));

    // Set Initial Velocities (preserve 0 using nullish coalescing; never force vy=16)
    Body.setVelocity(body, {
      x: Math.max(-45, Math.min(45, safeNum(params.vx, 0))),
      y: Math.max(-45, Math.min(45, safeNum(params.vy, 0)))
    });

    const cleanAngVel = safeNum(params.angularVelocity, 0);
    if (cleanAngVel !== 0) {
      Body.setAngularVelocity(body, Math.max(-2, Math.min(2, cleanAngVel)));
    }

    bodies.push(body);
  }

  return bodies;
}

function drawDeformedOffscreenSprite(ctx, offscreen, deform, isMirrored = false) {
  const w = offscreen.width;
  const h = offscreen.height;
  if (!w || !h) return;

  if (deform.style === 'CHOMP' && h >= 4) {
    const hh = Math.floor(h / 2);
    const localFacing = isMirrored ? 1 : deform.facingDir;
    const hingeX = localFacing >= 0 ? -w * 0.28 : w * 0.28;

    // Upper jaw half
    ctx.save();
    ctx.translate(hingeX, 0);
    ctx.rotate(-deform.jawAngle * localFacing);
    ctx.drawImage(offscreen, 0, 0, w, hh, -w / 2 - hingeX, -h / 2, w, hh);
    ctx.restore();

    // Lower jaw half
    ctx.save();
    ctx.translate(hingeX, 0);
    ctx.rotate(deform.jawAngle * localFacing);
    ctx.drawImage(offscreen, 0, hh, w, h - hh, -w / 2 - hingeX, -h / 2 + hh, w, h - hh);
    ctx.restore();
    return;
  }

  if (deform.style === 'FLAP_WINGS' && w >= 6) {
    const lw = Math.max(2, Math.floor(w * 0.34));
    const rw = lw;
    const cw = Math.max(1, w - lw - rw);
    const leftSeamX = -w / 2 + lw;
    const rightSeamX = w / 2 - rw;

    // Left flapping wing third
    ctx.save();
    ctx.translate(leftSeamX, 0);
    ctx.rotate(-deform.wingAngle);
    ctx.drawImage(offscreen, 0, 0, lw, h, -lw, -h / 2, lw, h);
    ctx.restore();

    // Center torso slice
    ctx.drawImage(offscreen, lw, 0, cw, h, leftSeamX, -h / 2, cw, h);

    // Right flapping wing third
    ctx.save();
    ctx.translate(rightSeamX, 0);
    ctx.rotate(deform.wingAngle);
    ctx.drawImage(offscreen, lw + cw, 0, rw, h, 0, -h / 2, rw, h);
    ctx.restore();
    return;
  }

  ctx.drawImage(offscreen, -w / 2, -h / 2);
}

export function renderPropBody(ctx, body, timeMs = (typeof performance !== 'undefined' ? performance.now() : Date.now())) {
  const custom = body.customData || {};
  const { propType } = custom;
  const safeTimeMs = Number.isFinite(timeMs) ? timeMs : 0;
  const deform = computeSpriteDeformationTransform(custom.animStyle, safeTimeMs, body);
  const flipX =
    deform.facingDir < 0 &&
    deform.style !== null &&
    deform.style !== 'SPIN_SAW' &&
    deform.style !== 'PULSE_GLOW' &&
    propType !== 'projectile';

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(body.position.x + deform.offsetX, body.position.y + deform.offsetY);
  ctx.rotate((body.angle || 0) + deform.angleOffset);
  if (flipX) {
    ctx.scale(-1, 1);
  }
  if (typeof custom.growScale === 'number' && custom.growScale !== 1) {
    ctx.scale(custom.growScale, custom.growScale);
  }
  if (deform.skewX && typeof ctx.transform === 'function') {
    ctx.transform(1, 0, deform.skewX, 1, 0, 0);
  }
  if (deform.scaleX !== 1 || deform.scaleY !== 1) {
    ctx.scale(deform.scaleX, deform.scaleY);
  }

  // Aura / speed-rim behind deformed sprites
  if (deform.style === 'PULSE_GLOW' && deform.glowAlpha > 0 && typeof ctx.createRadialGradient === 'function') {
    const baseRadius = Math.max(24, ((custom.width || 48) / (custom.growScale || 1)) * 0.72);
    const radius = baseRadius * deform.glowRadiusScale;
    const pulseGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, radius);
    pulseGrad.addColorStop(0, `rgba(255, 235, 130, ${Math.min(0.65, deform.glowAlpha).toFixed(2)})`);
    pulseGrad.addColorStop(0.55, `rgba(168, 85, 247, ${(deform.glowAlpha * 0.55).toFixed(2)})`);
    pulseGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = pulseGrad;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  if (propType === 'projectile') {
    const r = (custom.radius || 9) / (custom.growScale || 1);
    if (typeof ctx.createRadialGradient === 'function') {
      const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 1.9);
      glow.addColorStop(0, '#fef08a');
      glow.addColorStop(0.45, custom.color || '#f97316');
      glow.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = glow;
    } else {
      ctx.fillStyle = custom.color || '#f97316';
    }
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(3, r * 0.55), 0, Math.PI * 2);
    ctx.fill();
  } else if (propType === 'custom_sprite' && custom.customDef) {
    let activeDef = custom.customDef;
    if (Array.isArray(activeDef.matrix_frame2) && activeDef.matrix_frame2.length > 0 && Math.floor(safeTimeMs / 180) % 2 === 1) {
      activeDef = {
        ...activeDef,
        name: `${activeDef.name || 'custom'}_f2`,
        matrix: activeDef.matrix_frame2
      };
    }
    const pixelScale = custom.scale ?? activeDef.scale ?? 4;
    const matrixCanvas = Array.isArray(activeDef.matrix) && activeDef.matrix.length > 0
      ? getOffscreenPixelSprite(activeDef, pixelScale)
      : null;
    if (matrixCanvas) {
      drawDeformedOffscreenSprite(ctx, matrixCanvas, deform, flipX);
    }
  } else if (custom.radius) {
    const gs = custom.growScale || 1;
    const r = custom.radius / gs;
    ctx.fillStyle = custom.color || '#64748b';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else {
    const gs = custom.growScale || 1;
    const w = (custom.width || 40) / gs;
    const h = (custom.height || 40) / gs;
    ctx.fillStyle = custom.color || '#64748b';
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-w / 2, -h / 2, w, h);
  }

  // Spinning metallic motion-blur rim highlights for SPIN_SAW
  if (deform.style === 'SPIN_SAW' && deform.glowAlpha > 0) {
    const rimRadius = Math.max(16, ((custom.width || 48) / (custom.growScale || 1)) * 0.56);
    ctx.strokeStyle = `rgba(248, 250, 252, ${deform.glowAlpha.toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, rimRadius, 0, Math.PI * 0.65);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, rimRadius, Math.PI, Math.PI * 1.65);
    ctx.stroke();
  }

  ctx.restore();
}
