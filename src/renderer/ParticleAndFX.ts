// ============================================================================
// 环境粒子系统（四季花瓣/日光浮尘/秋叶/飘雪/细雨）与交互特效/浮动文字
// ============================================================================

import type { SceneId, Season, WeatherType } from '../engine/types';
import { gridToScreen, roundRectPath } from './IsoMath';

export type BurstParticleKind = 'bulb' | 'chalk' | 'heart' | 'zzz' | 'spark' | 'confetti';

interface AmbientParticle {
  x: number; // 归一化 [0..1]
  y: number; // 归一化 [0..1]
  vx: number;
  vy: number;
  size: number;
  phase: number;
  spin: number;
  angle: number;
  alpha: number;
  color: string;
}

interface BurstParticle {
  scene: SceneId;
  gx: number;
  gy: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  kind: BurstParticleKind;
  rot: number;
  vrot: number;
}

interface FloatingText {
  scene: SceneId;
  gx: number;
  gy: number;
  z: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

const SAKURA_COLORS = ['#F7B9C8', '#FBD6E0', '#F49FB5', '#FFE8EE'];
const AUTUMN_COLORS = ['#E89D3C', '#D85E3A', '#F2C14E', '#C44536'];
const CONFETTI_COLORS = ['#F5C451', '#E3645B', '#4BA37B', '#6BAAD8', '#F29CB4', '#9A7FD1'];

export class ParticleAndFX {
  private ambient: AmbientParticle[] = [];
  private bursts: BurstParticle[] = [];
  private texts: FloatingText[] = [];
  private lastSeason: Season = 'autumn';
  private lastWeather: WeatherType = 'sunny';
  private time = 0;

  constructor() {
    this.rebuildAmbient('autumn', 'sunny');
  }

  private rebuildAmbient(season: Season, weather: WeatherType): void {
    this.lastSeason = season;
    this.lastWeather = weather;
    this.ambient = [];

    const isRain = weather === 'rainy';
    const isSnow = weather === 'snowy' || (season === 'winter' && !isRain);
    const count = isRain ? 48 : isSnow ? 38 : season === 'spring' || season === 'autumn' ? 28 : 26;

    for (let i = 0; i < count; i++) {
      let color = '#FFF5CC';
      let vx = 0.008 + Math.random() * 0.012;
      let vy = 0.004 + Math.random() * 0.01;
      let size = 1.6 + Math.random() * 2.2;
      let alpha = 0.25 + Math.random() * 0.35;

      if (isRain) {
        color = 'rgba(182, 214, 232, 0.72)';
        vx = -0.05;
        vy = 0.55 + Math.random() * 0.25;
        size = 10 + Math.random() * 10;
        alpha = 0.28 + Math.random() * 0.28;
      } else if (isSnow) {
        color = '#FFFFFF';
        vx = -0.012 + Math.random() * 0.024;
        vy = 0.04 + Math.random() * 0.035;
        size = 2 + Math.random() * 3.1;
        alpha = 0.45 + Math.random() * 0.4;
      } else if (season === 'spring') {
        color = SAKURA_COLORS[i % SAKURA_COLORS.length] ?? '#F7B9C8';
        vx = 0.028 + Math.random() * 0.022;
        vy = 0.038 + Math.random() * 0.028;
        size = 3.2 + Math.random() * 3.4;
        alpha = 0.55 + Math.random() * 0.32;
      } else if (season === 'autumn') {
        color = AUTUMN_COLORS[i % AUTUMN_COLORS.length] ?? '#E89D3C';
        vx = 0.024 + Math.random() * 0.026;
        vy = 0.042 + Math.random() * 0.032;
        size = 3.8 + Math.random() * 3.6;
        alpha = 0.62 + Math.random() * 0.3;
      } else {
        // 夏日暖阳浮尘
        color = i % 3 === 0 ? '#FFE89E' : '#FFFBF0';
        vx = 0.006 + Math.random() * 0.008;
        vy = -0.006 + Math.random() * 0.012;
        size = 1.4 + Math.random() * 2.2;
        alpha = 0.22 + Math.random() * 0.28;
      }

      this.ambient.push({
        x: Math.random(),
        y: Math.random(),
        vx,
        vy,
        size,
        phase: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 2.4,
        angle: Math.random() * Math.PI * 2,
        alpha,
        color,
      });
    }
  }

  public pushParticle(scene: SceneId, kind: BurstParticleKind, tileX: number, tileY: number): void {
    const count = kind === 'confetti' ? 22 : kind === 'chalk' ? 10 : kind === 'spark' || kind === 'bulb' ? 8 : 5;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const spd = kind === 'confetti' ? 0.6 + Math.random() * 1.1 : kind === 'chalk' ? 0.25 + Math.random() * 0.45 : 0.2 + Math.random() * 0.5;
      let color = '#F5C451';
      let z = 34;
      let vz = 24 + Math.random() * 22;
      let size = 3 + Math.random() * 2.6;
      let maxLife = 0.95 + Math.random() * 0.45;

      if (kind === 'chalk') {
        color = i % 2 === 0 ? '#FCFBF4' : '#E7E4D3';
        z = 42;
        vz = 6 + Math.random() * 14;
        size = 3.2 + Math.random() * 3.8;
        maxLife = 0.7 + Math.random() * 0.4;
      } else if (kind === 'heart') {
        color = i % 2 === 0 ? '#E85D75' : '#F694A6';
        z = 44;
        vz = 26 + Math.random() * 14;
        size = 5 + Math.random() * 2;
        maxLife = 1.25;
      } else if (kind === 'zzz') {
        color = '#6D86B8';
        z = 46;
        vz = 18 + Math.random() * 10;
        size = 9 + (i % 3) * 2;
        maxLife = 1.35 + i * 0.14;
      } else if (kind === 'bulb') {
        color = i % 2 === 0 ? '#FFD451' : '#FFF7C2';
        z = 50;
        vz = 22 + Math.random() * 20;
        size = 3.2 + Math.random() * 2;
        maxLife = 0.95 + Math.random() * 0.35;
      } else if (kind === 'confetti') {
        color = CONFETTI_COLORS[i % CONFETTI_COLORS.length] ?? '#F5C451';
        z = 54;
        vz = 48 + Math.random() * 42;
        size = 4.2 + Math.random() * 2.4;
        maxLife = 1.55 + Math.random() * 0.6;
      }

      this.bursts.push({
        scene,
        gx: tileX + (Math.random() - 0.5) * 0.25,
        gy: tileY + (Math.random() - 0.5) * 0.25,
        z,
        vx: Math.cos(ang) * spd * (kind === 'zzz' ? 0.15 : 0.65),
        vy: Math.sin(ang) * spd * (kind === 'zzz' ? 0.15 : 0.65),
        vz,
        size,
        life: 0,
        maxLife,
        color,
        kind,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 6,
      });
    }
    if (this.bursts.length > 180) {
      this.bursts.splice(0, this.bursts.length - 180);
    }
  }

  public pushFloatingText(scene: SceneId, tileX: number, tileY: number, text: string, color = '#1E4D3B'): void {
    // 防止同格短时间内重复飘字完全叠在一起：相同文本直接刷新寿命，不同文本纵向错层
    let offsetZ = 50;
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const existing = this.texts[i];
      if (!existing || existing.scene !== scene) continue;
      if (Math.abs(existing.gx - tileX) < 1.2 && Math.abs(existing.gy - tileY) < 1.2) {
        if (existing.text === text) {
          existing.life = 0;
          return;
        }
        offsetZ = Math.max(offsetZ, existing.z + 17);
      }
    }
    this.texts.push({
      scene,
      gx: tileX,
      gy: tileY,
      z: offsetZ,
      text,
      color,
      life: 0,
      maxLife: 1.35,
    });
    if (this.texts.length > 36) {
      this.texts.splice(0, this.texts.length - 36);
    }
  }

  public update(dt: number, season: Season, weather: WeatherType): void {
    if (season !== this.lastSeason || weather !== this.lastWeather) {
      this.rebuildAmbient(season, weather);
    }
    const clampedDt = Math.min(0.05, Math.max(0, dt));
    this.time += clampedDt;

    for (const p of this.ambient) {
      p.x += (p.vx + Math.sin(this.time * 1.4 + p.phase) * (this.lastWeather === 'rainy' ? 0 : 0.008)) * clampedDt;
      p.y += p.vy * clampedDt;
      p.angle += p.spin * clampedDt;
      if (p.x > 1.06) p.x = -0.05;
      if (p.x < -0.06) p.x = 1.05;
      if (p.y > 1.06) {
        p.y = -0.04;
        p.x = Math.random();
      }
      if (p.y < -0.06) p.y = 1.04;
    }

    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      if (!b) continue;
      b.life += clampedDt;
      if (b.life >= b.maxLife) {
        this.bursts.splice(i, 1);
        continue;
      }
      b.gx += b.vx * clampedDt;
      b.gy += b.vy * clampedDt;
      b.z += b.vz * clampedDt;
      if (b.kind === 'confetti') {
        b.vz -= 64 * clampedDt;
        b.vx += Math.sin(this.time * 7 + b.rot) * 0.4 * clampedDt;
      } else if (b.kind === 'chalk') {
        b.vx *= 0.94;
        b.vy *= 0.94;
        b.vz *= 0.95;
      } else {
        b.vz *= 0.97;
      }
      b.rot += b.vrot * clampedDt;
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      if (!t) continue;
      t.life += clampedDt;
      if (t.life >= t.maxLife) {
        this.texts.splice(i, 1);
        continue;
      }
      t.z += (28 - t.life * 8) * clampedDt;
    }
  }

  public drawAmbient(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    scene: SceneId,
    season: Season,
    weather: WeatherType
  ): void {
    const isOutdoor = scene === 'courtyard';
    const isRain = weather === 'rainy';
    const isSnow = weather === 'snowy' || (season === 'winter' && !isRain);

    // 室内减少雨雪/落叶干扰，保留窗光里的温暖浮尘与少量氛围漂浮物
    const drawLimit = isOutdoor ? this.ambient.length : Math.min(this.ambient.length, isRain || isSnow ? 10 : 14);
    const alphaMult = isOutdoor ? 1 : 0.42;

    ctx.save();
    for (let i = 0; i < drawLimit; i++) {
      const p = this.ambient[i];
      if (!p) continue;
      const px = p.x * viewW;
      const py = p.y * viewH;
      ctx.globalAlpha = p.alpha * alphaMult;

      if (isRain && isOutdoor) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - p.size * 0.28, py + p.size);
        ctx.stroke();
      } else if (isSnow) {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(px, py, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (season === 'spring' && isOutdoor) {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (season === 'autumn' && isOutdoor) {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.quadraticCurveTo(p.size * 0.9, -p.size * 0.1, p.size * 0.4, p.size * 0.65);
        ctx.lineTo(0, p.size * 0.35);
        ctx.lineTo(-p.size * 0.4, p.size * 0.65);
        ctx.quadraticCurveTo(-p.size * 0.9, -p.size * 0.1, 0, -p.size);
        ctx.fill();
        ctx.restore();
      } else {
        // 温暖浮尘光斑
        ctx.fillStyle = '#FFF3C4';
        ctx.beginPath();
        ctx.arc(px, py, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  public drawBurstsAndTexts(
    ctx: CanvasRenderingContext2D,
    scene: SceneId,
    originX: number,
    originY: number,
    zoom: number
  ): void {
    // 1. 爆发粒子
    ctx.save();
    for (const b of this.bursts) {
      if (b.scene !== scene) continue;
      const ratio = 1 - b.life / b.maxLife;
      const pt = gridToScreen(b.gx, b.gy, originX, originY, zoom, b.z);
      ctx.globalAlpha = Math.max(0, ratio);

      if (b.kind === 'zzz') {
        ctx.font = `700 ${Math.round(b.size * zoom)}px "PingFang SC", sans-serif`;
        ctx.fillStyle = b.color;
        ctx.strokeStyle = 'rgba(255, 253, 248, 0.9)';
        ctx.lineWidth = 2.5 * zoom;
        ctx.strokeText('z', pt.x, pt.y);
        ctx.fillText('z', pt.x, pt.y);
      } else if (b.kind === 'heart') {
        const s = b.size * zoom * (0.8 + (1 - ratio) * 0.35);
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y + s * 0.4);
        ctx.bezierCurveTo(pt.x - s, pt.y - s * 0.35, pt.x - s * 0.55, pt.y - s * 1.1, pt.x, pt.y - s * 0.45);
        ctx.bezierCurveTo(pt.x + s * 0.55, pt.y - s * 1.1, pt.x + s, pt.y - s * 0.35, pt.x, pt.y + s * 0.4);
        ctx.fill();
      } else if (b.kind === 'bulb' || b.kind === 'spark') {
        const s = b.size * zoom * (0.65 + ratio * 0.65);
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(b.rot);
        ctx.fillStyle = b.color;
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2;
          ctx.lineTo(Math.cos(a) * s * 1.4, Math.sin(a) * s * 1.4);
          ctx.lineTo(Math.cos(a + Math.PI / 4) * s * 0.42, Math.sin(a + Math.PI / 4) * s * 0.42);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (b.kind === 'confetti') {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(b.rot);
        ctx.fillStyle = b.color;
        ctx.fillRect(-b.size * 0.6 * zoom, -b.size * 0.32 * zoom, b.size * 1.2 * zoom, b.size * 0.64 * zoom);
        ctx.restore();
      } else {
        // 粉笔灰
        ctx.globalAlpha = Math.max(0, ratio * 0.72);
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, b.size * zoom * (1.25 - ratio * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // 2. 浮动反馈文字（精致小巧半透白底胶囊徽章，不遮挡黑板与课桌）
    ctx.save();
    for (const ft of this.texts) {
      if (ft.scene !== scene) continue;
      const progress = ft.life / ft.maxLife;
      const alpha = progress < 0.7 ? 1 : Math.max(0, (1 - progress) / 0.3);
      const scale = progress < 0.14 ? 0.78 + (progress / 0.14) * 0.25 : 1.0;
      const pt = gridToScreen(ft.gx, ft.gy, originX, originY, zoom, ft.z);
      const fontSize = Math.min(13, Math.max(9.5, Math.round(10.2 * zoom * scale)));

      ctx.globalAlpha = alpha;
      ctx.font = `700 ${fontSize}px "PingFang SC", "Microsoft YaHei", sans-serif`;
      const metrics = ctx.measureText(ft.text);
      const padX = Math.min(8, 6 * zoom);
      const padY = Math.min(3.5, 2.5 * zoom);
      const bw = Math.min(148, metrics.width + padX * 2);
      const bh = Math.min(22, fontSize + padY * 2);

      ctx.shadowColor = 'rgba(43, 38, 32, 0.14)';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 1.5;
      roundRectPath(ctx, pt.x - bw / 2, pt.y - bh / 2, bw, bh, bh / 2);
      ctx.fillStyle = 'rgba(255, 253, 248, 0.92)';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = ft.color;
      ctx.lineWidth = Math.max(0.8, 1.05 * zoom);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, pt.x, pt.y + 0.5, bw - padX * 1.4);
    }
    ctx.restore();
  }
}
