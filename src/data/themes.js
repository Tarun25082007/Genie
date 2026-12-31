// Classic Djinn Chamber Theme, Default Customization & Procedural Brass Lamp Relic
export const CLASSIC_THEME = {
  id: 'djinn_classic',
  name: 'Al-Qadim & Ancient Djinn',
  subtitle: 'Ancient Brass Lamp Chamber • 3 Wishes',
  maxWishes: 3,
  role: 'Ancient Mesopotamian Smoke Djinn bound to brass & blood',
  introDialogue: 'MORTAL! You have rubbed the Brass Lamp of Al-Qadim. Three wishes are yours. Speak plainly—for the cosmos interprets every syllable to the letter, and flesh is terribly fragile.',
  victoryDialogue: 'IMPOSSIBLE! Three wishes granted without spilling a single drop of your mortal blood?! Keep your wretched soul—the Lamp is yours!',
  personaPrompt: 'Speak like an ancient, booming theatrical Arabian Nights Djinn mixed with a pedantic physics professor. Mock mortal greed and sloppy phrasing.',
  chamberColors: {
    bgTop: '#140c1c',
    bgBottom: '#2d162c',
    brickPrimary: '#4a2545',
    brickSecondary: '#30182d',
    brickMortar: '#120814',
    torchFlame: '#f59e0b',
    accentHex: '#f59e0b'
  },
  genieDefaults: {
    archetype: 'DJINN_CLASSIC',
    primaryColor: '#06b6d4',
    secondaryColor: '#f59e0b',
    eyeColor: '#fef08a',
    relic: 'MAGIC_LAMP',
    auraParticleType: 'SPARK',
    voiceBaseFreq: 135
  }
};

export const THEME_SETS = {
  djinn_classic: CLASSIC_THEME
};

export const DEFAULT_CUSTOMIZATION = {
  player: {
    name: 'Subject #404',
    skinColor: '#f5cba7',
    shirtColor: '#3b82f6',
    pantsColor: '#1e293b',
    hatStyle: 'NONE'
  },
  genie: {
    ...CLASSIC_THEME.genieDefaults,
    name: CLASSIC_THEME.name,
    role: CLASSIC_THEME.role,
    maxWishes: CLASSIC_THEME.maxWishes,
    introDialogue: CLASSIC_THEME.introDialogue,
    victoryDialogue: CLASSIC_THEME.victoryDialogue
  }
};

export const RELIC_METADATA = {
  MAGIC_LAMP: {
    id: 'MAGIC_LAMP',
    label: 'Mesopotamian Magic Lamp',
    defaultPrimary: '#fbbf24',
    defaultSecondary: '#ef233c'
  }
};

export function isValidRelicId(relicId) {
  return typeof relicId === 'string' && Object.prototype.hasOwnProperty.call(RELIC_METADATA, relicId);
}

/**
 * Draws the procedural Canvas 2D brass magic lamp silhouette.
 */
export function drawProceduralRelic(ctx, _relicKey, x, y, size = 32, colors = null) {
  if (!ctx) return;
  const meta = RELIC_METADATA.MAGIC_LAMP;
  const primary = colors?.secondaryColor || meta.defaultPrimary;
  const accent = colors?.eyeColor || meta.defaultSecondary;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 32, size / 32);

  // Base pedestal
  ctx.fillStyle = '#806000';
  ctx.fillRect(10, 26, 12, 3);
  // Curved handle on left
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(8.5, 18, 3.8, Math.PI * 0.5, Math.PI * 1.65);
  ctx.stroke();
  // Main brass belly
  ctx.fillStyle = primary || '#fbbf24';
  ctx.beginPath();
  ctx.moveTo(8, 20);
  ctx.quadraticCurveTo(15, 12, 24, 17);
  ctx.quadraticCurveTo(21, 26, 15, 26);
  ctx.quadraticCurveTo(10, 26, 8, 20);
  ctx.closePath();
  ctx.fill();
  // Tapered spout
  ctx.beginPath();
  ctx.moveTo(21, 17);
  ctx.lineTo(28, 11);
  ctx.lineTo(24, 19);
  ctx.closePath();
  ctx.fill();
  // Lid jewel & flame tip
  ctx.fillStyle = accent || '#ef233c';
  ctx.beginPath();
  ctx.arc(16, 19.5, 2.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff7b00';
  ctx.beginPath();
  ctx.moveTo(27, 11);
  ctx.quadraticCurveTo(28, 5, 29.5, 11);
  ctx.fill();

  ctx.restore();
}

export function resolveDefaultGenieCustomization(theme = CLASSIC_THEME) {
  const base = theme || CLASSIC_THEME;
  return {
    ...DEFAULT_CUSTOMIZATION.genie,
    ...(base.genieDefaults || {}),
    name: base.name,
    role: base.role,
    maxWishes: base.maxWishes ?? 3,
    introDialogue: base.introDialogue,
    victoryDialogue: base.victoryDialogue
  };
}
