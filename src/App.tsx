import React, { useEffect } from 'react';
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
} from 'lucide-react';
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

  useEffect(() => {
    void initApp();
  }, [initApp]);

  const hasAutoSave = saveSlots.some((s) => s.slotId === 'auto');
  const promoCheck = screen === 'playing' && world ? getPromotionCheck() : null;

  const ownedCardLevels: Record<string, 1 | 2 | 3> = {};
  if (world) {
    for (const ci of world.deck.owned) {
      ownedCardLevels[ci.defId] = ci.level;
    }
  }

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#FAF6EE] text-[#2B2620]">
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
        <div className="paper-desk flex h-screen flex-col overflow-hidden">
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

          {/* Desktop 68/32 split viewport */}
          <main className="flex min-h-0 flex-1 gap-2.5 overflow-hidden p-2.5">
            <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
              <PhaseGuideStrip
                world={world}
                promoCheck={promoCheck}
                onJumpTab={setActiveTab}
              />
              <CampusViewport
                world={world}
                buildModeDefId={buildModeDefId}
                selectedStudentGuid={selectedStudentGuid}
                placeableObjects={getPlaceableObjects(world.activeScene)}
                onSetBuildMode={setBuildModeDefId}
                onSelectStudent={setSelectedStudentGuid}
                onOpenClassTab={() => setActiveTab('class')}
                onOpenPrincipalTab={() => setActiveTab('principal')}
                onDispatch={dispatch}
              />
            </div>

            {/* Right Tabbed Drawer (~32%) */}
            <aside className="paper-surface flex min-h-0 w-[380px] shrink-0 flex-col overflow-hidden rounded-2xl border border-[#DFD1B8] shadow-sm xl:w-[420px]">
              {/* Tab Strip */}
              <nav
                className="grid shrink-0 grid-cols-7 border-b border-[#DFD1B8] bg-[#FAF6EE] px-1 pt-1"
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
                      onClick={() => setActiveTab(tab.id)}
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

              {/* Active Panel Body */}
              <div className="min-h-0 flex-1 overflow-y-auto">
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

          {/* Collapsible Bottom Life Ticker */}
          <footer
            className={`shrink-0 border-t border-[#DFD1B8] bg-[#FFFDF8]/95 px-4 transition-all ${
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
        <div className="pointer-events-none fixed bottom-10 left-1/2 z-[60] flex -translate-x-1/2 flex-col items-center gap-2">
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
                className={`pointer-events-auto animate-fade-in-up flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold shadow-md ${cls}`}
              >
                <span>{t.text}</span>
                <button
                  type="button"
                  onClick={() => dismissToast(t.id)}
                  className="cursor-pointer opacity-60 hover:opacity-100"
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
