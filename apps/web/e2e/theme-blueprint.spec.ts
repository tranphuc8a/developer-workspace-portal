import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { expectNoHorizontalOverflow, expectNoSeriousAxeViolations, viewports } from './support';

function captureRuntimeErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    // A fresh browser gets one expected 401 before the API client bootstraps its session.
    if (message.type() === 'error' && !message.text().includes('401 (Unauthorized)')) {
      errors.push(message.text());
    }
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

// The blueprint theme is chosen explicitly (never by `system`), kept in this browser, and passes
// the same overflow and WCAG checks as dark/light.
test.describe('blueprint theme', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => window.localStorage.setItem('dwp.ui.theme', 'blueprint'));
  });

  test('shell: blueprint across supported viewports (overflow + axe)', async ({
    page,
  }, testInfo) => {
    test.slow();
    const runtimeErrors = captureRuntimeErrors(page);
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'blueprint');
    for (const viewport of viewports) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await expect(page.getByRole('main')).toBeVisible();
      await expectNoHorizontalOverflow(page, `blueprint/${viewport.name}`);
      const screenshotPath = testInfo.outputPath(`screenshots/blueprint-${viewport.name}.png`);
      await mkdir(dirname(screenshotPath), { recursive: true });
      await page.screenshot({ path: screenshotPath, fullPage: true });
      await expectNoSeriousAxeViolations(page, `blueprint/${viewport.name}`);
    }
    expect(runtimeErrors).toEqual([]);
  });

  test('design-system gallery: every component passes axe in blueprint', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/_ds');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'blueprint');
    await expect(page.getByRole('heading', { name: 'Design System' })).toBeVisible();
    await expectNoSeriousAxeViolations(page, 'gallery/blueprint');
  });

  test('theme menu and settings can switch to and from blueprint', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/');
    await page.getByRole('button', { name: 'Tùy chọn giao diện, mật độ và ngôn ngữ' }).click();
    await page.getByRole('menuitem', { name: /Giao diện tối/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByRole('button', { name: 'Tùy chọn giao diện, mật độ và ngôn ngữ' }).click();
    await page.getByRole('menuitem', { name: /Giao diện bản vẽ/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'blueprint');
    await expect
      .poll(() => page.evaluate(() => window.localStorage.getItem('dwp.ui.theme')))
      .toBe('blueprint');
  });
});
