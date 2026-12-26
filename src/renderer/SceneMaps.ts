// ============================================================================
// 四大 2.5D 等轴测场景地图规格、地面/墙面材质缓存与动态四季窗外风景
// ============================================================================

import type { HousingTier, SceneId, Season, TimeOfDay, WeatherType } from '../engine/types';
import {
  WALL_HEIGHT,
  gridToScreen,
  hashSeed,
  seededUnit,
  traceIsoRect,
} from './IsoMath';

export interface WindowSpec {
  wall: 'left' | 'back';
  start: number;
  length: number;
  sillZ: number;
  topZ: number;
}

export interface SceneMapSpec {
  id: SceneId;
  name: string;
  width: number;
  height: number;
  isOutdoor: boolean;
  wallHeight: number;
  floorBase: string;
  floorAlt: string;
  floorStroke: string;
  wallBackColor: string;
  wallLeftColor: string;
  dadoColor: string;
  trimColor: string;
  slabLeftColor: string;
  slabRightColor: string;
  windows: WindowSpec[];
  deskZone?: { x1: number; y1: number; x2: number; y2: number };
}

export const SCENE_MAPS: Record<SceneId, SceneMapSpec> = {
  classroom: {
    id: 'classroom',
    name: '教室',
    width: 12,
    height: 10,
    isOutdoor: false,
    wallHeight: WALL_HEIGHT,
    floorBase: '#E9CFA5',
    floorAlt: '#DFC191',
    floorStroke: 'rgba(138, 96, 52, 0.17)',
    wallBackColor: '#F6EEDF',
    wallLeftColor: '#EDE3D0',
    dadoColor: '#C5D5C4', // 经典校园豆沙绿墙裙
    trimColor: '#9E7347',
    slabLeftColor: '#8B623D',
    slabRightColor: '#6D4A2C',
    windows: [
      { wall: 'left', start: 0.9, length: 2.1, sillZ: 28, topZ: 74 },
      { wall: 'left', start: 3.9, length: 2.1, sillZ: 28, topZ: 74 },
      { wall: 'left', start: 6.9, length: 2.1, sillZ: 28, topZ: 74 },
    ],
    deskZone: { x1: 2, y1: 3, x2: 8, y2: 7 },
  },
  office: {
    id: 'office',
    name: '教研办公室',
    width: 12,
    height: 10,
    isOutdoor: false,
    wallHeight: WALL_HEIGHT,
    floorBase: '#E8E2D4', // 温暖浅米水磨石
    floorAlt: '#DDD5C4',
    floorStroke: 'rgba(120, 108, 92, 0.18)',
    wallBackColor: '#F5EFE3',
    wallLeftColor: '#EAE1D2',
    dadoColor: '#C9A882', // 温润胡桃木护墙板
    trimColor: '#7C5836',
    slabLeftColor: '#7A634C',
    slabRightColor: '#5C4A38',
    windows: [
      { wall: 'left', start: 1.2, length: 2.8, sillZ: 26, topZ: 74 },
      { wall: 'left', start: 5.2, length: 2.8, sillZ: 26, topZ: 74 },
    ],
  },
  courtyard: {
    id: 'courtyard',
    name: '校园操场',
    width: 12,
    height: 10,
    isOutdoor: true,
    wallHeight: 54,
    floorBase: '#7EB36E', // 日光翠绿草坪
    floorAlt: '#73A764',
    floorStroke: 'rgba(54, 92, 46, 0.14)',
    wallBackColor: '#EFE3CF',
    wallLeftColor: '#E3D4BC',
    dadoColor: '#C96D56', // 校园红砖墙墩
    trimColor: '#F7F1E5',
    slabLeftColor: '#6C8454',
    slabRightColor: '#52673E',
    windows: [],
  },
  home: {
    id: 'home',
    name: '温暖小家',
    width: 12,
    height: 10,
    isOutdoor: false,
    wallHeight: WALL_HEIGHT,
    floorBase: '#E7C89E',
    floorAlt: '#DBB788',
    floorStroke: 'rgba(130, 88, 48, 0.17)',
    wallBackColor: '#FAF1E2',
    wallLeftColor: '#F0E5D2',
    dadoColor: '#DFC7A9',
    trimColor: '#9E7147',
    slabLeftColor: '#8B623D',
    slabRightColor: '#694729',
    windows: [
      { wall: 'left', start: 1.2, length: 2.5, sillZ: 26, topZ: 74 },
      { wall: 'left', start: 5.0, length: 2.5, sillZ: 26, topZ: 74 },
    ],
  },
};

/** 教室 4×5 学生课桌标准位置（严格落在预留区 x: 2..8, y: 3..7 内） */
export function getStudentDeskPosition(seatRow: number, seatCol: number): { gx: number; gy: number } {
  const row = Math.max(0, Math.min(3, seatRow));
  const col = Math.max(0, Math.min(4, seatCol));
  return {
    gx: 2.0 + col * 1.48,
    gy: 3.1 + row * 1.26,
  };
}

/** 根据住房档次动态调整家庭场景色调 */
function getHomeTheme(housing: HousingTier) {
  switch (housing) {
    case 'dorm':
      return {
        floorBase: '#E2E0D6',
        floorAlt: '#D5D2C6',
        wallBack: '#EFEFE8',
        wallLeft: '#E4E4DC',
        dado: '#C4D0CA',
        trim: '#8A8374',
        rugColor: '#B5C5B9',
      };
    case 'rental_1br':
      return {
        floorBase: '#E9CCA1',
        floorAlt: '#DEC090',
        wallBack: '#FAF2E4',
        wallLeft: '#EFE4D2',
        dado: '#DFC8A8',
        trim: '#A67A4F',
        rugColor: '#E8BC98',
      };
    case 'mortgage_2br':
      return {
        floorBase: '#DFB684',
        floorAlt: '#D2A673',
        wallBack: '#FBF1DF',
        wallLeft: '#F1E2CA',
        dado: '#D6B792',
        trim: '#8D5F35',
        rugColor: '#C9D6C3',
      };
    case 'study_3br':
      return {
        floorBase: '#C89864',
        floorAlt: '#BA8955',
        wallBack: '#FBF3E4',
        wallLeft: '#F2E7D3',
        dado: '#A9845E',
        trim: '#6D4826',
        rugColor: '#D6B48C',
      };
  }
}

/** 获取四季天空与室外树冠配色 */
function getSeasonalOutdoorPalette(season: Season, timeOfDay: TimeOfDay, weather: WeatherType) {
  const isNight = timeOfDay === 'night';
  const isDusk = timeOfDay === 'dusk';
  const isDawn = timeOfDay === 'dawn';
  const isRain = weather === 'rainy';

  let skyTop = '#89CBEB';
  let skyBottom = '#EBF6FC';
  if (isNight) {
    skyTop = '#1C2A4A';
    skyBottom = '#33486E';
  } else if (isDusk) {
    skyTop = '#E48B6B';
    skyBottom = '#FAD6A5';
  } else if (isDawn) {
    skyTop = '#F2B5A7';
    skyBottom = '#FDE7CE';
  } else if (isRain) {
    skyTop = '#93A6B8';
    skyBottom = '#C9D5DE';
  } else if (season === 'autumn') {
    skyTop = '#7FB9DF';
    skyBottom = '#F6EAD5';
  } else if (season === 'winter') {
    skyTop = '#9DC0D9';
    skyBottom = '#EEF5FA';
  }

  let foliageA = '#5FA35E';
  let foliageB = '#82C073';
  let petalTint = '#FFFFFF';
  switch (season) {
    case 'spring':
      foliageA = '#F29FB4';
      foliageB = '#F9C9D6';
      petalTint = '#FFE7EE';
      break;
    case 'summer':
      foliageA = '#4E9454';
      foliageB = '#76B86C';
      petalTint = '#A4D688';
      break;
    case 'autumn':
      foliageA = '#D97B35';
      foliageB = '#F2BA49';
      petalTint = '#C94B38';
      break;
    case 'winter':
      foliageA = '#7C939E';
      foliageB = '#EFF6FA';
      petalTint = '#FFFFFF';
      break;
  }
  return { skyTop, skyBottom, foliageA, foliageB, petalTint, isNight, isDusk, isDawn };
}

/** 渲染整张背景底盘：地板、墙壁、四季窗景与地面细节 */
export function drawSceneBase(
  ctx: CanvasRenderingContext2D,
  scene: SceneId,
  season: Season,
  timeOfDay: TimeOfDay,
  weather: WeatherType,
  housing: HousingTier,
  originX: number,
  originY: number,
  zoom: number,
  animTime: number
): void {
  const spec = SCENE_MAPS[scene];
  const w = spec.width;
  const h = spec.height;
  const wh = spec.wallHeight;
  const homeTheme = getHomeTheme(housing);
  const outdoorPal = getSeasonalOutdoorPalette(season, timeOfDay, weather);

  // 1. 地面立体切面厚底座
  const slabDepth = 14;
  drawSlabEdge(
    ctx,
    w,
    h,
    slabDepth,
    originX,
    originY,
    zoom,
    spec.slabLeftColor,
    spec.slabRightColor
  );

  // 2. 逐格绘制质感地板
  if (scene === 'courtyard') {
    drawCourtyardFloor(ctx, w, h, season, originX, originY, zoom);
  } else {
    const baseA = scene === 'home' ? homeTheme.floorBase : spec.floorBase;
    const baseB = scene === 'home' ? homeTheme.floorAlt : spec.floorAlt;

    for (let gy = 0; gy < h; gy++) {
      for (let gx = 0; gx < w; gx++) {
        traceIsoRect(ctx, gx, gy, 1, 1, originX, originY, zoom, 0);
        const checker = (gx + gy) % 2 === 0;
        ctx.fillStyle = checker ? baseA : baseB;
        ctx.fill();
        ctx.strokeStyle = spec.floorStroke;
        ctx.lineWidth = Math.max(0.5, 0.7 * zoom);
        ctx.stroke();

        // 木地板细木纹 or 水磨石细斑点
        if (scene === 'classroom' || scene === 'home') {
          if (scene === 'home' && housing === 'dorm') {
            // 宿舍瓷砖高光
            const p = gridToScreen(gx + 0.25, gy + 0.25, originX, originY, zoom);
            ctx.fillStyle = 'rgba(255,255,255,0.16)';
            ctx.fillRect(p.x, p.y, 4 * zoom, 1.5 * zoom);
          } else {
            const p1 = gridToScreen(gx + 0.1, gy + 0.5, originX, originY, zoom);
            const p2 = gridToScreen(gx + 0.9, gy + 0.5, originX, originY, zoom);
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.strokeStyle = 'rgba(130, 86, 42, 0.12)';
            ctx.lineWidth = Math.max(0.5, 0.65 * zoom);
            ctx.stroke();
          }
        } else if (scene === 'office') {
          const seed = hashSeed(gx * 37 + gy * 101);
          for (let k = 0; k < 3; k++) {
            const u = seededUnit(seed, k) * 0.65 + 0.18;
            const v = seededUnit(seed, k + 11) * 0.65 + 0.18;
            const pt = gridToScreen(gx + u, gy + v, originX, originY, zoom);
            ctx.fillStyle = k === 0 ? 'rgba(148, 128, 102, 0.24)' : 'rgba(255, 252, 244, 0.38)';
            ctx.fillRect(pt.x, pt.y, 1.8 * zoom, 1.2 * zoom);
          }
        }
      }
    }

    // 室内特色地毯 / 讲台木阶
    if (scene === 'classroom') {
      // 讲台前略高的浅胡桃木讲台区
      traceIsoRect(ctx, 3.0, 0.2, 5.2, 1.9, originX, originY, zoom, 0);
      ctx.fillStyle = 'rgba(182, 130, 74, 0.22)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(140, 92, 46, 0.32)';
      ctx.lineWidth = Math.max(0.8, 1.1 * zoom);
      ctx.stroke();

      // 课桌区下方微暖地光轮廓
      traceIsoRect(ctx, 1.8, 2.8, 7.6, 5.0, originX, originY, zoom, 0);
      ctx.fillStyle = 'rgba(255, 244, 214, 0.14)';
      ctx.fill();
    } else if (scene === 'office') {
      // 中央柔和会议/阅读区编织地毯
      traceIsoRect(ctx, 4.3, 6.2, 3.6, 2.8, originX, originY, zoom, 0);
      ctx.fillStyle = 'rgba(128, 152, 136, 0.32)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(72, 104, 86, 0.35)';
      ctx.lineWidth = 1.2 * zoom;
      ctx.stroke();
    } else if (scene === 'home') {
      // 客厅柔和地毯随住房档次变质感
      const rx = housing === 'study_3br' ? 1.0 : 1.1;
      const rw = housing === 'study_3br' ? 4.8 : 3.8;
      traceIsoRect(ctx, rx, 3.8, rw, 2.6, originX, originY, zoom, 0);
      ctx.fillStyle = homeTheme.rugColor;
      ctx.globalAlpha = 0.56;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(255, 251, 242, 0.65)';
      ctx.lineWidth = 1.4 * zoom;
      ctx.stroke();
    }
  }

  // 3. 墙壁与动态四季窗景
  if (scene === 'courtyard') {
    drawCourtyardBackdropWall(ctx, w, wh, season, timeOfDay, weather, originX, originY, zoom, animTime);
  } else {
    const wallBack = scene === 'home' ? homeTheme.wallBack : spec.wallBackColor;
    const wallLeft = scene === 'home' ? homeTheme.wallLeft : spec.wallLeftColor;
    const dado = scene === 'home' ? homeTheme.dado : spec.dadoColor;
    const trim = scene === 'home' ? homeTheme.trim : spec.trimColor;

    // 后墙 (y = 0, x: 0..w)
    drawBackWall(ctx, w, wh, wallBack, dado, trim, originX, originY, zoom, scene);
    // 左墙 (x = 0, y: 0..h)
    drawLeftWall(ctx, h, wh, wallLeft, dado, trim, originX, originY, zoom);

    // 左墙大窗与动态四季室外树景
    for (const win of spec.windows) {
      drawSeasonalWindow(
        ctx,
        win,
        originX,
        originY,
        zoom,
        outdoorPal,
        season,
        trim,
        animTime
      );
    }

    // 墙面柔和装饰（时钟、挂画、小绿条等）
    if (scene === 'classroom') {
      drawWallClock(ctx, 5.5, 0.02, 77, originX, originY, zoom, animTime, 7.2);
      // 右侧小墙角标语牌
      drawWallBannerMini(ctx, 10.7, 0.02, 60, originX, originY, zoom, '学而不厌', '#1E4D3B');
    } else if (scene === 'office') {
      drawWallClock(ctx, 7.6, 0.02, 68, originX, originY, zoom, animTime, 8.8);
      drawWallFrameArt(ctx, 10.0, 0.02, 52, originX, originY, zoom, '#8AA899', '#F5E6CC');
    } else if (scene === 'home') {
      drawWallFrameArt(ctx, 3.6, 0.02, 54, originX, originY, zoom, '#D8A27A', '#F9EFE0');
      if (housing === 'mortgage_2br' || housing === 'study_3br') {
        drawWallFrameArt(ctx, 7.8, 0.02, 54, originX, originY, zoom, '#6E9382', '#F2E7D0');
      }
      // 卧室温馨小挂钟
      drawWallClock(ctx, 10.6, 0.02, 66, originX, originY, zoom, animTime, 8.2);
    }
  }
}

/** 地面立体厚底座 */
function drawSlabEdge(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  depth: number,
  originX: number,
  originY: number,
  zoom: number,
  leftColor: string,
  rightColor: string
): void {
  const bLeft = gridToScreen(0, h, originX, originY, zoom, 0);
  const bMid = gridToScreen(w, h, originX, originY, zoom, 0);
  const bRight = gridToScreen(w, 0, originX, originY, zoom, 0);

  const dLeft = gridToScreen(0, h, originX, originY, zoom, -depth);
  const dMid = gridToScreen(w, h, originX, originY, zoom, -depth);
  const dRight = gridToScreen(w, 0, originX, originY, zoom, -depth);

  // 左下切面
  ctx.beginPath();
  ctx.moveTo(bLeft.x, bLeft.y);
  ctx.lineTo(bMid.x, bMid.y);
  ctx.lineTo(dMid.x, dMid.y);
  ctx.lineTo(dLeft.x, dLeft.y);
  ctx.closePath();
  ctx.fillStyle = leftColor;
  ctx.fill();

  // 右下切面
  ctx.beginPath();
  ctx.moveTo(bMid.x, bMid.y);
  ctx.lineTo(bRight.x, bRight.y);
  ctx.lineTo(dRight.x, dRight.y);
  ctx.lineTo(dMid.x, dMid.y);
  ctx.closePath();
  ctx.fillStyle = rightColor;
  ctx.fill();
}

/** 操场地面：翠绿草坪 + 红土跑道 + 旗台石砖 */
function drawCourtyardFloor(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  season: Season,
  originX: number,
  originY: number,
  zoom: number
): void {
  const grassA = season === 'winter' ? '#A4B89B' : season === 'autumn' ? '#95B567' : '#7EB56D';
  const grassB = season === 'winter' ? '#99AE90' : season === 'autumn' ? '#8AA95E' : '#73AA63';

  for (let gy = 0; gy < h; gy++) {
    for (let gx = 0; gx < w; gx++) {
      // 跑道外环 (y >= 7 or x <= 0)
      const isTrack = gy >= 7 && gy <= 8 && gx >= 0 && gx <= 11;
      const isStonePlaza = gy <= 2 && gx >= 1 && gx <= 10;
      const isWalkway = gx >= 4 && gx <= 6 && gy >= 2 && gy <= 6;

      traceIsoRect(ctx, gx, gy, 1, 1, originX, originY, zoom, 0);
      if (isTrack) {
        ctx.fillStyle = gy === 7 ? '#C8644F' : '#BC5A46';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 248, 236, 0.25)';
        ctx.lineWidth = Math.max(0.5, 0.8 * zoom);
        ctx.stroke();
      } else if (isStonePlaza) {
        ctx.fillStyle = (gx + gy) % 2 === 0 ? '#E8DECB' : '#DDD2BE';
        ctx.fill();
        ctx.strokeStyle = 'rgba(138, 120, 96, 0.2)';
        ctx.lineWidth = Math.max(0.5, 0.7 * zoom);
        ctx.stroke();
      } else if (isWalkway) {
        ctx.fillStyle = (gx + gy) % 2 === 0 ? '#E4D8C2' : '#D9CCB4';
        ctx.fill();
        ctx.strokeStyle = 'rgba(130, 114, 92, 0.16)';
        ctx.lineWidth = Math.max(0.5, 0.7 * zoom);
        ctx.stroke();
      } else {
        ctx.fillStyle = (gx + gy) % 2 === 0 ? grassA : grassB;
        ctx.fill();
        ctx.strokeStyle = 'rgba(64, 102, 52, 0.1)';
        ctx.lineWidth = Math.max(0.4, 0.55 * zoom);
        ctx.stroke();

        // 冬季薄雪斑块
        if (season === 'winter' && (gx * 7 + gy * 13) % 3 === 0) {
          traceIsoRect(ctx, gx + 0.16, gy + 0.18, 0.62, 0.58, originX, originY, zoom, 0);
          ctx.fillStyle = 'rgba(250, 253, 255, 0.55)';
          ctx.fill();
        }
      }
    }
  }

  // 跑道白色分道线
  [7.05, 7.66, 8.32, 8.95].forEach((ly) => {
    const a = gridToScreen(0.08, ly, originX, originY, zoom);
    const b = gridToScreen(w - 0.08, ly, originX, originY, zoom);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = 'rgba(255, 250, 240, 0.72)';
    ctx.lineWidth = Math.max(0.8, 1.4 * zoom);
    ctx.stroke();
  });
}

/** 操场后方低矮围墙与四季远树 */
function drawCourtyardBackdropWall(
  ctx: CanvasRenderingContext2D,
  w: number,
  wh: number,
  season: Season,
  timeOfDay: TimeOfDay,
  weather: WeatherType,
  originX: number,
  originY: number,
  zoom: number,
  animTime: number
): void {
  const pal = getSeasonalOutdoorPalette(season, timeOfDay, weather);

  // 后墙低矮砖墙 + 远树剪影
  for (let i = 0; i < 6; i++) {
    const tx = 1.0 + i * 1.95;
    const base = gridToScreen(tx, 0, originX, originY, zoom, 22);
    const sway = Math.sin(animTime * 1.2 + i * 1.3) * 1.8 * zoom;
    // 树干
    ctx.fillStyle = '#73533A';
    ctx.fillRect(base.x - 3.5 * zoom, base.y - 26 * zoom, 7 * zoom, 30 * zoom);
    // 树冠
    const r = (21 + (i % 2) * 5) * zoom;
    ctx.fillStyle = pal.foliageA;
    ctx.beginPath();
    ctx.arc(base.x + sway, base.y - 38 * zoom, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.foliageB;
    ctx.beginPath();
    ctx.arc(base.x + sway - r * 0.25, base.y - 43 * zoom, r * 0.68, 0, Math.PI * 2);
    ctx.fill();
    if (season === 'winter') {
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath();
      ctx.ellipse(base.x + sway, base.y - 48 * zoom, r * 0.65, r * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 后方校园红砖矮墙
  const p0 = gridToScreen(0, 0, originX, originY, zoom, 0);
  const p1 = gridToScreen(w, 0, originX, originY, zoom, 0);
  const p2 = gridToScreen(w, 0, originX, originY, zoom, wh * 0.48);
  const p3 = gridToScreen(0, 0, originX, originY, zoom, wh * 0.48);
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  ctx.lineTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.lineTo(p3.x, p3.y);
  ctx.closePath();
  ctx.fillStyle = '#E8DAC2';
  ctx.fill();
  ctx.strokeStyle = 'rgba(120, 88, 56, 0.25)';
  ctx.lineWidth = 1 * zoom;
  ctx.stroke();

  // 墙檐压顶
  const c0 = gridToScreen(0, 0, originX, originY, zoom, wh * 0.48);
  const c1 = gridToScreen(w, 0, originX, originY, zoom, wh * 0.48);
  const c2 = gridToScreen(w, 0, originX, originY, zoom, wh * 0.56);
  const c3 = gridToScreen(0, 0, originX, originY, zoom, wh * 0.56);
  ctx.beginPath();
  ctx.moveTo(c0.x, c0.y);
  ctx.lineTo(c1.x, c1.y);
  ctx.lineTo(c2.x, c2.y);
  ctx.lineTo(c3.x, c3.y);
  ctx.closePath();
  ctx.fillStyle = '#C96F56';
  ctx.fill();

  // 砖柱
  for (let gx = 0; gx <= w; gx += 3) {
    const b = gridToScreen(gx, 0, originX, originY, zoom, 0);
    ctx.fillStyle = '#C96F56';
    ctx.fillRect(b.x - 4 * zoom, b.y - wh * 0.6 * zoom, 8 * zoom, wh * 0.6 * zoom);
    ctx.fillStyle = '#F7EFE1';
    ctx.fillRect(b.x - 5 * zoom, b.y - wh * 0.64 * zoom, 10 * zoom, 4 * zoom);
  }
}

/** 室内后墙 (y = 0) */
function drawBackWall(
  ctx: CanvasRenderingContext2D,
  w: number,
  wh: number,
  wallColor: string,
  dadoColor: string,
  trimColor: string,
  originX: number,
  originY: number,
  zoom: number,
  scene: SceneId
): void {
  const b0 = gridToScreen(0, 0, originX, originY, zoom, 0);
  const b1 = gridToScreen(w, 0, originX, originY, zoom, 0);
  const t1 = gridToScreen(w, 0, originX, originY, zoom, wh);
  const t0 = gridToScreen(0, 0, originX, originY, zoom, wh);

  ctx.beginPath();
  ctx.moveTo(b0.x, b0.y);
  ctx.lineTo(b1.x, b1.y);
  ctx.lineTo(t1.x, t1.y);
  ctx.lineTo(t0.x, t0.y);
  ctx.closePath();
  ctx.fillStyle = wallColor;
  ctx.fill();

  // 墙裙
  const d0 = gridToScreen(0, 0, originX, originY, zoom, 28);
  const d1 = gridToScreen(w, 0, originX, originY, zoom, 28);
  ctx.beginPath();
  ctx.moveTo(b0.x, b0.y);
  ctx.lineTo(b1.x, b1.y);
  ctx.lineTo(d1.x, d1.y);
  ctx.lineTo(d0.x, d0.y);
  ctx.closePath();
  ctx.fillStyle = dadoColor;
  ctx.fill();

  // 腰线与顶部装饰线
  ctx.strokeStyle = trimColor;
  ctx.lineWidth = Math.max(1, 2.2 * zoom);
  ctx.beginPath();
  ctx.moveTo(d0.x, d0.y);
  ctx.lineTo(d1.x, d1.y);
  ctx.stroke();

  ctx.lineWidth = Math.max(1, 3.2 * zoom);
  ctx.beginPath();
  ctx.moveTo(t0.x, t0.y);
  ctx.lineTo(t1.x, t1.y);
  ctx.stroke();

  // 顶部墙厚侧边
  const thickness = 5;
  const o0 = gridToScreen(0, -0.14, originX, originY, zoom, wh + thickness);
  const o1 = gridToScreen(w, -0.14, originX, originY, zoom, wh + thickness);
  ctx.beginPath();
  ctx.moveTo(t0.x, t0.y);
  ctx.lineTo(t1.x, t1.y);
  ctx.lineTo(o1.x, o1.y);
  ctx.lineTo(o0.x, o0.y);
  ctx.closePath();
  ctx.fillStyle = '#EFE6D5';
  ctx.fill();

  // 教室墙裙轻细竖线
  if (scene === 'classroom' || scene === 'office') {
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = Math.max(0.5, 0.8 * zoom);
    for (let gx = 1; gx < w; gx++) {
      const pBot = gridToScreen(gx, 0, originX, originY, zoom, 0);
      const pTop = gridToScreen(gx, 0, originX, originY, zoom, 28);
      ctx.beginPath();
      ctx.moveTo(pBot.x, pBot.y);
      ctx.lineTo(pTop.x, pTop.y);
      ctx.stroke();
    }
  }
}

/** 室内左墙 (x = 0) */
function drawLeftWall(
  ctx: CanvasRenderingContext2D,
  h: number,
  wh: number,
  wallColor: string,
  dadoColor: string,
  trimColor: string,
  originX: number,
  originY: number,
  zoom: number
): void {
  const b0 = gridToScreen(0, 0, originX, originY, zoom, 0);
  const b1 = gridToScreen(0, h, originX, originY, zoom, 0);
  const t1 = gridToScreen(0, h, originX, originY, zoom, wh);
  const t0 = gridToScreen(0, 0, originX, originY, zoom, wh);

  ctx.beginPath();
  ctx.moveTo(b0.x, b0.y);
  ctx.lineTo(b1.x, b1.y);
  ctx.lineTo(t1.x, t1.y);
  ctx.lineTo(t0.x, t0.y);
  ctx.closePath();
  ctx.fillStyle = wallColor;
  ctx.fill();

  // 墙裙
  const d0 = gridToScreen(0, 0, originX, originY, zoom, 28);
  const d1 = gridToScreen(0, h, originX, originY, zoom, 28);
  ctx.beginPath();
  ctx.moveTo(b0.x, b0.y);
  ctx.lineTo(b1.x, b1.y);
  ctx.lineTo(d1.x, d1.y);
  ctx.lineTo(d0.x, d0.y);
  ctx.closePath();
  ctx.fillStyle = dadoColor;
  ctx.fill();
  ctx.globalAlpha = 0.08;
  ctx.fillStyle = '#3B2C1B';
  ctx.fill();
  ctx.globalAlpha = 1;

  // 腰线 & 墙角暗线
  ctx.strokeStyle = trimColor;
  ctx.lineWidth = Math.max(1, 2.2 * zoom);
  ctx.beginPath();
  ctx.moveTo(d0.x, d0.y);
  ctx.lineTo(d1.x, d1.y);
  ctx.stroke();

  ctx.lineWidth = Math.max(1, 3.2 * zoom);
  ctx.beginPath();
  ctx.moveTo(t0.x, t0.y);
  ctx.lineTo(t1.x, t1.y);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(72, 54, 34, 0.25)';
  ctx.lineWidth = Math.max(0.8, 1.3 * zoom);
  ctx.beginPath();
  ctx.moveTo(b0.x, b0.y);
  ctx.lineTo(t0.x, t0.y);
  ctx.stroke();
}

/** 渲染左墙高窗及动态四季室外景观 */
function drawSeasonalWindow(
  ctx: CanvasRenderingContext2D,
  win: WindowSpec,
  originX: number,
  originY: number,
  zoom: number,
  pal: ReturnType<typeof getSeasonalOutdoorPalette>,
  season: Season,
  trimColor: string,
  animTime: number
): void {
  const s = win.start;
  const e = win.start + win.length;

  const bl = gridToScreen(0, s, originX, originY, zoom, win.sillZ);
  const br = gridToScreen(0, e, originX, originY, zoom, win.sillZ);
  const tr = gridToScreen(0, e, originX, originY, zoom, win.topZ);
  const tl = gridToScreen(0, s, originX, originY, zoom, win.topZ);

  ctx.save();
  // 裁剪窗口区域绘制四季天空 + 树冠
  ctx.beginPath();
  ctx.moveTo(bl.x, bl.y);
  ctx.lineTo(br.x, br.y);
  ctx.lineTo(tr.x, tr.y);
  ctx.lineTo(tl.x, tl.y);
  ctx.closePath();
  ctx.save();
  ctx.clip();

  const minY = Math.min(tl.y, tr.y);
  const maxY = Math.max(bl.y, br.y);
  const skyGrad = ctx.createLinearGradient(0, minY, 0, maxY);
  skyGrad.addColorStop(0, pal.skyTop);
  skyGrad.addColorStop(1, pal.skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(Math.min(bl.x, br.x) - 4, minY - 4, Math.abs(br.x - bl.x) + 8, maxY - minY + 8);

  // 月亮与星星（夜晚）
  const cx = (tl.x + br.x) * 0.5;
  const cy = (tl.y + br.y) * 0.5;
  if (pal.isNight) {
    ctx.fillStyle = '#FDF2C5';
    ctx.beginPath();
    ctx.arc(cx - 6 * zoom, cy - 12 * zoom, 6.5 * zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.skyTop;
    ctx.beginPath();
    ctx.arc(cx - 3.5 * zoom, cy - 13.5 * zoom, 5.5 * zoom, 0, Math.PI * 2);
    ctx.fill();
  }

  // 窗外随风轻晃的树冠（春樱、夏绿、秋枫银杏、冬雪松）
  const sway = Math.sin(animTime * 1.1 + s) * 2.2 * zoom;
  ctx.fillStyle = pal.foliageA;
  ctx.beginPath();
  ctx.arc(cx - 12 * zoom + sway, maxY - 12 * zoom, 18 * zoom, 0, Math.PI * 2);
  ctx.arc(cx + 12 * zoom + sway * 0.8, maxY - 8 * zoom, 15 * zoom, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = pal.foliageB;
  ctx.beginPath();
  ctx.arc(cx - 14 * zoom + sway, maxY - 17 * zoom, 11 * zoom, 0, Math.PI * 2);
  ctx.arc(cx + 9 * zoom + sway * 0.8, maxY - 14 * zoom, 10 * zoom, 0, Math.PI * 2);
  ctx.fill();

  // 窗外点缀花瓣/雪点
  if (season === 'spring' || season === 'autumn' || season === 'winter') {
    ctx.fillStyle = pal.petalTint;
    for (let k = 0; k < 5; k++) {
      const fx = cx - 22 * zoom + ((k * 13 + animTime * 8) % 44) * zoom;
      const fy = minY + ((k * 11 + animTime * 10) % 36) * zoom;
      ctx.beginPath();
      ctx.arc(fx, fy, 1.8 * zoom, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 玻璃斜向高光
  ctx.strokeStyle = 'rgba(255,255,255,0.34)';
  ctx.lineWidth = 4 * zoom;
  ctx.beginPath();
  ctx.moveTo(tl.x + 8 * zoom, tl.y + 4 * zoom);
  ctx.lineTo(br.x - 10 * zoom, br.y - 6 * zoom);
  ctx.stroke();

  ctx.restore();

  // 窗框与窗格十字棂
  ctx.beginPath();
  ctx.moveTo(bl.x, bl.y);
  ctx.lineTo(br.x, br.y);
  ctx.lineTo(tr.x, tr.y);
  ctx.lineTo(tl.x, tl.y);
  ctx.closePath();
  ctx.strokeStyle = '#FFF9F0';
  ctx.lineWidth = Math.max(1.4, 3.2 * zoom);
  ctx.stroke();

  ctx.strokeStyle = trimColor;
  ctx.lineWidth = Math.max(0.7, 1.1 * zoom);
  ctx.stroke();

  // 中竖棂
  const midBot = gridToScreen(0, (s + e) * 0.5, originX, originY, zoom, win.sillZ);
  const midTop = gridToScreen(0, (s + e) * 0.5, originX, originY, zoom, win.topZ);
  ctx.strokeStyle = '#FFF9F0';
  ctx.lineWidth = Math.max(1, 2.2 * zoom);
  ctx.beginPath();
  ctx.moveTo(midBot.x, midBot.y);
  ctx.lineTo(midTop.x, midTop.y);
  ctx.stroke();

  // 中横棂
  const midZ = (win.sillZ + win.topZ) * 0.55;
  const hL = gridToScreen(0, s, originX, originY, zoom, midZ);
  const hR = gridToScreen(0, e, originX, originY, zoom, midZ);
  ctx.beginPath();
  ctx.moveTo(hL.x, hL.y);
  ctx.lineTo(hR.x, hR.y);
  ctx.stroke();

  // 窗台小厚边
  ctx.strokeStyle = '#D5BC99';
  ctx.lineWidth = Math.max(1.4, 3.5 * zoom);
  ctx.beginPath();
  ctx.moveTo(bl.x, bl.y + 1 * zoom);
  ctx.lineTo(br.x, br.y + 1 * zoom);
  ctx.stroke();
  ctx.restore();
}

/** 渲染斜射进室内的金色阳光光柱（白天） */
export function drawSunbeams(
  ctx: CanvasRenderingContext2D,
  scene: SceneId,
  timeOfDay: TimeOfDay,
  weather: WeatherType,
  originX: number,
  originY: number,
  zoom: number
): void {
  const spec = SCENE_MAPS[scene];
  if (spec.isOutdoor || spec.windows.length === 0) return;
  if (timeOfDay === 'night' || weather === 'rainy' || weather === 'snowy') return;

  const strength =
    timeOfDay === 'morning'
      ? 0.2
      : timeOfDay === 'noon'
        ? 0.16
        : timeOfDay === 'afternoon'
          ? 0.18
          : timeOfDay === 'dusk'
            ? 0.21
            : 0.14;
  const color =
    timeOfDay === 'dusk' || timeOfDay === 'dawn'
      ? `rgba(255, 198, 130, ${strength})`
      : `rgba(255, 240, 178, ${strength})`;

  ctx.save();
  ctx.fillStyle = color;
  for (const win of spec.windows) {
    const p1 = gridToScreen(0, win.start, originX, originY, zoom, 4);
    const p2 = gridToScreen(0, win.start + win.length, originX, originY, zoom, 4);
    const p3 = gridToScreen(5.6, win.start + win.length + 0.3, originX, originY, zoom, 0);
    const p4 = gridToScreen(5.6, win.start + 0.3, originX, originY, zoom, 0);

    const grad = ctx.createLinearGradient(p1.x, p1.y, p3.x, p3.y);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(255, 240, 180, 0)');
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.lineTo(p4.x, p4.y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** 墙上复古圆形挂钟 */
function drawWallClock(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  z: number,
  originX: number,
  originY: number,
  zoom: number,
  animTime: number,
  radius = 9.0
): void {
  const p = gridToScreen(gx, gy, originX, originY, zoom, z);
  const r = radius * zoom;
  ctx.save();
  ctx.fillStyle = '#FFFDF8';
  ctx.strokeStyle = '#7A5434';
  ctx.lineWidth = Math.max(1, 2 * zoom);
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 时针分针
  ctx.strokeStyle = '#2B2620';
  ctx.lineWidth = Math.max(0.8, 1.3 * zoom);
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + Math.cos(-1.0) * r * 0.48, p.y + Math.sin(-1.0) * r * 0.48);
  ctx.moveTo(p.x, p.y);
  const mAng = -Math.PI * 0.5 + (animTime * 0.08) % (Math.PI * 2);
  ctx.lineTo(p.x + Math.cos(mAng) * r * 0.72, p.y + Math.sin(mAng) * r * 0.72);
  ctx.stroke();
  ctx.restore();
}

/** 后墙挂画 */
function drawWallFrameArt(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  z: number,
  originX: number,
  originY: number,
  zoom: number,
  accent: string,
  bg: string
): void {
  const p0 = gridToScreen(gx, gy, originX, originY, zoom, z - 16);
  const p1 = gridToScreen(gx + 1.1, gy, originX, originY, zoom, z - 16);
  const p2 = gridToScreen(gx + 1.1, gy, originX, originY, zoom, z + 6);
  const p3 = gridToScreen(gx, gy, originX, originY, zoom, z + 6);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  ctx.lineTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.lineTo(p3.x, p3.y);
  ctx.closePath();
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = '#8B623D';
  ctx.lineWidth = Math.max(1, 2.2 * zoom);
  ctx.stroke();

  const cx = (p0.x + p2.x) * 0.5;
  const cy = (p0.y + p2.y) * 0.5;
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(cx, cy + 2 * zoom, 5.5 * zoom, Math.PI, 0);
  ctx.lineTo(cx + 8 * zoom, cy + 5 * zoom);
  ctx.lineTo(cx - 8 * zoom, cy + 5 * zoom);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** 教室后墙小标语框 */
function drawWallBannerMini(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  z: number,
  originX: number,
  originY: number,
  zoom: number,
  text: string,
  color: string
): void {
  const p = gridToScreen(gx, gy, originX, originY, zoom, z);
  const w = 36 * zoom;
  const h = 15 * zoom;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.transform(1, 0.45, 0, 1, 0, 0);
  ctx.fillStyle = '#FDF8EC';
  ctx.strokeStyle = '#B8844E';
  ctx.lineWidth = Math.max(0.8, 1.3 * zoom);
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = color;
  ctx.font = `700 ${Math.max(6, Math.round(7.5 * zoom))}px "KaiTi", "STKaiti", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 0.5);
  ctx.restore();
}
