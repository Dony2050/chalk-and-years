import type { EndingDef } from '../engine/types';

// 36 distinct endings across legend (6), career (8), cross (6), warm (7), warning (5), hidden (4).

export const ENDINGS: EndingDef[] = [
  // ================= LEGEND (6) =================
  {
    id: 'end_grand_educator',
    title: '一代教育家',
    subtitle: '师德如山 · 桃李成蹊 · 泽被桑梓',
    category: 'legend',
    badgeColor: '#C89B3C',
    priority: 100,
    epitaph:
      '你用近四十年的粉笔灰，写出了一份超越分数的教育答卷。无论名师讲堂、期刊专著还是散落四海的毕业生，都在替你证明：教育是一棵树摇动另一棵树，一朵云推动另一朵云。',
    legacyPoints: 260,
    requirements: {
      tracks: ['teaching_master'],
      titles: ['master'],
      minReputation: 1200,
      minAwards: 8,
      minAlumni: 80,
    },
  },
  {
    id: 'end_peach_plum_world',
    title: '桃李满天下',
    subtitle: '三千弟子 · 岁岁寄春风',
    category: 'legend',
    badgeColor: '#D64545',
    priority: 75,
    epitaph:
      '荣休那天，礼堂外站满了跨越三十届的毕业生。白发医生、年轻法官、山村教师、插画家……每个人手里都捧着一枝向日葵，说“老师，我没辜负您当年的那句话”。',
    legacyPoints: 220,
    requirements: {
      minAlumni: 72,
      minReputation: 620,
    },
  },
  {
    id: 'end_mountain_lantern',
    title: '大山的燃灯者',
    subtitle: '守望乡土 · 点亮万盏星光',
    category: 'legend',
    badgeColor: '#1E4D3B',
    priority: 94,
    epitaph:
      '你把最好的青春留给了盘山小路和红砖教室，又亲手搭起了一座弥漫墨香的乡村图书室。当曾经赤脚奔跑的孩子走出大山又回来接过粉笔，灯火便再也不会熄灭。',
    legacyPoints: 240,
    requirements: {
      minRuralYears: 10,
      hasRuralLibrary: true,
      minReputation: 500,
    },
  },
  {
    id: 'end_qingbei_cradle',
    title: '清北摇篮',
    subtitle: '百炼成钢 · 名校传奇名师',
    category: 'legend',
    badgeColor: '#2B5B84',
    priority: 91,
    epitaph:
      '你的错题本在省城流传了整整两代人。无数个伏案刷题的深夜与鼓励的目光，化作一张张烫金录取通知书，照亮了百年名校的荣光长廊。',
    legacyPoints: 210,
    requirements: {
      minEliteAdmits: 18,
      minReputation: 550,
    },
  },
  {
    id: 'end_legendary_principal',
    title: '传奇名校长',
    subtitle: '治校如园 · 满园春色关不住',
    category: 'legend',
    badgeColor: '#8B2635',
    priority: 98,
    epitaph:
      '接手那座一度黯淡的校园时，你没有用冰冷KPI压垮年轻老师，而是护住每一份热情与尊严。十年后，推开校门听见的全是舒朗笑声与琅琅书声。',
    legacyPoints: 230,
    requirements: {
      isPrincipal: true,
      minReputation: 700,
      minTeachingYears: 18,
    },
  },
  {
    id: 'end_research_titan',
    title: '教研泰斗',
    subtitle: '著书立说 · 领航时代课改',
    category: 'legend',
    badgeColor: '#5E4B8B',
    priority: 97,
    epitaph:
      '你的专著摆进了全国师范生的必读书单，每一次区域教改论坛都留着前排座次。你没有离开一线，只是把一间教室的经验酿成了照亮无数教室的光。',
    legacyPoints: 220,
    requirements: {
      tracks: ['research_specialist'],
      minPapers: 10,
      hasBook: true,
      minReputation: 600,
    },
  },

  // ================= CAREER (8) =================
  {
    id: 'end_master_teacher',
    title: '特级名师',
    subtitle: '正高荣光 · 课堂如诗',
    category: 'career',
    badgeColor: '#1E4D3B',
    priority: 82,
    epitaph:
      '终于拿到那张沉甸甸的正高级聘书时，你最先想到的却是刚入职时那根写断的第一支粉笔。几十载精雕细琢，终成全省敬仰的课堂大师。',
    legacyPoints: 180,
    requirements: {
      titles: ['master'],
    },
  },
  {
    id: 'end_iron_principal',
    title: '铁腕名校长',
    subtitle: '立规明德 · 护航全校',
    category: 'career',
    badgeColor: '#9A4A3C',
    priority: 80,
    epitaph:
      '从一线班主任到全校掌舵人，你顶住过督导风浪，也修缮过操场灯火。老师们私下说：“有您在门口站着，校园心里就踏实。”',
    legacyPoints: 170,
    requirements: {
      isPrincipal: true,
    },
  },
  {
    id: 'end_senior_pillar',
    title: '校园中流砥柱',
    subtitle: '高级教师 · 稳如磐石',
    category: 'career',
    badgeColor: '#3B6E5C',
    priority: 70,
    epitaph:
      '你是每个年级最放心的“压舱石”。难带的班交给您就稳了，新入职的小年轻跟着您就安心。荣誉墙或许不必耀眼，全校都离不开这根脊梁。',
    legacyPoints: 140,
    requirements: {
      titles: ['senior'],
      minReputation: 420,
    },
  },
  {
    id: 'end_research_expert',
    title: '教科院首席专家',
    subtitle: '问渠那得清如许 · 唯有源头活水来',
    category: 'career',
    badgeColor: '#2B5B84',
    priority: 88,
    epitaph:
      '从伏案写教案到主持区域命题与课题评审，你用专业眼光帮成百上千位年轻教师看清教学的规律与美感。',
    legacyPoints: 165,
    requirements: {
      tracks: ['research_specialist'],
      minPapers: 6,
    },
  },
  {
    id: 'end_rural_guardian',
    title: '乡村守望者',
    subtitle: '十二载泥泞路 · 一世师生情',
    category: 'career',
    badgeColor: '#6B8E4E',
    priority: 74,
    epitaph:
      '身边有人进城、有人转行，你依然把早读铃守在溪边红砖房前。每逢春节，总有拎着土鸡蛋与喜糖回来的年轻人喊您一声“恩师”。',
    legacyPoints: 155,
    requirements: {
      minRuralYears: 12,
    },
  },
  {
    id: 'end_senior_homeroom',
    title: '金牌老班主任',
    subtitle: '碎碎念念 · 岁岁年年',
    category: 'career',
    badgeColor: '#C26D4A',
    priority: 68,
    epitaph:
      '一摞摞班主任工作手册堆起来比人还高，里面写满谁家孩子没吃早饭、谁高考前夜失眠。你用半生唠叨，兜住了无数摇摇晃晃的青春。',
    legacyPoints: 135,
    requirements: {
      tracks: ['homeroom_admin'],
      minAlumni: 35,
    },
  },
  {
    id: 'end_author_scholar',
    title: '著书立说者',
    subtitle: '笔耕不辍 · 留墨杏坛',
    category: 'career',
    badgeColor: '#7A5488',
    priority: 69,
    epitaph:
      '退休前最后一本书付印时，你把第一册样书放在那张用旧的书桌中央。曾经落在草稿上的零碎灵感，终究长成了可以流传给后辈的阶梯。',
    legacyPoints: 150,
    requirements: {
      hasBook: true,
    },
  },
  {
    id: 'end_model_level1',
    title: '敬业骨干教师',
    subtitle: '勤勤恳恳 · 扎实一世',
    category: 'career',
    badgeColor: '#5B7B7A',
    priority: 52,
    epitaph:
      '或许没登上过省城大礼堂领奖，但你的每一份作业都写满红笔批注，每一堂课都不曾敷衍。岁月会记住所有真诚低头做事的人。',
    legacyPoints: 105,
    requirements: {
      titles: ['level1', 'senior', 'master'],
      minTeachingYears: 10,
    },
  },

  // ================= CROSS-TRACK (6) =================
  {
    id: 'end_bureau_leader',
    title: '市局掌舵人',
    subtitle: '执笔政策 · 惠及万校',
    category: 'cross',
    badgeColor: '#4A5568',
    priority: 93,
    epitaph:
      '从黑板前走进局机关大楼，你从未忘记乡镇教室里漏风的窗棂。你推动的每一次资源均衡与减负新政，都在默默托起一座城的教育底色。',
    legacyPoints: 175,
    requirements: {
      tracks: ['education_bureau'],
      minReputation: 380,
    },
  },
  {
    id: 'end_bureau_official',
    title: '温厚教育干部',
    subtitle: '懂一线冷暖 · 守政策初心',
    category: 'cross',
    badgeColor: '#6C584C',
    priority: 71,
    epitaph:
      '因为自己淋过雨，你在拟定每一份调研表格时都会先删去三栏冗余。基层校长们最喜欢来找你汇报，因为你听得懂一线真正的难。',
    legacyPoints: 145,
    requirements: {
      tracks: ['education_bureau'],
    },
  },
  {
    id: 'end_university_prof',
    title: '高校博导 / 院长',
    subtitle: '重返大学堂 · 育得后来师',
    category: 'cross',
    badgeColor: '#5E4B8B',
    priority: 94,
    epitaph:
      '当你在师范学院讲台上教着新一代二十岁的未来教师时，总忍不住先笑一笑，讲起自己二十二岁第一次站在中小学黑板前手心出汗的早晨。',
    legacyPoints: 190,
    requirements: {
      tracks: ['university_transfer'],
      minPapers: 4,
    },
  },
  {
    id: 'end_university_lecturer',
    title: '大学青椒学者',
    subtitle: '书斋与课堂并行的自由',
    category: 'cross',
    badgeColor: '#6E5A9B',
    priority: 72,
    epitaph:
      '在中小学积攒的鲜活案例成了大学课堂最受欢迎的宝藏。你用科研梳理经验，又把理论重新送回校园土壤。',
    legacyPoints: 145,
    requirements: {
      tracks: ['university_transfer'],
    },
  },
  {
    id: 'end_edu_influencer',
    title: '国民教育大V',
    subtitle: '镜头作黑板 · 千万家庭受益',
    category: 'cross',
    badgeColor: '#C28A52',
    priority: 92,
    epitaph:
      '你走出校门围墙，用不焦虑的语言安慰了屏幕前无数疲惫的父母与迷茫的少年。原来好老师的力量，早已能越过山海抵达每一盏夜灯。',
    legacyPoints: 170,
    requirements: {
      tracks: ['edu_creator'],
      minReputation: 420,
    },
  },
  {
    id: 'end_free_creator',
    title: '独立书院创始人',
    subtitle: '不急不躁 · 自建一片小桃源',
    category: 'cross',
    badgeColor: '#B57B48',
    priority: 73,
    epitaph:
      '巷子深处的木门推开，总有朗读、绘本与微风。你用半生积累造出了理想中那座没有催促、只留好奇心的小微书院。',
    legacyPoints: 155,
    requirements: {
      tracks: ['edu_creator'],
    },
  },

  // ================= WARM LIFE (7) =================
  {
    id: 'end_happy_family',
    title: '烟火人间好归宿',
    subtitle: '教书育人 · 亦不负家中灯火',
    category: 'warm',
    badgeColor: '#D67A45',
    priority: 66,
    epitaph:
      '退休那天，伴侣牵着你走出校门，孩子拎着花束等在公交站台。你既没亏欠黑板前的学生，也温柔拥抱了自己平凡滚烫的一生。',
    legacyPoints: 145,
    requirements: {
      hasPartner: true,
      hasChild: true,
      minTeachingYears: 12,
    },
  },
  {
    id: 'end_scholarship_philanthropist',
    title: '奖学金点亮人',
    subtitle: '倾囊助学 · 绵延微光',
    category: 'warm',
    badgeColor: '#D4A351',
    priority: 75,
    epitaph:
      '你用多年稿费与积蓄在母校设下个人助学基金。每年金秋发榜时，那句“别怕学费，安心去飞”总能救起一个险些折翼的少年梦。',
    legacyPoints: 165,
    requirements: {
      hasScholarship: true,
    },
  },
  {
    id: 'end_wealthy_mentor',
    title: '富足潇洒老名师',
    subtitle: '清白攒家底 · 退休环游山海',
    category: 'warm',
    badgeColor: '#2F8F9D',
    priority: 64,
    epitaph:
      '勤恳教书、合规著作、精明理财，退休后终于背起双肩包去看雪山与大海，明信片一张张寄回曾经的教研室。',
    legacyPoints: 135,
    requirements: {
      minMoney: 600000,
    },
  },
  {
    id: 'end_tender_partner',
    title: '白首相依的守望',
    subtitle: '两盏台灯 · 半生暖意',
    category: 'warm',
    badgeColor: '#C86D7C',
    priority: 58,
    epitaph:
      '你们一起走过房贷紧巴的岁月，一起改过无数张考卷，也终于一起迎来了不用定六点十分闹钟的温柔晨光。',
    legacyPoints: 120,
    requirements: {
      hasPartner: true,
      minTeachingYears: 10,
    },
  },
  {
    id: 'end_quiet_ordinary',
    title: '平凡而伟大的守望者',
    subtitle: '一枝粉笔 · 三十载光阴',
    category: 'warm',
    badgeColor: '#7A9E9F',
    priority: 20, // Safe default catch-all ending
    epitaph:
      '千千万万中国老师中最普通的一位：嗓子哑过、委屈哭过、也无数次被孩子一句“谢谢老师”重新点亮。平凡从不代表平庸，你稳稳托住了一代人的清晨。',
    legacyPoints: 90,
    requirements: {},
  },
  {
    id: 'end_graceful_early_retire',
    title: '提前归隐山水间',
    subtitle: '功成身退 · 悠然见南山',
    category: 'warm',
    badgeColor: '#6B9080',
    priority: 50,
    epitaph:
      '你选择在还跑得动、笑得开的年纪轻轻交出教案，种花养猫读闲书，偶尔回校门口隔着铁栏看看放学的夕阳。',
    legacyPoints: 100,
    requirements: {
      minTeachingYears: 6,
    },
  },
  {
    id: 'end_fresh_chapter',
    title: '初试锋芒后的新程',
    subtitle: '讲台虽短 · 人生路长',
    category: 'warm',
    badgeColor: '#8FB2B9',
    priority: 40,
    epitaph:
      '短暂的三尺讲台经历教会了你倾听、拆解与温柔。转身走向下一段人生旅途时，那段粉笔岁月早已成为你最珍贵的底色。',
    legacyPoints: 70,
    requirements: {},
  },

  // ================= WARNING (5) =================
  {
    id: 'end_ethics_disgrace',
    title: '师德红线警示',
    subtitle: '一念之差 · 讲台蒙尘',
    category: 'warning',
    badgeColor: '#8B0000',
    priority: 120,
    epitaph:
      '一次次的侥幸与越界，终究毁掉了多年辛劳换来的信赖。走出校门那天，再没有人喊你一声老师——警钟长鸣，清白才是教育者最后的护甲。',
    legacyPoints: 20,
    requirements: {
      maxEthics: 15,
    },
  },
  {
    id: 'end_burnout_leave',
    title: '过劳早退的遗憾',
    subtitle: '灯油燃尽 · 终需歇息',
    category: 'warning',
    badgeColor: '#7F5539',
    priority: 110,
    epitaph:
      '医院诊断书静静躺在课本上。你救起了那么多孩子的分数与前途，却忘了好好照顾那个同样疲惫的自己。若能重来，记得多喝一杯温水，早睡半小时。',
    legacyPoints: 45,
    requirements: {
      maxHealth: 8,
    },
  },
  {
    id: 'end_silent_regret',
    title: '声带哑然的告别',
    subtitle: '余音渐弱 · 心灯未熄',
    category: 'warning',
    badgeColor: '#6C757D',
    priority: 85,
    epitaph:
      '医生反复劝你告别连续讲课，你只好恋恋不舍地把心爱的教室交给了年轻同事。离开讲台那一天，你的嗓音沙哑，眼神却依然清澈。',
    legacyPoints: 65,
    requirements: {
      maxHealth: 22,
      minTeachingYears: 8,
    },
  },
  {
    id: 'end_financial_squeeze',
    title: '囊中羞涩的坚守',
    subtitle: '生活重压 · 咬牙同行',
    category: 'warning',
    badgeColor: '#8D6E63',
    priority: 30,
    epitaph:
      '这半生从未大富大贵，甚至常常为房贷与账单皱眉。但翻开学生毕业那年寄来的明信片，你依然觉得这辈子没算白活。',
    legacyPoints: 75,
    requirements: {
      minTeachingYears: 10,
    },
  },
  {
    id: 'end_lonely_desk',
    title: '孤灯常伴旧黑板',
    subtitle: '倾尽校园 · 疏于人间',
    category: 'warning',
    badgeColor: '#4F6D7A',
    priority: 35,
    epitaph:
      '你把所有周末和假日都交给了考卷与竞赛，家中书桌总是安静得出奇。学生们爱戴你，只是散场时你自己也忍不住轻叹了一声。',
    legacyPoints: 80,
    requirements: {
      minTeachingYears: 20,
      minAwards: 2,
    },
  },

  // ================= HIDDEN (4) =================
  {
    id: 'end_hidden_generation_relay',
    title: '师道接力 · 薪火相传',
    subtitle: '[隐藏] 你教过的孩子，成了你的新同事',
    category: 'hidden',
    badgeColor: '#D64545',
    priority: 86,
    epitaph:
      '当年坐在后排爱顶嘴、后来却考上师范的少年，如今抱着教案站在你对面鞠躬喊“师父”。你笑着接过他递来的茶，看见了青春绕了一整圈又回到教室。',
    legacyPoints: 280,
    requirements: {
      requiredFlags: ['alumni_became_teacher'],
      minTeachingYears: 15,
    },
  },
  {
    id: 'end_hidden_triple_crown',
    title: '文心 · 仁爱 · 清风三冠王',
    subtitle: '[隐藏] 著书 × 奖学金 × 乡村图书室',
    category: 'hidden',
    badgeColor: '#B8860B',
    priority: 112,
    epitaph:
      '出版专著、设立奖学金、建起乡村图书室——你几乎以一己之力实现了教育者所能想象的全部浪漫理想。历史或许不会刻下名字，但无数人的人生因此改写。',
    legacyPoints: 350,
    requirements: {
      hasBook: true,
      hasScholarship: true,
      hasRuralLibrary: true,
    },
  },
  {
    id: 'end_hidden_rural_to_master',
    title: '从红砖平房到特级殿堂',
    subtitle: '[隐藏] 寒门燃灯者的逆袭史诗',
    category: 'hidden',
    badgeColor: '#1E4D3B',
    priority: 106,
    epitaph:
      '起步于最缺设备的乡镇小校，凭着一双手写教案和一颗滚烫的心，一路站上全省正高级特级教师的巅峰。你让每一个乡村新人看见了无限可能。',
    legacyPoints: 290,
    requirements: {
      requiredFlags: ['origin_rural_special'],
      titles: ['master'],
    },
  },
  {
    id: 'end_hidden_pure_heart_legend',
    title: '两袖清风 · 满城皆敬',
    subtitle: '[隐藏] 从未收过一分礼的传说',
    category: 'hidden',
    badgeColor: '#2E8B57',
    priority: 72,
    epitaph:
      '整整一生，没有任何一笔暗账能染黑你的名字。家长提起你时不需要压低声音，因为你站过的地方，连风都是干净的。',
    legacyPoints: 260,
    requirements: {
      requiredFlags: ['clean_hands_champion'],
      minReputation: 500,
    },
  },
];
