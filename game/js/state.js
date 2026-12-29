// state.js — match state and the rules of an end: turn order, hammer,
// free-guard protection, and scoring.

import { MATCH, RINK, STONE_RADIUS } from "./config.js";

let nextStoneId = 1;

export function createMatch() {
  return {
    phase: "aim", // aim | charging | sliding | ai-thinking | end-over | match-over | paused
    phaseBeforePause: null,
    end: 1,
    hammer: "rival", // rival throws last in end 1; player gets last-stone advantage later
    score: { player: 0, rival: 0 },
    endScores: [],
    stones: [], // {id, team, x, y, vx, vy, spin, moving, delivered}
    thrown: { player: 0, rival: 0 },
    turn: "player",
    message: "Your stone. Aim with the mouse, hold to charge, release to deliver.",
    lastShot: null,
    winner: null,
    showHelp: false,
    sweep: { active: false, trail: [] },
    time: 0,
  };
}

export function otherTeam(team) {
  return team === "player" ? "rival" : "player";
}

export function stonesRemaining(state, team) {
  return MATCH.stonesPerTeam - state.thrown[team];
}

export function totalThrown(state) {
  return state.thrown.player + state.thrown.rival;
}

// The team without hammer throws first; teams then alternate.
export function firstThrower(state) {
  return otherTeam(state.hammer);
}

export function nextTurn(state) {
  const candidate = otherTeam(state.turn);
  if (stonesRemaining(state, candidate) > 0) return candidate;
  return state.turn;
}

export function isEndComplete(state) {
  return stonesRemaining(state, "player") === 0 && stonesRemaining(state, "rival") === 0;
}

export function spawnStone(state, team) {
  const stone = {
    id: nextStoneId++,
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
  state.stones.push(stone);
  return stone;
}

export function distanceToButton(stone) {
  return Math.hypot(stone.x - RINK.houseX, stone.y - RINK.houseY);
}

export function isInHouse(stone) {
  return distanceToButton(stone) <= RINK.houseOuter + STONE_RADIUS;
}

// A guard sits in front of the house, between hog line and tee line,
// outside the rings — it blocks the path to stones behind it.
export function isGuard(stone) {
  return (
    stone.delivered &&
    !isInHouse(stone) &&
    stone.x > RINK.hogLineX &&
    stone.x < RINK.teeLineX &&
    Math.abs(stone.y - RINK.centreY) < RINK.houseOuter + 30
  );
}

// Scoring: the team with the stone closest to the button scores one point
// for each of its stones that lies closer than the opponent's best stone.
export function scoreEnd(state) {
  const inHouse = state.stones.filter(isInHouse);
  if (inHouse.length === 0) return { team: null, points: 0, counting: [] };
  const sorted = [...inHouse].sort((a, b) => distanceToButton(a) - distanceToButton(b));
  const bestTeam = sorted[0].team;
  const opponentBest = sorted.find((s) => s.team !== bestTeam);
  const limit = opponentBest ? distanceToButton(opponentBest) : Infinity;
  const counting = sorted.filter((s) => s.team === bestTeam && distanceToButton(s) < limit);
  return { team: bestTeam, points: counting.length, counting };
}

// Who is currently "sitting" shot stone — used for the live indicator.
export function currentShot(state) {
  const result = scoreEnd(state);
  return result.team ? { team: result.team, points: result.points } : null;
}

export function finishEnd(state) {
  const result = scoreEnd(state);
  if (result.team) {
    state.score[result.team] += result.points;
    // Hammer passes to the team that did not score.
    state.hammer = otherTeam(result.team);
  }
  // Blank end: hammer stays where it is.
  state.endScores.push(result);
  return result;
}

export function startNextEnd(state) {
  state.end += 1;
  state.stones = [];
  state.thrown = { player: 0, rival: 0 };
  state.turn = firstThrower(state);
  state.phase = "aim";
  state.sweep.trail = [];
  state.message =
    state.turn === "player"
      ? `End ${state.end}. You throw first; the rival holds hammer.`
      : `End ${state.end}. Rival throws first; you hold hammer — last stone is yours.`;
}

export function matchWinner(state) {
  if (state.score.player === state.score.rival) return null;
  return state.score.player > state.score.rival ? "player" : "rival";
}
