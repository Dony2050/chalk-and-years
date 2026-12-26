import {
  NPC_NAME_POOL,
  STUDENT_GIVEN_F,
  STUDENT_GIVEN_M,
  STUDENT_SURNAMES,
  WECHAT_SCRIPTS,
} from '../../data';
import { getCycleLabel } from '../core/Clock';
import type { EmitFn } from '../core/EventBus';
import type { SeededRNG } from '../core/SeededRNG';
import { finiteClamp } from './MotiveSystem';
import { applyStoryEffects, evaluatePrerequisites } from './QBNDirector';
import type { NPCRelation, WeChatScriptDef, WeChatThread, WorldState } from '../types';

const MAX_STORED_THREADS = 40;

function pickChineseName(rng: SeededRNG, used: Set<string>, preferGender?: 'M' | 'F'): string {
  for (let i = 0; i < 30; i++) {
    const surname = STUDENT_SURNAMES.length > 0 ? rng.pick(STUDENT_SURNAMES) : '林';
    const isMale = preferGender ? preferGender === 'M' : rng.chance(0.5);
    const pool = isMale ? STUDENT_GIVEN_M : STUDENT_GIVEN_F;
    const given = pool.length > 0 ? rng.pick(pool) : isMale ? '明轩' : '知夏';
    const full = `${surname}${given}`;
    if (!used.has(full)) {
      used.add(full);
      return full;
    }
  }
  return `周清河${used.size + 1}`;
}

function pickRoleName(
  role: NPCRelation['role'],
  rng: SeededRNG,
  used: Set<string>,
  preferGender?: 'M' | 'F',
): string {
  const pool = NPC_NAME_POOL[role] ?? [];
  const available = pool.filter((n) => !used.has(n));
  if (available.length > 0) {
    const picked = rng.pick(available);
    used.add(picked);
    return picked;
  }
  return pickChineseName(rng, used, preferGender);
}

/**
 * 生成教师身边初始 10 位核心关系人物（校领导、同事、教研员、家委、父母）。
 */
export function initNPCs(state: WorldState, rng: SeededRNG): NPCRelation[] {
  const used = new Set<string>([state.player.name]);
  const yr = state.clock.year;

  const roster: NPCRelation[] = [
    {
      guid: 'npc_principal',
      name: pickRoleName('principal', rng, used),
      role: 'principal',
      personality: '儒雅务实、看重办学口碑',
      profession: `${state.career.schoolName}校长`,
      affection: 55,
      trust: 52,
      age: rng.int(48, 57),
      metYear: yr,
      lastInteractionCycle: 0,
      statusNote: '在教师例会上对新入职的你寄予厚望。',
    },
    {
      guid: 'npc_vice_principal',
      name: pickRoleName('vice_principal', rng, used),
      role: 'vice_principal',
      personality: '雷厉风行、紧盯成绩指标',
      profession: '教学副校长',
      affection: 48,
      trust: 50,
      age: rng.int(42, 50),
      metYear: yr,
      lastInteractionCycle: 0,
      statusNote: '负责全校考勤、公开课与升学质量分析。',
    },
    {
      guid: 'npc_dept_head',
      name: pickRoleName('dept_head', rng, used),
      role: 'dept_head',
      personality: '严谨细致、乐于把关教案',
      profession: '学科教研组长',
      affection: 58,
      trust: 56,
      age: rng.int(38, 48),
      metYear: yr,
      lastInteractionCycle: 0,
      statusNote: '每周二下午组织集体备课。',
    },
    {
      guid: 'npc_mentor',
      name: pickRoleName('mentor', rng, used),
      role: 'mentor',
      personality: '春风化雨、倾囊相授',
      profession: '高级教师 · 结对师傅',
      affection: 70,
      trust: 68,
      age: rng.int(45, 56),
      metYear: yr,
      lastInteractionCycle: 0,
      statusNote: '常在你桌上留一颗润喉糖和手写听课笔记。',
    },
    {
      guid: 'npc_peer_rival',
      name: pickRoleName('peer_rival', rng, used),
      role: 'peer_rival',
      personality: '好强敏锐、教学风格凌厉',
      profession: '同年段骨干教师',
      affection: 42,
      trust: 45,
      age: state.player.age + rng.int(1, 5),
      metYear: yr,
      lastInteractionCycle: 0,
      statusNote: '和你在赛课与职称名额上既竞争又互促。',
    },
    {
      guid: 'npc_peer_friend',
      name: pickRoleName('peer_friend', rng, used),
      role: 'peer_friend',
      personality: '幽默热心、消息灵通',
      profession: '同办公室邻桌教师',
      affection: 68,
      trust: 64,
      age: state.player.age + rng.int(-2, 4),
      metYear: yr,
      lastInteractionCycle: 0,
      statusNote: '总和你分享保温杯红枣茶与校园新鲜事。',
    },
    {
      guid: 'npc_researcher',
      name: pickRoleName('researcher', rng, used),
      role: 'researcher',
      personality: '学养深厚、重视课程设计',
      profession: '区教科院教研员',
      affection: 45,
      trust: 48,
      age: rng.int(44, 55),
      metYear: yr,
      lastInteractionCycle: 0,
      statusNote: '牵头全区示范课评审与教研课题立项。',
    },
    {
      guid: 'npc_parent_rep',
      name: pickRoleName('parent_rep', rng, used),
      role: 'parent_rep',
      personality: '热心肠但对升学颇为敏感',
      profession: '家委会会长',
      affection: 52,
      trust: 50,
      age: rng.int(36, 44),
      metYear: yr,
      lastInteractionCycle: 0,
      statusNote: '积极协助班级活动，也时刻关注作业反馈。',
    },
    {
      guid: 'npc_mother',
      name: pickRoleName('mother', rng, used, 'F'),
      role: 'mother',
      personality: '温柔唠叨、心疼孩子',
      profession: '家人 · 母亲',
      affection: 88,
      trust: 92,
      age: state.player.age + 25,
      metYear: yr - state.player.age,
      lastInteractionCycle: 0,
      statusNote: '总在微信叮嘱你少喝凉水、多备胖大海。',
    },
    {
      guid: 'npc_father',
      name: pickRoleName('father', rng, used, 'M'),
      role: 'father',
      personality: '沉稳少言、默默支持',
      profession: '家人 · 父亲',
      affection: 82,
      trust: 90,
      age: state.player.age + 27,
      metYear: yr - state.player.age,
      lastInteractionCycle: 0,
      statusNote: '觉得当老师安稳体面，逢年过节常悄悄补贴你。',
    },
  ];

  state.npcs = roster;
  return roster;
}

function makeTimeLabel(state: WorldState, rng: SeededRNG): string {
  const hh = rng.int(7, 21);
  const mm = rng.pick(['05', '12', '18', '27', '34', '46', '53']);
  return `${state.clock.year} · ${String(hh).padStart(2, '0')}:${mm}`;
}

function advanceTimeLabel(prevLabel: string | undefined, addMinutes: number, fallback: string): string {
  if (!prevLabel) return fallback;
  const m = prevLabel.match(/^(.+?·\s*)(\d{1,2}):(\d{2})$/);
  if (!m) return fallback;
  const prefix = m[1] ?? '';
  const hh = Number(m[2] ?? 12);
  const mm = Number(m[3] ?? 0);
  const total = Math.min(23 * 60 + 59, hh * 60 + mm + addMinutes);
  const nextH = String(Math.floor(total / 60)).padStart(2, '0');
  const nextM = String(total % 60).padStart(2, '0');
  return `${prefix}${nextH}:${nextM}`;
}

function createThreadFromScript(
  state: WorldState,
  script: WeChatScriptDef,
  rng: SeededRNG,
): WeChatThread {
  const timeLabel = makeTimeLabel(state, rng);
  return {
    guid: `wx_${script.id}_${state.clock.totalCycles}_${rng.int(100, 999)}`,
    scriptId: script.id,
    channel: script.channel,
    senderName: script.senderName,
    senderRole: script.senderRole,
    title: script.title,
    messages: script.messages.map((m) => ({
      sender: m.sender,
      text: m.text,
      timeLabel,
      isSystem: m.isSystem,
    })),
    choices: script.choices ? script.choices.map((c) => ({ ...c })) : undefined,
    resolved: !script.choices || script.choices.length === 0,
    unread: true,
    cycleCreated: state.clock.totalCycles,
    yearCreated: state.clock.year,
    headlineRuleNote: script.headlineRuleNote,
  };
}

function pushThread(state: WorldState, thread: WeChatThread, emit: EmitFn): void {
  state.wechatThreads.unshift(thread);
  if (state.wechatThreads.length > MAX_STORED_THREADS) {
    // 保留所有未读或未解决的会话，裁剪最早的已读记录
    const keep: WeChatThread[] = [];
    for (const t of state.wechatThreads) {
      if (keep.length < MAX_STORED_THREADS || !t.resolved || t.unread) {
        keep.push(t);
      }
    }
    state.wechatThreads = keep.slice(0, MAX_STORED_THREADS + 8);
  }
  state.unreadWeChatCount = state.wechatThreads.filter((t) => t.unread).length;
  emit({ type: 'WECHAT_RECEIVED', threadGuid: thread.guid, channel: thread.channel });
}

/**
 * 新局开局预置欢迎消息：1 家长群破冰 + 1 工作群通知 + 1 当年教育头条。
 */
export function dispatchWelcomeWeChat(
  state: WorldState,
  rng: SeededRNG,
  emit: EmitFn,
): void {
  const year = state.clock.year;
  const headline = WECHAT_SCRIPTS.find(
    (s) =>
      s.isHeadline &&
      (!s.yearRange || (year >= s.yearRange[0] && year <= s.yearRange[1])),
  );

  if (headline) {
    pushThread(state, createThreadFromScript(state, headline, rng), emit);
    state.wechatCooldowns[headline.id] = state.clock.totalCycles + 999;
  } else {
    pushThread(
      state,
      {
        guid: `wx_welcome_news_${year}`,
        scriptId: 'builtin_welcome_news',
        channel: 'edu_news',
        senderName: '教育微观察',
        senderRole: '行业头条',
        title: `${year}学年秋季新学期观察`,
        messages: [
          {
            sender: '教育微观察',
            text: `新学年启程！各地中小学围绕课堂提质、师德建设与学生身心健康展开新一轮教改探索。`,
            timeLabel: `${year} · 08:30`,
          },
        ],
        resolved: true,
        unread: true,
        cycleCreated: 0,
        yearCreated: year,
        headlineRuleNote: '常规教学阶段：平衡备课深度与学生负荷是核心。',
      },
      emit,
    );
  }

  pushThread(
    state,
    {
      guid: `wx_welcome_work_${year}`,
      scriptId: 'builtin_welcome_work',
      channel: 'work_group',
      senderName: `${state.career.schoolName}教务群`,
      senderRole: '学校通知群',
      title: '欢迎新老师报到',
      messages: [
        {
          sender: '教务主任',
          text: `热烈欢迎${state.player.name}老师加入我们！课表与${state.cohort.name}花名册已放办公桌，周二下午教研会见。`,
          timeLabel: `${year} · 08:05`,
        },
      ],
      choices: [
        {
          id: 'warm_reply',
          label: '“谢谢各位前辈关照，请多指教！”',
          effects: { motives: { social: 6, mood: 4 }, npcAffection: { role: 'dept_head', delta: 5 } },
          replyBubble: '收到！各位前辈辛苦了，今后还请多多指教 🙏',
          followUpSender: '结对师傅',
          followUpText: '加油！有需要随时喊我，茶水间有胖大海。',
        },
        {
          id: 'brief_reply',
          label: '“收到，已查收课表。”',
          effects: { skills: { classMgmt: 4 }, motives: { energy: 2 } },
          replyBubble: '收到，课表和花名册已核对完毕。',
          followUpSender: '教务主任',
          followUpText: '效率挺高，不错！',
        },
      ],
      resolved: false,
      unread: true,
      cycleCreated: 0,
      yearCreated: year,
    },
    emit,
  );

  pushThread(
    state,
    {
      guid: `wx_welcome_parent_${year}`,
      scriptId: 'builtin_welcome_parent',
      channel: 'parent_group',
      senderName: `${state.cohort.name}家长群`,
      senderRole: '家校沟通群',
      title: '新学期自我介绍',
      messages: [
        {
          sender: '家委会代表',
          text: `各位家长好，本学期由${state.player.name}老师带班，大家先接龙欢迎新老师吧！`,
          timeLabel: `${year} · 19:20`,
        },
      ],
      choices: [
        {
          id: 'sincere',
          label: '发一段真诚温暖的致家长信',
          effects: {
            skills: { communication: 8 },
            reputation: 6,
            classTrust: 4,
            motives: { energy: -3, mood: 4 },
          },
          replyBubble: '各位家长好！教育的本质是慢熬的功夫，愿我们家校同心，多给孩子一点耐心与空间。',
          followUpSender: '林爸爸',
          followUpText: '老师说得真实在！支持您 👍',
        },
        {
          id: 'rules',
          label: '先立下清晰的群沟通与作息边界',
          effects: {
            skills: { classMgmt: 8 },
            motives: { stress: -5 },
            npcAffection: { role: 'parent_rep', delta: -2 },
          },
          replyBubble: '各位好，为保证课堂与备课质量，群内每晚21点后非紧急事宜次日回复，感谢理解。',
          followUpSender: '家委会代表',
          followUpText: '好的老师，我们会提醒大家尽量早点联系。',
        },
      ],
      resolved: false,
      unread: true,
      cycleCreated: 0,
      yearCreated: year,
    },
    emit,
  );
}

function isScriptEligible(state: WorldState, s: WeChatScriptDef): boolean {
  const readyCycle = state.wechatCooldowns[s.id] ?? -1;
  if (state.clock.totalCycles < readyCycle) return false;
  if (s.yearRange && (state.clock.year < s.yearRange[0] || state.clock.year > s.yearRange[1])) {
    return false;
  }
  if (s.channel === 'alumni_dm' && state.alumni.length === 0) return false;
  if (s.prerequisites && !evaluatePrerequisites(state, s.prerequisites)) return false;
  return true;
}

/**
 * 每周期派发 1–2 条微信消息（含时代新闻头条、家长群/工作群互动、师德红包考验等）。
 */
export function dispatchWeChatForCycle(
  state: WorldState,
  rng: SeededRNG,
  emit: EmitFn,
): void {
  const cycle = state.clock.totalCycles;
  let dispatched = 0;

  // 新学年或符合年份的头条新闻优先推送
  const headlines = WECHAT_SCRIPTS.filter((s) => s.isHeadline && isScriptEligible(state, s));
  if (headlines.length > 0 && (state.clock.termIndex === 0 || rng.chance(0.35))) {
    const picked = rng.pick(headlines);
    pushThread(state, createThreadFromScript(state, picked, rng), emit);
    state.wechatCooldowns[picked.id] = cycle + (picked.cooldownCycles ?? 999);
    dispatched++;
  }

  // 常规交互群聊/私信
  const normalPool = WECHAT_SCRIPTS.filter((s) => !s.isHeadline && isScriptEligible(state, s));
  const wantCount = rng.chance(0.55) ? 2 : 1;
  for (let i = 0; i < wantCount && normalPool.length > 0 && dispatched < 2; i++) {
    const totalWeight = normalPool.reduce((acc, s) => acc + Math.max(0.2, s.weight ?? 1), 0);
    let r = rng.next() * totalWeight;
    let pickIdx = 0;
    for (let j = 0; j < normalPool.length; j++) {
      r -= Math.max(0.2, normalPool[j]?.weight ?? 1);
      if (r <= 0) {
        pickIdx = j;
        break;
      }
    }
    const chosen = normalPool.splice(pickIdx, 1)[0];
    if (!chosen) break;
    pushThread(state, createThreadFromScript(state, chosen, rng), emit);
    state.wechatCooldowns[chosen.id] = cycle + Math.max(6, chosen.cooldownCycles ?? 12);
    dispatched++;
  }

  if (dispatched > 0) {
    emit({ type: 'SFX', sfx: 'wechat' });
  }
}

export function replyToWeChat(
  state: WorldState,
  threadGuid: string,
  choiceId: string,
  rng: SeededRNG,
  emit: EmitFn,
): boolean {
  const thread = state.wechatThreads.find((t) => t.guid === threadGuid);
  if (!thread || thread.resolved || !thread.choices) return false;

  const choice = thread.choices.find((c) => c.id === choiceId);
  if (!choice) return false;

  const lastTimeLabel = thread.messages[thread.messages.length - 1]?.timeLabel;
  const replyTimeLabel = advanceTimeLabel(lastTimeLabel, rng.int(1, 3), makeTimeLabel(state, rng));
  thread.messages.push({
    sender: state.player.name,
    text: choice.replyBubble,
    timeLabel: replyTimeLabel,
    isMe: true,
  });

  if (choice.followUpText) {
    const followUpTimeLabel = advanceTimeLabel(replyTimeLabel, rng.int(1, 2), replyTimeLabel);
    thread.messages.push({
      sender: choice.followUpSender ?? thread.senderName,
      text: choice.followUpText,
      timeLabel: followUpTimeLabel,
    });
  }

  const badges = applyStoryEffects(state, choice.effects, rng, emit);

  if (choice.ethicsFlag === 'accepted_bribe') {
    state.player.bribeFlags += 1;
    if (choice.effects.ethics === undefined) {
      state.player.ethics = finiteClamp(state.player.ethics - 12, 0, 100, state.player.ethics);
    }
    emit({ type: 'TOAST', text: '收受礼品已触碰师德风险红线！', tone: 'danger' });
    emit({ type: 'SFX', sfx: 'warn' });
  } else if (choice.ethicsFlag === 'refused_bribe') {
    state.stats.bribesRefused += 1;
    if (choice.effects.ethics === undefined) {
      state.player.ethics = finiteClamp(state.player.ethics + 4, 0, 100, state.player.ethics);
    }
    emit({ type: 'TOAST', text: '婉拒家长红包，守住了从教底线（师德提升）！', tone: 'success' });
    emit({ type: 'SFX', sfx: 'click' });
  } else {
    emit({ type: 'SFX', sfx: 'click' });
  }

  thread.resolved = true;
  thread.unread = false;
  state.unreadWeChatCount = state.wechatThreads.filter((t) => t.unread).length;

  // 写入简短履历日志
  if (badges.length > 0) {
    state.lifeLog.unshift({
      id: `log_wx_${state.clock.totalCycles}_${rng.int(100, 999)}`,
      year: state.clock.year,
      age: state.player.age,
      cycleLabel: getCycleLabel(state.clock.termIndex),
      category: 'life',
      text: `回复【${thread.title}】：${badges.slice(0, 3).join(' · ')}`,
    });
    if (state.lifeLog.length > 160) state.lifeLog.length = 160;
  }

  return true;
}

export function markThreadRead(state: WorldState, threadGuid: string): void {
  const thread = state.wechatThreads.find((t) => t.guid === threadGuid);
  if (!thread) return;
  if (thread.unread) {
    thread.unread = false;
    state.unreadWeChatCount = state.wechatThreads.filter((t) => t.unread).length;
  }
}
