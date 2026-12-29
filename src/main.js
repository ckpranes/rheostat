const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const LOGICAL_WIDTH = 960;
const LOGICAL_HEIGHT = 540;
const MAX_DT = 0.05; // Clamp delta time to 50ms to avoid large jumps on tab switch

const state = {
  running: true,
  lastTime: 0,
  elapsed: 0,
  fps: 0,
  fpsTimer: 0,
  frameCount: 0,
  orb: {
    x: LOGICAL_WIDTH / 2,
    y: LOGICAL_HEIGHT / 2,
    radius: 18,
    vx: 220,
    vy: 150,
  },
};

function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(LOGICAL_WIDTH * dpr);
  canvas.height = Math.round(LOGICAL_HEIGHT * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function update(dt) {
  state.elapsed += dt;

  const { orb } = state;
  orb.x += orb.vx * dt;
  orb.y += orb.vy * dt;

  if (orb.x - orb.radius < 0) {
    orb.x = orb.radius;
    orb.vx *= -1;
  } else if (orb.x + orb.radius > LOGICAL_WIDTH) {
    orb.x = LOGICAL_WIDTH - orb.radius;
    orb.vx *= -1;
  }

  if (orb.y - orb.radius < 0) {
    orb.y = orb.radius;
    orb.vy *= -1;
  } else if (orb.y + orb.radius > LOGICAL_HEIGHT) {
    orb.y = LOGICAL_HEIGHT - orb.radius;
    orb.vy *= -1;
  }
}

function renderGrid() {
  const step = 48;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
  ctx.lineWidth = 1;
  ctx.beginPath();

  for (let x = step; x < LOGICAL_WIDTH; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, LOGICAL_HEIGHT);
  }
  for (let y = step; y < LOGICAL_HEIGHT; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(LOGICAL_WIDTH, y);
  }

  ctx.stroke();
}

function render() {
  ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  renderGrid();

  // Demo moving object to verify the game loop
  const { orb } = state;
  ctx.fillStyle = "#58a6ff";
  ctx.beginPath();
  ctx.arc(orb.x, orb.y, orb.radius, 0, Math.PI * 2);
  ctx.fill();

  // Minimal HUD readout
  ctx.fillStyle = "#e6edf3";
  ctx.font = "14px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  ctx.fillText(`FPS: ${state.fps}`, 18, 28);
  ctx.fillText(`Time: ${state.elapsed.toFixed(1)}s`, 18, 48);
  ctx.fillStyle = "rgba(230, 237, 243, 0.65)";
  ctx.fillText(
    state.running ? "Space / P: Pause" : "PAUSED — Space / P: Resume",
    18,
    LOGICAL_HEIGHT - 18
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

resizeCanvas();
requestAnimationFrame(loop);
