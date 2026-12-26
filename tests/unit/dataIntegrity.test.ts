import { describe, expect, it } from 'vitest';
import {
  ALL_STORYLETS,
  CAREER_TRACKS,
  CLASSROOM_SKILLS,
  CONTENT_COUNTS,
  ENDINGS,
  HEIRLOOMS,
  HOUSING_TIERS,
  ORIGINS,
  SCHEDULE_ACTIVITIES,
  SCHOOL_TEMPLATES,
  SMART_OBJECTS,
  SUBJECTS,
  TEACHING_CARDS,
  TITLE_RANKS,
  TRAITS,
  WECHAT_SCRIPTS,
} from '@/data';

describe('Data asset completeness & integrity', () => {
  it('meets or exceeds every GDD minimum content threshold', () => {
    expect(ORIGINS.length).toBeGreaterThanOrEqual(6);
    expect(TRAITS.length).toBeGreaterThanOrEqual(24);
    expect(HEIRLOOMS.length).toBeGreaterThanOrEqual(6);
    expect(SCHOOL_TEMPLATES.length).toBe(12);
    expect(SUBJECTS.length).toBe(8);
    expect(TITLE_RANKS.length).toBe(5);
    expect(CAREER_TRACKS.length).toBe(6);
    expect(HOUSING_TIERS.length).toBe(4);
    expect(SCHEDULE_ACTIVITIES.length).toBe(12);
    expect(CLASSROOM_SKILLS.length).toBe(5);
    expect(SMART_OBJECTS.length).toBeGreaterThanOrEqual(40);
    expect(TEACHING_CARDS.length).toBeGreaterThanOrEqual(32);
    expect(WECHAT_SCRIPTS.length).toBeGreaterThanOrEqual(50);
    expect(ALL_STORYLETS.length).toBeGreaterThanOrEqual(200);
    expect(ENDINGS.length).toBeGreaterThanOrEqual(30);

    expect(CONTENT_COUNTS.storylets).toBe(ALL_STORYLETS.length);
    expect(CONTENT_COUNTS.wechatScripts).toBe(WECHAT_SCRIPTS.length);
    expect(CONTENT_COUNTS.teachingCards).toBe(TEACHING_CARDS.length);
    expect(CONTENT_COUNTS.smartObjects).toBe(SMART_OBJECTS.length);
    expect(CONTENT_COUNTS.traits).toBe(TRAITS.length);
    expect(CONTENT_COUNTS.endings).toBe(ENDINGS.length);
  });

  it('has zero duplicate IDs across every catalog', () => {
    const assertUnique = (label: string, ids: string[]) => {
      const seen = new Set<string>();
      const dupes: string[] = [];
      for (const id of ids) {
        if (seen.has(id)) dupes.push(id);
        seen.add(id);
      }
      expect(dupes, `Duplicate IDs in ${label}`).toEqual([]);
    };

    assertUnique('ORIGINS', ORIGINS.map((x) => x.id));
    assertUnique('TRAITS', TRAITS.map((x) => x.id));
    assertUnique('SCHOOL_TEMPLATES', SCHOOL_TEMPLATES.map((x) => x.id));
    assertUnique('SMART_OBJECTS', SMART_OBJECTS.map((x) => x.id));
    assertUnique('TEACHING_CARDS', TEACHING_CARDS.map((x) => x.id));
    assertUnique('WECHAT_SCRIPTS', WECHAT_SCRIPTS.map((x) => x.id));
    assertUnique('ALL_STORYLETS', ALL_STORYLETS.map((x) => x.id));
    assertUnique('ENDINGS', ENDINGS.map((x) => x.id));
  });

  it('has valid storylet choices, cross-references, and non-empty Chinese copy', () => {
    const storyIds = new Set(ALL_STORYLETS.map((s) => s.id));
    const cardIds = new Set(TEACHING_CARDS.map((c) => c.id));
    const traitIds = new Set(TRAITS.map((t) => t.id));

    for (const s of ALL_STORYLETS) {
      expect(s.title.trim().length, `Empty title on ${s.id}`).toBeGreaterThan(0);
      expect(s.body.trim().length, `Empty body on ${s.id}`).toBeGreaterThan(5);
      expect(s.choices.length, `Storylet ${s.id} should have >= 2 choices`).toBeGreaterThanOrEqual(2);
      if (s.chainNextId) {
        expect(storyIds.has(s.chainNextId), `Broken chainNextId ${s.chainNextId} on ${s.id}`).toBe(true);
      }
      const cIds = new Set<string>();
      for (const c of s.choices) {
        expect(cIds.has(c.id), `Duplicate choice ${c.id} in ${s.id}`).toBe(false);
        cIds.add(c.id);
        expect(c.text.trim().length).toBeGreaterThan(0);
        expect(c.resultText.trim().length).toBeGreaterThan(0);
        if (c.effects.unlockCard) {
          expect(cardIds.has(c.effects.unlockCard), `Bad card ref ${c.effects.unlockCard} in ${s.id}`).toBe(true);
        }
        if (c.effects.addTrait) {
          expect(traitIds.has(c.effects.addTrait), `Bad trait ref ${c.effects.addTrait} in ${s.id}`).toBe(true);
        }
      }
    }
  });

  it('covers all 4 scenes with default-placed smart objects and valid WeChat channels', () => {
    const scenes = ['classroom', 'office', 'courtyard', 'home'] as const;
    for (const sc of scenes) {
      const defaults = SMART_OBJECTS.filter((o) => o.scene === sc && o.defaultPlaced);
      expect(defaults.length, `Scene ${sc} should have default placed items`).toBeGreaterThanOrEqual(4);
    }

    const channels = new Set(WECHAT_SCRIPTS.map((w) => w.channel));
    expect(channels.has('parent_group')).toBe(true);
    expect(channels.has('work_group')).toBe(true);
    expect(channels.has('colleague_dm')).toBe(true);
    expect(channels.has('family_dm')).toBe(true);
    expect(channels.has('alumni_dm')).toBe(true);
    expect(channels.has('edu_news')).toBe(true);
  });
});
