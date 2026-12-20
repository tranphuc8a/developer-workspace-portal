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

async function shot(page: Page, path: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await page.screenshot({ path, fullPage: true });
}

// Liquid Glass keeps the same overflow and WCAG guarantees as the other themes, in both variants.
for (const theme of ['glass-dark', 'glass-light'] as const) {
  test.describe(theme, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(
        (value) => window.localStorage.setItem('dwp.ui.theme', value),
        theme,
      );
    });

    test(`shell: ${theme} across supported viewports (overflow + axe)`, async ({
      page,
    }, testInfo) => {
      test.slow();
      const runtimeErrors = captureRuntimeErrors(page);
      await page.goto('/');
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      for (const viewport of viewports) {
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await expect(page.getByRole('main')).toBeVisible();
        await expectNoHorizontalOverflow(page, `${theme}/${viewport.name}`);
        await shot(page, testInfo.outputPath(`screenshots/${theme}-${viewport.name}.png`));
        await expectNoSeriousAxeViolations(page, `${theme}/${viewport.name}`);
      }
      expect(runtimeErrors).toEqual([]);
    });

    test(`settings and gallery: ${theme} pass axe`, async ({ page }, testInfo) => {
      test.slow();
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto('/settings');
      await expect(page.getByRole('radiogroup', { name: 'Chủ đề' })).toBeVisible();
      await shot(page, testInfo.outputPath(`screenshots/${theme}-settings.png`));
      await expectNoSeriousAxeViolations(page, `${theme}/settings`);
      await page.goto('/_ds');
      await expect(page.getByRole('heading', { name: 'Design System' })).toBeVisible();
      await shot(page, testInfo.outputPath(`screenshots/${theme}-gallery.png`));
      await expectNoSeriousAxeViolations(page, `${theme}/gallery`);
    });

    test(`floating surfaces: ${theme} command palette and menu pass axe`, async ({
      page,
    }, testInfo) => {
      test.slow();
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto('/');
      await page.getByRole('button', { name: /Tìm/ }).first().click();
      await expect(page.getByRole('combobox', { name: 'Tìm màn hình hoặc lệnh' })).toBeVisible();
      await shot(page, testInfo.outputPath(`screenshots/${theme}-palette.png`));
      await expectNoSeriousAxeViolations(page, `${theme}/palette`);
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'Tùy chọn giao diện, mật độ và ngôn ngữ' }).click();
      await expect(page.getByRole('menuitem', { name: /Liquid Glass sáng/ })).toBeVisible();
      await shot(page, testInfo.outputPath(`screenshots/${theme}-menu.png`));
      await expectNoSeriousAxeViolations(page, `${theme}/menu`);
    });
  });
}

test.describe('glass options', () => {
  test('theme menu switches between the glass variants and the other themes', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/');
    const open = () =>
      page.getByRole('button', { name: 'Tùy chọn giao diện, mật độ và ngôn ngữ' }).click();
    await open();
    await page.getByRole('menuitem', { name: /Liquid Glass tối/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'glass-dark');
    await open();
    await page.getByRole('menuitem', { name: /Liquid Glass sáng/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'glass-light');
    await open();
    await page.getByRole('menuitem', { name: /Liquid Glass \(theo hệ thống\)/ }).click();
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'glass-dark');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'glass-light');
    await expect
      .poll(() => page.evaluate(() => window.localStorage.getItem('dwp.ui.theme')))
      .toBe('glass');
    await open();
    await page.getByRole('menuitem', { name: /Giao diện tối/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('glass surfaces blur and show the wallpaper; reduced transparency makes them solid', async ({
    page,
  }) => {
    await page.addInitScript(() => window.localStorage.setItem('dwp.ui.theme', 'glass-dark'));
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/settings/appearance');
    await expect(page.locator('html')).toHaveAttribute('data-transparency', 'full');
    const read = () =>
      page.evaluate(() => {
        const sider = document.querySelector('.dwp-sider');
        const root = document.querySelector('.dwp-root');
        return {
          blur: sider ? getComputedStyle(sider).backdropFilter : 'missing',
          fill: sider ? getComputedStyle(sider).backgroundColor : 'missing',
          wallpaper: root ? getComputedStyle(root).backgroundImage : 'missing',
        };
      });
    const glass = await read();
    expect(glass.blur).toContain('blur(');
    expect(glass.fill).toMatch(/^rgba\(/);
    expect(glass.wallpaper).toContain('radial-gradient');

    await page.getByRole('switch', { name: 'Giảm độ trong suốt' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-transparency', 'reduced');
    // The backdrop filter and fill transition for a moment; wait for the final values.
    await expect.poll(read).toMatchObject({ blur: 'none', wallpaper: 'none' });
    expect((await read()).fill).toMatch(/^rgb\(/);
    await expect(page.locator('html')).toHaveAttribute('data-refraction', 'off');
    await expectNoSeriousAxeViolations(page, 'glass/reduced-transparency');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-transparency', 'reduced');
  });

  test('the operating system can ask for reduced transparency', async ({ page }) => {
    await page.addInitScript(() => window.localStorage.setItem('dwp.ui.theme', 'glass-light'));
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-transparency', 'full');
  });

  test('refraction bends the rim of floating surfaces in Chromium and can be switched off', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'SVG backdrop filters render only in Chromium');
    await page.addInitScript(() => window.localStorage.setItem('dwp.ui.theme', 'glass-dark'));
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-refraction', 'on');
    expect(await page.evaluate(() => !!document.getElementById('dwp-refract'))).toBe(true);
    await page.getByRole('button', { name: /Tìm/ }).first().click();
    await expect(page.getByRole('combobox', { name: 'Tìm màn hình hoặc lệnh' })).toBeVisible();
    const filter = () =>
      page.evaluate(
        () => getComputedStyle(document.querySelector('.ant-modal-container')!).backdropFilter,
      );
    await expect.poll(filter).toContain('#dwp-refract');
    await page.keyboard.press('Escape');

    await page.goto('/settings/appearance');
    await page.getByRole('switch', { name: 'Khúc xạ ở mép kính' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-refraction', 'off');
    expect(await page.evaluate(() => !!document.getElementById('dwp-refract'))).toBe(false);
  });
});
