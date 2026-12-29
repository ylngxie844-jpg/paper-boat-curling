// input.js — mouse and keyboard handling, translated into aim state and
// simple callbacks the main loop subscribes to.

import { PHYSICS, RINK, VIEW } from "./config.js";
import { clamp } from "./physics.js";

export function createAim() {
  // drawPower: the charge fraction whose speed stops a stone at the button.
  const drawDistance = RINK.houseX - RINK.hackX;
  const drawSpeed = Math.sqrt(2 * PHYSICS.friction * drawDistance);
  const drawPower =
    (drawSpeed - PHYSICS.minPowerSpeed) / (PHYSICS.maxPowerSpeed - PHYSICS.minPowerSpeed);
  return {
    angle: 0,
    power: 0,
    spin: 0.65,
    charging: false,
    chargeDirection: 1,
    drawPower: clamp(drawPower, 0, 1),
    previewSpeed: drawSpeed,
    pointer: { x: RINK.houseX, y: RINK.centreY },
  };
}

export function aimSpeed(aim) {
  return PHYSICS.minPowerSpeed + aim.power * (PHYSICS.maxPowerSpeed - PHYSICS.minPowerSpeed);
}

export function attachInput(canvas, aim, handlers) {
  const toCanvasCoords = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
      y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
    };
  };

  canvas.addEventListener("pointermove", (event) => {
    aim.pointer = toCanvasCoords(event);
    aim.angle = clamp(
      Math.atan2(aim.pointer.y - RINK.centreY, Math.max(aim.pointer.x - RINK.hackX, 60)),
      -0.42,
      0.42,
    );
  });

  canvas.addEventListener("pointerdown", (event) => {
    aim.pointer = toCanvasCoords(event);
    handlers.onPointerDown();
  });
  window.addEventListener("pointerup", () => handlers.onPointerUp());

  const keys = new Set();
  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(key);
    if (key === " ") handlers.onChargeStart();
    if (key === "h") handlers.onToggleHelp();
    if (key === "p") handlers.onTogglePause();
    if (key === "r") handlers.onRestart();
    if (key === "enter") handlers.onConfirm();
  });
  window.addEventListener("keyup", (event) => {
    const key = event.key.toLowerCase();
    keys.delete(key);
    if (key === " ") handlers.onChargeRelease();
  });

  return {
    // Called every frame: spin keys and sweep key are held-state controls.
    poll(dt, state) {
      if (keys.has("a") || keys.has("arrowleft")) {
        aim.spin = clamp(aim.spin - dt * 1.8, -1, 1);
      }
      if (keys.has("d") || keys.has("arrowright")) {
        aim.spin = clamp(aim.spin + dt * 1.8, -1, 1);
      }
      if (Math.abs(aim.spin) < 0.04) aim.spin = 0;
      state.sweep.keyHeld = keys.has("s");
    },
  };
}
