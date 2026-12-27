import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SHOTS_DIR = path.resolve('test-results/e2e-shots');

test.beforeAll(() => {
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
});

async function dismissModals(page: import('@playwright/test').Page) {
  for (let i = 0; i < 8; i++) {
    const dialog = page.locator('div[role="dialog"]').first();
    if (!(await dialog.isVisible().catch(() => false))) break;
    const resBtn = dialog
      .getByRole('button', { name: /继续|确定|知晓|收下|关闭|进入总结|下个周期|确认结果|完成结算/i })
      .first();
    if (await resBtn.isVisible().catch(() => false)) {
      await resBtn.click();
      await page.waitForTimeout(300);
      continue;
    }
    const overlayButtons = dialog.locator('button');
    const cnt = await overlayButtons.count();
    if (cnt === 0) break;
    let clicked = false;
    for (let j = 0; j < cnt; j++) {
      const b = overlayButtons.nth(j);
      if ((await b.isVisible().catch(() => false)) && (await b.isEnabled().catch(() => false))) {
        await b.click();
        await page.waitForTimeout(300);
        clicked = true;
        break;
      }
    }
    if (!clicked) break;
  }
}

test('v2.0 UX Overhaul full end-to-end verification', async ({ page }) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(String(err));
  });

  // 1. Title Screen
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.getByText('三尺讲台')).toBeVisible();
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(SHOTS_DIR, '01-title-1440.png') });

  // 2. Select 38-year mode and enter Character Creator
  await page.getByRole('button', { name: /38年标准生涯/i }).click();
  await page.getByRole('button', { name: /登记入职|创建角色/i }).click();
  await page.waitForTimeout(350);
  await expect(page.locator('canvas').first()).toBeVisible();
  await page.screenshot({ path: path.join(SHOTS_DIR, '02-creator.png') });

  // Enter game from creator
  await page.getByRole('button', { name: /踏上三尺讲台/i }).first().click();
  await page.waitForTimeout(700);

  // 2b. Verify phase-linked GuidedTour Step 0 appears cleanly
  const skipTut = page.getByRole('button', { name: /跳过引导|跳过/i }).first();
  await expect(skipTut).toBeVisible();
  await page.screenshot({ path: path.join(SHOTS_DIR, '02b-tutorial-step0.png') });
  await skipTut.click();
  await page.waitForTimeout(250);

  // 3. Verify v2.0 Task 1 & 2 on Planning Screen:
  //    - PhaseGuideStrip visible above canvas
  //    - Default 0/X AP (NOT locked 6/6 AP)
  //    - Gold "本期专属" dynamic specials visible
  //    - 4 strategy preset buttons visible
  //    - CTA says 智能排班并开启演绎 at 0 AP
  await expect(page.getByText(/步骤 1\/4|排班规划/i).first()).toBeVisible();
  await expect(page.getByText(/0\s*\/\s*\d+\s*AP/)).toBeVisible();
  await expect(page.getByText(/本期专属|本期限定/).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /提分冲刺/ }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /教研晋升/ }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /护嗓回血/ }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /均衡推荐/ }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /智能排班并开启演绎/ }).first()).toBeVisible();
  await page.waitForTimeout(450);
  await page.screenshot({ path: path.join(SHOTS_DIR, '03-classroom-planning-0ap.png') });

  // Test ? Quick Playbook Modal
  const helpBtn = page.getByRole('button', { name: /一页上手手册|新手手册|玩法手册|查看引导|帮助/i }).first();
  await helpBtn.click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(SHOTS_DIR, '03c-playbook-modal.png') });
  const closePlaybook = page.locator('div[role="dialog"] button[aria-label*="关闭"], div[role="dialog"] button:has-text("知道了"), div[role="dialog"] button:has-text("开始")').first();
  if (await closePlaybook.isVisible().catch(() => false)) {
    await closePlaybook.click();
    await page.waitForTimeout(200);
  }

  // Test manual + button allocation, clear, and preset
  const addSpecialBtn = page.getByRole('button', { name: /增加/ }).first();
  await expect(addSpecialBtn).toBeEnabled();
  await addSpecialBtn.click();
  await page.waitForTimeout(150);
  await expect(page.getByText(/[1-9]\d*\s*\/\s*\d+\s*AP/).first()).toBeVisible();
  await page.getByRole('button', { name: /清空/ }).first().click();
  await page.waitForTimeout(150);
  await expect(page.getByText(/0\s*\/\s*\d+\s*AP/).first()).toBeVisible();
  await page.getByRole('button', { name: /提分冲刺/ }).first().click();
  await page.waitForTimeout(250);
  await expect(page.getByText(/[1-9]\d*\s*\/\s*\d+\s*AP/).first()).toBeVisible();
  await page.screenshot({ path: path.join(SHOTS_DIR, '03d-planning-preset-applied.png') });

  // 4. Switch across 4 scenes
  for (const [label, file] of [
    ['办公室', '04-scene-office.png'],
    ['操场', '05-scene-courtyard.png'],
    ['家', '06-scene-home.png'],
    ['教室', '03b-scene-classroom.png'],
  ] as const) {
    const tab = page.getByRole('button', { name: new RegExp(`^${label}$|${label}`) }).first();
    await tab.click();
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(SHOTS_DIR, file) });
  }

  // 5. Start live campus cycle and verify Task 3 LiveCommandPanel + 2-line tactical cards
  await page.getByRole('button', { name: /开始本周期演绎/ }).first().click();
  await page.waitForTimeout(1100);
  await expect(page.getByText(/步骤 2\/4|实时演绎/).first()).toBeVisible();
  await expect(page.locator('aside').getByText(/实时课堂指挥台|异常学生|一键干预/).first()).toBeVisible();
  await expect(page.getByText(/唤醒分心|整顿纪律|拆解难点|点名提问|提神解压|课后谈心/).first()).toBeVisible();
  await page.screenshot({ path: path.join(SHOTS_DIR, '08-live-classroom-command.png') });

  // Wait ~2.5s mid-lecture to verify teacher stays teaching & NOT stuck at water dispenser with giant bubble
  await page.waitForTimeout(2400);
  await page.screenshot({ path: path.join(SHOTS_DIR, '08b-live-midlecture.png') });

  // Click one-click student intervention button if available
  const interveneBtn = page.getByRole('button', { name: /唤醒提问|单独点拨|轻声安抚/ }).first();
  if (await interveneBtn.isVisible().catch(() => false)) {
    await interveneBtn.click();
    await page.waitForTimeout(350);
  }

  // Click a bottom tactical skill button
  const skillBtn = page.getByRole('button', { name: /巡堂走动|板书拆解|精准提问|趣味拓展/ }).first();
  if ((await skillBtn.isVisible().catch(() => false)) && (await skillBtn.isEnabled().catch(() => false))) {
    await skillBtn.click();
    await page.waitForTimeout(400);
  }

  // 6. Skip live cycle -> dismiss storylet/events -> verify CycleSummaryPanel + clean night classroom
  await page.getByRole('button', { name: /跳过演绎/ }).first().click();
  await page.waitForTimeout(550);
  await page.screenshot({ path: path.join(SHOTS_DIR, '09-post-live-or-storylet.png') });
  await dismissModals(page);
  await page.waitForTimeout(450);
  await expect(page.getByRole('button', { name: /开启下一周期/ }).first()).toBeVisible();
  await page.screenshot({ path: path.join(SHOTS_DIR, '10-cycle-summary-night.png') });

  // 7. Click Next Cycle -> verify Cycle 2 enters planning at 0/X AP with 沿用上期 enabled!
  await page.getByRole('button', { name: /开启下一周期/ }).first().click();
  await page.waitForTimeout(450);
  await expect(page.getByText(/0\s*\/\s*\d+\s*AP/)).toBeVisible();
  const copyBtn = page.getByRole('button', { name: /沿用上期/ }).first();
  await expect(copyBtn).toBeEnabled();
  await page.screenshot({ path: path.join(SHOTS_DIR, '11-cycle2-planning-0ap.png') });
  await copyBtn.click();
  await page.waitForTimeout(250);
  await expect(page.getByText(/[1-9]\d*\s*\/\s*\d+\s*AP/).first()).toBeVisible();

  // 8. Check drawer tabs
  for (const [tabName, shotFile] of [
    ['班级', '12-tab-class.png'],
    ['微信', '13-tab-wechat.png'],
    ['晋升', '14-tab-career.png'],
    ['财务', '15-tab-finance.png'],
  ] as const) {
    const tabBtn = page.getByRole('button', { name: new RegExp(tabName) }).first();
    if (await tabBtn.isVisible().catch(() => false)) {
      await tabBtn.click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(SHOTS_DIR, shotFile) });
    }
  }

  // 9. Compact 1280x720 layout verification (planning & live command)
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.getByRole('button', { name: /日程/ }).first().click();
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(SHOTS_DIR, '16-compact-1280x720.png') });

  // Verify reload persistence
  await page.reload();
  await page.waitForTimeout(500);
  await expect(page.getByText('三尺讲台')).toBeVisible();

  expect(pageErrors, `Uncaught page errors: ${pageErrors.join('\n')}`).toEqual([]);
  expect(consoleErrors, `Console errors: ${consoleErrors.join('\n')}`).toEqual([]);
});
