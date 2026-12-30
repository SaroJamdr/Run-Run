import { GameEngine } from './engine';
import {
  BoostPad,
  Coin,
  FloatingText,
  getOutfitById,
  Obstacle,
  Particle,
  PowerUp,
  SceneryProp,
  WORLD,
} from './types';

interface ProjectedPoint {
  sx: number;
  sy: number;
  scale: number;
  visible: boolean;
}

function lerpColor(a: string, b: string, t: number): string {
  const c1 = parseInt(a.slice(1), 16);
  const c2 = parseInt(b.slice(1), 16);
  const r1 = (c1 >> 16) & 255;
  const g1 = (c1 >> 8) & 255;
  const b1 = c1 & 255;
  const r2 = (c2 >> 16) & 255;
  const g2 = (c2 >> 8) & 255;
  const b2 = c2 & 255;
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const bl = Math.round(b1 + (b2 - b1) * t);
  return `rgb(${r},${g},${bl})`;
}

function lerp3Color(a: string, b: string, c: string, t: number): string {
  if (t <= 0.5) return lerpColor(a, b, t * 2);
  return lerpColor(b, c, (t - 0.5) * 2);
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export class GameRenderer {
  private width = 1280;
  private height = 720;
  private horizonY = 230;
  private fov = 420;
  private camHeight = 4.4;
  private camOffsetX = 0;

  public resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    const isPortrait = height > width;
    this.horizonY = isPortrait ? height * 0.36 : height * 0.30;

    // Fit full 3-lane road width on portrait screens while keeping heroic character scale on desktop
    const maxFovByHeight = height * 0.53;
    const maxFovByWidth = (width / 7.6) * WORLD.PLAYER_Z;
    this.fov = Math.min(maxFovByHeight, maxFovByWidth);

    const scaleAtPlayer = this.fov / WORLD.PLAYER_Z;
    const targetFeetY = isPortrait ? height * 0.72 : height * 0.80;
    this.camHeight = Math.max(3.6, Math.min(6.4, (targetFeetY - this.horizonY) / scaleAtPlayer));
  }

  private project(wx: number, wy: number, wz: number): ProjectedPoint {
    if (wz <= 0.15) {
      return { sx: 0, sy: 0, scale: 0, visible: false };
    }
    const scale = this.fov / wz;
    const sx = this.width * 0.5 + (wx - this.camOffsetX) * scale;
    const sy = this.horizonY + (this.camHeight - wy) * scale;
    return { sx, sy, scale, visible: true };
  }

  private getCycleValue(engine: GameEngine): number {
    if (engine.timeMode === 'day') return 0;
    if (engine.timeMode === 'sunset') return 0.5;
    if (engine.timeMode === 'night') return 1;
    // Auto cycles smoothly Day (0) -> Sunset (0.5) -> Night (1) -> back
    return (Math.sin(engine.distance * 0.0042 - Math.PI * 0.5) + 1) * 0.5;
  }

  public render(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    const w = this.width;
    const h = this.height;

    const trackFactor = h > w ? 0.38 : 0.22;
    const targetCamX = engine.player.x * WORLD.LANE_WIDTH * trackFactor;
    this.camOffsetX += (targetCamX - this.camOffsetX) * 0.14;

    let shakeX = 0;
    let shakeY = 0;
    if (engine.shakeTime > 0) {
      const mag = engine.shakeIntensity * (engine.shakeTime / 0.42);
      shakeX = (Math.random() - 0.5) * mag * 2;
      shakeY = (Math.random() - 0.5) * mag * 2;
    }

    ctx.save();
    ctx.translate(shakeX, shakeY);

    // 0 = bright day, 0.5 = golden sunset, 1 = starry night
    const cycle = this.getCycleValue(engine);

    // 1. Sky, Sun/Moon, Stars, Clouds & Skyline
    this.drawSky(ctx, w, h, cycle, engine);

    // 2. Ground plane, Sidewalks & Road
    this.drawGroundAndRoad(ctx, w, h, cycle, engine);

    // 2b. Monsoon wet road reflections & puddles
    if (engine.biomeId === 'monsoon') {
      this.drawMonsoonPuddles(ctx, engine);
    }

    // 2c. Subtle Best-Distance road marker ahead when beating a prior run (>25m)
    if (engine.bestDistance > 25 && engine.state !== 'TITLE_MENU') {
      this.drawBestMarker(ctx, engine);
    }

    // 3. Boost Jump Pads directly on the asphalt surface
    for (const pad of engine.boostPads) {
      if (pad.z > 0.6 && pad.z < WORLD.SPAWN_Z + 4) {
        this.drawBoostPad(ctx, pad, engine.time);
      }
    }

    // 4. Overhead festive string lights / bunting wires
    this.drawOverheadLights(ctx, engine, cycle);

    // 5. Depth-sorted world drawables (scenery, obstacles, power-ups, coins, player)
    type DrawItem = { z: number; draw: () => void };
    const queue: DrawItem[] = [];

    for (const prop of engine.scenery) {
      const backZ = prop.z + (prop.kind === 'building' ? prop.depth : 0.8);
      if (backZ > 0.22 && prop.z < WORLD.SPAWN_Z + 12) {
        queue.push({
          z: prop.kind === 'building' ? Math.max(0.25, prop.z + prop.depth * 0.48) : prop.z,
          draw: () => this.drawSceneryProp(ctx, prop, cycle),
        });
      }
    }

    for (const obs of engine.obstacles) {
      if (!obs.shattered && obs.z > 0.6 && obs.z < WORLD.SPAWN_Z + 14) {
        queue.push({
          z: obs.z,
          draw: () => this.drawObstacle(ctx, obs, engine.time, cycle),
        });
      }
    }

    for (const pu of engine.powerUps) {
      if (pu.z > 0.6 && pu.z < WORLD.SPAWN_Z + 2) {
        queue.push({
          z: pu.z,
          draw: () => this.drawPowerUp(ctx, pu, engine.time),
        });
      }
    }

    for (const coin of engine.coins) {
      if (coin.z > 0.6 && coin.z < WORLD.SPAWN_Z + 2) {
        queue.push({
          z: coin.z,
          draw: () => this.drawCoin(ctx, coin, engine.time, cycle),
        });
      }
    }

    queue.push({
      z: engine.player.isGrounded ? WORLD.PLAYER_Z : WORLD.PLAYER_Z - 0.45,
      draw: () => this.drawPlayer(ctx, engine, cycle),
    });

    queue.sort((a, b) => b.z - a.z);
    for (const item of queue) {
      item.draw();
    }

    // 6. Particles
    for (const p of engine.particles) {
      this.drawParticle(ctx, p);
    }

    // 7. World-space floating score & bonus popups
    for (const ft of engine.floatingTexts) {
      this.drawFloatingText(ctx, ft);
    }

    // 8. High-speed or boost wind lines
    if (engine.state === 'PLAYING' && (engine.speed > WORLD.BASE_SPEED + 7 || engine.player.boostTimer > 0)) {
      this.drawSpeedLines(ctx, w, h, engine);
    }

    // 8b. Monsoon slanted rain overlay (lightweight & non-glaring)
    if (engine.biomeId === 'monsoon') {
      this.drawMonsoonRain(ctx, w, h, engine.time);
    }

    // 8c. Special Skill world & screen effects
    if (engine.shockwaveAlpha > 0.01 && engine.shockwaveZ > 0) {
      this.drawShockwave(ctx, engine);
    }
    if (engine.activeSkill !== null && engine.state === 'PLAYING') {
      this.drawSkillOverlay(ctx, w, h, engine);
    }

    // 9. Brief impact flash on game over crash
    if (engine.state === 'GAME_OVER' && engine.player.crashTimer < 0.28) {
      const alpha = (1 - engine.player.crashTimer / 0.28) * 0.42;
      ctx.fillStyle = `rgba(255, 240, 220, ${alpha.toFixed(3)})`;
      ctx.fillRect(-30, -30, w + 60, h + 60);
    }

    ctx.restore();
  }

  private drawSky(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    cycle: number,
    engine: GameEngine
  ): void {
    const biome = engine.biomeId;
    let topColor = lerp3Color('#38BDF8', '#1E3A8A', '#0B1120', cycle);
    let midColor = lerp3Color('#93C5FD', '#EC4899', '#1E293B', cycle);
    let horColor = lerp3Color('#FEF3C7', '#FB923C', '#312E81', cycle);

    if (biome === 'bazaar') {
      topColor = lerpColor(topColor, '#B45309', 0.42);
      midColor = lerpColor(midColor, '#F59E0B', 0.35);
      horColor = lerpColor(horColor, '#FDE68A', 0.32);
    } else if (biome === 'monsoon') {
      topColor = '#1E3A5F';
      midColor = '#475569';
      horColor = '#94A3B8';
    } else if (biome === 'festival') {
      topColor = '#1E1B4B';
      midColor = '#4C1D95';
      horColor = '#7E22CE';
    }

    const grad = ctx.createLinearGradient(0, 0, 0, this.horizonY + 10);
    grad.addColorStop(0, topColor);
    grad.addColorStop(0.58, midColor);
    grad.addColorStop(1, horColor);
    ctx.fillStyle = grad;
    ctx.fillRect(-24, -24, w + 48, this.horizonY + 40);

    // Floating warm sky lanterns during Festival Night
    if (biome === 'festival') {
      for (let i = 0; i < 8; i++) {
        const lx = (((i * 0.145) + engine.time * 0.008 * (i % 2 === 0 ? 1 : -1) + 1) % 1) * w;
        const ly = this.horizonY * (0.24 + (i % 3) * 0.18) + Math.sin(engine.time * 1.4 + i) * 7;
        const lr = 4 + (i % 2) * 2.5;
        ctx.save();
        ctx.fillStyle = 'rgba(251, 146, 60, 0.22)';
        ctx.beginPath();
        ctx.arc(lx, ly, lr * 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FDBA74';
        ctx.beginPath();
        ctx.ellipse(lx, ly, lr * 0.72, lr, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Twinkling stars at sunset->night
    if (cycle > 0.48) {
      const starAlphaBase = Math.min(1, (cycle - 0.48) / 0.42);
      ctx.fillStyle = '#F8FAFC';
      for (const s of engine.stars) {
        const twinkle = 0.5 + 0.5 * Math.sin(engine.time * 3.2 + s.twinkleOffset);
        ctx.globalAlpha = starAlphaBase * twinkle * 0.9;
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Sun (day/sunset) smoothly transitioning into glowing Moon (night)
    const isNight = cycle > 0.68;
    const sunX = w * 0.52;
    const sunY = isNight
      ? this.horizonY - Math.min(w, h) * 0.16
      : this.horizonY - Math.min(w, h) * (0.14 - cycle * 0.08);
    const sunR = Math.max(26, Math.min(w, h) * 0.056);

    if (isNight) {
      const moonHalo = ctx.createRadialGradient(sunX, sunY, sunR * 0.4, sunX, sunY, sunR * 3.4);
      moonHalo.addColorStop(0, 'rgba(226, 232, 240, 0.42)');
      moonHalo.addColorStop(0.45, 'rgba(148, 163, 184, 0.14)');
      moonHalo.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = moonHalo;
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR * 3.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#F1F5F9';
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR * 0.85, 0, Math.PI * 2);
      ctx.fill();
      // Subtle moon craters
      ctx.fillStyle = 'rgba(148, 163, 184, 0.32)';
      ctx.beginPath();
      ctx.arc(sunX - sunR * 0.22, sunY - sunR * 0.12, sunR * 0.18, 0, Math.PI * 2);
      ctx.arc(sunX + sunR * 0.24, sunY + sunR * 0.2, sunR * 0.13, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const halo = ctx.createRadialGradient(sunX, sunY, sunR * 0.4, sunX, sunY, sunR * 4.2);
      halo.addColorStop(0, 'rgba(255, 251, 235, 0.72)');
      halo.addColorStop(0.35, 'rgba(253, 224, 71, 0.24)');
      halo.addColorStop(1, 'rgba(253, 186, 116, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR * 4.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Painted fluffy clouds
    const cloudFade = 1 - Math.max(0, (cycle - 0.65) * 1.45);
    if (cloudFade > 0.08) {
      for (const c of engine.clouds) {
        const cx = c.x * w;
        const cy = c.y * h;
        const cs = Math.max(36, Math.min(w, h) * 0.068) * c.scale;
        ctx.save();
        ctx.globalAlpha = c.opacity * cloudFade;
        ctx.fillStyle = lerp3Color('#FFFFFF', '#FECDD3', '#475569', cycle);
        ctx.beginPath();
        ctx.arc(cx, cy, cs * 0.48, 0, Math.PI * 2);
        ctx.arc(cx - cs * 0.42, cy + cs * 0.14, cs * 0.34, 0, Math.PI * 2);
        ctx.arc(cx + cs * 0.45, cy + cs * 0.12, cs * 0.36, 0, Math.PI * 2);
        ctx.arc(cx + cs * 0.18, cy - cs * 0.14, cs * 0.34, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Distant neighborhood skyline silhouette
    const skyBase = this.horizonY + 2;
    const silColor = lerp3Color('#7CA4B8', '#6B4E71', '#111827', cycle);
    ctx.fillStyle = silColor;
    const steps = 18;
    const segW = (w + 60) / steps;
    for (let i = 0; i < steps; i++) {
      const bx = -30 + i * segW;
      const bh = 18 + Math.abs(Math.sin(i * 2.13 + 0.5)) * 42 + (i % 3 === 0 ? 18 : 0);
      ctx.fillStyle = silColor;
      ctx.fillRect(bx, skyBase - bh, segW + 2, bh + 4);
      if (i % 5 === 2) {
        ctx.fillRect(bx + segW * 0.32, skyBase - bh - 10, segW * 0.34, 10);
      }
      // Distant glowing city windows at sunset/night
      if (cycle > 0.48) {
        ctx.fillStyle = `rgba(253, 224, 71, ${((cycle - 0.48) * 1.1).toFixed(2)})`;
        for (let wy = skyBase - bh + 8; wy < skyBase - 8; wy += 12) {
          if ((i + wy) % 3 === 0) {
            ctx.fillRect(bx + segW * 0.25, wy, 4, 4);
          }
          if ((i * 2 + wy) % 4 === 0) {
            ctx.fillRect(bx + segW * 0.62, wy, 4, 4);
          }
        }
      }
    }
  }

  private drawGroundAndRoad(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    cycle: number,
    engine: GameEngine
  ): void {
    const grassTop = lerp3Color('#6FA86B', '#6A7A58', '#143025', cycle);
    const grassBot = lerp3Color('#3E7D4A', '#3B5439', '#0B1D17', cycle);
    const grassGrad = ctx.createLinearGradient(0, this.horizonY, 0, h);
    grassGrad.addColorStop(0, grassTop);
    grassGrad.addColorStop(1, grassBot);
    ctx.fillStyle = grassGrad;
    ctx.fillRect(-24, this.horizonY, w + 48, h - this.horizonY + 36);

    const roadHalf = WORLD.ROAD_HALF_WIDTH;
    const sidewalkOuter = roadHalf + 2.5;
    const zNear = 0.8;
    const zFar = WORLD.SPAWN_Z + 12;

    const swMain = lerp3Color('#CBD5E1', '#B8A89D', '#334155', cycle);
    const swAlt = lerp3Color('#B6C2D2', '#A19084', '#263244', cycle);
    this.fillQuad(ctx, -sidewalkOuter, zNear, -roadHalf, zNear, -roadHalf, zFar, -sidewalkOuter, zFar, swMain);
    this.fillQuad(ctx, roadHalf, zNear, sidewalkOuter, zNear, sidewalkOuter, zFar, roadHalf, zFar, swMain);

    const stripeLen = 4.0;
    const offset = engine.roadOffset % (stripeLen * 2);
    for (let z = zFar; z >= zNear; z -= stripeLen) {
      const sz = z - offset;
      if (sz + stripeLen < zNear) continue;
      const z0 = Math.max(zNear, sz);
      const z1 = Math.min(zFar, sz + stripeLen * 0.5);
      if (z1 <= z0) continue;
      const isAlt = Math.floor((z + 1000) / stripeLen) % 2 === 0;
      if (isAlt) {
        this.fillQuad(ctx, -sidewalkOuter, z0, -roadHalf, z0, -roadHalf, z1, -sidewalkOuter, z1, swAlt);
        this.fillQuad(ctx, roadHalf, z0, sidewalkOuter, z0, sidewalkOuter, z1, roadHalf, z1, swAlt);
      }
    }

    // Crisp red/cream curbs
    for (let z = zFar; z >= zNear; z -= 3.2) {
      const sz = z - (engine.roadOffset % 6.4);
      const z0 = Math.max(zNear, sz);
      const z1 = Math.min(zFar, sz + 3.2);
      if (z1 <= z0) continue;
      const band = Math.floor((z + 1000) / 3.2) % 2 === 0;
      const curbColor = band
        ? lerp3Color('#F1F5F9', '#E2E8F0', '#94A3B8', cycle)
        : '#B91C1C';
      this.fillQuad(ctx, -roadHalf - 0.24, z0, -roadHalf, z0, -roadHalf, z1, -roadHalf - 0.24, z1, curbColor);
      this.fillQuad(ctx, roadHalf, z0, roadHalf + 0.24, z0, roadHalf + 0.24, z1, roadHalf, z1, curbColor);
    }

    // Cool slate asphalt road
    const pNearL = this.project(-roadHalf, 0, zNear);
    const pFarL = this.project(-roadHalf, 0, zFar);
    const roadGrad = ctx.createLinearGradient(0, pFarL.sy, 0, Math.min(h, pNearL.sy));
    roadGrad.addColorStop(0, lerp3Color('#475569', '#3F4252', '#1E293B', cycle));
    roadGrad.addColorStop(0.55, lerp3Color('#364354', '#2F3342', '#162032', cycle));
    roadGrad.addColorStop(1, lerp3Color('#283242', '#222633', '#0F172A', cycle));
    this.fillQuad(ctx, -roadHalf, zNear, roadHalf, zNear, roadHalf, zFar, -roadHalf, zFar, roadGrad);

    // Subtle darker worn lane tracks
    for (const lane of [-1, 0, 1]) {
      const lx = lane * WORLD.LANE_WIDTH;
      this.fillQuad(
        ctx,
        lx - 0.88, zNear,
        lx + 0.88, zNear,
        lx + 0.88, zFar,
        lx - 0.88, zFar,
        'rgba(15, 23, 42, 0.16)'
      );
    }

    // Outer edge lines
    this.fillQuad(ctx, -roadHalf + 0.12, zNear, -roadHalf + 0.24, zNear, -roadHalf + 0.24, zFar, -roadHalf + 0.12, zFar, 'rgba(248, 250, 252, 0.52)');
    this.fillQuad(ctx, roadHalf - 0.24, zNear, roadHalf - 0.12, zNear, roadHalf - 0.12, zFar, roadHalf - 0.24, zFar, 'rgba(248, 250, 252, 0.52)');

    // Dashed lane dividers
    const dashPeriod = 5.4;
    const dashLen = 2.6;
    const dashOffset = engine.roadOffset % dashPeriod;
    const dividerXs = [-WORLD.LANE_WIDTH * 0.5, WORLD.LANE_WIDTH * 0.5];

    for (let z = zFar; z >= zNear; z -= dashPeriod) {
      const sz = z - dashOffset;
      const z0 = Math.max(zNear, sz);
      const z1 = Math.min(zFar, sz + dashLen);
      if (z1 <= z0) continue;
      for (const dx of dividerXs) {
        this.fillQuad(
          ctx,
          dx - 0.085, z0,
          dx + 0.085, z0,
          dx + 0.085, z1,
          dx - 0.085, z1,
          cycle > 0.65 ? 'rgba(254, 240, 138, 0.65)' : 'rgba(248, 250, 252, 0.72)'
        );
      }
    }

    // Subtle horizon haze blending seamlessly into sky without washing out distant obstacles
    const hazeTop = lerp3Color('rgba(254, 243, 199, 0.44)', 'rgba(251, 146, 60, 0.36)', 'rgba(49, 46, 129, 0.42)', cycle);
    const haze = ctx.createLinearGradient(0, this.horizonY - 2, 0, this.horizonY + 28);
    haze.addColorStop(0, hazeTop);
    haze.addColorStop(1, 'rgba(254, 243, 199, 0)');
    ctx.fillStyle = haze;
    ctx.fillRect(-24, this.horizonY - 2, w + 48, 30);
  }

  private drawOverheadLights(ctx: CanvasRenderingContext2D, engine: GameEngine, cycle: number): void {
    const spacing = 22;
    const offset = engine.roadOffset % spacing;
    const lx = WORLD.ROAD_HALF_WIDTH + 0.8;
    const bulbColors = ['#FDE047', '#FB923C', '#38BDF8', '#FB7185', '#4ADE80'];

    for (let z = WORLD.SPAWN_Z; z >= 4; z -= spacing) {
      const sz = z - offset;
      if (sz < 2.2) continue;
      const pL = this.project(-lx, 5.2, sz);
      const pR = this.project(lx, 5.2, sz);
      if (!pL.visible || !pR.visible) continue;

      const fog = Math.max(0, Math.min(1, (sz - 45) / (WORLD.SPAWN_Z - 42)));
      const midX = (pL.sx + pR.sx) * 0.5;
      const sag = Math.max(4, (pR.sx - pL.sx) * 0.085);
      const midY = (pL.sy + pR.sy) * 0.5 + sag;

      ctx.save();
      ctx.globalAlpha = (1 - fog * 0.82) * (cycle > 0.45 ? 0.68 : 0.46);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = Math.max(1, 0.025 * pL.scale);
      ctx.beginPath();
      ctx.moveTo(pL.sx, pL.sy);
      ctx.quadraticCurveTo(midX, midY + sag * 0.4, pR.sx, pR.sy);
      ctx.stroke();

      // Tiny festive lanterns/bulbs or Bazaar pennant flags along the wire
      const count = engine.biomeId === 'festival' ? 9 : 7;
      for (let i = 1; i < count; i++) {
        const t = i / count;
        const bx = (1 - t) * (1 - t) * pL.sx + 2 * (1 - t) * t * midX + t * t * pR.sx;
        const by = (1 - t) * (1 - t) * pL.sy + 2 * (1 - t) * t * (midY + sag * 0.4) + t * t * pR.sy;
        const br = Math.max(1.5, 0.068 * pL.scale);
        const col =
          engine.biomeId === 'festival'
            ? i % 2 === 0
              ? '#FDE047'
              : '#FB7185'
            : bulbColors[(i + Math.floor(z / spacing)) % bulbColors.length];
        if (engine.biomeId === 'bazaar') {
          ctx.globalAlpha = (1 - fog * 0.8) * 0.82;
          ctx.fillStyle = i % 2 === 0 ? '#F59E0B' : '#DC2626';
          ctx.beginPath();
          ctx.moveTo(bx - br * 1.1, by);
          ctx.lineTo(bx + br * 1.1, by);
          ctx.lineTo(bx, by + br * 2.4);
          ctx.closePath();
          ctx.fill();
        } else {
          if (cycle > 0.45 || engine.biomeId === 'festival') {
            ctx.fillStyle = col;
            ctx.globalAlpha = (1 - fog * 0.85) * (engine.biomeId === 'festival' ? 0.24 : 0.14 * cycle);
            ctx.beginPath();
            ctx.arc(bx, by + br * 0.4, br * (engine.biomeId === 'festival' ? 2.0 : 1.55), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = (1 - fog * 0.85) * (engine.biomeId === 'festival' ? 0.92 : 0.72);
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(bx, by + br * 0.4, br, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  private drawBoostPad(ctx: CanvasRenderingContext2D, pad: BoostPad, time: number): void {
    const cx = pad.lane * WORLD.LANE_WIDTH;
    const hw = WORLD.LANE_WIDTH * 0.38;
    const z0 = Math.max(0.8, pad.z - pad.length * 0.5);
    const z1 = pad.z + pad.length * 0.5;
    if (z1 <= z0) return;

    // Glowing base strip
    this.fillQuad(
      ctx,
      cx - hw, z0,
      cx + hw, z0,
      cx + hw, z1,
      cx - hw, z1,
      pad.triggered ? 'rgba(253, 224, 71, 0.25)' : 'rgba(249, 115, 22, 0.35)'
    );

    // 3 animated forward chevrons pointing toward the horizon
    for (let i = 0; i < 3; i++) {
      const cz = z0 + ((i + 0.5) / 3) * (z1 - z0);
      const pulse = 0.55 + 0.45 * Math.sin(time * 12 - i * 1.4);
      const pL = this.project(cx - hw * 0.78, 0.03, cz);
      const pR = this.project(cx + hw * 0.78, 0.03, cz);
      const pTip = this.project(cx, 0.03, cz + 0.65);
      if (!pL.visible || !pR.visible || !pTip.visible) continue;

      ctx.save();
      ctx.strokeStyle = i === 2 ? `rgba(254, 240, 138, ${pulse.toFixed(2)})` : `rgba(251, 146, 60, ${pulse.toFixed(2)})`;
      ctx.lineWidth = Math.max(2.5, 0.14 * pL.scale);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(pL.sx, pL.sy);
      ctx.lineTo(pTip.sx, pTip.sy);
      ctx.lineTo(pR.sx, pR.sy);
      ctx.stroke();
      ctx.restore();
    }
  }

  private fillQuad(
    ctx: CanvasRenderingContext2D,
    x1: number, z1: number,
    x2: number, z2: number,
    x3: number, z3: number,
    x4: number, z4: number,
    fill: string | CanvasGradient
  ): void {
    const p1 = this.project(x1, 0, z1);
    const p2 = this.project(x2, 0, z2);
    const p3 = this.project(x3, 0, z3);
    const p4 = this.project(x4, 0, z4);
    if (!p1.visible || !p2.visible || !p3.visible || !p4.visible) return;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(p1.sx, p1.sy);
    ctx.lineTo(p2.sx, p2.sy);
    ctx.lineTo(p3.sx, p3.sy);
    ctx.lineTo(p4.sx, p4.sy);
    ctx.closePath();
    ctx.fill();
  }

  private drawSceneryProp(ctx: CanvasRenderingContext2D, prop: SceneryProp, cycle: number): void {
    const fog = Math.max(0, Math.min(1, (prop.z - 55) / (WORLD.SPAWN_Z - 48)));
    const baseDist = WORLD.ROAD_HALF_WIDTH + 2.7;

    if (prop.kind === 'lamp') {
      const lx = prop.side * (WORLD.ROAD_HALF_WIDTH + 0.8);
      const pBase = this.project(lx, 0, prop.z);
      const pTop = this.project(lx, prop.height, prop.z);
      const pArm = this.project(lx - prop.side * 1.15, prop.height - 0.15, prop.z);
      if (!pBase.visible || !pTop.visible) return;

      ctx.save();
      ctx.globalAlpha = 1 - fog * 0.72;
      ctx.strokeStyle = cycle > 0.65 ? '#1E293B' : '#334155';
      ctx.lineWidth = Math.max(1.5, 0.14 * pBase.scale);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pBase.sx, pBase.sy);
      ctx.lineTo(pTop.sx, pTop.sy);
      ctx.lineTo(pArm.sx, pArm.sy);
      ctx.stroke();

      const glowR = Math.max(2.5, 0.28 * pTop.scale);
      if (cycle > 0.4) {
        const halo = ctx.createRadialGradient(pArm.sx, pArm.sy + glowR * 0.3, 1, pArm.sx, pArm.sy + glowR * 0.3, glowR * 2.4);
        halo.addColorStop(0, `rgba(254, 240, 138, ${(0.24 * cycle).toFixed(2)})`);
        halo.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(pArm.sx, pArm.sy + glowR * 0.3, glowR * 2.4, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = cycle > 0.4 ? '#FDE68A' : '#E2E8F0';
      ctx.beginPath();
      ctx.arc(pArm.sx, pArm.sy + glowR * 0.35, glowR * 0.58, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (prop.kind === 'tree') {
      const tx = prop.side * (baseDist + 1.0);
      const pBase = this.project(tx, 0, prop.z);
      const pTrunkTop = this.project(tx, prop.height * 0.48, prop.z);
      if (!pBase.visible || !pTrunkTop.visible) return;

      ctx.save();
      ctx.globalAlpha = 1 - fog * 0.78;
      const trunkW = Math.max(2, 0.42 * pBase.scale);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath();
      ctx.ellipse(pBase.sx, pBase.sy, trunkW * 3.8, trunkW * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#6B4423';
      ctx.fillRect(pBase.sx - trunkW * 0.5, pTrunkTop.sy, trunkW, pBase.sy - pTrunkTop.sy);

      const canopyR = prop.width * 0.72 * pTrunkTop.scale;
      ctx.fillStyle = cycle > 0.7 ? '#14532D' : prop.trimColor;
      ctx.beginPath();
      ctx.arc(pTrunkTop.sx + prop.side * canopyR * 0.16, pTrunkTop.sy + canopyR * 0.08, canopyR * 0.95, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = cycle > 0.7 ? '#166534' : prop.color;
      ctx.beginPath();
      ctx.arc(pTrunkTop.sx, pTrunkTop.sy - canopyR * 0.18, canopyR * 0.88, 0, Math.PI * 2);
      ctx.arc(pTrunkTop.sx - canopyR * 0.46, pTrunkTop.sy + canopyR * 0.12, canopyR * 0.62, 0, Math.PI * 2);
      ctx.arc(pTrunkTop.sx + canopyR * 0.44, pTrunkTop.sy + canopyR * 0.16, canopyR * 0.58, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = cycle > 0.7 ? 'rgba(254, 240, 138, 0.12)' : 'rgba(254, 249, 195, 0.26)';
      ctx.beginPath();
      ctx.arc(pTrunkTop.sx - canopyR * 0.15, pTrunkTop.sy - canopyR * 0.36, canopyR * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    // Building block — clip near plane against BACK edge so it NEVER vanishes mid-crossing!
    const zNear = Math.max(0.22, prop.z);
    const zFar = prop.z + prop.depth;
    if (zFar <= 0.22) return;

    const bxInner = prop.side * baseDist;
    const bxOuter = prop.side * (baseDist + prop.width);
    const leftX = Math.min(bxInner, bxOuter);
    const rightX = Math.max(bxInner, bxOuter);

    const pSideNearBase = this.project(bxInner, 0, zNear);
    const pSideNearTop = this.project(bxInner, prop.height, zNear);
    const pBInnerBase = this.project(bxInner, 0, zFar);
    const pBInnerTop = this.project(bxInner, prop.height, zFar);

    ctx.save();
    ctx.globalAlpha = 1 - fog * 0.82;

    const shadeBody = cycle > 0.55 ? lerpColor(prop.color, '#1E293B', (cycle - 0.55) * 1.45) : prop.color;
    const shadeTrim = cycle > 0.55 ? lerpColor(prop.trimColor, '#0F172A', (cycle - 0.55) * 1.4) : prop.trimColor;
    const shadeSideDark = lerpColor(shadeTrim, '#0F172A', 0.22);

    // Road-facing side wall always draws smoothly from zNear -> zFar even while crossing the camera!
    if (pSideNearBase.visible && pSideNearTop.visible && pBInnerBase.visible && pBInnerTop.visible) {
      const sideGrad = ctx.createLinearGradient(pSideNearBase.sx, 0, pBInnerBase.sx, 0);
      sideGrad.addColorStop(0, shadeTrim);
      sideGrad.addColorStop(1, shadeSideDark);
      ctx.fillStyle = sideGrad;
      ctx.beginPath();
      ctx.moveTo(pSideNearBase.sx, pSideNearBase.sy);
      ctx.lineTo(pBInnerBase.sx, pBInnerBase.sy);
      ctx.lineTo(pBInnerTop.sx, pBInnerTop.sy);
      ctx.lineTo(pSideNearTop.sx, pSideNearTop.sy);
      ctx.closePath();
      ctx.fill();

      // Subtle side-wall cornice & recessed window pilasters so passing buildings feel rich & grounded
      const winLit = cycle > 0.44;
      const sideCols = 2;
      for (let sc = 0; sc < sideCols; sc++) {
        const z1 = prop.z + prop.depth * (0.2 + sc * 0.36);
        const z2 = z1 + prop.depth * 0.19;
        if (z2 <= 0.26) continue;
        const cz1 = Math.max(0.24, z1);
        const rows = Math.min(4, prop.windowRows);
        for (let r = 0; r < rows; r++) {
          const yBot = prop.height * (0.22 + (r / rows) * 0.6);
          const yTop = yBot + (prop.height * 0.42) / rows;
          const p1 = this.project(bxInner, yBot, cz1);
          const p2 = this.project(bxInner, yBot, z2);
          const p3 = this.project(bxInner, yTop, z2);
          const p4 = this.project(bxInner, yTop, cz1);
          if (!p1.visible || !p2.visible || !p3.visible || !p4.visible) continue;
          const isOn = winLit && Math.sin(prop.seed * 17 + r * 5 + sc * 9) > -0.15;
          ctx.fillStyle = isOn ? 'rgba(253, 230, 138, 0.85)' : 'rgba(15, 23, 42, 0.46)';
          ctx.beginPath();
          ctx.moveTo(p1.sx, p1.sy);
          ctx.lineTo(p2.sx, p2.sy);
          ctx.lineTo(p3.sx, p3.sy);
          ctx.lineTo(p4.sx, p4.sy);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    // Front facade renders cleanly while prop.z is in front of the near plane
    if (prop.z > 0.22) {
      const pFL = this.project(leftX, 0, prop.z);
      const pFR = this.project(rightX, 0, prop.z);
      const pTL = this.project(leftX, prop.height, prop.z);
      const pTR = this.project(rightX, prop.height, prop.z);
      if (pFL.visible && pFR.visible && pTL.visible && pTR.visible) {
        const frontGrad = ctx.createLinearGradient(pFL.sx, pTL.sy, pFR.sx, pFL.sy);
        frontGrad.addColorStop(0, shadeBody);
        frontGrad.addColorStop(1, lerpColor(shadeBody, '#0F172A', 0.14));
        ctx.fillStyle = frontGrad;
        ctx.beginPath();
        ctx.moveTo(pFL.sx, pFL.sy);
        ctx.lineTo(pFR.sx, pFR.sy);
        ctx.lineTo(pTR.sx, pTR.sy);
        ctx.lineTo(pTL.sx, pTL.sy);
        ctx.closePath();
        ctx.fill();

        const bw = pFR.sx - pFL.sx;
        const bh = pFL.sy - pTL.sy;
        const parapetH = Math.max(2, bh * 0.08);
        ctx.fillStyle = shadeTrim;
        ctx.fillRect(pTL.sx - 1, pTL.sy, bw + 2, parapetH);

        if (bw > 18 && bh > 24) {
          const winLit = cycle > 0.44;
          const cols = prop.windowCols;
          const rows = prop.windowRows;
          const padX = bw * 0.14;
          const padY = bh * 0.16;
          const cellW = (bw - padX * 2) / cols;
          const cellH = (bh - padY * 2) / rows;
          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              const wx = pTL.sx + padX + c * cellW + cellW * 0.16;
              const wy = pTL.sy + padY + r * cellH + cellH * 0.16;
              const ww = cellW * 0.68;
              const wh = cellH * 0.62;
              const isWindowOn = winLit && Math.sin(prop.seed * 20 + r * 3 + c * 7) > -0.2;
              ctx.fillStyle = isWindowOn ? '#FDE68A' : '#334155';
              ctx.fillRect(wx, wy, ww, wh);
              ctx.fillStyle = isWindowOn ? 'rgba(255,255,255,0.45)' : 'rgba(186,230,253,0.42)';
              ctx.fillRect(wx, wy, ww, wh * 0.32);
            }
          }

          const awningY = pFL.sy - bh * 0.22;
          ctx.fillStyle = prop.seed > 0.5 ? '#DC2626' : '#0F766E';
          ctx.fillRect(pFL.sx, awningY, bw, Math.max(3, bh * 0.055));
        }
      }
    }

    ctx.restore();
  }

  private drawObstacle(ctx: CanvasRenderingContext2D, obs: Obstacle, time: number, cycle: number): void {
    const cx = (obs.smoothX ?? obs.lane) * WORLD.LANE_WIDTH;
    const halfW = WORLD.LANE_WIDTH * obs.width * 0.5;
    // Keep obstacles crisp and clearly readable from the moment they appear
    const fog = Math.max(0, Math.min(1, (obs.z - 78) / (WORLD.SPAWN_Z - 66)));

    const pBaseL = this.project(cx - halfW, 0, obs.z);
    const pBaseR = this.project(cx + halfW, 0, obs.z);
    const pTopL = this.project(cx - halfW, obs.height, obs.z);
    const pTopR = this.project(cx + halfW, obs.height, obs.z);
    if (!pBaseL.visible || !pBaseR.visible || !pTopL.visible || !pTopR.visible) return;

    const w = pBaseR.sx - pBaseL.sx;
    const h = pBaseL.sy - pTopL.sy;
    const x = pBaseL.sx;
    const y = pTopL.sy;

    ctx.save();
    ctx.globalAlpha = 1 - fog * 0.32;

    // Grounded contact shadow + crisp painted lane action cue so obstacles pop sharply off the road
    if (!obs.slideable) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.54)';
      ctx.beginPath();
      ctx.ellipse(x + w * 0.5, pBaseL.sy + h * 0.03, w * 0.58, Math.max(3, w * 0.14), 0, 0, Math.PI * 2);
      ctx.fill();
      // Subtle painted front threshold stripe (amber = jumpable, crimson = dodge lane)
      const markerColor = obs.jumpable ? 'rgba(251, 146, 60, 0.58)' : 'rgba(244, 63, 94, 0.48)';
      this.fillQuad(
        ctx,
        cx - halfW * 1.04, Math.max(0.8, obs.z - 0.55),
        cx + halfW * 1.04, Math.max(0.8, obs.z - 0.55),
        cx + halfW * 1.04, Math.max(0.8, obs.z - 0.05),
        cx - halfW * 1.04, Math.max(0.8, obs.z - 0.05),
        markerColor
      );
    } else {
      // Twin pole shadows + clear cyan floor guide showing the open slide zone underneath
      const poleShadowW = Math.max(3, w * 0.1);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
      ctx.beginPath();
      ctx.ellipse(x + w * 0.05, pBaseL.sy + h * 0.02, poleShadowW * 1.4, Math.max(2, poleShadowW * 0.5), 0, 0, Math.PI * 2);
      ctx.ellipse(x + w * 0.95, pBaseL.sy + h * 0.02, poleShadowW * 1.4, Math.max(2, poleShadowW * 0.5), 0, 0, Math.PI * 2);
      ctx.fill();
      this.fillQuad(
        ctx,
        cx - halfW * 0.96, Math.max(0.8, obs.z - 0.75),
        cx + halfW * 0.96, Math.max(0.8, obs.z - 0.75),
        cx + halfW * 0.96, Math.max(0.8, obs.z + 0.1),
        cx - halfW * 0.96, Math.max(0.8, obs.z + 0.1),
        'rgba(56, 189, 248, 0.34)'
      );
    }

    if (obs.kind === 'sign_high') {
      const pBeamBot = this.project(cx - halfW, obs.clearanceBottom, obs.z);
      const beamH = Math.max(12, pBeamBot.sy - pTopL.sy);
      const poleW = Math.max(4, w * 0.085);

      // Twin dark steel support poles anchored right into the asphalt
      ctx.fillStyle = '#334155';
      ctx.fillRect(x, y, poleW, pBaseL.sy - y);
      ctx.fillRect(x + w - poleW, y, poleW, pBaseL.sy - y);
      ctx.fillStyle = '#64748B';
      ctx.fillRect(x + poleW * 0.18, y, poleW * 0.25, pBaseL.sy - y);
      ctx.fillRect(x + w - poleW * 0.82, y, poleW * 0.25, pBaseL.sy - y);

      // Bright yellow & charcoal hazard overhead signboard
      ctx.save();
      roundRect(ctx, x - w * 0.04, y, w * 1.08, beamH, Math.max(4, beamH * 0.12));
      ctx.fillStyle = '#FACC15';
      ctx.fill();
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = Math.max(2, w * 0.03);
      ctx.stroke();
      ctx.restore();

      // Diagonal charcoal caution strip along bottom edge of beam
      const stripH = Math.max(6, beamH * 0.26);
      const stripY = y + beamH - stripH;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - w * 0.03, stripY, w * 1.06, stripH);
      ctx.clip();
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(x - w * 0.03, stripY, w * 1.06, stripH);
      ctx.fillStyle = '#0F172A';
      const sw = w * 0.15;
      for (let sx = x - stripH; sx < x + w + stripH; sx += sw * 2) {
        ctx.beginPath();
        ctx.moveTo(sx, stripY + stripH);
        ctx.lineTo(sx + stripH * 0.7, stripY);
        ctx.lineTo(sx + stripH * 0.7 + sw, stripY);
        ctx.lineTo(sx + sw, stripY + stripH);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Crisp downward "SLIDE ↓" chevrons on signboard face
      const arrowCount = 3;
      const arrowPulse = 0.68 + 0.32 * Math.sin(time * 9 + obs.id);
      ctx.save();
      ctx.globalAlpha = arrowPulse;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = Math.max(2.5, w * 0.05);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 0; i < arrowCount; i++) {
        const ax = x + ((i + 0.5) / arrowCount) * w;
        const ay = y + (beamH - stripH) * 0.5;
        const as = Math.max(5, Math.min(w * 0.11, beamH * 0.24));
        ctx.beginPath();
        ctx.moveTo(ax - as, ay - as * 0.45);
        ctx.lineTo(ax, ay + as * 0.55);
        ctx.lineTo(ax + as, ay - as * 0.45);
        ctx.stroke();
      }
      ctx.restore();
    } else if (obs.kind === 'awning_high') {
      const pBeamBot = this.project(cx - halfW, obs.clearanceBottom, obs.z);
      const beamH = Math.max(14, pBeamBot.sy - pTopL.sy);
      const poleW = Math.max(4, w * 0.08);

      // Sturdy charcoal arch poles
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(x, y, poleW, pBaseL.sy - y);
      ctx.fillRect(x + w - poleW, y, poleW, pBaseL.sy - y);

      // Crimson & crisp white striped overhead arch banner
      ctx.save();
      roundRect(ctx, x - w * 0.04, y, w * 1.08, beamH, Math.max(4, beamH * 0.12));
      ctx.clip();
      const stripes = 6;
      const stW = (w * 1.08) / stripes;
      for (let i = 0; i < stripes; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#DC2626' : '#F8FAFC';
        ctx.fillRect(x - w * 0.04 + i * stW, y, stW + 1, beamH);
      }
      // Subtle lower dark trim
      ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.fillRect(x - w * 0.04, y + beamH * 0.78, w * 1.08, beamH * 0.22);
      ctx.restore();

      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = Math.max(2, w * 0.025);
      roundRect(ctx, x - w * 0.04, y, w * 1.08, beamH, Math.max(4, beamH * 0.12));
      ctx.stroke();

      // Matte amber top corner markers (no glaring flash)
      const lightR = Math.max(2.6, w * 0.048);
      ctx.fillStyle = '#F59E0B';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = Math.max(1, w * 0.015);
      for (const lx of [x + w * 0.12, x + w * 0.88]) {
        ctx.beginPath();
        ctx.arc(lx, y, lightR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // White center downward arrow badge
      const badgeR = Math.max(8, Math.min(w * 0.16, beamH * 0.36));
      const bx = x + w * 0.5;
      const by = y + beamH * 0.45;
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(bx, by, badgeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = Math.max(2, badgeR * 0.22);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(bx - badgeR * 0.42, by - badgeR * 0.14);
      ctx.lineTo(bx, by + badgeR * 0.34);
      ctx.lineTo(bx + badgeR * 0.42, by - badgeR * 0.14);
      ctx.stroke();
    } else if (obs.kind === 'barrier_low') {
      const legW = Math.max(3, w * 0.11);
      ctx.fillStyle = '#334155';
      ctx.fillRect(x + w * 0.1, y + h * 0.3, legW, h * 0.72);
      ctx.fillRect(x + w * 0.9 - legW, y + h * 0.3, legW, h * 0.72);
      ctx.fillRect(x + w * 0.1, y + h * 0.78, w * 0.8, Math.max(2, h * 0.08));

      const plankY = y + h * 0.08;
      const plankH = h * 0.44;
      ctx.save();
      roundRect(ctx, x, plankY, w, plankH, Math.max(2, h * 0.08));
      ctx.clip();
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(x, plankY, w, plankH);

      ctx.fillStyle = '#DC2626';
      const stripeW = w * 0.17;
      for (let sx = x - plankH; sx < x + w + plankH; sx += stripeW * 2) {
        ctx.beginPath();
        ctx.moveTo(sx, plankY + plankH);
        ctx.lineTo(sx + plankH * 0.65, plankY);
        ctx.lineTo(sx + plankH * 0.65 + stripeW, plankY);
        ctx.lineTo(sx + stripeW, plankY + plankH);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = Math.max(1.5, w * 0.024);
      roundRect(ctx, x, plankY, w, plankH, Math.max(2, h * 0.08));
      ctx.stroke();

      // Matte top reflector caps (no harsh glare)
      const capR = Math.max(2.4, w * 0.052);
      ctx.fillStyle = '#F59E0B';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = Math.max(1, w * 0.015);
      for (const cxCap of [x + w * 0.14, x + w * 0.86]) {
        ctx.beginPath();
        ctx.arc(cxCap, plankY, capR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (obs.kind === 'drum_low') {
      const drumW = w * 0.44;
      const gap = w * 0.12;
      for (let i = 0; i < 2; i++) {
        const dx = x + i * (drumW + gap);
        roundRect(ctx, dx, y + h * 0.06, drumW, h * 0.94, drumW * 0.16);
        ctx.fillStyle = '#EAB308';
        ctx.fill();
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = Math.max(1.5, w * 0.022);
        ctx.stroke();
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(dx, y + h * 0.28, drumW, h * 0.17);
        ctx.fillRect(dx, y + h * 0.62, drumW, h * 0.17);
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.ellipse(dx + drumW * 0.5, y + h * 0.08, drumW * 0.46, Math.max(2, h * 0.075), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(dx + drumW * 0.14, y + h * 0.1, drumW * 0.16, h * 0.82);
      }
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(x + drumW * 0.7, y + h * 0.42, gap + drumW * 0.6, Math.max(3, h * 0.11));
    } else if (obs.kind === 'crate_tall') {
      const pTopBackL = this.project(cx - halfW, obs.height, obs.z + obs.depth);
      const pTopBackR = this.project(cx + halfW, obs.height, obs.z + obs.depth);
      if (pTopBackL.visible && pTopBackR.visible) {
        ctx.fillStyle = '#A17252';
        ctx.beginPath();
        ctx.moveTo(pTopL.sx, pTopL.sy);
        ctx.lineTo(pTopR.sx, pTopR.sy);
        ctx.lineTo(pTopBackR.sx, pTopBackR.sy);
        ctx.lineTo(pTopBackL.sx, pTopBackL.sy);
        ctx.closePath();
        ctx.fill();
      }

      ctx.fillStyle = '#7C5138';
      ctx.fillRect(x, y, w, h);

      ctx.fillStyle = '#4A2E20';
      for (let i = 1; i < 6; i++) {
        ctx.fillRect(x + w * 0.06, y + (h / 6) * i, w * 0.88, Math.max(2, h * 0.04));
      }

      ctx.strokeStyle = cycle > 0.4 ? '#CBD5E1' : '#E2E8F0';
      ctx.lineWidth = Math.max(1.8, w * 0.05);
      ctx.strokeRect(x + w * 0.025, y + h * 0.02, w * 0.95, h * 0.96);
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = Math.max(1.2, w * 0.018);
      ctx.strokeRect(x, y, w, h);

      ctx.strokeStyle = '#332018';
      ctx.lineWidth = Math.max(1.5, w * 0.045);
      ctx.beginPath();
      ctx.moveTo(x + w * 0.08, y + h * 0.06);
      ctx.lineTo(x + w * 0.92, y + h * 0.48);
      ctx.moveTo(x + w * 0.92, y + h * 0.06);
      ctx.lineTo(x + w * 0.08, y + h * 0.48);
      ctx.stroke();

      const stripH = h * 0.14;
      const stripY = y + h - stripH;
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(x, stripY, w, stripH);
      ctx.fillStyle = '#0F172A';
      const sw = w * 0.16;
      for (let sx = x; sx < x + w; sx += sw * 2) {
        ctx.fillRect(sx, stripY, Math.min(sw, x + w - sx), stripH);
      }

      const cxM = x + w * 0.5;
      const cyM = y + h * 0.28;
      const iconR = Math.max(6, w * 0.18);
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(cxM, cyM, iconR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(cxM - iconR * 0.52, cyM - iconR * 0.16, iconR * 1.04, iconR * 0.32);
    } else if (obs.kind === 'van_moving') {
      // Oncoming delivery van with gentle, non-glaring headlight cones
      const pBeamStart = this.project(cx, 0, Math.max(0.8, obs.z - 0.1));
      const pBeamEnd = this.project(cx, 0, Math.max(0.8, obs.z - 4.0));
      if (cycle > 0.3 && pBeamStart.visible && pBeamEnd.visible) {
        const beamGrad = ctx.createLinearGradient(0, pBeamStart.sy, 0, pBeamEnd.sy);
        const nearAlpha = 0.06 + cycle * 0.08;
        beamGrad.addColorStop(0, `rgba(254, 243, 199, ${nearAlpha.toFixed(2)})`);
        beamGrad.addColorStop(1, 'rgba(254, 243, 199, 0)');
        this.fillQuad(
          ctx,
          cx - halfW * 0.68, Math.max(0.8, obs.z - 0.1),
          cx + halfW * 0.68, Math.max(0.8, obs.z - 0.1),
          cx + halfW * 0.94, Math.max(0.8, obs.z - 4.0),
          cx - halfW * 0.94, Math.max(0.8, obs.z - 4.0),
          beamGrad
        );
      }

      const pTopBackL = this.project(cx - halfW, obs.height, obs.z + obs.depth);
      const pTopBackR = this.project(cx + halfW, obs.height, obs.z + obs.depth);
      if (pTopBackL.visible && pTopBackR.visible) {
        ctx.fillStyle = '#CBD5E1';
        ctx.beginPath();
        ctx.moveTo(pTopL.sx, pTopL.sy);
        ctx.lineTo(pTopR.sx, pTopR.sy);
        ctx.lineTo(pTopBackR.sx, pTopBackR.sy);
        ctx.lineTo(pTopBackL.sx, pTopBackL.sy);
        ctx.closePath();
        ctx.fill();
      }

      // Main van body (bold crimson-rose + matte light top, dark outer contour for clarity)
      ctx.fillStyle = '#BE123C';
      roundRect(ctx, x, y + h * 0.05, w, h * 0.87, Math.max(4, w * 0.12));
      ctx.fill();
      ctx.strokeStyle = cycle > 0.4 ? 'rgba(254, 205, 211, 0.55)' : '#4C0519';
      ctx.lineWidth = Math.max(1.5, w * 0.024);
      ctx.stroke();

      // Matte light upper roof stripe
      ctx.fillStyle = '#E2E8F0';
      roundRect(ctx, x + w * 0.06, y + h * 0.08, w * 0.88, h * 0.34, Math.max(3, w * 0.08));
      ctx.fill();

      // Tinted windshield
      ctx.fillStyle = '#0F172A';
      roundRect(ctx, x + w * 0.09, y + h * 0.18, w * 0.82, h * 0.28, Math.max(3, w * 0.06));
      ctx.fill();
      ctx.fillStyle = 'rgba(148, 163, 184, 0.28)';
      ctx.beginPath();
      ctx.moveTo(x + w * 0.14, y + h * 0.2);
      ctx.lineTo(x + w * 0.42, y + h * 0.2);
      ctx.lineTo(x + w * 0.25, y + h * 0.44);
      ctx.lineTo(x + w * 0.12, y + h * 0.44);
      ctx.closePath();
      ctx.fill();

      // Front radiator grille
      ctx.fillStyle = '#1E293B';
      roundRect(ctx, x + w * 0.26, y + h * 0.62, w * 0.48, h * 0.16, Math.max(2, w * 0.04));
      ctx.fill();

      // Crisp warm-amber headlights with dark bezel (no harsh glare blobs!)
      const hlR = Math.max(3, w * 0.072);
      for (const hx of [x + w * 0.16, x + w * 0.84]) {
        const hy = y + h * 0.66;
        if (cycle > 0.35) {
          ctx.fillStyle = `rgba(253, 224, 71, ${(0.12 * cycle).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(hx, hy, hlR * 1.48, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(hx, hy, hlR * 1.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FDE68A';
        ctx.beginPath();
        ctx.arc(hx, hy, hlR * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }

      // Chrome bumper & tires
      ctx.fillStyle = '#94A3B8';
      roundRect(ctx, x - w * 0.02, y + h * 0.8, w * 1.04, h * 0.11, Math.max(2, w * 0.04));
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(x + w * 0.08, y + h * 0.89, w * 0.18, h * 0.13);
      ctx.fillRect(x + w * 0.74, y + h * 0.89, w * 0.18, h * 0.13);
    } else if (obs.kind === 'auto_rickshaw' || obs.kind === 'auto_moving') {
      // Subtle headlight cone on asphalt for moving auto-rickshaw
      if (obs.kind === 'auto_moving') {
        const pBeamStart = this.project(cx, 0, Math.max(0.8, obs.z - 0.1));
        const pBeamEnd = this.project(cx, 0, Math.max(0.8, obs.z - 3.6));
        if (pBeamStart.visible && pBeamEnd.visible) {
          const beamGrad = ctx.createLinearGradient(0, pBeamStart.sy, 0, pBeamEnd.sy);
          const nearAlpha = cycle > 0.3 ? 0.08 + cycle * 0.08 : 0.06;
          beamGrad.addColorStop(0, `rgba(253, 224, 71, ${nearAlpha.toFixed(2)})`);
          beamGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
          this.fillQuad(
            ctx,
            cx - halfW * 0.56, Math.max(0.8, obs.z - 0.1),
            cx + halfW * 0.56, Math.max(0.8, obs.z - 0.1),
            cx + halfW * 0.85, Math.max(0.8, obs.z - 3.6),
            cx - halfW * 0.85, Math.max(0.8, obs.z - 3.6),
            beamGrad
          );
        }
      }

      // Classic Indian green-and-yellow Auto-Rickshaw (must dodge!)
      const pTopBackL = this.project(cx - halfW * 0.88, obs.height, obs.z + obs.depth);
      const pTopBackR = this.project(cx + halfW * 0.88, obs.height, obs.z + obs.depth);
      if (pTopBackL.visible && pTopBackR.visible) {
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.moveTo(pTopL.sx + w * 0.06, pTopL.sy + h * 0.04);
        ctx.lineTo(pTopR.sx - w * 0.06, pTopR.sy + h * 0.04);
        ctx.lineTo(pTopBackR.sx, pTopBackR.sy);
        ctx.lineTo(pTopBackL.sx, pTopBackL.sy);
        ctx.closePath();
        ctx.fill();
      }

      // Curved black canopy top
      ctx.fillStyle = '#18181B';
      roundRect(ctx, x + w * 0.04, y + h * 0.02, w * 0.92, h * 0.36, Math.max(8, w * 0.24));
      ctx.fill();

      // Lower green cabin body
      ctx.fillStyle = '#15803D';
      roundRect(ctx, x + w * 0.02, y + h * 0.3, w * 0.96, h * 0.62, Math.max(4, w * 0.14));
      ctx.fill();
      ctx.strokeStyle = obs.kind === 'auto_moving' ? '#FACC15' : '#052E16';
      ctx.lineWidth = Math.max(1.5, w * (obs.kind === 'auto_moving' ? 0.032 : 0.024));
      ctx.stroke();

      // Signature bright yellow auto stripe
      ctx.fillStyle = '#FACC15';
      roundRect(ctx, x + w * 0.04, y + h * 0.56, w * 0.92, h * 0.22, Math.max(2, w * 0.05));
      ctx.fill();

      // Curved front windshield
      ctx.fillStyle = '#0F172A';
      roundRect(ctx, x + w * 0.14, y + h * 0.14, w * 0.72, h * 0.32, Math.max(4, w * 0.1));
      ctx.fill();
      ctx.fillStyle = 'rgba(186, 230, 253, 0.35)';
      ctx.beginPath();
      ctx.moveTo(x + w * 0.2, y + h * 0.17);
      ctx.lineTo(x + w * 0.45, y + h * 0.17);
      ctx.lineTo(x + w * 0.28, y + h * 0.43);
      ctx.lineTo(x + w * 0.18, y + h * 0.43);
      ctx.closePath();
      ctx.fill();

      // Iconic single round center headlight
      const hlR = Math.max(3.5, w * 0.09);
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + h * 0.66, hlR * 1.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FDE68A';
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + h * 0.66, hlR * 0.82, 0, Math.PI * 2);
      ctx.fill();

      // Side amber indicators (blink on the target lane side when weaving!)
      const isShifting =
        obs.kind === 'auto_moving' &&
        obs.targetLane !== undefined &&
        obs.shiftStartZ !== undefined &&
        obs.z <= obs.shiftStartZ &&
        Math.abs((obs.smoothX ?? obs.lane) - obs.targetLane) > 0.08;
      const shiftDir = isShifting && obs.targetLane !== undefined ? Math.sign(obs.targetLane - (obs.smoothX ?? obs.lane)) : 0;
      const blinkOn = Math.floor(time * 8.5) % 2 === 0;

      ctx.fillStyle = shiftDir < 0 && blinkOn ? '#FEF08A' : '#F59E0B';
      ctx.fillRect(x + w * 0.1, y + h * 0.62, w * 0.1, h * 0.07);
      ctx.fillStyle = shiftDir > 0 && blinkOn ? '#FEF08A' : '#F59E0B';
      ctx.fillRect(x + w * 0.8, y + h * 0.62, w * 0.1, h * 0.07);

      // Clear blinking chevron next to moving auto-rickshaw telegraphing its lane shift
      if (isShifting && shiftDir !== 0 && blinkOn) {
        const ax = shiftDir > 0 ? x + w * 1.18 : x - w * 0.18;
        const ay = y + h * 0.55;
        const sz = Math.max(7, w * 0.16);
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = Math.max(2.5, sz * 0.28);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(ax - shiftDir * sz * 0.45, ay - sz * 0.5);
        ctx.lineTo(ax + shiftDir * sz * 0.35, ay);
        ctx.lineTo(ax - shiftDir * sz * 0.45, ay + sz * 0.5);
        ctx.stroke();
      }

      // Front center wheel & rear tires
      ctx.fillStyle = '#0F172A';
      roundRect(ctx, x + w * 0.4, y + h * 0.8, w * 0.2, h * 0.2, Math.max(2, w * 0.05));
      ctx.fill();
      ctx.fillRect(x + w * 0.06, y + h * 0.84, w * 0.16, h * 0.16);
      ctx.fillRect(x + w * 0.78, y + h * 0.84, w * 0.16, h * 0.16);
    } else if (obs.kind === 'chai_stall') {
      // Iconic wooden Chai Tapri cart with saffron-white awning & steaming kettle
      const pTopBackL = this.project(cx - halfW, obs.height, obs.z + obs.depth);
      const pTopBackR = this.project(cx + halfW, obs.height, obs.z + obs.depth);
      if (pTopBackL.visible && pTopBackR.visible) {
        ctx.fillStyle = '#EA580C';
        ctx.beginPath();
        ctx.moveTo(pTopL.sx, pTopL.sy);
        ctx.lineTo(pTopR.sx, pTopR.sy);
        ctx.lineTo(pTopBackR.sx, pTopBackR.sy);
        ctx.lineTo(pTopBackL.sx, pTopBackL.sy);
        ctx.closePath();
        ctx.fill();
      }

      // Wooden support posts
      ctx.fillStyle = '#78350F';
      ctx.fillRect(x + w * 0.06, y + h * 0.12, Math.max(3, w * 0.08), h * 0.42);
      ctx.fillRect(x + w * 0.86, y + h * 0.12, Math.max(3, w * 0.08), h * 0.42);

      // Open counter space + warm interior backdrop
      ctx.fillStyle = '#451A03';
      ctx.fillRect(x + w * 0.1, y + h * 0.16, w * 0.8, h * 0.36);

      // Steaming steel kettle on counter
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.ellipse(x + w * 0.36, y + h * 0.42, w * 0.12, h * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      const steamShift = Math.sin(time * 5 + obs.id) * w * 0.03;
      ctx.beginPath();
      ctx.arc(x + w * 0.36 + steamShift, y + h * 0.27, Math.max(2, w * 0.055), 0, Math.PI * 2);
      ctx.arc(x + w * 0.38 - steamShift, y + h * 0.2, Math.max(1.5, w * 0.04), 0, Math.PI * 2);
      ctx.fill();

      // Tiny chai glasses row
      ctx.fillStyle = '#FDE68A';
      for (let i = 0; i < 3; i++) {
        ctx.fillRect(x + w * (0.58 + i * 0.09), y + h * 0.41, Math.max(2, w * 0.06), Math.max(4, h * 0.08));
      }

      // Saffron & cream striped tapri canopy awning
      ctx.fillStyle = '#F97316';
      roundRect(ctx, x - w * 0.05, y, w * 1.1, h * 0.17, Math.max(3, w * 0.06));
      ctx.fill();
      ctx.fillStyle = '#FEF3C7';
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(x + w * (0.04 + i * 0.25), y, w * 0.12, h * 0.17);
      }
      ctx.strokeStyle = '#7C2D12';
      ctx.lineWidth = Math.max(1.5, w * 0.022);
      roundRect(ctx, x - w * 0.05, y, w * 1.1, h * 0.17, Math.max(3, w * 0.06));
      ctx.stroke();

      // Wooden front cart body
      ctx.fillStyle = '#B45309';
      roundRect(ctx, x + w * 0.03, y + h * 0.49, w * 0.94, h * 0.43, Math.max(3, w * 0.06));
      ctx.fill();
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = Math.max(1.5, w * 0.024);
      ctx.stroke();

      // Bright yellow "CHAI" signboard panel on front
      ctx.fillStyle = '#FDE047';
      roundRect(ctx, x + w * 0.14, y + h * 0.58, w * 0.72, h * 0.22, Math.max(2, w * 0.04));
      ctx.fill();
      ctx.fillStyle = '#7C2D12';
      ctx.fillRect(x + w * 0.24, y + h * 0.66, w * 0.52, Math.max(2.5, h * 0.06));

      // Cart wheels
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(x + w * 0.09, y + h * 0.9, w * 0.17, h * 0.12);
      ctx.fillRect(x + w * 0.74, y + h * 0.9, w * 0.17, h * 0.12);
    } else {
      // cart_tall: Teal street kiosk / delivery stall
      const pTopBackL = this.project(cx - halfW, obs.height, obs.z + obs.depth);
      const pTopBackR = this.project(cx + halfW, obs.height, obs.z + obs.depth);
      if (pTopBackL.visible && pTopBackR.visible) {
        ctx.fillStyle = '#14B8A6';
        ctx.beginPath();
        ctx.moveTo(pTopL.sx, pTopL.sy);
        ctx.lineTo(pTopR.sx, pTopR.sy);
        ctx.lineTo(pTopBackR.sx, pTopBackR.sy);
        ctx.lineTo(pTopBackL.sx, pTopBackL.sy);
        ctx.closePath();
        ctx.fill();
      }

      ctx.fillStyle = '#0F766E';
      roundRect(ctx, x, y + h * 0.08, w, h * 0.84, Math.max(3, w * 0.08));
      ctx.fill();
      ctx.strokeStyle = cycle > 0.4 ? 'rgba(94, 234, 212, 0.5)' : '#042F2E';
      ctx.lineWidth = Math.max(1.5, w * 0.024);
      ctx.stroke();

      ctx.fillStyle = '#99F6E4';
      roundRect(ctx, x + w * 0.1, y + h * 0.22, w * 0.8, h * 0.54, Math.max(2, w * 0.04));
      ctx.fill();

      ctx.fillStyle = '#5EEAD4';
      for (let i = 1; i <= 4; i++) {
        ctx.fillRect(x + w * 0.13, y + h * 0.22 + ((h * 0.54) / 5) * i, w * 0.74, Math.max(1.5, h * 0.025));
      }

      ctx.fillStyle = '#B91C1C';
      ctx.fillRect(x - w * 0.03, y, w * 1.06, h * 0.13);
      ctx.fillStyle = '#FFFFFF';
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(x + i * w * 0.26, y, w * 0.13, h * 0.13);
      }

      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(x + w * 0.14, y + h * 0.84, Math.max(2.5, w * 0.065), 0, Math.PI * 2);
      ctx.arc(x + w * 0.86, y + h * 0.84, Math.max(2.5, w * 0.065), 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0F172A';
      ctx.fillRect(x + w * 0.08, y + h * 0.9, w * 0.18, h * 0.12);
      ctx.fillRect(x + w * 0.74, y + h * 0.9, w * 0.18, h * 0.12);
    }

    ctx.restore();
  }

  private drawMonsoonPuddles(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    const spacing = 16;
    const offset = engine.roadOffset % spacing;
    for (let z = WORLD.SPAWN_Z; z >= 2.5; z -= spacing) {
      const sz = z - offset;
      if (sz < 2.2) continue;
      const lane = (Math.floor((z + 500) / spacing) % 3) - 1;
      const p = this.project(lane * WORLD.LANE_WIDTH * 0.9, 0.01, sz);
      if (!p.visible) continue;
      const rw = Math.max(10, 0.75 * p.scale);
      const rh = Math.max(3, 0.16 * p.scale);
      ctx.save();
      ctx.fillStyle = 'rgba(125, 211, 252, 0.18)';
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy, rw, rh, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.25)';
      ctx.lineWidth = 1;
      const ripple = (engine.time * 1.4 + z * 0.3) % 1;
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy, rw * ripple * 0.8, rh * ripple * 0.8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawMonsoonRain(ctx: CanvasRenderingContext2D, w: number, h: number, time: number): void {
    ctx.save();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    const drops = 48;
    for (let i = 0; i < drops; i++) {
      const seedX = ((i * 73.13 + time * 260) % (w + 120)) - 60;
      const seedY = ((i * 191.7 + time * 920) % (h + 80)) - 40;
      ctx.moveTo(seedX, seedY);
      ctx.lineTo(seedX - 9, seedY + 28);
    }
    ctx.stroke();
    ctx.restore();
  }

  private drawPowerUp(ctx: CanvasRenderingContext2D, pu: PowerUp, time: number): void {
    const cx = pu.lane * WORLD.LANE_WIDTH;
    const bob = Math.sin(time * 4.5 + pu.id) * 0.2;
    const lift = pu.collected ? pu.collectAnim * 1.6 : 0;
    const p = this.project(cx, pu.y + bob + lift, pu.z);
    if (!p.visible) return;

    const pGround = this.project(cx, 0, pu.z);
    const r = Math.max(10, 0.62 * p.scale) * (pu.collected ? 1 + pu.collectAnim * 0.5 : 1);

    const color =
      pu.type === 'magnet'
        ? '#FB7185'
        : pu.type === 'shield'
          ? '#38BDF8'
          : '#4ADE80';
    const darkColor =
      pu.type === 'magnet'
        ? '#BE123C'
        : pu.type === 'shield'
          ? '#0284C7'
          : '#15803D';

    ctx.save();
    if (pu.collected) {
      ctx.globalAlpha = Math.max(0, 1 - pu.collectAnim);
    } else if (pGround.visible) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.beginPath();
      ctx.ellipse(pGround.sx, pGround.sy, r * 0.85, r * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle outer aura ring (restrained so nearby obstacles remain clear)
    const pulse = 1.16 + 0.1 * Math.sin(time * 6 + pu.id);
    ctx.strokeStyle = color;
    ctx.globalAlpha = (pu.collected ? 1 - pu.collectAnim : 1) * 0.34;
    ctx.lineWidth = Math.max(1.5, r * 0.1);
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, r * pulse, 0, Math.PI * 2);
    ctx.stroke();

    // Solid glowing orb body
    ctx.globalAlpha = pu.collected ? Math.max(0, 1 - pu.collectAnim) : 1;
    const orbGrad = ctx.createRadialGradient(p.sx - r * 0.28, p.sy - r * 0.3, r * 0.1, p.sx, p.sy, r);
    orbGrad.addColorStop(0, '#FFFFFF');
    orbGrad.addColorStop(0.32, color);
    orbGrad.addColorStop(1, darkColor);
    ctx.fillStyle = orbGrad;
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(1.5, r * 0.1);
    ctx.stroke();

    // Crisp inner icon
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#FFFFFF';
    if (pu.type === 'magnet') {
      // U-shaped magnet
      ctx.lineWidth = Math.max(2.5, r * 0.2);
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.arc(p.sx, p.sy - r * 0.04, r * 0.36, Math.PI, 0, true);
      ctx.stroke();
      ctx.fillRect(p.sx - r * 0.46, p.sy - r * 0.38, r * 0.22, r * 0.36);
      ctx.fillRect(p.sx + r * 0.24, p.sy - r * 0.38, r * 0.22, r * 0.36);
    } else if (pu.type === 'shield') {
      ctx.beginPath();
      ctx.moveTo(p.sx, p.sy - r * 0.48);
      ctx.lineTo(p.sx + r * 0.4, p.sy - r * 0.28);
      ctx.lineTo(p.sx + r * 0.32, p.sy + r * 0.18);
      ctx.lineTo(p.sx, p.sy + r * 0.5);
      ctx.lineTo(p.sx - r * 0.32, p.sy + r * 0.18);
      ctx.lineTo(p.sx - r * 0.4, p.sy - r * 0.28);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.font = `800 ${Math.max(10, Math.round(r * 0.85))}px "Bricolage Grotesque", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('2×', p.sx, p.sy + r * 0.04);
    }

    ctx.restore();
  }

  private drawCoin(ctx: CanvasRenderingContext2D, coin: Coin, time: number, cycle: number): void {
    const cx = coin.x * WORLD.LANE_WIDTH;
    const bob = Math.sin(time * 5 + coin.id * 0.8) * 0.12;
    const lift = coin.collected ? coin.collectAnim * 1.8 : 0;
    const p = this.project(cx, coin.y + bob + lift, coin.z);
    if (!p.visible) return;

    const pGround = this.project(cx, 0, coin.z);
    const radius = Math.max(4, 0.38 * p.scale) * (coin.collected ? 1 + coin.collectAnim * 0.42 : 1);
    const spin = Math.cos(time * 4.8 + coin.id * 0.9);
    const widthScale = Math.max(0.24, Math.abs(spin));

    ctx.save();
    if (coin.collected) {
      ctx.globalAlpha = Math.max(0, 1 - coin.collectAnim);
    } else if (pGround.visible) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath();
      ctx.ellipse(pGround.sx, pGround.sy, radius * 0.68, radius * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp rimmed coin without a blinding halo so obstacles behind coin lines stay crystal clear
    ctx.fillStyle = '#92400E';
    ctx.beginPath();
    ctx.ellipse(p.sx + radius * 0.1, p.sy, radius * widthScale, radius, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.ellipse(p.sx, p.sy, radius * widthScale, radius, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = Math.max(1, radius * 0.1);
    ctx.stroke();

    ctx.fillStyle = '#FCD34D';
    ctx.beginPath();
    ctx.ellipse(p.sx, p.sy, radius * 0.72 * widthScale, radius * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle specular glint directly inside the coin face
    ctx.strokeStyle = `rgba(255, 251, 235, ${(0.55 + cycle * 0.12).toFixed(2)})`;
    ctx.lineWidth = Math.max(1, radius * 0.12);
    ctx.beginPath();
    ctx.ellipse(p.sx, p.sy, radius * 0.48 * widthScale, radius * 0.48, 0, Math.PI * 1.1, Math.PI * 1.78);
    ctx.stroke();

    ctx.restore();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, engine: GameEngine, cycle: number): void {
    const pl = engine.player;
    const outfit = getOutfitById(engine.outfitId);
    const worldX = pl.x * WORLD.LANE_WIDTH;

    const pGround = this.project(worldX, 0, WORLD.PLAYER_Z);
    const pFeet = this.project(worldX, pl.y, WORLD.PLAYER_Z);
    if (!pGround.visible || !pFeet.visible) return;

    const unit = pFeet.scale;

    // Blink briefly after shield shatters
    if (pl.invulnTimer > 0 && Math.floor(pl.invulnTimer * 16) % 2 === 0) {
      ctx.save();
      ctx.globalAlpha = 0.55;
    } else {
      ctx.save();
    }

    // Dynamic ground shadow (wider when sliding low!)
    const shadowScale = (pl.isSliding ? 1.24 : 1) * Math.max(0.38, 1 - pl.y * 0.2);
    const shadowAlpha = Math.max(0.16, 0.44 - pl.y * 0.1);
    ctx.fillStyle = `rgba(15, 23, 42, ${shadowAlpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(pGround.sx, pGround.sy + unit * 0.04, unit * 0.64 * shadowScale, unit * 0.2 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Front-facing standing idle pose on the title screen before Start Game is clicked
    if (engine.state === 'TITLE_MENU') {
      this.drawFrontFacingIdlePlayer(ctx, engine, pFeet.sx, pFeet.sy, unit, outfit, cycle);
      ctx.restore();
      return;
    }

    // Smooth front -> back spin-hop turnaround when launching from the title screen
    const turnDur = 0.56;
    const isTurning = engine.state === 'PLAYING' && engine.runTurnActive && engine.runTurnTimer < turnDur;
    if (isTurning) {
      const raw = Math.max(0, Math.min(1, engine.runTurnTimer / turnDur));
      const eased = raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2;
      const spinCos = Math.cos(eased * Math.PI);
      const hopY = Math.sin(raw * Math.PI) * unit * 0.28;

      // Subtle motion-swoosh arc selling the snappy turnaround pivot
      if (raw > 0.14 && raw < 0.86) {
        const sAlpha = Math.sin(((raw - 0.14) / 0.72) * Math.PI) * 0.55;
        ctx.save();
        ctx.strokeStyle = `rgba(255, 251, 235, ${sAlpha.toFixed(2)})`;
        ctx.lineWidth = Math.max(2, unit * 0.055);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.ellipse(pFeet.sx, pFeet.sy - unit * 0.9 - hopY * 0.4, unit * 0.72, unit * 0.19, 0, Math.PI * 0.12, Math.PI * 0.88);
        ctx.stroke();
        ctx.restore();
      }

      if (raw < 0.5) {
        const sx = Math.max(0.08, spinCos);
        ctx.save();
        ctx.translate(pFeet.sx, pFeet.sy - hopY);
        ctx.scale(sx, 1 + Math.sin(raw * Math.PI) * 0.06);
        this.drawFrontFacingIdlePlayer(ctx, engine, 0, 0, unit, outfit, cycle);
        ctx.restore();
        ctx.restore();
        return;
      }

      // Past midpoint: open smoothly into the rear-view running stride!
      const sxBack = Math.max(0.08, -spinCos);
      ctx.translate(pFeet.sx, pFeet.sy - hopY);
      ctx.scale(sxBack, 1 + Math.sin(raw * Math.PI) * 0.05);
      ctx.translate(-pFeet.sx, -pFeet.sy);
    }

    const isAirborne = !pl.isGrounded;
    const isSliding = pl.isSliding && !isAirborne;
    const isCrashed = engine.state === 'GAME_OVER';
    const phase = pl.runCycle;
    const bob = isAirborne || isSliding ? 0 : Math.abs(Math.sin(phase)) * 0.14;
    const sway = isAirborne || isSliding ? 0 : Math.sin(phase) * 0.06;
    const legSwing = isAirborne ? 0.85 : Math.sin(phase);
    const armSwing = isAirborne ? -0.9 : -Math.sin(phase);

    // Smoothly blend into and out of slide (0 -> 1 -> 0) without squashing the character!
    let slideBlend = 0;
    if (isSliding) {
      const elapsed = WORLD.SLIDE_DURATION - pl.slideTimer;
      const enter = Math.min(1, elapsed / 0.1);
      const exit = Math.min(1, pl.slideTimer / 0.14);
      slideBlend = Math.min(enter, exit);
    }

    const stretchY = 1 + pl.squash * (isSliding ? 0 : 0.16);
    const stretchX = 1 - pl.squash * (isSliding ? 0 : 0.12);

    // Subtle warm spotlight around runner at night so hoodie pops without glare
    if (cycle > 0.58) {
      const aura = ctx.createRadialGradient(
        pFeet.sx,
        pFeet.sy - unit * (1.1 - slideBlend * 0.45),
        unit * 0.2,
        pFeet.sx,
        pFeet.sy - unit * (1.1 - slideBlend * 0.45),
        unit * 1.55
      );
      aura.addColorStop(0, `rgba(253, 224, 71, ${(0.14 * cycle).toFixed(2)})`);
      aura.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(pFeet.sx, pFeet.sy - unit * (1.1 - slideBlend * 0.45), unit * 1.55, 0, Math.PI * 2);
      ctx.fill();
    }

    // Active Magnet pulsing ring around boy
    if (engine.magnetTimer > 0 && engine.state === 'PLAYING') {
      const pulse = (engine.time * 1.8) % 1;
      ctx.strokeStyle = `rgba(251, 113, 133, ${(1 - pulse) * 0.7})`;
      ctx.lineWidth = Math.max(2, unit * 0.055);
      ctx.beginPath();
      ctx.arc(pFeet.sx, pFeet.sy - unit * (1.15 - slideBlend * 0.45), unit * (0.65 + pulse * 1.1), 0, Math.PI * 2);
      ctx.stroke();
    }

    // Active NITRO DASH blazing golden-orange flame aura around runner
    if (engine.activeSkill === 'dash' && !isCrashed && engine.state === 'PLAYING') {
      const cy = pFeet.sy - unit * (1.1 - slideBlend * 0.42);
      const pulse = 1 + Math.sin(engine.time * 26) * 0.09;
      const dashGrad = ctx.createRadialGradient(pFeet.sx, cy, unit * 0.25, pFeet.sx, cy, unit * 1.78 * pulse);
      dashGrad.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
      dashGrad.addColorStop(0.45, 'rgba(251, 146, 60, 0.46)');
      dashGrad.addColorStop(0.8, 'rgba(234, 88, 12, 0.16)');
      dashGrad.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = dashGrad;
      ctx.beginPath();
      ctx.arc(pFeet.sx, cy, unit * 1.78 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
      ctx.lineWidth = Math.max(2.5, unit * 0.065);
      ctx.beginPath();
      ctx.ellipse(pFeet.sx, pFeet.sy - unit * 0.15, unit * 1.15 * pulse, unit * 0.26, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Active SLOW-MO rotating violet/cyan time-warp halo
    if (engine.activeSkill === 'slowmo' && !isCrashed && engine.state === 'PLAYING') {
      const cy = pFeet.sy - unit * (1.15 - slideBlend * 0.42);
      ctx.save();
      ctx.translate(pFeet.sx, cy);
      ctx.rotate(engine.time * 2.1);
      ctx.strokeStyle = 'rgba(196, 181, 253, 0.78)';
      ctx.lineWidth = Math.max(2, unit * 0.055);
      ctx.setLineDash([unit * 0.32, unit * 0.22]);
      ctx.beginPath();
      ctx.arc(0, 0, unit * 1.25, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(pFeet.sx, pFeet.sy - bob * unit);

    if (isCrashed) {
      const t = pl.crashTimer;
      const side = pl.x >= 0 ? -1 : 1;
      const r = pl.crashReason;
      if (r === 'sign_high' || r === 'awning_high') {
        // Overhead bonk recoil: snaps backward and drops low
        const tilt = Math.min(0.88, t * 4.6) * side;
        ctx.rotate(tilt);
        ctx.translate(0, -unit * 0.16 * Math.abs(Math.sin(Math.min(Math.PI * 1.4, t * 7))));
      } else if (r === 'van_moving' || r === 'auto_moving' || r === 'auto_rickshaw') {
        // Moving vehicle knockback spin tumble
        const spin = Math.min(2.15, t * 7.2) * side;
        const arcY = Math.sin(Math.min(Math.PI, t * 4.5)) * 0.55;
        ctx.translate(side * unit * Math.min(0.45, t * 1.4), -unit * arcY);
        ctx.rotate(spin);
      } else if (r === 'barrier_low' || r === 'drum_low') {
        // Low trip forward stumble somersault
        const pitch = Math.min(1.52, t * 5.8) * side;
        ctx.translate(0, -unit * 0.34 * Math.sin(Math.min(Math.PI, t * 5.2)));
        ctx.rotate(pitch);
      } else {
        // Stall/crate damped recoil wobble
        const wobble = Math.sin(t * 16) * Math.exp(-t * 3.8) * 0.25;
        ctx.rotate(Math.min(0.95, t * 3.6) * side + wobble);
        ctx.translate(0, -unit * 0.22 * Math.sin(Math.min(Math.PI, t * 6)));
      }
    } else {
      ctx.rotate(pl.tilt * (1 - slideBlend * 0.35) + sway - slideBlend * 0.22);
    }

    ctx.scale(stretchX, stretchY);

    const u = unit;

    // Ground-skimming slide scuff lines under sneakers
    if (slideBlend > 0.25) {
      ctx.save();
      ctx.strokeStyle = `rgba(254, 240, 138, ${(0.55 * slideBlend).toFixed(2)})`;
      ctx.lineWidth = Math.max(2, u * 0.045);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-u * 0.38, -u * 0.02);
      ctx.lineTo(-u * 0.62, u * 0.14);
      ctx.moveTo(u * 0.45, -u * 0.02);
      ctx.lineTo(u * 0.72, u * 0.12);
      ctx.stroke();
      ctx.restore();
    }

    // Dedicated Natural Athletic Slide Pose vs Standard Run/Jump Pose
    const hipDrop = slideBlend * u * 0.54;
    const torsoTop = -u * 1.62 + hipDrop;

    const drawLeg = (side: -1 | 1, swingVal: number) => {
      if (slideBlend > 0.1) {
        const hipX = side * u * 0.18;
        const hipY = -u * 0.88 + hipDrop;
        // Left leg tucked low underneath, right leg extended smoothly outward to the side
        const kneeX = side === -1 ? -u * 0.38 : u * 0.42;
        const kneeY = side === -1 ? -u * 0.36 : -u * 0.24;
        const footX = side === -1 ? -u * 0.2 : u * 0.68;
        const footY = side === -1 ? -u * 0.04 : -u * 0.06;
        const legCol = side === -1 ? outfit.pantsLeft : outfit.pantsRight;
        this.draw3DCapsule(
          ctx, hipX, hipY, kneeX, kneeY, footX, footY - u * 0.1,
          u * 0.25, legCol, lerpColor(legCol, '#020617', 0.42), lerpColor(legCol, '#FFFFFF', 0.24)
        );
        this.draw3DSneaker(ctx, footX, footY, u * 0.29, u * 0.18, outfit.shoeAccent);
        return;
      }

      const hipX = side * u * 0.19;
      const hipY = -u * 0.88;
      const lift = isAirborne
        ? (side === -1 ? u * 0.36 : u * 0.22)
        : Math.max(0, side === -1 ? swingVal : -swingVal) * u * 0.28;
      const footX = hipX + side * u * 0.02 + (isAirborne ? side * u * 0.04 : 0);
      const footY = -lift - (isAirborne ? u * 0.08 : 0);
      const kneeOut = side * u * 0.05;
      const legCol = side === -1 ? outfit.pantsLeft : outfit.pantsRight;

      this.draw3DCapsule(
        ctx, hipX, hipY, hipX + kneeOut, (hipY + footY) * 0.52 - lift * 0.18, footX, footY - u * 0.14,
        u * 0.27, legCol, lerpColor(legCol, '#020617', 0.42), lerpColor(legCol, '#FFFFFF', 0.24)
      );

      this.draw3DSneaker(ctx, footX, footY, u * 0.3, u * 0.19 + (lift / u) * u * 0.08, outfit.shoeAccent);
    };

    if (legSwing > 0 || slideBlend > 0.1) {
      drawLeg(-1, legSwing);
      drawLeg(1, legSwing);
    } else {
      drawLeg(1, legSwing);
      drawLeg(-1, legSwing);
    }

    const drawArm = (side: -1 | 1, swing: number) => {
      const shX = side * u * 0.4;
      const shY = torsoTop + u * 0.14;
      let elbowX: number;
      let elbowY: number;
      let handX: number;
      let handY: number;

      if (slideBlend > 0.1) {
        if (side === -1) {
          elbowX = shX - u * 0.22;
          elbowY = shY + u * 0.34;
          handX = elbowX - u * 0.14;
          handY = Math.min(-u * 0.12, elbowY + u * 0.26);
        } else {
          elbowX = shX + u * 0.28;
          elbowY = shY + u * 0.08;
          handX = elbowX + u * 0.16;
          handY = elbowY - u * 0.18;
        }
      } else {
        elbowX = shX + side * u * 0.15;
        elbowY = isAirborne ? shY - u * 0.26 : shY + u * 0.34 - side * swing * u * 0.12;
        handX = elbowX + side * u * (isAirborne ? 0.12 : 0.04);
        handY = isAirborne ? elbowY - u * 0.26 : elbowY + u * 0.18 - side * swing * u * 0.14;
      }

      this.draw3DCapsule(
        ctx, shX, shY, elbowX, elbowY, handX, handY,
        u * 0.23, outfit.hoodieMain, outfit.hoodieShadow, outfit.hoodieLight
      );

      // Rounded 3D cuff & skin-shaded fist sphere
      ctx.fillStyle = outfit.hoodieDark;
      ctx.beginPath();
      ctx.arc(handX, handY - u * 0.02, u * 0.098, 0, Math.PI * 2);
      ctx.fill();

      const handGrad = ctx.createRadialGradient(
        handX - u * 0.028, handY + u * 0.015, u * 0.01,
        handX, handY + u * 0.04, u * 0.095
      );
      handGrad.addColorStop(0, '#F6C7A3');
      handGrad.addColorStop(0.6, '#D99B72');
      handGrad.addColorStop(1, '#9E6240');
      ctx.fillStyle = handGrad;
      ctx.beginPath();
      ctx.arc(handX, handY + u * 0.04, u * 0.086, 0, Math.PI * 2);
      ctx.fill();
    };

    drawArm(-1, armSwing);
    drawArm(1, armSwing);

    // TORSO: Volumetric 3D Sculpted Hoodie with spherical key-light & ambient occlusion!
    const torsoW = u * 0.88;
    const torsoH = u * (0.81 - slideBlend * 0.08);

    ctx.fillStyle = outfit.hoodieShadow;
    roundRect(ctx, -torsoW * 0.52, torsoTop, torsoW * 1.04, torsoH, u * 0.25);
    ctx.fill();

    const hoodieGrad = ctx.createRadialGradient(
      -torsoW * 0.18, torsoTop + torsoH * 0.22, u * 0.06,
      0, torsoTop + torsoH * 0.45, torsoW * 0.72
    );
    hoodieGrad.addColorStop(0, lerpColor(outfit.hoodieLight, '#FFFFFF', 0.22));
    hoodieGrad.addColorStop(0.38, outfit.hoodieLight);
    hoodieGrad.addColorStop(0.76, outfit.hoodieMain);
    hoodieGrad.addColorStop(1, outfit.hoodieDark);
    ctx.fillStyle = hoodieGrad;
    roundRect(ctx, -torsoW * 0.48, torsoTop + u * 0.02, torsoW * 0.96, torsoH * 0.96, u * 0.23);
    ctx.fill();

    // 3D cylindrical ribbed waist hem
    const hemGrad = ctx.createLinearGradient(-torsoW * 0.46, 0, torsoW * 0.46, 0);
    hemGrad.addColorStop(0, outfit.hoodieDark);
    hemGrad.addColorStop(0.35, outfit.hoodieMain);
    hemGrad.addColorStop(1, outfit.hoodieShadow);
    ctx.fillStyle = hemGrad;
    roundRect(ctx, -torsoW * 0.46, torsoTop + torsoH - u * 0.13, torsoW * 0.92, u * 0.13, u * 0.06);
    ctx.fill();

    // Subtle crisp upper rim highlight along shoulders
    ctx.strokeStyle = outfit.rimHighlight;
    ctx.lineWidth = u * 0.05;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, torsoTop + u * 0.34, torsoW * 0.43, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    // Sculpted 3D hood volume resting behind neck with inner fold shadow
    const hoodGrad = ctx.createRadialGradient(
      -u * 0.08, torsoTop + u * 0.01, u * 0.03,
      0, torsoTop + u * 0.08, u * 0.34
    );
    hoodGrad.addColorStop(0, outfit.hoodieMain);
    hoodGrad.addColorStop(0.7, outfit.hoodieDark);
    hoodGrad.addColorStop(1, outfit.hoodieShadow);
    ctx.fillStyle = hoodGrad;
    ctx.beginPath();
    ctx.ellipse(0, torsoTop + u * 0.06, u * 0.33, u * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();

    // HEAD & 3D SCULPTED HAIR (spherical shading + layered hair volume!)
    const headY = torsoTop - u * (0.28 - slideBlend * 0.16);
    const headR = u * 0.31;

    // Shaded ears
    for (const es of [-1, 1] as const) {
      const eg = ctx.createRadialGradient(
        es * headR * 0.94 - u * 0.02, headY, u * 0.01,
        es * headR * 0.94, headY + u * 0.02, u * 0.085
      );
      eg.addColorStop(0, '#F3C09A');
      eg.addColorStop(1, '#A66A46');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(es * headR * 0.94, headY + u * 0.02, u * 0.078, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cylindrical shaded neck
    const neckGrad = ctx.createLinearGradient(-u * 0.12, 0, u * 0.12, 0);
    neckGrad.addColorStop(0, '#A66A46');
    neckGrad.addColorStop(0.4, '#E0A47A');
    neckGrad.addColorStop(1, '#985B38');
    ctx.fillStyle = neckGrad;
    ctx.fillRect(-u * 0.12, headY + headR * 0.52, u * 0.24, u * 0.2);

    // 3D sphere head base
    const headGrad = ctx.createRadialGradient(
      -headR * 0.28, headY - headR * 0.28, headR * 0.1,
      0, headY, headR * 1.05
    );
    headGrad.addColorStop(0, '#3F3A36');
    headGrad.addColorStop(0.5, '#1E1B18');
    headGrad.addColorStop(1, '#090D16');
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.arc(0, headY, headR, 0, Math.PI * 2);
    ctx.fill();

    // Layered 3D glossy hair volume
    const hairGrad = ctx.createRadialGradient(
      -headR * 0.26, headY - headR * 0.56, headR * 0.06,
      0, headY - headR * 0.3, headR * 1.08
    );
    hairGrad.addColorStop(0, '#334155');
    hairGrad.addColorStop(0.45, '#111827');
    hairGrad.addColorStop(1, '#020617');
    ctx.fillStyle = hairGrad;
    ctx.beginPath();
    ctx.ellipse(0, headY - headR * 0.35, headR * 0.98, headR * 0.66, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-headR * 0.32, headY - headR * 0.85, headR * 0.36, 0, Math.PI * 2);
    ctx.arc(headR * 0.16, headY - headR * 0.92, headR * 0.38, 0, Math.PI * 2);
    ctx.arc(headR * 0.52, headY - headR * 0.65, headR * 0.28, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(253, 224, 71, 0.38)';
    ctx.lineWidth = u * 0.032;
    ctx.beginPath();
    ctx.arc(0, headY - headR * 0.15, headR * 0.88, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();

    // Unlockable head cosmetic: Pro Headband or Street Backwards Cap
    if (engine.accessoryId === 'headband') {
      const swayTail = Math.sin(engine.time * 12 + phase * 0.3) * u * 0.08;
      // Fluttering rear tie tails
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = u * 0.075;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, headY - headR * 0.18);
      ctx.quadraticCurveTo(-u * 0.14 + swayTail, headY + u * 0.08, -u * 0.22 + swayTail * 1.4, headY + u * 0.26);
      ctx.moveTo(0, headY - headR * 0.18);
      ctx.quadraticCurveTo(u * 0.15 + swayTail, headY + u * 0.06, u * 0.2 + swayTail * 1.2, headY + u * 0.24);
      ctx.stroke();

      // Athletic headband wrap
      ctx.fillStyle = '#DC2626';
      roundRect(ctx, -headR * 1.02, headY - headR * 0.34, headR * 2.04, u * 0.13, u * 0.05);
      ctx.fill();
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(-headR * 0.98, headY - headR * 0.23, headR * 1.96, u * 0.032);
      // Knot at center back
      ctx.fillStyle = '#B91C1C';
      ctx.beginPath();
      ctx.arc(0, headY - headR * 0.18, u * 0.065, 0, Math.PI * 2);
      ctx.fill();
    } else if (engine.accessoryId === 'cap') {
      // Cool backwards snapback cap (rear 3/4 view)
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(0, headY - headR * 0.14, headR * 1.05, Math.PI, 0, false);
      ctx.lineTo(headR * 1.05, headY - headR * 0.02);
      ctx.lineTo(-headR * 1.05, headY - headR * 0.02);
      ctx.closePath();
      ctx.fill();

      // Subtle cap panel highlight
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(0, headY - headR * 0.22, headR * 0.92, Math.PI * 1.15, Math.PI * 1.85, false);
      ctx.fill();

      // Top cap button
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(0, headY - headR * 1.14, u * 0.045, 0, Math.PI * 2);
      ctx.fill();

      // Rear snapback strap arch
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.arc(0, headY - headR * 0.04, headR * 0.34, Math.PI, 0, false);
      ctx.fill();

      // Backwards flat brim projecting toward viewer over nape
      ctx.fillStyle = '#1E293B';
      roundRect(ctx, -headR * 0.72, headY - headR * 0.08, headR * 1.44, u * 0.17, u * 0.07);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      roundRect(ctx, -headR * 0.62, headY + u * 0.03, headR * 1.24, u * 0.035, u * 0.02);
      ctx.fill();
    } else if (engine.accessoryId === 'headphones') {
      // Sleek chunky street headphones with glowing cyan earcup accents
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = u * 0.11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, headY - headR * 0.04, headR * 1.06, Math.PI * 1.05, Math.PI * 1.95, false);
      ctx.stroke();

      ctx.strokeStyle = '#22D3EE';
      ctx.lineWidth = u * 0.035;
      ctx.beginPath();
      ctx.arc(0, headY - headR * 0.04, headR * 1.12, Math.PI * 1.16, Math.PI * 1.84, false);
      ctx.stroke();

      // Left & right earcups
      for (const side of [-1, 1] as const) {
        const cxCup = side * headR * 1.02;
        ctx.fillStyle = '#0F172A';
        roundRect(ctx, cxCup - u * 0.11, headY - u * 0.14, u * 0.22, u * 0.3, u * 0.08);
        ctx.fill();
        ctx.fillStyle = '#06B6D4';
        roundRect(ctx, cxCup - u * 0.07, headY - u * 0.08, u * 0.14, u * 0.18, u * 0.05);
        ctx.fill();
        ctx.fillStyle = '#CFFAFE';
        ctx.beginPath();
        ctx.arc(cxCup, headY, u * 0.032, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (engine.accessoryId === 'crown') {
      // Gleaming 3-point golden Gully Champion crown
      const cw = headR * 1.56;
      const ch = u * 0.36;
      const cyBase = headY - headR * 0.88;
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.moveTo(-cw * 0.5, cyBase + ch * 0.1);
      ctx.lineTo(-cw * 0.56, cyBase - ch * 0.65);
      ctx.lineTo(-cw * 0.2, cyBase - ch * 0.2);
      ctx.lineTo(0, cyBase - ch * 0.92);
      ctx.lineTo(cw * 0.2, cyBase - ch * 0.2);
      ctx.lineTo(cw * 0.56, cyBase - ch * 0.65);
      ctx.lineTo(cw * 0.5, cyBase + ch * 0.1);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(-cw * 0.45, cyBase + ch * 0.02);
      ctx.lineTo(-cw * 0.5, cyBase - ch * 0.58);
      ctx.lineTo(-cw * 0.18, cyBase - ch * 0.16);
      ctx.lineTo(0, cyBase - ch * 0.84);
      ctx.lineTo(cw * 0.18, cyBase - ch * 0.16);
      ctx.lineTo(cw * 0.5, cyBase - ch * 0.58);
      ctx.lineTo(cw * 0.45, cyBase + ch * 0.02);
      ctx.closePath();
      ctx.fill();

      // Tiny ruby & emerald crown gems
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(0, cyBase - ch * 0.18, u * 0.048, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(-cw * 0.26, cyBase - ch * 0.12, u * 0.036, 0, Math.PI * 2);
      ctx.arc(cw * 0.26, cyBase - ch * 0.12, u * 0.036, 0, Math.PI * 2);
      ctx.fill();

      // Base sheen band
      ctx.fillStyle = '#FEF08A';
      roundRect(ctx, -cw * 0.48, cyBase - u * 0.04, cw * 0.96, u * 0.08, u * 0.03);
      ctx.fill();
    }

    // 3D VOLUMETRIC BACKPACK (real-time side gusset thickness shifts with player lane!)
    const packBounce = isAirborne ? -u * 0.06 : isSliding ? -u * 0.02 : Math.sin(phase - 0.65) * u * 0.035;
    const packW = u * 0.63;
    const packH = u * 0.66;
    const packX = -packW * 0.5;
    const packY = torsoTop + u * 0.11 + packBounce;
    const gussetDir = -Math.sign(pl.x || 0.2);
    const gussetW = u * (0.09 + Math.abs(pl.x) * 0.06);

    ctx.strokeStyle = outfit.packDark;
    ctx.lineWidth = u * 0.115;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-u * 0.28, torsoTop + u * 0.02);
    ctx.lineTo(-u * 0.32, packY + packH * 0.72);
    ctx.moveTo(u * 0.28, torsoTop + u * 0.02);
    ctx.lineTo(u * 0.32, packY + packH * 0.72);
    ctx.stroke();

    ctx.strokeStyle = outfit.strapColor;
    ctx.lineWidth = u * 0.05;
    ctx.beginPath();
    ctx.arc(0, packY + u * 0.01, u * 0.12, Math.PI, 0);
    ctx.stroke();

    // Glossy 3D cylindrical water bottle in side mesh pocket
    const bottleX = packX + packW - u * 0.04;
    const bottleY = packY + u * 0.16;
    const bGrad = ctx.createLinearGradient(bottleX, 0, bottleX + u * 0.14, 0);
    bGrad.addColorStop(0, lerpColor(outfit.bottleColor, '#0F172A', 0.25));
    bGrad.addColorStop(0.38, lerpColor(outfit.bottleColor, '#FFFFFF', 0.4));
    bGrad.addColorStop(1, lerpColor(outfit.bottleColor, '#0F172A', 0.4));
    ctx.fillStyle = bGrad;
    roundRect(ctx, bottleX, bottleY, u * 0.135, u * 0.25, u * 0.045);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(bottleX + u * 0.025, bottleY - u * 0.045, u * 0.085, u * 0.05);

    // Ambient occlusion shadow cast onto the hoodie behind backpack
    ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
    roundRect(ctx, packX - u * 0.03, packY + u * 0.06, packW + u * 0.06, packH + u * 0.02, u * 0.16);
    ctx.fill();

    // 3D extruded side gusset panel (shifts subtly as hero switches lanes!)
    ctx.fillStyle = lerpColor(outfit.packDark, '#020617', 0.38);
    if (gussetDir < 0) {
      roundRect(ctx, packX - gussetW * 0.5, packY + u * 0.02, gussetW + u * 0.1, packH * 0.96, u * 0.12);
    } else {
      roundRect(ctx, packX + packW - u * 0.1 - gussetW * 0.5, packY + u * 0.02, gussetW + u * 0.1, packH * 0.96, u * 0.12);
    }
    ctx.fill();

    // Main 3D rounded pack compartment
    const packGrad = ctx.createRadialGradient(
      packX + packW * 0.32, packY + packH * 0.24, u * 0.04,
      packX + packW * 0.5, packY + packH * 0.55, packW * 0.85
    );
    packGrad.addColorStop(0, lerpColor(outfit.packLight, '#FFFFFF', 0.22));
    packGrad.addColorStop(0.35, outfit.packLight);
    packGrad.addColorStop(0.75, outfit.packMain);
    packGrad.addColorStop(1, outfit.packDark);
    ctx.fillStyle = packGrad;
    roundRect(ctx, packX, packY, packW, packH, u * 0.15);
    ctx.fill();

    // Top flap overhang drop shadow + curved bevel top flap
    ctx.fillStyle = 'rgba(2, 6, 23, 0.25)';
    roundRect(ctx, packX + u * 0.02, packY + packH * 0.28, packW - u * 0.04, packH * 0.14, u * 0.08);
    ctx.fill();
    const flapGrad = ctx.createLinearGradient(0, packY, 0, packY + packH * 0.38);
    flapGrad.addColorStop(0, lerpColor(outfit.packLight, '#FFFFFF', 0.26));
    flapGrad.addColorStop(1, outfit.packMain);
    ctx.fillStyle = flapGrad;
    roundRect(ctx, packX, packY, packW, packH * 0.37, u * 0.15);
    ctx.fill();

    // Sculpted 3D lower pocket with top gloss edge
    const pocketGrad = ctx.createLinearGradient(0, packY + packH * 0.48, 0, packY + packH * 0.88);
    pocketGrad.addColorStop(0, lerpColor(outfit.packPocket, '#FFFFFF', 0.16));
    pocketGrad.addColorStop(1, lerpColor(outfit.packPocket, '#020617', 0.32));
    ctx.fillStyle = pocketGrad;
    roundRect(ctx, packX + packW * 0.12, packY + packH * 0.49, packW * 0.76, packH * 0.39, u * 0.09);
    ctx.fill();

    ctx.fillStyle = outfit.strapColor;
    ctx.fillRect(packX + packW * 0.22, packY + packH * 0.22, u * 0.075, packH * 0.32);
    ctx.fillRect(packX + packW * 0.78 - u * 0.075, packY + packH * 0.22, u * 0.075, packH * 0.32);

    ctx.fillStyle = outfit.buckleColor;
    ctx.fillRect(packX + packW * 0.21, packY + packH * 0.36, u * 0.095, u * 0.068);
    ctx.fillRect(packX + packW * 0.78 - u * 0.085, packY + packH * 0.36, u * 0.095, u * 0.068);

    ctx.fillStyle = 'rgba(248, 250, 252, 0.9)';
    roundRect(ctx, -u * 0.12, packY + packH * 0.68, u * 0.24, u * 0.075, u * 0.03);
    ctx.fill();

    // Unlockable back cosmetic: Animated Wind Scarf fluttering above the backpack!
    if (engine.accessoryId === 'scarf') {
      const wave1 = Math.sin(engine.time * 13) * u * 0.12;
      const wave2 = Math.cos(engine.time * 10 + 0.8) * u * 0.1;
      const neckY = torsoTop + u * 0.06;

      // Trailing ribbon tails fluttering behind shoulders
      ctx.strokeStyle = '#991B1B';
      ctx.lineWidth = u * 0.15;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-u * 0.08, neckY + u * 0.04);
      ctx.quadraticCurveTo(-u * 0.26 + wave1, neckY + u * 0.3, -u * 0.18 + wave2 * 1.6, neckY + u * 0.62);
      ctx.stroke();

      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = u * 0.11;
      ctx.beginPath();
      ctx.moveTo(-u * 0.08, neckY + u * 0.04);
      ctx.quadraticCurveTo(-u * 0.26 + wave1, neckY + u * 0.3, -u * 0.18 + wave2 * 1.6, neckY + u * 0.62);
      ctx.stroke();

      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = u * 0.035;
      ctx.beginPath();
      ctx.moveTo(-u * 0.08, neckY + u * 0.04);
      ctx.quadraticCurveTo(-u * 0.24 + wave1, neckY + u * 0.28, -u * 0.18 + wave2 * 1.5, neckY + u * 0.54);
      ctx.stroke();

      // Secondary shorter fluttering tail
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = u * 0.095;
      ctx.beginPath();
      ctx.moveTo(u * 0.06, neckY + u * 0.04);
      ctx.quadraticCurveTo(u * 0.22 - wave2, neckY + u * 0.24, u * 0.28 + wave1 * 1.1, neckY + u * 0.44);
      ctx.stroke();

      // Cozy wrap collar around neck
      ctx.fillStyle = '#DC2626';
      roundRect(ctx, -u * 0.34, neckY - u * 0.06, u * 0.68, u * 0.14, u * 0.07);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-u * 0.28, neckY + u * 0.02, u * 0.56, u * 0.028);
    }

    // Active SAFETY SHIELD shimmering bubble
    if (engine.hasShield && !isCrashed) {
      const shPulse = 1 + Math.sin(engine.time * 6) * 0.035;
      const sr = u * (1.32 - slideBlend * 0.22) * shPulse;
      const scy = torsoTop + u * 0.48;
      const shGrad = ctx.createRadialGradient(0, scy, sr * 0.45, 0, scy, sr);
      shGrad.addColorStop(0, 'rgba(56, 189, 248, 0.04)');
      shGrad.addColorStop(0.75, 'rgba(56, 189, 248, 0.22)');
      shGrad.addColorStop(1, 'rgba(186, 230, 253, 0.65)');
      ctx.fillStyle = shGrad;
      ctx.beginPath();
      ctx.arc(0, scy, sr, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
      ctx.lineWidth = Math.max(2, u * 0.04);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = Math.max(2, u * 0.055);
      ctx.beginPath();
      ctx.arc(0, scy, sr * 0.86, Math.PI * 1.15, Math.PI * 1.48);
      ctx.stroke();
    }

    // Dizzy stars & brief comic impact burst on crash
    if (isCrashed) {
      if (pl.crashTimer < 0.42) {
        const bAlpha = Math.max(0, 1 - pl.crashTimer / 0.42);
        const burstR = u * (0.65 + pl.crashTimer * 1.9);
        ctx.save();
        ctx.globalAlpha = bAlpha;
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = Math.max(2, u * 0.05);
        for (let i = 0; i < 6; i++) {
          const ang = (i * Math.PI) / 3 + 0.2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * burstR * 0.55, headY + Math.sin(ang) * burstR * 0.55);
          ctx.lineTo(Math.cos(ang) * burstR, headY + Math.sin(ang) * burstR);
          ctx.stroke();
        }
        ctx.restore();
      }
      const isBonk = pl.crashReason === 'sign_high' || pl.crashReason === 'awning_high';
      const starCount = isBonk ? 4 : 3;
      const starRadius = isBonk ? u * 0.095 : u * 0.075;
      for (let i = 0; i < starCount; i++) {
        const a = engine.time * (isBonk ? 7.8 : 6.5) + (i * Math.PI * 2) / starCount;
        const sx = Math.cos(a) * u * (isBonk ? 0.52 : 0.42);
        const sy = headY - headR * 1.18 + Math.sin(a) * u * 0.14;
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.arc(sx, sy, starRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = Math.max(1, u * 0.018);
        ctx.stroke();
      }
    }

    ctx.restore();
    ctx.restore();
  }

  private drawFrontFacingIdlePlayer(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    cx: number,
    cy: number,
    u: number,
    outfit: ReturnType<typeof getOutfitById>,
    cycle: number
  ): void {
    const t = engine.time;
    const breathe = Math.sin(t * 2.4) * u * 0.025;
    const headBob = Math.sin(t * 2.4 + 0.4) * u * 0.015;
    // Gentle friendly wave cycle (waves briefly every ~4.4 seconds)
    const waveCycle = t % 4.4;
    const isWaving = waveCycle < 1.3;
    const waveLift = isWaving ? Math.sin((waveCycle / 1.3) * Math.PI) : 0;
    const waveSwing = isWaving ? Math.sin(t * 14) * u * 0.1 : 0;
    // Natural eye blink every ~3.6 seconds
    const blinkCycle = t % 3.6;
    const isBlinking = blinkCycle > 3.42;

    if (cycle > 0.58) {
      const aura = ctx.createRadialGradient(cx, cy - u * 1.1, u * 0.2, cx, cy - u * 1.1, u * 1.55);
      aura.addColorStop(0, `rgba(253, 224, 71, ${(0.16 * cycle).toFixed(2)})`);
      aura.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy - u * 1.1, u * 1.55, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(cx, cy);

    // Subtle backpack edges peeking behind shoulders
    ctx.fillStyle = outfit.packDark;
    roundRect(ctx, -u * 0.54, -u * 1.5 + breathe, u * 1.08, u * 0.64, u * 0.16);
    ctx.fill();

    // Standing athletic legs & crisp front-facing sneakers
    for (const side of [-1, 1] as const) {
      const hipX = side * u * 0.19;
      const hipY = -u * 0.86 + breathe;
      const footX = side * u * 0.23;
      const footY = -u * 0.12;
      const legCol = side === -1 ? outfit.pantsLeft : outfit.pantsRight;
      this.draw3DCapsule(
        ctx, hipX, hipY, (hipX + footX) * 0.5 + side * u * 0.02, (hipY + footY) * 0.5, footX, footY,
        u * 0.27, legCol, lerpColor(legCol, '#020617', 0.42), lerpColor(legCol, '#FFFFFF', 0.26)
      );
      this.draw3DSneaker(ctx, footX + side * u * 0.03, u * 0.02, u * 0.31, u * 0.19, outfit.shoeAccent);
    }

    const torsoTop = -u * 1.62 + breathe;
    const torsoW = u * 0.88;
    const torsoH = u * 0.81;

    // Left arm relaxed by side; Right arm relaxed or waving happily at the player!
    const drawFrontArm = (side: -1 | 1) => {
      const shX = side * u * 0.41;
      const shY = torsoTop + u * 0.14;
      let elbowX = shX + side * u * 0.16;
      let elbowY = shY + u * 0.36;
      let handX = elbowX + side * u * 0.02;
      let handY = elbowY + u * 0.28;

      if (side === 1 && waveLift > 0.02) {
        elbowX = shX + u * (0.2 + 0.18 * waveLift);
        elbowY = shY + u * (0.32 - 0.52 * waveLift);
        handX = elbowX + u * 0.08 * waveLift + waveSwing;
        handY = elbowY - u * 0.36 * waveLift;
      }

      this.draw3DCapsule(
        ctx, shX, shY, elbowX, elbowY, handX, handY,
        u * 0.23, outfit.hoodieMain, outfit.hoodieShadow, outfit.hoodieLight
      );

      // 3D cuff & radial-shaded hand sphere
      ctx.fillStyle = outfit.hoodieDark;
      ctx.beginPath();
      ctx.arc(handX, handY + u * (side === 1 && waveLift > 0.2 ? 0.03 : -0.02), u * 0.098, 0, Math.PI * 2);
      ctx.fill();
      const hy = handY + u * (side === 1 && waveLift > 0.2 ? -0.04 : 0.04);
      const hg = ctx.createRadialGradient(handX - u * 0.028, hy - u * 0.025, u * 0.01, handX, hy, u * 0.095);
      hg.addColorStop(0, '#FBE0C6');
      hg.addColorStop(0.55, '#E2A478');
      hg.addColorStop(1, '#A0623E');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(handX, hy, u * 0.09, 0, Math.PI * 2);
      ctx.fill();
    };

    drawFrontArm(-1);
    drawFrontArm(1);

    // Volumetric 3D Front Hoodie Torso (spherical key light + ribbed waist cylinder!)
    ctx.fillStyle = outfit.hoodieShadow;
    roundRect(ctx, -torsoW * 0.52, torsoTop, torsoW * 1.04, torsoH, u * 0.25);
    ctx.fill();

    const hoodieGrad = ctx.createRadialGradient(
      -torsoW * 0.18, torsoTop + torsoH * 0.2, u * 0.06,
      0, torsoTop + torsoH * 0.45, torsoW * 0.74
    );
    hoodieGrad.addColorStop(0, lerpColor(outfit.hoodieLight, '#FFFFFF', 0.26));
    hoodieGrad.addColorStop(0.36, outfit.hoodieLight);
    hoodieGrad.addColorStop(0.76, outfit.hoodieMain);
    hoodieGrad.addColorStop(1, outfit.hoodieDark);
    ctx.fillStyle = hoodieGrad;
    roundRect(ctx, -torsoW * 0.48, torsoTop + u * 0.02, torsoW * 0.96, torsoH * 0.96, u * 0.23);
    ctx.fill();

    // Ribbed waist hem cylinder
    const fHemGrad = ctx.createLinearGradient(-torsoW * 0.46, 0, torsoW * 0.46, 0);
    fHemGrad.addColorStop(0, outfit.hoodieDark);
    fHemGrad.addColorStop(0.35, outfit.hoodieMain);
    fHemGrad.addColorStop(1, outfit.hoodieShadow);
    ctx.fillStyle = fHemGrad;
    roundRect(ctx, -torsoW * 0.46, torsoTop + torsoH - u * 0.13, torsoW * 0.92, u * 0.13, u * 0.06);
    ctx.fill();

    // 3D front kangaroo pocket with top lip bevel
    const fPocketGrad = ctx.createLinearGradient(0, torsoTop + torsoH * 0.5, 0, torsoTop + torsoH * 0.8);
    fPocketGrad.addColorStop(0, lerpColor(outfit.hoodieDark, '#0F172A', 0.2));
    fPocketGrad.addColorStop(1, outfit.hoodieShadow);
    ctx.fillStyle = fPocketGrad;
    ctx.globalAlpha = 0.5;
    roundRect(ctx, -torsoW * 0.3, torsoTop + torsoH * 0.52, torsoW * 0.6, torsoH * 0.28, u * 0.09);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Backpack shoulder straps with 3D bevel highlight
    for (const sSide of [-1, 1] as const) {
      this.draw3DCapsule(
        ctx, sSide * u * 0.28, torsoTop + u * 0.06, sSide * u * 0.31, torsoTop + u * 0.28, sSide * u * 0.34, torsoTop + u * 0.52,
        u * 0.105, outfit.packMain, outfit.packDark, outfit.packLight
      );
    }

    // 3D Hoodie collar & crisp white drawstrings
    const collarGrad = ctx.createRadialGradient(-u * 0.08, torsoTop + u * 0.02, u * 0.02, 0, torsoTop + u * 0.06, u * 0.28);
    collarGrad.addColorStop(0, outfit.hoodieMain);
    collarGrad.addColorStop(1, outfit.hoodieShadow);
    ctx.fillStyle = collarGrad;
    ctx.beginPath();
    ctx.ellipse(0, torsoTop + u * 0.05, u * 0.27, u * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = Math.max(1.5, u * 0.028);
    ctx.beginPath();
    ctx.moveTo(-u * 0.08, torsoTop + u * 0.1);
    ctx.lineTo(-u * 0.09, torsoTop + u * 0.34);
    ctx.moveTo(u * 0.08, torsoTop + u * 0.1);
    ctx.lineTo(u * 0.09, torsoTop + u * 0.34);
    ctx.stroke();

    // Optional Scarf wrapped neatly around neck (3D shaded front view)
    if (engine.accessoryId === 'scarf') {
      const wave1 = Math.sin(t * 5) * u * 0.04;
      const neckY = torsoTop + u * 0.08;
      this.draw3DCapsule(
        ctx, u * 0.1, neckY + u * 0.04, u * 0.2 + wave1, neckY + u * 0.26, u * 0.16 + wave1 * 1.4, neckY + u * 0.44,
        u * 0.115, '#DC2626', '#7F1D1D', '#F87171'
      );
      const scGrad = ctx.createLinearGradient(0, neckY - u * 0.06, 0, neckY + u * 0.1);
      scGrad.addColorStop(0, '#F87171');
      scGrad.addColorStop(0.5, '#DC2626');
      scGrad.addColorStop(1, '#7F1D1D');
      ctx.fillStyle = scGrad;
      roundRect(ctx, -u * 0.35, neckY - u * 0.06, u * 0.7, u * 0.15, u * 0.075);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-u * 0.28, neckY + u * 0.02, u * 0.56, u * 0.028);
    }

    // Neck & 3D Sphere-Shaded Friendly Face
    const headY = torsoTop - u * 0.28 + headBob;
    const headR = u * 0.32;

    const fNeckGrad = ctx.createLinearGradient(-u * 0.12, 0, u * 0.12, 0);
    fNeckGrad.addColorStop(0, '#A0623E');
    fNeckGrad.addColorStop(0.42, '#E5A97E');
    fNeckGrad.addColorStop(1, '#985B38');
    ctx.fillStyle = fNeckGrad;
    ctx.fillRect(-u * 0.12, headY + headR * 0.52, u * 0.24, u * 0.2);

    // 3D Shaded Ears
    for (const es of [-1, 1] as const) {
      const eg = ctx.createRadialGradient(
        es * headR * 0.94 - u * 0.02, headY, u * 0.01,
        es * headR * 0.94, headY + u * 0.02, u * 0.088
      );
      eg.addColorStop(0, '#F7CCA6');
      eg.addColorStop(1, '#A66A46');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(es * headR * 0.94, headY + u * 0.02, u * 0.078, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3D Sphere Face with warm key light, subtle bounce light & soft chin terminator shadow
    const faceGrad = ctx.createRadialGradient(
      -headR * 0.28, headY - headR * 0.26, headR * 0.08,
      0, headY + headR * 0.04, headR * 1.08
    );
    faceGrad.addColorStop(0, '#FFE4C7');
    faceGrad.addColorStop(0.42, '#EEB486');
    faceGrad.addColorStop(0.82, '#C8845B');
    faceGrad.addColorStop(1, '#9D603D');
    ctx.fillStyle = faceGrad;
    ctx.beginPath();
    ctx.arc(0, headY, headR, 0, Math.PI * 2);
    ctx.fill();

    // Subtle rosy cheeks
    ctx.fillStyle = 'rgba(244, 114, 182, 0.26)';
    ctx.beginPath();
    ctx.ellipse(-headR * 0.52, headY + headR * 0.2, u * 0.068, u * 0.04, 0, 0, Math.PI * 2);
    ctx.ellipse(headR * 0.52, headY + headR * 0.2, u * 0.068, u * 0.04, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle sculpted 3D nose button
    ctx.fillStyle = 'rgba(154, 92, 56, 0.45)';
    ctx.beginPath();
    ctx.ellipse(u * 0.015, headY + headR * 0.11, u * 0.036, u * 0.024, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 240, 224, 0.65)';
    ctx.beginPath();
    ctx.arc(-u * 0.008, headY + headR * 0.09, u * 0.016, 0, Math.PI * 2);
    ctx.fill();

    // Expressive glossy 3D eyes & natural blink
    if (isBlinking) {
      ctx.strokeStyle = '#1E1B18';
      ctx.lineWidth = Math.max(1.8, u * 0.034);
      ctx.lineCap = 'round';
      for (const sx of [-1, 1] as const) {
        const ex = sx * headR * 0.36;
        ctx.beginPath();
        ctx.moveTo(ex - u * 0.055, headY + u * 0.01);
        ctx.lineTo(ex + u * 0.055, headY + u * 0.01);
        ctx.stroke();
      }
    } else {
      for (const sx of [-1, 1] as const) {
        const ex = sx * headR * 0.36;
        const ey = headY - u * 0.01;
        // Sclera depth
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.ellipse(ex, ey, u * 0.062, u * 0.072, 0, 0, Math.PI * 2);
        ctx.fill();
        // Rich dark iris
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.ellipse(ex, ey + u * 0.005, u * 0.044, u * 0.054, 0, 0, Math.PI * 2);
        ctx.fill();
        // Dual specular catchlights
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ex - u * 0.016, ey - u * 0.016, u * 0.018, 0, Math.PI * 2);
        ctx.arc(ex + u * 0.018, ey + u * 0.02, u * 0.009, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Eyebrows
    ctx.strokeStyle = '#1E1B18';
    ctx.lineWidth = Math.max(1.6, u * 0.028);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-headR * 0.5, headY - headR * 0.25);
    ctx.quadraticCurveTo(-headR * 0.36, headY - headR * 0.32, -headR * 0.21, headY - headR * 0.26);
    ctx.moveTo(headR * 0.21, headY - headR * 0.26);
    ctx.quadraticCurveTo(headR * 0.36, headY - headR * 0.32, headR * 0.5, headY - headR * 0.25);
    ctx.stroke();

    // Cheerful confident smile
    ctx.strokeStyle = '#7C2D12';
    ctx.lineWidth = Math.max(1.7, u * 0.032);
    ctx.beginPath();
    ctx.arc(0, headY + headR * 0.2, headR * 0.26, Math.PI * 0.16, Math.PI * 0.84, false);
    ctx.stroke();

    // Layered 3D glossy dark hair framing forehead with sunlit rim sheen
    const fHairGrad = ctx.createRadialGradient(
      -headR * 0.3, headY - headR * 0.8, headR * 0.06,
      0, headY - headR * 0.55, headR * 1.1
    );
    fHairGrad.addColorStop(0, '#475569');
    fHairGrad.addColorStop(0.45, '#111827');
    fHairGrad.addColorStop(1, '#020617');
    ctx.fillStyle = fHairGrad;
    ctx.beginPath();
    ctx.ellipse(0, headY - headR * 0.56, headR * 0.99, headR * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-headR * 0.52, headY - headR * 0.72, headR * 0.33, 0, Math.PI * 2);
    ctx.arc(-headR * 0.1, headY - headR * 0.9, headR * 0.37, 0, Math.PI * 2);
    ctx.arc(headR * 0.34, headY - headR * 0.82, headR * 0.35, 0, Math.PI * 2);
    ctx.arc(headR * 0.76, headY - headR * 0.48, headR * 0.25, 0, Math.PI * 2);
    ctx.arc(-headR * 0.78, headY - headR * 0.45, headR * 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Front-facing equipped head accessories
    if (engine.accessoryId === 'headband') {
      ctx.fillStyle = '#DC2626';
      roundRect(ctx, -headR * 1.02, headY - headR * 0.5, headR * 2.04, u * 0.125, u * 0.05);
      ctx.fill();
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(-headR * 0.98, headY - headR * 0.4, headR * 1.96, u * 0.03);
    } else if (engine.accessoryId === 'cap') {
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(0, headY - headR * 0.36, headR * 1.06, Math.PI, 0, false);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1E293B';
      roundRect(ctx, -headR * 0.76, headY - headR * 0.44, headR * 1.52, u * 0.14, u * 0.06);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      roundRect(ctx, -headR * 0.66, headY - headR * 0.33, headR * 1.32, u * 0.032, u * 0.02);
      ctx.fill();
    } else if (engine.accessoryId === 'headphones') {
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = u * 0.11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, headY - headR * 0.06, headR * 1.08, Math.PI * 1.05, Math.PI * 1.95, false);
      ctx.stroke();
      ctx.strokeStyle = '#22D3EE';
      ctx.lineWidth = u * 0.035;
      ctx.beginPath();
      ctx.arc(0, headY - headR * 0.06, headR * 1.14, Math.PI * 1.16, Math.PI * 1.84, false);
      ctx.stroke();
      for (const side of [-1, 1] as const) {
        const cxCup = side * headR * 1.02;
        ctx.fillStyle = '#0F172A';
        roundRect(ctx, cxCup - u * 0.11, headY - u * 0.14, u * 0.22, u * 0.3, u * 0.08);
        ctx.fill();
        ctx.fillStyle = '#06B6D4';
        roundRect(ctx, cxCup - u * 0.07, headY - u * 0.08, u * 0.14, u * 0.18, u * 0.05);
        ctx.fill();
      }
    } else if (engine.accessoryId === 'crown') {
      const cw = headR * 1.56;
      const ch = u * 0.36;
      const cyBase = headY - headR * 0.94;
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.moveTo(-cw * 0.5, cyBase + ch * 0.1);
      ctx.lineTo(-cw * 0.56, cyBase - ch * 0.65);
      ctx.lineTo(-cw * 0.2, cyBase - ch * 0.2);
      ctx.lineTo(0, cyBase - ch * 0.92);
      ctx.lineTo(cw * 0.2, cyBase - ch * 0.2);
      ctx.lineTo(cw * 0.56, cyBase - ch * 0.65);
      ctx.lineTo(cw * 0.5, cyBase + ch * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(-cw * 0.45, cyBase + ch * 0.02);
      ctx.lineTo(-cw * 0.5, cyBase - ch * 0.58);
      ctx.lineTo(-cw * 0.18, cyBase - ch * 0.16);
      ctx.lineTo(0, cyBase - ch * 0.84);
      ctx.lineTo(cw * 0.18, cyBase - ch * 0.16);
      ctx.lineTo(cw * 0.5, cyBase - ch * 0.58);
      ctx.lineTo(cw * 0.45, cyBase + ch * 0.02);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(0, cyBase - ch * 0.18, u * 0.048, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(-cw * 0.26, cyBase - ch * 0.12, u * 0.036, 0, Math.PI * 2);
      ctx.arc(cw * 0.26, cyBase - ch * 0.12, u * 0.036, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawParticle(ctx: CanvasRenderingContext2D, p: Particle): void {
    const pt = this.project(p.x * WORLD.LANE_WIDTH, p.y, p.z);
    if (!pt.visible) return;
    const progress = p.life / p.maxLife;
    const alpha = Math.max(0, 1 - progress);
    const size = Math.max(2, p.size * pt.scale * (p.shape === 'dust' ? 1 + progress * 0.9 : 1 - progress * 0.4));

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    if (p.shape === 'spark') {
      ctx.rect(pt.sx - size * 0.5, pt.sy - size * 0.5, size, size);
    } else {
      ctx.arc(pt.sx, pt.sy, size, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.restore();
  }

  private drawFloatingText(ctx: CanvasRenderingContext2D, ft: FloatingText): void {
    const p = this.project(ft.x * WORLD.LANE_WIDTH, ft.y, ft.z);
    if (!p.visible) return;
    const progress = ft.life / ft.maxLife;
    const alpha = progress < 0.7 ? 1 : Math.max(0, (1 - progress) / 0.3);
    const fontSize = Math.round(Math.max(15, 21 * ft.scale * (1 + Math.sin(Math.min(1, progress * 4) * Math.PI) * 0.12)));

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `800 ${fontSize}px "Bricolage Grotesque", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeText(ft.text, p.sx, p.sy);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, p.sx, p.sy);
    ctx.restore();
  }

  private drawSpeedLines(ctx: CanvasRenderingContext2D, w: number, h: number, engine: GameEngine): void {
    const isBoost = engine.player.boostTimer > 0;
    const intensity = isBoost ? 1 : Math.min(1, (engine.speed - (WORLD.BASE_SPEED + 7)) / 14);
    ctx.save();
    ctx.strokeStyle = isBoost
      ? `rgba(254, 240, 138, ${(0.36 * intensity).toFixed(3)})`
      : `rgba(255, 255, 255, ${(0.22 * intensity).toFixed(3)})`;
    ctx.lineWidth = isBoost ? 3 : 2;
    const count = isBoost ? 14 : 8;
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const t = (engine.time * (isBoost ? 6.5 : 4.5) + i * 0.37) % 1;
      const x1 = w * 0.5 + side * (w * (0.28 + t * 0.22));
      const y1 = this.horizonY + (h - this.horizonY) * (0.1 + t * 0.78);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 + side * 26, y1 + 38);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawBestMarker(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    const z = WORLD.PLAYER_Z + (engine.bestDistance - engine.distance) / 0.55;
    if (z < 0.8 || z > WORLD.SPAWN_Z + 8) return;

    const halfRoad = WORLD.LANE_WIDTH * 1.5;
    const pL = this.project(-halfRoad, 0, z);
    const pR = this.project(halfRoad, 0, z);
    if (!pL.visible || !pR.visible) return;

    const squares = 12;
    const segW = (halfRoad * 2) / squares;
    const stripeDepth = 0.72;
    ctx.save();
    for (let i = 0; i < squares; i++) {
      const x1 = -halfRoad + i * segW;
      const x2 = x1 + segW;
      this.fillQuad(
        ctx,
        x1, z,
        x2, z,
        x2, z + stripeDepth,
        x1, z + stripeDepth,
        i % 2 === 0 ? 'rgba(250, 204, 21, 0.72)' : 'rgba(15, 23, 42, 0.48)'
      );
    }

    // Slim golden side poles + subtle "BEST" flag on right edge (unobstructed lanes!)
    const poleH = 2.6;
    for (const side of [-1, 1] as const) {
      const px = side * (halfRoad + 0.18);
      const pBot = this.project(px, 0, z);
      const pTop = this.project(px, poleH, z);
      if (pBot.visible && pTop.visible) {
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = Math.max(2, pBot.scale * 0.08);
        ctx.beginPath();
        ctx.moveTo(pBot.sx, pBot.sy);
        ctx.lineTo(pTop.sx, pTop.sy);
        ctx.stroke();

        if (side === 1) {
          const fw = Math.max(28, pTop.scale * 1.15);
          const fh = Math.max(12, pTop.scale * 0.42);
          ctx.fillStyle = '#FACC15';
          roundRect(ctx, pTop.sx - fw * 0.92, pTop.sy, fw, fh, Math.max(3, fh * 0.25));
          ctx.fill();
          ctx.strokeStyle = '#78350F';
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.fillStyle = '#0F172A';
          ctx.font = `900 ${Math.round(Math.max(8, fh * 0.56))}px "Bricolage Grotesque", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('BEST', pTop.sx - fw * 0.42, pTop.sy + fh * 0.52);
        }
      }
    }
    ctx.restore();
  }

  private draw3DCapsule(
    ctx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    cx: number,
    cy: number,
    x2: number,
    y2: number,
    width: number,
    mainColor: string,
    shadowColor: string,
    lightColor: string
  ): void {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Outer ambient-occlusion shadow cylinder
    ctx.strokeStyle = shadowColor;
    ctx.lineWidth = width * 1.08;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.stroke();

    // Main volumetric limb body
    ctx.strokeStyle = mainColor;
    ctx.lineWidth = width * 0.86;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.stroke();

    // Off-center specular rim highlight giving rounded cylindrical 3D depth
    ctx.strokeStyle = lightColor;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = Math.max(1.5, width * 0.28);
    ctx.beginPath();
    ctx.moveTo(x1 - width * 0.16, y1 - width * 0.08);
    ctx.quadraticCurveTo(cx - width * 0.16, cy - width * 0.08, x2 - width * 0.12, y2 - width * 0.06);
    ctx.stroke();
    ctx.restore();
  }

  private draw3DSneaker(
    ctx: CanvasRenderingContext2D,
    footX: number,
    footY: number,
    shoeW: number,
    shoeH: number,
    accentColor: string
  ): void {
    // Grounded upper body gradient for volumetric sculpted toe-box
    const upperGrad = ctx.createRadialGradient(
      footX - shoeW * 0.15, footY - shoeH * 0.65, shoeW * 0.05,
      footX, footY - shoeH * 0.45, shoeW * 0.72
    );
    upperGrad.addColorStop(0, '#FFFFFF');
    upperGrad.addColorStop(0.65, '#E2E8F0');
    upperGrad.addColorStop(1, '#94A3B8');
    ctx.fillStyle = upperGrad;
    roundRect(ctx, footX - shoeW * 0.5, footY - shoeH * 0.92, shoeW, shoeH * 0.9, shoeW * 0.24);
    ctx.fill();

    // Crisp side racing stripe
    ctx.fillStyle = accentColor;
    roundRect(ctx, footX - shoeW * 0.44, footY - shoeH * 0.52, shoeW * 0.88, shoeH * 0.18, shoeH * 0.08);
    ctx.fill();

    // Specular glossy toe highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.beginPath();
    ctx.ellipse(footX - shoeW * 0.14, footY - shoeH * 0.72, shoeW * 0.16, shoeH * 0.1, -0.18, 0, Math.PI * 2);
    ctx.fill();

    // Thick 3D bevelled rubber sole wedge
    ctx.fillStyle = '#0F172A';
    roundRect(ctx, footX - shoeW * 0.53, footY - shoeH * 0.26, shoeW * 1.06, shoeH * 0.28, shoeW * 0.18);
    ctx.fill();
  }

  private drawShockwave(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    const z = engine.shockwaveZ;
    const alpha = engine.shockwaveAlpha;
    const left = this.project(-WORLD.ROAD_HALF_WIDTH - 0.6, 0.12, z);
    const right = this.project(WORLD.ROAD_HALF_WIDTH + 0.6, 0.12, z);
    const topMid = this.project(0, 3.1, z);
    if (!left || !right || !topMid) return;

    const cx = (left.sx + right.sx) * 0.5;
    const rx = Math.abs(right.sx - left.sx) * 0.52;
    const ry = Math.max(12, Math.abs(left.sy - topMid.sy) * 0.55);

    ctx.save();
    // Sweeping ground beam across all 3 lanes
    const band = ctx.createLinearGradient(0, left.sy - ry * 0.4, 0, left.sy + ry * 0.35);
    band.addColorStop(0, `rgba(34, 211, 238, 0)`);
    band.addColorStop(0.5, `rgba(34, 211, 238, ${(alpha * 0.55).toFixed(3)})`);
    band.addColorStop(1, `rgba(253, 224, 71, 0)`);
    ctx.fillStyle = band;
    ctx.fillRect(left.sx - rx * 0.1, left.sy - ry * 0.4, rx * 2.2, ry * 0.75);

    // Expanding arched sonic ring across the street
    ctx.strokeStyle = `rgba(103, 232, 249, ${(alpha * 0.92).toFixed(3)})`;
    ctx.lineWidth = Math.max(3, rx * 0.045);
    ctx.beginPath();
    ctx.ellipse(cx, left.sy, rx, ry, 0, Math.PI, Math.PI * 2);
    ctx.stroke();

    // Inner bright core arc
    ctx.strokeStyle = `rgba(255, 255, 255, ${(alpha * 0.85).toFixed(3)})`;
    ctx.lineWidth = Math.max(1.5, rx * 0.018);
    ctx.beginPath();
    ctx.ellipse(cx, left.sy, rx * 0.96, ry * 0.92, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawSkillOverlay(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    engine: GameEngine
  ): void {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const outerR = Math.hypot(w, h) * 0.62;

    if (engine.activeSkill === 'slowmo') {
      const grad = ctx.createRadialGradient(cx, cy, Math.min(w, h) * 0.28, cx, cy, outerR);
      grad.addColorStop(0, 'rgba(99, 102, 241, 0)');
      grad.addColorStop(0.7, 'rgba(88, 28, 135, 0.16)');
      grad.addColorStop(1, 'rgba(30, 27, 75, 0.48)');
      ctx.fillStyle = grad;
      ctx.fillRect(-20, -20, w + 40, h + 40);
    } else if (engine.activeSkill === 'dash') {
      const grad = ctx.createRadialGradient(cx, cy, Math.min(w, h) * 0.34, cx, cy, outerR);
      grad.addColorStop(0, 'rgba(251, 146, 60, 0)');
      grad.addColorStop(0.72, 'rgba(251, 146, 60, 0.12)');
      grad.addColorStop(1, 'rgba(234, 88, 12, 0.34)');
      ctx.fillStyle = grad;
      ctx.fillRect(-20, -20, w + 40, h + 40);
    } else if (engine.activeSkill === 'shockwave' && engine.shockwaveAlpha > 0.72) {
      const flash = (engine.shockwaveAlpha - 0.72) / 0.28;
      ctx.fillStyle = `rgba(165, 243, 252, ${(flash * 0.28).toFixed(3)})`;
      ctx.fillRect(-20, -20, w + 40, h + 40);
    }
  }
}
