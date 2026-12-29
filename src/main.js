import {
  WORLD_WIDTH,
  WORLD_HEIGHT,
  initEnvironment,
  updateEnvironment,
  renderEnvironment,
} from "./environment.js";

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const MAX_DT = 0.05; // Clamp delta time to 50ms to avoid large jumps on tab switch

const state = {
  running: true,
  lastTime: 0,
  elapsed: 0,
  envTime: 0,
  fps: 0,
  fpsTimer: 0,
  frameCount: 0,
  orb: {
    x: WORLD_WIDTH / 2,
    y: 230,
    radius: 16,
    vx: 190,
    vy: 130,
  },
};

function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(WORLD_WIDTH * dpr);
  canvas.height = Math.round(WORLD_HEIGHT * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function update(dt) {
  state.elapsed += dt;
  updateEnvironment(state, dt);

  const { orb } = state;
  orb.x += orb.vx * dt;
  orb.y += orb.vy * dt;

  if (orb.x - orb.radius < 28) {
    orb.x = 28 + orb.radius;
    orb.vx *= -1;
  } else if (orb.x + orb.radius > WORLD_WIDTH - 28) {
    orb.x = WORLD_WIDTH - 28 - orb.radius;
    orb.vx *= -1;
  }

  if (orb.y - orb.radius < 56) {
    orb.y = 56 + orb.radius;
    orb.vy *= -1;
  } else if (orb.y + orb.radius > 444) {
    orb.y = 444 - orb.radius;
    orb.vy *= -1;
  }
}

function render() {
  ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  renderEnvironment(ctx, state);

  // Brass indicator orb verifying active game loop
  const { orb } = state;
  ctx.fillStyle = "#b5482f";
  ctx.beginPath();
  ctx.arc(orb.x, orb.y, orb.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#3f2a15";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Minimal ink HUD readout
  ctx.fillStyle = "#3f2a15";
  ctx.font = "13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  ctx.fillText(`FPS: ${state.fps}`, 36, 44);
  ctx.fillText(`Time: ${state.elapsed.toFixed(1)}s`, 112, 44);
  ctx.fillStyle = "rgba(63, 42, 21, 0.72)";
  ctx.fillText(
    state.running ? "Space / P: Pause" : "PAUSED — Space / P: Resume",
    36,
    WORLD_HEIGHT - 16
  );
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
  state.running = !state.running;
  state.lastTime = performance.now();
}

window.addEventListener("keydown", (event) => {
  if (event.code === "Space" || event.code === "KeyP") {
    event.preventDefault();
    togglePause();
  }
});

window.addEventListener("resize", resizeCanvas);

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    state.lastTime = performance.now();
  }
});

initEnvironment();
resizeCanvas();
requestAnimationFrame(loop);
