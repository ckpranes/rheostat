// Phase 11: Three meshed tutorial gears with tooth-ratio momentum transfer

const INERTIA_RESPONSE = 4.5; // How quickly gears chase their target angular velocity

export function createGearSystem() {
  // The rheostat drives a compact three-gear train.
  return [
    {
      id: "driver",
      x: 150,
      y: 132,
      r: 36,
      teeth: 12,
      angle: 0,
      omega: 0,
      parent: null,
      coupling: "motor",
    },
    {
      id: "idlerA",
      x: 204,
      y: 154,
      r: 22,
      teeth: 8,
      angle: 0,
      omega: 0,
      parent: "driver",
      coupling: "mesh", // Reverses rotation & scales by tooth ratio
    },
    {
      id: "idlerB",
      x: 252,
      y: 132,
      r: 30,
      teeth: 10,
      angle: 0,
      omega: 0,
      parent: "idlerA",
      coupling: "mesh",
    },
  ];
}

export function updateGearSystem(gears, speedScale, dt, emergencyStop = false) {
  if (emergencyStop) {
    for (const gear of gears) {
      gear.omega = 0;
    }
    return;
  }

  const byId = new Map(gears.map((g) => [g.id, g]));
  const baseOmega = speedScale * 1.4; // rad/s for the driver gear

  for (const gear of gears) {
    let targetOmega = baseOmega;
    if (gear.parent) {
      const parent = byId.get(gear.parent);
      const ratio = parent.teeth / gear.teeth;
      targetOmega = gear.coupling === "mesh" ? -parent.omega * ratio : parent.omega * ratio;
    }

    // Smooth rotational inertia / momentum transfer
    const blend = 1 - Math.exp(-INERTIA_RESPONSE * dt);
    gear.omega += (targetOmega - gear.omega) * blend;
    gear.angle += gear.omega * dt;
  }
}

function drawGear(ctx, gear) {
  ctx.save();
  ctx.translate(gear.x, gear.y);
  ctx.rotate(gear.angle);

  const outerR = gear.r;
  const innerR = gear.r - 6;
  const step = (Math.PI * 2) / gear.teeth;

  ctx.fillStyle = gear.coupling === "motor" ? "rgba(181, 72, 47, 0.28)" : "rgba(148, 108, 56, 0.28)";
  ctx.strokeStyle = "rgba(63, 42, 21, 0.65)";
  ctx.lineWidth = 1.6;

  ctx.beginPath();
  for (let i = 0; i < gear.teeth; i += 1) {
    const a0 = i * step;
    const a1 = a0 + step * 0.24;
    const a2 = a0 + step * 0.5;
    const a3 = a0 + step * 0.74;
    if (i === 0) ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    else ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
    ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    ctx.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner hub & spokes
  ctx.beginPath();
  ctx.arc(0, 0, gear.r * 0.44, 0, Math.PI * 2);
  ctx.stroke();

  for (let s = 0; s < 3; s += 1) {
    const sa = (s * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(Math.cos(sa) * gear.r * 0.16, Math.sin(sa) * gear.r * 0.16);
    ctx.lineTo(Math.cos(sa) * gear.r * 0.44, Math.sin(sa) * gear.r * 0.44);
    ctx.stroke();
  }

  // Brass axle pin
  ctx.fillStyle = "#b98b40";
  ctx.beginPath();
  ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

export function renderGearSystem(ctx, gears) {
  for (const gear of gears) {
    drawGear(ctx, gear);
  }
}
