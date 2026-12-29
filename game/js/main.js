// main.js — game loop and turn flow. Wires state, physics, input, AI,
// rendering, and sound together; owns the free-guard-zone ruling.

import { MATCH, RINK } from "./config.js";
import {
  createMatch, finishEnd, firstThrower, isEndComplete, isGuard, matchWinner,
  nextTurn, spawnStone, startNextEnd, totalThrown,
} from "./state.js";
import { anyMoving, launchStone, removeHoggedStone, stepPhysics, stoneSpeed } from "./physics.js";
import { aimSpeed, attachInput, createAim } from "./input.js";
import { describeShot, planRivalShot } from "./ai.js";
import { drawScene } from "./render.js";
import { playChime, playClick, playSwish, setRumble, unlockAudio } from "./audio.js";

const canvas = document.getElementById("rink");
const ctx = canvas.getContext("2d");

let state = createMatch();
const aim = createAim();
let deliveredStone = null;
let preShotSnapshot = null;
let aiTimer = 0;
let sweepSoundTimer = 0;
let pointerHeld = false;

function currentStone() {
  return state.stones.find((s) => !s.delivered && s.team === state.turn) || null;
}

function prepareTurn() {
  if (isEndComplete(state)) return;
  if (!currentStone()) spawnStone(state, state.turn);
  if (state.turn === "rival") {
    state.phase = "ai-thinking";
    aiTimer = 1.1;
    state.message = "Rival is reading the ice…";
  } else {
    state.phase = "aim";
    aim.power = 0;
    aim.charging = false;
    state.message =
      state.hammer === "player" && state.thrown.player === MATCH.stonesPerTeam - 1
        ? "Last stone, hammer in hand. Make it count."
        : "Your stone. Aim with the mouse, hold to charge, release to deliver.";
  }
}

function snapshotBeforeShot() {
  preShotSnapshot = {
    totalThrown: totalThrown(state),
    guards: state.stones
      .filter((s) => isGuard(s))
      .map((s) => ({ id: s.id, team: s.team, x: s.x, y: s.y })),
  };
}

function deliver(angle, speed, spin) {
  const stone = currentStone() || spawnStone(state, state.turn);
  snapshotBeforeShot();
  deliveredStone = stone;
  launchStone(stone, angle, speed, spin);
  state.thrown[state.turn] += 1;
  state.phase = "sliding";
  state.sweep.trail = [];
  if (state.turn === "player") {
    state.message = "Away it goes — hold S or mouse to sweep it farther and straighter.";
  }
}

function settleShot() {
  setRumble(0);
  const shooterTeam = deliveredStone ? deliveredStone.team : state.turn;
  const hogged = removeHoggedStone(state, deliveredStone);
  const fgzViolation = applyFreeGuardRule(shooterTeam);
  deliveredStone = null;

  if (isEndComplete(state)) {
    const result = finishEnd(state);
    state.phase = "end-over";
    playChime(result.team === "player");
    state.message = result.team
      ? `${result.team === "player" ? "You score" : "Rival scores"} ${result.points} in end ${state.end}.`
      : `Blank end ${state.end}. Hammer stays.`;
    return;
  }

  state.turn = nextTurn(state);
  if (hogged) {
    state.message = "Hogged — that stone never crossed the hog line and comes off.";
  } else if (fgzViolation) {
    state.message = "Free guard zone: the guard is restored and the shooter comes off.";
  }
  prepareTurn();
  if (hogged || fgzViolation) {
    // Keep the ruling visible alongside the next instruction.
    const ruling = state.message;
    state.message = state.turn === "player" ? ruling : `${ruling} Rival to play.`;
  }
}

// Free guard zone: during the first four stones of an end, an opponent guard
// may not be removed from play. If it is, the guard is restored to its spot
// and the delivered stone is removed instead.
function applyFreeGuardRule(shooterTeam) {
  if (!preShotSnapshot || preShotSnapshot.totalThrown >= MATCH.freeGuardStones) return false;
  const removedGuard = preShotSnapshot.guards.find(
    (g) => g.team !== shooterTeam && !state.stones.some((s) => s.id === g.id),
  );
  if (!removedGuard) return false;
  state.stones.push({
    id: removedGuard.id,
    team: removedGuard.team,
    x: removedGuard.x,
    y: removedGuard.y,
    vx: 0, vy: 0, spin: 0, angle: 0,
    moving: false, delivered: true, sweeping: false,
  });
  if (deliveredStone) {
    state.stones = state.stones.filter((s) => s !== deliveredStone);
  }
  return true;
}

function confirmAdvance() {
  if (state.phase === "end-over") {
    if (state.end >= MATCH.ends) {
      state.winner = matchWinner(state);
      state.phase = "match-over";
      state.message = "Match complete.";
      playChime(state.winner === "player");
    } else {
      startNextEnd(state);
      prepareTurn();
    }
  } else if (state.phase === "match-over") {
    restartMatch();
  }
}

function restartMatch() {
  state = createMatch();
  deliveredStone = null;
  prepareTurn();
}

const input = attachInput(canvas, aim, {
  onPointerDown() {
    unlockAudio();
    pointerHeld = true;
    if (state.phase === "aim" && state.turn === "player") beginCharge();
    if (state.phase === "end-over" || state.phase === "match-over") confirmAdvance();
  },
  onPointerUp() {
    pointerHeld = false;
    if (state.phase === "charging") releaseCharge();
  },
  onChargeStart() {
    unlockAudio();
    if (state.phase === "aim" && state.turn === "player") beginCharge();
  },
  onChargeRelease() {
    if (state.phase === "charging") releaseCharge();
  },
  onToggleHelp() {
    state.showHelp = !state.showHelp;
  },
  onTogglePause() {
    if (state.phase === "paused") {
      state.phase = state.phaseBeforePause || "aim";
    } else if (state.phase !== "match-over") {
      state.phaseBeforePause = state.phase;
      state.phase = "paused";
      setRumble(0);
    }
  },
  onRestart() {
    restartMatch();
  },
  onConfirm() {
    confirmAdvance();
  },
});

function beginCharge() {
  state.phase = "charging";
  aim.charging = true;
  aim.power = 0;
  aim.chargeDirection = 1;
}

function releaseCharge() {
  aim.charging = false;
  deliver(aim.angle, aimSpeed(aim), aim.spin);
}

function update(dt) {
  state.time += dt;
  input.poll(dt, state);
  if (state.phase === "paused" || state.showHelp) return;

  if (state.phase === "charging") {
    aim.power += aim.chargeDirection * dt * 0.85;
    if (aim.power >= 1) { aim.power = 1; aim.chargeDirection = -1; }
    if (aim.power <= 0) { aim.power = 0; aim.chargeDirection = 1; }
    aim.previewSpeed = aimSpeed(aim);
  } else if (state.phase === "aim") {
    aim.previewSpeed = aimSpeed({ ...aim, power: aim.drawPower });
  }

  if (state.phase === "ai-thinking") {
    aiTimer -= dt;
    if (aiTimer <= 0) {
      const shot = planRivalShot(state);
      state.message = describeShot(shot.kind);
      deliver(shot.angle, shot.speed, shot.spin);
    }
    return;
  }

  if (state.phase === "sliding") {
    const sweeping =
      deliveredStone &&
      deliveredStone.moving &&
      deliveredStone.team === "player" &&
      (state.sweep.keyHeld || pointerHeld);
    state.sweep.active = Boolean(sweeping);
    if (sweeping) {
      state.sweep.trail.push({ x: deliveredStone.x + 26, y: deliveredStone.y, t: state.time });
      sweepSoundTimer -= dt;
      if (sweepSoundTimer <= 0) {
        playSwish();
        sweepSoundTimer = 0.32;
      }
    }
    const events = stepPhysics(state, dt, sweeping ? deliveredStone.id : null);
    for (const event of events) playClick(event.strength);
    const fastest = Math.max(0, ...state.stones.map(stoneSpeed));
    setRumble(Math.min(1, fastest / 420));
    if (!anyMoving(state)) settleShot();
  }

  // Fade old brush-trail points.
  state.sweep.trail = state.sweep.trail.filter((p) => state.time - p.t < 2.6);
}

// Demo scenes (?demo=house|sweep|aim) stage a photogenic position. Used for
// screenshots and as an attract mode; normal play never touches this.
function stageDemo(scene) {
  state.end = 3;
  state.score = { player: 3, rival: 2 };
  state.hammer = "player";
  state.thrown = { player: 4, rival: 5 };
  state.turn = "player";
  const place = (team, x, y, angle = 0.4) => {
    const s = spawnStone(state, team);
    s.x = x; s.y = y; s.delivered = true; s.angle = angle;
    return s;
  };
  place("rival", RINK.houseX + 18, RINK.houseY - 30, 0.9);
  place("player", RINK.houseX - 34, RINK.houseY + 22, -0.5);
  place("rival", RINK.houseX - 88, RINK.houseY - 64, 1.7);
  place("player", RINK.houseX + 66, RINK.houseY + 58, 2.4);
  place("player", RINK.houseX - 196, RINK.centreY - 44, 0.2); // guard
  place("rival", RINK.houseX - 248, RINK.centreY + 70, -1.1); // guard
  if (scene === "sweep") {
    const slider = place("player", 700, RINK.centreY - 18, 0.8);
    slider.moving = true;
    slider.vx = 210;
    slider.vy = 12;
    slider.spin = 0.65;
    deliveredStone = slider;
    state.phase = "sliding";
    state.thrown.player = 5;
    state.message = "Sweep! Hold S to carry it to the button.";
    for (let i = 0; i < 26; i += 1) {
      state.sweep.trail.push({
        x: 700 - i * 13,
        y: RINK.centreY - 18 - Math.sin(i * 0.55) * 9,
        t: -i * 0.07,
      });
    }
    state.time = 0.4;
  } else if (scene === "aim") {
    spawnStone(state, "player");
    state.phase = "aim";
    aim.angle = -0.045;
    aim.spin = 0.65;
    aim.power = aim.drawPower;
    state.message = "Your stone. Aim with the mouse, hold to charge, release to deliver.";
  } else {
    spawnStone(state, "player");
    state.phase = "aim";
    aim.angle = 0.03;
    aim.spin = -0.65;
    state.message = "End 3 — you hold hammer. Draw around the guard.";
  }
}

const params = new URLSearchParams(window.location.search);
if (params.has("demo")) {
  stageDemo(params.get("demo") || "house");
} else {
  state.turn = firstThrower(state);
  prepareTurn();
}

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  if (!params.has("demo") || params.get("demo") === "sweep") update(dt);
  drawScene(ctx, state, aim);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
