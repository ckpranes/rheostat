import {
  WORLD_WIDTH,
  WORLD_HEIGHT,
  initEnvironment,
  updateEnvironment,
  renderEnvironment,
  conveyors,
  currentLevel,
  levels,
  loadLevel,
  tutorialLedge,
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
import {
  createEffects,
  emitJumpInk,
  emitLandingDust,
  updateEffects,
  renderEffects,
} from "./effects.js";

const INK_DURATION = 90;
const SPEED_RESPONSE = 8;
const MAX_LEVEL = Math.max(...Object.keys(levels).map(Number));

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
  running: false,
  lastTime: 0,
  elapsed: 0,
  envTime: 0,
  conveyorSpeedScale: 1,
  machineSpeedScale: 1,
  safetyActive: false,
  inkRemaining: INK_DURATION,
  inkOpacity: 1,
  gameOver: false,
  levelId: currentLevel,
  level: levels[currentLevel],
  visitedConveyors: [],
  rheostatAdjusted: false,
  reverseUsed: false,
  goalReached: false,
  puzzleProgress: levels[currentLevel].tasks.map(() => false),
  rheostat: createRheostat(),
  gears: createGearSystem(),
  score: 0,
  scoreAwards: new Set(),
  unlockedLevel: 1,
  maxLevel: MAX_LEVEL,
  levelComplete: false,
  mainMenu: true,
  paused: false,
  transitionAlpha: 0,
  effects: createEffects(),
  hudUpdateTimer: 0,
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

function refreshHud() {
  state.hudUpdateTimer = 0;
  updateHud({ ...state, inkDuration: INK_DURATION });
}

function awardScore(key, points) {
  if (state.scoreAwards.has(key)) {
    return;
  }
  state.scoreAwards.add(key);
  state.score += points;
}

function updatePuzzleProgress() {
  if (state.player.onConveyor) {
    const conveyorIndex = conveyors.indexOf(state.player.onConveyor);
    if (conveyorIndex !== -1) {
      state.visitedConveyors[conveyorIndex] = true;
    }
  }
  const onGoal =
    state.player.grounded &&
    state.player.y + state.player.h === tutorialLedge.y &&
    state.player.x + state.player.w > tutorialLedge.x &&
    state.player.x < tutorialLedge.x + tutorialLedge.w;
  state.goalReached = state.goalReached || onGoal;
  const progress = state.level.tasks.map((task) => {
    if (task.type === "conveyor") {
      return Boolean(state.visitedConveyors[task.conveyorIndex]);
    }
    if (task.type === "resistance") {
      return state.rheostatAdjusted;
    }
    if (task.type === "reverse") {
      return state.reverseUsed;
    }
    return state.goalReached;
  });
  progress.forEach((complete, index) => {
    if (complete && !state.puzzleProgress[index]) {
      awardScore(`level-${state.levelId}-task-${index}`, 100);
    }
  });
  state.puzzleProgress = progress;

  if (!state.levelComplete && progress.every(Boolean)) {
    state.levelComplete = true;
    state.running = false;
    state.unlockedLevel = Math.min(MAX_LEVEL, Math.max(state.unlockedLevel, state.levelId + 1));
    awardScore(
      `level-${state.levelId}-completion`,
      500 + Math.floor(state.inkRemaining * 5)
    );
  }
}

function renderScreens() {
  document.getElementById("main-menu").hidden = !state.mainMenu;
  document.getElementById("pause-menu").hidden = !state.paused;
}

function startGame() {
  state.mainMenu = false;
  state.paused = false;
  state.running = true;
  state.transitionAlpha = 1;
  state.lastTime = performance.now();
  renderScreens();
  canvas.focus();
}

function returnToMainMenu() {
  state.mainMenu = true;
  state.paused = false;
  state.running = false;
  renderScreens();
  document.getElementById("start-game").focus();
}

function selectLevel(levelId, startImmediately = true) {
  if (!levels[levelId] || levelId > state.unlockedLevel) {
    return;
  }
  const level = loadLevel(levelId);
  state.levelId = levelId;
  state.level = level;
  state.elapsed = 0;
  state.envTime = 0;
  state.conveyorSpeedScale = 1;
  state.machineSpeedScale = 1;
  state.safetyActive = false;
  state.inkRemaining = INK_DURATION;
  state.inkOpacity = 1;
  state.gameOver = false;
  state.levelComplete = false;
  state.mainMenu = !startImmediately;
  state.paused = false;
  state.running = startImmediately;
  state.rheostat = createRheostat();
  state.gears = createGearSystem(levelId);
  state.player = createPlayer();
  state.effects = createEffects();
  state.transitionAlpha = 1;
  input.left = false;
  input.right = false;
  input.jumpPressed = false;
  input.jumpHeld = false;
  state.visitedConveyors = conveyors.map(() => false);
  state.rheostatAdjusted = false;
  state.reverseUsed = false;
  state.goalReached = false;
  state.puzzleProgress = level.tasks.map(() => false);
  state.lastTime = performance.now();

  document.getElementById("level-title").textContent = level.title;
  document.querySelectorAll(".level-select button[data-level]").forEach((button) => {
    const selected = Number(button.dataset.level) === levelId;
    button.setAttribute("aria-pressed", String(selected));
  });
  renderScreens();
  refreshHud();
}

function update(dt) {
  state.elapsed += dt;
  state.hudUpdateTimer += dt;
  state.transitionAlpha = Math.max(0, state.transitionAlpha - dt * 2.5);
  state.inkRemaining = Math.max(0, state.inkRemaining - dt);
  state.inkOpacity = 0.22 + 0.78 * (state.inkRemaining / INK_DURATION);
  const speedTarget = state.safetyActive ? 0 : state.conveyorSpeedScale;
  const speedBlend = 1 - Math.exp(-SPEED_RESPONSE * dt);
  state.machineSpeedScale += (speedTarget - state.machineSpeedScale) * speedBlend;
  if (Math.abs(state.machineSpeedScale - speedTarget) < 0.001) {
    state.machineSpeedScale = speedTarget;
  }
  const wasGrounded = state.player.grounded;
  updatePlayer(state.player, input, dt, state.machineSpeedScale);
  if (!wasGrounded && state.player.grounded) {
    emitLandingDust(
      state.effects,
      state.player.x + state.player.w / 2,
      state.player.y + state.player.h,
      9
    );
  } else if (wasGrounded && state.player.vy < 0) {
    emitJumpInk(state.effects, state.player.x + state.player.w / 2, state.player.y + state.player.h);
  }
  updatePuzzleProgress();
  state.safetyActive = isPlayerInGearSafetyZone(state.player, state.gears);
  if (state.safetyActive) {
    state.machineSpeedScale = 0;
  }
  updateEnvironment(state, dt);
  updateGearSystem(state.gears, state.machineSpeedScale, dt, state.safetyActive);
  updateEffects(state.effects, state.player, dt, state.inkOpacity);
  if (state.inkRemaining === 0) {
    state.gameOver = true;
    state.running = false;
  }
  if (state.hudUpdateTimer >= 0.1 || state.gameOver || state.levelComplete) {
    refreshHud();
  }
}

function render() {
  ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  ctx.save();
  ctx.globalAlpha = state.inkOpacity;
  renderEnvironment(ctx, state);
  renderGearSystem(ctx, state.gears);
  renderPlayer(ctx, state.player, state.elapsed);
  renderEffects(ctx, state.effects);
  renderRheostatDial(ctx, state.rheostat, state.conveyorSpeedScale);
  ctx.restore();

  if (state.transitionAlpha > 0) {
    ctx.fillStyle = `rgba(28, 22, 17, ${state.transitionAlpha})`;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  }

  // Minimal ink HUD readout
  ctx.fillStyle = "#3f2a15";
  ctx.font = "13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  ctx.fillText(`FPS: ${state.fps}`, 36, 44);
  ctx.fillStyle = state.safetyActive ? "#a12f22" : "rgba(63, 42, 21, 0.72)";
  ctx.font = "bold 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  ctx.fillText(
    state.safetyActive ? "SAFETY INTERLOCK: MACHINE STOPPED" : "GEAR SAFETY: CLEAR",
    36,
    64
  );
  ctx.fillStyle = "rgba(63, 42, 21, 0.72)";
  ctx.fillText(
    state.gameOver
      ? "GAME OVER — R: Restart  •  T: Re-ink"
      : state.levelComplete
        ? "LEVEL COMPLETE — R: Replay  •  N: Next level"
        : state.mainMenu
          ? "MAIN MENU — Choose a level and start"
          : state.paused
            ? "PAUSED — P / Esc: Resume"
            : "A/D: Move  •  W/Space: Jump  •  Drag Dial or Q/E: Speed  •  R: Reset  •  P: Pause",
    36,
    WORLD_HEIGHT - 16
  );

  if (state.gameOver || state.levelComplete) {
    ctx.fillStyle = "rgba(28, 22, 17, 0.72)";
    ctx.fillRect(230, 190, 500, 150);
    ctx.fillStyle = "#f3e8d2";
    ctx.textAlign = "center";
    ctx.font = "bold 26px Georgia, 'Times New Roman', serif";
    ctx.fillText(
      state.levelComplete ? "VICTORY — LEVEL COMPLETE" : "GAME OVER — THE INK HAS FADED",
      WORLD_WIDTH / 2,
      238
    );
    ctx.font = "15px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.fillText(`Score: ${state.score}`, WORLD_WIDTH / 2, 271);
    ctx.fillText(
      state.levelComplete
        ? state.levelId < MAX_LEVEL
          ? `Level ${state.levelId + 1} unlocked — Continue above or press N`
          : "All levels complete — Press R to replay"
        : "Press R to restart or T to re-ink",
      WORLD_WIDTH / 2,
      306
    );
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
  if (state.gameOver || state.levelComplete || state.mainMenu) {
    return;
  }
  state.running = !state.running;
  state.paused = !state.running;
  renderScreens();
  state.lastTime = performance.now();
  if (state.paused) {
    document.getElementById("resume-game").focus();
  } else {
    canvas.focus();
  }
}

window.addEventListener("keydown", (event) => {
  if (event.code === "Digit1" || event.code === "Digit2" || event.code === "Digit3") {
    selectLevel(Number(event.code.slice(-1)), !state.mainMenu);
    return;
  }

  if (event.code === "KeyT" && state.gameOver) {
    state.inkRemaining = INK_DURATION;
    state.inkOpacity = 1;
    state.gameOver = false;
    state.running = true;
    state.lastTime = performance.now();
    refreshHud();
    return;
  }

  if (event.code === "KeyN" && state.levelComplete && state.levelId < MAX_LEVEL) {
    selectLevel(state.levelId + 1);
    return;
  }

  if (event.code === "KeyP" || event.code === "Escape") {
    event.preventDefault();
    togglePause();
    return;
  }

  if (event.code === "KeyQ" || event.code === "BracketLeft") {
    state.conveyorSpeedScale = Math.max(-2, Math.round((state.conveyorSpeedScale - 0.25) * 100) / 100);
    state.rheostat.resistance = speedScaleToResistance(state.conveyorSpeedScale);
    state.rheostatAdjusted = state.rheostatAdjusted || state.rheostat.resistance !== 25;
    state.reverseUsed = state.reverseUsed || state.conveyorSpeedScale < 0;
    refreshHud();
    return;
  }
  if (event.code === "KeyE" || event.code === "BracketRight") {
    state.conveyorSpeedScale = Math.min(2, Math.round((state.conveyorSpeedScale + 0.25) * 100) / 100);
    state.rheostat.resistance = speedScaleToResistance(state.conveyorSpeedScale);
    state.rheostatAdjusted = state.rheostatAdjusted || state.rheostat.resistance !== 25;
    state.reverseUsed = state.reverseUsed || state.conveyorSpeedScale < 0;
    refreshHud();
    return;
  }
  if (event.code === "KeyR") {
    if (state.gameOver || state.levelComplete) {
      selectLevel(state.levelId);
      return;
    }
    state.conveyorSpeedScale = 1;
    state.rheostat.resistance = speedScaleToResistance(state.conveyorSpeedScale);
    state.rheostatAdjusted = state.rheostatAdjusted || state.rheostat.resistance !== 25;
    refreshHud();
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
    state.rheostatAdjusted = state.rheostatAdjusted || state.rheostat.resistance !== 25;
    state.reverseUsed = state.reverseUsed || state.conveyorSpeedScale < 0;
    refreshHud();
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
    state.rheostatAdjusted = state.rheostatAdjusted || state.rheostat.resistance !== 25;
    state.reverseUsed = state.reverseUsed || state.conveyorSpeedScale < 0;
    refreshHud();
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
    state.rheostatAdjusted = state.rheostatAdjusted || state.rheostat.resistance !== 25;
    state.reverseUsed = state.reverseUsed || state.conveyorSpeedScale < 0;
    refreshHud();
  }
}, { passive: false });

window.addEventListener("resize", resizeCanvas);
document.querySelectorAll(".level-select button").forEach((button) => {
  if (!button.dataset.level) {
    return;
  }
  button.addEventListener("click", () => {
    selectLevel(Number(button.dataset.level), !state.mainMenu);
  });
});
document.querySelectorAll(".menu-levels button[data-menu-level]").forEach((button) => {
  button.addEventListener("click", () => selectLevel(Number(button.dataset.menuLevel), false));
});
document.getElementById("start-game").addEventListener("click", startGame);
document.getElementById("resume-game").addEventListener("click", togglePause);
document.getElementById("return-to-menu").addEventListener("click", returnToMainMenu);
document.getElementById("level-next").addEventListener("click", () => {
  if (state.levelComplete && state.levelId < MAX_LEVEL) {
    selectLevel(state.levelId + 1);
  }
});
document.getElementById("game-restart").addEventListener("click", () => {
  if (state.gameOver || state.levelComplete) {
    selectLevel(state.levelId);
  }
});

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    state.lastTime = performance.now();
  }
});

initEnvironment();
resizeCanvas();
renderScreens();
refreshHud();
requestAnimationFrame(loop);
