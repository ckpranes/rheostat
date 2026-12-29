// Phase 8: Gear proximity detection for the machine safety interlock

function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function getGearGuardBounds(gear) {
  const radius = gear.r + 4;
  return {
    x: gear.x - radius,
    y: gear.y - radius,
    w: radius * 2,
    h: radius * 2,
  };
}

export function isPlayerInGearSafetyZone(player, gears) {
  const safetyMargin = 24;
  return gears.some((gear) => {
    const guard = getGearGuardBounds(gear);
    const safetyZone = {
      x: guard.x - safetyMargin,
      y: guard.y - safetyMargin,
      w: guard.w + safetyMargin * 2,
      h: guard.h + safetyMargin * 2,
    };
    return overlaps(player, safetyZone);
  });
}
