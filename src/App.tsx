import React, { useEffect, useRef, useState } from 'react';
import {
  CalendarClock,
  Users,
  MessageCircle,
  TrendingUp,
  Building2,
  Wallet,
  GraduationCap,
  ChevronUp,
  ChevronDown,
  X,
  School,
  LayoutGrid,
} from 'lucide-react';
import type { CyclePhase } from '@/engine/types';
import { useGameStore, type DrawerTab } from '@/store/gameStore';
import { TitleScreen } from '@/ui/TitleScreen';
import { CharacterCreator } from '@/ui/CharacterCreator';
import { TopHudBar } from '@/ui/TopHudBar';
import { CampusViewport } from '@/ui/CampusViewport';
import { PhaseGuideStrip } from '@/ui/components/PhaseGuideStrip';
import { SchedulePanel } from '@/ui/panels/SchedulePanel';
import { ClassRosterPanel } from '@/ui/panels/ClassRosterPanel';
import { WeChatPhonePanel } from '@/ui/panels/WeChatPhonePanel';
import { CareerTransferPanel } from '@/ui/panels/CareerTransferPanel';
import { PrincipalPanel } from '@/ui/panels/PrincipalPanel';
import { FinanceFamilyPanel } from '@/ui/panels/FinanceFamilyPanel';
import { AlumniMemoirPanel } from '@/ui/panels/AlumniMemoirPanel';
import { StoryletModal } from '@/ui/modals/StoryletModal';
import { CardDuelModal } from '@/ui/modals/CardDuelModal';
import { ExamReportModal } from '@/ui/modals/ExamReportModal';
import { SaveLoadModal } from '@/ui/modals/SaveLoadModal';
import { SettingsModal } from '@/ui/modals/SettingsModal';
import { QuickPlaybookModal } from '@/ui/modals/QuickPlaybookModal';
import { EndingMemoirModal } from '@/ui/modals/EndingMemoirModal';
import { GuidedTour } from '@/ui/tutorial/GuidedTour';

const DRAWER_TABS: Array<{ id: DrawerTab; label: string; icon: React.ReactNode }> = [
  { id: 'schedule', label: '日程', icon: <CalendarClock className="h-3.5 w-3.5" /> },
  { id: 'class', label: '班级', icon: <Users className="h-3.5 w-3.5" /> },
  { id: 'wechat', label: '微信', icon: <MessageCircle className="h-3.5 w-3.5" /> },
  { id: 'career', label: '晋升', icon: <TrendingUp className="h-3.5 w-3.5" /> },
  { id: 'principal', label: '治校', icon: <Building2 className="h-3.5 w-3.5" /> },
  { id: 'finance', label: '财务', icon: <Wallet className="h-3.5 w-3.5" /> },
  { id: 'alumni', label: '桃李', icon: <GraduationCap className="h-3.5 w-3.5" /> },
];

type MobileView = 'campus' | DrawerTab;

const MORE_MODULES: Array<{
  id: DrawerTab;
  label: string;
  desc: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'career',
    label: '晋升',
    desc: '职称评审 · 转岗发展',
    icon: <TrendingUp className="h-5 w-5" />,
  },
  {
    id: 'principal',
    label: '治校',
    desc: '校长校政 · 招生经费',
    icon: <Building2 className="h-5 w-5" />,
  },
  {
    id: 'finance',
    label: '财务',
    desc: '薪资收支 · 家庭置业',
    icon: <Wallet className="h-5 w-5" />,
  },
  {
    id: 'alumni',
    label: '桃李',
    desc: '历届校友 · 教坛回忆',
    icon: <GraduationCap className="h-5 w-5" />,
  },
];

const MORE_TAB_SET = new Set<string>(MORE_MODULES.map((m) => m.id));

export default function App() {
  const screen = useGameStore((s) => s.screen);
  const world = useGameStore((s) => s.world);
  const activeTab = useGameStore((s) => s.activeTab);
  const buildModeDefId = useGameStore((s) => s.buildModeDefId);
  const selectedStudentGuid = useGameStore((s) => s.selectedStudentGuid);
  const modal = useGameStore((s) => s.modal);
  const toasts = useGameStore((s) => s.toasts);
  const saveSlots = useGameStore((s) => s.saveSlots);
  const legacyMeta = useGameStore((s) => s.legacyMeta);
  const audio = useGameStore((s) => s.audio);
  const autoManageDefault = useGameStore((s) => s.autoManageDefault);
  const tickerExpanded = useGameStore((s) => s.tickerExpanded);
  const pendingMode = useGameStore((s) => s.pendingMode);
  const endingDismissed = useGameStore((s) => s.endingDismissed);

  const initApp = useGameStore((s) => s.initApp);
  const dispatch = useGameStore((s) => s.dispatch);
  const openCreator = useGameStore((s) => s.openCreator);
  const setScreen = useGameStore((s) => s.setScreen);
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const setBuildModeDefId = useGameStore((s) => s.setBuildModeDefId);
  const setSelectedStudentGuid = useGameStore((s) => s.setSelectedStudentGuid);
  const setModal = useGameStore((s) => s.setModal);
  const setTickerExpanded = useGameStore((s) => s.setTickerExpanded);
  const dismissEndingModal = useGameStore((s) => s.dismissEndingModal);
  const dismissToast = useGameStore((s) => s.dismissToast);
  const startNewGame = useGameStore((s) => s.startNewGame);
  const continueAutoSave = useGameStore((s) => s.continueAutoSave);
  const loadSaveSlot = useGameStore((s) => s.loadSaveSlot);
  const saveToSlot = useGameStore((s) => s.saveToSlot);
  const deleteSaveSlot = useGameStore((s) => s.deleteSaveSlot);
  const exportCurrentSave = useGameStore((s) => s.exportCurrentSave);
  const importSaveJson = useGameStore((s) => s.importSaveJson);
  const returnToTitle = useGameStore((s) => s.returnToTitle);
  const setBgmVolume = useGameStore((s) => s.setBgmVolume);
  const setSfxVolume = useGameStore((s) => s.setSfxVolume);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const setAutoManageDefault = useGameStore((s) => s.setAutoManageDefault);
  const getPromotionCheck = useGameStore((s) => s.getPromotionCheck);
  const getTransferOptions = useGameStore((s) => s.getTransferOptions);
  const getPlaceableObjects = useGameStore((s) => s.getPlaceableObjects);

  const [mobileView, setMobileView] = useState<MobileView>('campus');
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const prevPhaseRef = useRef<CyclePhase | null>(null);

  useEffect(() => {
    void initApp();
  }, [initApp]);

  const currentPhase = screen === 'playing' && world ? world.clock.phase : null;
  useEffect(() => {
    const prevPhase = prevPhaseRef.current;
    if (currentPhase === 'live_campus' && prevPhase !== null && prevPhase !== 'live_campus') {
      setMobileView('campus');
      setMoreSheetOpen(false);
    }
    prevPhaseRef.current = currentPhase;
  }, [currentPhase]);

  useEffect(() => {
    if (screen !== 'playing') {
      setMoreSheetOpen(false);
      setMobileView('campus');
    }
  }, [screen]);

  const handleJumpTab = (tab: DrawerTab) => {
    setActiveTab(tab);
    setMobileView(tab);
    setMoreSheetOpen(false);
  };

  const hasAutoSave = saveSlots.some((s) => s.slotId === 'auto');
  const promoCheck = screen === 'playing' && world ? getPromotionCheck() : null;
  const apRemaining = world
    ? Math.max(0, world.schedule.apBudget - world.schedule.apUsed)
    : 0;
  const isMoreActive = moreSheetOpen || MORE_TAB_SET.has(mobileView);

  const ownedCardLevels: Record<string, 1 | 2 | 3> = {};
  if (world) {
    for (const ci of world.deck.owned) {
      ownedCardLevels[ci.defId] = ci.level;
    }
  }

  return (
    <div className="app-viewport-h relative h-[100dvh] w-full max-w-full overflow-hidden bg-[#FAF6EE] text-[#2B2620]">
      {screen === 'title' && (
        <TitleScreen
          hasAutoSave={hasAutoSave}
          saveSlots={saveSlots}
          legacyMeta={legacyMeta}
          onStartMode={(m) => openCreator(m)}
          onContinue={() => void continueAutoSave()}
          onOpenSaveModal={() => setModal('save')}
        />
      )}

      {screen === 'creator' && (
        <CharacterCreator
          defaultMode={pendingMode}
          legacyMeta={legacyMeta}
          onBack={() => setScreen('title')}
          onStart={startNewGame}
        />
      )}

      {screen === 'playing' && world && (
        <div className="paper-desk app-viewport-h flex h-[100dvh] w-full max-w-full flex-col overflow-hidden">
          <TopHudBar
            world={world}
            muted={audio.muted}
            onSetSpeed={(speed) => dispatch({ type: 'SET_SPEED', speed })}
            onToggleAutoManage={() =>
              dispatch({ type: 'SET_AUTO_MANAGE', enabled: !world.meta.autoManage })
            }
            onOpenSave={() => setModal('save')}
            onOpenSettings={() => setModal('settings')}
            onOpenPlaybook={() => setModal('playbook')}
            onToggleMute={toggleMute}
          />

          {/* Mobile single-view (< lg) / Desktop 68-32 grid (lg+) */}
          <main className="flex min-h-0 min-w-0 max-w-full flex-1 flex-col gap-1.5 overflow-hidden px-2 pt-1.5 pb-1.5 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:grid-rows-[auto_minmax(0,1fr)] lg:gap-x-2.5 lg:gap-y-2 lg:p-2.5 xl:grid-cols-[minmax(0,1fr)_420px]">
            {/* Guide strip: full-width above mobile views, row-1 col-1 on desktop */}
            <div className="min-w-0 max-w-full shrink-0 lg:col-start-1 lg:row-start-1">
              <PhaseGuideStrip
                world={world}
                promoCheck={promoCheck}
                onJumpTab={handleJumpTab}
              />
            </div>

            {/* 2.5D Campus viewport: kept mounted across mobile tab switches */}
            <div
              className={`${
                mobileView === 'campus' ? 'flex' : 'hidden'
              } min-h-0 min-w-0 max-w-full flex-1 flex-col overflow-hidden lg:col-start-1 lg:row-start-2 lg:flex`}
            >
              <CampusViewport
                world={world}
                buildModeDefId={buildModeDefId}
                selectedStudentGuid={selectedStudentGuid}
                placeableObjects={getPlaceableObjects(world.activeScene)}
                onSetBuildMode={setBuildModeDefId}
                onSelectStudent={setSelectedStudentGuid}
                onOpenClassTab={() => handleJumpTab('class')}
                onOpenPrincipalTab={() => handleJumpTab('principal')}
                onOpenScheduleTab={() => handleJumpTab('schedule')}
                onDispatch={dispatch}
              />
            </div>

            {/* Right Tabbed Drawer (desktop ~32% / mobile active panel view) */}
            <aside
              className={`${
                mobileView === 'campus' ? 'hidden' : 'flex'
              } paper-surface min-h-0 min-w-0 max-w-full flex-1 flex-col overflow-hidden rounded-2xl border border-[#DFD1B8] shadow-sm lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:flex`}
            >
              {/* Desktop 7-Tab Strip */}
              <nav
                className="hidden shrink-0 grid-cols-7 border-b border-[#DFD1B8] bg-[#FAF6EE] px-1 pt-1 lg:grid"
                aria-label="功能面板"
              >
                {DRAWER_TABS.map((tab) => {
                  const active = activeTab === tab.id;
                  const wechatUnread = tab.id === 'wechat' ? world.unreadWeChatCount : 0;
                  const showPrincipalDot = tab.id === 'principal' && world.principal !== null;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => handleJumpTab(tab.id)}
                      className={`relative flex cursor-pointer flex-col items-center gap-0.5 rounded-t-xl border-b-2 py-2 text-[10.5px] font-bold transition whitespace-nowrap ${
                        active
                          ? 'border-[#1E4D3B] bg-[#FFFDF8] text-[#1E4D3B]'
                          : 'border-transparent text-[#7A6D5E] hover:bg-[#F1E8D8]/60 hover:text-[#2B2620]'
                      }`}
                    >
                      {tab.icon}
                      <span>{tab.label}</span>
                      {wechatUnread > 0 && (
                        <span className="absolute right-1.5 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#D64545] px-1 text-[9px] font-bold text-white tabular-nums">
                          {wechatUnread > 9 ? '9+' : wechatUnread}
                        </span>
                      )}
                      {showPrincipalDot && !active && (
                        <span className="absolute right-2 top-1.5 h-1.5 w-1.5 rounded-full bg-[#C28A52]" />
                      )}
                    </button>
                  );
                })}
              </nav>

              {/* Mobile Compact Sub-module Switch Bar when inside "更多" sub-modules */}
              {MORE_TAB_SET.has(mobileView) && (
                <div
                  className="flex shrink-0 items-center gap-1 border-b border-[#DFD1B8] bg-[#FAF6EE] px-2 py-1.5 lg:hidden"
                  aria-label="更多模块切换"
                >
                  <div className="grid min-w-0 flex-1 grid-cols-4 gap-1">
                    {MORE_MODULES.map((mod) => {
                      const active = activeTab === mod.id;
                      const showPromo = mod.id === 'career' && Boolean(promoCheck?.eligible);
                      const showPrincipal = mod.id === 'principal' && world.principal !== null;
                      return (
                        <button
                          key={mod.id}
                          type="button"
                          onClick={() => handleJumpTab(mod.id)}
                          className={`relative flex h-8 cursor-pointer items-center justify-center gap-1 rounded-lg border text-[11px] font-bold transition whitespace-nowrap ${
                            active
                              ? 'border-[#1E4D3B] bg-[#1E4D3B] text-[#FAF6EE]'
                              : 'border-[#DFD1B8] bg-[#FFFDF8] text-[#5C4E3E] active:bg-[#F1E8D8]'
                          }`}
                        >
                          <span className="[&>svg]:h-3.5 [&>svg]:w-3.5">{mod.icon}</span>
                          <span>{mod.label}</span>
                          {!active && showPromo && (
                            <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-[#C99415]" />
                          )}
                          {!active && !showPromo && showPrincipal && (
                            <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-[#C28A52]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Active Panel Body */}
              <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden">
                {activeTab === 'schedule' && (
                  <SchedulePanel
                    world={world}
                    onDispatch={dispatch}
                    onSelectStudent={setSelectedStudentGuid}
                  />
                )}
                {activeTab === 'class' && (
                  <ClassRosterPanel
                    world={world}
                    selectedStudentGuid={selectedStudentGuid}
                    onSelectStudent={setSelectedStudentGuid}
                    onDispatch={dispatch}
                  />
                )}
                {activeTab === 'wechat' && (
                  <WeChatPhonePanel world={world} onDispatch={dispatch} />
                )}
                {activeTab === 'career' && (
                  <CareerTransferPanel
                    world={world}
                    promoCheck={promoCheck}
                    transferOptions={getTransferOptions()}
                    onDispatch={dispatch}
                  />
                )}
                {activeTab === 'principal' && (
                  <PrincipalPanel world={world} onDispatch={dispatch} />
                )}
                {activeTab === 'finance' && (
                  <FinanceFamilyPanel world={world} onDispatch={dispatch} />
                )}
                {activeTab === 'alumni' && <AlumniMemoirPanel world={world} />}
              </div>
            </aside>
          </main>

          {/* Mobile (< lg): Native Fixed 5-Key Bottom Navigation */}
          <nav
            className="safe-pb w-full max-w-full shrink-0 border-t border-[#DFD1B8] bg-[#FFFDF8]/98 shadow-[0_-2px_10px_rgba(72,54,34,0.06)] lg:hidden"
            aria-label="底部主导航"
          >
            <div className="grid h-[56px] w-full grid-cols-5 items-stretch">
              {/* 1. 校园 */}
              <button
                type="button"
                onClick={() => {
                  setMobileView('campus');
                  setMoreSheetOpen(false);
                }}
                className={`relative flex cursor-pointer select-none flex-col items-center justify-center gap-0.5 transition active:bg-[#F1E8D8]/70 ${
                  mobileView === 'campus' && !moreSheetOpen
                    ? 'bg-[#E5F4EE]/55 text-[#1E4D3B]'
                    : 'text-[#6E6254]'
                }`}
              >
                {mobileView === 'campus' && !moreSheetOpen && (
                  <span className="absolute top-0 h-0.5 w-8 rounded-b-full bg-[#1E4D3B]" />
                )}
                <span className="relative flex h-5 w-5 items-center justify-center">
                  <School className="h-[19px] w-[19px]" />
                  {world.clock.phase === 'live_campus' && (
                    <span className="absolute -right-1 -top-0.5 flex h-2.5 w-2.5">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#22C55E] opacity-75" />
                      <span className="relative inline-flex h-2.5 w-2.5 rounded-full border border-white bg-[#16A34A]" />
                    </span>
                  )}
                </span>
                <span className="text-[10.5px] font-bold leading-none">校园</span>
              </button>

              {/* 2. 日程 */}
              <button
                type="button"
                onClick={() => handleJumpTab('schedule')}
                className={`relative flex cursor-pointer select-none flex-col items-center justify-center gap-0.5 transition active:bg-[#F1E8D8]/70 ${
                  mobileView === 'schedule' && !moreSheetOpen
                    ? 'bg-[#E5F4EE]/55 text-[#1E4D3B]'
                    : 'text-[#6E6254]'
                }`}
              >
                {mobileView === 'schedule' && !moreSheetOpen && (
                  <span className="absolute top-0 h-0.5 w-8 rounded-b-full bg-[#1E4D3B]" />
                )}
                <span className="relative flex h-5 w-5 items-center justify-center">
                  <CalendarClock className="h-[19px] w-[19px]" />
                  {world.clock.phase === 'planning' && apRemaining > 0 && (
                    <span className="absolute -right-3 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#1E4D3B] px-1 text-[9px] font-bold text-[#FAF6EE] tabular-nums shadow-xs">
                      {apRemaining}
                    </span>
                  )}
                  {world.clock.phase === 'summary' && (
                    <span className="absolute -right-1 -top-0.5 h-2.5 w-2.5 rounded-full border border-white bg-[#D64545]" />
                  )}
                </span>
                <span className="text-[10.5px] font-bold leading-none">日程</span>
              </button>

              {/* 3. 班级 */}
              <button
                type="button"
                onClick={() => handleJumpTab('class')}
                className={`relative flex cursor-pointer select-none flex-col items-center justify-center gap-0.5 transition active:bg-[#F1E8D8]/70 ${
                  mobileView === 'class' && !moreSheetOpen
                    ? 'bg-[#E5F4EE]/55 text-[#1E4D3B]'
                    : 'text-[#6E6254]'
                }`}
              >
                {mobileView === 'class' && !moreSheetOpen && (
                  <span className="absolute top-0 h-0.5 w-8 rounded-b-full bg-[#1E4D3B]" />
                )}
                <span className="relative flex h-5 w-5 items-center justify-center">
                  <Users className="h-[19px] w-[19px]" />
                </span>
                <span className="text-[10.5px] font-bold leading-none">班级</span>
              </button>

              {/* 4. 微信 */}
              <button
                type="button"
                onClick={() => handleJumpTab('wechat')}
                className={`relative flex cursor-pointer select-none flex-col items-center justify-center gap-0.5 transition active:bg-[#F1E8D8]/70 ${
                  mobileView === 'wechat' && !moreSheetOpen
                    ? 'bg-[#E5F4EE]/55 text-[#1E4D3B]'
                    : 'text-[#6E6254]'
                }`}
              >
                {mobileView === 'wechat' && !moreSheetOpen && (
                  <span className="absolute top-0 h-0.5 w-8 rounded-b-full bg-[#1E4D3B]" />
                )}
                <span className="relative flex h-5 w-5 items-center justify-center">
                  <MessageCircle className="h-[19px] w-[19px]" />
                  {world.unreadWeChatCount > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#D64545] px-1 text-[9px] font-bold text-white tabular-nums shadow-xs">
                      {world.unreadWeChatCount > 9 ? '9+' : world.unreadWeChatCount}
                    </span>
                  )}
                </span>
                <span className="text-[10.5px] font-bold leading-none">微信</span>
              </button>

              {/* 5. 更多 */}
              <button
                type="button"
                onClick={() => setMoreSheetOpen((v) => !v)}
                className={`relative flex cursor-pointer select-none flex-col items-center justify-center gap-0.5 transition active:bg-[#F1E8D8]/70 ${
                  isMoreActive ? 'bg-[#E5F4EE]/55 text-[#1E4D3B]' : 'text-[#6E6254]'
                }`}
                aria-expanded={moreSheetOpen}
                aria-haspopup="dialog"
              >
                {isMoreActive && (
                  <span className="absolute top-0 h-0.5 w-8 rounded-b-full bg-[#1E4D3B]" />
                )}
                <span className="relative flex h-5 w-5 items-center justify-center">
                  <LayoutGrid className="h-[19px] w-[19px]" />
                  {(promoCheck?.eligible || world.principal !== null) && (
                    <span
                      className={`absolute -right-1 -top-0.5 h-2 w-2 rounded-full ${
                        promoCheck?.eligible ? 'bg-[#C99415]' : 'bg-[#C28A52]'
                      }`}
                    />
                  )}
                </span>
                <span className="text-[10.5px] font-bold leading-none">更多</span>
              </button>
            </div>
          </nav>

          {/* Mobile (< lg): "更多" Bottom Sheet */}
          {moreSheetOpen && (
            <div
              className="fixed inset-0 z-50 flex flex-col justify-end lg:hidden"
              role="dialog"
              aria-modal="true"
              aria-label="更多功能菜单"
            >
              <button
                type="button"
                className="absolute inset-0 cursor-default bg-[#2B2620]/40 backdrop-blur-[1px]"
                onClick={() => setMoreSheetOpen(false)}
                aria-label="关闭更多菜单"
              />
              <div className="paper-surface safe-pb relative max-h-[80dvh] w-full max-w-full animate-fade-in-up overflow-y-auto rounded-t-3xl border-t border-[#DFD1B8] px-4 pt-3 pb-4 shadow-2xl">
                <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-[#DFD1B8]" />
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="font-serif-title text-base font-bold text-[#1E4D3B]">
                    更多功能
                  </h3>
                  <button
                    type="button"
                    onClick={() => setMoreSheetOpen(false)}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#F1E8D8] text-[#5C4E3E] active:bg-[#DFD1B8]"
                    aria-label="关闭"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {MORE_MODULES.map((mod) => {
                    const selected = mobileView === mod.id;
                    const badge =
                      mod.id === 'career' && promoCheck?.eligible
                        ? { text: '可申报', cls: 'bg-[#FDF0C7] text-[#8A5A00] border-[#E4C263]' }
                        : mod.id === 'principal' && world.principal !== null
                          ? { text: '执掌中', cls: 'bg-[#E5F4EE] text-[#1E4D3B] border-[#B6DAC9]' }
                          : null;
                    return (
                      <button
                        key={mod.id}
                        type="button"
                        onClick={() => handleJumpTab(mod.id)}
                        className={`relative flex min-h-[72px] cursor-pointer flex-col items-start justify-between rounded-2xl border p-3 text-left transition active:scale-[0.98] ${
                          selected
                            ? 'border-[#1E4D3B] bg-[#E5F4EE]/80 text-[#1E4D3B] shadow-xs'
                            : 'border-[#DFD1B8] bg-[#FFFDF8] text-[#2B2620] active:bg-[#F1E8D8]'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span
                            className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                              selected
                                ? 'bg-[#1E4D3B] text-[#FAF6EE]'
                                : 'bg-[#FAF6EE] text-[#1E4D3B] border border-[#DFD1B8]'
                            }`}
                          >
                            {mod.icon}
                          </span>
                          {badge && (
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${badge.cls}`}
                            >
                              {badge.text}
                            </span>
                          )}
                        </div>
                        <div className="mt-2">
                          <div className="text-sm font-bold leading-tight">{mod.label}</div>
                          <div className="mt-0.5 text-[11px] text-[#6E6254]">{mod.desc}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Latest Life Log Preview */}
                <div className="mt-4 rounded-2xl border border-[#DFD1B8] bg-[#FAF6EE] p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="rounded bg-[#E3F0E9] px-1.5 py-0.5 text-[10.5px] font-bold text-[#1E4D3B]">
                      师途快讯
                    </span>
                    <span className="text-[10.5px] text-[#8C7B65]">
                      最新 {Math.min(4, Math.max(1, world.lifeLog.length))} 条
                    </span>
                  </div>
                  <div className="space-y-2 text-[11.5px] leading-snug text-[#5C4E3E]">
                    {world.lifeLog.length === 0 ? (
                      <p>新学年铃声已响，三尺讲台静候你的第一堂课。</p>
                    ) : (
                      world.lifeLog.slice(0, 4).map((entry) => (
                        <div
                          key={entry.id}
                          className="flex flex-col gap-0.5 border-b border-[#EFE6D6] pb-1.5 last:border-b-0 last:pb-0"
                        >
                          <span className="text-[10px] font-semibold text-[#8C7B65] tabular-nums">
                            {entry.year}年 · {entry.cycleLabel}
                          </span>
                          <span className="break-words text-[#3B332A]">{entry.text}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Desktop (lg+): Collapsible Bottom Life Ticker */}
          <footer
            className={`hidden shrink-0 border-t border-[#DFD1B8] bg-[#FFFDF8]/95 px-4 transition-all lg:block ${
              tickerExpanded ? 'h-[110px]' : 'h-[30px]'
            }`}
          >
            <div className="flex h-[30px] items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2 text-[11px] text-[#5C4E3E]">
                <span className="shrink-0 rounded bg-[#E3F0E9] px-1.5 py-0.2 text-[10px] font-bold text-[#1E4D3B]">
                  师途快讯
                </span>
                <span className="truncate">
                  {world.lifeLog[0]?.text ?? '新学年铃声已响，三尺讲台静候你的第一堂课。'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setTickerExpanded(!tickerExpanded)}
                className="inline-flex shrink-0 cursor-pointer items-center gap-0.5 text-[10px] font-semibold text-[#8C5E32] hover:text-[#1E4D3B]"
              >
                {tickerExpanded ? (
                  <>
                    收起 <ChevronDown className="h-3.5 w-3.5" />
                  </>
                ) : (
                  <>
                    记录 <ChevronUp className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            </div>
            {tickerExpanded && (
              <div className="h-[74px] space-y-1 overflow-y-auto pb-1.5 text-[11px] text-[#5C4E3E]">
                {world.lifeLog.slice(0, 12).map((entry) => (
                  <div key={entry.id} className="flex items-center gap-2">
                    <span className="shrink-0 text-[10px] text-[#8C7B65] tabular-nums">
                      {entry.year}年 · {entry.cycleLabel}
                    </span>
                    <span className="truncate">{entry.text}</span>
                  </div>
                ))}
              </div>
            )}
          </footer>

          {/* Active Gameplay Modals */}
          <StoryletModal
            prompt={world.activeStorylet}
            resolution={world.lastStoryletResolution}
            skills={world.player.skills}
            money={world.player.money}
            onChoose={(choiceId) => dispatch({ type: 'CHOOSE_STORYLET', choiceId })}
            onDismissResolution={() => dispatch({ type: 'DISMISS_STORYLET_RESOLUTION' })}
          />

          <CardDuelModal
            duel={world.activeDuel}
            ownedCardLevels={ownedCardLevels}
            onPlayCard={(cardIndex) => dispatch({ type: 'PLAY_CARD', cardIndex })}
            onEndTurn={() => dispatch({ type: 'END_DUEL_TURN' })}
            onCloseDuel={() => dispatch({ type: 'CLOSE_DUEL' })}
          />

          <ExamReportModal
            report={world.pendingExamReport}
            onDismiss={() => dispatch({ type: 'DISMISS_EXAM_REPORT' })}
          />

          {world.ending && !endingDismissed && (
            <EndingMemoirModal
              summary={world.ending}
              playerName={world.player.name}
              schoolName={world.career.schoolName}
              onExportJson={exportCurrentSave}
              onNewRun={() => openCreator()}
              onContinueSandbox={
                world.meta.mode === 'sandbox' ? dismissEndingModal : undefined
              }
            />
          )}

          <GuidedTour
            completed={world.meta.tutorialCompleted}
            step={world.meta.tutorialStep}
            phase={world.clock.phase}
            apUsed={world.schedule.apUsed}
            onAdvance={(step) => dispatch({ type: 'ADVANCE_TUTORIAL', step })}
            onFinish={() => dispatch({ type: 'ADVANCE_TUTORIAL', done: true })}
            onAutoFill={() => dispatch({ type: 'AUTO_FILL_SCHEDULE' })}
          />
        </div>
      )}

      {/* Global Save/Load & Settings Modals */}
      <SaveLoadModal
        open={modal === 'save'}
        canSaveCurrent={screen === 'playing' && world !== null}
        slots={saveSlots}
        onClose={() => setModal(null)}
        onSave={saveToSlot}
        onLoad={loadSaveSlot}
        onDelete={deleteSaveSlot}
        onExportJson={exportCurrentSave}
        onImportJson={importSaveJson}
      />

      <SettingsModal
        open={modal === 'settings'}
        inGame={screen === 'playing'}
        bgmVolume={audio.bgmVolume}
        sfxVolume={audio.sfxVolume}
        muted={audio.muted}
        autoManageDefault={autoManageDefault}
        onClose={() => setModal(null)}
        onBgmVolumeChange={setBgmVolume}
        onSfxVolumeChange={setSfxVolume}
        onToggleMute={toggleMute}
        onAutoManageDefaultChange={setAutoManageDefault}
        onReplayTutorial={() => dispatch({ type: 'ADVANCE_TUTORIAL', step: 0, done: false })}
        onEarlyRetire={() => dispatch({ type: 'RETIRE_EARLY' })}
        onReturnToTitle={returnToTitle}
      />

      <QuickPlaybookModal
        open={modal === 'playbook'}
        onClose={() => setModal(null)}
        onRestartTour={() => {
          setModal(null);
          dispatch({ type: 'ADVANCE_TUTORIAL', step: 0, done: false });
        }}
      />

      {/* Toasts Queue */}
      {toasts.length > 0 && (
        <div className="pointer-events-none fixed top-[calc(82px+env(safe-area-inset-top,0px))] left-1/2 z-[60] flex w-[calc(100vw-24px)] max-w-[calc(100vw-24px)] -translate-x-1/2 flex-col items-center gap-2 lg:top-auto lg:bottom-10 lg:w-auto lg:max-w-none">
          {toasts.map((t) => {
            const cls =
              t.tone === 'success'
                ? 'border-[#2B674F] bg-[#E5F4EE] text-[#1E4D3B]'
                : t.tone === 'warning'
                  ? 'border-[#C99415] bg-[#FDF0C7] text-[#6E4900]'
                  : t.tone === 'danger'
                    ? 'border-[#D64545] bg-[#FCE8E6] text-[#9E2A2B]'
                    : 'border-[#C28A52] bg-[#FFFDF8] text-[#2B2620]';
            return (
              <div
                key={t.id}
                className={`pointer-events-auto animate-fade-in-up flex max-w-full items-center gap-2 rounded-2xl border px-3.5 py-1.5 text-xs font-semibold shadow-md lg:rounded-full lg:px-4 ${cls}`}
              >
                <span className="min-w-0 break-words">{t.text}</span>
                <button
                  type="button"
                  onClick={() => dismissToast(t.id)}
                  className="shrink-0 cursor-pointer opacity-60 hover:opacity-100"
                  aria-label="关闭提示"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
