import { getSmartObject } from '../../data';
import type { SceneId, SmartObjectInstance } from '../types';

export interface GridPoint {
  x: number;
  y: number;
}

export const SCENE_DIMENSIONS: Record<SceneId, { width: number; height: number }> = {
  classroom: { width: 12, height: 10 },
  office: { width: 12, height: 10 },
  courtyard: { width: 12, height: 10 },
  home: { width: 12, height: 10 },
};

export function getSceneSize(scene: SceneId): { width: number; height: number } {
  return SCENE_DIMENSIONS[scene] ?? { width: 12, height: 10 };
}

export function isInsideBounds(x: number, y: number, width: number, height: number): boolean {
  return x >= 0 && y >= 0 && x < width && y < height;
}

/**
 * 构建场景可行走布尔矩阵：true 表示可行走，false 表示障碍。
 * 墙边 (y=0) 留给黑板、窗户等壁挂件，默认尽量保护墙面空间。
 */
export function buildWalkableGrid(
  scene: SceneId,
  objects: readonly SmartObjectInstance[],
  extraBlocked?: readonly GridPoint[],
): boolean[][] {
  const { width, height } = getSceneSize(scene);
  const grid: boolean[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => true),
  );

  for (const obj of objects) {
    if (obj.scene !== scene) continue;
    const def = getSmartObject(obj.defId);
    const w = def ? Math.max(1, def.widthTiles) : 1;
    const h = def ? Math.max(1, def.heightTiles) : 1;
    // 地毯、跑道线条、挂画类地面/墙面装饰不阻挡行走
    if (def && (def.spriteType === 'rug' || def.spriteType === 'running_track' || def.spriteType === 'window_blind')) {
      continue;
    }
    const baseX = Math.floor(obj.tileX);
    const baseY = Math.floor(obj.tileY);
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const gx = baseX + dx;
        const gy = baseY + dy;
        if (isInsideBounds(gx, gy, width, height)) {
          const row = grid[gy];
          if (row) row[gx] = false;
        }
      }
    }
  }

  if (extraBlocked) {
    for (const pt of extraBlocked) {
      const gx = Math.floor(pt.x);
      const gy = Math.floor(pt.y);
      if (isInsideBounds(gx, gy, width, height)) {
        const row = grid[gy];
        if (row) row[gx] = false;
      }
    }
  }

  return grid;
}

export function findNearestWalkable(
  grid: readonly (readonly boolean[])[],
  width: number,
  height: number,
  targetX: number,
  targetY: number,
): GridPoint {
  const sx = Math.max(0, Math.min(width - 1, Math.round(targetX)));
  const sy = Math.max(0, Math.min(height - 1, Math.round(targetY)));
  if (grid[sy]?.[sx]) {
    return { x: sx, y: sy };
  }

  const visited = new Set<string>();
  const queue: GridPoint[] = [{ x: sx, y: sy }];
  visited.add(`${sx},${sy}`);
  const dirs: readonly GridPoint[] = [
    { x: 0, y: 1 },
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: -1 },
  ];

  while (queue.length > 0) {
    const cur = queue.shift() as GridPoint;
    for (const d of dirs) {
      const nx = cur.x + d.x;
      const ny = cur.y + d.y;
      if (!isInsideBounds(nx, ny, width, height)) continue;
      const key = `${nx},${ny}`;
      if (visited.has(key)) continue;
      if (grid[ny]?.[nx]) {
        return { x: nx, y: ny };
      }
      visited.add(key);
      queue.push({ x: nx, y: ny });
    }
  }

  return { x: sx, y: sy };
}

/**
 * 2D 网格 A* 寻路（4 邻域曼哈顿启发，避免等距视角穿模桌角）。
 * 若目标格被家具占据，自动寻路至最近的相邻可行走格。
 */
export function findPath(
  scene: SceneId,
  startX: number,
  startY: number,
  goalX: number,
  goalY: number,
  objects: readonly SmartObjectInstance[],
  extraBlocked?: readonly GridPoint[],
): GridPoint[] {
  const { width, height } = getSceneSize(scene);
  const grid = buildWalkableGrid(scene, objects, extraBlocked);

  const sX = Math.max(0, Math.min(width - 1, Math.round(startX)));
  const sY = Math.max(0, Math.min(height - 1, Math.round(startY)));
  const goal = findNearestWalkable(grid, width, height, goalX, goalY);

  if (sX === goal.x && sY === goal.y) {
    return [];
  }

  // 保证起点可用（即使当前站在物件旁或边缘）
  const startRow = grid[sY];
  if (startRow) startRow[sX] = true;

  const keyOf = (x: number, y: number): number => y * width + x;
  const startKey = keyOf(sX, sY);
  const goalKey = keyOf(goal.x, goal.y);

  const openList: number[] = [startKey];
  const openSet = new Set<number>([startKey]);
  const closedSet = new Set<number>();
  const cameFrom = new Map<number, number>();
  const gScore = new Map<number, number>([[startKey, 0]]);
  const fScore = new Map<number, number>([
    [startKey, Math.abs(goal.x - sX) + Math.abs(goal.y - sY)],
  ]);

  const dirs: readonly GridPoint[] = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
  ];

  let guard = 0;
  while (openList.length > 0 && guard < width * height * 4) {
    guard++;
    // 选取 fScore 最小节点
    let bestIdx = 0;
    let bestF = fScore.get(openList[0] as number) ?? Infinity;
    for (let i = 1; i < openList.length; i++) {
      const candidate = openList[i] as number;
      const cf = fScore.get(candidate) ?? Infinity;
      if (cf < bestF) {
        bestF = cf;
        bestIdx = i;
      }
    }

    const current = openList.splice(bestIdx, 1)[0] as number;
    openSet.delete(current);

    if (current === goalKey) {
      const path: GridPoint[] = [];
      let cur: number | undefined = current;
      while (cur !== undefined && cur !== startKey) {
        const py = Math.floor(cur / width);
        const px = cur % width;
        path.push({ x: px, y: py });
        cur = cameFrom.get(cur);
      }
      path.reverse();
      return path;
    }

    closedSet.add(current);
    const cx = current % width;
    const cy = Math.floor(current / width);
    const curG = gScore.get(current) ?? Infinity;

    for (const d of dirs) {
      const nx = cx + d.x;
      const ny = cy + d.y;
      if (!isInsideBounds(nx, ny, width, height)) continue;
      if (!grid[ny]?.[nx]) continue;
      const nKey = keyOf(nx, ny);
      if (closedSet.has(nKey)) continue;

      const tentativeG = curG + 1;
      if (tentativeG < (gScore.get(nKey) ?? Infinity)) {
        cameFrom.set(nKey, current);
        gScore.set(nKey, tentativeG);
        fScore.set(nKey, tentativeG + Math.abs(goal.x - nx) + Math.abs(goal.y - ny));
        if (!openSet.has(nKey)) {
          openList.push(nKey);
          openSet.add(nKey);
        }
      }
    }
  }

  // 安全降级：不可达时返回单步目标点，避免 AI 死锁
  return [{ x: goal.x, y: goal.y }];
}
