import { SMART_OBJECTS, getSmartObject } from '../../data';
import type { EmitFn } from '../core/EventBus';
import { chargeObjectCost } from '../systems/EconomySystem';
import type { SceneId, SmartObjectDef, SmartObjectInstance, WorldState } from '../types';
import { getSceneSize, isInsideBounds } from './AStarGrid';

/**
 * 教室学生课桌保留区：rows 0..3 × cols 0..4 映射到 (x: 2..8, y: 3..7)
 * 默认放置家具会主动避开该区域，防止课桌重叠。
 */
function isReservedClassroomDeskZone(scene: SceneId, x: number, y: number, w: number, h: number): boolean {
  if (scene !== 'classroom') return false;
  const rx1 = 2;
  const ry1 = 3;
  const rx2 = 8;
  const ry2 = 7;
  const ox2 = x + w - 1;
  const oy2 = y + h - 1;
  return !(ox2 < rx1 || x > rx2 || oy2 < ry1 || y > ry2);
}

/** 预设美观坐标池（与 12×10 场景视觉布局对齐） */
const PREFERRED_SLOTS: Record<SceneId, ReadonlyArray<{ x: number; y: number; hint?: string }>> = {
  classroom: [
    { x: 4, y: 0, hint: 'board' },
    { x: 5, y: 1, hint: 'podium' },
    { x: 1, y: 0, hint: 'bulletin' },
    { x: 9, y: 0, hint: 'ac' },
    { x: 11, y: 1, hint: 'water' },
    { x: 0, y: 1, hint: 'plant' },
    { x: 0, y: 3, hint: 'bookshelf' },
    { x: 10, y: 3, hint: 'fan' },
    { x: 0, y: 6, hint: 'decor' },
    { x: 10, y: 6, hint: 'decor' },
    { x: 1, y: 8, hint: 'decor' },
    { x: 5, y: 8, hint: 'decor' },
    { x: 9, y: 8, hint: 'decor' },
    { x: 11, y: 8, hint: 'decor' },
  ],
  office: [
    { x: 4, y: 0, hint: 'board' },
    { x: 1, y: 0, hint: 'banner' },
    { x: 8, y: 0, hint: 'window' },
    { x: 2, y: 2, hint: 'desk' },
    { x: 6, y: 2, hint: 'desk' },
    { x: 10, y: 2, hint: 'tea' },
    { x: 0, y: 5, hint: 'printer' },
    { x: 4, y: 5, hint: 'bookshelf' },
    { x: 9, y: 5, hint: 'desk' },
    { x: 1, y: 8, hint: 'plant' },
    { x: 6, y: 8, hint: 'sofa' },
    { x: 10, y: 8, hint: 'water' },
  ],
  courtyard: [
    { x: 5, y: 1, hint: 'flagpole' },
    { x: 2, y: 1, hint: 'board' },
    { x: 9, y: 1, hint: 'principal' },
    { x: 1, y: 4, hint: 'canteen' },
    { x: 5, y: 4, hint: 'bench' },
    { x: 9, y: 4, hint: 'tree' },
    { x: 1, y: 7, hint: 'track' },
    { x: 6, y: 7, hint: 'bench' },
    { x: 10, y: 7, hint: 'plant' },
    { x: 3, y: 8, hint: 'decor' },
  ],
  home: [
    { x: 1, y: 1, hint: 'bed' },
    { x: 6, y: 1, hint: 'desk' },
    { x: 9, y: 1, hint: 'bookshelf' },
    { x: 1, y: 4, hint: 'sofa' },
    { x: 5, y: 4, hint: 'nebulizer' },
    { x: 9, y: 4, hint: 'kitchen' },
    { x: 2, y: 7, hint: 'mat' },
    { x: 6, y: 7, hint: 'plant' },
    { x: 10, y: 7, hint: 'piano' },
    { x: 4, y: 1, hint: 'lamp' },
    { x: 8, y: 8, hint: 'decor' },
  ],
};

function matchesHint(def: SmartObjectDef, hint?: string): boolean {
  if (!hint) return false;
  const hay = `${def.id} ${def.spriteType} ${def.name}`.toLowerCase();
  switch (hint) {
    case 'board':
      return hay.includes('board') || hay.includes('黑板') || hay.includes('白板') || hay.includes('公告');
    case 'podium':
      return hay.includes('podium') || hay.includes('讲台');
    case 'bulletin':
      return hay.includes('bulletin') || hay.includes('荣誉') || hay.includes('板报') || hay.includes('锦旗');
    case 'ac':
      return hay.includes('ac') || hay.includes('air') || hay.includes('空调');
    case 'water':
      return hay.includes('water') || hay.includes('饮水');
    case 'plant':
      return hay.includes('plant') || hay.includes('绿植') || hay.includes('盆栽') || hay.includes('龟背竹');
    case 'bookshelf':
      return hay.includes('book') || hay.includes('书架') || hay.includes('书柜');
    case 'fan':
      return hay.includes('fan') || hay.includes('风扇');
    case 'banner':
      return hay.includes('banner') || hay.includes('锦旗') || hay.includes('荣誉');
    case 'desk':
      return hay.includes('desk') || hay.includes('办公桌') || hay.includes('书桌');
    case 'tea':
      return hay.includes('tea') || hay.includes('茶');
    case 'printer':
      return hay.includes('printer') || hay.includes('打印');
    case 'sofa':
      return hay.includes('sofa') || hay.includes('沙发');
    case 'flagpole':
      return hay.includes('flag') || hay.includes('旗');
    case 'principal':
      return hay.includes('principal') || hay.includes('校长');
    case 'canteen':
      return hay.includes('canteen') || hay.includes('食堂');
    case 'bench':
      return hay.includes('bench') || hay.includes('长椅');
    case 'track':
      return hay.includes('track') || hay.includes('跑道');
    case 'bed':
      return hay.includes('bed') || hay.includes('床');
    case 'kitchen':
      return hay.includes('kitchen') || hay.includes('厨') || hay.includes('灶');
    case 'nebulizer':
      return hay.includes('nebulizer') || hay.includes('雾化') || hay.includes('润喉');
    case 'mat':
      return hay.includes('mat') || hay.includes('yoga') || hay.includes('瑜伽') || hay.includes('锻炼');
    case 'piano':
      return hay.includes('piano') || hay.includes('钢琴');
    default:
      return false;
  }
}

function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
): boolean {
  return !(ax + aw <= bx || bx + bw <= ax || ay + ah <= by || by + bh <= ay);
}

export function canPlaceObject(
  objects: readonly SmartObjectInstance[],
  def: SmartObjectDef,
  scene: SceneId,
  tileX: number,
  tileY: number,
  ignoreGuid?: string,
): { valid: boolean; reason?: string } {
  if (def.scene !== scene) {
    return { valid: false, reason: '该物品属于其他场景' };
  }
  const { width, height } = getSceneSize(scene);
  const tx = Math.floor(tileX);
  const ty = Math.floor(tileY);
  const w = Math.max(1, def.widthTiles);
  const h = Math.max(1, def.heightTiles);

  if (!isInsideBounds(tx, ty, width, height) || !isInsideBounds(tx + w - 1, ty + h - 1, width, height)) {
    return { valid: false, reason: '超出房间边界' };
  }

  if (def.spriteType !== 'rug' && isReservedClassroomDeskZone(scene, tx, ty, w, h)) {
    return { valid: false, reason: '不能阻挡学生课桌区' };
  }

  for (const existing of objects) {
    if (existing.scene !== scene || existing.guid === ignoreGuid) continue;
    const exDef = getSmartObject(existing.defId);
    const ew = exDef ? Math.max(1, exDef.widthTiles) : 1;
    const eh = exDef ? Math.max(1, exDef.heightTiles) : 1;
    if (rectsOverlap(tx, ty, w, h, existing.tileX, existing.tileY, ew, eh)) {
      return { valid: false, reason: `与「${exDef?.name ?? '已有物件'}」重叠` };
    }
  }

  return { valid: true };
}

/**
 * 基于 SMART_OBJECTS 中所有 defaultPlaced 物件自动生成无重叠初始场景布局。
 */
export function buildDefaultSmartObjects(): SmartObjectInstance[] {
  const placed: SmartObjectInstance[] = [];
  const scenes: readonly SceneId[] = ['classroom', 'office', 'courtyard', 'home'];
  let seq = 1;

  for (const scene of scenes) {
    const defaults = SMART_OBJECTS.filter((o) => o.scene === scene && o.defaultPlaced);
    const slots = PREFERRED_SLOTS[scene];
    const usedSlots = new Set<number>();
    const { width, height } = getSceneSize(scene);

    const tryPlace = (def: SmartObjectDef, x: number, y: number): boolean => {
      if (!canPlaceObject(placed, def, scene, x, y).valid) return false;
      placed.push({
        guid: `obj_${scene}_${seq++}`,
        defId: def.id,
        scene,
        tileX: x,
        tileY: y,
        rotation: 0,
        occupiedByGuid: null,
        condition: 100,
      });
      return true;
    };

    // 第一轮：按语义提示优先放入最佳位置
    const remaining: SmartObjectDef[] = [];
    for (const def of defaults) {
      let ok = false;
      for (let i = 0; i < slots.length; i++) {
        if (usedSlots.has(i)) continue;
        const slot = slots[i];
        if (!slot || !matchesHint(def, slot.hint)) continue;
        if (tryPlace(def, slot.x, slot.y)) {
          usedSlots.add(i);
          ok = true;
          break;
        }
      }
      if (!ok) remaining.push(def);
    }

    // 第二轮：使用未占用预设格
    const fallbackList: SmartObjectDef[] = [];
    for (const def of remaining) {
      let ok = false;
      for (let i = 0; i < slots.length; i++) {
        if (usedSlots.has(i)) continue;
        const slot = slots[i];
        if (!slot) continue;
        if (tryPlace(def, slot.x, slot.y)) {
          usedSlots.add(i);
          ok = true;
          break;
        }
      }
      if (!ok) fallbackList.push(def);
    }

    // 第三轮：全图扫描安全空位（避开课桌区与边缘墙）
    for (const def of fallbackList) {
      let ok = false;
      for (let y = 0; y < height && !ok; y++) {
        for (let x = 0; x < width && !ok; x++) {
          if (tryPlace(def, x, y)) {
            ok = true;
          }
        }
      }
    }
  }

  return placed;
}

export function placeSmartObject(
  state: WorldState,
  defId: string,
  scene: SceneId,
  tileX: number,
  tileY: number,
  emit: EmitFn,
): boolean {
  const def = getSmartObject(defId);
  if (!def || !def.placeable) {
    emit({ type: 'TOAST', text: '该物件不可布置。', tone: 'warning' });
    return false;
  }

  if (def.minReputation !== undefined && state.player.reputation < def.minReputation) {
    emit({ type: 'TOAST', text: `需要声望达到 ${def.minReputation} 才能解锁「${def.name}」。`, tone: 'warning' });
    return false;
  }

  const check = canPlaceObject(state.objects, def, scene, tileX, tileY);
  if (!check.valid) {
    emit({ type: 'TOAST', text: check.reason ?? '此处无法放置。', tone: 'warning' });
    return false;
  }

  if (!chargeObjectCost(state, def, emit)) {
    return false;
  }

  const guid = `obj_${scene}_${Date.now().toString(36)}_${state.objects.length + 1}`;
  state.objects.push({
    guid,
    defId: def.id,
    scene,
    tileX: Math.floor(tileX),
    tileY: Math.floor(tileY),
    rotation: 0,
    occupiedByGuid: null,
    condition: 100,
  });

  emit({ type: 'SFX', sfx: 'coin' });
  emit({
    type: 'FLOATING_TEXT',
    scene,
    tileX: Math.floor(tileX),
    tileY: Math.floor(tileY),
    text: `+${def.roomScore} 空间评级`,
    color: '#2F855A',
  });
  emit({ type: 'TOAST', text: `已布置「${def.name}」！`, tone: 'success' });
  return true;
}

export function moveSmartObject(
  state: WorldState,
  objectGuid: string,
  tileX: number,
  tileY: number,
  emit: EmitFn,
): boolean {
  const inst = state.objects.find((o) => o.guid === objectGuid);
  if (!inst) return false;
  const def = getSmartObject(inst.defId);
  if (!def) return false;

  const check = canPlaceObject(state.objects, def, inst.scene, tileX, tileY, inst.guid);
  if (!check.valid) {
    emit({ type: 'TOAST', text: check.reason ?? '无法移动到此处。', tone: 'warning' });
    return false;
  }

  inst.tileX = Math.floor(tileX);
  inst.tileY = Math.floor(tileY);
  emit({ type: 'SFX', sfx: 'click' });
  return true;
}

export function removeSmartObject(
  state: WorldState,
  objectGuid: string,
  emit: EmitFn,
): boolean {
  const idx = state.objects.findIndex((o) => o.guid === objectGuid);
  if (idx < 0) return false;
  const inst = state.objects[idx] as SmartObjectInstance;
  const def = getSmartObject(inst.defId);
  if (def && def.defaultPlaced && (def.spriteType.includes('blackboard') || def.spriteType === 'podium')) {
    emit({ type: 'TOAST', text: '核心教学设施不可拆除。', tone: 'warning' });
    return false;
  }

  state.objects.splice(idx, 1);
  if (def && def.cost > 0) {
    const refund = Math.round(def.cost * 0.5);
    if (def.costSource === 'personal') {
      state.player.money += refund;
    } else if (def.costSource === 'class_fund') {
      state.career.classFund += refund;
    } else if (state.principal) {
      state.principal.schoolBudget += refund;
    }
    emit({ type: 'TOAST', text: `已移除「${def.name}」，折价回收 ¥${refund}。`, tone: 'info' });
  } else {
    emit({ type: 'TOAST', text: `已移除「${def?.name ?? '物品'}」。`, tone: 'info' });
  }
  emit({ type: 'SFX', sfx: 'click' });
  return true;
}

export function getPlaceableDefsForScene(scene: SceneId): SmartObjectDef[] {
  return SMART_OBJECTS.filter((o) => o.scene === scene && o.placeable);
}
