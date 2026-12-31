// Pure Canvas 2D renderer for the 6-part segmented Matter.js ragdoll, expressions, hats, gibs, and stumps

export function renderRagdoll(ragdoll, ctx, timeMs = 0) {
  const p = ragdoll.parts;
  const c = ragdoll.colors;

  const renderBox = (bodyKey, body, w, h, defaultColor, border = null) => {
    if (!body) return;
    const pScale = (bodyKey && ragdoll.partScales?.[bodyKey]) || { x: 1, y: 1 };
    ctx.save();
    ctx.translate(body.position.x, body.position.y);
    ctx.rotate(body.angle);

    if (ragdoll.state === 'SQUASHED') {
      ctx.scale(Math.min(3.2, Math.max(1.0, pScale.x * 2.2)), Math.max(0.14, pScale.y * 0.16));
    } else {
      ctx.scale(pScale.x, pScale.y);
    }

    // Idle chest breathing
    if (body === p.torso && !ragdoll.isDead && ragdoll.state !== 'SQUASHED') {
      ctx.scale(1.0, ragdoll.breathScale || 1.0);
    }

    // Hurt flash white/red
    if (ragdoll.hurtFlashFrames > 0) {
      ctx.fillStyle = ragdoll.hurtFlashFrames % 2 === 0 ? '#ffffff' : '#ef233c';
    } else {
      ctx.fillStyle = (bodyKey && ragdoll.partTints[bodyKey]) || defaultColor;
    }
    ctx.fillRect(-w / 2, -h / 2, w, h);

    if (ragdoll.state === 'FROZEN') {
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
    } else if (ragdoll.state === 'PETRIFIED') {
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.beginPath();
      ctx.moveTo(-w * 0.25, -h * 0.2);
      ctx.lineTo(0, 0);
      ctx.lineTo(w * 0.2, h * 0.15);
      ctx.stroke();
    } else if (border) {
      ctx.strokeStyle = border;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
    }

    if (ragdoll.state === 'LEVITATING') {
      ctx.save();
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, h / 2 + 4, w * 0.75, 4, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (ragdoll.state === 'BURNING') {
      const flicker = Math.sin((ragdoll.insanityTimer || 0) * 0.65 + (body.id || 0));
      ctx.fillStyle = flicker > 0 ? '#ff4500' : '#ffd700';
      const fx = -w / 2 + ((Math.sin((ragdoll.insanityTimer || 0) * 0.37 + (body.id || 0)) * 0.5 + 0.5) * w);
      ctx.fillRect(fx, -h / 2 - 6, 4, 6);
    }

    ctx.restore();
  };

  // Meat chunks (bones with marrow, rolling eyeballs, flesh)
  ragdoll.meatChunks.forEach((chunk) => {
    ctx.save();
    ctx.translate(chunk.body.position.x, chunk.body.position.y);
    ctx.rotate(chunk.body.angle);

    if (chunk.gibType === 'bone') {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-6, -2, 12, 4);
      ctx.fillStyle = '#ef233c';
      ctx.fillRect(-7, -3, 3, 6);
      ctx.fillRect(4, -3, 3, 6);
    } else if (chunk.gibType === 'eyeball') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(-1, -2, 3, 3);
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, -1, 1.5, 1.5);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-3, 1);
      ctx.lineTo(-7, 3);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#9d0208';
      ctx.fillRect(-4, -4, 8, 8);
      ctx.fillStyle = '#f8f9fa';
      ctx.fillRect(-1, -1, 3, 3);
    }

    ctx.restore();
  });

  // Limbs & torso
  renderBox('leftLeg', p.leftLeg, 12, 40, c.pants, c.boots);
  renderBox('rightLeg', p.rightLeg, 12, 40, c.pants, c.boots);
  renderBox('torso', p.torso, 28, 44, c.shirt);
  renderBox('leftArm', p.leftArm, 12, 36, c.shirt, c.skin);
  renderBox('rightArm', p.rightArm, 12, 36, c.shirt, c.skin);

  // Head
  if (p.head) {
    const headScale = ragdoll.partScales?.head || { x: 1, y: 1 };
    ctx.save();
    ctx.translate(p.head.position.x, p.head.position.y);
    ctx.rotate(p.head.angle);
    if (ragdoll.state === 'SQUASHED') {
      ctx.scale(Math.min(3.2, Math.max(1.0, headScale.x * 2.2)), Math.max(0.14, headScale.y * 0.16));
    } else {
      ctx.scale(headScale.x, headScale.y);
    }

    const headTint = ragdoll.hurtFlashFrames > 0
      ? (ragdoll.hurtFlashFrames % 2 === 0 ? '#ffffff' : '#ef233c')
      : (ragdoll.partTints.head || (ragdoll.state === 'FROZEN' ? '#a5f3fc' : c.skin));

    ctx.fillStyle = headTint;
    ctx.fillRect(-12, -12, 24, 24);

    // Hair cap
    ctx.fillStyle = ragdoll.state === 'PETRIFIED' ? '#64748b' : c.hair;
    ctx.fillRect(-12, -12, 24, 6);

    if (ragdoll.isDead || ragdoll.constraints.neck?.isBroken) {
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 2;
      [[-6, -2], [6, -2]].forEach(([ex, ey]) => {
        ctx.beginPath();
        ctx.moveTo(ex - 3, ey - 3); ctx.lineTo(ex + 3, ey + 3);
        ctx.moveTo(ex + 3, ey - 3); ctx.lineTo(ex - 3, ey + 3);
        ctx.stroke();
      });
      ctx.fillStyle = '#ef233c';
      ctx.beginPath();
      ctx.arc(0, 5, 4, 0, Math.PI);
      ctx.fill();
    } else if (ragdoll.state === 'PETRIFIED') {
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-8, -4, 5, 4);
      ctx.strokeRect(3, -4, 5, 4);
      ctx.beginPath();
      ctx.moveTo(-4, 5);
      ctx.lineTo(4, 5);
      ctx.stroke();
    } else if (ragdoll.state === 'SQUASHED') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-8, -4, 5, 5);
      ctx.fillRect(3, -4, 5, 5);
      ctx.fillStyle = '#000000';
      ctx.fillRect(-6, -2, 2, 2);
      ctx.fillRect(5, -2, 2, 2);
      ctx.beginPath();
      ctx.ellipse(0, 5, 4, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (ragdoll.sanityStage === 'INSANE') {
      ctx.save();
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 1.5;
      ctx.shadowColor = '#d946ef';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(0, 0, 16 + Math.sin(ragdoll.insanityAuraAngle) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-6, -2, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#9333ea';
      ctx.beginPath();
      ctx.arc(-6, -2, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.arc(-6 + Math.sin(ragdoll.insanityAuraAngle * 2) * 1.5, -2, 1.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(6, -2, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      const tx = Math.sin(ragdoll.insanityAuraAngle * 5.3) * 0.75;
      const ty = Math.cos(ragdoll.insanityAuraAngle * 6.7) * 0.75;
      ctx.fillRect(5 + tx, -3 + ty, 2, 2);

      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.arc(0, 4, 6, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-4, 4, 2, 2);
      ctx.fillRect(0, 4, 2, 2);
      ctx.fillRect(3, 4, 2, 2);
    } else if (ragdoll.isLookingUp || ragdoll.sanityStage === 'PARANOID') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-8, -6, 6, 6);
      ctx.fillRect(2, -6, 6, 6);
      ctx.fillStyle = '#000000';
      ctx.fillRect(-6, -6, 2.5, 2.5);
      ctx.fillRect(4, -6, 2.5, 2.5);

      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(-10, -6, 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.ellipse(0, 4, 4, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (ragdoll.sanityStage === 'NERVOUS') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-7, -4, 5, 5);
      ctx.fillRect(3, -4, 5, 5);
      const wx = ragdoll.eyeWander?.x || 0;
      const wy = ragdoll.eyeWander?.y || 0;
      ctx.fillStyle = '#000000';
      ctx.fillRect(-6 + wx, -3 + wy, 2.5, 2.5);
      ctx.fillRect(4 + wx, -3 + wy, 2.5, 2.5);

      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-4, 4);
      ctx.quadraticCurveTo(-1, 2, 1, 4);
      ctx.quadraticCurveTo(3, 6, 5, 4);
      ctx.stroke();
    } else {
      const isBlinking = (Math.floor((timeMs || ((ragdoll.insanityTimer || 0) * 16.67)) / 140) % 24) === 0;
      if (isBlinking) {
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-8, -2); ctx.lineTo(-3, -2);
        ctx.moveTo(3, -2); ctx.lineTo(8, -2);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#000000';
        ctx.fillRect(-7, -3, 3, 3);
        ctx.fillRect(4, -3, 3, 3);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-7, -3, 1, 1);
        ctx.fillRect(4, -3, 1, 1);
      }
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 3, 4, 0.2, Math.PI - 0.2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
      ctx.beginPath();
      ctx.arc(-8, 2, 2, 0, Math.PI * 2);
      ctx.arc(8, 2, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Miniature sanity bar above head when alive
    if (!ragdoll.isDead && ragdoll.sanity < 100) {
      const barW = 28;
      const barH = 3.5;
      const barY = -22;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
      ctx.fillRect(-barW / 2 - 1, barY - 1, barW + 2, barH + 2);

      const sanityPct = Math.max(0, ragdoll.sanity / 100);
      const fillW = Math.floor(barW * sanityPct);
      const barColor = ragdoll.sanityStage === 'INSANE'
        ? '#c084fc'
        : ragdoll.sanityStage === 'PARANOID'
        ? '#f97316'
        : ragdoll.sanityStage === 'NERVOUS'
        ? '#06b6d4'
        : '#10b981';

      ctx.fillStyle = barColor;
      ctx.fillRect(-barW / 2, barY, fillW, barH);
    }

    // Hat styles
    if (ragdoll.hatStyle === 'CROWN') {
      ctx.fillStyle = '#ffd166';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-12, -12);
      ctx.lineTo(-12, -22);
      ctx.lineTo(-6, -16);
      ctx.lineTo(0, -25);
      ctx.lineTo(6, -16);
      ctx.lineTo(12, -22);
      ctx.lineTo(12, -12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (ragdoll.hatStyle === 'WIZARD') {
      ctx.fillStyle = '#7c3aed';
      ctx.beginPath();
      ctx.ellipse(0, -12, 18, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-10, -14);
      ctx.lineTo(6, -35);
      ctx.lineTo(10, -14);
      ctx.closePath();
      ctx.fill();
    } else if (ragdoll.hatStyle === 'HARDHAT') {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.ellipse(0, -12, 16, 7, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(-18, -12, 36, 3);
    }

    ctx.restore();
  }

  // Severed bone stumps
  ragdoll.stumps.forEach((stump) => {
    const body = stump.parentBody;
    if (!body) return;
    ctx.save();
    ctx.translate(body.position.x, body.position.y);
    ctx.rotate(body.angle);
    ctx.fillStyle = '#f8f9fa';
    ctx.beginPath();
    ctx.arc(stump.offset.x, stump.offset.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9d0208';
    ctx.beginPath();
    ctx.arc(stump.offset.x, stump.offset.y, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}
