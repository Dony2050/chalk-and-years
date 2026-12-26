// ============================================================================
// 存档持久化模块：IndexedDB (chalk-and-years-db) + localStorage 自动降级
// ============================================================================

import type { LegacyMeta, OriginId, SaveSlotMeta, SaveSnapshotV1 } from '../engine/types';

const DB_NAME = 'chalk-and-years-db';
const DB_VERSION = 1;
const STORE_SAVES = 'saves';
const STORE_META = 'meta';
const LEGACY_KEY = 'legacy_meta';

const LS_SAVES_KEY = 'chalk-and-years-saves-v1';
const LS_META_KEY = 'chalk-and-years-legacy-v1';

interface StoredSaveRecord {
  slotId: string;
  meta: SaveSlotMeta;
  snapshot: SaveSnapshotV1;
}

interface StoredMetaRecord {
  key: string;
  value: LegacyMeta;
}

const DEFAULT_ORIGINS: OriginId[] = [
  'public_normal_uni',
  'regular_normal',
  'elite_non_normal',
  'rural_special',
];

const TITLE_LABELS: Record<string, string> = {
  level3: '三级教师',
  level2: '二级教师',
  level1: '一级教师',
  senior: '高级教师',
  master: '正高级教师',
};

export function createDefaultLegacyMeta(): LegacyMeta {
  return {
    totalPoints: 0,
    runsCompleted: 0,
    unlockedOrigins: [...DEFAULT_ORIGINS],
    unlockedEndingIds: [],
    heirloomsOwned: [],
    bestReputation: 0,
    totalStudentsTaughtAllRuns: 0,
  };
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    let settled = false;
    const finish = (db: IDBDatabase | null) => {
      if (settled) return;
      settled = true;
      resolve(db);
    };

    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      const timer = setTimeout(() => finish(null), 1800);

      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_SAVES)) {
          db.createObjectStore(STORE_SAVES, { keyPath: 'slotId' });
        }
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => {
        clearTimeout(timer);
        finish(req.result);
      };
      req.onerror = () => {
        clearTimeout(timer);
        finish(null);
      };
      req.onblocked = () => {
        clearTimeout(timer);
        finish(null);
      };
    } catch {
      finish(null);
    }
  });

  return dbPromise;
}

function readLsSaves(): Record<string, StoredSaveRecord> {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(LS_SAVES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return typeof parsed === 'object' && parsed !== null
      ? (parsed as Record<string, StoredSaveRecord>)
      : {};
  } catch {
    return {};
  }
}

function writeLsSaves(map: Record<string, StoredSaveRecord>): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(LS_SAVES_KEY, JSON.stringify(map));
  } catch {
    // 忽略配额限制或受限环境异常
  }
}

function buildSlotMeta(
  slotId: string,
  slotName: string,
  snapshot: SaveSnapshotV1,
  isAuto?: boolean
): SaveSlotMeta {
  const s = snapshot.state;
  return {
    slotId,
    slotName: slotName || snapshot.slotName || '未命名存档',
    savedAt: snapshot.savedAt || new Date().toISOString(),
    playerName: s.player.name,
    year: s.clock.year,
    age: s.player.age,
    schoolName: s.career.schoolName,
    titleLabel: TITLE_LABELS[s.career.titleRank] ?? s.career.roleTitle,
    mode: s.meta.mode,
    money: Math.round(s.player.money),
    reputation: Math.round(s.player.reputation),
    isAuto: isAuto ?? slotId === 'auto',
  };
}

function normalizeLegacyMeta(raw: unknown): LegacyMeta {
  const base = createDefaultLegacyMeta();
  if (typeof raw !== 'object' || raw === null) return base;
  const r = raw as Partial<LegacyMeta>;
  const origins = Array.isArray(r.unlockedOrigins)
    ? Array.from(new Set([...DEFAULT_ORIGINS, ...r.unlockedOrigins]))
    : base.unlockedOrigins;
  return {
    totalPoints: typeof r.totalPoints === 'number' && Number.isFinite(r.totalPoints) ? r.totalPoints : 0,
    runsCompleted: typeof r.runsCompleted === 'number' && Number.isFinite(r.runsCompleted) ? r.runsCompleted : 0,
    unlockedOrigins: origins,
    unlockedEndingIds: Array.isArray(r.unlockedEndingIds) ? Array.from(new Set(r.unlockedEndingIds)) : [],
    heirloomsOwned: Array.isArray(r.heirloomsOwned) ? Array.from(new Set(r.heirloomsOwned)) : [],
    bestReputation: typeof r.bestReputation === 'number' && Number.isFinite(r.bestReputation) ? r.bestReputation : 0,
    totalStudentsTaughtAllRuns:
      typeof r.totalStudentsTaughtAllRuns === 'number' && Number.isFinite(r.totalStudentsTaughtAllRuns)
        ? r.totalStudentsTaughtAllRuns
        : 0,
  };
}

/** 列出所有存档槽位元数据（按保存时间倒序） */
export async function listSaveSlots(): Promise<SaveSlotMeta[]> {
  const db = await openDb();
  if (db) {
    try {
      const records = await new Promise<StoredSaveRecord[]>((resolve, reject) => {
        const tx = db.transaction(STORE_SAVES, 'readonly');
        const store = tx.objectStore(STORE_SAVES);
        const req = store.getAll();
        req.onsuccess = () => resolve((req.result as StoredSaveRecord[]) ?? []);
        req.onerror = () => reject(req.error);
      });
      return records
        .map((r) => r.meta)
        .sort((a, b) => (b.savedAt || '').localeCompare(a.savedAt || ''));
    } catch {
      // 回退到 localStorage
    }
  }
  const map = readLsSaves();
  return Object.values(map)
    .map((r) => r.meta)
    .sort((a, b) => (b.savedAt || '').localeCompare(a.savedAt || ''));
}

/** 保存游戏进度到指定槽位 */
export async function saveGame(
  slotId: string,
  slotName: string,
  snapshot: SaveSnapshotV1,
  isAuto?: boolean
): Promise<void> {
  const normalizedSnapshot: SaveSnapshotV1 = {
    schemaVersion: 1,
    savedAt: snapshot.savedAt || new Date().toISOString(),
    slotName: slotName || snapshot.slotName,
    rngState: snapshot.rngState,
    state: snapshot.state,
  };
  const record: StoredSaveRecord = {
    slotId,
    meta: buildSlotMeta(slotId, slotName, normalizedSnapshot, isAuto),
    snapshot: normalizedSnapshot,
  };

  const db = await openDb();
  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_SAVES, 'readwrite');
        tx.objectStore(STORE_SAVES).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      return;
    } catch {
      // 回退到 localStorage
    }
  }
  const map = readLsSaves();
  map[slotId] = record;
  writeLsSaves(map);
}

/** 读取指定槽位存档快照 */
export async function loadGame(slotId: string): Promise<SaveSnapshotV1 | null> {
  const db = await openDb();
  if (db) {
    try {
      const rec = await new Promise<StoredSaveRecord | undefined>((resolve, reject) => {
        const tx = db.transaction(STORE_SAVES, 'readonly');
        const req = tx.objectStore(STORE_SAVES).get(slotId);
        req.onsuccess = () => resolve(req.result as StoredSaveRecord | undefined);
        req.onerror = () => reject(req.error);
      });
      if (rec?.snapshot) {
        return rec.snapshot;
      }
      return null;
    } catch {
      // 回退到 localStorage
    }
  }
  const map = readLsSaves();
  return map[slotId]?.snapshot ?? null;
}

/** 删除指定槽位存档 */
export async function deleteSave(slotId: string): Promise<void> {
  const db = await openDb();
  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_SAVES, 'readwrite');
        tx.objectStore(STORE_SAVES).delete(slotId);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      return;
    } catch {
      // 回退到 localStorage
    }
  }
  const map = readLsSaves();
  delete map[slotId];
  writeLsSaves(map);
}

/** 导出存档为可读 JSON 字符串 */
export function exportSnapshotJson(snapshot: SaveSnapshotV1): string {
  const payload: SaveSnapshotV1 = {
    schemaVersion: 1,
    savedAt: snapshot.savedAt || new Date().toISOString(),
    slotName: snapshot.slotName || '师途存档',
    rngState: snapshot.rngState,
    state: snapshot.state,
  };
  return JSON.stringify(payload, null, 2);
}

/** 解析并校验导入的存档 JSON 字符串 */
export function importSnapshotJson(raw: string): SaveSnapshotV1 {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('存档文件不是有效的 JSON 格式');
  }

  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('存档内容结构无效');
  }

  const obj = parsed as Partial<SaveSnapshotV1>;
  if (obj.schemaVersion !== 1) {
    throw new Error(`不支持的存档版本：${String(obj.schemaVersion)}`);
  }

  if (
    typeof obj.state !== 'object' ||
    obj.state === null ||
    !obj.state.meta ||
    !obj.state.clock ||
    !obj.state.player ||
    !obj.state.career ||
    !obj.state.cohort
  ) {
    throw new Error('存档缺少必要的生涯状态字段，无法加载');
  }

  return {
    schemaVersion: 1,
    savedAt: typeof obj.savedAt === 'string' ? obj.savedAt : new Date().toISOString(),
    slotName: typeof obj.slotName === 'string' ? obj.slotName : '导入存档',
    rngState: typeof obj.rngState === 'number' && Number.isFinite(obj.rngState) ? obj.rngState : 123456,
    state: obj.state,
  };
}

/** 读取跨周目传承数据 */
export async function loadLegacyMeta(): Promise<LegacyMeta> {
  const db = await openDb();
  if (db) {
    try {
      const rec = await new Promise<StoredMetaRecord | undefined>((resolve, reject) => {
        const tx = db.transaction(STORE_META, 'readonly');
        const req = tx.objectStore(STORE_META).get(LEGACY_KEY);
        req.onsuccess = () => resolve(req.result as StoredMetaRecord | undefined);
        req.onerror = () => reject(req.error);
      });
      if (rec?.value) return normalizeLegacyMeta(rec.value);
    } catch {
      // 回退到 localStorage
    }
  }
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(LS_META_KEY);
      if (raw) return normalizeLegacyMeta(JSON.parse(raw));
    }
  } catch {
    // 忽略读取异常
  }
  return createDefaultLegacyMeta();
}

/** 保存跨周目传承数据 */
export async function saveLegacyMeta(meta: LegacyMeta): Promise<void> {
  const normalized = normalizeLegacyMeta(meta);
  const db = await openDb();
  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_META, 'readwrite');
        const rec: StoredMetaRecord = { key: LEGACY_KEY, value: normalized };
        tx.objectStore(STORE_META).put(rec);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      return;
    } catch {
      // 回退到 localStorage
    }
  }
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LS_META_KEY, JSON.stringify(normalized));
    }
  } catch {
    // 忽略写入异常
  }
}
