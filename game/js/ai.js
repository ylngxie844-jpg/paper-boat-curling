// ai.js — the rival skip. It reads the house, considers draws, guards and
// take-outs, and picks the shot whose simulated outcome scores best.
// Human-like error is added after planning so the rival is beatable.

import { PHYSICS, RINK } from "./config.js";
import { distanceToButton, isGuard, isInHouse, otherTeam, scoreEnd } from "./state.js";
import { launchStone, stepPhysics, anyMoving } from "./physics.js";

// Simulate one candidate delivery on a cloned stone set and grade the result
// from `team`'s point of view. Higher is better.
function simulateShot(state, team, angle, speed, spin) {
  const clone = {
    stones: state.stones.map((s) => ({ ...s, moving: false, vx: 0, vy: 0 })),
  };
  const shooter = {
    id: -1,
    team,
    x: RINK.hackX,
    y: RINK.centreY,
    vx: 0,
    vy: 0,
    spin: 0,
    angle: 0,
    moving: false,
    delivered: false,
    sweeping: false,
  };
  clone.stones.push(shooter);
  launchStone(shooter, angle, speed, spin);
  let guard = 0;
  while (anyMoving(clone) && guard < 60 * 20) {
    stepPhysics(clone, 1 / 60, null);
    guard += 1;
  }
  return gradePosition(clone, team, shooter);
}

function gradePosition(clone, team, shooter) {
  const result = scoreEnd(clone);
  let grade = 0;
  if (result.team === team) grade += 100 + result.points * 45;
  if (result.team === otherTeam(team)) grade -= 100 + result.points * 45;
  // Reward a shooter that finishes in the house near the button.
  if (clone.stones.includes(shooter) && isInHouse(shooter)) {
    grade += Math.max(0, 60 - distanceToButton(shooter) * 0.45);
  }
  // Reward guards that protect our counting stones.
  for (const stone of clone.stones) {
    if (stone.team === team && isGuard(stone)) grade += 9;
    if (stone.team !== team && isGuard(stone)) grade -= 5;
  }
  return grade;
}

// Speed needed, roughly, for a draw to travel `distance` and stop there.
function drawSpeed(distance) {
  return Math.sqrt(2 * PHYSICS.friction * distance) * 1.02;
}

function angleTo(x, y) {
  return Math.atan2(y - RINK.centreY, x - RINK.hackX);
}

export function planRivalShot(state, random = Math.random) {
  const team = "rival";
  const candidates = [];
  const house = { x: RINK.houseX, y: RINK.houseY };

  // Draws to the button and to either side of it (with both curls).
  for (const offsetY of [0, -46, 46, -84, 84]) {
    for (const spin of [-0.75, 0.75]) {
      const targetY = house.y + offsetY;
      // Aim wide of the target; curl brings the stone back.
      const aimY = targetY - spin * 58;
      candidates.push({
        kind: "draw",
        angle: angleTo(house.x, aimY),
        speed: drawSpeed(Math.hypot(house.x - RINK.hackX, targetY - RINK.centreY)),
        spin,
      });
    }
  }

  // Guards in front of the house.
  for (const offsetY of [-30, 30, 0]) {
    for (const spin of [-0.6, 0.6]) {
      const guardX = RINK.houseX - RINK.houseOuter - 74;
      candidates.push({
        kind: "guard",
        angle: angleTo(guardX, house.y + offsetY - spin * 40),
        speed: drawSpeed(guardX - RINK.hackX),
        spin,
      });
    }
  }

  // Take-outs on the player's best stones, plus a freeze behind cover.
  const playerStones = state.stones
    .filter((s) => s.team === "player" && isInHouse(s))
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
  for (const target of playerStones.slice(0, 3)) {
    for (const spin of [-0.35, 0.35]) {
      candidates.push({
        kind: "takeout",
        angle: angleTo(target.x, target.y - spin * 26),
        speed: drawSpeed(target.x - RINK.hackX) * 1.34,
        spin,
      });
    }
    // Freeze: draw gently up against the target stone.
    candidates.push({
      kind: "freeze",
      angle: angleTo(target.x - 36, target.y),
      speed: drawSpeed(target.x - 36 - RINK.hackX),
      spin: target.y > RINK.centreY ? -0.5 : 0.5,
    });
  }

  let best = null;
  for (const candidate of candidates) {
    const grade = simulateShot(state, team, candidate.angle, candidate.speed, candidate.spin);
    if (!best || grade > best.grade) best = { ...candidate, grade };
  }

  // Add execution error: the rival is good, not perfect. Take-outs are the
  // hardest shot to execute, draws the easiest.
  const errorScale = best.kind === "takeout" ? 1.5 : best.kind === "draw" ? 0.8 : 1.1;
  const angleError = (random() - 0.5) * 0.02 * errorScale;
  const speedError = 1 + (random() - 0.5) * 0.07 * errorScale;
  return {
    kind: best.kind,
    angle: best.angle + angleError,
    speed: best.speed * speedError,
    spin: best.spin,
  };
}

export function describeShot(kind) {
  switch (kind) {
    case "takeout":
      return "Rival calls the take-out…";
    case "guard":
      return "Rival puts up a guard.";
    case "freeze":
      return "Rival tries the freeze.";
    default:
      return "Rival draws toward the button.";
  }
}
