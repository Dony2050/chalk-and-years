import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SHOTS_DIR = path.resolve('test-results/mobile-shots');

test.beforeAll(() => {
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
});

async function assertNoHorizontalOverflow(page: Page, label: string) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    bodyScrollWidth: document.body.scrollWidth,
  }));
  expect(
    metrics.scrollWidth,
    `[${label}] documentElement.scrollWidth (${metrics.scrollWidth}) > innerWidth (${metrics.innerWidth})`,
  ).toBeLessThanOrEqual(metrics.innerWidth + 1);
  expect(
    metrics.bodyScrollWidth,
    `[${label}] body.scrollWidth (${metrics.bodyScrollWidth}) > innerWidth (${metrics.innerWidth})`,
  ).toBeLessThanOrEqual(metrics.innerWidth + 1);
}

async function assertDialogFitsViewport(page: Page, label: string) {
  const dialog = page.locator('div[role="dialog"]').first();
  if (!(await dialog.isVisible().catch(() => false))) return;
  const vp = page.viewportSize()!;
  const box = await dialog.boundingBox();
  expect(box, `[${label}] dialog boundingBox missing`).not.toBeNull();
  if (box) {
    expect(box.x, `[${label}] dialog clipped on left (${box.x})`).toBeGreaterThanOrEqual(-1);
    expect(
      box.x + box.width,
      `[${label}] dialog clipped on right (${box.x + box.width} > ${vp.width})`,
    ).toBeLessThanOrEqual(vp.width + 1);
    expect(box.height, `[${label}] dialog taller than viewport (${box.height} > ${vp.height})`).toBeLessThanOrEqual(
      vp.height + 1,
    );
  }
}

async function dismissModals(page: Page, onModalSeen?: (idx: number) => Promise<void>) {
  for (let i = 0; i < 8; i++) {
    const dialog = page.locator('div[role="dialog"]:not([aria-label="更多功能菜单"])').first();
    if (!(await dialog.isVisible().catch(() => false))) break;
    await assertNoHorizontalOverflow(page, `modal-${i}`);
    await assertDialogFitsViewport(page, `modal-${i}`);
    if (onModalSeen) await onModalSeen(i);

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

function getMobileNav(page: Page) {
  return page.locator('nav[aria-label="底部主导航"]');
}

test.describe('v3.0 Mobile browser full adaptation', () => {
  test.use({ hasTouch: true, isMobile: true });

  test('iPhone 14 (390x844) full gameplay loop + zero overflow', async ({ page }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(String(err)));

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.getByText('三尺讲台')).toBeVisible();
    await page.waitForTimeout(350);
    await assertNoHorizontalOverflow(page, 'm14-title');
    await page.screenshot({ path: path.join(SHOTS_DIR, 'm14-01-title.png') });

    // Select mode & enter Creator
    await page.getByRole('button', { name: /38年标准生涯/i }).click();
    await page.getByRole('button', { name: /登记入职|创建角色/i }).click();
    await page.waitForTimeout(350);
    await assertNoHorizontalOverflow(page, 'm14-creator');
    const startBtn = page.getByRole('button', { name: /踏上三尺讲台/i }).first();
    await expect(startBtn).toBeVisible();
    await page.screenshot({ path: path.join(SHOTS_DIR, 'm14-02-creator.png') });

    // Enter game
    await startBtn.click();
    await page.waitForTimeout(700);
    await assertNoHorizontalOverflow(page, 'm14-guided-tour');

    // GuidedTour MUST be completely inside mobile viewport!
    const tourRegion = page.locator('div[role="region"][aria-label="新教师引导"]');
    await expect(tourRegion).toBeVisible();
    const tourBox = await tourRegion.boundingBox();
    expect(tourBox, 'GuidedTour boundingBox missing on mobile').not.toBeNull();
    if (tourBox) {
      expect(tourBox.x, `GuidedTour offscreen left: ${tourBox.x}`).toBeGreaterThanOrEqual(0);
      expect(tourBox.x + tourBox.width, `GuidedTour offscreen right: ${tourBox.x + tourBox.width}`).toBeLessThanOrEqual(391);
      expect(tourBox.y, `GuidedTour offscreen top: ${tourBox.y}`).toBeGreaterThanOrEqual(0);
      expect(tourBox.y + tourBox.height, `GuidedTour offscreen bottom: ${tourBox.y + tourBox.height}`).toBeLessThanOrEqual(845);
    }
    await page.screenshot({ path: path.join(SHOTS_DIR, 'm14-03-guided-tour.png') });

    await page.getByRole('button', { name: /跳过引导|跳过/i }).first().click();
    await page.waitForTimeout(250);

    // Toggle PhaseGuideStrip expand to verify expanded state fits cleanly
    const guideExpandBtn = page.locator('[aria-label="当前步骤引导"] button[aria-expanded]').first();
    if (await guideExpandBtn.isVisible().catch(() => false)) {
      await guideExpandBtn.click();
      await page.waitForTimeout(200);
      await assertNoHorizontalOverflow(page, 'm14-guide-expanded');
      await guideExpandBtn.click();
      await page.waitForTimeout(150);
    }

    // Verify 0/X AP on mobile Schedule view & test +, Clear, Preset
    const mobileNav = getMobileNav(page);
    await mobileNav.getByRole('button', { name: /日程/ }).click();
    await page.waitForTimeout(300);
    await assertNoHorizontalOverflow(page, 'm14-schedule-0ap');
    await expect(page.getByText(/0\s*\/\s*\d+\s*AP/).first()).toBeVisible();

    const addBtn = page.getByRole('button', { name: /增加/ }).first();
    await expect(addBtn).toBeEnabled();
    await addBtn.click();
    await page.waitForTimeout(150);
    await expect(page.getByText(/[1-9]\d*\s*\/\s*\d+\s*AP/).first()).toBeVisible();
    await page.getByRole('button', { name: /清空/ }).first().click();
    await page.waitForTimeout(150);
    await page.getByRole('button', { name: /提分冲刺/ }).first().click();
    await page.waitForTimeout(250);
    await assertNoHorizontalOverflow(page, 'm14-schedule-preset');
    await page.screenshot({ path: path.join(SHOTS_DIR, 'm14-04-schedule-planning.png') });

    // Open QuickPlaybookModal (?)
    const helpBtn = page.getByRole('button', { name: /一页上手手册|新手手册|帮助/i }).first();
    await helpBtn.click();
    await page.waitForTimeout(300);
    await assertNoHorizontalOverflow(page, 'm14-playbook-modal');
    await assertDialogFitsViewport(page, 'm14-playbook-modal');
    await page.screenshot({ path: path.join(SHOTS_DIR, 'm14-05-playbook-modal.png') });
    await page.locator('div[role="dialog"] button[aria-label*="关闭"], div[role="dialog"] button:has-text("知道了")').first().click();
    await page.waitForTimeout(200);

    // Start live cycle -> MUST auto-switch to 2.5D Campus canvas!
    await page.getByRole('button', { name: /开始本周期演绎/ }).first().click();
    await page.waitForTimeout(900);
    await expect(page.locator('canvas').first()).toBeVisible();
    await assertNoHorizontalOverflow(page, 'm14-live-campus');
    await page.screenshot({ path: path.join(SHOTS_DIR, 'm14-06-live-campus-classroom.png') });

    // Verify touch drag & tap on canvas without error
    const canvasBox = await page.locator('canvas').first().boundingBox();
    expect(canvasBox).not.toBeNull();
    if (canvasBox) {
      const cx = canvasBox.x + canvasBox.width * 0.5;
      const cy = canvasBox.y + canvasBox.height * 0.45;
      await page.mouse.move(cx, cy);
      await page.mouse.down();
      await page.mouse.move(cx + 28, cy + 10, { steps: 4 });
      await page.mouse.up();
      await page.waitForTimeout(200);
      await page.touchscreen.tap(cx, cy);
      await page.waitForTimeout(200);
    }

    // Wait briefly so abnormal student pills/skills appear, click one-click handle or skill
    await page.waitForTimeout(1600);
    const quickFixBtn = page.getByRole('button', { name: /一键处理/ }).first();
    if (await quickFixBtn.isVisible().catch(() => false)) {
      await quickFixBtn.click();
      await page.waitForTimeout(350);
    }
    const skillBtn = page.getByRole('button', { name: /巡堂走动|板书拆解|精准提问|趣味拓展/ }).first();
    if ((await skillBtn.isVisible().catch(() => false)) && (await skillBtn.isEnabled().catch(() => false))) {
      await skillBtn.click();
      await page.waitForTimeout(350);
    }
    await assertNoHorizontalOverflow(page, 'm14-live-midlecture');
    await page.screenshot({ path: path.join(SHOTS_DIR, 'm14-07-live-midlecture.png') });

    // Build mode tray check on mobile
    const buildBtn = page.getByRole('button', { name: /布置模式|布置/ }).first();
    await buildBtn.click();
    await page.waitForTimeout(350);
    await assertNoHorizontalOverflow(page, 'm14-build-mode');
    await page.screenshot({ path: path.join(SHOTS_DIR, 'm14-08-build-mode.png') });
    await page.getByRole('button', { name: /退出布置/ }).first().click();
    await page.waitForTimeout(250);

    // Scene switching check on mobile
    for (const label of ['办公室', '操场', '家', '教室']) {
      await page.getByRole('button', { name: new RegExp(`^${label}$`) }).first().click();
      await page.waitForTimeout(280);
      await assertNoHorizontalOverflow(page, `m14-scene-${label}`);
    }

    // Skip live cycle -> check modals -> summary
    await page.getByRole('button', { name: /跳过演绎/ }).first().click();
    await page.waitForTimeout(600);
    let capturedModal = false;
    await dismissModals(page, async () => {
      if (!capturedModal) {
        capturedModal = true;
        await page.screenshot({ path: path.join(SHOTS_DIR, 'm14-09-storylet-modal.png') });
      }
    });
    await page.waitForTimeout(450);

    // If still on campus during summary, click floating 查看本期结算 CTA or nav 日程
    const viewSummaryBtn = page.getByRole('button', { name: /查看本期结算|查看结算/ }).first();
    if (await viewSummaryBtn.isVisible().catch(() => false)) {
      await viewSummaryBtn.click();
    } else {
      await mobileNav.getByRole('button', { name: /日程/ }).click();
    }
    await page.waitForTimeout(350);
    await expect(page.getByRole('button', { name: /开启下一周期/ }).first()).toBeVisible();
    await assertNoHorizontalOverflow(page, 'm14-summary');
    await page.screenshot({ path: path.join(SHOTS_DIR, 'm14-10-summary.png') });

    // Start cycle 2
    await page.getByRole('button', { name: /开启下一周期/ }).first().click();
    await page.waitForTimeout(400);

    // Class tab (4x5 seat grid)
    await mobileNav.getByRole('button', { name: /班级/ }).click();
    await page.waitForTimeout(350);
    await assertNoHorizontalOverflow(page, 'm14-class');
    await page.screenshot({ path: path.join(SHOTS_DIR, 'm14-11-class-roster.png') });

    // WeChat tab (frameless mobile chat)
    await mobileNav.getByRole('button', { name: /微信/ }).click();
    await page.waitForTimeout(350);
    await assertNoHorizontalOverflow(page, 'm14-wechat');
    await page.screenshot({ path: path.join(SHOTS_DIR, 'm14-12-wechat.png') });

    // More bottom sheet + sub-modules
    await mobileNav.getByRole('button', { name: /更多/ }).click();
    await page.waitForTimeout(300);
    await assertNoHorizontalOverflow(page, 'm14-more-sheet');
    await page.screenshot({ path: path.join(SHOTS_DIR, 'm14-13-more-sheet.png') });

    // Visit 晋升 -> 治校 -> 财务 -> 桃李
    await page.getByRole('button', { name: /晋升/ }).last().click();
    await page.waitForTimeout(350);
    await assertNoHorizontalOverflow(page, 'm14-career');
    await page.screenshot({ path: path.join(SHOTS_DIR, 'm14-14-career.png') });

    for (const [subName, shot] of [
      ['治校', null],
      ['财务', 'm14-15-finance.png'],
      ['桃李', 'm14-16-alumni.png'],
    ] as const) {
      await page.getByRole('button', { name: new RegExp(`^${subName}$`) }).first().click();
      await page.waitForTimeout(300);
      await assertNoHorizontalOverflow(page, `m14-${subName}`);
      if (shot) await page.screenshot({ path: path.join(SHOTS_DIR, shot) });
    }

    // Settings modal & Save modal
    await page.getByRole('button', { name: /^设置$/ }).first().click();
    await page.waitForTimeout(250);
    await assertNoHorizontalOverflow(page, 'm14-settings');
    await assertDialogFitsViewport(page, 'm14-settings');
    await page.screenshot({ path: path.join(SHOTS_DIR, 'm14-17-settings.png') });
    await page.locator('div[role="dialog"] button[aria-label*="关闭"]').first().click();
    await page.waitForTimeout(200);

    await page.getByRole('button', { name: /存档\/读档|存档/ }).first().click();
    await page.waitForTimeout(250);
    await assertNoHorizontalOverflow(page, 'm14-save-modal');
    await assertDialogFitsViewport(page, 'm14-save-modal');
    await page.locator('div[role="dialog"] button[aria-label*="关闭"]').first().click();
    await page.waitForTimeout(200);

    // Reload persistence sanity check
    await page.reload();
    await page.waitForTimeout(450);
    await expect(page.getByText('三尺讲台')).toBeVisible();
    await assertNoHorizontalOverflow(page, 'm14-reload-title');

    expect(pageErrors, `Uncaught page errors: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Console errors: ${consoleErrors.join('\n')}`).toEqual([]);
  });

  test('iPhone SE (375x667) small screen zero overflow & touch flow', async ({ page }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(String(err)));

    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/');
    await page.waitForTimeout(350);
    await assertNoHorizontalOverflow(page, 'mse-title');
    await page.screenshot({ path: path.join(SHOTS_DIR, 'mse-01-title.png') });

    await page.getByRole('button', { name: /38年标准生涯/i }).click();
    await page.getByRole('button', { name: /登记入职|创建角色/i }).click();
    await page.waitForTimeout(300);
    await assertNoHorizontalOverflow(page, 'mse-creator');
    await page.screenshot({ path: path.join(SHOTS_DIR, 'mse-02-creator.png') });

    await page.getByRole('button', { name: /踏上三尺讲台/i }).first().click();
    await page.waitForTimeout(700);
    await assertNoHorizontalOverflow(page, 'mse-tour');
    const tourBox = await page.locator('div[role="region"][aria-label="新教师引导"]').boundingBox();
    expect(tourBox).not.toBeNull();
    if (tourBox) {
      expect(tourBox.x).toBeGreaterThanOrEqual(0);
      expect(tourBox.x + tourBox.width).toBeLessThanOrEqual(376);
      expect(tourBox.y + tourBox.height).toBeLessThanOrEqual(668);
    }
    await page.screenshot({ path: path.join(SHOTS_DIR, 'mse-03-guided-tour.png') });

    await page.getByRole('button', { name: /跳过引导|跳过/i }).first().click();
    await page.waitForTimeout(250);

    const mobileNav = getMobileNav(page);
    await mobileNav.getByRole('button', { name: /日程/ }).click();
    await page.waitForTimeout(300);
    await assertNoHorizontalOverflow(page, 'mse-schedule');
    await page.screenshot({ path: path.join(SHOTS_DIR, 'mse-04-schedule.png') });

    await page.getByRole('button', { name: /智能排班并开启演绎|开始本周期演绎/ }).first().click();
    await page.waitForTimeout(900);
    await expect(page.locator('canvas').first()).toBeVisible();
    await assertNoHorizontalOverflow(page, 'mse-live-campus');
    await page.screenshot({ path: path.join(SHOTS_DIR, 'mse-05-live-campus.png') });

    await mobileNav.getByRole('button', { name: /班级/ }).click();
    await page.waitForTimeout(300);
    await assertNoHorizontalOverflow(page, 'mse-class');
    await page.screenshot({ path: path.join(SHOTS_DIR, 'mse-06-class.png') });

    await mobileNav.getByRole('button', { name: /微信/ }).click();
    await page.waitForTimeout(300);
    await assertNoHorizontalOverflow(page, 'mse-wechat');
    await page.screenshot({ path: path.join(SHOTS_DIR, 'mse-07-wechat.png') });

    await mobileNav.getByRole('button', { name: /更多/ }).click();
    await page.waitForTimeout(300);
    await assertNoHorizontalOverflow(page, 'mse-more');
    await page.screenshot({ path: path.join(SHOTS_DIR, 'mse-08-more-sheet.png') });

    // Landscape smoke check (844x390)
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(250);
    // Dismiss any top-level gameplay modal (e.g. emergency Storylet) first, then close "更多" sheet
    await dismissModals(page);
    const moreDialog = page.locator('div[role="dialog"][aria-label="更多功能菜单"]');
    if (await moreDialog.isVisible().catch(() => false)) {
      await moreDialog.getByRole('button', { name: '关闭', exact: true }).click();
      await page.waitForTimeout(250);
    }
    await dismissModals(page);
    await page.waitForTimeout(200);
    const campusNavBtn = getMobileNav(page).getByRole('button', { name: /校园/ });
    if (await campusNavBtn.isVisible().catch(() => false)) {
      await campusNavBtn.click();
    }
    await page.waitForTimeout(450);
    await assertNoHorizontalOverflow(page, 'mland-campus');
    await page.screenshot({ path: path.join(SHOTS_DIR, 'mland-01-campus.png') });

    expect(pageErrors, `Uncaught page errors: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Console errors: ${consoleErrors.join('\n')}`).toEqual([]);
  });
});
