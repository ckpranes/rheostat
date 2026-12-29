// Phase 3: Player character sprite, gravity, jumping, and ground detection

import { WORLD_WIDTH, platforms, conveyors } from "./environment.js";

const GRAVITY = 1350;
const MOVE_SPEED = 240;
const JUMP_VELOCITY = -520;
const MAX_FALL_SPEED = 850;
const COYOTE_TIME = 0.1;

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
    walkCycle: 0,
    onConveyor: null,
  };
}

export function updatePlayer(player, input, dt) {
  // Horizontal movement
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (moveDir !== 0) {
    player.facing = moveDir;
  }

  const conveyorVx = player.onConveyor ? player.onConveyor.speed * player.onConveyor.dir : 0;
  player.vx = moveDir * MOVE_SPEED + conveyorVx;

  // Coyote time tracking
  if (player.grounded) {
    player.coyoteTimer = COYOTE_TIME;
  } else {
    player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
  }

  // Jumping
  if (input.jumpPressed && player.coyoteTimer > 0) {
    player.vy = JUMP_VELOCITY;
    player.grounded = false;
    player.coyoteTimer = 0;
    player.onConveyor = null;
  }
  input.jumpPressed = false;

  // Gravity
  player.vy = Math.min(player.vy + GRAVITY * dt, MAX_FALL_SPEED);

  // Move horizontally & clamp to manuscript frame
  player.x += player.vx * dt;
  const minX = 28;
  const maxX = WORLD_WIDTH - 28 - player.w;
  if (player.x < minX) player.x = minX;
  if (player.x > maxX) player.x = maxX;

  // Move vertically & detect ground (platforms + conveyors)
  const prevBottom = player.y + player.h;
  player.y += player.vy * dt;
  const newBottom = player.y + player.h;

  player.grounded = false;
  player.onConveyor = null;

  if (player.vy >= 0) {
    const surfaces = [
      ...platforms.map((p) => ({ x: p.x, y: p.y, w: p.w, conveyor: null })),
      ...conveyors.map((c) => ({ x: c.x, y: c.y, w: c.w, conveyor: c })),
    ];

    for (const s of surfaces) {
      const overlapsX = player.x + player.w - 4 > s.x && player.x + 4 < s.x + s.w;
      const crossedTop = prevBottom <= s.y + 8 && newBottom >= s.y;
      if (overlapsX && crossedTop) {
        player.y = s.y - player.h;
        player.vy = 0;
        player.grounded = true;
        player.onConveyor = s.conveyor;
        break;
      }
    }
  }

  // Walk animation cycle
  if (player.grounded && moveDir !== 0) {
    player.walkCycle += dt * 12;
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
