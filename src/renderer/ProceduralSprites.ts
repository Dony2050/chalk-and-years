// ============================================================================
// 纯程序化 2.5D 等轴测家具、学生课桌、可爱人物角色、情绪气泡与捏脸头像绘制
// 零外部图片 URL，100% Canvas2D 手绘水彩校园质感
// ============================================================================

import type {
  AppearanceConfig,
  HousingTier,
  LiveActor,
  SmartObjectDef,
  SmartObjectInstance,
  StudentEntity,
  StudentLiveState,
  TimeOfDay,
} from '../engine/types';
import {
  drawContactShadow,
  drawIsoBox,
  drawIsoCylinder,
  gridToScreen,
  roundRectPath,
  seededUnit,
  shadeHex,
} from './IsoMath';

const HAIR_COLORS = ['#2A2320', '#4A3222', '#3B2C26', '#61412A', '#1F2028', '#5D4037'];
const SKIN_TONES = ['#FDE3CE', '#F8D4B7', '#F2C5A2', '#E9B48F'];
const STUDENT_SHIRTS = ['#4C7AA8', '#E57A6D', '#5FA37D', '#E8B647', '#7F75B8', '#5AA3B8', '#D981A1'];
const UNIFORM_TOP = '#F5F7FA';

/** 绘制智能家具物件（根据 spriteType + id/name 语义智能匹配，未知类型也有精致兜底） */
export function drawSmartObject(
  ctx: CanvasRenderingContext2D,
  inst: SmartObjectInstance,
  def: SmartObjectDef | undefined,
  originX: number,
  originY: number,
  zoom: number,
  timeOfDay: TimeOfDay,
  housing: HousingTier,
  animTime: number,
  isHovered: boolean
): void {
  const gx = inst.tileX;
  const gy = inst.tileY;
  const w = Math.max(1, def?.widthTiles ?? 1);
  const h = Math.max(1, def?.heightTiles ?? 1);
  const accent = def?.accentColor ?? '#C28A52';
  const st = (def?.spriteType ?? '').toLowerCase();

  ctx.save();
  // 底部悬停暖金高光轮廓
  if (isHovered) {
    const cTop = gridToScreen(gx, gy, originX, originY, zoom, 1);
    const cRight = gridToScreen(gx + w, gy, originX, originY, zoom, 1);
    const cBot = gridToScreen(gx + w, gy + h, originX, originY, zoom, 1);
    const cLeft = gridToScreen(gx, gy + h, originX, originY, zoom, 1);
    ctx.beginPath();
    ctx.moveTo(cTop.x, cTop.y);
    ctx.lineTo(cRight.x, cRight.y);
    ctx.lineTo(cBot.x, cBot.y);
    ctx.lineTo(cLeft.x, cLeft.y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(245, 196, 81, 0.28)';
    ctx.fill();
    ctx.strokeStyle = '#E6A825';
    ctx.lineWidth = Math.max(1.2, 2.2 * zoom);
    ctx.stroke();
  }

  // 柔和地面投影
  const center = gridToScreen(gx + w * 0.5, gy + h * 0.5, originX, originY, zoom, 0);
  drawContactShadow(ctx, center.x, center.y + 2 * zoom, (18 + w * 11) * zoom, (9 + h * 5) * zoom, 0.14);

  switch (st) {
    case 'blackboard':
      drawBoard(ctx, gx, gy, w, originX, originY, zoom, false, false);
      break;
    case 'smartboard':
      drawBoard(ctx, gx, gy, w, originX, originY, zoom, false, true);
      break;
    case 'whiteboard':
      drawBoard(ctx, gx, gy, w, originX, originY, zoom, true, false);
      break;
    case 'podium':
      drawPodium(ctx, gx, gy, w, h, originX, originY, zoom, timeOfDay);
      break;
    case 'water_dispenser':
      drawWaterDispenser(ctx, gx, gy, originX, originY, zoom);
      break;
    case 'bookshelf':
    case 'study_wall':
      drawBookshelf(ctx, gx, gy, w, h, originX, originY, zoom, accent);
      break;
    case 'award_shelf':
      drawAwardShelf(ctx, gx, gy, w, h, originX, originY, zoom, accent);
      break;
    case 'lab_cabinet':
      drawLabCabinet(ctx, gx, gy, w, h, originX, originY, zoom, accent);
      break;
    case 'plant':
      drawPlant(ctx, gx, gy, w, h, originX, originY, zoom, animTime, false);
      break;
    case 'ac_unit':
      drawWallAC(ctx, gx, gy, w, originX, originY, zoom);
      break;
    case 'air_purifier':
      drawAirPurifier(ctx, gx, gy, originX, originY, zoom, animTime);
      break;
    case 'floor_fan':
      drawFloorFan(ctx, gx, gy, originX, originY, zoom, animTime);
      break;
    case 'banner_wall':
      drawHonorBanner(ctx, gx, gy, w, originX, originY, zoom);
      break;
    case 'bulletin_board':
      drawBulletinBoard(ctx, gx, gy, w, originX, originY, zoom, false);
      break;
    case 'notice_board':
      drawBulletinBoard(ctx, gx, gy, w, originX, originY, zoom, true);
      break;
    case 'printer':
      drawPrinter(ctx, gx, gy, originX, originY, zoom);
      break;
    case 'projector':
      drawProjector(ctx, gx, gy, w, originX, originY, zoom);
      break;
    case 'speaker':
      drawSpeaker(ctx, gx, gy, originX, originY, zoom, accent);
      break;
    case 'clock':
      drawStandingClock(ctx, gx, gy, originX, originY, zoom, animTime);
      break;
    case 'tea_bar':
      drawTeaBar(ctx, gx, gy, w, h, originX, originY, zoom);
      break;
    case 'coffee_machine':
      drawCoffeeMachine(ctx, gx, gy, originX, originY, zoom, animTime);
      break;
    case 'sofa':
      drawSofa(ctx, gx, gy, w, h, originX, originY, zoom, accent);
      break;
    case 'bed':
      drawBed(ctx, gx, gy, w, h, originX, originY, zoom, housing, accent);
      break;
    case 'kitchen':
      drawKitchenCounter(ctx, gx, gy, w, h, originX, originY, zoom);
      break;
    case 'nebulizer':
      drawNebulizer(ctx, gx, gy, originX, originY, zoom, animTime);
      break;
    case 'exercise_mat':
      drawExerciseMat(ctx, gx, gy, w, h, originX, originY, zoom, accent);
      break;
    case 'nap_mat':
      drawNapMat(ctx, gx, gy, w, h, originX, originY, zoom, accent);
      break;
    case 'treadmill':
      drawTreadmill(ctx, gx, gy, w, h, originX, originY, zoom);
      break;
    case 'piano':
      drawPiano(ctx, gx, gy, w, h, originX, originY, zoom);
      break;
    case 'flagpole':
      drawFlagpole(ctx, gx, gy, w, originX, originY, zoom, animTime);
      break;
    case 'bench':
      drawParkBench(ctx, gx, gy, w, h, originX, originY, zoom);
      break;
    case 'canteen':
      drawCanteenCounter(ctx, gx, gy, w, h, originX, originY, zoom);
      break;
    case 'principal_door':
      drawPrincipalDoor(ctx, gx, gy, w, originX, originY, zoom);
      break;
    case 'running_track':
      drawTrackMarker(ctx, gx, gy, w, originX, originY, zoom);
      break;
    case 'lamp':
      drawFloorLamp(ctx, gx, gy, originX, originY, zoom, timeOfDay);
      break;
    case 'office_desk':
      drawOfficeDesk(ctx, gx, gy, w, h, originX, originY, zoom, timeOfDay, accent);
      break;
    case 'rug':
      drawRug(ctx, gx, gy, w, h, originX, originY, zoom, accent);
      break;
    default: {
      // 安全语义兜底（避免子串误伤，如 track 误命中 ac、teacher 误命中 tea）
      if (st.includes('tree')) {
        drawPlant(ctx, gx, gy, w, h, originX, originY, zoom, animTime, true);
      } else if (st.includes('desk') || st.includes('table')) {
        drawOfficeDesk(ctx, gx, gy, w, h, originX, originY, zoom, timeOfDay, accent);
      } else if (st.includes('board')) {
        drawBoard(ctx, gx, gy, w, originX, originY, zoom, st.includes('white'), st.includes('smart'));
      } else {
        drawFallbackProp(ctx, gx, gy, w, h, originX, originY, zoom, accent, def?.name ?? '物品');
      }
      break;
    }
  }

  // 耐久度过低提示小标签
  if (inst.condition < 45) {
    const pt = gridToScreen(gx + w * 0.5, gy + h * 0.5, originX, originY, zoom, 42);
    ctx.fillStyle = '#D64545';
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 5 * zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFF';
    ctx.font = `700 ${Math.max(7, Math.round(8 * zoom))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', pt.x, pt.y + 0.5);
  }

  ctx.restore();
}

function drawBoard(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  w: number,
  originX: number,
  originY: number,
  zoom: number,
  isWhiteboard: boolean,
  isSmart: boolean
): void {
  const bw = Math.max(2.2, w);
  const bl = gridToScreen(gx, gy + 0.08, originX, originY, zoom, 24);
  const br = gridToScreen(gx + bw, gy + 0.08, originX, originY, zoom, 24);
  const tr = gridToScreen(gx + bw, gy + 0.08, originX, originY, zoom, 66);
  const tl = gridToScreen(gx, gy + 0.08, originX, originY, zoom, 66);

  // 木质外框
  ctx.beginPath();
  ctx.moveTo(bl.x, bl.y);
  ctx.lineTo(br.x, br.y);
  ctx.lineTo(tr.x, tr.y);
  ctx.lineTo(tl.x, tl.y);
  ctx.closePath();
  ctx.fillStyle = isSmart ? '#343A40' : '#B57B44';
  ctx.fill();
  ctx.strokeStyle = isSmart ? '#1E2428' : '#7A4F26';
  ctx.lineWidth = Math.max(1.2, 2.2 * zoom);
  ctx.stroke();

  // 板面
  const pad = 0.08;
  const iBl = gridToScreen(gx + pad, gy + 0.1, originX, originY, zoom, 27.5);
  const iBr = gridToScreen(gx + bw - pad, gy + 0.1, originX, originY, zoom, 27.5);
  const iTr = gridToScreen(gx + bw - pad, gy + 0.1, originX, originY, zoom, 62.5);
  const iTl = gridToScreen(gx + pad, gy + 0.1, originX, originY, zoom, 62.5);
  ctx.beginPath();
  ctx.moveTo(iBl.x, iBl.y);
  ctx.lineTo(iBr.x, iBr.y);
  ctx.lineTo(iTr.x, iTr.y);
  ctx.lineTo(iTl.x, iTl.y);
  ctx.closePath();
  ctx.fillStyle = isWhiteboard ? '#F8FAF9' : '#1E4D3B';
  ctx.fill();

  // 粉笔板书涂鸦 / 智能大屏课件
  ctx.save();
  const cx = (iBl.x + iTr.x) * 0.5;
  const cy = (iBl.y + iTr.y) * 0.5;
  ctx.translate(cx, cy);
  ctx.transform(1, 0.5, 0, 1, 0, 0);
  if (isSmart) {
    // 智慧触控屏微蓝光卡片
    ctx.fillStyle = 'rgba(130, 198, 224, 0.25)';
    ctx.fillRect(-34 * zoom, -13 * zoom, 68 * zoom, 26 * zoom);
    ctx.fillStyle = '#F5C451';
    ctx.font = `700 ${Math.max(6, Math.round(7.5 * zoom))}px "PingFang SC", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('智慧课堂 · 探究', 0, -4 * zoom);
    ctx.fillStyle = '#E8F7F2';
    ctx.font = `${Math.max(5, Math.round(6 * zoom))}px monospace`;
    ctx.fillText('f(x) = ax² + bx + c', 0, 6 * zoom);
  } else {
    ctx.fillStyle = isWhiteboard ? '#2D5C4B' : 'rgba(255, 252, 236, 0.88)';
    ctx.font = `${Math.max(6, Math.round(7.8 * zoom))}px "KaiTi", "STKaiti", serif`;
    ctx.textAlign = 'left';
    ctx.fillText(isWhiteboard ? '教研议题 · 磨课' : '学而时习之', -38 * zoom, -6 * zoom);
    ctx.fillStyle = isWhiteboard ? '#C84B31' : 'rgba(245, 206, 102, 0.9)';
    ctx.font = `${Math.max(5, Math.round(6.6 * zoom))}px monospace`;
    ctx.fillText(isWhiteboard ? '① 导入  ② 探究' : 'y = kx + b  △>0', -38 * zoom, 5 * zoom);
    // 简易几何三角形涂鸦
    ctx.strokeStyle = isWhiteboard ? '#3B6F99' : 'rgba(245, 245, 235, 0.72)';
    ctx.lineWidth = Math.max(0.6, 1.1 * zoom);
    ctx.beginPath();
    ctx.moveTo(18 * zoom, 8 * zoom);
    ctx.lineTo(34 * zoom, 8 * zoom);
    ctx.lineTo(26 * zoom, -6 * zoom);
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();

  // 粉笔槽
  ctx.strokeStyle = '#9E6836';
  ctx.lineWidth = Math.max(1.5, 3.2 * zoom);
  ctx.beginPath();
  ctx.moveTo(bl.x, bl.y + 1.5 * zoom);
  ctx.lineTo(br.x, br.y + 1.5 * zoom);
  ctx.stroke();
  // 白粉笔与黄粉笔
  const ch = gridToScreen(gx + 0.55, gy + 0.14, originX, originY, zoom, 24);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(ch.x, ch.y - 1 * zoom, 5 * zoom, 1.8 * zoom);
  ctx.fillStyle = '#F5C451';
  ctx.fillRect(ch.x + 8 * zoom, ch.y + 2 * zoom, 4.5 * zoom, 1.8 * zoom);
}

function drawPodium(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  w: number,
  h: number,
  originX: number,
  originY: number,
  zoom: number,
  timeOfDay: TimeOfDay
): void {
  drawIsoBox(ctx, gx + 0.08, gy + 0.1, Math.max(1, w) - 0.16, Math.max(0.75, h * 0.8), 0, 22, originX, originY, zoom, '#CE955C', '#AD7440', '#8E5B2E');
  // 讲台小斜坡板
  const top = gridToScreen(gx + 0.5, gy + 0.48, originX, originY, zoom, 24);
  // 教案本与红色批改笔
  drawIsoBox(ctx, gx + 0.25, gy + 0.26, 0.34, 0.28, 22, 2.5, originX, originY, zoom, '#FFFDF7', '#E8DAC2', '#D4C2A6');
  // 粉笔盒
  drawIsoBox(ctx, gx + 0.68, gy + 0.28, 0.18, 0.18, 22, 4, originX, originY, zoom, '#F5C451', '#DC9E2A', '#B8801C');
  // 夜间/黄昏讲台温暖小台灯微光
  if (timeOfDay === 'night' || timeOfDay === 'dusk') {
    const grad = ctx.createRadialGradient(top.x, top.y, 2 * zoom, top.x, top.y, 34 * zoom);
    grad.addColorStop(0, 'rgba(255, 220, 140, 0.5)');
    grad.addColorStop(1, 'rgba(255, 210, 120, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(top.x, top.y, 34 * zoom, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWaterDispenser(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  originX: number,
  originY: number,
  zoom: number
): void {
  drawIsoBox(ctx, gx + 0.25, gy + 0.25, 0.5, 0.5, 0, 28, originX, originY, zoom, '#F5F7F8', '#E2E7EB', '#CBD3D9');
  // 红蓝出水口小点
  const spout = gridToScreen(gx + 0.52, gy + 0.72, originX, originY, zoom, 19);
  ctx.fillStyle = '#D64545';
  ctx.fillRect(spout.x - 3 * zoom, spout.y, 2.2 * zoom, 2.5 * zoom);
  ctx.fillStyle = '#3B82C4';
  ctx.fillRect(spout.x + 1 * zoom, spout.y + 0.6 * zoom, 2.2 * zoom, 2.5 * zoom);
  // 顶部湛蓝大水桶
  const b = gridToScreen(gx + 0.5, gy + 0.5, originX, originY, zoom, 28);
  drawIsoCylinder(ctx, b.x, b.y, 8 * zoom, 4.5 * zoom, 14 * zoom, '#5FA7DE', '#3F86BF', '#9FD1F5', 'rgba(30, 82, 130, 0.3)');
}

function drawBookshelf(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  w: number,
  h: number,
  originX: number,
  originY: number,
  zoom: number,
  accent: string
): void {
  drawIsoBox(ctx, gx + 0.08, gy + 0.14, Math.max(0.85, w - 0.16), Math.max(0.55, h - 0.25), 0, 44, originX, originY, zoom, shadeHex(accent, 0.14), accent, shadeHex(accent, -0.18));
  const bookColors = ['#D65F52', '#4D8E70', '#E8B647', '#557EA8', '#F2E7D3', '#9A78B8'];
  for (let row = 0; row < 3; row++) {
    const z = 8 + row * 12;
    const shelfA = gridToScreen(gx + 0.16, gy + Math.max(0.55, h - 0.11), originX, originY, zoom, z);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = bookColors[(row * 3 + i) % bookColors.length] ?? '#D65F52';
      ctx.fillRect(shelfA.x + i * 5.2 * zoom, shelfA.y - 8 * zoom + i * 2.4 * zoom, 3.8 * zoom, 8.5 * zoom);
    }
  }
}

function drawPlant(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  w: number,
  h: number,
  originX: number,
  originY: number,
  zoom: number,
  animTime: number,
  isTree: boolean
): void {
  const base = gridToScreen(gx + w * 0.5, gy + h * 0.5, originX, originY, zoom, 0);
  const sway = Math.sin(animTime * 1.4 + gx * 1.7 + gy) * 1.6 * zoom;

  if (isTree) {
    drawIsoCylinder(ctx, base.x, base.y, 6 * zoom, 3 * zoom, 28 * zoom, '#7A5436', '#5E3F27', '#8F6746', 'rgba(40,28,16,0.25)');
    ctx.fillStyle = '#4B8E4F';
    ctx.beginPath();
    ctx.arc(base.x + sway, base.y - 40 * zoom, 20 * zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6FB56E';
    ctx.beginPath();
    ctx.arc(base.x - 6 * zoom + sway, base.y - 46 * zoom, 13 * zoom, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // 暖陶花盆
  drawIsoCylinder(ctx, base.x, base.y, 9 * zoom, 4.8 * zoom, 13 * zoom, '#C77E54', '#9E5C38', '#6B4E37');
  // 龟背竹/绿植舒展叶片
  const leafAngles = [-2.2, -1.5, -0.7, -0.1, 0.5];
  for (let i = 0; i < leafAngles.length; i++) {
    const a = (leafAngles[i] ?? -1) + Math.sin(animTime * 1.6 + i) * 0.05;
    const lx = base.x + Math.cos(a) * 11 * zoom + sway * 0.6;
    const ly = base.y - 22 * zoom + Math.sin(a) * 7 * zoom;
    ctx.fillStyle = i % 2 === 0 ? '#4D9459' : '#69B36D';
    ctx.beginPath();
    ctx.ellipse(lx, ly, 7.2 * zoom, 4.5 * zoom, a * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWallAC(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  w: number,
  originX: number,
  originY: number,
  zoom: number
): void {
  drawIsoBox(ctx, gx + 0.08, gy + 0.06, Math.max(1.1, w), 0.34, 52, 13, originX, originY, zoom, '#FFFFFF', '#EDF2F5', '#D6DFE6');
  const p = gridToScreen(gx + 0.4, gy + 0.4, originX, originY, zoom, 56);
  ctx.fillStyle = '#47A86A';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 1.8 * zoom, 0, Math.PI * 2);
  ctx.fill();
}

function drawFloorFan(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  originX: number,
  originY: number,
  zoom: number,
  animTime: number
): void {
  const b = gridToScreen(gx + 0.5, gy + 0.5, originX, originY, zoom, 0);
  drawIsoCylinder(ctx, b.x, b.y, 8 * zoom, 4.2 * zoom, 3 * zoom, '#CBD4DA', '#AEB8C0', '#E8EDF0');
  ctx.fillStyle = '#B8C2CA';
  ctx.fillRect(b.x - 1.5 * zoom, b.y - 27 * zoom, 3 * zoom, 25 * zoom);
  // 网罩
  ctx.fillStyle = 'rgba(230, 240, 245, 0.85)';
  ctx.strokeStyle = '#8FA0AD';
  ctx.lineWidth = 1.4 * zoom;
  ctx.beginPath();
  ctx.arc(b.x, b.y - 28 * zoom, 9 * zoom, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // 旋转扇叶
  ctx.save();
  ctx.translate(b.x, b.y - 28 * zoom);
  ctx.rotate(animTime * 9);
  ctx.fillStyle = '#6FA2BD';
  for (let i = 0; i < 3; i++) {
    ctx.rotate((Math.PI * 2) / 3);
    ctx.beginPath();
    ctx.ellipse(0, -4.5 * zoom, 2.2 * zoom, 4.2 * zoom, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHonorBanner(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  w: number,
  originX: number,
  originY: number,
  zoom: number
): void {
  const count = Math.max(3, Math.round(w * 1.5));
  const step = Math.max(0.45, (w - 0.35) / Math.max(1, count));
  for (let i = 0; i < count; i++) {
    const p = gridToScreen(gx + 0.28 + i * step, gy + 0.08, originX, originY, zoom, 49);
    ctx.fillStyle = i % 2 === 0 ? '#D64545' : '#C93838';
    ctx.beginPath();
    ctx.moveTo(p.x - 6.5 * zoom, p.y - 12 * zoom);
    ctx.lineTo(p.x + 6.5 * zoom, p.y - 6 * zoom);
    ctx.lineTo(p.x + 6.5 * zoom, p.y + 12 * zoom);
    ctx.lineTo(p.x, p.y + 16 * zoom);
    ctx.lineTo(p.x - 6.5 * zoom, p.y + 10 * zoom);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#F5C451';
    ctx.lineWidth = Math.max(0.8, 1.3 * zoom);
    ctx.stroke();
    // 锦旗金色微字纹
    ctx.fillStyle = '#F5C451';
    ctx.fillRect(p.x - 1 * zoom, p.y - 4 * zoom, 2 * zoom, 10 * zoom);
  }
}

function drawBulletinBoard(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  w: number,
  originX: number,
  originY: number,
  zoom: number,
  freestanding = false
): void {
  const bw = Math.max(1.2, w);
  if (freestanding) {
    // 户外公告栏立柱与雨檐
    const legLBot = gridToScreen(gx + 0.22, gy + 0.3, originX, originY, zoom, 0);
    const legLTop = gridToScreen(gx + 0.22, gy + 0.3, originX, originY, zoom, 30);
    const legRBot = gridToScreen(gx + bw - 0.22, gy + 0.3, originX, originY, zoom, 0);
    const legRTop = gridToScreen(gx + bw - 0.22, gy + 0.3, originX, originY, zoom, 30);
    ctx.strokeStyle = '#2B5B84';
    ctx.lineWidth = Math.max(2, 4 * zoom);
    ctx.beginPath();
    ctx.moveTo(legLBot.x, legLBot.y);
    ctx.lineTo(legLTop.x, legLTop.y);
    ctx.moveTo(legRBot.x, legRBot.y);
    ctx.lineTo(legRTop.x, legRTop.y);
    ctx.stroke();
  }
  const oy = freestanding ? 0.3 : 0.08;
  const bl = gridToScreen(gx + 0.05, gy + oy, originX, originY, zoom, freestanding ? 22 : 28);
  const br = gridToScreen(gx + bw - 0.05, gy + oy, originX, originY, zoom, freestanding ? 22 : 28);
  const tr = gridToScreen(gx + bw - 0.05, gy + oy, originX, originY, zoom, freestanding ? 54 : 58);
  const tl = gridToScreen(gx + 0.05, gy + oy, originX, originY, zoom, freestanding ? 54 : 58);

  ctx.beginPath();
  ctx.moveTo(bl.x, bl.y);
  ctx.lineTo(br.x, br.y);
  ctx.lineTo(tr.x, tr.y);
  ctx.lineTo(tl.x, tl.y);
  ctx.closePath();
  ctx.fillStyle = freestanding ? '#EFF6FA' : '#D5A76E';
  ctx.fill();
  ctx.strokeStyle = freestanding ? '#2B5B84' : '#8C5E32';
  ctx.lineWidth = Math.max(1.2, 2.2 * zoom);
  ctx.stroke();

  if (freestanding) {
    // 蓝色小遮雨顶
    ctx.beginPath();
    ctx.moveTo(tl.x - 3 * zoom, tl.y);
    ctx.lineTo(tr.x + 3 * zoom, tr.y);
    ctx.lineTo(tr.x + 3 * zoom, tr.y - 6 * zoom);
    ctx.lineTo(tl.x - 3 * zoom, tl.y - 6 * zoom);
    ctx.closePath();
    ctx.fillStyle = '#2B5B84';
    ctx.fill();
  }

  // 彩色便利贴与表扬信/喜报
  const noteColors = freestanding ? ['#FFE7A0', '#FFFFFF', '#FFD9DC', '#D8ECFA'] : ['#FFF7D6', '#FFD9DC', '#D8F2E2', '#D8ECFA'];
  for (let i = 0; i < 4; i++) {
    const np = gridToScreen(
      gx + 0.34 + (i % 2) * (bw * 0.42),
      gy + oy + 0.02,
      originX,
      originY,
      zoom,
      (freestanding ? 44 : 49) - (i >= 2 ? 12 : 0)
    );
    ctx.fillStyle = noteColors[i] ?? '#FFF7D6';
    ctx.fillRect(np.x - 4 * zoom, np.y - 3 * zoom, 8 * zoom, 7.5 * zoom);
  }
}

function drawPrinter(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  originX: number,
  originY: number,
  zoom: number
): void {
  drawIsoBox(ctx, gx + 0.15, gy + 0.15, 0.7, 0.65, 0, 14, originX, originY, zoom, '#C28A52', '#A67241', '#8C5E32');
  drawIsoBox(ctx, gx + 0.2, gy + 0.2, 0.6, 0.52, 14, 13, originX, originY, zoom, '#EFF2F5', '#DCE2E8', '#C6CFD6');
  // 吐出的试卷白纸
  drawIsoBox(ctx, gx + 0.34, gy + 0.58, 0.3, 0.22, 22, 1.5, originX, originY, zoom, '#FFFFFF', '#E6E6E6', '#CCCCCC');
}

function drawOfficeDesk(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  w: number,
  h: number,
  originX: number,
  originY: number,
  zoom: number,
  timeOfDay: TimeOfDay,
  accent: string
): void {
  drawIsoBox(ctx, gx + 0.08, gy + 0.1, Math.max(1, w) - 0.16, Math.max(0.75, h - 0.2), 0, 18, originX, originY, zoom, shadeHex(accent, 0.16), accent, shadeHex(accent, -0.2));
  // 作业本高叠
  drawIsoBox(ctx, gx + 0.22, gy + 0.22, 0.28, 0.25, 18, 8, originX, originY, zoom, '#FFFDF7', '#E5D5BA', '#C9B596');
  // 小台灯
  const lp = gridToScreen(gx + 0.72, gy + 0.28, originX, originY, zoom, 18);
  ctx.strokeStyle = '#5B4B3E';
  ctx.lineWidth = Math.max(1, 1.8 * zoom);
  ctx.beginPath();
  ctx.moveTo(lp.x, lp.y);
  ctx.lineTo(lp.x + 2 * zoom, lp.y - 12 * zoom);
  ctx.stroke();
  ctx.fillStyle = '#F5C451';
  ctx.beginPath();
  ctx.arc(lp.x + 2 * zoom, lp.y - 12 * zoom, 4.5 * zoom, Math.PI, 0);
  ctx.fill();

  if (timeOfDay === 'night' || timeOfDay === 'dusk') {
    const grad = ctx.createRadialGradient(lp.x, lp.y - 10 * zoom, 1, lp.x, lp.y - 8 * zoom, 36 * zoom);
    grad.addColorStop(0, 'rgba(255, 224, 146, 0.62)');
    grad.addColorStop(1, 'rgba(255, 210, 120, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(lp.x, lp.y - 8 * zoom, 36 * zoom, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTeaBar(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  w: number,
  h: number,
  originX: number,
  originY: number,
  zoom: number
): void {
  drawIsoBox(ctx, gx + 0.1, gy + 0.14, Math.max(0.85, w - 0.18), Math.max(0.68, h - 0.25), 0, 18, originX, originY, zoom, '#CE9B64', '#AB7643', '#8E5F33');
  const cp = gridToScreen(gx + 0.45, gy + 0.45, originX, originY, zoom, 18);
  // 茶壶与小瓷杯
  drawIsoCylinder(ctx, cp.x - 5 * zoom, cp.y, 4.5 * zoom, 2.5 * zoom, 7 * zoom, '#7E543A', '#5D3C27', '#9E7052');
  drawIsoCylinder(ctx, cp.x + 6 * zoom, cp.y + 2 * zoom, 2.6 * zoom, 1.5 * zoom, 4 * zoom, '#E5F0EC', '#C8DBD4', '#FFFFFF');
}

function drawSofa(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  w: number,
  h: number,
  originX: number,
  originY: number,
  zoom: number,
  accent: string
): void {
  const sw = Math.max(1.2, w - 0.12);
  const sh = Math.max(0.8, h - 0.16);
  const top = shadeHex(accent, 0.12);
  const left = accent;
  const right = shadeHex(accent, -0.18);
  // 坐垫
  drawIsoBox(ctx, gx + 0.06, gy + 0.14, sw, sh, 0, 11, originX, originY, zoom, top, left, right);
  // 靠背
  drawIsoBox(ctx, gx + 0.06, gy + 0.08, sw, 0.28, 11, 13, originX, originY, zoom, shadeHex(accent, 0.08), left, right);
  // 抱枕
  drawIsoBox(ctx, gx + 0.25, gy + 0.32, 0.32, 0.24, 11, 6, originX, originY, zoom, '#F7E1A3', '#E8C56E', '#C9A54F');
}

function drawBed(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  w: number,
  h: number,
  originX: number,
  originY: number,
  zoom: number,
  housing: HousingTier,
  accent: string
): void {
  const bw = Math.max(1.4, w - 0.12);
  const bh = Math.max(1.2, h - 0.12);
  const quiltColor =
    housing === 'dorm'
      ? '#7FA1B8'
      : housing === 'rental_1br'
        ? '#E69F87'
        : housing === 'mortgage_2br'
          ? '#6E9E89'
          : accent || '#5D8099';
  // 床架
  drawIsoBox(ctx, gx + 0.05, gy + 0.06, bw, bh, 0, 10, originX, originY, zoom, '#C28A52', '#9D6A3B', '#80532C');
  // 床头板
  drawIsoBox(ctx, gx + 0.05, gy + 0.06, bw, 0.18, 10, 16, originX, originY, zoom, '#A67241', '#8C5E32', '#6E4824');
  // 白色床垫与温暖被子
  drawIsoBox(ctx, gx + 0.1, gy + 0.22, bw - 0.1, bh - 0.26, 10, 4.5, originX, originY, zoom, '#FFFDF8', '#E9E2D4', '#D7CFBF');
  drawIsoBox(ctx, gx + 0.1, gy + 0.56, bw - 0.1, bh - 0.62, 13.5, 4, originX, originY, zoom, quiltColor, shadeHex(quiltColor, -0.1), shadeHex(quiltColor, -0.22));
  // 双枕头
  drawIsoBox(ctx, gx + 0.18, gy + 0.26, (bw - 0.36) * 0.45, 0.28, 14.5, 3, originX, originY, zoom, '#FFFFFF', '#ECE5D8', '#D8D0C2');
  drawIsoBox(ctx, gx + 0.18 + (bw - 0.36) * 0.54, gy + 0.26, (bw - 0.36) * 0.45, 0.28, 14.5, 3, originX, originY, zoom, '#FFFFFF', '#ECE5D8', '#D8D0C2');
}

function drawKitchenCounter(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  w: number,
  h: number,
  originX: number,
  originY: number,
  zoom: number
): void {
  drawIsoBox(ctx, gx + 0.06, gy + 0.1, Math.max(1.0, w - 0.12), Math.max(0.7, h - 0.2), 0, 20, originX, originY, zoom, '#F4F1EA', '#E2DBC9', '#C9BFAA');
  // 燃气灶与小汤锅
  drawIsoBox(ctx, gx + 0.22, gy + 0.25, 0.38, 0.34, 20, 1.5, originX, originY, zoom, '#3A4046', '#2B3035', '#1F2226');
  const pot = gridToScreen(gx + 0.41, gy + 0.42, originX, originY, zoom, 21.5);
  drawIsoCylinder(ctx, pot.x, pot.y, 5.5 * zoom, 3 * zoom, 6 * zoom, '#E07A5F', '#B85A42', '#F2B8A4');
}

function drawNebulizer(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  originX: number,
  originY: number,
  zoom: number,
  animTime: number
): void {
  drawIsoBox(ctx, gx + 0.18, gy + 0.2, 0.64, 0.56, 0, 14, originX, originY, zoom, '#E8C594', '#C99F6B', '#AD8351');
  const b = gridToScreen(gx + 0.5, gy + 0.48, originX, originY, zoom, 14);
  drawIsoCylinder(ctx, b.x, b.y, 6.2 * zoom, 3.4 * zoom, 10 * zoom, '#7CC4BD', '#5BA49D', '#BCE6E2');
  // 温柔水雾圆泡
  for (let i = 0; i < 3; i++) {
    const t = ((animTime * 0.9 + i * 0.33) % 1);
    ctx.globalAlpha = (1 - t) * 0.55;
    ctx.fillStyle = '#E8FAF8';
    ctx.beginPath();
    ctx.arc(b.x + Math.sin(t * 5 + i) * 3 * zoom, b.y - (13 + t * 18) * zoom, (2.2 + t * 3.2) * zoom, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawExerciseMat(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  w: number,
  h: number,
  originX: number,
  originY: number,
  zoom: number,
  accent: string
): void {
  drawIsoBox(ctx, gx + 0.08, gy + 0.14, Math.max(1.1, w - 0.16), Math.max(0.6, h - 0.26), 0, 1.8, originX, originY, zoom, accent || '#6BA892', shadeHex(accent || '#6BA892', -0.18), shadeHex(accent || '#6BA892', -0.26));
}

function drawPiano(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  w: number,
  h: number,
  originX: number,
  originY: number,
  zoom: number
): void {
  drawIsoBox(ctx, gx + 0.08, gy + 0.08, Math.max(1.1, w - 0.12), 0.45, 0, 34, originX, originY, zoom, '#3A312D', '#292220', '#1E1817');
  drawIsoBox(ctx, gx + 0.1, gy + 0.48, Math.max(1.06, w - 0.16), Math.max(0.32, h * 0.34), 10, 10, originX, originY, zoom, '#FFFFFF', '#E6E2DC', '#C9C4BE');
  // 黑键点缀
  const kp = gridToScreen(gx + 0.25, gy + 0.56, originX, originY, zoom, 20.4);
  ctx.fillStyle = '#26201E';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(kp.x + i * 5.2 * zoom, kp.y + i * 2.5 * zoom, 2.2 * zoom, 3 * zoom);
  }
}

function drawFlagpole(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  w: number,
  originX: number,
  originY: number,
  zoom: number,
  animTime: number
): void {
  const cx = gx + w * 0.5;
  // 升旗台石阶
  drawIsoBox(ctx, cx - 0.72, gy - 0.1, 1.44, 1.2, 0, 8, originX, originY, zoom, '#EFE6D5', '#CFC3AE', '#B5A892');
  const base = gridToScreen(cx, gy + 0.5, originX, originY, zoom, 8);
  // 旗杆
  ctx.fillStyle = '#DCE2E6';
  ctx.fillRect(base.x - 1.6 * zoom, base.y - 86 * zoom, 3.2 * zoom, 86 * zoom);
  ctx.fillStyle = '#F5C451';
  ctx.beginPath();
  ctx.arc(base.x, base.y - 88 * zoom, 3 * zoom, 0, Math.PI * 2);
  ctx.fill();
  // 迎风红旗
  const wave = Math.sin(animTime * 3.4) * 3.2 * zoom;
  ctx.fillStyle = '#D64545';
  ctx.beginPath();
  ctx.moveTo(base.x + 1.5 * zoom, base.y - 84 * zoom);
  ctx.quadraticCurveTo(base.x + 16 * zoom, base.y - 87 * zoom + wave, base.x + 28 * zoom, base.y - 82 * zoom - wave * 0.4);
  ctx.lineTo(base.x + 28 * zoom, base.y - 65 * zoom - wave * 0.4);
  ctx.quadraticCurveTo(base.x + 16 * zoom, base.y - 70 * zoom + wave, base.x + 1.5 * zoom, base.y - 66 * zoom);
  ctx.closePath();
  ctx.fill();
  // 小黄星
  ctx.fillStyle = '#F5C451';
  ctx.beginPath();
  ctx.arc(base.x + 7.5 * zoom, base.y - 78 * zoom, 2.2 * zoom, 0, Math.PI * 2);
  ctx.fill();
}

function drawParkBench(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  w: number,
  h: number,
  originX: number,
  originY: number,
  zoom: number
): void {
  drawIsoBox(ctx, gx + 0.08, gy + 0.2, Math.max(1.1, w - 0.16), Math.max(0.5, h - 0.35), 4, 5, originX, originY, zoom, '#C28A52', '#9D6A3B', '#7D512B');
  drawIsoBox(ctx, gx + 0.08, gy + 0.14, Math.max(1.1, w - 0.16), 0.14, 9, 8, originX, originY, zoom, '#C28A52', '#9D6A3B', '#7D512B');
}

function drawCanteenCounter(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  w: number,
  h: number,
  originX: number,
  originY: number,
  zoom: number
): void {
  drawIsoBox(ctx, gx + 0.06, gy + 0.08, Math.max(1.2, w - 0.1), Math.max(0.8, h - 0.14), 0, 26, originX, originY, zoom, '#F7EFE0', '#DF6B51', '#B8503A');
  // 温暖遮阳棚
  drawIsoBox(ctx, gx, gy + 0.04, Math.max(1.3, w), Math.max(0.86, h), 28, 7, originX, originY, zoom, '#F5C451', '#D64545', '#B03737');
}

function drawPrincipalDoor(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  w: number,
  originX: number,
  originY: number,
  zoom: number
): void {
  drawIsoBox(ctx, gx + 0.1, gy + 0.05, Math.max(1.0, w - 0.1), 0.26, 0, 48, originX, originY, zoom, '#A67241', '#82532B', '#643E1E');
  // 金色校长室门牌
  const p = gridToScreen(gx + 0.6, gy + 0.34, originX, originY, zoom, 44);
  ctx.fillStyle = '#F5C451';
  ctx.fillRect(p.x - 10 * zoom, p.y - 3 * zoom, 20 * zoom, 6 * zoom);
}

function drawTrackMarker(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  w: number,
  originX: number,
  originY: number,
  zoom: number
): void {
  const span = Math.max(1.8, w);
  // 跑道起跑白线与橙色标志桶
  const sA = gridToScreen(gx + 0.15, gy + 0.08, originX, originY, zoom, 0.8);
  const sB = gridToScreen(gx + 0.15, gy + 0.92, originX, originY, zoom, 0.8);
  ctx.strokeStyle = 'rgba(255, 252, 240, 0.9)';
  ctx.lineWidth = Math.max(1.8, 3.2 * zoom);
  ctx.beginPath();
  ctx.moveTo(sA.x, sA.y);
  ctx.lineTo(sB.x, sB.y);
  ctx.stroke();

  // 小标志桶
  for (let i = 0; i < 3; i++) {
    const b = gridToScreen(gx + 0.55 + i * (span * 0.34), gy + 0.28 + (i % 2) * 0.42, originX, originY, zoom, 0);
    ctx.fillStyle = i === 1 ? '#F5C451' : '#E86A33';
    ctx.beginPath();
    ctx.moveTo(b.x, b.y - 11 * zoom);
    ctx.lineTo(b.x - 4.5 * zoom, b.y);
    ctx.lineTo(b.x + 4.5 * zoom, b.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(0.7, 1.1 * zoom);
    ctx.stroke();
  }
}

function drawFloorLamp(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  originX: number,
  originY: number,
  zoom: number,
  timeOfDay: TimeOfDay
): void {
  const b = gridToScreen(gx + 0.5, gy + 0.5, originX, originY, zoom, 0);
  drawIsoCylinder(ctx, b.x, b.y, 7 * zoom, 3.8 * zoom, 2.5 * zoom, '#7A5B3E', '#5A402A', '#9E7B57');
  ctx.fillStyle = '#7A5B3E';
  ctx.fillRect(b.x - 1.2 * zoom, b.y - 42 * zoom, 2.4 * zoom, 40 * zoom);
  ctx.fillStyle = '#F9E7B5';
  ctx.beginPath();
  ctx.moveTo(b.x - 8 * zoom, b.y - 38 * zoom);
  ctx.lineTo(b.x + 8 * zoom, b.y - 38 * zoom);
  ctx.lineTo(b.x + 5 * zoom, b.y - 49 * zoom);
  ctx.lineTo(b.x - 5 * zoom, b.y - 49 * zoom);
  ctx.closePath();
  ctx.fill();
  if (timeOfDay === 'night' || timeOfDay === 'dusk') {
    const grad = ctx.createRadialGradient(b.x, b.y - 42 * zoom, 2, b.x, b.y - 30 * zoom, 52 * zoom);
    grad.addColorStop(0, 'rgba(255, 224, 146, 0.45)');
    grad.addColorStop(1, 'rgba(255, 210, 120, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(b.x, b.y - 30 * zoom, 52 * zoom, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRug(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  w: number,
  h: number,
  originX: number,
  originY: number,
  zoom: number,
  accent: string
): void {
  drawIsoBox(ctx, gx + 0.05, gy + 0.05, Math.max(1, w) - 0.1, Math.max(1, h) - 0.1, 0, 1.2, originX, originY, zoom, accent || '#C9D6C3', shadeHex(accent || '#C9D6C3', -0.1), shadeHex(accent || '#C9D6C3', -0.16));
}

function drawAwardShelf(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  w: number,
  h: number,
  originX: number,
  originY: number,
  zoom: number,
  accent: string
): void {
  drawIsoBox(ctx, gx + 0.08, gy + 0.14, Math.max(0.95, w - 0.16), Math.max(0.55, h - 0.25), 0, 42, originX, originY, zoom, shadeHex(accent, 0.16), accent, shadeHex(accent, -0.18));
  // 金色奖杯与红色荣誉证书
  const t1 = gridToScreen(gx + 0.34, gy + 0.45, originX, originY, zoom, 42);
  drawIsoCylinder(ctx, t1.x, t1.y, 4 * zoom, 2 * zoom, 9 * zoom, '#D9A226', '#B88318', '#F8D46B');
  drawIsoBox(ctx, gx + 0.62, gy + 0.24, 0.22, 0.18, 42, 7, originX, originY, zoom, '#D64545', '#B03434', '#8E2828');
  const t2 = gridToScreen(gx + 0.56, gy + 0.45, originX, originY, zoom, 28);
  drawIsoCylinder(ctx, t2.x, t2.y, 3.6 * zoom, 1.8 * zoom, 8 * zoom, '#E6B84D', '#B88D2A', '#FCE29B');
}

function drawLabCabinet(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  w: number,
  h: number,
  originX: number,
  originY: number,
  zoom: number,
  accent: string
): void {
  drawIsoBox(ctx, gx + 0.06, gy + 0.12, Math.max(1.2, w - 0.12), Math.max(0.6, h - 0.22), 0, 40, originX, originY, zoom, '#DCE6E5', accent || '#5B7B7A', '#435F5E');
  // 玻璃窗里彩色烧瓶与棱镜
  const flaskColors = ['#58B09C', '#E88D67', '#5C9EAD', '#F2C14E'];
  for (let i = 0; i < 4; i++) {
    const p = gridToScreen(gx + 0.3 + i * 0.32, gy + 0.52, originX, originY, zoom, 22);
    ctx.fillStyle = flaskColors[i] ?? '#58B09C';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 8 * zoom);
    ctx.lineTo(p.x + 3.8 * zoom, p.y + 1 * zoom);
    ctx.lineTo(p.x - 3.8 * zoom, p.y + 1 * zoom);
    ctx.closePath();
    ctx.fill();
  }
}

function drawAirPurifier(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  originX: number,
  originY: number,
  zoom: number,
  animTime: number
): void {
  drawIsoBox(ctx, gx + 0.28, gy + 0.28, 0.44, 0.44, 0, 29, originX, originY, zoom, '#F8FAFB', '#E4EBF0', '#CCD6DD');
  const p = gridToScreen(gx + 0.5, gy + 0.5, originX, originY, zoom, 29);
  ctx.fillStyle = '#47A86A';
  ctx.beginPath();
  ctx.arc(p.x, p.y + 4 * zoom, 1.9 * zoom, 0, Math.PI * 2);
  ctx.fill();
  // 清新微风弧线
  const wave = (animTime * 0.8) % 1;
  ctx.strokeStyle = `rgba(130, 198, 190, ${(1 - wave) * 0.65})`;
  ctx.lineWidth = Math.max(0.8, 1.2 * zoom);
  ctx.beginPath();
  ctx.arc(p.x, p.y - wave * 12 * zoom, (4 + wave * 5) * zoom, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
}

function drawProjector(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  w: number,
  originX: number,
  originY: number,
  zoom: number
): void {
  // 三脚投影支架 + 白色幕布
  const bw = Math.max(1.2, w - 0.1);
  const bl = gridToScreen(gx + 0.1, gy + 0.25, originX, originY, zoom, 24);
  const br = gridToScreen(gx + bw, gy + 0.25, originX, originY, zoom, 24);
  const tr = gridToScreen(gx + bw, gy + 0.25, originX, originY, zoom, 56);
  const tl = gridToScreen(gx + 0.1, gy + 0.25, originX, originY, zoom, 56);
  const base = gridToScreen(gx + bw * 0.5, gy + 0.25, originX, originY, zoom, 0);
  ctx.strokeStyle = '#6E7880';
  ctx.lineWidth = Math.max(1, 2 * zoom);
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.lineTo((bl.x + br.x) * 0.5, (bl.y + br.y) * 0.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(bl.x, bl.y);
  ctx.lineTo(br.x, br.y);
  ctx.lineTo(tr.x, tr.y);
  ctx.lineTo(tl.x, tl.y);
  ctx.closePath();
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#3C464F';
  ctx.lineWidth = Math.max(1, 1.8 * zoom);
  ctx.stroke();
}

function drawSpeaker(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  originX: number,
  originY: number,
  zoom: number,
  accent: string
): void {
  drawIsoBox(ctx, gx + 0.28, gy + 0.28, 0.44, 0.42, 0, 32, originX, originY, zoom, '#505E6C', accent || '#3E4C59', '#2A343D');
  const p = gridToScreen(gx + 0.52, gy + 0.7, originX, originY, zoom, 18);
  ctx.fillStyle = '#1E252B';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 4 * zoom, 3.6 * zoom, 0, Math.PI * 2);
  ctx.arc(p.x, p.y + 4 * zoom, 4.8 * zoom, 0, Math.PI * 2);
  ctx.fill();
}

function drawStandingClock(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  originX: number,
  originY: number,
  zoom: number,
  animTime: number
): void {
  drawIsoBox(ctx, gx + 0.3, gy + 0.3, 0.4, 0.38, 0, 44, originX, originY, zoom, '#8C623D', '#6E4B2E', '#523721');
  const f = gridToScreen(gx + 0.52, gy + 0.68, originX, originY, zoom, 35);
  ctx.fillStyle = '#FFFDF8';
  ctx.strokeStyle = '#C99A3B';
  ctx.lineWidth = Math.max(0.8, 1.3 * zoom);
  ctx.beginPath();
  ctx.arc(f.x, f.y, 5.2 * zoom, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#2B2620';
  ctx.lineWidth = Math.max(0.7, 1 * zoom);
  const a = -Math.PI * 0.5 + (animTime * 0.12) % (Math.PI * 2);
  ctx.beginPath();
  ctx.moveTo(f.x, f.y);
  ctx.lineTo(f.x + Math.cos(a) * 3.6 * zoom, f.y + Math.sin(a) * 3.6 * zoom);
  ctx.stroke();
}

function drawCoffeeMachine(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  originX: number,
  originY: number,
  zoom: number,
  animTime: number
): void {
  drawIsoBox(ctx, gx + 0.14, gy + 0.16, 0.72, 0.62, 0, 15, originX, originY, zoom, '#D9A773', '#B8824D', '#99683A');
  drawIsoBox(ctx, gx + 0.28, gy + 0.28, 0.44, 0.38, 15, 16, originX, originY, zoom, '#FAF4EB', '#DDD3C5', '#C2B7A7');
  const cup = gridToScreen(gx + 0.5, gy + 0.62, originX, originY, zoom, 15);
  drawIsoCylinder(ctx, cup.x, cup.y, 3 * zoom, 1.6 * zoom, 4.5 * zoom, '#FFFDF8', '#E2DBD0', '#6B4423');
  // 袅袅热气
  for (let i = 0; i < 2; i++) {
    const t = (animTime * 0.8 + i * 0.5) % 1;
    ctx.globalAlpha = (1 - t) * 0.5;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(0.8, 1.3 * zoom);
    ctx.beginPath();
    ctx.moveTo(cup.x + Math.sin(t * 6 + i) * 2 * zoom, cup.y - (6 + t * 14) * zoom);
    ctx.lineTo(cup.x - Math.sin(t * 6 + i) * 2 * zoom, cup.y - (10 + t * 14) * zoom);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawNapMat(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  w: number,
  h: number,
  originX: number,
  originY: number,
  zoom: number,
  accent: string
): void {
  const c = accent || '#E5B299';
  drawIsoBox(ctx, gx + 0.1, gy + 0.14, Math.max(0.8, w - 0.2), Math.max(0.7, h - 0.26), 0, 2.5, originX, originY, zoom, c, shadeHex(c, -0.14), shadeHex(c, -0.22));
  // 软绵小枕头
  drawIsoBox(ctx, gx + 0.18, gy + 0.2, 0.34, 0.24, 2.5, 2.8, originX, originY, zoom, '#FFFDF8', '#EAE2D5', '#D6CCC0');
}

function drawTreadmill(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  w: number,
  h: number,
  originX: number,
  originY: number,
  zoom: number
): void {
  drawIsoBox(ctx, gx + 0.08, gy + 0.12, Math.max(1.0, w - 0.16), Math.max(0.68, h - 0.22), 0, 6, originX, originY, zoom, '#3D454C', '#2B3136', '#202529');
  // 扶手与仪表台
  drawIsoBox(ctx, gx + 0.1, gy + 0.14, 0.22, Math.max(0.6, h - 0.26), 6, 26, originX, originY, zoom, '#64707A', '#4A545C', '#384047');
  const scr = gridToScreen(gx + 0.26, gy + 0.42, originX, originY, zoom, 31);
  ctx.fillStyle = '#7ED6DF';
  ctx.fillRect(scr.x - 4 * zoom, scr.y - 3 * zoom, 8 * zoom, 4.5 * zoom);
}

function drawFallbackProp(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  w: number,
  h: number,
  originX: number,
  originY: number,
  zoom: number,
  accent: string,
  _name: string
): void {
  drawIsoBox(ctx, gx + 0.14, gy + 0.14, Math.max(0.7, w - 0.28), Math.max(0.7, h - 0.28), 0, 18, originX, originY, zoom, shadeHex(accent, 0.18), accent, shadeHex(accent, -0.18));
  drawIsoBox(ctx, gx + 0.28, gy + 0.28, Math.max(0.4, w - 0.56), Math.max(0.4, h - 0.56), 18, 6, originX, originY, zoom, '#FFFDF8', '#E5DCCB', '#CFC3AE');
}

function getActionableStateAccent(state: StudentLiveState): { border: string; glow: string } {
  switch (state) {
    case 'sleepy':
      return { border: '#6C89BD', glow: 'rgba(108, 137, 189, 0.34)' };
    case 'chatting':
      return { border: '#E89D42', glow: 'rgba(232, 157, 66, 0.3)' };
    case 'phone':
      return { border: '#D64545', glow: 'rgba(214, 69, 69, 0.36)' };
    case 'confused':
      return { border: '#9B75B8', glow: 'rgba(155, 117, 184, 0.34)' };
    case 'anxious':
      return { border: '#D96B4F', glow: 'rgba(217, 107, 79, 0.32)' };
    default:
      return { border: '#F5C451', glow: 'rgba(245, 196, 81, 0.24)' };
  }
}

/** 绘制学生课桌与可爱坐姿学生（含实时气泡、悬停高亮与微动效） */
export function drawStudentAtDesk(
  ctx: CanvasRenderingContext2D,
  student: StudentEntity,
  gx: number,
  gy: number,
  originX: number,
  originY: number,
  zoom: number,
  animTime: number,
  isHovered: boolean,
  showStudentBubbles: boolean
): void {
  const deskCenter = gridToScreen(gx + 0.45, gy + 0.45, originX, originY, zoom, 0);
  drawContactShadow(ctx, deskCenter.x, deskCenter.y + 3 * zoom, 18 * zoom, 9 * zoom, 0.16);

  const isActionable =
    student.liveState === 'sleepy' ||
    student.liveState === 'confused' ||
    student.liveState === 'chatting' ||
    student.liveState === 'phone' ||
    student.liveState === 'anxious';
  const accent = getActionableStateAccent(student.liveState);

  if (isHovered) {
    ctx.save();
    if (showStudentBubbles && isActionable) {
      // 可直接点击干预的异常学生：强调色呼吸悬停环 + 外圈柔光
      const pulse = 1 + 0.05 * Math.sin(animTime * 6);
      ctx.strokeStyle = accent.glow;
      ctx.lineWidth = Math.max(2, 3.8 * zoom);
      ctx.beginPath();
      ctx.ellipse(deskCenter.x, deskCenter.y + 1 * zoom, 25 * zoom * pulse, 13 * zoom * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = accent.border;
      ctx.fillStyle = accent.glow.replace(/0\.\d+\)$/, '0.18)');
      ctx.lineWidth = Math.max(1.4, 2.2 * zoom);
      ctx.beginPath();
      ctx.ellipse(deskCenter.x, deskCenter.y + 1 * zoom, 21.5 * zoom, 10.8 * zoom, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#F5C451';
      ctx.fillStyle = 'rgba(245, 196, 81, 0.22)';
      ctx.lineWidth = Math.max(1.2, 2 * zoom);
      ctx.beginPath();
      ctx.ellipse(deskCenter.x, deskCenter.y + 1 * zoom, 21.5 * zoom, 10.8 * zoom, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  } else if (showStudentBubbles && isActionable) {
    // 非悬停时极轻柔的可交互底圈提示
    ctx.save();
    ctx.strokeStyle = accent.glow;
    ctx.lineWidth = Math.max(0.9, 1.3 * zoom);
    ctx.beginPath();
    ctx.ellipse(deskCenter.x, deskCenter.y + 1 * zoom, 20.5 * zoom, 10.2 * zoom, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 1. 木质单人课桌（面向黑板 -y）
  drawIsoBox(ctx, gx + 0.1, gy + 0.04, 0.72, 0.44, 0, 14, originX, originY, zoom, '#E4BA82', '#C28A52', '#9E6E3E');
  // 桌上摊开的课本
  drawIsoBox(ctx, gx + 0.26, gy + 0.12, 0.34, 0.26, 14, 1.5, originX, originY, zoom, '#FFFDF7', '#E6DEC9', '#D1C7B2');

  // 2. 坐姿学生小人
  const seed = student.appearanceSeed;
  const skin = SKIN_TONES[seed % SKIN_TONES.length] ?? '#F8D4B7';
  const hair = HAIR_COLORS[(seed * 3) % HAIR_COLORS.length] ?? '#2A2320';
  const shirt = student.gender === 'F' ? (STUDENT_SHIRTS[(seed + 1) % STUDENT_SHIRTS.length] ?? '#E57A6D') : (STUDENT_SHIRTS[seed % STUDENT_SHIRTS.length] ?? '#4C7AA8');
  const bob = showStudentBubbles
    ? Math.sin(animTime * 2.6 + seed) * 0.9 * zoom
    : Math.sin(animTime * 1.4 + seed) * 0.4 * zoom;
  const headTilt = showStudentBubbles
    ? student.liveState === 'sleepy'
      ? 0.32
      : student.liveState === 'confused'
        ? -0.16
        : 0
    : 0;

  const sp = gridToScreen(gx + 0.46, gy + 0.56, originX, originY, zoom, 8);
  // 椅子靠背
  drawIsoBox(ctx, gx + 0.26, gy + 0.52, 0.42, 0.24, 0, 8, originX, originY, zoom, '#B9824D', '#996637', '#7A4E26');

  ctx.save();
  ctx.translate(sp.x, sp.y + bob);

  // 身体（保持校服颜色清爽，顿悟仅点缀暖金领饰徽记，不再整件变亮黄）
  ctx.fillStyle = shirt;
  roundRectPath(ctx, -6.5 * zoom, -12 * zoom, 13 * zoom, 12.5 * zoom, 4 * zoom);
  ctx.fill();
  ctx.fillStyle = UNIFORM_TOP;
  ctx.beginPath();
  ctx.moveTo(-3.5 * zoom, -12 * zoom);
  ctx.lineTo(0, -6.5 * zoom);
  ctx.lineTo(3.5 * zoom, -12 * zoom);
  ctx.closePath();
  ctx.fill();
  if (showStudentBubbles && student.liveState === 'inspired') {
    ctx.strokeStyle = '#EAB308';
    ctx.lineWidth = Math.max(0.8, 1.2 * zoom);
    ctx.beginPath();
    ctx.moveTo(-3.5 * zoom, -12 * zoom);
    ctx.lineTo(0, -6.5 * zoom);
    ctx.lineTo(3.5 * zoom, -12 * zoom);
    ctx.stroke();
  }

  // 头部（仅在实时授课时随打瞌睡/困惑微歪）
  ctx.save();
  ctx.translate(0, -14 * zoom);
  ctx.rotate(headTilt);

  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, -5 * zoom, 7.2 * zoom, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(72, 48, 30, 0.16)';
  ctx.lineWidth = Math.max(0.5, 0.8 * zoom);
  ctx.stroke();

  // 头发
  ctx.fillStyle = hair;
  if (student.gender === 'F') {
    ctx.beginPath();
    ctx.arc(0, -6.5 * zoom, 7.5 * zoom, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fill();
    // 可爱小马尾/侧发
    ctx.beginPath();
    ctx.arc(-6.4 * zoom, -3 * zoom, 3 * zoom, 0, Math.PI * 2);
    ctx.arc(6.4 * zoom, -3 * zoom, 3 * zoom, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(0, -6.8 * zoom, 7.4 * zoom, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill();
  }

  // 腮红与微表情
  ctx.fillStyle = 'rgba(235, 132, 130, 0.35)';
  ctx.beginPath();
  ctx.arc(-3.6 * zoom, -3.2 * zoom, 1.5 * zoom, 0, Math.PI * 2);
  ctx.arc(3.6 * zoom, -3.2 * zoom, 1.5 * zoom, 0, Math.PI * 2);
  ctx.fill();

  // 仅实时授课时呈现自然柔和的举手或桌下手机微光
  if (showStudentBubbles && student.liveState === 'inspired') {
    ctx.strokeStyle = shirt;
    ctx.lineWidth = Math.max(1.3, 2.2 * zoom);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(5.2 * zoom, 4.2 * zoom);
    ctx.lineTo(7.4 * zoom, -2.4 * zoom - Math.abs(Math.sin(animTime * 2.4 + seed)) * 1.1 * zoom);
    ctx.stroke();
  } else if (showStudentBubbles && student.liveState === 'phone') {
    ctx.fillStyle = '#89D1F5';
    ctx.fillRect(-3.2 * zoom, 2 * zoom, 3.8 * zoom, 5.4 * zoom);
  }

  ctx.restore();
  ctx.restore();

  // 3. 实时状态气泡：非授课/夜间不绘制任何大灯泡气泡，仅保留极小 pendingTalk 圆点
  if (showStudentBubbles) {
    if (student.liveState === 'inspired') {
      drawInspiredSpark(ctx, sp.x + 8.5 * zoom, sp.y - 23.5 * zoom + bob, zoom, animTime + seed);
    } else if (isActionable) {
      drawStateBubble(ctx, sp.x, sp.y - 30 * zoom + bob, student.liveState, zoom, animTime + seed, isHovered);
    } else if (student.pendingTalk) {
      drawMiniBadge(ctx, sp.x + 8 * zoom, sp.y - 25 * zoom, '!', '#E6A23C', zoom);
    }
  } else if (student.pendingTalk) {
    ctx.save();
    ctx.fillStyle = '#E6A23C';
    ctx.strokeStyle = 'rgba(255, 253, 248, 0.9)';
    ctx.lineWidth = Math.max(0.8, 1 * zoom);
    ctx.beginPath();
    ctx.arc(sp.x + 7.5 * zoom, sp.y - 24 * zoom, 3.2 * zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

const TEACHER_NOISE_BUBBLE_RE = /饮水|接温水|喝水|喝茶|泡茶|空调|风扇|休息|小憩|歇息|伸懒腰|润喉/;

/** 渲染自由站立/走动角色（教师、同事、家人） */
export function drawLiveActor(
  ctx: CanvasRenderingContext2D,
  actor: LiveActor,
  drawGx: number,
  drawGy: number,
  originX: number,
  originY: number,
  zoom: number,
  animTime: number,
  appearance?: AppearanceConfig,
  suppressNoiseBubble = false
): void {
  const foot = gridToScreen(drawGx + 0.5, drawGy + 0.5, originX, originY, zoom, 0);
  drawContactShadow(ctx, foot.x, foot.y + 1 * zoom, 11 * zoom, 5.5 * zoom, 0.24);

  const isWalking = actor.liveState === 'walking';
  const walkBob = isWalking ? Math.abs(Math.sin(actor.walkPhase * 4.5)) * 3.5 * zoom : Math.sin(animTime * 2.2 + actor.appearanceSeed) * 1 * zoom;
  const legSwing = isWalking ? Math.sin(actor.walkPhase * 4.5) * 3.2 * zoom : 0;

  const isTeacher = actor.role === 'teacher';
  const skin = appearance?.skinTone ?? (SKIN_TONES[actor.appearanceSeed % SKIN_TONES.length] ?? '#F8D4B7');
  const hair = appearance?.hairColor ?? (HAIR_COLORS[(actor.appearanceSeed * 5) % HAIR_COLORS.length] ?? '#2A2320');
  const hairStyle = appearance?.hairStyle ?? (actor.appearanceSeed % 5);
  const glasses = appearance?.glasses ?? (isTeacher ? false : actor.appearanceSeed % 3 === 0);
  const outfitColor =
    appearance?.outfitColor ??
    (actor.role === 'teacher'
      ? '#1E4D3B'
      : actor.role === 'colleague'
        ? '#557EA8'
        : '#D98664');
  const flip = actor.facing === 'sw' || actor.facing === 'nw' ? -1 : 1;

  ctx.save();
  ctx.translate(foot.x, foot.y - walkBob);

  // 角色脚下淡淡主角光环（教师）
  if (isTeacher) {
    ctx.strokeStyle = 'rgba(245, 196, 81, 0.72)';
    ctx.lineWidth = Math.max(1.2, 2 * zoom);
    ctx.beginPath();
    ctx.ellipse(0, walkBob + 1 * zoom, 13 * zoom, 6.2 * zoom, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 双腿与小皮鞋
  ctx.fillStyle = '#3B342E';
  ctx.fillRect(-4.2 * zoom + legSwing * 0.5, -6 * zoom, 3.2 * zoom, 6 * zoom);
  ctx.fillRect(1 * zoom - legSwing * 0.5, -6 * zoom, 3.2 * zoom, 6 * zoom);

  // 身体（外套/毛衣/衬衣）
  ctx.fillStyle = outfitColor;
  roundRectPath(ctx, -7.8 * zoom, -23 * zoom, 15.6 * zoom, 18 * zoom, 5 * zoom);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 28, 16, 0.16)';
  ctx.lineWidth = Math.max(0.5, 0.9 * zoom);
  ctx.stroke();

  // 白色内搭领口与教师胸牌/教案
  ctx.fillStyle = '#FFFDF8';
  ctx.beginPath();
  ctx.moveTo(-3.2 * zoom, -22.5 * zoom);
  ctx.lineTo(0, -16 * zoom);
  ctx.lineTo(3.2 * zoom, -22.5 * zoom);
  ctx.closePath();
  ctx.fill();

  // 手臂（授课时挥手/拿粉笔）
  ctx.save();
  if (actor.liveState === 'teaching') {
    const wave = Math.sin(animTime * 4.5) * 4 * zoom;
    ctx.strokeStyle = outfitColor;
    ctx.lineWidth = Math.max(2, 3.6 * zoom);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(7 * zoom * flip, -19 * zoom);
    ctx.lineTo(13 * zoom * flip, -26 * zoom + wave);
    ctx.stroke();
    // 粉笔/教鞭
    ctx.strokeStyle = '#F5C451';
    ctx.lineWidth = Math.max(1, 1.8 * zoom);
    ctx.beginPath();
    ctx.moveTo(13 * zoom * flip, -26 * zoom + wave);
    ctx.lineTo(19 * zoom * flip, -31 * zoom + wave);
    ctx.stroke();
  }
  ctx.restore();

  // 头部
  drawPortraitHead(ctx, 0, -30 * zoom, 9.2 * zoom, skin, hair, hairStyle, glasses, flip);

  ctx.restore();

  // 气泡或简短头顶名牌（授课时过滤教师空白或非教学饮水/休息类噪声气泡）
  const rawText = actor.bubbleText?.trim() ?? '';
  const hideTeacherNoise =
    isTeacher && suppressNoiseBubble && (!rawText || TEACHER_NOISE_BUBBLE_RE.test(rawText));
  const bubbleLabel = hideTeacherNoise ? '' : rawText || (!suppressNoiseBubble ? actor.bubbleIcon || '' : '');
  if (bubbleLabel) {
    drawActorSpeechBubble(ctx, foot.x, foot.y - 46 * zoom - walkBob, bubbleLabel, zoom);
  } else if (isTeacher) {
    drawMiniNameTag(ctx, foot.x, foot.y - 46 * zoom - walkBob, actor.name, '#1E4D3B', zoom);
  }
}

/** 渲染角色头部（主场景与捏脸预览复用） */
function drawPortraitHead(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  skin: string,
  hair: string,
  hairStyle: number,
  glasses: boolean,
  flip = 1
): void {
  ctx.save();
  ctx.translate(cx, cy);

  // 后层长发（hairStyle 1/3）
  if (hairStyle === 1 || hairStyle === 3) {
    ctx.fillStyle = hair;
    roundRectPath(ctx, -r * 1.06, -r * 0.2, r * 2.12, r * 1.45, r * 0.5);
    ctx.fill();
  } else if (hairStyle === 4) {
    // 丸子头/发髻
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.arc(0, -r * 1.05, r * 0.44, 0, Math.PI * 2);
    ctx.fill();
  }

  // 脸蛋
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(72, 48, 30, 0.16)';
  ctx.lineWidth = Math.max(0.6, r * 0.08);
  ctx.stroke();

  // 头发造型 0..4
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.arc(0, -r * 0.18, r * 1.04, Math.PI * 0.94, Math.PI * 2.06);
  if (hairStyle === 0) {
    // 清爽短发斜刘海
    ctx.lineTo(r * 0.92, -r * 0.05);
    ctx.quadraticCurveTo(r * 0.15, -r * 0.62, -r * 0.9, -r * 0.1);
  } else if (hairStyle === 2) {
    // 齐刘海学生头
    ctx.lineTo(r * 0.95, -r * 0.18);
    ctx.lineTo(-r * 0.95, -r * 0.18);
  } else {
    // 温柔侧分/波波头
    ctx.lineTo(r * 0.95, -r * 0.12);
    ctx.quadraticCurveTo(-r * 0.1 * flip, -r * 0.52, -r * 0.98, 0.02 * r);
  }
  ctx.closePath();
  ctx.fill();

  // 温柔双眼与微笑
  const eyeX = r * 0.34;
  const eyeY = r * 0.1;
  ctx.fillStyle = '#2B2620';
  ctx.beginPath();
  ctx.arc(-eyeX, eyeY, r * 0.12, 0, Math.PI * 2);
  ctx.arc(eyeX, eyeY, r * 0.12, 0, Math.PI * 2);
  ctx.fill();

  // 腮红
  ctx.fillStyle = 'rgba(235, 130, 128, 0.32)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.52, r * 0.32, r * 0.19, r * 0.12, 0, 0, Math.PI * 2);
  ctx.ellipse(r * 0.52, r * 0.32, r * 0.19, r * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();

  // 微笑嘴巴
  ctx.strokeStyle = '#9D5B4B';
  ctx.lineWidth = Math.max(0.8, r * 0.1);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, r * 0.28, r * 0.24, Math.PI * 0.2, Math.PI * 0.8);
  ctx.stroke();

  // 金丝/黑框眼镜
  if (glasses) {
    ctx.strokeStyle = '#4A3A2E';
    ctx.lineWidth = Math.max(0.9, r * 0.1);
    ctx.beginPath();
    ctx.arc(-eyeX, eyeY, r * 0.25, 0, Math.PI * 2);
    ctx.moveTo(-eyeX + r * 0.25, eyeY);
    ctx.lineTo(eyeX - r * 0.25, eyeY);
    ctx.moveTo(eyeX + r * 0.25, eyeY);
    ctx.arc(eyeX, eyeY, r * 0.25, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

/** 捏脸/创角界面的高清 2.5D 半身像预览 */
export function drawAvatarPreview(
  ctx: CanvasRenderingContext2D,
  appearance: AppearanceConfig,
  width: number,
  height: number
): void {
  ctx.clearRect(0, 0, width, height);

  // 温暖校园水彩背景圆盘
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#FDF6E7');
  bg.addColorStop(1, '#EFE2CA');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const cx = width * 0.5;
  const cy = height * 0.56;
  const scale = Math.min(width, height) / 160;

  // 柔和黑板拱窗背景装饰
  ctx.fillStyle = 'rgba(30, 77, 59, 0.1)';
  ctx.beginPath();
  ctx.arc(cx, cy - 10 * scale, 58 * scale, 0, Math.PI * 2);
  ctx.fill();

  // 地面接触影
  drawContactShadow(ctx, cx, cy + 56 * scale, 34 * scale, 10 * scale, 0.18);

  // 肩部与衣着（outfitStyle 0..4）
  const outCol = appearance.outfitColor || '#1E4D3B';
  ctx.save();
  ctx.translate(cx, cy + 12 * scale);
  ctx.fillStyle = outCol;
  roundRectPath(ctx, -30 * scale, -4 * scale, 60 * scale, 48 * scale, 16 * scale);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 28, 16, 0.18)';
  ctx.lineWidth = 2 * scale;
  ctx.stroke();

  // 内搭翻领/围巾/针织开衫变化
  ctx.fillStyle = '#FFFDF8';
  ctx.beginPath();
  ctx.moveTo(-12 * scale, -4 * scale);
  ctx.lineTo(0, 18 * scale);
  ctx.lineTo(12 * scale, -4 * scale);
  ctx.closePath();
  ctx.fill();

  if (appearance.outfitStyle === 1) {
    // 温暖围巾
    ctx.fillStyle = '#F5C451';
    roundRectPath(ctx, -18 * scale, -6 * scale, 36 * scale, 11 * scale, 5 * scale);
    ctx.fill();
    ctx.fillRect(4 * scale, 2 * scale, 9 * scale, 20 * scale);
  } else if (appearance.outfitStyle === 2) {
    // 小领带
    ctx.fillStyle = '#D64545';
    ctx.beginPath();
    ctx.moveTo(-3 * scale, 2 * scale);
    ctx.lineTo(3 * scale, 2 * scale);
    ctx.lineTo(4.5 * scale, 22 * scale);
    ctx.lineTo(0, 28 * scale);
    ctx.lineTo(-4.5 * scale, 22 * scale);
    ctx.closePath();
    ctx.fill();
  } else if (appearance.outfitStyle === 3) {
    // 西装纽扣与胸牌
    ctx.fillStyle = '#F5C451';
    ctx.fillRect(10 * scale, 10 * scale, 10 * scale, 6 * scale);
  }

  // 怀抱教案书本装饰
  ctx.fillStyle = '#C28A52';
  roundRectPath(ctx, -20 * scale, 22 * scale, 26 * scale, 18 * scale, 3 * scale);
  ctx.fill();
  ctx.fillStyle = '#FFFDF8';
  ctx.fillRect(-16 * scale, 25 * scale, 18 * scale, 12 * scale);
  ctx.restore();

  // 头部肖像
  drawPortraitHead(
    ctx,
    cx,
    cy - 18 * scale,
    30 * scale,
    appearance.skinTone || '#F8D4B7',
    appearance.hairColor || '#2A2320',
    appearance.hairStyle ?? 0,
    Boolean(appearance.glasses)
  );
}

/** 顿悟微光角标：小巧暖金四角星，不抢夺异常干预学生注意力 */
function drawInspiredSpark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  zoom: number,
  phase: number
): void {
  const pulse = 0.88 + 0.14 * Math.sin(phase * 2.6);
  const r = 4.5 * zoom * pulse;
  const floatY = y + Math.sin(phase * 2.2) * 1.1 * zoom;

  ctx.save();
  ctx.translate(x, floatY);

  const glow = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 1.8);
  glow.addColorStop(0, 'rgba(245, 196, 81, 0.42)');
  glow.addColorStop(1, 'rgba(245, 196, 81, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#F5C451';
  ctx.strokeStyle = 'rgba(217, 152, 22, 0.65)';
  ctx.lineWidth = Math.max(0.6, 0.85 * zoom);
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const ox = Math.cos(a) * r;
    const oy = Math.sin(a) * r;
    const ix = Math.cos(a + Math.PI / 4) * r * 0.34;
    const iy = Math.sin(a + Math.PI / 4) * r * 0.34;
    if (i === 0) ctx.moveTo(ox, oy);
    else ctx.lineTo(ox, oy);
    ctx.lineTo(ix, iy);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFFDF5';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** 学生异常状态可点击圆润气泡（仅用于需要玩家干预的 5 类状态） */
function drawStateBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  state: StudentLiveState,
  zoom: number,
  phase: number,
  isHovered = false
): void {
  let glyph = '';
  switch (state) {
    case 'sleepy':
      glyph = '💤';
      break;
    case 'chatting':
      glyph = '💬';
      break;
    case 'phone':
      glyph = '📱';
      break;
    case 'confused':
      glyph = '❓';
      break;
    case 'anxious':
      glyph = '😰';
      break;
    default:
      return;
  }

  const accent = getActionableStateAccent(state);
  const floatY = y + Math.sin(phase * 3.4) * 2.3 * zoom;
  const popScale = (isHovered ? 1.12 : 1.0) * (1 + 0.04 * Math.sin(phase * 3.8));
  const r = 8.8 * zoom * popScale;
  const needsUrgentHalo = state === 'sleepy' || state === 'phone' || state === 'confused';

  ctx.save();
  // 温和呼吸光晕环：强化 sleep/phone/confused 的可点击识别度
  if (needsUrgentHalo) {
    const wave = (phase * 0.85) % 1;
    const haloR = r + wave * 6.5 * zoom;
    ctx.strokeStyle = accent.border;
    ctx.globalAlpha = (1 - wave) * (isHovered ? 0.58 : 0.42);
    ctx.lineWidth = Math.max(1, 1.5 * zoom);
    ctx.beginPath();
    ctx.arc(x, floatY, haloR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // 柔和彩色外环微光
  ctx.strokeStyle = accent.glow;
  ctx.lineWidth = Math.max(1.5, 2.8 * zoom);
  ctx.beginPath();
  ctx.arc(x, floatY, r + 1.2 * zoom, 0, Math.PI * 2);
  ctx.stroke();

  // 主体圆润气泡带轻微投影
  ctx.shadowColor = 'rgba(43, 38, 32, 0.16)';
  ctx.shadowBlur = 4 * zoom;
  ctx.shadowOffsetY = 1.5 * zoom;
  ctx.fillStyle = 'rgba(255, 253, 248, 0.96)';
  ctx.strokeStyle = accent.border;
  ctx.lineWidth = Math.max(1.1, 1.65 * zoom);
  ctx.beginPath();
  ctx.arc(x, floatY, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // 小尾巴
  ctx.fillStyle = 'rgba(255, 253, 248, 0.96)';
  ctx.beginPath();
  ctx.moveTo(x - 2.3 * zoom, floatY + r - 1 * zoom);
  ctx.lineTo(x, floatY + r + 3.2 * zoom);
  ctx.lineTo(x + 2.3 * zoom, floatY + r - 1 * zoom);
  ctx.closePath();
  ctx.fill();

  ctx.font = `${Math.max(8, Math.round(9.6 * zoom * (isHovered ? 1.08 : 1)))}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(glyph, x, floatY + 0.5);
  ctx.restore();
}

function drawMiniBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  color: string,
  zoom: number
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, 5.5 * zoom, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 ${Math.max(7, Math.round(8 * zoom))}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5);
  ctx.restore();
}

function drawActorSpeechBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  zoom: number
): void {
  const short = text.length > 8 ? `${text.slice(0, 7)}…` : text;
  const fs = Math.min(11, Math.max(8, Math.round(9 * zoom)));
  ctx.save();
  ctx.font = `600 ${fs}px "PingFang SC", "Microsoft YaHei", sans-serif`;
  const w = ctx.measureText(short).width + Math.min(10, 9 * zoom);
  const h = fs + Math.min(6, 5 * zoom);
  ctx.shadowColor = 'rgba(43, 38, 32, 0.12)';
  ctx.shadowBlur = 3;
  ctx.shadowOffsetY = 1;
  roundRectPath(ctx, x - w / 2, y - h, w, h, h * 0.48);
  ctx.fillStyle = 'rgba(255, 253, 248, 0.88)';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = '#C28A52';
  ctx.lineWidth = Math.max(0.7, 0.95 * zoom);
  ctx.stroke();

  ctx.fillStyle = '#2B2620';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(short, x, y - h * 0.5 + 0.5);
  ctx.restore();
}

function drawMiniNameTag(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  name: string,
  bgColor: string,
  zoom: number
): void {
  const fs = Math.max(8, Math.round(9 * zoom));
  ctx.save();
  ctx.font = `700 ${fs}px "PingFang SC", "Microsoft YaHei", sans-serif`;
  const w = ctx.measureText(name).width + 10 * zoom;
  const h = fs + 5 * zoom;
  roundRectPath(ctx, x - w / 2, y - h, w, h, h / 2);
  ctx.fillStyle = bgColor;
  ctx.globalAlpha = 0.88;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#FFFDF8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, x, y - h * 0.5 + 0.5);
  ctx.restore();
}
