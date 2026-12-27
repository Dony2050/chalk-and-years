import { create } from 'zustand';
import {
  SimulationEngine,
  updateLegacyMeta,
  type EngineCommand,
  type EngineEvent,
  type GameMode,
  type LegacyMeta,
  type NewGameConfig,
  type SaveSlotMeta,
  type SceneId,
  type SmartObjectDef,
  type WorldState,
} from '@/engine';
import { soundEngine } from '@/audio/SoundEngine';
import {
  createDefaultLegacyMeta,
  deleteSave,
  exportSnapshotJson,
  importSnapshotJson,
  listSaveSlots,
  loadGame,
  loadLegacyMeta,
  saveGame,
  saveLegacyMeta,
} from '@/persistence/SaveStorage';

export type AppScreen = 'title' | 'creator' | 'playing';
export type DrawerTab =
  | 'schedule'
  | 'class'
  | 'wechat'
  | 'career'
  | 'principal'
  | 'finance'
  | 'alumni';
export type ModalKind = 'save' | 'settings' | 'playbook' | null;

export interface ToastItem {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'warning' | 'danger';
}

export interface AudioPrefs {
  bgmVolume: number;
  sfxVolume: number;
  muted: boolean;
}

const AUTO_MANAGE_KEY = 'chalk-and-years-automanage-v1';

// 引擎实例与事件转发保持在响应式状态之外，确保 Canvas2D 60FPS 零拷贝直读
let engineInstance: SimulationEngine | null = null;
let engineUnsubState: (() => void) | null = null;
let engineUnsubEvent: (() => void) | null = null;
let toastSeq = 1;
let lastAutoSaveCycle = -1;
let lastProjectedAt = 0;
let rafTickId: number | null = null;
let lastFrameTs = 0;
let pendingProjectTimer: ReturnType<typeof setTimeout> | null = null;

const externalEventListeners = new Set<(event: EngineEvent) => void>();

export function getEngine(): SimulationEngine | null {
  return engineInstance;
}

export function subscribeEngineEvent(listener: (event: EngineEvent) => void): () => void {
  externalEventListeners.add(listener);
  return () => {
    externalEventListeners.delete(listener);
  };
}

function loadAutoManagePref(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(AUTO_MANAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function saveAutoManagePref(val: boolean): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(AUTO_MANAGE_KEY, val ? '1' : '0');
  } catch {
    // 忽略存储限制
  }
}

function shallowCloneWorld(state: WorldState): WorldState {
  // 创建新顶层引用以便 Zustand/React 可靠触发刷新，同时保持子结构高效
  return {
    ...state,
    meta: { ...state.meta },
    clock: { ...state.clock },
    player: {
      ...state.player,
      motives: { ...state.player.motives },
      skills: { ...state.player.skills },
      moodlets: [...state.player.moodlets],
    },
    career: {
      ...state.career,
      policyModifiers: { ...state.career.policyModifiers },
    },
    principal: state.principal ? { ...state.principal } : null,
    cohort: {
      ...state.cohort,
      students: [...state.cohort.students],
    },
    alumni: [...state.alumni],
    deck: {
      owned: [...state.deck.owned],
      loadout: [...state.deck.loadout],
    },
    schedule: {
      ...state.schedule,
      allocations: { ...state.schedule.allocations },
      lastAllocations: state.schedule.lastAllocations
        ? { ...state.schedule.lastAllocations }
        : undefined,
    },
    liveClass: {
      ...state.liveClass,
      activeSkillCooldowns: { ...state.liveClass.activeSkillCooldowns },
      liveLogs: state.liveClass.liveLogs ? [...state.liveClass.liveLogs] : undefined,
      executedActivityIds: state.liveClass.executedActivityIds
        ? [...state.liveClass.executedActivityIds]
        : undefined,
    },
    wechatThreads: [...state.wechatThreads],
    npcs: [...state.npcs],
    objects: [...state.objects],
    lifeLog: [...state.lifeLog],
    timeline: [...state.timeline],
    stats: {
      ...state.stats,
      roomRatings: { ...state.stats.roomRatings },
    },
    activeDuel: state.activeDuel
      ? {
          ...state.activeDuel,
          hand: [...state.activeDuel.hand],
          drawPile: [...state.activeDuel.drawPile],
          discardPile: [...state.activeDuel.discardPile],
          log: [...state.activeDuel.log],
        }
      : null,
  };
}

function startSimTicker(): void {
  if (rafTickId !== null || typeof requestAnimationFrame === 'undefined') return;
  lastFrameTs = performance.now();

  const step = (ts: number) => {
    const dt = Math.min(0.1, Math.max(0, (ts - lastFrameTs) / 1000));
    lastFrameTs = ts;

    const eng = engineInstance;
    const store = useGameStore.getState();
    if (eng && store.screen === 'playing') {
      const s = eng.getState();
      if (s.clock.phase !== 'ending') {
        eng.tick(dt);
        // ~6Hz 节流投影 UI 状态，保证 60FPS Canvas 不被 React 重绘阻塞
        if (s.clock.phase === 'live_campus' && ts - lastProjectedAt >= 165) {
          lastProjectedAt = ts;
          useGameStore.setState({ world: shallowCloneWorld(s) });
        }
      }
    }

    rafTickId = requestAnimationFrame(step);
  };

  rafTickId = requestAnimationFrame(step);
}

function detachEngine(): void {
  engineUnsubState?.();
  engineUnsubEvent?.();
  engineUnsubState = null;
  engineUnsubEvent = null;
  if (pendingProjectTimer !== null) {
    clearTimeout(pendingProjectTimer);
    pendingProjectTimer = null;
  }
}

function attachEngine(eng: SimulationEngine): void {
  detachEngine();
  engineInstance = eng;
  lastAutoSaveCycle = eng.getState().clock.totalCycles;
  let lastProjectedPhase = eng.getState().clock.phase;

  const projectNow = () => {
    lastProjectedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const s = eng.getState();
    const phaseChanged = s.clock.phase !== lastProjectedPhase;
    lastProjectedPhase = s.clock.phase;
    if (phaseChanged && (s.clock.phase === 'live_campus' || s.clock.phase === 'summary')) {
      useGameStore.setState({ world: shallowCloneWorld(s), activeTab: 'schedule' });
    } else {
      useGameStore.setState({ world: shallowCloneWorld(s) });
    }
  };

  const scheduleProject = () => {
    if (pendingProjectTimer !== null) return;
    pendingProjectTimer = setTimeout(() => {
      pendingProjectTimer = null;
      projectNow();
    }, 32);
  };

  const autoSaveQuietly = async (reason: string) => {
    if (!engineInstance) return;
    try {
      const snap = engineInstance.toSnapshot(reason);
      await saveGame('auto', '自动存档', snap, true);
      const slots = await listSaveSlots();
      useGameStore.setState({ saveSlots: slots });
    } catch {
      // 忽略自动存档写入异常，不阻塞主流程
    }
  };

  engineUnsubState = eng.subscribe(() => {
    const s = eng.getState();
    const reason = eng.getLastReason();

    // 关键状态立刻刷新，其余轻微变动短节流
    if (
      reason.startsWith('cmd:') ||
      reason === 'live_cycle_complete' ||
      reason === 'ending_reached' ||
      reason === 'new_game' ||
      reason === 'load_snapshot'
    ) {
      projectNow();
    } else {
      scheduleProject();
    }

    // 周期切换或结算时自动保存
    if (
      (s.clock.totalCycles !== lastAutoSaveCycle && s.clock.phase === 'planning') ||
      reason === 'live_cycle_complete' ||
      reason === 'ending_reached'
    ) {
      lastAutoSaveCycle = s.clock.totalCycles;
      void autoSaveQuietly('自动存档');
    }
  });

  engineUnsubEvent = eng.onEvent((event: EngineEvent) => {
    for (const listener of externalEventListeners) {
      listener(event);
    }

    switch (event.type) {
      case 'SFX':
        soundEngine.play(event.sfx);
        break;
      case 'SCENE_CHANGED':
        soundEngine.setScene(event.scene);
        break;
      case 'TOAST':
        useGameStore.getState().pushToast(event.text, event.tone);
        break;
      case 'WECHAT_RECEIVED':
        if (useGameStore.getState().activeTab !== 'wechat') {
          useGameStore.getState().pushToast('收到新的微信消息，请留意右侧「微信」标签', 'info');
        }
        projectNow();
        break;
      case 'STORYLET_OPENED':
      case 'DUEL_OPENED':
      case 'EXAM_READY':
        projectNow();
        break;
      case 'ENDING_REACHED': {
        const curMeta = useGameStore.getState().legacyMeta;
        const nextMeta = updateLegacyMeta(curMeta, event.ending);
        useGameStore.setState({ legacyMeta: nextMeta, endingDismissed: false });
        void saveLegacyMeta(nextMeta);
        void autoSaveQuietly('结局存档');
        projectNow();
        break;
      }
      default:
        break;
    }
  });

  startSimTicker();
  projectNow();
}

export interface GameStoreState {
  screen: AppScreen;
  world: WorldState | null;
  activeTab: DrawerTab;
  buildModeDefId: string | null;
  selectedStudentGuid: string | null;
  modal: ModalKind;
  toasts: ToastItem[];
  saveSlots: SaveSlotMeta[];
  legacyMeta: LegacyMeta;
  audio: AudioPrefs;
  autoManageDefault: boolean;
  tickerExpanded: boolean;
  pendingMode: GameMode;
  endingDismissed: boolean;

  dispatch: (cmd: EngineCommand) => void;
  setScreen: (screen: AppScreen) => void;
  openCreator: (mode?: GameMode) => void;
  setActiveTab: (tab: DrawerTab) => void;
  setBuildModeDefId: (defId: string | null) => void;
  setSelectedStudentGuid: (guid: string | null) => void;
  setModal: (modal: ModalKind) => void;
  setTickerExpanded: (expanded: boolean) => void;
  dismissEndingModal: () => void;
  pushToast: (text: string, tone?: ToastItem['tone']) => void;
  dismissToast: (id: number) => void;

  initApp: () => Promise<void>;
  startNewGame: (config: NewGameConfig) => void;
  continueAutoSave: () => Promise<void>;
  loadSaveSlot: (slotId: string) => Promise<void>;
  saveToSlot: (slotId: string, slotName: string) => Promise<void>;
  deleteSaveSlot: (slotId: string) => Promise<void>;
  exportCurrentSave: () => string | null;
  importSaveJson: (raw: string) => Promise<boolean>;
  refreshSaves: () => Promise<void>;
  returnToTitle: () => void;

  setBgmVolume: (v: number) => void;
  setSfxVolume: (v: number) => void;
  toggleMute: () => void;
  setAutoManageDefault: (v: boolean) => void;

  getPromotionCheck: () => ReturnType<SimulationEngine['getPromotionCheck']> | null;
  getTransferOptions: () => ReturnType<SimulationEngine['getTransferOptions']>;
  getPlaceableObjects: (scene: SceneId) => SmartObjectDef[];
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  screen: 'title',
  world: null,
  activeTab: 'schedule',
  buildModeDefId: null,
  selectedStudentGuid: null,
  modal: null,
  toasts: [],
  saveSlots: [],
  legacyMeta: createDefaultLegacyMeta(),
  audio: soundEngine.getPrefs(),
  autoManageDefault: loadAutoManagePref(),
  tickerExpanded: false,
  pendingMode: 'condensed_12y',
  endingDismissed: false,

  dispatch: (cmd) => {
    const eng = engineInstance;
    if (!eng) return;
    if (cmd.type === 'SET_SCENE') {
      set({ buildModeDefId: null });
    }
    if (cmd.type === 'FINISH_SUMMARY_NEXT_CYCLE') {
      set({ selectedStudentGuid: null });
    }
    eng.dispatch(cmd);
    if (cmd.type === 'START_LIVE_CYCLE') {
      const nextPhase = eng.getState().clock.phase;
      if (nextPhase === 'live_campus' || nextPhase === 'summary') {
        set({ activeTab: 'schedule' });
      }
    }
  },

  setScreen: (screen) => set({ screen }),

  openCreator: (mode) => {
    soundEngine.play('click');
    set({
      screen: 'creator',
      pendingMode: mode ?? get().pendingMode,
    });
  },

  setActiveTab: (tab) => {
    soundEngine.play('click');
    set({ activeTab: tab });
  },

  setBuildModeDefId: (defId) => set({ buildModeDefId: defId }),

  setSelectedStudentGuid: (guid) => set({ selectedStudentGuid: guid }),

  setModal: (modal) => {
    soundEngine.play('click');
    set({ modal });
  },

  setTickerExpanded: (expanded) => set({ tickerExpanded: expanded }),

  dismissEndingModal: () => set({ endingDismissed: true }),

  pushToast: (text, tone = 'info') => {
    if (get().toasts.some((t) => t.text === text)) return;
    const id = toastSeq++;
    set((s) => ({
      toasts: [...s.toasts.slice(-3), { id, text, tone }],
    }));
    setTimeout(() => {
      get().dismissToast(id);
    }, 3400);
  },

  dismissToast: (id) => {
    set((s) => ({
      toasts: s.toasts.filter((t) => t.id !== id),
    }));
  },

  initApp: async () => {
    try {
      const [slots, meta] = await Promise.all([listSaveSlots(), loadLegacyMeta()]);
      set({ saveSlots: slots, legacyMeta: meta, audio: soundEngine.getPrefs() });
    } catch {
      // 无存储权限时安静降级
    }
  },

  startNewGame: (config) => {
    soundEngine.unlock();
    soundEngine.play('bell');
    const eng = new SimulationEngine(config);
    if (get().autoManageDefault) {
      eng.dispatch({ type: 'SET_AUTO_MANAGE', enabled: true });
    }
    attachEngine(eng);
    soundEngine.startBgm(eng.getState().activeScene);

    // 如果选择了解锁传承起源/信物，确保写入已解锁集合
    const curMeta = get().legacyMeta;
    const nextOrigins = curMeta.unlockedOrigins.includes(config.originId)
      ? curMeta.unlockedOrigins
      : [...curMeta.unlockedOrigins, config.originId];
    const nextHeirlooms =
      config.useHeirloom && !curMeta.heirloomsOwned.includes(config.useHeirloom)
        ? [...curMeta.heirloomsOwned, config.useHeirloom]
        : curMeta.heirloomsOwned;
    if (
      nextOrigins.length !== curMeta.unlockedOrigins.length ||
      nextHeirlooms.length !== curMeta.heirloomsOwned.length
    ) {
      const updated = {
        ...curMeta,
        unlockedOrigins: nextOrigins,
        heirloomsOwned: nextHeirlooms,
      };
      set({ legacyMeta: updated });
      void saveLegacyMeta(updated);
    }

    set({
      screen: 'playing',
      activeTab: 'schedule',
      buildModeDefId: null,
      selectedStudentGuid: null,
      modal: null,
      endingDismissed: false,
    });
    void saveGame('auto', '自动存档', eng.toSnapshot('自动存档'), true).then(async () => {
      const slots = await listSaveSlots();
      set({ saveSlots: slots });
    });
  },

  continueAutoSave: async () => {
    await get().loadSaveSlot('auto');
  },

  loadSaveSlot: async (slotId) => {
    soundEngine.unlock();
    try {
      const snap = await loadGame(slotId);
      if (!snap) {
        get().pushToast('未找到该存档数据', 'warning');
        return;
      }
      const eng = engineInstance ?? new SimulationEngine();
      eng.fromSnapshot(snap);
      attachEngine(eng);
      soundEngine.startBgm(eng.getState().activeScene);
      soundEngine.play('paper');
      set({
        screen: 'playing',
        activeTab: 'schedule',
        buildModeDefId: null,
        selectedStudentGuid: null,
        endingDismissed: false,
      });
      get().pushToast(`已读取存档：${snap.state.player.name}（${snap.state.clock.year}年）`, 'success');
    } catch {
      get().pushToast('读取存档失败，可能版本已变更', 'danger');
    }
  },

  saveToSlot: async (slotId, slotName) => {
    const eng = engineInstance;
    if (!eng) return;
    try {
      const snap = eng.toSnapshot(slotName);
      await saveGame(slotId, slotName, snap, slotId === 'auto');
      const slots = await listSaveSlots();
      set({ saveSlots: slots });
      soundEngine.play('paper');
      get().pushToast(`已保存至「${slotName}」`, 'success');
    } catch {
      get().pushToast('保存失败，请检查浏览器存储空间', 'danger');
    }
  },

  deleteSaveSlot: async (slotId) => {
    await deleteSave(slotId);
    const slots = await listSaveSlots();
    set({ saveSlots: slots });
    get().pushToast('已删除存档', 'info');
  },

  exportCurrentSave: () => {
    const eng = engineInstance;
    if (!eng) return null;
    try {
      return exportSnapshotJson(eng.toSnapshot('导出存档'));
    } catch {
      return null;
    }
  },

  importSaveJson: async (raw) => {
    soundEngine.unlock();
    try {
      const snap = importSnapshotJson(raw);
      const eng = engineInstance ?? new SimulationEngine();
      eng.fromSnapshot(snap);
      attachEngine(eng);
      soundEngine.startBgm(eng.getState().activeScene);
      await saveGame('auto', '导入存档', eng.toSnapshot('导入存档'), true);
      const slots = await listSaveSlots();
      set({
        saveSlots: slots,
        screen: 'playing',
        activeTab: 'schedule',
        buildModeDefId: null,
        selectedStudentGuid: null,
        endingDismissed: false,
      });
      get().pushToast('已成功导入存档并载入校园', 'success');
      return true;
    } catch {
      return false;
    }
  },

  refreshSaves: async () => {
    const slots = await listSaveSlots();
    set({ saveSlots: slots });
  },

  returnToTitle: () => {
    soundEngine.stopBgm();
    set({
      screen: 'title',
      modal: null,
      buildModeDefId: null,
      selectedStudentGuid: null,
    });
    void get().refreshSaves();
  },

  setBgmVolume: (v) => {
    soundEngine.setBgmVolume(v);
    set({ audio: soundEngine.getPrefs() });
  },

  setSfxVolume: (v) => {
    soundEngine.setSfxVolume(v);
    set({ audio: soundEngine.getPrefs() });
  },

  toggleMute: () => {
    soundEngine.toggleMute();
    set({ audio: soundEngine.getPrefs() });
  },

  setAutoManageDefault: (v) => {
    saveAutoManagePref(v);
    set({ autoManageDefault: v });
    if (engineInstance) {
      engineInstance.dispatch({ type: 'SET_AUTO_MANAGE', enabled: v });
    }
  },

  getPromotionCheck: () => {
    if (!engineInstance) return null;
    return engineInstance.getPromotionCheck();
  },

  getTransferOptions: () => {
    if (!engineInstance) return [];
    return engineInstance.getTransferOptions();
  },

  getPlaceableObjects: (scene) => {
    if (!engineInstance) return [];
    return engineInstance.getPlaceableObjects(scene);
  },
}));
