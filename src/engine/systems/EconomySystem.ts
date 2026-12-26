import { getCareerTrack, getHousing, getSchoolTemplate, getTitleRank } from '../../data';
import type { EmitFn } from '../core/EventBus';
import type {
  HousingTier,
  SalarySlip,
  SmartObjectDef,
  TitleRank,
  WorldState,
} from '../types';

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function finiteRound(v: number): number {
  return Number.isFinite(v) ? Math.round(v) : 0;
}

function pushLog(
  state: WorldState,
  category: 'economy' | 'life' | 'milestone',
  text: string,
  highlight = false,
): void {
  state.lifeLog.push({
    id: `log_${state.clock.totalCycles}_${state.lifeLog.length}`,
    year: state.clock.year,
    age: state.player.age,
    cycleLabel: `第${state.clock.termIndex + 1}周期`,
    category,
    text,
    highlight,
  });
  if (state.lifeLog.length > 160) {
    state.lifeLog.splice(0, state.lifeLog.length - 160);
  }
}

const FALLBACK_BASE_POST: Record<TitleRank, number> = {
  level3: 2800,
  level2: 3500,
  level1: 4600,
  senior: 6600,
  master: 9500,
};

const HOUSING_ORDER: HousingTier[] = ['dorm', 'rental_1br', 'mortgage_2br', 'study_3br'];

const FALLBACK_HOUSING: Record<
  HousingTier,
  { name: string; purchasePrice: number; downPayment: number; monthlyRent: number; monthlyMortgage: number }
> = {
  dorm: { name: '学校单身宿舍', purchasePrice: 0, downPayment: 0, monthlyRent: 0, monthlyMortgage: 0 },
  rental_1br: { name: '城区合租/一居室', purchasePrice: 0, downPayment: 0, monthlyRent: 1600, monthlyMortgage: 0 },
  mortgage_2br: { name: '刚需两居婚房', purchasePrice: 820000, downPayment: 180000, monthlyRent: 0, monthlyMortgage: 3800 },
  study_3br: { name: '书香大三居/学区房', purchasePrice: 1480000, downPayment: 380000, monthlyRent: 0, monthlyMortgage: 6000 },
};

export function computeSalarySlip(state: WorldState): SalarySlip {
  const titleDef = getTitleRank(state.career.titleRank);
  const school = getSchoolTemplate(state.career.schoolId);
  const trackDef = getCareerTrack(state.career.track);
  const housingDef = getHousing(state.player.housing) ?? FALLBACK_HOUSING[state.player.housing];

  const basePostRaw = titleDef?.basePostSalary ?? FALLBACK_BASE_POST[state.career.titleRank];
  const basePost = finiteRound(clamp(basePostRaw, 2200, 14000));
  const seniority = finiteRound(clamp(state.career.yearsTeaching, 0, 45) * 110);

  const stagePerfFactor =
    state.career.stage === 'high' ? 1.12 : state.career.stage === 'middle' ? 1.05 : 1.0;
  const trackMult = clamp(trackDef?.salaryMultiplier ?? 1.0, 0.8, 1.85);
  const perfBase = finiteRound(2200 * stagePerfFactor * trackMult);
  const evalMult = Number(clamp(state.career.lastEvalMult, 0.75, 1.45).toFixed(2));
  const schoolMult = Number(clamp(school?.salaryMult ?? 1.0, 0.75, 2.2).toFixed(2));

  const perfIncome = finiteRound(perfBase * evalMult * schoolMult);

  const homeroomAllowance = state.career.isHomeroom
    ? state.career.schoolTier === 'private_super'
      ? 1500
      : state.career.schoolTier === 'key_elite'
        ? 1000
        : state.career.schoolTier === 'rural'
          ? 700
          : 850
    : 0;

  const ruralSubsidy =
    state.career.schoolTier === 'rural'
      ? finiteRound(clamp(school?.ruralSubsidy ?? 950, 600, 2200))
      : 0;

  const isHoliday = state.clock.termIndex === 4 || state.clock.termIndex === 9;
  const afterSchoolBase = school?.afterSchoolPay ?? 500;
  const afterSchoolPay = isHoliday
    ? 0
    : finiteRound(
        clamp(afterSchoolBase * (1 + clamp(state.career.policyModifiers.afterSchoolBonus, -0.5, 1.0)), 0, 2500),
      );

  // 稳定副收入/津贴：出版版税、高校津贴、教研创作者变现等
  let sideIncome = 0;
  if (state.career.bookPublished) sideIncome += 650;
  if (state.career.track === 'edu_creator') {
    sideIncome += finiteRound(900 + clamp(state.player.reputation, 0, 2000) * 1.4);
  } else if (state.career.track === 'university_transfer') {
    sideIncome += 750;
  } else if (state.career.track === 'education_bureau') {
    sideIncome += 550;
  }
  sideIncome = finiteRound(clamp(sideIncome, 0, 8000));

  const grossIncome =
    basePost +
    seniority +
    perfIncome +
    homeroomAllowance +
    ruralSubsidy +
    afterSchoolPay +
    sideIncome;

  // 阶梯生活支出：早期轻便 -> 中期房贷育儿 -> 后期父母康养与品质生活
  const age = clamp(state.player.age, 18, 80);
  const livingExpense = finiteRound(
    1450 +
      (age >= 28 ? 350 : 0) +
      (age >= 42 ? 300 : 0) +
      (state.career.schoolTier === 'key_elite' || state.career.schoolTier === 'private_super'
        ? 280
        : state.career.schoolTier === 'rural'
          ? -250
          : 0),
  );

  let housingCost = 0;
  if (state.player.housing === 'rental_1br') {
    housingCost = finiteRound(clamp(housingDef.monthlyRent, 800, 4500));
  } else if (state.player.housing === 'mortgage_2br' || state.player.housing === 'study_3br') {
    if (state.player.debt > 0) {
      housingCost = finiteRound(Math.min(state.player.debt, clamp(housingDef.monthlyMortgage, 1500, 9500)));
    } else {
      housingCost = state.player.housing === 'study_3br' ? 550 : 350; // 物业与维护费
    }
  }

  let familyExpense = 0;
  if (state.player.hasPartner) {
    // 伴侣通常也有收入，仅记共同生活净分摊
    familyExpense += 420;
  }
  if (state.player.hasChild) {
    const childAge = state.player.childAge;
    if (childAge < 6) familyExpense += 950;
    else if (childAge < 18) familyExpense += 1250;
    else if (childAge <= 22) familyExpense += 1600;
    else familyExpense += 150;
  }

  const medicalOrCare = finiteRound(
    (state.player.parentsHealth < 72 ? (72 - state.player.parentsHealth) * 14 : 120) +
      (state.player.motives.health < 55 ? (55 - state.player.motives.health) * 14 : 0) +
      (age >= 50 ? (age - 48) * 30 : 0),
  );

  // 五险一金 + 个税（简化合理区间）
  const taxAndInsurance = finiteRound(grossIncome * 0.14);

  const totalOut = livingExpense + housingCost + familyExpense + medicalOrCare + taxAndInsurance;
  const netChange = finiteRound(grossIncome - totalOut);

  const breakdownParts: string[] = [];
  if (homeroomAllowance > 0) breakdownParts.push('含班主任津贴');
  if (ruralSubsidy > 0) breakdownParts.push('含乡村补贴');
  if (afterSchoolPay > 0) breakdownParts.push('含课后延时');
  if (state.player.debt > 0 && housingCost > 0) breakdownParts.push('含房贷本息');
  if (state.player.hasChild) breakdownParts.push('含育儿支出');
  if (isHoliday) breakdownParts.push('寒暑假带薪发放');

  return {
    year: state.clock.year,
    cycle: state.clock.totalCycles,
    basePost,
    seniority,
    perfBase,
    evalMult,
    schoolMult,
    homeroomAllowance,
    ruralSubsidy,
    afterSchoolPay,
    sideIncome,
    grossIncome,
    livingExpense,
    housingCost,
    familyExpense,
    medicalOrCare,
    taxAndInsurance,
    netChange,
    breakdownNote: breakdownParts.length > 0 ? breakdownParts.join(' · ') : '常规月度收支',
  };
}

export function applyCycleEconomy(state: WorldState, emit: EmitFn): SalarySlip {
  const slip = computeSalarySlip(state);

  // 先扣房贷本金（保留适当利息成分：每次还贷计 72% 冲抵本金，剩余为利息）
  if (
    state.player.debt > 0 &&
    (state.player.housing === 'mortgage_2br' || state.player.housing === 'study_3br')
  ) {
    const housingDef = getHousing(state.player.housing) ?? FALLBACK_HOUSING[state.player.housing];
    const normalPayment = finiteRound(clamp(housingDef.monthlyMortgage, 1500, 9500));
    const principalPaid =
      state.player.debt <= normalPayment
        ? state.player.debt
        : Math.min(state.player.debt, Math.max(1, Math.round(slip.housingCost * 0.72)));
    state.player.debt = Math.max(0, state.player.debt - principalPaid);
    if (state.player.debt === 0) {
      pushLog(state, 'milestone', '最后一笔房贷顺利结清，终于无债一身轻！', true);
      state.timeline.push({
        year: state.clock.year,
        age: state.player.age,
        title: '房贷提前结清',
        detail: `【${getHousing(state.player.housing)?.name ?? '住宅'}】彻底归属自己，从此家庭财务更从容。`,
        icon: '🏡',
      });
      emit({ type: 'TOAST', text: '恭喜！房贷已全部还清！', tone: 'success' });
    }
  }

  state.player.money = clamp(state.player.money + slip.netChange, -200000, 99999999);
  state.lastSalarySlip = slip;
  state.salaryHistory.unshift(slip);
  if (state.salaryHistory.length > 40) {
    state.salaryHistory.length = 40;
  }

  if (state.player.money < 0) {
    state.player.motives.stress = clamp(state.player.motives.stress + 4, 0, 100);
    pushLog(state, 'economy', `账户结余告急（当前 ¥${state.player.money.toLocaleString()}），建议控制开销或兼职过渡。`);
    emit({ type: 'TOAST', text: '个人账户出现透支，请注意财务健康！', tone: 'warning' });
  }

  emit({ type: 'STATE_CHANGED', reason: 'economy_cycle' });
  return slip;
}

export function upgradeHousing(
  state: WorldState,
  target: HousingTier,
  emit: EmitFn,
): boolean {
  const currentIdx = HOUSING_ORDER.indexOf(state.player.housing);
  const targetIdx = HOUSING_ORDER.indexOf(target);
  if (targetIdx < 0 || targetIdx <= currentIdx) {
    emit({ type: 'TOAST', text: '请选择比当前更高档次的住房。', tone: 'info' });
    return false;
  }

  const targetDef = getHousing(target) ?? FALLBACK_HOUSING[target];
  const oldDef = getHousing(state.player.housing) ?? FALLBACK_HOUSING[state.player.housing];

  let upfrontCost = targetDef.downPayment;
  if (target === 'rental_1br') {
    upfrontCost = targetDef.monthlyRent;
  } else if (oldDef.purchasePrice > 0 && state.player.debt < oldDef.purchasePrice) {
    // 置换旧房折算部分净值抵扣首付
    const equityCredit = Math.round((oldDef.purchasePrice - state.player.debt) * 0.45);
    upfrontCost = Math.max(Math.round(targetDef.downPayment * 0.25), targetDef.downPayment - equityCredit);
  }

  if (state.player.money < upfrontCost) {
    emit({
      type: 'TOAST',
      text: `存款不足：${targetDef.name}需预付 ¥${upfrontCost.toLocaleString()}`,
      tone: 'warning',
    });
    return false;
  }

  state.player.money = clamp(state.player.money - upfrontCost, -200000, 99999999);
  state.player.housing = target;
  state.player.debt = Math.max(0, targetDef.purchasePrice - targetDef.downPayment);
  state.player.motives.mood = clamp(state.player.motives.mood + 14, 0, 100);
  state.player.motives.stress = clamp(state.player.motives.stress - 6, 0, 100);

  pushLog(
    state,
    'milestone',
    `搬入【${targetDef.name}】（预付 ¥${upfrontCost.toLocaleString()}${state.player.debt > 0 ? `，房贷余 ¥${state.player.debt.toLocaleString()}` : ''}）。`,
    true,
  );
  if (target === 'mortgage_2br' || target === 'study_3br') {
    state.timeline.push({
      year: state.clock.year,
      age: state.player.age,
      title: `安家${targetDef.name}`,
      detail: `奋斗多年终于在这座城市拥有一盏属于自己的温暖灯火。`,
      icon: '🏠',
    });
  }

  emit({ type: 'SFX', sfx: 'coin' });
  emit({ type: 'TOAST', text: `已升级住房至【${targetDef.name}】`, tone: 'success' });
  emit({ type: 'STATE_CHANGED', reason: 'housing_upgraded' });
  return true;
}

export function purchaseLifeGoal(
  state: WorldState,
  goal: 'publish_book' | 'scholarship' | 'rural_library' | 'health_check' | 'family_trip',
  emit: EmitFn,
): boolean {
  switch (goal) {
    case 'publish_book': {
      const cost = 38000;
      if (state.career.bookPublished) {
        emit({ type: 'TOAST', text: '个人教育专著已出版并持续发放版税。', tone: 'info' });
        return false;
      }
      if (state.player.skills.research < 220 && state.career.papers < 1) {
        emit({ type: 'TOAST', text: '需教研科研 ≥ 220 或至少发表 1 篇论文方可出书。', tone: 'warning' });
        return false;
      }
      if (state.player.money < cost) {
        emit({ type: 'TOAST', text: `出版专著需费用 ¥${cost.toLocaleString()}。`, tone: 'warning' });
        return false;
      }
      state.player.money -= cost;
      state.career.bookPublished = true;
      state.career.awards += 1;
      state.player.reputation = clamp(state.player.reputation + 90, 0, 99999);
      state.player.motives.mood = clamp(state.player.motives.mood + 18, 0, 100);
      state.player.motives.stress = clamp(state.player.motives.stress - 8, 0, 100);
      if (!state.flags.includes('book_published')) state.flags.push('book_published');
      state.timeline.push({
        year: state.clock.year,
        age: state.player.age,
        title: '出版个人教育专著',
        detail: '将多年讲台心得凝结成册，并开始持续获得版税收入。',
        icon: '📚',
      });
      pushLog(state, 'milestone', '个人教育专著正式出版！声望 +90，每周期新增版税 ¥650。', true);
      emit({ type: 'SFX', sfx: 'fanfare' });
      emit({ type: 'TOAST', text: '教育专著成功出版！声望 +90', tone: 'success' });
      break;
    }

    case 'scholarship': {
      const cost = 120000;
      if (state.career.scholarshipEstablished) {
        emit({ type: 'TOAST', text: '个人助学奖学金已设立运行中。', tone: 'info' });
        return false;
      }
      if (state.player.money < cost) {
        emit({ type: 'TOAST', text: `设立奖学金需资金 ¥${cost.toLocaleString()}。`, tone: 'warning' });
        return false;
      }
      state.player.money -= cost;
      state.career.scholarshipEstablished = true;
      state.player.reputation = clamp(state.player.reputation + 135, 0, 99999);
      state.player.ethics = clamp(state.player.ethics + 10, 0, 100);
      state.stats.ruralStudentsHelped += 10;
      state.player.motives.mood = clamp(state.player.motives.mood + 20, 0, 100);
      if (!state.flags.includes('scholarship_established')) {
        state.flags.push('scholarship_established');
      }
      state.timeline.push({
        year: state.clock.year,
        age: state.player.age,
        title: '设立个人奖学金',
        detail: `以个人名义捐资 ¥${cost.toLocaleString()}，资助寒门学子追梦。`,
        icon: '🎖️',
      });
      pushLog(state, 'milestone', '捐资设立个人助学奖学金，受助学子致信表达感激！', true);
      emit({ type: 'SFX', sfx: 'fanfare' });
      emit({ type: 'TOAST', text: '个人助学奖学金正式设立！', tone: 'success' });
      break;
    }

    case 'rural_library': {
      const cost = 85000;
      if (state.career.ruralLibraryBuilt) {
        emit({ type: 'TOAST', text: '乡村公益图书室已建成开放。', tone: 'info' });
        return false;
      }
      if (state.player.money < cost) {
        emit({ type: 'TOAST', text: `援建乡村图书室需 ¥${cost.toLocaleString()}。`, tone: 'warning' });
        return false;
      }
      state.player.money -= cost;
      state.career.ruralLibraryBuilt = true;
      state.player.reputation = clamp(state.player.reputation + 115, 0, 99999);
      state.player.ethics = clamp(state.player.ethics + 12, 0, 100);
      state.stats.ruralStudentsHelped += 16;
      state.player.motives.mood = clamp(state.player.motives.mood + 22, 0, 100);
      if (!state.flags.includes('rural_library_built')) state.flags.push('rural_library_built');
      state.timeline.push({
        year: state.clock.year,
        age: state.player.age,
        title: '捐建乡村公益图书室',
        detail: '两千册童书与百科落户山村小学，为孩子打开看见世界的窗。',
        icon: '🏫',
      });
      pushLog(state, 'milestone', '乡村公益图书室剪彩落成，山里孩子们排着队借阅新书。', true);
      emit({ type: 'SFX', sfx: 'fanfare' });
      emit({ type: 'TOAST', text: '乡村公益图书室建成开放！', tone: 'success' });
      break;
    }

    case 'health_check': {
      const cost = 3500;
      if (state.player.money < cost) {
        emit({ type: 'TOAST', text: `全面体检与咽喉调理需 ¥${cost.toLocaleString()}。`, tone: 'warning' });
        return false;
      }
      state.player.money -= cost;
      state.player.motives.health = clamp(state.player.motives.health + 24, 0, 100);
      state.player.motives.stress = clamp(state.player.motives.stress - 12, 0, 100);
      state.player.motives.mood = clamp(state.player.motives.mood + 6, 0, 100);
      state.player.parentsHealth = clamp(state.player.parentsHealth + 10, 0, 100);
      pushLog(state, 'life', '带自己和家人完成全面体检与声带护理，身体状态明显改善。');
      emit({ type: 'SFX', sfx: 'coin' });
      emit({ type: 'TOAST', text: '体检与调理完成：健康 +24，父母康养 +10', tone: 'success' });
      break;
    }

    case 'family_trip': {
      const cost = 9500;
      if (state.player.money < cost) {
        emit({ type: 'TOAST', text: `全家旅行需 ¥${cost.toLocaleString()}。`, tone: 'warning' });
        return false;
      }
      state.player.money -= cost;
      state.player.motives.mood = clamp(state.player.motives.mood + 24, 0, 100);
      state.player.motives.stress = clamp(state.player.motives.stress - 28, 0, 100);
      state.player.motives.energy = clamp(state.player.motives.energy + 22, 0, 100);
      state.player.motives.social = clamp(state.player.motives.social + 15, 0, 100);
      for (const npc of state.npcs) {
        if (npc.role === 'partner' || npc.role === 'child' || npc.role === 'mother' || npc.role === 'father') {
          npc.affection = clamp(npc.affection + 8, 0, 100);
        }
      }
      pushLog(state, 'life', '放下教案与作业，和家人度过了一段松弛难忘的旅行时光。');
      emit({ type: 'SFX', sfx: 'coin' });
      emit({ type: 'TOAST', text: '家庭出游归来：心情 +24，压力 -28', tone: 'success' });
      break;
    }
  }

  emit({ type: 'STATE_CHANGED', reason: 'life_goal_purchased' });
  return true;
}

export function chargeObjectCost(
  state: WorldState,
  def: SmartObjectDef,
  emit: EmitFn,
): boolean {
  if (def.minReputation && state.player.reputation < def.minReputation) {
    emit({
      type: 'TOAST',
      text: `声望不足：安置【${def.name}】需要声望 ≥ ${def.minReputation}`,
      tone: 'warning',
    });
    return false;
  }

  const cost = Math.max(0, Math.round(def.cost));
  if (cost === 0) return true;

  if (def.costSource === 'personal') {
    if (state.player.money < cost) {
      emit({ type: 'TOAST', text: `个人存款不足（需 ¥${cost.toLocaleString()}）`, tone: 'warning' });
      return false;
    }
    state.player.money -= cost;
    emit({ type: 'SFX', sfx: 'coin' });
    return true;
  }

  if (def.costSource === 'class_fund') {
    if (state.career.classFund < cost) {
      emit({
        type: 'TOAST',
        text: `班费不足（当前 ¥${state.career.classFund.toLocaleString()}，需 ¥${cost.toLocaleString()}）`,
        tone: 'warning',
      });
      return false;
    }
    state.career.classFund -= cost;
    emit({ type: 'SFX', sfx: 'coin' });
    return true;
  }

  // school_budget
  if (state.principal) {
    if (state.principal.schoolBudget < cost) {
      emit({
        type: 'TOAST',
        text: `校级经费不足（需 ¥${cost.toLocaleString()}）`,
        tone: 'warning',
      });
      return false;
    }
    state.principal.schoolBudget -= cost;
    emit({ type: 'SFX', sfx: 'coin' });
    return true;
  }

  // 非校长时期申请学校采购：若声望达标可获批
  const requiredRep = def.minReputation ?? Math.min(220, Math.round(cost / 28));
  if (state.player.reputation < requiredRep) {
    emit({
      type: 'TOAST',
      text: `学校暂未批复此项公费采购（建议声望达到 ${requiredRep}）。`,
      tone: 'warning',
    });
    return false;
  }
  emit({ type: 'SFX', sfx: 'paper' });
  emit({ type: 'TOAST', text: `学校总务已批准采购【${def.name}】！`, tone: 'success' });
  return true;
}
