import { describe, expect, it } from 'vitest';
import { buildTheme, dwpCssVars, resolvedMode, statusTokens } from '../../src/design-system/theme';
import { contrastRatio, terminalTheme } from '../../src/design-system/terminal-theme';
import { LANE_PALETTE } from '../../src/screens/repositories/advanced/graph-model';

const token = (name: string) => {
  const value = (buildTheme('blueprint').token as Record<string, unknown>)[name];
  return String(value);
};

describe('blueprint theme', () => {
  const surfaces = ['colorBgLayout', 'colorBgContainer', 'colorBgElevated', 'colorFillTertiary'];

  it('keeps text readable on every surface (WCAG AA)', () => {
    for (const surface of surfaces) {
      for (const text of ['colorText', 'colorTextSecondary', 'colorTextTertiary', 'colorPrimary']) {
        expect(contrastRatio(token(text), token(surface)), `${text} on ${surface}`).toBeGreaterThan(
          4.5,
        );
      }
    }
  });

  it('keeps control borders and button text visible', () => {
    expect(contrastRatio(token('colorBorder'), token('colorBgContainer'))).toBeGreaterThanOrEqual(
      3,
    );
    expect(contrastRatio(token('colorTextLightSolid'), token('colorPrimary'))).toBeGreaterThan(7);
    expect(contrastRatio(token('colorTextLightSolid'), token('colorError'))).toBeGreaterThan(4.5);
  });

  it('keeps every status colour readable on the container and hover surfaces', () => {
    const blueprint = JSON.stringify(statusTokens.blueprint);
    const colors = new Set([...blueprint.matchAll(/"color":"(#[0-9a-f]{6})"/g)].map((m) => m[1]!));
    expect(colors.size).toBeGreaterThan(5);
    for (const color of colors) {
      for (const surface of ['colorBgContainer', 'colorBgElevated', 'colorFillTertiary']) {
        expect(
          contrastRatio(color, token(surface)),
          `${color} on ${surface}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('keeps the same state keys as the dark theme', () => {
    expect(Object.keys(statusTokens.blueprint)).toEqual(Object.keys(statusTokens.dark));
  });

  it('draws graph lanes and terminal text with enough contrast', () => {
    for (const color of LANE_PALETTE.blueprint) {
      expect(contrastRatio(color, token('colorBgContainer'))).toBeGreaterThanOrEqual(3);
    }
    const terminal = terminalTheme('blueprint');
    expect(contrastRatio(terminal.foreground, terminal.background)).toBeGreaterThanOrEqual(7);
  });

  it('uses the dark algorithm, square corners and a visible grid', () => {
    const config = buildTheme('blueprint');
    expect(Array.isArray(config.algorithm)).toBe(true);
    const vars = dwpCssVars('blueprint');
    expect(vars['--dwp-radius']).toBe('2px');
    expect(vars['--dwp-grid-minor']).not.toBe('transparent');
    expect(dwpCssVars('dark')['--dwp-grid-minor']).toBe('transparent');
    expect(dwpCssVars('dark')['--dwp-radius']).toBe('6px');
  });

  it('resolves a stored blueprint preference regardless of the system scheme', () => {
    expect(resolvedMode('blueprint', false)).toBe('blueprint');
    expect(resolvedMode('blueprint', true)).toBe('blueprint');
    expect(resolvedMode('system', true)).toBe('dark');
  });
});
