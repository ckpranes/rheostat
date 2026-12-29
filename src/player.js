// Phase 4: Keyboard controls, movement physics, and solid platform collision

import { WORLD_WIDTH, WORLD_HEIGHT, platforms, conveyors } from "./environment.js";
import { getGearGuardBounds } from "./collision.js";

const GRAVITY = 1380;
const MAX_FALL_SPEED = 860;
const MAX_RUN_SPEED = 260;
const GROUND_ACCEL = 1900;
const GROUND_DECEL = 1750;
const AIR_ACCEL = 1150;
const AIR_DECEL = 420;
const JUMP_VELOCITY = -540;
const JUMP_CUT_MULTIPLIER = 0.52;
const COYOTE_TIME = 0.1;
const JUMP_BUFFER_TIME = 0.1;

export function createPlayer() {
  return {
    x: 160,
    y: 400,
    w: 28,
    h: 42,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: false,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    walkCycle: 0,
    onConveyor: null,
  };
}

function moveToward(current, target, maxDelta) {
  if (Math.abs(target - current) <= maxDelta) return target;
  return current + Math.sign(target - current) * maxDelta;
}

function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function updatePlayer(player, input, dt, conveyorSpeedScale = 1, gears = []) {
  const gearGuards = gears.map(getGearGuardBounds);

  // Horizontal input & acceleration / friction physics
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (moveDir !== 0) {
    player.facing = moveDir;
  }

  const targetVx = moveDir * MAX_RUN_SPEED;
  const accel = player.grounded
    ? moveDir !== 0
      ? GROUND_ACCEL
      : GROUND_DECEL
    : moveDir !== 0
      ? AIR_ACCEL
      : AIR_DECEL;

  player.vx = moveToward(player.vx, targetVx, accel * dt);

  // Coyote time & jump buffer
  if (player.grounded) {
    player.coyoteTimer = COYOTE_TIME;
  } else {
    player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
  }

  if (input.jumpPressed) {
    player.jumpBufferTimer = JUMP_BUFFER_TIME;
    input.jumpPressed = false;
  } else {
    player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
  }

  // Trigger jump
  if (player.jumpBufferTimer > 0 && player.coyoteTimer > 0) {
    player.vy = JUMP_VELOCITY;
    player.grounded = false;
    player.coyoteTimer = 0;
    player.jumpBufferTimer = 0;
    player.onConveyor = null;
  }

  // Variable jump height (short hop when releasing jump early)
  if (!input.jumpHeld && player.vy < 0) {
    player.vy *= Math.pow(JUMP_CUT_MULTIPLIER, dt * 12);
  }

  // Gravity
  player.vy = Math.min(player.vy + GRAVITY * dt, MAX_FALL_SPEED);

  // Horizontal movement + conveyor carry + solid platform collision
  const conveyorVx = player.onConveyor
    ? player.onConveyor.speed * player.onConveyor.dir * conveyorSpeedScale
    : 0;
  player.x += (player.vx + conveyorVx) * dt;

  for (const p of platforms) {
    if (overlaps(player, p)) {
      if (player.vx + conveyorVx > 0) {
        player.x = p.x - player.w;
      } else if (player.vx + conveyorVx < 0) {
        player.x = p.x + p.w;
      }
      player.vx = 0;
    }
  }

  for (const guard of gearGuards) {
    if (overlaps(player, guard)) {
      if (player.vx + conveyorVx > 0) {
        player.x = guard.x - player.w;
      } else if (player.vx + conveyorVx < 0) {
        player.x = guard.x + guard.w;
      }
      player.vx = 0;
    }
  }

  // Clamp to manuscript frame horizontally
  const minX = 28;
  const maxX = WORLD_WIDTH - 28 - player.w;
  if (player.x < minX) {
    player.x = minX;
    player.vx = 0;
  } else if (player.x > maxX) {
    player.x = maxX;
    player.vx = 0;
  }

  // Vertical movement + solid platform collision
  const prevBottom = player.y + player.h;
  player.y += player.vy * dt;
  const newBottom = player.y + player.h;

  player.grounded = false;
  player.onConveyor = null;

  for (const p of platforms) {
    if (overlaps(player, p)) {
      if (player.vy >= 0) {
        player.y = p.y - player.h;
        player.vy = 0;
        player.grounded = true;
      } else {
        player.y = p.y + p.h;
        player.vy = 0;
      }
    }
  }

  for (const guard of gearGuards) {
    if (overlaps(player, guard)) {
      if (player.vy >= 0) {
        player.y = guard.y - player.h;
        player.vy = 0;
        player.grounded = true;
      } else {
        player.y = guard.y + guard.h;
        player.vy = 0;
      }
    }
  }

  // Conveyor top-surface landing & carry detection
  if (player.vy >= 0 && !player.grounded) {
    for (const c of conveyors) {
      const overlapsX = player.x + player.w - 4 > c.x && player.x + 4 < c.x + c.w;
      const crossedTop = prevBottom <= c.y + 8 && newBottom >= c.y;
      if (overlapsX && crossedTop) {
        player.y = c.y - player.h;
        player.vy = 0;
        player.grounded = true;
        player.onConveyor = c;
        break;
      }
    }
  }

  // Keep player within vertical manuscript bounds
  if (player.y < 28) {
    player.y = 28;
    if (player.vy < 0) player.vy = 0;
  } else if (player.y > WORLD_HEIGHT + 60) {
    // Safety respawn if player ever falls off
    player.x = 160;
    player.y = 400;
    player.vx = 0;
    player.vy = 0;
  }

  // Walk animation cycle
  if (player.grounded && Math.abs(player.vx) > 20) {
    player.walkCycle += dt * (8 + Math.abs(player.vx) / 50);
  } else {
    player.walkCycle = 0;
  }
}

export function renderPlayer(ctx, player, time) {
  const cx = player.x + player.w / 2;
  const bob = player.grounded && player.walkCycle > 0 ? Math.abs(Math.sin(player.walkCycle)) * 2 : 0;
  const breath = player.grounded && player.walkCycle === 0 ? Math.sin(time * 3) * 0.8 : 0;

  ctx.save();
  ctx.translate(cx, player.y + player.h);
  ctx.scale(player.facing, 1);

  // Ground shadow
  if (player.grounded) {
    ctx.fillStyle = "rgba(58, 38, 18, 0.25)";
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Legs
  const stride = player.grounded ? Math.sin(player.walkCycle) * 5 : 3;
  ctx.strokeStyle = "#3f2a15";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-5, -12);
  ctx.lineTo(-5 - stride, -2);
  ctx.moveTo(5, -12);
  ctx.lineTo(5 + stride, -2);
  ctx.stroke();

  // Coat / torso (manuscript ink & rust-red tunic)
  const torsoTop = -28 - bob + breath;
  ctx.fillStyle = "#a8442c";
  ctx.strokeStyle = "#3f2a15";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-10, torsoTop, 20, 18, 5);
  ctx.fill();
  ctx.stroke();

  // Brass belt buckle
  ctx.fillStyle = "#d9a959";
  ctx.fillRect(-3, torsoTop + 11, 6, 4);

  // Head
  const headY = -35 - bob + breath;
  ctx.fillStyle = "#f2dec0";
  ctx.beginPath();
  ctx.arc(0, headY, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Brass goggle / eye
  ctx.fillStyle = "#d9a959";
  ctx.beginPath();
  ctx.arc(4, headY - 1, 3.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#3f2a15";
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.fillStyle = "#2b1f14";
  ctx.beginPath();
  ctx.arc(5, headY - 1, 1.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
