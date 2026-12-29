// physics.js — stone motion: friction, curl, sweeping effect, collisions,
// and removal of stones that leave play. Pure simulation, no rendering.

import { PHYSICS, RINK, STONE_RADIUS } from "./config.js";

export function launchStone(stone, angle, speed, spin) {
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin; // -1 (curls up) .. +1 (curls down), 0 = straight
  stone.moving = true;
  stone.delivered = true;
}

export function stoneSpeed(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function anyMoving(state) {
  return state.stones.some((s) => s.moving);
}

// Advance every moving stone by dt seconds. `sweeping` applies to the stone
// currently being swept (the delivered stone while it is still travelling).
// Returns a list of collision events {a, b, strength} for sound/feedback.
export function stepPhysics(state, dt, sweptStoneId) {
  const events = [];
  const subSteps = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / subSteps;
  for (let i = 0; i < subSteps; i += 1) {
    for (const stone of state.stones) {
      if (!stone.moving) continue;
      applyIceForces(stone, h, stone.id === sweptStoneId);
      stone.x += stone.vx * h;
      stone.y += stone.vy * h;
      stone.angle += stone.spin * h * 1.6;
      if (stoneSpeed(stone) < PHYSICS.stopSpeed) {
        stone.vx = 0;
        stone.vy = 0;
        stone.moving = false;
      }
    }
    resolveCollisions(state, events);
  }
  removeOutOfPlay(state);
  return events;
}

function applyIceForces(stone, h, isSwept) {
  const speed = stoneSpeed(stone);
  if (speed === 0) return;
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;

  // Friction opposes travel; sweeping melts a film of water under the stone.
  const friction = PHYSICS.friction * (isSwept ? PHYSICS.sweepFrictionFactor : 1);
  const slowed = Math.max(0, speed - friction * h);
  stone.vx = ux * slowed;
  stone.vy = uy * slowed;

  // Curl: lateral acceleration perpendicular to travel, in the direction of
  // spin. It bites harder as the stone slows — the late bend curlers play for.
  const curlFactor = Math.min(1, 190 / Math.max(speed, 60));
  const curl =
    PHYSICS.curlStrength * stone.spin * curlFactor * (isSwept ? PHYSICS.sweepCurlFactor : 1);
  stone.vx += -uy * curl * h;
  stone.vy += ux * curl * h;
}

function resolveCollisions(state, events) {
  const stones = state.stones;
  for (let i = 0; i < stones.length; i += 1) {
    for (let j = i + 1; j < stones.length; j += 1) {
      const a = stones[i];
      const b = stones[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = STONE_RADIUS * 2;
      if (dist === 0 || dist >= minDist) continue;

      const nx = dx / dist;
      const ny = dy / dist;
      // Separate overlapping stones evenly.
      const overlap = (minDist - dist) / 2;
      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;

      // Elastic collision between equal masses along the contact normal.
      const relative = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (relative < 0) {
        const impulse = (-(1 + PHYSICS.restitution) * relative) / 2;
        a.vx -= impulse * nx;
        a.vy -= impulse * ny;
        b.vx += impulse * nx;
        b.vy += impulse * ny;
        a.moving = stoneSpeed(a) >= PHYSICS.stopSpeed;
        b.moving = stoneSpeed(b) >= PHYSICS.stopSpeed;
        // A struck stone picks up a whisper of the shooter's rotation.
        b.spin = clamp(b.spin + a.spin * 0.25, -1, 1);
        events.push({ a, b, strength: Math.min(1, Math.abs(relative) / 320) });
      }
    }
  }
}

// Stones that cross the back line, touch the side boards, or fail to cross
// the hog line (once everything stops) are removed from play.
function removeOutOfPlay(state) {
  state.stones = state.stones.filter((stone) => {
    if (!stone.delivered) return true;
    if (stone.x - STONE_RADIUS > RINK.backLineX) return false;
    if (stone.y - STONE_RADIUS < RINK.sheetTop || stone.y + STONE_RADIUS > RINK.sheetBottom) {
      return false;
    }
    if (stone.x + STONE_RADIUS < RINK.sheetLeft) return false;
    return true;
  });
}

// After a delivery settles, a stone that never crossed the hog line and did
// not touch another stone is a "hogged" stone and comes off. We approximate:
// if the delivered stone stopped short of the hog line, remove it.
export function removeHoggedStone(state, deliveredStone) {
  if (!deliveredStone || !state.stones.includes(deliveredStone)) return false;
  if (deliveredStone.x + STONE_RADIUS < RINK.hogLineX) {
    state.stones = state.stones.filter((s) => s !== deliveredStone);
    return true;
  }
  return false;
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
