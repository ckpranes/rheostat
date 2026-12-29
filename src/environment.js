// Phase 2: Manuscript environment data, animation, and rendering

export const WORLD_WIDTH = 960;
export const WORLD_HEIGHT = 540;

export const levels = {
  1: {
    title: "Level I — Rheostat Tutorial",
    platforms: [
      { x: 40, y: 468, w: 880, h: 32, style: "timber" },
      { x: 380, y: 342, w: 200, h: 20, style: "brass" },
    ],
    conveyors: [
      { x: 90, y: 444, w: 320, h: 20, speed: 65, dir: 1, offset: 0 },
    ],
    goal: { x: 380, y: 342, w: 200, h: 20, style: "brass" },
    tasks: [
      { type: "conveyor", conveyorIndex: 0, label: "Ride the single conveyor" },
      { type: "resistance", label: "Adjust the rheostat" },
      { type: "goal", label: "Reach the center ledge" },
    ],
  },
  2: {
    title: "Level II — Dual Conveyor Challenge",
    platforms: [
      { x: 40, y: 468, w: 880, h: 32, style: "timber" },
      { x: 390, y: 342, w: 110, h: 18, style: "brass" },
      { x: 700, y: 280, w: 150, h: 18, style: "brass" },
    ],
    conveyors: [
      { x: 90, y: 444, w: 300, h: 20, speed: 72, dir: 1, offset: 0 },
      { x: 520, y: 380, w: 320, h: 18, speed: 86, dir: -1, offset: 0 },
    ],
    goal: { x: 700, y: 280, w: 150, h: 18, style: "brass" },
    tasks: [
      { type: "conveyor", conveyorIndex: 0, label: "Ride the lower conveyor" },
      { type: "conveyor", conveyorIndex: 1, label: "Transfer to the upper conveyor" },
      { type: "goal", label: "Reach the upper exit ledge" },
    ],
  },
  3: {
    title: "Level III — Advanced Gear Puzzle",
    platforms: [
      { x: 40, y: 468, w: 880, h: 32, style: "timber" },
      { x: 350, y: 342, w: 65, h: 16, style: "brass" },
      { x: 650, y: 266, w: 50, h: 16, style: "brass" },
      { x: 810, y: 200, w: 110, h: 18, style: "brass" },
    ],
    conveyors: [
      { x: 90, y: 444, w: 240, h: 20, speed: 76, dir: 1, offset: 0 },
      { x: 430, y: 370, w: 210, h: 18, speed: 94, dir: -1, offset: 0 },
      { x: 700, y: 300, w: 200, h: 16, speed: 112, dir: 1, offset: 0 },
    ],
    goal: { x: 810, y: 200, w: 110, h: 18, style: "brass" },
    tasks: [
      { type: "conveyor", conveyorIndex: 0, label: "Ride the lower belt" },
      { type: "conveyor", conveyorIndex: 1, label: "Transfer to the middle belt" },
      { type: "conveyor", conveyorIndex: 2, label: "Reach the upper belt" },
      { type: "reverse", label: "Reverse the rheostat to transfer momentum" },
      { type: "goal", label: "Land on the final gear-side ledge" },
    ],
  },
};

export const platforms = [];
export const conveyors = [];
export let currentLevel = 1;
export let tutorialLedge = levels[1].goal;

export function loadLevel(levelId) {
  const level = levels[levelId];
  if (!level) {
    throw new RangeError(`Unknown level: ${levelId}`);
  }

  platforms.splice(0, platforms.length, ...level.platforms.map((platform) => ({ ...platform })));
  conveyors.splice(0, conveyors.length, ...level.conveyors.map((conveyor) => ({ ...conveyor })));
  currentLevel = levelId;
  tutorialLedge = platforms.find(
    (platform) => platform.x === level.goal.x && platform.y === level.goal.y
  );
  return level;
}

loadLevel(1);

const scenery = {
  pillars: [
    { x: 88, top: 82, bottom: 468, w: 14 },
    { x: 858, top: 82, bottom: 468, w: 14 },
  ],
};

// Offscreen parchment texture cached once so the loop stays fast
let parchmentCanvas = null;

function createParchmentTexture() {
  const off = document.createElement("canvas");
  off.width = WORLD_WIDTH;
  off.height = WORLD_HEIGHT;
  const octx = off.getContext("2d");

  // Warm parchment base gradient
  const base = octx.createRadialGradient(
    WORLD_WIDTH * 0.5,
    WORLD_HEIGHT * 0.45,
    60,
    WORLD_WIDTH * 0.5,
    WORLD_HEIGHT * 0.5,
    WORLD_WIDTH * 0.68
  );
  base.addColorStop(0, "#f5ead2");
  base.addColorStop(0.55, "#ead7b0");
  base.addColorStop(1, "#d5ba86");
  octx.fillStyle = base;
  octx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Subtle deterministic paper grain
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 2600; i += 1) {
    const x = rand() * WORLD_WIDTH;
    const y = rand() * WORLD_HEIGHT;
    const alpha = 0.02 + rand() * 0.035;
    octx.fillStyle = rand() > 0.5 ? `rgba(110, 78, 42, ${alpha})` : `rgba(255, 248, 230, ${alpha})`;
    octx.fillRect(x, y, 2, 2);
  }

  // Faint manuscript ruled lines
  octx.strokeStyle = "rgba(120, 88, 52, 0.14)";
  octx.lineWidth = 1;
  octx.beginPath();
  for (let y = 64; y < WORLD_HEIGHT - 36; y += 28) {
    octx.moveTo(48, y);
    octx.lineTo(WORLD_WIDTH - 48, y);
  }
  octx.stroke();

  // Double-line illuminated border frame
  octx.strokeStyle = "rgba(92, 63, 34, 0.55)";
  octx.lineWidth = 2;
  octx.strokeRect(18, 18, WORLD_WIDTH - 36, WORLD_HEIGHT - 36);
  octx.strokeStyle = "rgba(92, 63, 34, 0.32)";
  octx.lineWidth = 1;
  octx.strokeRect(24, 24, WORLD_WIDTH - 48, WORLD_HEIGHT - 48);

  // Subtle compass / astrolabe watermark in center
  const cx = WORLD_WIDTH / 2;
  const cy = WORLD_HEIGHT * 0.42;
  octx.save();
  octx.strokeStyle = "rgba(105, 74, 42, 0.14)";
  octx.lineWidth = 1.25;
  octx.beginPath();
  octx.arc(cx, cy, 128, 0, Math.PI * 2);
  octx.stroke();
  octx.beginPath();
  octx.arc(cx, cy, 108, 0, Math.PI * 2);
  octx.stroke();
  octx.beginPath();
  octx.moveTo(cx - 148, cy);
  octx.lineTo(cx + 148, cy);
  octx.moveTo(cx, cy - 148);
  octx.lineTo(cx, cy + 148);
  octx.stroke();
  octx.restore();

  // Aged vignette around edges
  const vignette = octx.createRadialGradient(
    WORLD_WIDTH * 0.5,
    WORLD_HEIGHT * 0.5,
    WORLD_WIDTH * 0.3,
    WORLD_WIDTH * 0.5,
    WORLD_HEIGHT * 0.5,
    WORLD_WIDTH * 0.72
  );
  vignette.addColorStop(0, "rgba(74, 48, 22, 0)");
  vignette.addColorStop(1, "rgba(74, 48, 22, 0.28)");
  octx.fillStyle = vignette;
  octx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  return off;
}

export function initEnvironment() {
  if (!parchmentCanvas) {
    parchmentCanvas = createParchmentTexture();
  }
}

export function updateEnvironment(state, dt) {
  const speedScale = state.machineSpeedScale ?? state.conveyorSpeedScale ?? 1;
  state.envTime = (state.envTime || 0) + dt * speedScale;
  for (const c of conveyors) {
    c.offset = ((c.offset + dt * c.speed * c.dir * speedScale) % 24 + 24) % 24;
  }
}

function drawGear(ctx, gear, angle) {
  ctx.save();
  ctx.translate(gear.x, gear.y);
  ctx.rotate(angle);

  const outerR = gear.r;
  const innerR = gear.r - 6;
  const step = (Math.PI * 2) / gear.teeth;

  ctx.fillStyle = "rgba(138, 100, 56, 0.26)";
  ctx.strokeStyle = "rgba(78, 52, 26, 0.55)";
  ctx.lineWidth = 1.5;

  ctx.beginPath();
  for (let i = 0; i < gear.teeth; i += 1) {
    const a0 = i * step;
    const a1 = a0 + step * 0.25;
    const a2 = a0 + step * 0.5;
    const a3 = a0 + step * 0.75;
    if (i === 0) ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    else ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
    ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    ctx.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, gear.r * 0.42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function renderScenery(ctx) {
  // Architectural ink columns framing the manuscript stage
  for (const pillar of scenery.pillars) {
    ctx.fillStyle = "rgba(122, 88, 50, 0.18)";
    ctx.fillRect(pillar.x, pillar.top, pillar.w, pillar.bottom - pillar.top);
    ctx.strokeStyle = "rgba(74, 49, 25, 0.45)";
    ctx.lineWidth = 1.25;
    ctx.strokeRect(pillar.x, pillar.top, pillar.w, pillar.bottom - pillar.top);
  }

  // Top manuscript header flourish
  ctx.fillStyle = "rgba(74, 49, 25, 0.65)";
  ctx.font = "italic 16px Georgia, 'Times New Roman', serif";
  ctx.textAlign = "center";
  ctx.fillText(levels[currentLevel].title, WORLD_WIDTH / 2, 48);
  ctx.textAlign = "left";
}

function renderPlatforms(ctx) {
  for (const p of platforms) {
    // Grounded drop shadow
    ctx.fillStyle = "rgba(58, 38, 18, 0.22)";
    ctx.fillRect(p.x + 3, p.y + 4, p.w, p.h);

    if (p.style === "timber") {
      const grad = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
      grad.addColorStop(0, "#9e6b3f");
      grad.addColorStop(1, "#6d4525");
      ctx.fillStyle = grad;
      ctx.fillRect(p.x, p.y, p.w, p.h);

      // Ink wood grain line
      ctx.strokeStyle = "rgba(54, 32, 14, 0.35)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(p.x + 6, p.y + p.h * 0.45);
      ctx.lineTo(p.x + p.w - 6, p.y + p.h * 0.45);
      ctx.stroke();
    } else {
      const grad = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
      grad.addColorStop(0, "#c89f54");
      grad.addColorStop(1, "#8d682b");
      ctx.fillStyle = grad;
      ctx.fillRect(p.x, p.y, p.w, p.h);

      // Rivets
      ctx.fillStyle = "#4d3515";
      for (let rx = p.x + 12; rx < p.x + p.w - 8; rx += 32) {
        ctx.beginPath();
        ctx.arc(rx, p.y + p.h / 2, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.strokeStyle = "#3f2a15";
    ctx.lineWidth = 1.75;
    ctx.strokeRect(p.x, p.y, p.w, p.h);
  }
}

function renderConveyors(ctx, speedScale) {
  for (const c of conveyors) {
    const r = c.h / 2;

    // Conveyor belt body
    ctx.fillStyle = "#423428";
    ctx.beginPath();
    ctx.roundRect(c.x, c.y, c.w, c.h, r);
    ctx.fill();

    // Animated directional chevrons clipped inside the belt
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(c.x + r, c.y, c.w - c.h, c.h, 0);
    ctx.clip();

    const spacing = 24;
    const effectiveDir = c.dir * (speedScale === 0 ? 1 : Math.sign(speedScale));
    ctx.strokeStyle = speedScale === 0 ? "#8e7b62" : "#d9a959";
    ctx.lineWidth = 2;

    for (let x = c.x - spacing + c.offset; x < c.x + c.w + spacing; x += spacing) {
      const midY = c.y + c.h / 2;
      const tip = effectiveDir > 0 ? 5 : -5;
      ctx.beginPath();
      ctx.moveTo(x - tip, midY - 4);
      ctx.lineTo(x + tip, midY);
      ctx.lineTo(x - tip, midY + 4);
      ctx.stroke();
    }
    ctx.restore();

    // Belt outline
    ctx.strokeStyle = "#2b1f14";
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    ctx.roundRect(c.x, c.y, c.w, c.h, r);
    ctx.stroke();

    // Brass end rollers
    for (const rx of [c.x + r, c.x + c.w - r]) {
      ctx.fillStyle = "#b98b40";
      ctx.beginPath();
      ctx.arc(rx, c.y + r, r - 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#3f2a15";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
}

function renderRheostatGauge(ctx, speedScale) {
  const gx = WORLD_WIDTH - 210;
  const gy = 30;
  const gw = 170;
  const gh = 16;

  ctx.fillStyle = "#3f2a15";
  ctx.font = "12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  ctx.fillText(`RHEOSTAT: ${speedScale.toFixed(2)}x`, gx, gy - 6);

  // Track
  ctx.fillStyle = "rgba(66, 52, 40, 0.25)";
  ctx.strokeStyle = "#3f2a15";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(gx, gy, gw, gh, 8);
  ctx.fill();
  ctx.stroke();

  // Center zero tick
  const midX = gx + gw / 2;
  ctx.beginPath();
  ctx.moveTo(midX, gy - 2);
  ctx.lineTo(midX, gy + gh + 2);
  ctx.stroke();

  // Slider knob mapped from [-2, 2] to [gx + 8, gx + gw - 8]
  const t = (speedScale + 2) / 4;
  const knobX = gx + 8 + t * (gw - 16);
  ctx.fillStyle = speedScale === 0 ? "#8e7b62" : "#b5482f";
  ctx.beginPath();
  ctx.arc(knobX, gy + gh / 2, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

export function renderEnvironment(ctx, state) {
  if (!parchmentCanvas) {
    initEnvironment();
  }
  const speedScale = state.machineSpeedScale ?? state.conveyorSpeedScale ?? 1;
  ctx.drawImage(parchmentCanvas, 0, 0);
  renderScenery(ctx, state.envTime || 0);
  renderPlatforms(ctx);
  renderConveyors(ctx, speedScale);
  renderRheostatGauge(ctx, speedScale);
}
