import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SHOTS_DIR = path.resolve('test-results/e2e-shots');

test.beforeAll(() => {
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
});

test('Full end-to-end playtest: title → creator → 4 scenes → build → live class → event → WeChat → roster → career/finance → save/reload', async ({
  page,
}) => {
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
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(SHOTS_DIR, '01-title-1440.png') });

  // 2. Select 38-year mode and enter Character Creator
  await page.getByRole('button', { name: /38年标准生涯/i }).click();
  await page.getByRole('button', { name: /登记入职|创建角色/i }).click();
  await page.waitForTimeout(400);
  await expect(page.locator('canvas').first()).toBeVisible();
  await page.screenshot({ path: path.join(SHOTS_DIR, '02-creator.png') });

  // Enter game from creator
  const enterGameBtn = page.getByRole('button', { name: /踏上三尺讲台/i }).first();
  await enterGameBtn.click();
  await page.waitForTimeout(800);

  // Skip tutorial if visible
  const skipTut = page.getByRole('button', { name: /跳过/i }).first();
  if (await skipTut.isVisible().catch(() => false)) {
    await page.screenshot({ path: path.join(SHOTS_DIR, '02b-tutorial.png') });
    await skipTut.click();
    await page.waitForTimeout(250);
  }

  // 3. Classroom live 2.5D viewport screenshot
  await expect(page.locator('canvas').first()).toBeVisible();
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(SHOTS_DIR, '03-classroom-planning.png') });

  // 4. Switch across all 4 scenes
  for (const [label, file] of [
    ['办公室', '04-scene-office.png'],
    ['操场', '05-scene-courtyard.png'],
    ['家', '06-scene-home.png'],
    ['教室', '03b-scene-classroom.png'],
  ] as const) {
    const tab = page.getByRole('button', { name: new RegExp(`^${label}$|${label}`) }).first();
    await tab.click();
    await page.waitForTimeout(550);
    await page.screenshot({ path: path.join(SHOTS_DIR, file) });
  }

  // 5. Toggle Build & Decorate mode
  const buildBtn = page.getByRole('button', { name: /布置模式|布置/i }).first();
  if (await buildBtn.isVisible().catch(() => false)) {
    await buildBtn.click();
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(SHOTS_DIR, '07-build-mode.png') });
    await buildBtn.click();
    await page.waitForTimeout(200);
  }

  // 6. Auto-fill schedule & start live campus cycle
  const autoBtn = page.getByRole('button', { name: /智能排班|自动排满/i }).first();
  if (await autoBtn.isVisible().catch(() => false)) {
    await autoBtn.click();
    await page.waitForTimeout(200);
  }
  const runCycleBtn = page.getByRole('button', { name: /开始本周期|开始演绎|开启周期/i }).first();
  await runCycleBtn.click();
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(SHOTS_DIR, '08-live-classroom.png') });

  // Trigger a classroom skill button during live class
  const skillBtn = page.getByRole('button', { name: /巡堂|提问|板书|趣味|约谈/i }).first();
  if (await skillBtn.isVisible().catch(() => false)) {
    await skillBtn.click();
    await page.waitForTimeout(450);
  }

  // Skip to finish live cycle -> Storylet modal
  const skipLive = page.getByRole('button', { name: /跳过演绎|快速结算|跳过/i }).first();
  if (await skipLive.isVisible().catch(() => false)) {
    await skipLive.click();
    await page.waitForTimeout(600);
  }

  // Screenshot storylet modal
  await page.screenshot({ path: path.join(SHOTS_DIR, '09-post-live-or-storylet.png') });

  // If a storylet modal is up, pick first enabled choice & dismiss resolution
  for (let i = 0; i < 6; i++) {
    const resBtn = page.getByRole('button', { name: /继续|确定|知晓|收下|关闭|进入总结|下个周期/i }).first();
    if (await resBtn.isVisible().catch(() => false)) {
      await resBtn.click();
      await page.waitForTimeout(350);
      continue;
    }
    const overlayButtons = page.locator('div[role="dialog"] button, div.fixed.inset-0 button');
    const cnt = await overlayButtons.count();
    if (cnt === 0) break;
    let clicked = false;
    for (let j = 0; j < cnt; j++) {
      const b = overlayButtons.nth(j);
      if ((await b.isVisible().catch(() => false)) && (await b.isEnabled().catch(() => false))) {
        await b.click();
        await page.waitForTimeout(350);
        clicked = true;
        break;
      }
    }
    if (!clicked) break;
  }

  // Check right drawer tabs: Class Roster, WeChat, Career, Principal, Finance, Alumni
  for (const [tabName, shotFile] of [
    ['班级', '10-tab-class.png'],
    ['微信', '11-tab-wechat.png'],
    ['晋升', '12-tab-career.png'],
    ['财务', '13-tab-finance.png'],
    ['桃李', '14-tab-alumni.png'],
  ] as const) {
    const tabBtn = page.getByRole('button', { name: new RegExp(tabName) }).first();
    if (await tabBtn.isVisible().catch(() => false)) {
      await tabBtn.click();
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(SHOTS_DIR, shotFile) });
    }
  }

  // Test Save modal + Reload + Continue persistence
  const saveTopBtn = page.getByRole('button', { name: /存档/i }).first();
  if (await saveTopBtn.isVisible().catch(() => false)) {
    await saveTopBtn.click();
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(SHOTS_DIR, '15-save-modal.png') });
    const slotSaveBtn = page.getByRole('button', { name: /存入|保存到此槽位|保存/i }).first();
    if (await slotSaveBtn.isVisible().catch(() => false)) {
      await slotSaveBtn.click();
      await page.waitForTimeout(350);
    }
    const closeBtn = page.getByRole('button', { name: /关闭|取消/i }).first();
    if (await closeBtn.isVisible().catch(() => false)) {
      await closeBtn.click();
      await page.waitForTimeout(250);
    }
  }

  // Test 1280×720 compact desktop viewport
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.getByRole('button', { name: /日程/i }).first().click();
  await page.waitForTimeout(450);
  await page.screenshot({ path: path.join(SHOTS_DIR, '16-compact-1280x720.png') });

  // Reload and confirm Title screen shows Continue Save button cleanly
  await page.reload();
  await page.waitForTimeout(600);
  await expect(page.getByText('三尺讲台')).toBeVisible();

  // Check zero console errors and zero uncaught page errors
  expect(pageErrors, `Uncaught page errors: ${pageErrors.join('\n')}`).toEqual([]);
  expect(consoleErrors, `Console errors: ${consoleErrors.join('\n')}`).toEqual([]);
});
