// Hybrid Pure-Code Parametric Canvas Sprite Engine
// Renders crisp, shaded 64x64 pixel-styled/vector props with material lighting, outlines,
// modifiers, and safe declarative draw-op fallbacks (replacing fragile raw LLM 16x16 grids).

const parametricCache = new Map();
const MAX_CACHE_SIZE = 150;

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

export const MATERIAL_PALETTES = Object.freeze({
  gold:     { base: '#f59e0b', light: '#fef08a', dark: '#92400e', rim: '#fffbeb' },
  iron:     { base: '#64748b', light: '#cbd5e1', dark: '#1e293b', rim: '#f1f5f9' },
  stone:    { base: '#78716c', light: '#d6d3d1', dark: '#292524', rim: '#e7e5e4' },
  wood:     { base: '#92400e', light: '#d97706', dark: '#451a03', rim: '#fde68a' },
  glass:    { base: '#38bdf8', light: '#e0f2fe', dark: '#0369a1', rim: '#ffffff' },
  flesh:    { base: '#f43f5e', light: '#fda4af', dark: '#881337', rim: '#ffe4e6' },
  lava:     { base: '#f97316', light: '#fde047', dark: '#9a3412', rim: '#fff7ed' },
  ice:      { base: '#22d3ee', light: '#cffafe', dark: '#155e75', rim: '#ecfeff' },
  neon:     { base: '#a855f7', light: '#e9d5ff', dark: '#581c87', rim: '#faf5ff' },
  paper:    { base: '#f8fafc', light: '#ffffff', dark: '#cbd5e1', rim: '#ffffff' },
  obsidian: { base: '#312e81', light: '#818cf8', dark: '#0f172a', rim: '#c7d2fe' },
  bone:     { base: '#e7e5e4', light: '#fafaf9', dark: '#78716c', rim: '#ffffff' },
  emerald:  { base: '#10b981', light: '#6ee7b7', dark: '#065f46', rim: '#d1fae5' }
});

export const VALID_ARCHETYPES = new Set([
  'gold_bar', 'anvil', 'sword', 'crown', 'money_bag', 'coin', 'bomb', 'meteor',
  'cage', 'cup', 'potion', 'sandwich', 'car', 'heart', 'skull', 'dragon',
  'deer', 'ufo', 'balloon', 'robot', 'ghost', 'slime', 'saw', 'generic_orb'
]);

export const VALID_MODIFIERS = new Set([
  'spiked', 'cracked', 'burning', 'frozen', 'crowned', 'winged', 'glowing', 'cursed'
]);

function safeHex(val, fallback) {
  if (typeof val !== 'string') return fallback;
  const t = val.trim();
  return HEX_COLOR_RE.test(t) ? t : fallback;
}

function clamp(v, min, max, fallback) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
}

/**
 * Infers a rich parametric visual_spec from a prop name/label when none is supplied.
 */
export function inferVisualSpecFromName(name = '') {
  const s = String(name || '').toLowerCase();
  if (!s) return null;

  let archetype = null;
  let material = 'iron';

  if (/\b(gold\s*bar|bullion|ingot|1kg\s*gold|kilo.*gold|gold\s*block)\b/.test(s)) {
    archetype = 'gold_bar'; material = 'gold';
  } else if (/\b(anvil|hammer|weight|drop\s*weight)\b/.test(s)) {
    archetype = 'anvil'; material = 'iron';
  } else if (/\b(sword|blade|katana|dagger|excalibur|spear)\b/.test(s)) {
    archetype = 'sword'; material = 'iron';
  } else if (/\b(crown|tiara|royal|king)\b/.test(s)) {
    archetype = 'crown'; material = 'gold';
  } else if (/\b(money\s*bag|cash|wealth|rich|treasure|sack)\b/.test(s)) {
    archetype = 'money_bag'; material = 'gold';
  } else if (/\b(coin|dollar|bill|buck|penny|gold)\b/.test(s)) {
    archetype = 'coin'; material = 'gold';
  } else if (/\b(bomb|nuke|grenade|tnt|dynamite|atomic|explosive)\b/.test(s)) {
    archetype = 'bomb'; material = 'obsidian';
  } else if (/\b(meteor|asteroid|comet|rock|boulder)\b/.test(s)) {
    archetype = 'meteor'; material = 'lava';
  } else if (/\b(cage|prison|jail|vault|box|coffin|safe)\b/.test(s)) {
    archetype = 'cage'; material = 'iron';
  } else if (/\b(tea|coffee|cup|mug|drink|latte)\b/.test(s)) {
    archetype = 'cup'; material = 'paper';
  } else if (/\b(potion|elixir|bottle|poison|acid|flask|vial)\b/.test(s)) {
    archetype = 'potion'; material = /acid|poison/.test(s) ? 'emerald' : 'glass';
  } else if (/\b(sandwich|burger|taco|toast|bread|food|pizza)\b/.test(s)) {
    archetype = 'sandwich'; material = 'wood';
  } else if (/\b(car|truck|ferrari|lamborghini|sports\s*car|train|bus|vehicle)\b/.test(s)) {
    archetype = 'car'; material = 'flesh';
  } else if (/\b(heart|love|girlfriend|boyfriend|romance)\b/.test(s)) {
    archetype = 'heart'; material = 'flesh';
  } else if (/\b(skull|death|bone|skeleton|immortal)\b/.test(s)) {
    archetype = 'skull'; material = 'bone';
  } else if (/\b(dragon|wyrm|drake|kaiju|monster|dino|trex)\b/.test(s)) {
    archetype = 'dragon'; material = 'lava';
  } else if (/\b(deer|buck|stag|antler|moose|bull)\b/.test(s)) {
    archetype = 'deer'; material = 'wood';
  } else if (/\b(ufo|alien|spaceship|mothership|saucer)\b/.test(s)) {
    archetype = 'ufo'; material = 'glass';
  } else if (/\b(balloon|float|bubble|blimp)\b/.test(s)) {
    archetype = 'balloon'; material = 'flesh';
  } else if (/\b(robot|mech|cyborg|bot|ai|computer)\b/.test(s)) {
    archetype = 'robot'; material = 'iron';
  } else if (/\b(ghost|spirit|soul|phantom|specter)\b/.test(s)) {
    archetype = 'ghost'; material = 'ice';
  } else if (/\b(slime|blob|jelly|ooze|goo)\b/.test(s)) {
    archetype = 'slime'; material = 'emerald';
  } else if (/\b(saw|buzzsaw|gear|cog|spinner|blade|shuriken)\b/.test(s)) {
    archetype = 'saw'; material = 'iron';
  }

  if (!archetype) return null;

  const modifiers = [];
  if (/\b(spike\w*|sharp|thorn\w*)\b/.test(s)) modifiers.push('spiked');
  if (/\b(crack\w*|broken|shatter\w*)\b/.test(s)) modifiers.push('cracked');
  if (/\b(fire|burn\w*|flam\w*|hot|lava|inferno|hell)\b/.test(s)) modifiers.push('burning');
  if (/\b(ice|icy|froz\w*|freez\w*|frost\w*|cold)\b/.test(s)) modifiers.push('frozen');
  if (/\b(wing\w*|fly\w*|angel\w*)\b/.test(s)) modifiers.push('winged');
  if (/\b(glow\w*|magic\w*|cosmic|neon|holy|radioactive)\b/.test(s)) modifiers.push('glowing');
  if (/\b(curs\w*|evil|dark|doom\w*|demon\w*)\b/.test(s)) modifiers.push('cursed');

  return {
    archetype,
    material,
    modifiers
  };
}

/**
 * Sanitizes an LLM-supplied visual_spec (parametric archetype + material + modifiers + optional draw_ops).
 */
export function sanitizeVisualSpec(rawSpec, fallbackName = '') {
  if (!rawSpec || typeof rawSpec !== 'object') {
    const inferred = inferVisualSpecFromName(fallbackName);
    return inferred ? { ...inferred, draw_ops: [] } : null;
  }

  const rawArch = String(rawSpec.archetype || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  const inferred = inferVisualSpecFromName(fallbackName);
  const archetype = VALID_ARCHETYPES.has(rawArch)
    ? rawArch
    : (inferred?.archetype || (Array.isArray(rawSpec.draw_ops) && rawSpec.draw_ops.length > 0 ? null : 'generic_orb'));

  const rawMat = String(rawSpec.material || inferred?.material || 'gold').trim().toLowerCase();
  const material = MATERIAL_PALETTES[rawMat] ? rawMat : 'gold';

  const modifiers = Array.isArray(rawSpec.modifiers)
    ? rawSpec.modifiers
        .map((m) => String(m || '').trim().toLowerCase())
        .filter((m) => VALID_MODIFIERS.has(m))
        .slice(0, 4)
    : (inferred?.modifiers || []);

  const primaryColor = safeHex(rawSpec.primary_color, null);
  const accentColor = safeHex(rawSpec.accent_color, null);

  const drawOps = Array.isArray(rawSpec.draw_ops)
    ? rawSpec.draw_ops
        .slice(0, 24)
        .map((op) => sanitizeDrawOp(op))
        .filter(Boolean)
    : [];

  return {
    archetype,
    material,
    modifiers,
    ...(primaryColor ? { primary_color: primaryColor } : {}),
    ...(accentColor ? { accent_color: accentColor } : {}),
    draw_ops: drawOps
  };
}

function sanitizeDrawOp(op) {
  if (!op || typeof op !== 'object') return null;
  const kind = String(op.kind || op.type || '').trim().toLowerCase();
  const validKinds = new Set(['rect', 'circle', 'ellipse', 'line', 'triangle', 'poly']);
  if (!validKinds.has(kind)) return null;

  const color = safeHex(op.color || op.fill, '#f59e0b');
  const stroke = safeHex(op.stroke, '#0f172a');
  const lineWidth = clamp(op.lineWidth, 0.5, 6, 2);

  if (kind === 'rect') {
    return {
      kind,
      x: clamp(op.x, 0, 64, 16),
      y: clamp(op.y, 0, 64, 16),
      w: clamp(op.w, 2, 64, 32),
      h: clamp(op.h, 2, 64, 32),
      color,
      stroke,
      lineWidth
    };
  }
  if (kind === 'circle') {
    return {
      kind,
      cx: clamp(op.cx ?? op.x, 0, 64, 32),
      cy: clamp(op.cy ?? op.y, 0, 64, 32),
      r: clamp(op.r, 1, 32, 16),
      color,
      stroke,
      lineWidth
    };
  }
  if (kind === 'ellipse') {
    return {
      kind,
      cx: clamp(op.cx ?? op.x, 0, 64, 32),
      cy: clamp(op.cy ?? op.y, 0, 64, 32),
      rx: clamp(op.rx ?? op.r, 1, 32, 18),
      ry: clamp(op.ry ?? op.r, 1, 32, 12),
      color,
      stroke,
      lineWidth
    };
  }
  if (kind === 'line') {
    return {
      kind,
      x1: clamp(op.x1, 0, 64, 12),
      y1: clamp(op.y1, 0, 64, 12),
      x2: clamp(op.x2, 0, 64, 52),
      y2: clamp(op.y2, 0, 64, 52),
      stroke: safeHex(op.stroke || op.color, '#0f172a'),
      lineWidth
    };
  }
  if (kind === 'triangle') {
    return {
      kind,
      x1: clamp(op.x1, 0, 64, 32), y1: clamp(op.y1, 0, 64, 10),
      x2: clamp(op.x2, 0, 64, 54), y2: clamp(op.y2, 0, 64, 52),
      x3: clamp(op.x3, 0, 64, 10), y3: clamp(op.y3, 0, 64, 52),
      color,
      stroke,
      lineWidth
    };
  }
  if (kind === 'poly' && Array.isArray(op.points) && op.points.length >= 3) {
    const pts = op.points.slice(0, 12).map((pt) => [
      clamp(pt?.[0], 0, 64, 32),
      clamp(pt?.[1], 0, 64, 32)
    ]);
    return { kind, points: pts, color, stroke, lineWidth };
  }
  return null;
}

function resolvePalette(spec) {
  const basePal = MATERIAL_PALETTES[spec.material] || MATERIAL_PALETTES.gold;
  return {
    base: spec.primary_color || basePal.base,
    light: spec.accent_color || basePal.light,
    dark: basePal.dark,
    rim: basePal.rim
  };
}

function makeLinearGrad(ctx, x1, y1, x2, y2, pal) {
  if (typeof ctx.createLinearGradient !== 'function') return pal.base;
  const g = ctx.createLinearGradient(x1, y1, x2, y2);
  g.addColorStop(0, pal.light);
  g.addColorStop(0.5, pal.base);
  g.addColorStop(1, pal.dark);
  return g;
}

function drawPolygon(ctx, pts, fill, stroke = '#0f172a', lw = 2.4) {
  if (!pts.length) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

function drawArchetype(ctx, archetype, pal) {
  const grad = makeLinearGrad(ctx, 12, 10, 52, 54, pal);

  switch (archetype) {
    case 'gold_bar': {
      drawPolygon(ctx, [[8, 42], [20, 22], [54, 22], [46, 42]], grad);
      drawPolygon(ctx, [[20, 22], [26, 15], [58, 15], [54, 22]], pal.light);
      drawPolygon(ctx, [[54, 22], [58, 15], [52, 34], [46, 42]], pal.dark);
      // Specular shine strip
      ctx.fillStyle = pal.rim;
      ctx.fillRect(24, 24, 14, 3);
      ctx.fillStyle = pal.dark;
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('1KG', 32, 37);
      break;
    }
    case 'anvil': {
      drawPolygon(ctx, [[10, 20], [54, 20], [46, 30], [38, 30], [40, 44], [52, 50], [12, 50], [24, 44], [26, 30], [18, 30]], grad);
      ctx.fillStyle = pal.rim;
      ctx.fillRect(14, 22, 26, 3);
      break;
    }
    case 'sword': {
      drawPolygon(ctx, [[48, 8], [56, 16], [26, 44], [18, 36]], grad);
      drawPolygon(ctx, [[14, 32], [30, 48], [26, 52], [10, 36]], '#f59e0b');
      drawPolygon(ctx, [[10, 44], [18, 52], [12, 58], [6, 52]], '#78350f');
      ctx.strokeStyle = pal.rim;
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(49, 13); ctx.lineTo(24, 37); ctx.stroke();
      break;
    }
    case 'crown': {
      drawPolygon(ctx, [[8, 46], [10, 20], [22, 32], [32, 14], [42, 32], [54, 20], [56, 46]], grad);
      [[18, 38, '#ef4444'], [32, 36, '#38bdf8'], [46, 38, '#10b981']].forEach(([cx, cy, c]) => {
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.5; ctx.stroke();
      });
      break;
    }
    case 'money_bag': {
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.ellipse(32, 40, 20, 17, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.4; ctx.stroke();
      drawPolygon(ctx, [[22, 24], [18, 12], [32, 16], [46, 12], [42, 24]], grad);
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(22, 24); ctx.lineTo(42, 24); ctx.stroke();
      ctx.fillStyle = pal.dark; ctx.font = 'bold 18px monospace'; ctx.textAlign = 'center';
      ctx.fillText('$', 32, 46);
      break;
    }
    case 'coin': {
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(32, 32, 22, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.strokeStyle = pal.light; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(32, 32, 16, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = pal.dark; ctx.font = 'bold 20px monospace'; ctx.textAlign = 'center';
      ctx.fillText('$', 32, 39);
      break;
    }
    case 'bomb': {
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(30, 36, 19, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.fillStyle = '#475569'; ctx.fillRect(24, 14, 12, 8);
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(30, 14); ctx.quadraticCurveTo(42, 6, 48, 14); ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(49, 15, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = pal.rim;
      ctx.beginPath(); ctx.arc(22, 28, 4.5, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'meteor': {
      drawPolygon(ctx, [[12, 24], [24, 10], [44, 12], [54, 28], [46, 48], [26, 54], [10, 42]], grad);
      [[24, 24, 5], [40, 34, 6], [26, 42, 3.5]].forEach(([cx, cy, r]) => {
        ctx.fillStyle = pal.dark; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      });
      break;
    }
    case 'cage': {
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 5;
      ctx.strokeRect(10, 10, 44, 44);
      ctx.strokeStyle = pal.light; ctx.lineWidth = 2.5;
      ctx.strokeRect(10, 10, 44, 44);
      for (let x = 20; x <= 44; x += 8) {
        ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(x, 10); ctx.lineTo(x, 54); ctx.stroke();
        ctx.strokeStyle = pal.base; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x, 10); ctx.lineTo(x, 54); ctx.stroke();
      }
      break;
    }
    case 'cup': {
      drawPolygon(ctx, [[16, 22], [44, 22], [40, 50], [20, 50]], grad);
      ctx.strokeStyle = pal.base; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(44, 34, 7, -Math.PI / 2, Math.PI / 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(24, 18); ctx.quadraticCurveTo(21, 12, 26, 8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(34, 18); ctx.quadraticCurveTo(37, 12, 32, 8); ctx.stroke();
      break;
    }
    case 'potion': {
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(32, 38, 17, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.fillStyle = '#e2e8f0'; ctx.fillRect(26, 12, 12, 12); ctx.strokeRect(26, 12, 12, 12);
      ctx.fillStyle = '#92400e'; ctx.fillRect(25, 8, 14, 6);
      ctx.fillStyle = pal.rim; ctx.beginPath(); ctx.arc(24, 32, 4, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'sandwich': {
      drawPolygon(ctx, [[8, 44], [56, 44], [54, 52], [10, 52]], '#d97706');
      ctx.fillStyle = '#10b981'; ctx.fillRect(10, 36, 44, 7);
      ctx.fillStyle = '#ef4444'; ctx.fillRect(12, 31, 40, 5);
      ctx.fillStyle = '#fbbf24'; ctx.fillRect(11, 27, 42, 4);
      drawPolygon(ctx, [[8, 27], [20, 14], [44, 14], [56, 27]], '#f59e0b');
      break;
    }
    case 'car': {
      drawPolygon(ctx, [[6, 42], [10, 28], [22, 20], [42, 20], [54, 28], [58, 42]], grad);
      drawPolygon(ctx, [[22, 22], [40, 22], [46, 30], [18, 30]], '#bae6fd');
      [[18, 44], [46, 44]].forEach(([wx, wy]) => {
        ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(wx, wy, 7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.arc(wx, wy, 3, 0, Math.PI * 2); ctx.fill();
      });
      break;
    }
    case 'heart': {
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(32, 52);
      ctx.bezierCurveTo(6, 36, 6, 12, 24, 14);
      ctx.bezierCurveTo(28, 14, 31, 18, 32, 22);
      ctx.bezierCurveTo(33, 18, 36, 14, 40, 14);
      ctx.bezierCurveTo(58, 12, 58, 36, 32, 52);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.fillStyle = pal.rim; ctx.beginPath(); ctx.arc(21, 22, 4, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'skull': {
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(32, 28, 19, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.fillStyle = grad; ctx.fillRect(21, 38, 22, 14); ctx.strokeRect(21, 38, 22, 14);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(24, 28, 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(40, 28, 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(32, 33); ctx.lineTo(29, 39); ctx.lineTo(35, 39); ctx.closePath(); ctx.fill();
      break;
    }
    case 'dragon': {
      drawPolygon(ctx, [[10, 38], [18, 16], [34, 14], [48, 22], [56, 32], [44, 40], [52, 48], [26, 48]], grad);
      drawPolygon(ctx, [[18, 16], [10, 6], [26, 12]], '#fbbf24');
      drawPolygon(ctx, [[32, 14], [30, 4], [40, 14]], '#fbbf24');
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(34, 26, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(35, 26, 1.8, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'deer': {
      // Antlers
      ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(22, 22); ctx.lineTo(12, 8); ctx.moveTo(16, 14); ctx.lineTo(8, 16); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(42, 22); ctx.lineTo(52, 8); ctx.moveTo(48, 14); ctx.lineTo(56, 16); ctx.stroke();
      drawPolygon(ctx, [[20, 22], [44, 22], [40, 48], [32, 54], [24, 48]], grad);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(26, 32, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(38, 32, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(32, 44, 4, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'ufo': {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.ellipse(32, 28, 14, 10, 0, Math.PI, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.ellipse(32, 34, 26, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.4; ctx.stroke();
      [18, 32, 46].forEach((lx) => {
        ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(lx, 36, 3, 0, Math.PI * 2); ctx.fill();
      });
      break;
    }
    case 'balloon': {
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(32, 42); ctx.quadraticCurveTo(28, 50, 34, 58); ctx.stroke();
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.ellipse(32, 26, 17, 19, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.fillStyle = pal.rim; ctx.beginPath(); ctx.arc(24, 18, 4.5, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'robot': {
      ctx.fillStyle = grad; ctx.fillRect(14, 18, 36, 32);
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.5; ctx.strokeRect(14, 18, 36, 32);
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(32, 18); ctx.lineTo(32, 8); ctx.stroke();
      ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(32, 8, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(20, 26, 9, 8); ctx.fillRect(35, 26, 9, 8);
      ctx.fillStyle = '#0f172a'; ctx.fillRect(22, 40, 20, 4);
      break;
    }
    case 'ghost': {
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(32, 26, 18, Math.PI, 0);
      ctx.lineTo(50, 52); ctx.lineTo(42, 45); ctx.lineTo(32, 52); ctx.lineTo(22, 45); ctx.lineTo(14, 52);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(25, 27, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(39, 27, 3.5, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'slime': {
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(10, 46);
      ctx.quadraticCurveTo(10, 14, 32, 14);
      ctx.quadraticCurveTo(54, 14, 54, 46);
      ctx.quadraticCurveTo(32, 54, 10, 46);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(24, 34, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(40, 34, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = pal.rim; ctx.beginPath(); ctx.arc(22, 24, 4, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'saw': {
      const teeth = 10;
      const pts = [];
      for (let i = 0; i < teeth * 2; i++) {
        const ang = (i * Math.PI) / teeth;
        const r = i % 2 === 0 ? 25 : 17;
        pts.push([32 + Math.cos(ang) * r, 32 + Math.sin(ang) * r]);
      }
      drawPolygon(ctx, pts, grad);
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(32, 32, 6, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'generic_orb':
    default: {
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(32, 32, 20, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.fillStyle = pal.rim;
      ctx.beginPath(); ctx.arc(24, 23, 5.5, 0, Math.PI * 2); ctx.fill();
      break;
    }
  }
}

function drawModifiers(ctx, modifiers = []) {
  for (const mod of modifiers) {
    if (mod === 'spiked') {
      [[32, 4, 27, 13, 37, 13], [60, 32, 51, 27, 51, 37], [4, 32, 13, 27, 13, 37]].forEach(([x1, y1, x2, y2, x3, y3]) => {
        drawPolygon(ctx, [[x1, y1], [x2, y2], [x3, y3]], '#e2e8f0', '#0f172a', 1.8);
      });
    } else if (mod === 'cracked') {
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(22, 16); ctx.lineTo(30, 30); ctx.lineTo(26, 40); ctx.lineTo(36, 48); ctx.stroke();
    } else if (mod === 'burning') {
      drawPolygon(ctx, [[18, 16], [24, 4], [30, 14], [36, 2], [44, 16], [32, 20]], '#f97316', '#fde047', 1.5);
    } else if (mod === 'frozen') {
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)'; ctx.lineWidth = 2;
      ctx.strokeRect(8, 8, 48, 48);
    } else if (mod === 'winged') {
      drawPolygon(ctx, [[12, 32], [2, 18], [16, 22]], '#fef3c7', '#0f172a', 1.5);
      drawPolygon(ctx, [[52, 32], [62, 18], [48, 22]], '#fef3c7', '#0f172a', 1.5);
    } else if (mod === 'cursed') {
      ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(32, 32, 27, 0, Math.PI * 2); ctx.stroke();
    } else if (mod === 'glowing') {
      if (typeof ctx.createRadialGradient === 'function') {
        const g = ctx.createRadialGradient(32, 32, 8, 32, 32, 32);
        g.addColorStop(0, 'rgba(254, 240, 138, 0.35)');
        g.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(32, 32, 32, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

function drawSafeOps(ctx, ops = []) {
  for (const op of ops) {
    if (op.kind === 'rect') {
      ctx.fillStyle = op.color;
      ctx.fillRect(op.x, op.y, op.w, op.h);
      ctx.strokeStyle = op.stroke;
      ctx.lineWidth = op.lineWidth;
      ctx.strokeRect(op.x, op.y, op.w, op.h);
    } else if (op.kind === 'circle') {
      ctx.fillStyle = op.color;
      ctx.beginPath(); ctx.arc(op.cx, op.cy, op.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = op.stroke; ctx.lineWidth = op.lineWidth; ctx.stroke();
    } else if (op.kind === 'ellipse') {
      ctx.fillStyle = op.color;
      ctx.beginPath(); ctx.ellipse(op.cx, op.cy, op.rx, op.ry, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = op.stroke; ctx.lineWidth = op.lineWidth; ctx.stroke();
    } else if (op.kind === 'line') {
      ctx.strokeStyle = op.stroke; ctx.lineWidth = op.lineWidth;
      ctx.beginPath(); ctx.moveTo(op.x1, op.y1); ctx.lineTo(op.x2, op.y2); ctx.stroke();
    } else if (op.kind === 'triangle') {
      drawPolygon(ctx, [[op.x1, op.y1], [op.x2, op.y2], [op.x3, op.y3]], op.color, op.stroke, op.lineWidth);
    } else if (op.kind === 'poly') {
      drawPolygon(ctx, op.points, op.color, op.stroke, op.lineWidth);
    }
  }
}

/**
 * Renders a parametric visual_spec (with optional safe draw_ops fallback) onto a 64x64 offscreen Canvas.
 * Returns null in non-browser SSR/Node environments.
 */
export function getOffscreenParametricSprite(rawSpec, fallbackName = '', size = 64) {
  const spec = sanitizeVisualSpec(rawSpec, fallbackName);
  if (!spec) return null;

  const cacheKey = `${JSON.stringify(spec)}_${size}`;
  if (parametricCache.has(cacheKey)) return parametricCache.get(cacheKey);
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.save();
  const s = size / 64;
  if (s !== 1 && typeof ctx.scale === 'function') ctx.scale(s, s);

  if (Array.isArray(spec.draw_ops) && spec.draw_ops.length > 0 && !spec.archetype) {
    drawSafeOps(ctx, spec.draw_ops);
  } else {
    drawArchetype(ctx, spec.archetype || 'generic_orb', resolvePalette(spec));
    if (spec.draw_ops?.length > 0) drawSafeOps(ctx, spec.draw_ops);
  }
  drawModifiers(ctx, spec.modifiers);
  ctx.restore();

  if (parametricCache.size >= MAX_CACHE_SIZE) {
    const oldest = parametricCache.keys().next().value;
    if (oldest !== undefined) parametricCache.delete(oldest);
  }
  parametricCache.set(cacheKey, canvas);
  return canvas;
}
