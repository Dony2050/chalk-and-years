import type {
  CareerTrack,
  CardCategory,
  CardDuelType,
  GameMode,
  HousingTier,
  NPCRelation,
  ProfessionalSkills,
  SceneId,
  SchoolStage,
  SchoolTier,
  Season,
  StoryletCategory,
  StudentFamilyType,
  StudentLiveState,
  SubjectId,
  TimeOfDay,
  TitleRank,
  WeatherType,
  WeChatChannel,
} from '@/engine/types';

export const SCENE_LABELS: Record<SceneId, string> = {
  classroom: '教室',
  office: '办公室',
  courtyard: '操场',
  home: '家',
};

export const STAGE_LABELS: Record<SchoolStage, string> = {
  primary: '小学',
  middle: '初中',
  high: '高中',
};

export const SCHOOL_TIER_LABELS: Record<SchoolTier, string> = {
  rural: '乡村学校',
  public_normal: '普通公办',
  key_elite: '重点名校',
  private_super: '民办名校',
};

export const SUBJECT_LABELS: Record<SubjectId, string> = {
  chinese: '语文',
  math: '数学',
  english: '英语',
  physics: '物理',
  chemistry: '化学',
  history: '历史',
  ethics: '道法',
  pe_art: '音体美',
};

export const TITLE_LABELS: Record<TitleRank, string> = {
  level3: '三级教师',
  level2: '二级教师',
  level1: '一级教师',
  senior: '高级教师',
  master: '正高级教师',
};

export const TRACK_LABELS: Record<CareerTrack, string> = {
  teaching_master: '名师教学线',
  homeroom_admin: '班主任行政线',
  research_specialist: '教研科研线',
  education_bureau: '教育局行政线',
  university_transfer: '高校青椒线',
  edu_creator: '教育自媒体线',
};

export const HOUSING_LABELS: Record<HousingTier, string> = {
  dorm: '教师宿舍',
  rental_1br: '校外一居',
  mortgage_2br: '两居婚房',
  study_3br: '学区三居',
};

export const SEASON_LABELS: Record<Season, string> = {
  spring: '春',
  summer: '夏',
  autumn: '秋',
  winter: '冬',
};

export const WEATHER_LABELS: Record<WeatherType, string> = {
  sunny: '晴朗',
  cloudy: '多云',
  rainy: '微雨',
  breeze: '清风',
  snowy: '初雪',
};

export const TIME_LABELS: Record<TimeOfDay, string> = {
  dawn: '拂晓',
  morning: '清晨',
  noon: '正午',
  afternoon: '午后',
  dusk: '黄昏',
  night: '夜晚',
};

export const PHASE_SUB_LABELS: Record<'morning_read' | 'lecture' | 'office_break' | 'evening_home', string> = {
  morning_read: '早读巡视',
  lecture: '三尺授课',
  office_break: '办公教研',
  evening_home: '归家夜读',
};

export const SKILL_LABELS: Record<keyof ProfessionalSkills, string> = {
  subject: '学科功底',
  pedagogy: '教学艺术',
  classMgmt: '班级管理',
  communication: '家校沟通',
  research: '教研科研',
  leadership: '行政领导',
};

export const SKILL_ORDER: Array<keyof ProfessionalSkills> = [
  'subject',
  'pedagogy',
  'classMgmt',
  'communication',
  'research',
  'leadership',
];

export const STUDENT_STATE_LABELS: Record<StudentLiveState, { label: string; color: string; bg: string }> = {
  listening: { label: '专心听讲', color: '#1E4D3B', bg: '#E3F0E9' },
  inspired: { label: '顿悟举手', color: '#8A5A00', bg: '#FDF0C7' },
  sleepy: { label: '犯困走神', color: '#5A556E', bg: '#EAE8F2' },
  chatting: { label: '小声议论', color: '#A34822', bg: '#FCEBE2' },
  phone: { label: '偷看手机', color: '#B52B2B', bg: '#FCE8E6' },
  confused: { label: '一脸困惑', color: '#2F5C85', bg: '#E5EFF8' },
  anxious: { label: '焦虑紧绷', color: '#8C354C', bg: '#F8E6EC' },
};

export const FALLBACK_FAMILY_LABELS: Record<StudentFamilyType, string> = {
  scholarly: '书香门第',
  tiger_parent: '鸡娃家长',
  left_behind: '留守儿童',
  low_income: '工薪拮据',
  wealthy_lax: '宽裕佛系',
  single_parent: '单亲家庭',
  busy_business: '经商忙碌',
};

export const STORYLET_CATEGORY_LABELS: Record<StoryletCategory, { label: string; color: string }> = {
  campus: { label: '校园日常', color: '#1E4D3B' },
  student: { label: '学生成长', color: '#2B674F' },
  parent: { label: '家校博弈', color: '#C28A52' },
  career: { label: '职称晋升', color: '#8C5E32' },
  era: { label: '时代变迁', color: '#D64545' },
  family: { label: '烟火人生', color: '#B45309' },
  transfer: { label: '师途抉择', color: '#375A7F' },
  alumni: { label: '桃李来信', color: '#7C4D3B' },
};

export const DUEL_TYPE_LABELS: Record<CardDuelType, string> = {
  open_class: '公开示范课',
  teaching_contest: '省市赛课评比',
  parent_meeting: '家长会现场博弈',
  title_defense: '职称评审答辩',
  crisis_hearing: '舆情投诉听证',
};

export const CARD_CATEGORY_META: Record<CardCategory, { label: string; color: string; softBg: string }> = {
  engage: { label: '导入', color: '#B4690E', softBg: '#FEF3D7' },
  mastery: { label: '讲解', color: '#1E4D3B', softBg: '#E3F0E9' },
  control: { label: '控场', color: '#355070', softBg: '#E6ECF2' },
  empathy: { label: '共情', color: '#A3485A', softBg: '#FAE9ED' },
  authority: { label: '政策', color: '#8C3B2B', softBg: '#F9EAE6' },
  recovery: { label: '护嗓', color: '#2D7D5F', softBg: '#E5F4EE' },
};

export const WECHAT_CHANNEL_LABELS: Record<WeChatChannel, string> = {
  parent_group: '家长群',
  work_group: '工作群',
  colleague_dm: '私信',
  family_dm: '家人',
  alumni_dm: '校友',
  edu_news: '头条',
};

export const NPC_ROLE_LABELS: Record<NPCRelation['role'], string> = {
  principal: '校长',
  vice_principal: '副校长',
  dept_head: '教研组长',
  mentor: '带教师傅',
  peer_rival: '竞聘同事',
  peer_friend: '教坛挚友',
  researcher: '区教研员',
  parent_rep: '家委会主任',
  partner: '伴侣',
  mother: '母亲',
  father: '父亲',
  child: '孩子',
};

export const MODE_LABELS: Record<GameMode, { label: string; desc: string; tag: string }> = {
  standard_38y: { label: '38年标准生涯', desc: '22岁初登讲台至60岁荣休，完整见证四十年教改风云', tag: '经典' },
  condensed_12y: { label: '12年精炼模式', desc: '紧凑12学年体验，快节奏通关职称评审与桃李毕业', tag: '推荐' },
  sandbox: { label: '无尽沙盒模式', desc: '无强制退休限制，随心布置校园、收集全结局与成就', tag: '自由' },
};

export const TERM_CYCLE_LABELS = [
  '上学期·开学摸底',
  '上学期·期中冲刺',
  '上学期·教研赛课',
  '上学期·期末大考',
  '寒假·休整备课',
  '下学期·春季教学',
  '下学期·期中联考',
  '下学期·家长开放日',
  '下学期·期末毕业考',
  '暑假·进修远行',
];

export function getCycleShortLabel(termIndex: number): string {
  const idx = Math.max(0, Math.min(TERM_CYCLE_LABELS.length - 1, Math.floor(termIndex)));
  return TERM_CYCLE_LABELS[idx] ?? '教学周期';
}

export function isHolidayTerm(termIndex: number): boolean {
  return termIndex === 4 || termIndex === 9;
}

export function formatMoney(amount: number): string {
  const n = Number.isFinite(amount) ? Math.round(amount) : 0;
  const sign = n < 0 ? '-' : '';
  return `${sign}¥${Math.abs(n).toLocaleString('zh-CN')}`;
}

export function formatDelta(n: number): string {
  const r = Number.isFinite(n) ? Math.round(n) : 0;
  return r > 0 ? `+${r}` : `${r}`;
}

export function safeNum(n: number | undefined, fallback = 0): number {
  return typeof n === 'number' && Number.isFinite(n) ? n : fallback;
}

export function clampPct(n: number): number {
  return Math.max(0, Math.min(100, safeNum(n, 0)));
}

export function getRoomGrade(score: number): { grade: 'C' | 'B' | 'A' | 'S'; color: string } {
  const s = safeNum(score, 0);
  if (s >= 80) return { grade: 'S', color: '#D64545' };
  if (s >= 55) return { grade: 'A', color: '#1E4D3B' };
  if (s >= 30) return { grade: 'B', color: '#B4690E' };
  return { grade: 'C', color: '#6E6254' };
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd} ${hh}:${mi}`;
}

export function getDegreeLabel(deg: 'associate' | 'bachelor' | 'master' | 'phd'): string {
  switch (deg) {
    case 'associate':
      return '大专';
    case 'bachelor':
      return '本科';
    case 'master':
      return '硕士';
    case 'phd':
      return '博士';
  }
}

export function getCostSourceLabel(src: 'class_fund' | 'school_budget' | 'personal'): string {
  switch (src) {
    case 'class_fund':
      return '班费';
    case 'school_budget':
      return '校经费';
    case 'personal':
      return '个人';
  }
}
