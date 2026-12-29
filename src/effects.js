import { WORLD_WIDTH } from "./environment.js";

export function createEffects() {
  return {
    particles: [],
    footstepTimer: 0,
    inkTimer: 0,
  };
}

function emit(effects, particle) {
  effects.particles.push({
    ...particle,
    age: 0,
  });
}

export function emitLandingDust(effects, x, y, count = 7) {
  for (let i = 0; i < count; i += 1) {
    emit(effects, {
      x,
      y,
      vx: (Math.random() - 0.5) * 90,
      vy: -25 - Math.random() * 65,
      size: 1.5 + Math.random() * 3,
      life: 0.35 + Math.random() * 0.25,
      color: "#8a6c45",
      gravity: 80,
    });
  }
}

export function emitJumpInk(effects, x, y) {
  for (let i = 0; i < 4; i += 1) {
    emit(effects, {
      x,
      y,
      vx: (Math.random() - 0.5) * 65,
      vy: -20 - Math.random() * 45,
      size: 1.5 + Math.random() * 2,
      life: 0.3 + Math.random() * 0.2,
      color: "#3f2a15",
      gravity: 90,
    });
  }
}

export function updateEffects(effects, player, dt, inkOpacity) {
  if (player.grounded && Math.abs(player.vx) > 55) {
    effects.footstepTimer += dt;
    if (effects.footstepTimer >= 0.18) {
      effects.footstepTimer = 0;
      emitLandingDust(effects, player.x + player.w / 2, player.y + player.h, 2);
    }
  } else {
    effects.footstepTimer = 0;
  }

  if (inkOpacity < 0.65) {
    effects.inkTimer += dt;
    if (effects.inkTimer >= 0.3) {
      effects.inkTimer = 0;
      emit(effects, {
        x: player.x + player.w / 2 + (Math.random() - 0.5) * 20,
        y: player.y + player.h * 0.45,
        vx: (Math.random() - 0.5) * 12,
        vy: 12 + Math.random() * 18,
        size: 1 + Math.random() * 2,
        life: 0.7 + Math.random() * 0.5,
        color: "#2b1f14",
        gravity: 4,
      });
    }
  }

  let activeParticles = 0;
  for (const particle of effects.particles) {
    particle.age += dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += particle.gravity * dt;
    if (particle.age < particle.life && particle.x >= 0 && particle.x <= WORLD_WIDTH) {
      effects.particles[activeParticles] = particle;
      activeParticles += 1;
    }
  }
  effects.particles.length = activeParticles;
}

export function renderEffects(ctx, effects) {
  ctx.save();
  for (const particle of effects.particles) {
    ctx.globalAlpha = 1 - particle.age / particle.life;
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
