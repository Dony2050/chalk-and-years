import React, { useMemo, useState } from 'react';
import {
  Users,
  Briefcase,
  MessageCircle,
  GraduationCap,
  Newspaper,
  ChevronLeft,
  ShieldAlert,
  CheckCircle2,
  Heart,
} from 'lucide-react';
import type { EngineCommand, WeChatChannel, WeChatThread, WorldState } from '@/engine/types';

interface WeChatPhonePanelProps {
  world: WorldState;
  onDispatch: (cmd: EngineCommand) => void;
}

type ChannelTab = 'parent_group' | 'work_group' | 'dm' | 'alumni_dm' | 'edu_news';

const CHANNEL_TABS: Array<{
  id: ChannelTab;
  label: string;
  match: (ch: WeChatChannel) => boolean;
  icon: React.ReactNode;
}> = [
  {
    id: 'parent_group',
    label: '家长群',
    match: (ch) => ch === 'parent_group',
    icon: <Users className="h-3.5 w-3.5" />,
  },
  {
    id: 'work_group',
    label: '工作群',
    match: (ch) => ch === 'work_group',
    icon: <Briefcase className="h-3.5 w-3.5" />,
  },
  {
    id: 'dm',
    label: '私信',
    match: (ch) => ch === 'colleague_dm' || ch === 'family_dm',
    icon: <MessageCircle className="h-3.5 w-3.5" />,
  },
  {
    id: 'alumni_dm',
    label: '校友',
    match: (ch) => ch === 'alumni_dm',
    icon: <GraduationCap className="h-3.5 w-3.5" />,
  },
  {
    id: 'edu_news',
    label: '头条',
    match: (ch) => ch === 'edu_news',
    icon: <Newspaper className="h-3.5 w-3.5" />,
  },
];

export const WeChatPhonePanel: React.FC<WeChatPhonePanelProps> = ({ world, onDispatch }) => {
  const [channelTab, setChannelTab] = useState<ChannelTab>('parent_group');
  const [activeThreadGuid, setActiveThreadGuid] = useState<string | null>(null);

  const activeTabDef = CHANNEL_TABS.find((t) => t.id === channelTab) ?? CHANNEL_TABS[0]!;

  const threadsForTab = useMemo(
    () =>
      [...world.wechatThreads]
        .filter((t) => activeTabDef.match(t.channel))
        .sort((a, b) => b.cycleCreated - a.cycleCreated),
    [world.wechatThreads, activeTabDef],
  );

  const activeThread: WeChatThread | null = activeThreadGuid
    ? world.wechatThreads.find((t) => t.guid === activeThreadGuid) ?? null
    : null;

  const openThread = (thread: WeChatThread) => {
    setActiveThreadGuid(thread.guid);
    if (thread.unread) {
      onDispatch({ type: 'MARK_WECHAT_READ', threadGuid: thread.guid });
    }
  };

  return (
    <div className="flex h-full min-h-0 min-w-0 max-w-full flex-col overflow-x-hidden bg-white md:bg-[#EDEDED]/55 md:p-2.5">
      {/* Authentic phone bezel frame on md+/desktop; borderless full-width native chat on mobile */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#F5F5F5] md:rounded-[22px] md:border-[3px] md:border-[#38332E] md:shadow-md">
        {/* Status bar / phone top */}
        <div className="flex shrink-0 items-center justify-between gap-2 bg-[#1E4D3B] px-3 py-2 text-[#FAF6EE] md:px-4">
          {activeThread ? (
            <button
              type="button"
              onClick={() => setActiveThreadGuid(null)}
              className="inline-flex min-h-[32px] shrink-0 cursor-pointer items-center gap-0.5 text-xs font-medium hover:opacity-85 md:min-h-0"
            >
              <ChevronLeft className="h-4 w-4" />
              返回
            </button>
          ) : (
            <span className="shrink-0 text-xs font-bold tracking-wide">师讯通</span>
          )}
          <span className="min-w-0 truncate px-2 text-xs font-semibold">
            {activeThread ? activeThread.title : activeTabDef.label}
          </span>
          <span className="shrink-0 text-[10px] opacity-80 tabular-nums">{world.clock.year}</span>
        </div>

        {/* Thread detail view */}
        {activeThread ? (
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 overflow-y-auto bg-[#EDEDED] px-3 py-3 space-y-2.5">
              {/* Role info banner */}
              <div className="text-center">
                <span className="inline-flex items-center gap-1 rounded-full bg-black/8 px-2.5 py-0.5 text-[10px] text-[#5E5E5E]">
                  {activeThread.channel === 'family_dm' && (
                    <Heart className="h-2.5 w-2.5 text-[#D64545]" />
                  )}
                  {activeThread.senderName} · {activeThread.senderRole}
                </span>
              </div>

              {activeThread.headlineRuleNote && (
                <div className="rounded-xl border border-[#C28A52]/60 bg-[#FDF0C7] px-3 py-2 text-[11px] leading-relaxed text-[#5C4E3E]">
                  <span className="font-bold text-[#8A5A00]">政策影响：</span>
                  {activeThread.headlineRuleNote}
                </div>
              )}

              {activeThread.messages.map((msg, idx) => {
                if (msg.isSystem) {
                  return (
                    <div key={idx} className="text-center">
                      <span className="inline-block rounded bg-black/8 px-2 py-0.5 text-[10px] text-[#666]">
                        {msg.text}
                      </span>
                    </div>
                  );
                }

                if (msg.isMe) {
                  return (
                    <div key={idx} className="flex justify-end gap-2">
                      <div className="max-w-[85%] min-w-0 sm:max-w-[82%]">
                        <div className="break-words rounded-xl rounded-tr-xs bg-[#07C160] px-3 py-2 text-xs leading-relaxed text-white shadow-xs">
                          {msg.text}
                        </div>
                        <div className="mt-0.5 text-right text-[9px] text-[#888]">
                          {msg.timeLabel}
                        </div>
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={idx} className="flex items-start gap-2">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#1E4D3B] text-[11px] font-bold text-[#FAF6EE]">
                      {msg.sender.slice(0, 1)}
                    </div>
                    <div className="max-w-[82%] min-w-0 sm:max-w-[80%]">
                      <div className="mb-0.5 truncate text-[10px] text-[#777]">{msg.sender}</div>
                      <div className="break-words rounded-xl rounded-tl-xs border border-[#E2E2E2] bg-white px-3 py-2 text-xs leading-relaxed text-[#222] shadow-xs">
                        {msg.text}
                      </div>
                      <div className="mt-0.5 text-[9px] text-[#999]">{msg.timeLabel}</div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Reply choices footer */}
            <div className="shrink-0 border-t border-[#DCDCDC] bg-[#F7F7F7] p-2.5">
              {activeThread.resolved || !activeThread.choices || activeThread.choices.length === 0 ? (
                <div className="flex items-center justify-center gap-1.5 py-1 text-[11px] text-[#6E6254]">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#07C160]" />
                  {activeThread.channel === 'edu_news' ? '已阅政策简报' : '已完成回复'}
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="text-[10px] font-medium text-[#777]">选择你的回复：</div>
                  {activeThread.choices.map((choice) => {
                    const isBribeAccept = choice.ethicsFlag === 'accepted_bribe';
                    const isBribeRefuse = choice.ethicsFlag === 'refused_bribe';
                    return (
                      <button
                        key={choice.id}
                        type="button"
                        onClick={() =>
                          onDispatch({
                            type: 'REPLY_WECHAT',
                            threadGuid: activeThread.guid,
                            choiceId: choice.id,
                          })
                        }
                        className={`flex min-h-[42px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium transition md:min-h-0 ${
                          isBribeAccept
                            ? 'border-[#E7B5B0] bg-[#FFF5F5] text-[#9E2A2B] hover:bg-[#FCE8E6]'
                            : isBribeRefuse
                              ? 'border-[#A7DFC0] bg-[#EFFBF4] text-[#156A3C] hover:bg-[#E0F7EA]'
                              : 'border-[#DCDCDC] bg-white text-[#222] hover:border-[#07C160] hover:bg-[#EFFBF4]'
                        }`}
                      >
                        <span className="min-w-0 break-words leading-snug">{choice.label}</span>
                        {isBribeAccept && (
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-[#FCE8E6] px-1.5 py-0.5 text-[10px] font-bold text-[#B52B2B]">
                            <ShieldAlert className="h-3 w-3" />
                            师德风险
                          </span>
                        )}
                        {isBribeRefuse && (
                          <span className="shrink-0 rounded bg-[#E0F7EA] px-1.5 py-0.5 text-[10px] font-bold text-[#156A3C]">
                            廉洁正气
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Thread list view */
          <div className="flex-1 overflow-y-auto bg-white divide-y divide-[#EFEFEF]">
            {threadsForTab.length === 0 ? (
              <div className="px-4 py-12 text-center text-xs text-[#999]">
                本频道暂时风平浪静
              </div>
            ) : (
              threadsForTab.map((thread) => {
                const lastMsg = thread.messages[thread.messages.length - 1];
                const isNews = thread.channel === 'edu_news';
                return (
                  <button
                    key={thread.guid}
                    type="button"
                    onClick={() => openThread(thread)}
                    className={`flex w-full cursor-pointer items-start gap-2.5 px-3 py-2.5 text-left transition hover:bg-[#F5F8F6] ${
                      isNews ? 'bg-[#FFFDF5]' : ''
                    }`}
                  >
                    <div className="relative shrink-0">
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-lg text-xs font-bold text-white ${
                          isNews
                            ? 'bg-[#D64545]'
                            : thread.channel === 'parent_group'
                              ? 'bg-[#07C160]'
                              : thread.channel === 'work_group'
                                ? 'bg-[#1E4D3B]'
                                : thread.channel === 'alumni_dm'
                                  ? 'bg-[#C28A52]'
                                  : 'bg-[#355070]'
                        }`}
                      >
                        {isNews ? '闻' : thread.senderName.slice(0, 1)}
                      </div>
                      {thread.unread && (
                        <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#D64545]" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-bold text-[#222]">
                          {thread.title}
                        </span>
                        <span className="shrink-0 text-[10px] text-[#999] tabular-nums">
                          {thread.yearCreated}
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-[#666]">
                        {lastMsg ? lastMsg.text : thread.senderRole}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {thread.headlineRuleNote && (
                          <span className="rounded bg-[#FDF0C7] px-1.5 py-0.5 text-[10px] font-medium text-[#8A5A00]">
                            规则变化
                          </span>
                        )}
                        {!thread.resolved && thread.choices && thread.choices.length > 0 && (
                          <span className="rounded bg-[#FCE8E6] px-1.5 py-0.5 text-[10px] font-semibold text-[#B52B2B]">
                            待回复
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        )}

        {/* Bottom channel tab bar inside phone */}
        <div className="grid shrink-0 grid-cols-5 border-t border-[#DCDCDC] bg-[#F7F7F7] py-1">
          {CHANNEL_TABS.map((tab) => {
            const unread = world.wechatThreads.filter(
              (t) => tab.match(t.channel) && t.unread,
            ).length;
            const active = channelTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setChannelTab(tab.id);
                  setActiveThreadGuid(null);
                }}
                className={`relative flex min-h-[44px] cursor-pointer flex-col items-center justify-center gap-0.5 whitespace-nowrap py-1 text-[10px] font-medium transition md:min-h-0 ${
                  active ? 'text-[#07C160]' : 'text-[#666] hover:text-[#222]'
                }`}
              >
                <div className="relative">
                  {tab.icon}
                  {unread > 0 && (
                    <span className="absolute -right-2 -top-1.5 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-[#D64545] px-0.5 text-[9px] font-bold text-white tabular-nums">
                      {unread}
                    </span>
                  )}
                </div>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
