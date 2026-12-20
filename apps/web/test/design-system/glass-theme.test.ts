import { describe, expect, it } from 'vitest';
import {
  effectiveReducedTransparency,
  supportsBackdropBlur,
} from '../../src/design-system/appearance';
import { glassBackdrops, glassVars, type GlassMode } from '../../src/design-system/glass-theme';
import {
  buildTheme,
  dwpCssVars,
  resolvedMode,
  skinOf,
  statusTokens,
  surfaceOf,
} from '../../src/design-system/theme';
import { contrastRatio, terminalTheme } from '../../src/design-system/terminal-theme';
import { LANE_PALETTE } from '../../src/screens/repositories/advanced/graph-model';

type Rgba = [number, number, number, number];

function parse(color: string): Rgba {
  const value = color.trim();
  if (value.startsWith('#')) {
    const channel = (at: number) => Number.parseInt(value.slice(at, at + 2), 16);
    return [channel(1), channel(3), channel(5), 1];
  }
  const parts = /rgba?\(([^)]+)\)/.exec(value)?.[1]?.split(',').map(Number) ?? [];
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0, parts[3] ?? 1];
}

function hex(rgb: Rgba): string {
  return `#${rgb
    .slice(0, 3)
    .map((v) => Math.round(v).toString(16).padStart(2, '0'))
    .join('')}`;
}

/** `top` drawn over the opaque `bottom`. */
function over(top: string, bottom: string): string {
  const [t, b] = [parse(top), parse(bottom)];
  const alpha = t[3];
  return hex([0, 1, 2].map((i) => t[i]! * alpha + b[i]! * (1 - alpha)) as unknown as Rgba);
}

const token = (mode: GlassMode, name: string, reduced = false) =>
  String((buildTheme(mode, 'compact', false, reduced).token as Record<string, unknown>)[name]);

const MODES: GlassMode[] = ['glass-dark', 'glass-light'];

/** Every surface text can sit on, over every worst-case backdrop, at one and at two layers. */
function surfacesOf(mode: GlassMode): { label: string; color: string }[] {
  const { base, blobs, dense } = glassBackdrops[mode];
  const fills = {
    container: token(mode, 'colorBgContainer'),
    elevated: token(mode, 'colorBgElevated'),
    inset: glassVars(mode, false, '')['--dwp-inset'] ?? '',
  };
  const out: { label: string; color: string }[] = [];
  for (const backdrop of [base, ...blobs, dense]) {
    for (const [name, fill] of Object.entries(fills)) {
      const one = over(fill, backdrop);
      out.push({ label: `${name} on ${backdrop}`, color: one });
      out.push({ label: `${name}×2 on ${backdrop}`, color: over(fill, one) });
    }
  }
  return out;
}

describe('liquid glass themes', () => {
  for (const mode of MODES) {
    describe(mode, () => {
      it('keeps text, links and semantic colours readable on every glass surface (WCAG AA)', () => {
        for (const { label, color } of surfacesOf(mode)) {
          for (const name of [
            'colorText',
            'colorTextSecondary',
            'colorTextTertiary',
            'colorPrimary',
            'colorSuccess',
            'colorWarning',
            'colorError',
          ]) {
            expect(contrastRatio(token(mode, name), color), `${name} on ${label}`).toBeGreaterThan(
              4.5,
            );
          }
        }
      });

      it('keeps control borders visible (3:1) and button text readable', () => {
        for (const { label, color } of surfacesOf(mode)) {
          const border = over(token(mode, 'colorBorder'), color);
          expect(contrastRatio(border, color), `border on ${label}`).toBeGreaterThanOrEqual(3);
        }
        expect(
          contrastRatio(token(mode, 'colorTextLightSolid'), token(mode, 'colorPrimary')),
        ).toBeGreaterThan(4.5);
        expect(
          contrastRatio(token(mode, 'colorTextLightSolid'), token(mode, 'colorError')),
        ).toBeGreaterThan(4.5);
      });

      it('keeps every status colour readable on glass surfaces', () => {
        const colors = new Set(
          [...JSON.stringify(statusTokens[mode]).matchAll(/"color":"(#[0-9a-f]{6})"/g)].map(
            (match) => match[1]!,
          ),
        );
        expect(colors.size).toBeGreaterThan(5);
        for (const { label, color } of surfacesOf(mode)) {
          for (const status of colors) {
            expect(contrastRatio(status, color), `${status} on ${label}`).toBeGreaterThanOrEqual(
              4.5,
            );
          }
        }
      });

      it('draws graph lanes and terminal text on the opaque inset tier', () => {
        const inset = over(
          glassVars(mode, false, '')['--dwp-inset'] ?? '',
          glassBackdrops[mode].dense,
        );
        for (const lane of LANE_PALETTE[mode]) {
          expect(contrastRatio(lane, inset), `lane ${lane}`).toBeGreaterThanOrEqual(3);
        }
        const terminal = terminalTheme(mode);
        expect(contrastRatio(terminal.foreground, terminal.background)).toBeGreaterThanOrEqual(7);
      });

      it('falls back to opaque fills, no blur and no wallpaper when transparency is reduced', () => {
        for (const name of ['colorBgContainer', 'colorBgElevated', 'colorBgSpotlight']) {
          expect(token(mode, name, true), name).toMatch(/^#[0-9a-f]{6}$/);
        }
        const solid = dwpCssVars(mode, 'compact', true);
        expect(solid['--dwp-glass-backdrop']).toBe('none');
        expect(solid['--dwp-wallpaper']).toBe('none');
        expect(solid['--dwp-surface']).toMatch(/^#[0-9a-f]{6}$/);
        for (const name of [
          'colorText',
          'colorTextSecondary',
          'colorTextTertiary',
          'colorPrimary',
        ]) {
          expect(
            contrastRatio(token(mode, name, true), token(mode, 'colorBgContainer', true)),
            name,
          ).toBeGreaterThan(4.5);
        }
        expect(
          contrastRatio(token(mode, 'colorBorder', true), token(mode, 'colorBgContainer', true)),
        ).toBeGreaterThanOrEqual(3);
      });

      it('blurs, shows a wallpaper and rounds corners when transparency is full', () => {
        const vars = dwpCssVars(mode);
        expect(vars['--dwp-glass-backdrop']).toContain('blur(');
        expect(vars['--dwp-wallpaper']).toContain('radial-gradient');
        expect(vars['--dwp-radius']).toBe('10px');
      });
    });
  }

  it('maps modes to a skin and a brightness', () => {
    expect(MODES.map(skinOf)).toEqual(['glass', 'glass']);
    expect(surfaceOf('glass-dark')).toBe('dark');
    expect(surfaceOf('glass-light')).toBe('light');
    expect(surfaceOf('blueprint')).toBe('dark');
    expect(skinOf('dark')).toBe('standard');
  });

  it('lets the `glass` preference follow the system scheme and honours explicit variants', () => {
    expect(resolvedMode('glass', true)).toBe('glass-dark');
    expect(resolvedMode('glass', false)).toBe('glass-light');
    expect(resolvedMode('glass-light', true)).toBe('glass-light');
    expect(resolvedMode('glass-dark', false)).toBe('glass-dark');
    expect(resolvedMode('system', true)).toBe('dark');
  });

  it('exposes the same glass variables in every theme, neutral outside glass', () => {
    const glassNames = Object.keys(dwpCssVars('glass-dark')).filter((name) =>
      /glass|wallpaper|inset/.test(name),
    );
    expect(glassNames.length).toBeGreaterThanOrEqual(5);
    for (const mode of ['dark', 'light', 'blueprint'] as const) {
      const vars = dwpCssVars(mode);
      for (const name of glassNames)
        expect(vars[name as `--${string}`], `${mode} ${name}`).toBeDefined();
      expect(vars['--dwp-glass-backdrop']).toBe('none');
      expect(vars['--dwp-wallpaper']).toBe('none');
      expect(vars['--dwp-inset']).toBe(vars['--dwp-surface']);
    }
  });

  it('reduces transparency by choice, by the OS, or when blur is unsupported', () => {
    expect(effectiveReducedTransparency(null, false, true)).toBe(false);
    expect(effectiveReducedTransparency(null, true, true)).toBe(true);
    expect(effectiveReducedTransparency(false, true, true)).toBe(false);
    expect(effectiveReducedTransparency(true, false, true)).toBe(true);
    expect(effectiveReducedTransparency(false, false, false)).toBe(true);
    expect(typeof supportsBackdropBlur()).toBe('boolean');
  });
});
