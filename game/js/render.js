// render.js — all canvas drawing: the rink, stones, brush trail, aim guide,
// scoreboard, and overlays. Original art: a deep-blue evening rink with a
// paper-boat watermark frozen under the ice at centre sheet.

import { MATCH, PHYSICS, RINK, STONE_RADIUS, TEAMS, VIEW } from "./config.js";
import { currentShot, isGuard, stonesRemaining } from "./state.js";

let pebblePattern = null;

function makePebblePattern(ctx) {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 140;
  const t = tile.getContext("2d");
  t.fillStyle = "rgba(255,255,255,0)";
  t.fillRect(0, 0, 140, 140);
  // Deterministic pseudo-random pebbling so every load looks the same.
  let seed = 1234567;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let i = 0; i < 900; i += 1) {
    const x = rand() * 140;
    const y = rand() * 140;
    const r = 0.6 + rand() * 1.5;
    t.fillStyle = rand() > 0.5 ? "rgba(255,255,255,0.16)" : "rgba(90,140,180,0.13)";
    t.beginPath();
    t.arc(x, y, r, 0, Math.PI * 2);
    t.fill();
  }
  return ctx.createPattern(tile, "repeat");
}

export function drawScene(ctx, state, aim) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawSurround(ctx);
  drawSheet(ctx);
  drawHouse(ctx);
  drawLines(ctx);
  drawPaperBoatWatermark(ctx);
  drawBrushTrail(ctx, state);
  if (aim && state.phase !== "sliding") drawAimGuide(ctx, state, aim);
  drawStones(ctx, state);
  drawScoreboard(ctx, state);
  drawMessageBar(ctx, state, aim);
  if (state.showHelp) drawHelpOverlay(ctx);
  if (state.phase === "paused") drawPausedOverlay(ctx);
  if (state.phase === "end-over") drawEndOverlay(ctx, state);
  if (state.phase === "match-over") drawMatchOverlay(ctx, state);
}

function drawSurround(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, "#12283d");
  grad.addColorStop(1, "#0a1826");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Wooden boards around the sheet.
  ctx.fillStyle = "#5a4030";
  roundRect(ctx, RINK.sheetLeft - 16, RINK.sheetTop - 16,
    RINK.sheetRight - RINK.sheetLeft + 32, RINK.sheetBottom - RINK.sheetTop + 32, 18);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,214,170,0.35)";
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawSheet(ctx) {
  const grad = ctx.createLinearGradient(RINK.sheetLeft, 0, RINK.sheetRight, 0);
  grad.addColorStop(0, "#dceef7");
  grad.addColorStop(0.55, "#cfe6f4");
  grad.addColorStop(1, "#e4f1f8");
  ctx.fillStyle = grad;
  roundRect(ctx, RINK.sheetLeft, RINK.sheetTop,
    RINK.sheetRight - RINK.sheetLeft, RINK.sheetBottom - RINK.sheetTop, 10);
  ctx.fill();
  if (!pebblePattern) pebblePattern = makePebblePattern(ctx);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = pebblePattern;
  ctx.fillRect(RINK.sheetLeft, RINK.sheetTop,
    RINK.sheetRight - RINK.sheetLeft, RINK.sheetBottom - RINK.sheetTop);
  // Soft sheen down the middle of the sheet.
  const sheen = ctx.createLinearGradient(0, RINK.sheetTop, 0, RINK.sheetBottom);
  sheen.addColorStop(0, "rgba(255,255,255,0)");
  sheen.addColorStop(0.5, "rgba(255,255,255,0.20)");
  sheen.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(RINK.sheetLeft, RINK.sheetTop,
    RINK.sheetRight - RINK.sheetLeft, RINK.sheetBottom - RINK.sheetTop);
  ctx.restore();
}

function drawHouse(ctx) {
  const rings = [
    [RINK.houseOuter, "#2f6fb4"],
    [RINK.houseMiddle, "#f4f9fc"],
    [RINK.houseInner, "#c93b3b"],
    [RINK.button, "#f4f9fc"],
  ];
  for (const [radius, colour] of rings) {
    ctx.beginPath();
    ctx.arc(RINK.houseX, RINK.houseY, radius, 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.fill();
    ctx.strokeStyle = "rgba(20,50,80,0.25)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function drawLines(ctx) {
  ctx.strokeStyle = "rgba(35,80,125,0.55)";
  ctx.lineWidth = 3;
  // Hog line and back line.
  line(ctx, RINK.hogLineX, RINK.sheetTop + 6, RINK.hogLineX, RINK.sheetBottom - 6);
  line(ctx, RINK.backLineX, RINK.sheetTop + 6, RINK.backLineX, RINK.sheetBottom - 6);
  // Tee line and centre line.
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(35,80,125,0.4)";
  line(ctx, RINK.teeLineX, RINK.sheetTop + 6, RINK.teeLineX, RINK.sheetBottom - 6);
  line(ctx, RINK.sheetLeft + 8, RINK.centreY, RINK.sheetRight - 8, RINK.centreY);
  // Hack (delivery foothold).
  ctx.fillStyle = "#33526e";
  roundRect(ctx, RINK.hackX - 26, RINK.centreY - 7, 52, 14, 6);
  ctx.fill();
  ctx.fillStyle = "rgba(35,80,125,0.75)";
  ctx.font = "600 13px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("HOG LINE", RINK.hogLineX, RINK.sheetTop + 24);
  ctx.fillText("BACK LINE", RINK.backLineX, RINK.sheetTop + 24);
}

// A small paper boat frozen under the ice — the rink's signature.
function drawPaperBoatWatermark(ctx) {
  ctx.save();
  ctx.translate(640, RINK.centreY + 128);
  ctx.scale(1.15, 1.15);
  ctx.strokeStyle = "rgba(70,120,165,0.4)";
  ctx.fillStyle = "rgba(255,255,255,0.30)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-46, 12);
  ctx.lineTo(46, 12);
  ctx.lineTo(26, 30);
  ctx.lineTo(-26, 30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-30, 12);
  ctx.lineTo(0, -26);
  ctx.lineTo(30, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.lineTo(0, 12);
  ctx.stroke();
  ctx.restore();
}

function drawBrushTrail(ctx, state) {
  const trail = state.sweep.trail;
  if (trail.length < 2) return;
  ctx.save();
  ctx.lineCap = "round";
  for (let i = 1; i < trail.length; i += 1) {
    const age = state.time - trail[i].t;
    const alpha = Math.max(0, 0.5 - age * 0.22);
    if (alpha <= 0) continue;
    ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
    ctx.lineWidth = 30 - Math.min(18, age * 10);
    ctx.beginPath();
    ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
    ctx.lineTo(trail[i].x, trail[i].y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawAimGuide(ctx, state, aim) {
  if (state.turn !== "player") return;
  const stone = state.stones.find((s) => !s.delivered && s.team === "player");
  if (!stone) return;
  // Predicted path: sample the same friction/curl model the physics uses.
  const points = predictPath(state, aim);
  ctx.save();
  ctx.setLineDash([2, 10]);
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(160,40,40,0.75)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();
  ctx.setLineDash([]);
  const end = points[points.length - 1];
  if (end) {
    ctx.beginPath();
    ctx.arc(end.x, end.y, STONE_RADIUS, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(160,40,40,0.65)";
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  ctx.restore();
}

// Lightweight trajectory preview (no collisions — reading the ice is the skill).
function predictPath(state, aim) {
  const points = [{ x: RINK.hackX, y: RINK.centreY }];
  let x = RINK.hackX;
  let y = RINK.centreY;
  let vx = Math.cos(aim.angle) * aim.previewSpeed;
  let vy = Math.sin(aim.angle) * aim.previewSpeed;
  const h = 1 / 60;
  for (let i = 0; i < 60 * 12; i += 1) {
    const speed = Math.hypot(vx, vy);
    if (speed < 6) break;
    const ux = vx / speed;
    const uy = vy / speed;
    const slowed = Math.max(0, speed - PHYSICS.friction * h);
    vx = ux * slowed;
    vy = uy * slowed;
    const curl = PHYSICS.curlStrength * aim.spin * Math.min(1, 190 / Math.max(speed, 60));
    vx += -uy * curl * h;
    vy += ux * curl * h;
    x += vx * h;
    y += vy * h;
    if (i % 4 === 0) points.push({ x, y });
    if (x > RINK.sheetRight || y < RINK.sheetTop || y > RINK.sheetBottom) break;
  }
  points.push({ x, y });
  return points;
}

function drawStones(ctx, state) {
  const sorted = [...state.stones].sort((a, b) => a.y - b.y);
  for (const stone of sorted) drawStone(ctx, stone, state);
}

function drawStone(ctx, stone, state) {
  const team = TEAMS[stone.team];
  ctx.save();
  ctx.translate(stone.x, stone.y);
  // Shadow.
  ctx.beginPath();
  ctx.ellipse(3, 6, STONE_RADIUS, STONE_RADIUS * 0.82, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(25,55,85,0.28)";
  ctx.fill();
  // Granite body.
  const body = ctx.createRadialGradient(-6, -7, 3, 0, 0, STONE_RADIUS + 2);
  body.addColorStop(0, "#fdfefe");
  body.addColorStop(0.55, "#cfd9de");
  body.addColorStop(1, "#8fa3ad");
  ctx.beginPath();
  ctx.arc(0, 0, STONE_RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = "rgba(40,70,95,0.55)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Coloured running band.
  ctx.beginPath();
  ctx.arc(0, 0, STONE_RADIUS - 3.5, 0, Math.PI * 2);
  ctx.strokeStyle = team.stone;
  ctx.lineWidth = 4;
  ctx.stroke();
  // Handle, rotated by the stone's spin so rotation is visible.
  ctx.rotate(stone.angle);
  ctx.fillStyle = team.stoneDark;
  roundRect(ctx, -11, -4.5, 22, 9, 4.5);
  ctx.fill();
  ctx.fillStyle = team.handle;
  roundRect(ctx, -11, -4.5, 22, 4, 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
  ctx.fillStyle = "#e8eef2";
  ctx.fill();
  ctx.restore();

  // Guard marker: a small chevron so protected guards read at a glance.
  if (isGuard(stone) && state.phase !== "sliding") {
    ctx.save();
    ctx.translate(stone.x, stone.y - STONE_RADIUS - 10);
    ctx.fillStyle = "rgba(35,80,125,0.8)";
    ctx.beginPath();
    ctx.moveTo(-7, 0);
    ctx.lineTo(0, -7);
    ctx.lineTo(7, 0);
    ctx.lineTo(0, 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawScoreboard(ctx, state) {
  ctx.save();
  // Title.
  ctx.textAlign = "left";
  ctx.fillStyle = "#eaf2f8";
  ctx.font = "700 30px Georgia, serif";
  ctx.fillText("Paper Boat Curling", 56, 52);
  ctx.font = "italic 15px Georgia, serif";
  ctx.fillStyle = "rgba(220,238,248,0.75)";
  ctx.fillText("a quiet game on blue ice", 58, 76);

  // Score panel.
  const panelX = 760;
  const panelY = 22;
  const panelW = 464;
  const panelH = 76;
  ctx.fillStyle = "rgba(10,28,45,0.82)";
  roundRect(ctx, panelX, panelY, panelW, panelH, 12);
  ctx.fill();
  ctx.strokeStyle = "rgba(170,215,245,0.4)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.font = "700 15px Georgia, serif";
  ctx.fillStyle = "rgba(220,238,248,0.8)";
  ctx.fillText(`END ${Math.min(state.end, MATCH.ends)} / ${MATCH.ends}`, panelX + 78, panelY + 26);
  const hammerTeam = TEAMS[state.hammer];
  ctx.fillStyle = hammerTeam.stone === "#c93b3b" ? "#ff9d8a" : "#9fd0ff";
  ctx.fillText(`HAMMER: ${hammerTeam.short}`, panelX + 78, panelY + 50);
  ctx.font = "13px Georgia, serif";
  ctx.fillStyle = "rgba(220,238,248,0.65)";
  const shot = currentShot(state);
  ctx.fillText(shot ? `sitting ${shot.points} — ${TEAMS[shot.team].name}` : "house empty", panelX + 78, panelY + 68);

  drawTeamScore(ctx, state, "player", panelX + 196, panelY);
  drawTeamScore(ctx, state, "rival", panelX + 330, panelY);

  ctx.restore();
}

function drawTeamScore(ctx, state, teamId, x, panelY) {
  const team = TEAMS[teamId];
  ctx.save();
  ctx.textAlign = "center";
  // Mini stone icon.
  ctx.beginPath();
  ctx.arc(x - 34, panelY + 30, 11, 0, Math.PI * 2);
  ctx.fillStyle = "#e8eef2";
  ctx.fill();
  ctx.strokeStyle = team.stone;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = "#eaf2f8";
  ctx.font = "700 16px Georgia, serif";
  ctx.fillText(team.name.toUpperCase(), x + 16, panelY + 26);
  ctx.font = "700 30px Georgia, serif";
  ctx.fillText(String(state.score[teamId]), x + 16, panelY + 60);
  // Stones remaining as pips.
  const remaining = stonesRemaining(state, teamId);
  for (let i = 0; i < MATCH.stonesPerTeam; i += 1) {
    ctx.beginPath();
    ctx.arc(x - 30 + i * 13, panelY + 68, 4, 0, Math.PI * 2);
    ctx.fillStyle = i < remaining ? team.stone : "rgba(220,238,248,0.22)";
    ctx.fill();
  }
  ctx.restore();
}

function drawMessageBar(ctx, state, aim) {
  ctx.save();
  const barY = 640;
  ctx.fillStyle = "rgba(10,28,45,0.82)";
  roundRect(ctx, 56, barY, 1168, 58, 12);
  ctx.fill();
  ctx.strokeStyle = "rgba(170,215,245,0.35)";
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = "#eaf2f8";
  ctx.font = "17px Georgia, serif";
  ctx.fillText(state.message, 76, barY + 26);
  ctx.font = "13.5px Georgia, serif";
  ctx.fillStyle = "rgba(220,238,248,0.72)";
  ctx.fillText(
    "Mouse: aim · Hold mouse/Space: charge · A/D or ←/→: spin · Hold S or mouse while sliding: sweep · H: help · P: pause · R: restart",
    76,
    barY + 48,
  );

  if (aim && state.turn === "player" && (state.phase === "aim" || state.phase === "charging")) {
    drawPowerMeter(ctx, aim);
  }
  ctx.restore();
}

function drawPowerMeter(ctx, aim) {
  const x = 1010;
  const y = 652;
  const w = 190;
  ctx.save();
  ctx.textAlign = "left";
  ctx.font = "700 12px Georgia, serif";
  ctx.fillStyle = "rgba(220,238,248,0.85)";
  ctx.fillText(`WEIGHT ${Math.round(aim.power * 100)}%`, x, y);
  ctx.fillText(
    aim.spin === 0 ? "SPIN: straight" : aim.spin > 0 ? "SPIN: curls down ↷" : "SPIN: curls up ↶",
    x,
    y + 34,
  );
  ctx.fillStyle = "rgba(220,238,248,0.2)";
  roundRect(ctx, x, y + 6, w, 10, 5);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, "#7fc7a5");
  grad.addColorStop(0.65, "#f2c14e");
  grad.addColorStop(1, "#d9534f");
  ctx.fillStyle = grad;
  if (aim.power > 0.01) {
    roundRect(ctx, x, y + 6, w * aim.power, 10, 5);
    ctx.fill();
  }
  // Draw-weight marker: the power that reaches the button.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x + w * aim.drawPower - 1, y + 3, 2, 16);
  ctx.restore();
}

function overlayPanel(ctx, title, lines) {
  ctx.save();
  ctx.fillStyle = "rgba(6,18,30,0.62)";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 640;
  const h = 120 + lines.length * 30;
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  ctx.fillStyle = "rgba(13,34,54,0.96)";
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = "rgba(170,215,245,0.5)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = "#f2f8fc";
  ctx.font = "700 32px Georgia, serif";
  ctx.fillText(title, VIEW.width / 2, y + 56);
  ctx.font = "17px Georgia, serif";
  ctx.fillStyle = "rgba(230,242,250,0.92)";
  lines.forEach((text, i) => ctx.fillText(text, VIEW.width / 2, y + 102 + i * 30));
  ctx.restore();
}

function drawHelpOverlay(ctx) {
  overlayPanel(ctx, "How to play", [
    "Aim with the mouse. The dotted line previews the curl.",
    "Hold mouse or Space to charge weight, release to deliver.",
    "The white tick on the meter is draw weight to the button.",
    "A/D or arrow keys set spin: stones bend late, as they slow.",
    "While your stone slides, hold S (or mouse) to sweep:",
    "sweeping makes it travel farther and hold a straighter line.",
    "Closest stone to the button scores; every stone closer than",
    "the rival's best counts. Guards are protected early (chevron).",
    "Hammer = last stone of the end. It passes to the team",
    "that did not score. Four ends, six stones each. Press H to close.",
  ]);
}

function drawPausedOverlay(ctx) {
  overlayPanel(ctx, "Paused", ["Press P to resume, R to restart the match."]);
}

function drawEndOverlay(ctx, state) {
  const result = state.endScores[state.endScores.length - 1];
  const title = result && result.team
    ? `${TEAMS[result.team].name} score${result.team === "player" ? "" : "s"} ${result.points}`
    : "Blank end";
  overlayPanel(ctx, `End ${state.end} complete`, [
    title + (result && result.team ? "." : " — hammer stays put."),
    `Score — You ${state.score.player} : ${state.score.rival} Rival`,
    state.end >= MATCH.ends ? "Press Enter for the final result." : "Press Enter for the next end.",
  ]);
}

function drawMatchOverlay(ctx, state) {
  const winner = state.winner;
  const title = winner === "player" ? "You win the match" : winner === "rival" ? "Rival wins the match" : "A drawn match";
  overlayPanel(ctx, title, [
    `Final score — You ${state.score.player} : ${state.score.rival} Rival`,
    winner === "player"
      ? "The paper boat drifts home. Well curled."
      : "The ice keeps its secrets. Run it back?",
    "Press R or Enter to play again.",
  ]);
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
