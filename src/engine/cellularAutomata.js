// 320x180 Falling-Sand Cellular Automata Engine + OBB Solid Mask Coupling & Ballistic Tracing
import { random } from '../utils/prng.js';

export const CELL_TYPES = {
  EMPTY: 0,
  WALL: 1,
  BLOOD: 2,
  FIRE: 3,
  ACID: 4,
  ASH: 5,
  GOLD: 6,
  SPARK: 7,
  WATER: 8,
  LAVA: 9,
  OIL: 10,
  ICE: 11,
  SMOKE: 12,
  SAND: 13
};

export const CELL_COLORS = {
  // Little-Endian 0xAABBGGRR
  [CELL_TYPES.EMPTY]: 0x00000000,
  [CELL_TYPES.WALL]: [0xFF453530, 0xFF40302B, 0xFF382924, 0xFF4A3A35], // Brick variations
  [CELL_TYPES.BLOOD]: [0xFF180A9E, 0xFF1C0CB0, 0xFF14088C, 0xFF220EC2], // Rich arterial crimson
  [CELL_TYPES.FIRE]: [0xFF1044FF, 0xFF1565FF, 0xFF1A90FF, 0xFF20C5FF], // Red/Orange/Yellow core
  [CELL_TYPES.ACID]: [0xFF00E070, 0xFF05ED78, 0xFF00D165, 0xFF10F580], // Toxic radiant emerald
  [CELL_TYPES.ASH]: [0xFFA8B0B8, 0xFF9CA4AC, 0xFFB2BAC2, 0xFF9098A0], // Granular light grey
  [CELL_TYPES.GOLD]: [0xFF66D1FF, 0xFF55C0EE, 0xFF77E0FF, 0xFF44B0DD], // Gleaming gold
  [CELL_TYPES.SPARK]: [0xFF64F0FF, 0xFF80F5FF, 0xFF40EBFF, 0xFFFFFFFF], // Hot yellow-white sparks
  [CELL_TYPES.WATER]: [0xFFF09020, 0xFFE08018, 0xFFFF9F30, 0xFFD07010], // Deep translucent oceanic blue
  [CELL_TYPES.LAVA]: [0xFF0055FF, 0xFF0038EE, 0xFF1066FF, 0xFF0022DD], // Molten incandescent magma
  [CELL_TYPES.OIL]: [0xFF202028, 0xFF2A2830, 0xFF181820, 0xFF35303A], // Black combustible crude oil
  [CELL_TYPES.ICE]: [0xFFFFF0C0, 0xFFF8E5B0, 0xFFFFF8D0, 0xFFF0DAB0], // Frosty crystalline cyan/white
  [CELL_TYPES.SMOKE]: [0x80808080, 0x90707070, 0x70909090, 0x60808080], // Translucent rising grey smoke
  [CELL_TYPES.SAND]: [0xFF6AC4E9, 0xFF58B5DB, 0xFF7CD0F5, 0xFF4FA0C5]  // Warm golden desert sand
};

export class CellularAutomataEngine {
  constructor(width = 320, height = 180) {
    this.width = width;
    this.height = height;
    this.totalCells = width * height; // 57,600

    this.cells = new Uint8Array(this.totalCells);
    this.vx = new Float32Array(this.totalCells);
    this.vy = new Float32Array(this.totalCells);
    this.life = new Uint16Array(this.totalCells);
    this.shade = new Uint8Array(this.totalCells);
    this.stainMask = new Uint8Array(this.totalCells);
    this.stepStamp = new Uint16Array(this.totalCells);

    // OBB Collision Coupling Masks
    this.solidMask = new Uint8Array(this.totalCells); // 0=empty, 1=static body, 2=dynamic body
    this.bodyIndexMask = new Int16Array(this.totalCells);

    this.activeEmitters = [];
    this.frameCount = 0;
    this.hasParticles = false;
    this.hasStains = false;
    this.lastRenderedEmpty = false;
    this.imageData = null;
    this.pixelBuffer = null;

    // Randomize initial shades for textural depth
    for (let i = 0; i < this.totalCells; i++) {
      this.shade[i] = Math.floor(random() * 4);
    }
  }

  get cols() {
    return this.width;
  }

  get rows() {
    return this.height;
  }

  getIndex(x, y) {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return -1;
    return y * this.width + x;
  }

  get(x, y) {
    const idx = this.getIndex(x, y);
    return idx === -1 ? CELL_TYPES.WALL : this.cells[idx];
  }

  set(x, y, type, lifeVal = 0, initialVx = 0, initialVy = 0) {
    const idx = this.getIndex(x, y);
    if (idx !== -1 && this.solidMask[idx] !== 1) {
      this.cells[idx] = type;
      this.life[idx] = lifeVal;
      this.vx[idx] = initialVx;
      this.vy[idx] = initialVy;
      this.shade[idx] = Math.floor(random() * 4);
      if (type !== CELL_TYPES.EMPTY) {
        this.hasParticles = true;
        this.lastRenderedEmpty = false;
      }
    }
  }

  clear() {
    this.cells.fill(CELL_TYPES.EMPTY);
    this.vx.fill(0);
    this.vy.fill(0);
    this.life.fill(0);
    this.stainMask.fill(0);
    this.stepStamp.fill(0);
    this.activeEmitters = [];
    this.hasParticles = false;
    this.hasStains = false;
  }

  // Continuous Emitter Registration
  addEmitter(emitter) {
    this.hasParticles = true;
    this.lastRenderedEmpty = false;
    this.activeEmitters.push({
      x: emitter.x || 160,
      y: emitter.y || 90,
      getPosition: emitter.getPosition || null,
      type: emitter.type || CELL_TYPES.BLOOD,
      countPerFrame: emitter.countPerFrame || 3,
      spread: emitter.spread || 4,
      vx: emitter.vx || 0,
      vy: emitter.vy || 0,
      framesRemaining: emitter.framesRemaining || 120,
      isAlive: typeof emitter.isAlive === 'function' ? emitter.isAlive : null
    });
  }

  spawnCircleGrid(cx, cy, radiusCells = 4, type = CELL_TYPES.BLOOD, count = 15, baseVx = 0, baseVy = 0) {
    const gridX = Math.max(0, Math.min(319, Math.floor(cx)));
    const gridY = Math.max(0, Math.min(179, Math.floor(cy)));
    const r = Math.max(1, Math.floor(radiusCells));
    const safeCount = Number.isFinite(Number(count))
      ? Math.max(0, Math.min(500, Math.floor(Number(count))))
      : 0;

    for (let i = 0; i < safeCount; i++) {
      const angle = random() * Math.PI * 2;
      const dist = random() * r;
      const gx = Math.max(0, Math.min(319, Math.floor(gridX + Math.cos(angle) * dist)));
      const gy = Math.max(0, Math.min(179, Math.floor(gridY + Math.sin(angle) * dist)));

      let l = 0;
      if (type === CELL_TYPES.FIRE) l = 16 + Math.floor(random() * 24);
      else if (type === CELL_TYPES.SPARK) l = 8 + Math.floor(random() * 12);
      else if (type === CELL_TYPES.SMOKE) l = 32 + Math.floor(random() * 28);

      const jx = baseVx + (random() - 0.5) * 2.0;
      const jy = baseVy + (random() - 0.5) * 2.0;

      this.set(gx, gy, type, l, jx, jy);
    }
  }

  spawnCircle(worldPhysX, worldPhysY, radiusWorld, type, count = 15, baseVx = 0, baseVy = 0) {
    const cx = Math.max(0, Math.min(319, Math.floor(worldPhysX / 3)));
    const cy = Math.max(0, Math.min(179, Math.floor(worldPhysY / 3)));
    const r = Math.max(1, Math.floor(radiusWorld / 3));
    this.spawnCircleGrid(cx, cy, r, type, count, baseVx, baseVy);
  }

  coupleMatterBodies(matterBodies, onFluidForces = null) {
    this.syncMatterBodies(matterBodies, onFluidForces);
  }

  // 4.1 Exact Part OBB / Circle / Polygon Solid Mask & Fluid/Thermal Tally (Matter.js -> 320x180 CA Grid)
  syncMatterBodies(matterBodies, onFluidForces = null) {
    this.solidMask.fill(0);
    this.bodyIndexMask.fill(-1);

    if (!matterBodies || matterBodies.length === 0) return;

    for (let b = 0; b < matterBodies.length; b++) {
      const body = matterBodies[b];
      if (!body) continue;

      const solidVal = body.isStatic ? 1 : 2;
      const subParts = body.parts && body.parts.length > 1 ? body.parts.slice(1) : [body];

      let submergedWater = 0;
      let submergedLava = 0;
      let submergedOil = 0;
      let fireContacts = 0;
      let iceContacts = 0;

      for (let p = 0; p < subParts.length; p++) {
        const part = subParts[p];
        const bounds = part.bounds;
        const xMin = Math.max(0, Math.floor(bounds.min.x / 3));
        const xMax = Math.min(319, Math.ceil(bounds.max.x / 3));
        const yMin = Math.max(0, Math.floor(bounds.min.y / 3));
        const yMax = Math.min(179, Math.ceil(bounds.max.y / 3));

        const bx = part.position.x;
        const by = part.position.y;
        const isCircle = Boolean(part.circleRadius && part.circleRadius > 0);
        const radiusSq = isCircle ? part.circleRadius * part.circleRadius : 0;
        const verts = part.vertices;
        const isRect = !isCircle && verts && verts.length === 4;

        let cosNeg = 1;
        let sinNeg = 0;
        let halfW = (bounds.max.x - bounds.min.x) * 0.5;
        let halfH = (bounds.max.y - bounds.min.y) * 0.5;

        if (isRect) {
          const theta = body.angle || 0;
          cosNeg = Math.cos(-theta);
          sinNeg = Math.sin(-theta);
          let maxLx = 0;
          let maxLy = 0;
          for (let v = 0; v < 4; v++) {
            const vx = verts[v].x - bx;
            const vy = verts[v].y - by;
            const lx = Math.abs(vx * cosNeg - vy * sinNeg);
            const ly = Math.abs(vx * sinNeg + vy * cosNeg);
            if (lx > maxLx) maxLx = lx;
            if (ly > maxLy) maxLy = ly;
          }
          halfW = maxLx;
          halfH = maxLy;
        }

        for (let yca = yMin; yca <= yMax; yca++) {
          const yw = yca * 3 + 1.5;
          const rowOffset = yca * 320;
          for (let xca = xMin; xca <= xMax; xca++) {
            const xw = xca * 3 + 1.5;
            let hit = false;

            if (isCircle) {
              const dx = xw - bx;
              const dy = yw - by;
              hit = dx * dx + dy * dy <= radiusSq;
            } else if (isRect || !verts || verts.length < 3) {
              const dx = xw - bx;
              const dy = yw - by;
              const localX = dx * cosNeg - dy * sinNeg;
              const localY = dx * sinNeg + dy * cosNeg;
              hit = Math.abs(localX) <= halfW && Math.abs(localY) <= halfH;
            } else {
              // Convex/general polygon (e.g., triangular ceiling spikes)
              for (let i = 0, j = verts.length - 1; i < verts.length; j = i++) {
                const xi = verts[i].x;
                const yi = verts[i].y;
                const xj = verts[j].x;
                const yj = verts[j].y;
                if (((yi > yw) !== (yj > yw)) && (xw < ((xj - xi) * (yw - yi)) / (yj - yi) + xi)) {
                  hit = !hit;
                }
              }
            }

            if (hit) {
              const idx = rowOffset + xca;
              if (solidVal === 2) {
                const existingCell = this.cells[idx];
                if (existingCell === CELL_TYPES.WATER) submergedWater++;
                else if (existingCell === CELL_TYPES.LAVA) {
                  submergedLava++;
                  fireContacts += 2;
                } else if (existingCell === CELL_TYPES.OIL) submergedOil++;
                else if (existingCell === CELL_TYPES.FIRE) fireContacts++;
                else if (existingCell === CELL_TYPES.ICE) iceContacts++;
              }
              this.solidMask[idx] = solidVal;
              this.bodyIndexMask[idx] = b;
            }
          }
        }
      }

      if (
        solidVal === 2 &&
        onFluidForces &&
        (submergedWater + submergedLava + submergedOil + fireContacts + iceContacts > 0)
      ) {
        onFluidForces(b, {
          submergedWater,
          submergedLava,
          submergedOil,
          fireContacts,
          iceContacts
        });
      }
    }
  }

  // 4.2 Main Simulation Step Loop
  step(matterBodies, onAcidContact = null, onGoldWeight = null, onFluidForces = null) {
    this.frameCount = (this.frameCount + 1) & 0xFFFF;
    if (this.frameCount === 0) {
      this.stepStamp.fill(0);
      this.frameCount = 1;
    }
    const stamp = this.frameCount;

    // Fast idle path: skip OBB masking and 57,600-cell scan when grid & emitters are empty
    if (!this.hasParticles && this.activeEmitters.length === 0) {
      return;
    }

    this.syncMatterBodies(matterBodies, onFluidForces);

    // 1. Process Active Emitters (e.g. Severed Stump Blood)
    for (let e = 0; e < this.activeEmitters.length; e++) {
      const em = this.activeEmitters[e];
      if (em.isAlive && !em.isAlive()) {
        em.framesRemaining = 0;
        continue;
      }
      if (em.framesRemaining > 0) {
        em.framesRemaining--;
        let emX = em.x;
        let emY = em.y;
        if (em.getPosition) {
          const pos = em.getPosition();
          emX = pos.x;
          emY = pos.y;
        }

        const cx = Math.max(0, Math.min(319, Math.floor(emX / 3)));
        const cy = Math.max(0, Math.min(179, Math.floor(emY / 3)));

        let defaultLife = 0;
        if (em.type === CELL_TYPES.FIRE) defaultLife = 16 + Math.floor(random() * 24);
        else if (em.type === CELL_TYPES.SPARK) defaultLife = 8 + Math.floor(random() * 12);
        else if (em.type === CELL_TYPES.SMOKE) defaultLife = 32 + Math.floor(random() * 28);

        for (let k = 0; k < em.countPerFrame; k++) {
          const gx = Math.max(0, Math.min(319, cx + Math.floor((random() - 0.5) * em.spread)));
          const gy = Math.max(0, Math.min(179, cy + Math.floor((random() - 0.5) * em.spread)));
          const jx = em.vx + (random() - 0.5) * 3.5;
          const jy = em.vy + (random() - 0.5) * 3.5;
          this.set(gx, gy, em.type, defaultLife, jx, jy);
        }
      }
    }
    this.activeEmitters = this.activeEmitters.filter((em) => em.framesRemaining > 0);

    // 2. Traversal Loop (Full bounds y=179..0, alternating scan x=0..319 with per-frame stepStamp)
    const leftToRight = (stamp & 1) === 0;
    const startX = leftToRight ? 0 : 319;
    const endX = leftToRight ? 320 : -1;
    const stepX = leftToRight ? 1 : -1;

    let sawActiveCell = this.activeEmitters.length > 0;
    for (let y = 179; y >= 0; y--) {
      const rowOffset = y * 320;
      for (let x = startX; x !== endX; x += stepX) {
        const idx = rowOffset + x;
        if (this.stepStamp[idx] === stamp) continue;

        const cell = this.cells[idx];
        if (cell === CELL_TYPES.EMPTY || cell === CELL_TYPES.WALL) continue;
        sawActiveCell = true;
        this.stepStamp[idx] = stamp;

        // 3. Zero velocity on FIRE/SPARK/SMOKE so they use cellular rules and expire normally
        if (cell === CELL_TYPES.FIRE || cell === CELL_TYPES.SPARK || cell === CELL_TYPES.SMOKE) {
          this.vx[idx] = 0;
          this.vy[idx] = 0;
        } else if (Math.abs(this.vx[idx]) > 0.2 || Math.abs(this.vy[idx]) > 0.2) {
          this.updateBallisticCell(x, y, idx, cell, onAcidContact);
          continue;
        }

        // 4. Cellular Rules
        switch (cell) {
          case CELL_TYPES.BLOOD:
            this.updateBlood(x, y, idx);
            break;
          case CELL_TYPES.FIRE:
            this.updateFire(x, y, idx);
            break;
          case CELL_TYPES.ACID:
            this.updateAcid(x, y, idx, onAcidContact, stamp);
            break;
          case CELL_TYPES.ASH:
            this.updateAsh(x, y, idx);
            break;
          case CELL_TYPES.GOLD:
            this.updateGold(x, y, idx, onGoldWeight);
            break;
          case CELL_TYPES.SPARK:
            this.updateSpark(x, y, idx, stamp);
            break;
          case CELL_TYPES.WATER:
            this.updateWater(x, y, idx, stamp);
            break;
          case CELL_TYPES.LAVA:
            this.updateLava(x, y, idx, stamp);
            break;
          case CELL_TYPES.OIL:
            this.updateOil(x, y, idx);
            break;
          case CELL_TYPES.ICE:
            this.updateIce(x, y, idx, stamp);
            break;
          case CELL_TYPES.SMOKE:
            this.updateSmoke(x, y, idx);
            break;
          case CELL_TYPES.SAND:
            this.updateSand(x, y, idx);
            break;
        }
      }
    }

    if (!sawActiveCell && this.activeEmitters.length === 0) {
      this.hasParticles = false;
    }
  }

  updateBallisticCell(x, y, idx, cell, onAcidContact) {
    this.vy[idx] += 0.25; // Gravity
    this.vx[idx] *= 0.96; // Air drag

    let currX = x;
    let currY = y;
    let currIdx = idx;
    let hit = false;

    // Sub-step tracing up to 3 increments
    const subSteps = 3;
    const stepX = this.vx[idx] / subSteps;
    const stepY = this.vy[idx] / subSteps;

    for (let s = 0; s < subSteps; s++) {
      const nextX = Math.round(currX + stepX);
      const nextY = Math.round(currY + stepY);
      if (nextX < 0 || nextX >= 320 || nextY < 0 || nextY >= 180) {
        hit = true;
        break;
      }

      const nextIdx = nextY * 320 + nextX;
      const targetCell = this.cells[nextIdx];
      const isPassableGas = targetCell === CELL_TYPES.SMOKE || targetCell === CELL_TYPES.FIRE;
      if (this.solidMask[nextIdx] > 0 || (targetCell !== CELL_TYPES.EMPTY && !isPassableGas && nextIdx !== currIdx)) {
        hit = true;
        // Impact Handling (only stamp permanent stains onto static chamber walls)
        if (cell === CELL_TYPES.BLOOD && this.solidMask[nextIdx] === 1) {
          this.stainMask[nextIdx] = 1;
          this.hasStains = true;
          this.lastRenderedEmpty = false;
        } else if (cell === CELL_TYPES.ACID && this.solidMask[nextIdx] === 2 && onAcidContact) {
          const bodyIdx = this.bodyIndexMask[nextIdx];
          if (bodyIdx >= 0) onAcidContact(bodyIdx);
        }
        break;
      }

      // Move into next cell
      this.swap(currIdx, nextIdx);
      currX = nextX;
      currY = nextY;
      currIdx = nextIdx;
    }

    if (hit) {
      this.vx[currIdx] = 0;
      this.vy[currIdx] = 0;
    }
  }

  updateBlood(x, y, idx) {
    const dir = random() > 0.5 ? 1 : -1;

    if (y < 179) {
      // 1. Direct fall
      const below = idx + 320;
      if (this.cells[below] === CELL_TYPES.EMPTY && this.solidMask[below] === 0) {
        this.swap(idx, below);
        return;
      }

      // 2. Diagonal down (bounds-safe)
      if (x + dir >= 0 && x + dir < 320) {
        const d1 = below + dir;
        if (this.cells[d1] === CELL_TYPES.EMPTY && this.solidMask[d1] === 0) {
          this.swap(idx, d1);
          return;
        }
      }
      if (x - dir >= 0 && x - dir < 320) {
        const d2 = below - dir;
        if (this.cells[d2] === CELL_TYPES.EMPTY && this.solidMask[d2] === 0) {
          this.swap(idx, d2);
          return;
        }
      }
    }

    // 3. Lateral surface flow & pooling (±1 and ±2 without wall tunneling, bounds-safe)
    const canDir1 = x + dir >= 0 && x + dir < 320;
    const canDir2 = x - dir >= 0 && x - dir < 320;
    const side1 = canDir1 ? idx + dir : -1;
    const side2 = canDir2 ? idx - dir : -1;
    const farX = x + dir * 2;
    const sideFar = farX >= 0 && farX < 320 ? idx + dir * 2 : -1;

    const s1Open = side1 !== -1 && this.cells[side1] === CELL_TYPES.EMPTY && this.solidMask[side1] === 0;
    const s2Open = side2 !== -1 && this.cells[side2] === CELL_TYPES.EMPTY && this.solidMask[side2] === 0;
    const sFarOpen = sideFar !== -1 && s1Open && this.cells[sideFar] === CELL_TYPES.EMPTY && this.solidMask[sideFar] === 0;

    if (sFarOpen && random() < 0.6) {
      this.swap(idx, sideFar);
    } else if (s1Open) {
      this.swap(idx, side1);
    } else if (s2Open) {
      this.swap(idx, side2);
    }
  }

  updateFire(x, y, idx) {
    if (this.life[idx] <= 1) {
      this.cells[idx] = random() < 0.12 ? CELL_TYPES.ASH : CELL_TYPES.EMPTY;
      this.life[idx] = 0;
      this.vx[idx] = 0;
      this.vy[idx] = 0;
      return;
    }
    this.life[idx]--;

    // Scorch static chamber walls in bounds-safe cardinal contacts
    const markScorch = (nIdx) => {
      if (this.solidMask[nIdx] === 1 && random() < 0.1) {
        this.stainMask[nIdx] = 1;
        this.hasStains = true;
        this.lastRenderedEmpty = false;
      }
    };
    if (x > 0) markScorch(idx - 1);
    if (x < 319) markScorch(idx + 1);
    if (y > 0) markScorch(idx - 320);
    if (y < 179) markScorch(idx + 320);

    // Upward drift (bounds-safe)
    if (y > 0) {
      const jx = Math.floor(random() * 3) - 1;
      const nx = x + jx;
      if (nx >= 0 && nx < 320) {
        const up = idx - 320 + jx;
        if (this.cells[up] === CELL_TYPES.EMPTY && this.solidMask[up] === 0) {
          this.swap(idx, up);
        }
      }
    }
  }

  updateAcid(x, y, idx, onAcidContact, stamp = this.frameCount) {
    // Check in-bounds neighbors (WATER neutralization & solid/ragdoll dissolution)
    let reacted = false;
    const checkNeighbor = (nIdx) => {
      if (reacted) return;
      if (this.cells[nIdx] === CELL_TYPES.WATER) {
        this.cells[idx] = CELL_TYPES.SMOKE;
        this.life[idx] = 24;
        this.vx[idx] = 0;
        this.vy[idx] = 0;
        if (random() < 0.35) {
          this.cells[nIdx] = CELL_TYPES.SMOKE;
          this.life[nIdx] = 18;
          this.stepStamp[nIdx] = stamp;
        }
        reacted = true;
        return;
      }
      if (this.solidMask[nIdx] > 0 || this.cells[nIdx] === CELL_TYPES.WALL) {
        if (random() < 0.18) {
          this.cells[idx] = CELL_TYPES.SPARK;
          this.life[idx] = 12;
          this.vx[idx] = 0;
          this.vy[idx] = 0;
          if (this.solidMask[nIdx] === 2 && onAcidContact) {
            const bodyIdx = this.bodyIndexMask[nIdx];
            if (bodyIdx >= 0) onAcidContact(bodyIdx);
          }
          reacted = true;
        }
      }
    };

    if (y < 179) checkNeighbor(idx + 320);
    if (x > 0) checkNeighbor(idx - 1);
    if (x < 319) checkNeighbor(idx + 1);
    if (y > 0) checkNeighbor(idx - 320);
    if (reacted) return;

    const dir = random() > 0.5 ? 1 : -1;
    if (y < 179) {
      const below = idx + 320;
      if (this.cells[below] === CELL_TYPES.EMPTY && this.solidMask[below] === 0) {
        this.swap(idx, below);
        return;
      }
      if (x + dir >= 0 && x + dir < 320 && this.cells[below + dir] === CELL_TYPES.EMPTY && this.solidMask[below + dir] === 0) {
        this.swap(idx, below + dir);
        return;
      }
      if (x - dir >= 0 && x - dir < 320 && this.cells[below - dir] === CELL_TYPES.EMPTY && this.solidMask[below - dir] === 0) {
        this.swap(idx, below - dir);
        return;
      }
    }

    if (x + dir >= 0 && x + dir < 320 && this.cells[idx + dir] === CELL_TYPES.EMPTY && this.solidMask[idx + dir] === 0) {
      this.swap(idx, idx + dir);
    } else if (x - dir >= 0 && x - dir < 320 && this.cells[idx - dir] === CELL_TYPES.EMPTY && this.solidMask[idx - dir] === 0) {
      this.swap(idx, idx - dir);
    }
  }

  updateAsh(x, y, idx) {
    if ((this.frameCount & 1) !== 0) return; // Falls at half rate
    if (y >= 179) return;

    const below = idx + 320;
    if (this.cells[below] === CELL_TYPES.EMPTY && this.solidMask[below] === 0) {
      this.swap(idx, below);
      return;
    }

    const dir = random() > 0.5 ? 1 : -1;
    if (x + dir >= 0 && x + dir < 320) {
      const d1 = below + dir;
      if (this.cells[d1] === CELL_TYPES.EMPTY && this.solidMask[d1] === 0) {
        this.swap(idx, d1);
      }
    }
  }

  updateGold(x, y, idx, onGoldWeight) {
    if (y >= 179) return;

    // Check if resting on dynamic ragdoll body to apply real physical weight
    const below = idx + 320;
    if (this.solidMask[below] === 2 && onGoldWeight) {
      const bodyIdx = this.bodyIndexMask[below];
      if (bodyIdx >= 0) onGoldWeight(bodyIdx, 0.00045);
    }

    // High density sand physics: displaces BLOOD, ASH, WATER, OIL, SMOKE
    const targetCell = this.cells[below];
    if (
      this.solidMask[below] === 0 &&
      (targetCell === CELL_TYPES.EMPTY || targetCell === CELL_TYPES.BLOOD || targetCell === CELL_TYPES.ASH || targetCell === CELL_TYPES.WATER || targetCell === CELL_TYPES.OIL || targetCell === CELL_TYPES.SMOKE)
    ) {
      this.swap(idx, below);
      return;
    }

    const dir = random() > 0.5 ? 1 : -1;
    if (x + dir >= 0 && x + dir < 320) {
      const d1 = below + dir;
      const t1 = this.cells[d1];
      if (this.solidMask[d1] === 0 && (t1 === CELL_TYPES.EMPTY || t1 === CELL_TYPES.BLOOD || t1 === CELL_TYPES.ASH || t1 === CELL_TYPES.WATER || t1 === CELL_TYPES.OIL || t1 === CELL_TYPES.SMOKE)) {
        this.swap(idx, d1);
        return;
      }
    }
    if (x - dir >= 0 && x - dir < 320) {
      const d2 = below - dir;
      const t2 = this.cells[d2];
      if (this.solidMask[d2] === 0 && (t2 === CELL_TYPES.EMPTY || t2 === CELL_TYPES.BLOOD || t2 === CELL_TYPES.ASH || t2 === CELL_TYPES.WATER || t2 === CELL_TYPES.OIL || t2 === CELL_TYPES.SMOKE)) {
        this.swap(idx, d2);
      }
    }
  }

  updateSpark(x, y, idx, stamp = this.frameCount) {
    if (this.life[idx] <= 1) {
      this.cells[idx] = CELL_TYPES.EMPTY;
      this.life[idx] = 0;
      this.vx[idx] = 0;
      this.vy[idx] = 0;
      return;
    }
    this.life[idx]--;

    // Hot sparks ignite adjacent OIL into persistent FIRE
    const igniteOil = (nIdx) => {
      if (this.cells[nIdx] === CELL_TYPES.OIL) {
        this.cells[nIdx] = CELL_TYPES.FIRE;
        this.life[nIdx] = 85;
        this.stepStamp[nIdx] = stamp;
        this.cells[idx] = CELL_TYPES.FIRE;
        this.life[idx] = 35;
        return true;
      }
      return false;
    };
    if (y < 179 && igniteOil(idx + 320)) return;
    if (x > 0 && igniteOil(idx - 1)) return;
    if (x < 319 && igniteOil(idx + 1)) return;
    if (y > 0 && igniteOil(idx - 320)) return;

    const jx = Math.floor(random() * 3) - 1;
    const jy = Math.floor(random() * 2) - 1;
    const nx = x + jx;
    const ny = y + jy;
    if (nx >= 0 && nx < 320 && ny >= 0 && ny < 180) {
      const target = ny * 320 + nx;
      if (this.cells[target] === CELL_TYPES.EMPTY && this.solidMask[target] === 0) {
        this.swap(idx, target);
      }
    }
  }

  updateWater(x, y, idx, stamp = this.frameCount) {
    // 1. Extinguish fire, cool lava into solid rock & neutralize acid (bounds-safe cardinal checks)
    let reacted = false;
    const reactThermal = (nIdx) => {
      if (reacted) return;
      if (this.cells[nIdx] === CELL_TYPES.FIRE) {
        this.cells[nIdx] = CELL_TYPES.SMOKE;
        this.life[nIdx] = 20;
        this.stepStamp[nIdx] = stamp;
        this.cells[idx] = CELL_TYPES.EMPTY;
        this.vx[idx] = 0;
        this.vy[idx] = 0;
        reacted = true;
      } else if (this.cells[nIdx] === CELL_TYPES.LAVA) {
        this.cells[nIdx] = CELL_TYPES.WALL;
        this.cells[idx] = CELL_TYPES.SMOKE;
        this.life[idx] = 30;
        this.vx[idx] = 0;
        this.vy[idx] = 0;
        reacted = true;
      } else if (this.cells[nIdx] === CELL_TYPES.ACID) {
        this.cells[nIdx] = CELL_TYPES.SMOKE;
        this.life[nIdx] = 24;
        this.vx[nIdx] = 0;
        this.vy[nIdx] = 0;
        this.stepStamp[nIdx] = stamp;
        if (random() < 0.35) {
          this.cells[idx] = CELL_TYPES.SMOKE;
          this.life[idx] = 18;
        }
        reacted = true;
      }
    };
    if (y < 179) reactThermal(idx + 320);
    if (x > 0) reactThermal(idx - 1);
    if (x < 319) reactThermal(idx + 1);
    if (y > 0) reactThermal(idx - 320);
    if (reacted) return;

    const dir = random() > 0.5 ? 1 : -1;

    if (y < 179) {
      // 2. Fall directly down (water sinks below oil, empty, smoke)
      const below = idx + 320;
      if (this.solidMask[below] === 0) {
        const bCell = this.cells[below];
        if (bCell === CELL_TYPES.EMPTY || bCell === CELL_TYPES.SMOKE || bCell === CELL_TYPES.OIL) {
          this.swap(idx, below);
          return;
        }
      }

      // 3. Diagonal fall (bounds-safe)
      if (x + dir >= 0 && x + dir < 320) {
        const d1 = below + dir;
        if (this.solidMask[d1] === 0 && (this.cells[d1] === CELL_TYPES.EMPTY || this.cells[d1] === CELL_TYPES.SMOKE)) {
          this.swap(idx, d1);
          return;
        }
      }
      if (x - dir >= 0 && x - dir < 320) {
        const d2 = below - dir;
        if (this.solidMask[d2] === 0 && (this.cells[d2] === CELL_TYPES.EMPTY || this.cells[d2] === CELL_TYPES.SMOKE)) {
          this.swap(idx, d2);
          return;
        }
      }
    }

    // 4. Fast lateral surface flow without tunneling through 1-cell barriers (bounds-safe)
    const s1 = x + dir >= 0 && x + dir < 320 ? idx + dir : -1;
    const s2 = x - dir >= 0 && x - dir < 320 ? idx - dir : -1;
    const farX = x + dir * 2;
    const sFar = farX >= 0 && farX < 320 ? idx + dir * 2 : -1;

    const s1Open = s1 !== -1 && this.solidMask[s1] === 0 && (this.cells[s1] === CELL_TYPES.EMPTY || this.cells[s1] === CELL_TYPES.SMOKE);
    const s2Open = s2 !== -1 && this.solidMask[s2] === 0 && (this.cells[s2] === CELL_TYPES.EMPTY || this.cells[s2] === CELL_TYPES.SMOKE);
    const sFarOpen = sFar !== -1 && s1Open && this.solidMask[sFar] === 0 && (this.cells[sFar] === CELL_TYPES.EMPTY || this.cells[sFar] === CELL_TYPES.SMOKE);

    if (sFarOpen && random() < 0.7) {
      this.swap(idx, sFar);
    } else if (s1Open) {
      this.swap(idx, s1);
    } else if (s2Open) {
      this.swap(idx, s2);
    }
  }

  updateLava(x, y, idx, stamp = this.frameCount) {
    // 1. Melt ice, ignite oil, cool on contact with water
    const reactLava = (nIdx) => {
      if (this.cells[nIdx] === CELL_TYPES.ICE) {
        this.cells[nIdx] = CELL_TYPES.WATER;
        this.stepStamp[nIdx] = stamp;
      } else if (this.cells[nIdx] === CELL_TYPES.OIL) {
        this.cells[nIdx] = CELL_TYPES.FIRE;
        this.life[nIdx] = 60;
        this.stepStamp[nIdx] = stamp;
      } else if (this.cells[nIdx] === CELL_TYPES.WATER) {
        this.cells[idx] = CELL_TYPES.WALL;
        this.cells[nIdx] = CELL_TYPES.SMOKE;
        this.life[nIdx] = 30;
        this.stepStamp[nIdx] = stamp;
      }
    };
    if (y < 179) reactLava(idx + 320);
    if (x > 0) reactLava(idx - 1);
    if (x < 319) reactLava(idx + 1);
    if (y > 0) reactLava(idx - 320);

    // 2. Slow viscous downward fall
    if (random() < 0.25) return;

    const dir = random() > 0.5 ? 1 : -1;

    if (y < 179) {
      const below = idx + 320;
      if (this.solidMask[below] === 0 && (this.cells[below] === CELL_TYPES.EMPTY || this.cells[below] === CELL_TYPES.SMOKE)) {
        this.swap(idx, below);
        return;
      }
      if (x + dir >= 0 && x + dir < 320) {
        const d1 = below + dir;
        if (this.solidMask[d1] === 0 && (this.cells[d1] === CELL_TYPES.EMPTY || this.cells[d1] === CELL_TYPES.SMOKE)) {
          this.swap(idx, d1);
          return;
        }
      }
    }

    // 4. Slow lateral spread (bounds-safe)
    if (random() < 0.3 && x + dir >= 0 && x + dir < 320) {
      const s1 = idx + dir;
      if (this.solidMask[s1] === 0 && (this.cells[s1] === CELL_TYPES.EMPTY || this.cells[s1] === CELL_TYPES.SMOKE)) {
        this.swap(idx, s1);
      }
    }
  }

  updateOil(x, y, idx) {
    // 1. Explosive combustibility: check bounds-safe neighbors for fire, lava, spark
    const isIgnition = (nIdx) => {
      const c = this.cells[nIdx];
      return c === CELL_TYPES.FIRE || c === CELL_TYPES.LAVA || c === CELL_TYPES.SPARK;
    };
    if (
      (y < 179 && isIgnition(idx + 320)) ||
      (x > 0 && isIgnition(idx - 1)) ||
      (x < 319 && isIgnition(idx + 1)) ||
      (y > 0 && isIgnition(idx - 320))
    ) {
      this.cells[idx] = CELL_TYPES.FIRE;
      this.life[idx] = 80;
      this.vx[idx] = 0;
      this.vy[idx] = 0;
      return;
    }

    // 2. Falls through empty space or smoke
    if (y < 179) {
      const below = idx + 320;
      if (this.solidMask[below] === 0) {
        const bCell = this.cells[below];
        if (bCell === CELL_TYPES.EMPTY || bCell === CELL_TYPES.SMOKE) {
          this.swap(idx, below);
          return;
        }
      }
    }

    // 3. Oil floats on water / spreads laterally (bounds-safe)
    const dir = random() > 0.5 ? 1 : -1;
    if (x + dir >= 0 && x + dir < 320) {
      const s1 = idx + dir;
      if (this.solidMask[s1] === 0 && (this.cells[s1] === CELL_TYPES.EMPTY || this.cells[s1] === CELL_TYPES.SMOKE)) {
        this.swap(idx, s1);
        return;
      }
    }
    if (x - dir >= 0 && x - dir < 320) {
      const s2 = idx - dir;
      if (this.solidMask[s2] === 0 && (this.cells[s2] === CELL_TYPES.EMPTY || this.cells[s2] === CELL_TYPES.SMOKE)) {
        this.swap(idx, s2);
      }
    }
  }

  updateIce(x, y, idx, stamp = this.frameCount) {
    let iceCount = 0;
    let melted = false;

    const inspectNeighbor = (nIdx) => {
      if (melted) return;
      const c = this.cells[nIdx];
      if (c === CELL_TYPES.FIRE || c === CELL_TYPES.LAVA || c === CELL_TYPES.SPARK) {
        if (random() < 0.2) {
          this.cells[idx] = CELL_TYPES.WATER;
          melted = true;
        }
      } else if (c === CELL_TYPES.ICE) {
        iceCount++;
      }
    };

    if (y < 179) inspectNeighbor(idx + 320);
    if (x > 0) inspectNeighbor(idx - 1);
    if (x < 319) inspectNeighbor(idx + 1);
    if (y > 0) inspectNeighbor(idx - 320);
    if (melted) return;

    // Cryogenic nucleation: dense ICE clusters freeze adjacent WATER cells
    if (iceCount >= 2 && random() < 0.04) {
      const freezeIfWater = (nIdx) => {
        if (this.cells[nIdx] === CELL_TYPES.WATER) {
          this.cells[nIdx] = CELL_TYPES.ICE;
          this.stepStamp[nIdx] = stamp;
          return true;
        }
        return false;
      };
      if (y < 179 && freezeIfWater(idx + 320)) return;
      if (x > 0 && freezeIfWater(idx - 1)) return;
      if (x < 319 && freezeIfWater(idx + 1)) return;
      if (y > 0 && freezeIfWater(idx - 320)) return;
    }
  }

  updateSmoke(x, y, idx) {
    // 1. Life check (dispersion over time)
    if (this.life[idx] <= 1) {
      if (random() < 0.15) {
        this.cells[idx] = CELL_TYPES.EMPTY;
        this.life[idx] = 0;
        return;
      }
    } else {
      this.life[idx]--;
    }

    const dir = random() > 0.5 ? 1 : -1;

    if (y > 0) {
      // 2. Rise upward (negative gravity)
      const above = idx - 320;
      if (this.solidMask[above] === 0 && this.cells[above] === CELL_TYPES.EMPTY) {
        this.swap(idx, above);
        return;
      }

      // 3. Diagonal upward drift (bounds-safe)
      if (x + dir >= 0 && x + dir < 320) {
        const d1 = above + dir;
        if (this.solidMask[d1] === 0 && this.cells[d1] === CELL_TYPES.EMPTY) {
          this.swap(idx, d1);
          return;
        }
      }
    }

    // 4. Horizontal drift (bounds-safe)
    if (x + dir >= 0 && x + dir < 320) {
      const s1 = idx + dir;
      if (this.solidMask[s1] === 0 && this.cells[s1] === CELL_TYPES.EMPTY && random() < 0.5) {
        this.swap(idx, s1);
      }
    }
  }

  updateSand(x, y, idx) {
    if (y >= 179) return;

    // 1. Direct fall (sinks through fluids: water, oil, smoke)
    const below = idx + 320;
    if (this.solidMask[below] === 0) {
      const bCell = this.cells[below];
      if (bCell === CELL_TYPES.EMPTY || bCell === CELL_TYPES.WATER || bCell === CELL_TYPES.OIL || bCell === CELL_TYPES.SMOKE) {
        this.swap(idx, below);
        return;
      }
    }

    // 2. Diagonal cascade (bounds-safe)
    const dir = random() > 0.5 ? 1 : -1;
    if (x + dir >= 0 && x + dir < 320) {
      const d1 = below + dir;
      if (this.solidMask[d1] === 0) {
        const t1 = this.cells[d1];
        if (t1 === CELL_TYPES.EMPTY || t1 === CELL_TYPES.WATER || t1 === CELL_TYPES.OIL || t1 === CELL_TYPES.SMOKE) {
          this.swap(idx, d1);
          return;
        }
      }
    }
    if (x - dir >= 0 && x - dir < 320) {
      const d2 = below - dir;
      if (this.solidMask[d2] === 0) {
        const t2 = this.cells[d2];
        if (t2 === CELL_TYPES.EMPTY || t2 === CELL_TYPES.WATER || t2 === CELL_TYPES.OIL || t2 === CELL_TYPES.SMOKE) {
          this.swap(idx, d2);
        }
      }
    }
  }

  swap(i1, i2) {
    const c1 = this.cells[i1];
    const l1 = this.life[i1];
    const s1 = this.shade[i1];
    const vx1 = this.vx[i1];
    const vy1 = this.vy[i1];
    const st1 = this.stepStamp[i1];

    this.cells[i1] = this.cells[i2];
    this.life[i1] = this.life[i2];
    this.shade[i1] = this.shade[i2];
    this.vx[i1] = this.vx[i2];
    this.vy[i1] = this.vy[i2];
    this.stepStamp[i1] = this.stepStamp[i2];

    this.cells[i2] = c1;
    this.life[i2] = l1;
    this.shade[i2] = s1;
    this.vx[i2] = vx1;
    this.vy[i2] = vy1;
    this.stepStamp[i2] = st1;
  }

  // 4.2 Pixel Buffer Rendering (Zero-GC Uint32Array Little-Endian Hex)
  renderToImageData(ctx) {
    if (!this.hasParticles && !this.hasStains) {
      if (this.lastRenderedEmpty && this.imageData) {
        return;
      }
      if (!this.imageData) {
        this.imageData = ctx.createImageData(this.width, this.height);
        this.pixelBuffer = new Uint32Array(this.imageData.data.buffer);
      } else {
        this.pixelBuffer.fill(0);
      }
      ctx.putImageData(this.imageData, 0, 0);
      this.lastRenderedEmpty = true;
      return;
    }

    if (!this.imageData) {
      this.imageData = ctx.createImageData(this.width, this.height);
      this.pixelBuffer = new Uint32Array(this.imageData.data.buffer);
    }

    const buf = this.pixelBuffer;
    const total = this.totalCells;

    for (let i = 0; i < total; i++) {
      const type = this.cells[i];
      if (type === CELL_TYPES.EMPTY) {
        buf[i] = this.stainMask[i] ? 0xFF140866 : 0x00000000; // Blood stain on background
      } else {
        const colors = CELL_COLORS[type];
        if (Array.isArray(colors)) {
          const shadeIdx = this.shade[i] & 3;
          buf[i] = colors[shadeIdx];
        } else {
          buf[i] = colors;
        }
      }
    }

    this.lastRenderedEmpty = false;
    ctx.putImageData(this.imageData, 0, 0);
  }

  render(ctx) {
    this.renderToImageData(ctx);
  }

  update(matterBodies, onAcidContact, onGoldWeight, onFluidForces = null) {
    this.step(matterBodies, onAcidContact, onGoldWeight, onFluidForces);
  }
}

// Alias for backwards compatibility
export const CellularGrid = CellularAutomataEngine;
