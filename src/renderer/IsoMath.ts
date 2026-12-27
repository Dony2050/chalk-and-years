// ============================================================================
// 2:1 等轴测投影、相机变换与基础等轴测几何绘制工具
// ============================================================================

export const TILE_W = 64;
export const TILE_H = 32;
export const HALF_W = TILE_W / 2;
export const HALF_H = TILE_H / 2;
export const WALL_HEIGHT = 88;
export const MIN_ZOOM = 0.42;
export const MAX_ZOOM = 1.9;

export interface ScreenPoint {
  x: number;
  y: number;
}

export interface GridPoint {
  gx: number;
  gy: number;
}

/** 网格坐标 (gx, gy) 转屏幕像素坐标 */
export function gridToScreen(
  gx: number,
  gy: number,
  originX: number,
  originY: number,
  zoom = 1,
  elevation = 0
): ScreenPoint {
  return {
    x: originX + (gx - gy) * HALF_W * zoom,
    y: originY + (gx + gy) * HALF_H * zoom - elevation * zoom,
  };
}

/** 屏幕像素坐标逆投影到网格坐标 (位于地面 elevation = 0) */
export function screenToGrid(
  sx: number,
  sy: number,
  originX: number,
  originY: number,
  zoom = 1
): GridPoint {
  const dx = (sx - originX) / (HALF_W * zoom);
  const dy = (sy - originY) / (HALF_H * zoom);
  return {
    gx: (dx + dy) * 0.5,
    gy: (dy - dx) * 0.5,
  };
}

/** 深度排序键值 (x + y 越大越靠近镜头前景) */
export function depthKey(x: number, y: number, layerBias = 0): number {
  return x + y + layerBias;
}

/** 缩放倍率限制 */
export function clampZoom(zoom: number, min = MIN_ZOOM, max = MAX_ZOOM): number {
  if (!Number.isFinite(zoom)) return 1;
  return Math.max(min, Math.min(max, zoom));
}

/** 相机平移边界限制，防止房间被拖出可视区域 */
export function clampCameraPan(
  panX: number,
  panY: number,
  viewW: number,
  viewH: number,
  mapW: number,
  mapH: number,
  zoom: number
): ScreenPoint {
  const halfMapW = (mapW + mapH) * HALF_W * 0.5 * zoom;
  const halfMapH = (mapW + mapH) * HALF_H * 0.5 * zoom;
  const isCompact = viewW < 640 || viewH < 480;
  const maxPanX = isCompact
    ? Math.max(halfMapW * 0.72, viewW * 0.28)
    : Math.max(260, halfMapW * 0.9, viewW * 0.48);
  const maxPanY = isCompact
    ? Math.max(halfMapH * 0.9, viewH * 0.28)
    : Math.max(200, halfMapH * 1.2, viewH * 0.48);
  return {
    x: Math.max(-maxPanX, Math.min(maxPanX, Number.isFinite(panX) ? panX : 0)),
    y: Math.max(-maxPanY, Math.min(maxPanY, Number.isFinite(panY) ? panY : 0)),
  };
}

/** 判断坐标是否在地图范围内 */
export function isInsideMap(gx: number, gy: number, width: number, height: number): boolean {
  return gx >= 0 && gy >= 0 && gx < width && gy < height;
}

/** 计算使整张等轴测地图居中的基准原点 (逻辑像素) */
export function computeMapOrigin(
  viewW: number,
  viewH: number,
  mapW: number,
  mapH: number,
  zoom: number,
  panX: number,
  panY: number,
  wallHeightPx = WALL_HEIGHT
): ScreenPoint {
  // 地图视觉包络：顶部为 (0,0) 再向上扣除 wallHeight，底部为 (mapW, mapH)
  const centerGridX = mapW / 2;
  const centerGridY = mapH / 2;
  const topOffset = -wallHeightPx * 0.36 * zoom;
  const cx = viewW * 0.5 + panX;
  const cy = viewH * 0.52 + panY + topOffset;
  return {
    x: cx - (centerGridX - centerGridY) * HALF_W * zoom,
    y: cy - (centerGridX + centerGridY) * HALF_H * zoom,
  };
}

/** 计算适配容器的初始舒适缩放倍率 */
export function computeFitZoom(viewW: number, viewH: number, mapW: number, mapH: number): number {
  const isNarrow = viewW < 640;
  const isShort = viewH < 480;
  const padX = isNarrow ? 48 : 64;
  const padY = isNarrow ? 44 : 72;
  const isoPixelW = (mapW + mapH) * HALF_W + padX;
  const isoPixelH = (mapW + mapH) * HALF_H + WALL_HEIGHT + padY;
  const fillX = isNarrow ? 0.96 : 0.94;
  const fillY = isNarrow || isShort ? 0.84 : 0.9;
  const zx = (viewW * fillX) / isoPixelW;
  const zy = (viewH * fillY) / isoPixelH;
  const minZoom = isNarrow || isShort ? 0.44 : 0.72;
  return clampZoom(Math.min(zx, zy, 1.32), minZoom, 1.35);
}

/** 构建等轴测菱形路径 (左上角为 (gx, gy), 尺寸 w × h) */
export function traceIsoRect(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  w: number,
  h: number,
  originX: number,
  originY: number,
  zoom: number,
  elevation = 0
): void {
  const pTop = gridToScreen(gx, gy, originX, originY, zoom, elevation);
  const pRight = gridToScreen(gx + w, gy, originX, originY, zoom, elevation);
  const pBottom = gridToScreen(gx + w, gy + h, originX, originY, zoom, elevation);
  const pLeft = gridToScreen(gx, gy + h, originX, originY, zoom, elevation);
  ctx.beginPath();
  ctx.moveTo(pTop.x, pTop.y);
  ctx.lineTo(pRight.x, pRight.y);
  ctx.lineTo(pBottom.x, pBottom.y);
  ctx.lineTo(pLeft.x, pLeft.y);
  ctx.closePath();
}

/** 绘制等轴测长方体（自带顶面、左前侧面、右前侧面及柔和描边） */
export function drawIsoBox(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  w: number,
  h: number,
  zBottom: number,
  zHeight: number,
  originX: number,
  originY: number,
  zoom: number,
  topColor: string,
  leftColor: string,
  rightColor: string,
  strokeColor = 'rgba(58, 42, 26, 0.22)'
): void {
  const tTop = gridToScreen(gx, gy, originX, originY, zoom, zBottom + zHeight);
  const tRight = gridToScreen(gx + w, gy, originX, originY, zoom, zBottom + zHeight);
  const tBottom = gridToScreen(gx + w, gy + h, originX, originY, zoom, zBottom + zHeight);
  const tLeft = gridToScreen(gx, gy + h, originX, originY, zoom, zBottom + zHeight);

  const bRight = gridToScreen(gx + w, gy, originX, originY, zoom, zBottom);
  const bBottom = gridToScreen(gx + w, gy + h, originX, originY, zoom, zBottom);
  const bLeft = gridToScreen(gx, gy + h, originX, originY, zoom, zBottom);

  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(0.6, 0.9 * zoom);

  // 左前侧面 (facing SW: left -> bottom)
  ctx.beginPath();
  ctx.moveTo(tLeft.x, tLeft.y);
  ctx.lineTo(tBottom.x, tBottom.y);
  ctx.lineTo(bBottom.x, bBottom.y);
  ctx.lineTo(bLeft.x, bLeft.y);
  ctx.closePath();
  ctx.fillStyle = leftColor;
  ctx.fill();
  if (strokeColor) {
    ctx.strokeStyle = strokeColor;
    ctx.stroke();
  }

  // 右前侧面 (facing SE: bottom -> right)
  ctx.beginPath();
  ctx.moveTo(tBottom.x, tBottom.y);
  ctx.lineTo(tRight.x, tRight.y);
  ctx.lineTo(bRight.x, bRight.y);
  ctx.lineTo(bBottom.x, bBottom.y);
  ctx.closePath();
  ctx.fillStyle = rightColor;
  ctx.fill();
  if (strokeColor) {
    ctx.strokeStyle = strokeColor;
    ctx.stroke();
  }

  // 顶面
  ctx.beginPath();
  ctx.moveTo(tTop.x, tTop.y);
  ctx.lineTo(tRight.x, tRight.y);
  ctx.lineTo(tBottom.x, tBottom.y);
  ctx.lineTo(tLeft.x, tLeft.y);
  ctx.closePath();
  ctx.fillStyle = topColor;
  ctx.fill();
  if (strokeColor) {
    ctx.strokeStyle = strokeColor;
    ctx.stroke();
  }
}

/** 绘制柔和椭圆接触阴影 */
export function drawContactShadow(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  rx: number,
  ry: number,
  alpha = 0.2
): void {
  ctx.save();
  ctx.fillStyle = `rgba(54, 40, 24, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** 绘制等轴测小圆柱体 (花盆、水桶、灯柱、茶杯等) */
export function drawIsoCylinder(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  rx: number,
  ry: number,
  height: number,
  sideLeftColor: string,
  sideRightColor: string,
  topColor: string,
  strokeColor = 'rgba(54, 40, 24, 0.2)'
): void {
  ctx.save();
  const grad = ctx.createLinearGradient(sx - rx, sy, sx + rx, sy);
  grad.addColorStop(0, sideLeftColor);
  grad.addColorStop(0.55, topColor);
  grad.addColorStop(1, sideRightColor);

  ctx.beginPath();
  ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI);
  ctx.lineTo(sx - rx, sy - height);
  ctx.ellipse(sx, sy - height, rx, ry, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
  if (strokeColor) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(0.5, rx * 0.06);
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.ellipse(sx, sy - height, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = topColor;
  ctx.fill();
  if (strokeColor) {
    ctx.strokeStyle = strokeColor;
    ctx.stroke();
  }
  ctx.restore();
}

/** 确定性整型哈希（用于木纹、花叶、人物细节一致性） */
export function hashSeed(n: number): number {
  let x = (Math.floor(n * 2654435761) ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
}

/** 返回 [0, 1) 之间的确定性随机数 */
export function seededUnit(seed: number, salt = 0): number {
  return hashSeed(seed * 31 + salt * 997) / 4294967296;
}

/** 将 hex 颜色变亮 (amt > 0) 或变暗 (amt < 0) */
export function shadeHex(hex: string, amt: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 255) + Math.round(amt * 255)));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 255) + Math.round(amt * 255)));
  const b = Math.max(0, Math.min(255, (num & 255) + Math.round(amt * 255)));
  return `rgb(${r}, ${g}, ${b})`;
}

/** 线性插值 */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** 圆角矩形路径 */
export function roundRectPath(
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
