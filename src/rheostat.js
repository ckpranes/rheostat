// Phase 6: Interactive rotary brass rheostat resistance dial

import { WORLD_WIDTH } from "./environment.js";

export const DIAL = {
  x: WORLD_WIDTH - 92,
  y: 108,
  r: 36,
  minAngle: Math.PI * 0.75, // 135 deg (bottom-left)
  maxAngle: Math.PI * 2.25, // 405 deg (bottom-right)
};

export function createRheostat() {
  return {
    resistance: 25, // 0..100 Ω (default 25 Ω -> +1.00x speed)
    dragging: false,
    hovered: false,
  };
}

// Map resistance (0..100 Ω) -> conveyor speed scale (+2.00x .. -2.00x)
export function resistanceToSpeedScale(resistance) {
  const clamped = Math.max(0, Math.min(100, resistance));
  return Math.round((2 - (clamped / 100) * 4) * 100) / 100;
}

export function speedScaleToResistance(speedScale) {
  const clamped = Math.max(-2, Math.min(2, speedScale));
  return Math.round(((2 - clamped) / 4) * 100);
}

export function isPointInDial(px, py) {
  const dx = px - DIAL.x;
  const dy = py - DIAL.y;
  return dx * dx + dy * dy <= (DIAL.r + 16) * (DIAL.r + 16);
}

export function setResistanceFromPoint(rheostat, px, py) {
  const dx = px - DIAL.x;
  const dy = py - DIAL.y;
  let angle = Math.atan2(dy, dx);
  if (angle < DIAL.minAngle) {
    angle += Math.PI * 2;
  }

  // Clamp angle inside the arc gap at the bottom
  if (angle > DIAL.maxAngle) {
    const distToMax = angle - DIAL.maxAngle;
    const distToMin = DIAL.minAngle + Math.PI * 2 - angle;
    angle = distToMax < distToMin ? DIAL.maxAngle : DIAL.minAngle;
  }

  const t = (angle - DIAL.minAngle) / (DIAL.maxAngle - DIAL.minAngle);
  rheostat.resistance = Math.round(Math.max(0, Math.min(100, t * 100)));
}

export function renderRheostatDial(ctx, rheostat, speedScale) {
  const { x, y, r, minAngle, maxAngle } = DIAL;
  const t = rheostat.resistance / 100;
  const needleAngle = minAngle + t * (maxAngle - minAngle);

  ctx.save();

  // Backing plate
  ctx.fillStyle = "rgba(235, 217, 178, 0.9)";
  ctx.strokeStyle = "#3f2a15";
  ctx.lineWidth = 1.75;
  ctx.beginPath();
  ctx.roundRect(x - 62, y - 54, 124, 124, 10);
  ctx.fill();
  ctx.stroke();

  // Title
  ctx.fillStyle = "#3f2a15";
  ctx.font = "bold 11px Georgia, 'Times New Roman', serif";
  ctx.textAlign = "center";
  ctx.fillText("RHEOSTAT DIAL", x, y - 38);

  // Coiled copper resistor arc
  ctx.strokeStyle = "rgba(120, 72, 34, 0.35)";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(x, y, r, minAngle, maxAngle);
  ctx.stroke();

  // Active coil segment
  ctx.strokeStyle = speedScale === 0 ? "#8e7b62" : "#b5482f";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(x, y, r, minAngle, needleAngle);
  ctx.stroke();

  // Tick marks along arc
  ctx.strokeStyle = "#3f2a15";
  ctx.lineWidth = 1.25;
  for (let i = 0; i <= 8; i += 1) {
    const a = minAngle + (i / 8) * (maxAngle - minAngle);
    const inner = r - 10;
    const outer = i % 4 === 0 ? r + 8 : r + 4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * inner, y + Math.sin(a) * inner);
    ctx.lineTo(x + Math.cos(a) * outer, y + Math.sin(a) * outer);
    ctx.stroke();
  }

  // Brass rotary knob
  const knobGrad = ctx.createRadialGradient(x - 5, y - 5, 3, x, y, 22);
  knobGrad.addColorStop(0, rheostat.hovered || rheostat.dragging ? "#f0cf88" : "#e0b96a");
  knobGrad.addColorStop(1, "#8d682b");
  ctx.fillStyle = knobGrad;
  ctx.strokeStyle = "#3f2a15";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Indicator needle
  ctx.strokeStyle = "#2b1f14";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(needleAngle) * 18, y + Math.sin(needleAngle) * 18);
  ctx.stroke();

  // Center pin
  ctx.fillStyle = "#3f2a15";
  ctx.beginPath();
  ctx.arc(x, y, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Readouts
  ctx.fillStyle = "#3f2a15";
  ctx.font = "12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  ctx.fillText(`${rheostat.resistance} Ω`, x, y + 48);
  ctx.fillStyle = speedScale === 0 ? "#6e5c45" : "#a8442c";
  ctx.font = "bold 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  ctx.fillText(`${speedScale.toFixed(2)}x`, x, y + 63);

  ctx.restore();
}
