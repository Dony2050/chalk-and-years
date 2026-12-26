import { describe, expect, it } from 'vitest';
import { SimulationEngine, applyPromotion, getPromotionEligibility } from '@/engine';
import type { CareerTrack, NewGameConfig, SchoolTier } from '@/engine/types';

function assertFiniteTree(obj: unknown, path = 'root'): void {
  if (typeof obj === 'number') {
    if (!Number.isFinite(obj)) {
      throw new Error(`Non-finite number (${obj}) at ${path}`);
    }
    return;
  }
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) {
      assertFiniteTree(obj[i], `${path}[${i}]`);
    }
    return;
  }
  if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      assertFiniteTree(v, `${path}.${k}`);
    }
  }
}

interface RouteConfig {
  label: string;
  targetTrack: CareerTrack;
  schoolTier: SchoolTier;
  originId: NewGameConfig['originId'];
  stage: NewGameConfig['stage'];
}

const ROUTES: RouteConfig[] = [
  { label: 'teaching_master', targetTrack: 'teaching_master', schoolTier: 'key_elite', originId: 'regular_normal', stage: 'high' },
  { label: 'homeroom_admin', targetTrack: 'homeroom_admin', schoolTier: 'public_normal', originId: 'public_normal_uni', stage: 'middle' },
  { label: 'research_specialist', targetTrack: 'research_specialist', schoolTier: 'key_elite', originId: 'elite_non_normal', stage: 'high' },
  { label: 'education_bureau', targetTrack: 'education_bureau', schoolTier: 'public_normal', originId: 'regular_normal', stage: 'primary' },
  { label: 'university_transfer', targetTrack: 'university_transfer', schoolTier: 'key_elite', originId: 'elite_non_normal', stage: 'high' },
  { label: 'edu_creator', targetTrack: 'edu_creator', schoolTier: 'private_super', originId: 'regular_normal', stage: 'middle' },
];

describe('40-year Monte Carlo headless career simulation (6 routes × 50 runs = 300 careers)', () => {
  it('completes all 300 full careers with zero NaN/Infinity, zero deadlocks, and balanced economy/progression', () => {
    const RUNS_PER_ROUTE = 50;
    const summaryRows: Array<{
      route: string;
      avgAge: number;
      avgMoney: number;
      avgRep: number;
      avgAlumni: number;
      distinctEndings: number;
      masterRate: string;
      minMoney: number;
      maxMoney: number;
      sampleEndings: string[];
    }> = [];

    for (const route of ROUTES) {
      let totalAge = 0;
      let totalMoney = 0;
      let totalRep = 0;
      let totalAlumni = 0;
      let minMoney = Infinity;
      let maxMoney = -Infinity;
      let masterCount = 0;
      const endingSet = new Map<string, number>();

      for (let i = 0; i < RUNS_PER_ROUTE; i++) {
        const seed = 10000 + ROUTES.indexOf(route) * 1000 + i;
        const engine = new SimulationEngine({
          name: `测试教师_${i}`,
          mode: 'standard_38y',
          eraStartYear: i % 3 === 0 ? 2005 : i % 3 === 1 ? 2015 : 2025,
          appearance: {
            gender: i % 2 === 0 ? 'F' : 'M',
            skinTone: '#F1C6A4',
            hairStyle: i % 5,
            hairColor: '#2B221D',
            glasses: i % 3 === 0,
            outfitStyle: i % 5,
            outfitColor: '#1E4D3B',
          },
          originId: route.originId,
          traitIds: i % 2 === 0 ? ['iron_voice', 'gentle_breeze'] : ['academic_ace', 'energetic'],
          stage: route.stage,
          subject: route.stage === 'primary' ? 'chinese' : 'math',
          schoolTier: route.schoolTier,
          isHomeroom: route.targetTrack === 'homeroom_admin' || i % 2 === 0,
          useHeirloom: null,
        });
        // Seed deterministically via snapshot rngState override
        engine.getState().meta.rngSeed = seed;
        engine.getState().meta.rngState = seed;

        let transferred = false;
        let safety = 0;
        while (engine.getState().clock.phase !== 'ending' && safety++ < 420) {
          const st = engine.getState();

          // Attempt summer transfer toward target track once eligible
          if (!transferred && st.clock.termIndex === 9 && st.career.track !== route.targetTrack) {
            const opts = engine.getTransferOptions();
            const match = opts.find((o) => o.kind === 'track' && o.id === route.targetTrack && o.eligible);
            if (match) {
              engine.dispatch({ type: 'TRANSFER_CAREER', targetTrack: route.targetTrack });
              transferred = st.career.track === route.targetTrack;
            } else if (route.targetTrack === 'university_transfer' && st.player.degree !== 'phd') {
              const deg = opts.find((o) => o.kind === 'degree' && o.eligible);
              if (deg) engine.dispatch({ type: 'TRANSFER_CAREER', studyDegree: true });
            }
          }

          // Attempt promotion periodically when eligible
          if (st.clock.termIndex === 9 && st.career.promotionCooldown === 0) {
            const elig = getPromotionEligibility(st);
            if (elig.eligible) {
              engine.dispatch({ type: 'APPLY_PROMOTION' });
              if (engine.getState().activeDuel) {
                while (engine.getState().activeDuel && !engine.getState().activeDuel!.finished) {
                  engine.dispatch({ type: 'PLAY_CARD', cardIndex: 0 });
                  engine.dispatch({ type: 'END_DUEL_TURN' });
                }
                engine.dispatch({ type: 'CLOSE_DUEL' });
              }
            }
          }

          // Upgrade housing sensibly when affordable
          if (st.player.housing === 'dorm' && st.player.money > 150000) {
            engine.dispatch({ type: 'UPGRADE_HOUSING', target: 'rental_1br' });
          } else if (st.player.housing === 'rental_1br' && st.player.money > 480000) {
            engine.dispatch({ type: 'UPGRADE_HOUSING', target: 'mortgage_2br' });
          }

          // Life goals as anti-inflation sinks
          if (st.player.money > 420000 && !st.career.bookPublished && st.career.papers >= 2) {
            engine.dispatch({ type: 'PURCHASE_LIFE_GOAL', goal: 'publish_book' });
          }
          if (st.player.money > 900000 && !st.career.scholarshipEstablished) {
            engine.dispatch({ type: 'PURCHASE_LIFE_GOAL', goal: 'scholarship' });
          }

          engine.runFastForwardCycle();
        }

        const finalState = engine.getState();
        expect(safety, `Deadlock on route=${route.label} run=${i}`).toBeLessThanOrEqual(420);
        expect(finalState.clock.phase, `Did not reach ending on route=${route.label} run=${i}`).toBe('ending');
        expect(finalState.ending).not.toBeNull();
        assertFiniteTree({
          motives: finalState.player.motives,
          skills: finalState.player.skills,
          money: finalState.player.money,
          debt: finalState.player.debt,
          reputation: finalState.player.reputation,
          ethics: finalState.player.ethics,
          stats: finalState.stats,
          endingScore: finalState.ending?.finalScore,
        });

        // No catastrophic runaway bankruptcy or NaN
        expect(finalState.player.money).toBeGreaterThan(-200000);
        expect(finalState.player.money).toBeLessThan(100_000_000);

        totalAge += finalState.player.age;
        totalMoney += finalState.player.money;
        totalRep += finalState.player.reputation;
        totalAlumni += finalState.alumni.length;
        minMoney = Math.min(minMoney, finalState.player.money);
        maxMoney = Math.max(maxMoney, finalState.player.money);
        if (finalState.career.titleRank === 'master') masterCount++;
        const eid = finalState.ending!.ending.id;
        endingSet.set(eid, (endingSet.get(eid) ?? 0) + 1);
      }

      const sortedEndings = [...endingSet.entries()].sort((a, b) => b[1] - a[1]);
      summaryRows.push({
        route: route.label,
        avgAge: Math.round((totalAge / RUNS_PER_ROUTE) * 10) / 10,
        avgMoney: Math.round(totalMoney / RUNS_PER_ROUTE),
        avgRep: Math.round(totalRep / RUNS_PER_ROUTE),
        avgAlumni: Math.round(totalAlumni / RUNS_PER_ROUTE),
        distinctEndings: endingSet.size,
        masterRate: `${Math.round((masterCount / RUNS_PER_ROUTE) * 100)}%`,
        minMoney: Math.round(minMoney),
        maxMoney: Math.round(maxMoney),
        sampleEndings: sortedEndings.slice(0, 3).map(([k, v]) => `${k}:${v}`),
      });
    }

    console.log('\n=== 300-CAREER MONTE CARLO SUMMARY (6 routes × 50 runs) ===');
    console.table(summaryRows);

    // Ensure non-zero healthy averages across all routes
    for (const row of summaryRows) {
      expect(row.avgAlumni).toBeGreaterThan(50);
      expect(row.avgMoney).toBeGreaterThan(100000);
    }
  });

  it('validates condensed_12y reaches ending in ~120 cycles and sandbox runs 40 years continuously', () => {
    const condensed = new SimulationEngine({
      name: '周明远',
      mode: 'condensed_12y',
      eraStartYear: 2015,
      appearance: {
        gender: 'M',
        skinTone: '#ECC3A2',
        hairStyle: 0,
        hairColor: '#1E1A17',
        glasses: false,
        outfitStyle: 1,
        outfitColor: '#2B674F',
      },
      originId: 'public_normal_uni',
      traitIds: ['energetic', 'social_butterfly'],
      stage: 'primary',
      subject: 'math',
      schoolTier: 'rural',
      isHomeroom: true,
    });
    let cSteps = 0;
    while (condensed.getState().clock.phase !== 'ending' && cSteps++ < 150) {
      condensed.runFastForwardCycle();
    }
    expect(condensed.getState().clock.phase).toBe('ending');
    expect(cSteps).toBeLessThanOrEqual(125);

    const sandbox = new SimulationEngine({
      name: '陈悠然',
      mode: 'sandbox',
      eraStartYear: 2025,
      appearance: {
        gender: 'F',
        skinTone: '#F1C6A4',
        hairStyle: 2,
        hairColor: '#2B221D',
        glasses: true,
        outfitStyle: 2,
        outfitColor: '#8C5E32',
      },
      originId: 'regular_normal',
      traitIds: ['iron_voice', 'academic_ace'],
      stage: 'high',
      subject: 'physics',
      schoolTier: 'public_normal',
      isHomeroom: true,
    });
    for (let i = 0; i < 400; i++) {
      if (sandbox.getState().clock.phase === 'ending') break;
      sandbox.runFastForwardCycle();
    }
    // Sandbox should still be playable after 40 years unless fatal burnout
    expect(sandbox.getState().clock.totalCycles).toBeGreaterThanOrEqual(300);
    assertFiniteTree(sandbox.getState().player.motives);
    assertFiniteTree(sandbox.getState().player.skills);
  });
});
