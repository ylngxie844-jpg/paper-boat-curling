// config.js — rink geometry, match format, and tuning constants.
// All distances are in canvas pixels; the sheet is drawn left (hack) to
// right (house) so the whole playing surface fits a 16:9 frame.

export const VIEW = { width: 1280, height: 720 };

export const RINK = {
  sheetLeft: 56,
  sheetRight: 1224,
  sheetTop: 118,
  sheetBottom: 612,
  centreY: 365,
  hackX: 150,          // delivery point
  hogLineX: 430,       // stones must cross this to count (simplified)
  teeLineX: 1010,      // vertical line through the button
  houseX: 1010,
  houseY: 365,
  houseOuter: 122,     // 12-foot ring
  houseMiddle: 82,     // 8-foot ring
  houseInner: 42,      // 4-foot ring
  button: 15,
  backLineX: 1146,
};

export const STONE_RADIUS = 17;

export const MATCH = {
  ends: 4,
  stonesPerTeam: 6,
  freeGuardStones: 4,  // guards are protected for the first 4 stones of an end
};

export const TEAMS = {
  player: {
    id: "player",
    name: "You",
    short: "YOU",
    stone: "#c93b3b",
    stoneDark: "#8f2424",
    handle: "#f3d9c8",
  },
  rival: {
    id: "rival",
    name: "Rival",
    short: "RIV",
    stone: "#2f6fb4",
    stoneDark: "#1d4c80",
    handle: "#d7e9f7",
  },
};

// Physics tuning. Speeds are px/second at release; friction is a constant
// deceleration, curl is a lateral acceleration that grows as the stone slows
// (the classic curling behaviour: the stone bends most near the end).
export const PHYSICS = {
  friction: 62,            // px/s^2 on clean ice
  sweepFrictionFactor: 0.68, // sweeping meaningfully extends the stone
  curlStrength: 13,        // max lateral accel from spin, px/s^2
  sweepCurlFactor: 0.5,    // sweeping also holds the line straighter
  restitution: 0.92,       // stone-on-stone bounciness
  stopSpeed: 4,            // below this a stone is considered at rest
  minPowerSpeed: 250,
  maxPowerSpeed: 640,
};
