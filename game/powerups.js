import { clamp, distance } from '../core.js';

export const POWERUPS = {
  repair: { color: '#c4e38b', repair: 30 },
  rockets: { color: '#ffc17a' },
  shield: { color: '#83d7ed', duration: 5 },
  rapidFire: { color: '#ecb0ed', duration: 10, fireRate: 1.5, heat: .5 },
  doubleCannon: { color: '#f0d477', duration: 10, offset: 17 },
  basicRockets: { color: '#f39e79', ammo: 10, speed: 1100, forward: 24, offset: 32, tubeSpacing: 3 },
  incendiary: { color: '#ff9254', duration: 10, burnDuration: 3, burnDamage: 1 },
  minigun: { color: '#83e1bc', duration: 10, fireRate: 75, spinUp: .6, spinDown: .4, damage: .5, spread: 3 }
};
export const POWERUP_DROPS = { enemy: .3, crate: .5, boss: 1 };
export const POWERUP_REPAIR_BIAS = { healthThreshold: .5, criticalHealth: .25, maxChance: .5 };
export const PICKUP_HOOK_RANGE = 120, PICKUP_HOOK_TIME = .18, PICKUP_RETRIEVAL_TIME = 1;
export const PICKUP_HOOK_CAPACITY = 3;

export function basicRocketTubeOffset(side, tube, offset = POWERUPS.basicRockets.offset) {
  const rack = POWERUPS.basicRockets;
  return side * (offset + (tube - (rack.ammo / 2 - 1) / 2) * rack.tubeSpacing);
}

export function canUsePowerup(item, player) {
  if (!Object.hasOwn(POWERUPS, item.type)) throw new Error(`Unknown power-up type: ${item.type}`);
  return (item.type !== 'repair' || player.health < player.maxHealth) && (item.type !== 'rockets' || player.rockets < player.maxRockets)
    && (item.type !== 'basicRockets' || player.basicRockets < POWERUPS.basicRockets.ammo);
}

export function createPowerups(runtime) {
  const { g, sound, t } = runtime;
  function dropPowerup(source, chance) {
    if (g.testRange || g.mode === 'tutorial' || g.state !== 'playing' || Math.random() >= chance) return;
    const types = Object.keys(POWERUPS), others = types.filter(type => type !== 'repair');
    const health = g.player.health / g.player.maxHealth, bias = POWERUP_REPAIR_BIAS;
    const urgency = clamp((bias.healthThreshold - health) / (bias.healthThreshold - bias.criticalHealth), 0, 1);
    const baseChance = 1 / types.length, repairChance = baseChance + (bias.maxChance - baseChance) * urgency;
    const roll = Math.random();
    const type = roll < repairChance ? 'repair' : others[Math.floor((roll - repairChance) / (1 - repairChance) * others.length)];
    g.pickups.push({ type, x: clamp(source.x, 40, g.world.width - 40), y: clamp(source.y, 120, g.world.height - 60), life: 25 });
  }
  function updatePowerups(dt, move) {
    const p = g.player;
    p.pickupTargets = p.pickupTargets.filter(item => g.pickups.includes(item));
    for (const item of g.pickups) if (!p.pickupTargets.includes(item)) item.life -= dt;
    g.pickups = g.pickups.filter(item => p.pickupTargets.includes(item) || item.life > 0);
    while (p.pickupTargets.length < PICKUP_HOOK_CAPACITY) {
      let nearest = PICKUP_HOOK_RANGE, target = null;
      for (const item of g.pickups) {
        if (p.pickupTargets.includes(item)) continue;
        const d = distance(p, item);
        if (d <= nearest && canUsePowerup(item, p)) { target = item; nearest = d; }
      }
      if (!target) break;
      let slot = 0;
      while (p.pickupTargets.some(item => item.hookSlot === slot)) slot++;
      target.hookSlot = slot; target.pickupProgress = 0; target.pickupHookTime = 0;
      target.hookVx = p.vx; target.hookVy = p.vy;
      p.pickupTargets.push(target);
    }
    const still = Math.hypot(move.x, move.y) < .05 && Math.hypot(p.vx, p.vy) < 20 && p.dashTime <= 0;
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const item of [...p.pickupTargets]) {
      item.pickupHookTime = Math.min(PICKUP_HOOK_TIME, item.pickupHookTime + dt);
      const definition = POWERUPS[item.type], offsetX = item.hookSlot === 0 ? 0 : item.hookSlot === 1 ? -50 : 50;
      const anchorX = p.x, anchorY = p.y + 6, ropeLength = 72 + 48 * (1 - item.pickupHookTime / PICKUP_HOOK_TIME);
      const restX = anchorX + offsetX, restY = anchorY + (offsetX === 0 ? 52 : 40);
      const targetX = restX - clamp(p.vx * .13, -36, 36), targetY = restY - clamp(p.vy * .05, -14, 14);
      if (reduced) {
        item.x = restX; item.y = restY; item.hookVx = 0; item.hookVy = 0;
      } else {
        const damping = Math.exp(-5 * dt);
        item.hookVx = (item.hookVx + (targetX - item.x) * 28 * dt) * damping;
        item.hookVy = (item.hookVy + (targetY - item.y) * 28 * dt) * damping;
        item.x += item.hookVx * dt; item.y += item.hookVy * dt;
        const dx = item.x - anchorX, dy = item.y - anchorY, length = Math.hypot(dx, dy);
        if (length > ropeLength) {
          item.x = anchorX + dx / length * ropeLength; item.y = anchorY + dy / length * ropeLength;
          const outward = ((item.hookVx - p.vx) * dx + (item.hookVy - p.vy) * dy) / length;
          if (outward > 0) { item.hookVx -= dx / length * outward; item.hookVy -= dy / length * outward; }
        }
      }
      item.pickupProgress = still && canUsePowerup(item, p) && item.pickupHookTime >= PICKUP_HOOK_TIME ? Math.min(1, item.pickupProgress + dt / PICKUP_RETRIEVAL_TIME) : 0;
      if (item.pickupProgress < 1) continue;
      if (item.type === 'repair') p.health = Math.min(p.maxHealth, p.health + definition.repair);
      if (item.type === 'rockets') { p.rockets = p.maxRockets; p.rocketTimer = 0; }
      if (item.type === 'shield') p.shieldTime = definition.duration;
      if (item.type === 'rapidFire') p.rapidFireTime = definition.duration;
      if (item.type === 'doubleCannon') p.doubleCannonTime = definition.duration;
      if (item.type === 'incendiary') p.incendiaryTime = definition.duration;
      if (item.type === 'minigun') p.minigunTime = definition.duration;
      if (item.type === 'basicRockets') { p.basicRockets = definition.ammo; p.basicRocketSide = -1; }
      runtime.recordStatistics('powerupsCollected');
      runtime.float(t(`powerup.${item.type}`), item.x, item.y - 26, definition.color, true);
      runtime.burst(item.x, item.y, definition.color, 15, .5); sound.play('pickup');
      g.pickups = g.pickups.filter(pickup => pickup !== item);
      p.pickupTargets = p.pickupTargets.filter(pickup => pickup !== item);
      runtime.updateHud();
    }
  }
  return { dropPowerup, updatePowerups };
}
