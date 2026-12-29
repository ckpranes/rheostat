import {
  WORLD_WIDTH,
  WORLD_HEIGHT,
  initEnvironment,
  updateEnvironment,
  renderEnvironment,
  puzzleCheckpoints,
} from "./environment.js";
import { createPlayer, updatePlayer, renderPlayer } from "./player.js";
import {
  createRheostat,
  isPointInDial,
  setResistanceFromPoint,
  resistanceToSpeedScale,
  speedScaleToResistance,
  renderRheostatDial,
} from "./rheostat.js";
import { createGearSystem, updateGearSystem, renderGearSystem } from "./gears.js";
import { isPlayerInGearSafetyZone } from "./collision.js";
import { updateHud } from "./hud.js";

const INK_DURATION = 90;

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const MAX_DT = 0.05; // Clamp delta time to 50ms to avoid large jumps on tab switch

const input = {
  left: false,
  right: false,
  jumpPressed: false,
  jumpHeld: false,
};

const state = {
  running: true,
  lastTime: 0,
  elapsed: 0,
  envTime: 0,
  conveyorSpeedScale: 1,
  machineSpeedScale: 1,
  safetyActive: false,
  inkRemaining: INK_DURATION,
  inkOpacity: 1,
  gameOver: false,
  puzzleProgress: [false, false, false],
  rheostat: createRheostat(),
  gears: createGearSystem(),
  fps: 0,
  fpsTimer: 0,
  frameCount: 0,
  player: createPlayer(),
};

function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(WORLD_WIDTH * dpr);
  canvas.height = Math.round(WORLD_HEIGHT * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function update(dt) {
  state.elapsed += dt;
  state.inkRemaining = Math.max(0, state.inkRemaining - dt);
  state.inkOpacity = 0.22 + 0.78 * (state.inkRemaining / INK_DURATION);
  const movementSpeedScale = state.safetyActive ? 0 : state.conveyorSpeedScale;
  updatePlayer(state.player, input, dt, movementSpeedScale);
  if (state.player.grounded) {
    puzzleCheckpoints.forEach((checkpoint, index) => {
      const onCheckpoint =
        state.player.y + state.player.h === checkpoint.y &&
        state.player.x + state.player.w > checkpoint.x &&
        state.player.x < checkpoint.x + checkpoint.w;
      if (onCheckpoint) {
        state.puzzleProgress[index] = true;
      }
    });
  }
  state.safetyActive = isPlayerInGearSafetyZone(state.player, state.gears);
  state.machineSpeedScale = state.safetyActive ? 0 : state.conveyorSpeedScale;
  updateEnvironment(state, dt);
  updateGearSystem(state.gears, state.machineSpeedScale, dt, state.safetyActive);
  if (state.inkRemaining === 0) {
    state.gameOver = true;
    state.running = false;
  }
  updateHud({ ...state, inkDuration: INK_DURATION });
}

function render() {
  ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  ctx.save();
  ctx.globalAlpha = state.inkOpacity;
  renderEnvironment(ctx, state);
  renderGearSystem(ctx, state.gears);
  renderPlayer(ctx, state.player, state.elapsed);
  renderRheostatDial(ctx, state.rheostat, state.conveyorSpeedScale);
  ctx.restore();

  // Minimal ink HUD readout
  ctx.fillStyle = "#3f2a15";
  ctx.font = "13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  ctx.fillText(`FPS: ${state.fps}`, 36, 44);
  ctx.fillText(`Time: ${state.elapsed.toFixed(1)}s`, 112, 44);
  ctx.fillStyle = state.safetyActive ? "#a12f22" : "rgba(63, 42, 21, 0.72)";
  ctx.font = "bold 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  ctx.fillText(
    state.safetyActive ? "SAFETY INTERLOCK: MACHINE STOPPED" : "GEAR SAFETY: CLEAR",
    36,
    64
  );
  ctx.fillStyle = state.inkRemaining <= 15 ? "#a12f22" : "rgba(63, 42, 21, 0.82)";
  if (state.inkRemaining <= 15 && !state.gameOver) {
    ctx.globalAlpha = 0.65 + 0.35 * Math.sin(state.elapsed * 8);
  }
  ctx.fillText(`INK: ${state.inkRemaining.toFixed(1)}s`, 650, 44);
  ctx.globalAlpha = 1;
  ctx.fillStyle = "rgba(63, 42, 21, 0.72)";
  ctx.fillText(
    state.gameOver
      ? "INK EXPIRED — T: RE-INK"
      : state.running
        ? "A/D: Move  •  W/Space: Jump  •  Drag Dial or Q/E: Speed  •  R: Reset  •  P: Pause"
        : "PAUSED — P: Resume",
    36,
    WORLD_HEIGHT - 16
  );

  if (state.gameOver) {
    ctx.fillStyle = "rgba(28, 22, 17, 0.72)";
    ctx.fillRect(280, 220, 400, 100);
    ctx.fillStyle = "#f3e8d2";
    ctx.textAlign = "center";
    ctx.font = "bold 24px Georgia, 'Times New Roman', serif";
    ctx.fillText("THE INK HAS FADED", WORLD_WIDTH / 2, 260);
    ctx.font = "14px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.fillText("Press T to re-ink and continue", WORLD_WIDTH / 2, 290);
    ctx.textAlign = "left";
  }
}

function loop(timestamp) {
  if (state.lastTime === 0) {
    state.lastTime = timestamp;
  }

  const rawDt = (timestamp - state.lastTime) / 1000;
  state.lastTime = timestamp;
  const dt = Math.min(rawDt, MAX_DT);

  state.frameCount += 1;
  state.fpsTimer += rawDt;
  if (state.fpsTimer >= 0.5) {
    state.fps = Math.round(state.frameCount / state.fpsTimer);
    state.frameCount = 0;
    state.fpsTimer = 0;
  }

  if (state.running) {
    update(dt);
  }

  render();
  requestAnimationFrame(loop);
}

function togglePause() {
  if (state.gameOver) {
    return;
  }
  state.running = !state.running;
  state.lastTime = performance.now();
}

window.addEventListener("keydown", (event) => {
  if (event.code === "KeyT" && state.gameOver) {
    state.inkRemaining = INK_DURATION;
    state.inkOpacity = 1;
    state.gameOver = false;
    state.running = true;
    state.lastTime = performance.now();
    return;
  }

  if (event.code === "KeyP") {
    event.preventDefault();
    togglePause();
    return;
  }

  if (event.code === "KeyQ" || event.code === "BracketLeft") {
    state.conveyorSpeedScale = Math.max(-2, Math.round((state.conveyorSpeedScale - 0.25) * 100) / 100);
    state.rheostat.resistance = speedScaleToResistance(state.conveyorSpeedScale);
    return;
  }
  if (event.code === "KeyE" || event.code === "BracketRight") {
    state.conveyorSpeedScale = Math.min(2, Math.round((state.conveyorSpeedScale + 0.25) * 100) / 100);
    state.rheostat.resistance = speedScaleToResistance(state.conveyorSpeedScale);
    return;
  }
  if (event.code === "KeyR") {
    state.conveyorSpeedScale = 1;
    state.rheostat.resistance = speedScaleToResistance(state.conveyorSpeedScale);
    return;
  }

  if (event.code === "ArrowLeft" || event.code === "KeyA") {
    input.left = true;
  } else if (event.code === "ArrowRight" || event.code === "KeyD") {
    input.right = true;
  } else if (
    event.code === "Space" ||
    event.code === "ArrowUp" ||
    event.code === "KeyW"
  ) {
    event.preventDefault();
    input.jumpHeld = true;
    if (!event.repeat) {
      input.jumpPressed = true;
    }
  }
});

window.addEventListener("keyup", (event) => {
  if (event.code === "ArrowLeft" || event.code === "KeyA") {
    input.left = false;
  } else if (event.code === "ArrowRight" || event.code === "KeyD") {
    input.right = false;
  } else if (
    event.code === "Space" ||
    event.code === "ArrowUp" ||
    event.code === "KeyW"
  ) {
    input.jumpHeld = false;
  }
});

function toLogicalCoords(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * WORLD_WIDTH,
    y: ((event.clientY - rect.top) / rect.height) * WORLD_HEIGHT,
  };
}

canvas.addEventListener("pointerdown", (event) => {
  const pt = toLogicalCoords(event);
  if (isPointInDial(pt.x, pt.y)) {
    state.rheostat.dragging = true;
    canvas.setPointerCapture(event.pointerId);
    setResistanceFromPoint(state.rheostat, pt.x, pt.y);
    state.conveyorSpeedScale = resistanceToSpeedScale(state.rheostat.resistance);
  }
});

canvas.addEventListener("pointermove", (event) => {
  const pt = toLogicalCoords(event);
  state.rheostat.hovered = isPointInDial(pt.x, pt.y);
  canvas.style.cursor = state.rheostat.hovered || state.rheostat.dragging ? "grab" : "default";
  if (state.rheostat.dragging) {
    canvas.style.cursor = "grabbing";
    setResistanceFromPoint(state.rheostat, pt.x, pt.y);
    state.conveyorSpeedScale = resistanceToSpeedScale(state.rheostat.resistance);
  }
});

canvas.addEventListener("pointerup", () => {
  state.rheostat.dragging = false;
  canvas.style.cursor = state.rheostat.hovered ? "grab" : "default";
});

canvas.addEventListener("wheel", (event) => {
  const pt = toLogicalCoords(event);
  if (isPointInDial(pt.x, pt.y)) {
    event.preventDefault();
    const step = event.deltaY > 0 ? 5 : -5;
    state.rheostat.resistance = Math.max(0, Math.min(100, state.rheostat.resistance + step));
    state.conveyorSpeedScale = resistanceToSpeedScale(state.rheostat.resistance);
  }
}, { passive: false });

window.addEventListener("resize", resizeCanvas);

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    state.lastTime = performance.now();
  }
});

initEnvironment();
resizeCanvas();
updateHud({ ...state, inkDuration: INK_DURATION });
requestAnimationFrame(loop);
