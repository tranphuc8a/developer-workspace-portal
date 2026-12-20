/**
 * Liquid Glass skin (dark and light): translucent surfaces that blur what is behind them, a
 * specular edge, soft shadows and a colourful static wallpaper to blur. Pure data and helpers;
 * `theme.ts` merges these into the shared palettes.
 *
 * Legibility rules (asserted in test/design-system/glass-theme.test.ts):
 * - Text is measured against the glass fill composited over the *worst* backdrop: every wallpaper
 *   colour plus the average of dense content (blur only averages, so these bound the result), at
 *   one and at two stacked layers.
 * - `glassSolid` is the same palette with opaque fills. It is used when transparency is reduced
 *   (user setting, OS preference) or `backdrop-filter` is unsupported, so the skin never depends on
 *   the blur to be readable.
 */

export type GlassMode = 'glass-dark' | 'glass-light';

export const isGlassMode = (mode: string): mode is GlassMode =>
  mode === 'glass-dark' || mode === 'glass-light';

export const glassPalettes = {
  'glass-dark': {
    colorPrimary: '#8ab4ff',
    colorSuccess: '#5be37d',
    colorWarning: '#f0c24a',
    colorError: '#ff8f8a',
    colorErrorHover: '#ffadaa',
    colorErrorActive: '#ff746e',
    colorInfo: '#8ab4ff',
    colorBgBase: '#0a0f1f',
    colorBgLayout: '#0a0f1f',
    colorBgContainer: 'rgba(18, 24, 44, 0.66)',
    colorBgElevated: 'rgba(26, 34, 60, 0.82)',
    colorBgSpotlight: 'rgba(8, 12, 24, 0.92)',
    colorText: '#f3f6ff',
    colorTextSecondary: '#b9c4dc',
    colorTextTertiary: '#9aa7c4',
    colorTextQuaternary: '#7f8cab',
    colorTextLightSolid: '#0a0f1f',
    colorBorder: 'rgba(255, 255, 255, 0.42)',
    colorBorderSecondary: 'rgba(255, 255, 255, 0.16)',
    colorFillTertiary: 'rgba(255, 255, 255, 0.08)',
    colorPrimaryBg: 'rgba(138, 180, 255, 0.18)',
    colorPrimaryBorder: '#8ab4ff',
    colorPrimaryHover: '#a9c8ff',
    colorPrimaryActive: '#6f9df0',
    colorLink: '#8ab4ff',
    boxShadowSecondary: '0 12px 40px rgba(0, 0, 0, 0.45)',
  },
  'glass-light': {
    colorPrimary: '#0852b8',
    colorSuccess: '#14612b',
    colorWarning: '#745000',
    colorError: '#ad1b27',
    colorErrorHover: '#8f141f',
    colorErrorActive: '#730d17',
    colorInfo: '#0852b8',
    colorBgBase: '#e8eefb',
    colorBgLayout: '#e8eefb',
    colorBgContainer: 'rgba(255, 255, 255, 0.74)',
    colorBgElevated: 'rgba(255, 255, 255, 0.88)',
    colorBgSpotlight: 'rgba(20, 28, 44, 0.92)',
    colorText: '#101a2b',
    colorTextSecondary: '#3d4a63',
    colorTextTertiary: '#475570',
    colorTextQuaternary: '#7b879d',
    colorTextLightSolid: '#ffffff',
    colorBorder: 'rgba(16, 26, 43, 0.58)',
    colorBorderSecondary: 'rgba(16, 26, 43, 0.14)',
    colorFillTertiary: 'rgba(16, 26, 43, 0.06)',
    colorPrimaryBg: 'rgba(8, 82, 184, 0.12)',
    colorPrimaryBorder: '#0852b8',
    colorPrimaryHover: '#06429a',
    colorPrimaryActive: '#04327a',
    colorLink: '#0852b8',
    boxShadowSecondary: '0 12px 40px rgba(31, 45, 80, 0.22)',
  },
} as const;

/** Opaque fills for reduced transparency or a browser without `backdrop-filter`. */
export const glassSolid = {
  'glass-dark': {
    colorBgContainer: '#141a30',
    colorBgElevated: '#1c2440',
    colorBgSpotlight: '#080c18',
    colorBorder: '#6f7a96',
    colorBorderSecondary: '#2c3552',
    colorFillTertiary: '#1d2640',
    colorPrimaryBg: '#1a2a4a',
    boxShadowSecondary: '0 8px 24px rgba(0, 0, 0, 0.6)',
  },
  'glass-light': {
    colorBgContainer: '#ffffff',
    colorBgElevated: '#ffffff',
    colorBgSpotlight: '#141c2c',
    colorBorder: '#7d889c',
    colorBorderSecondary: '#d3dae6',
    colorFillTertiary: '#eef1f7',
    colorPrimaryBg: '#e6effc',
    boxShadowSecondary: '0 8px 24px rgba(31, 45, 80, 0.2)',
  },
} as const;

/** Tooltip pairs: the tooltip surface is dark in both variants. */
export const glassTooltipPalettes = {
  'glass-dark': {
    text: '#f3f6ff',
    muted: '#b9c4dc',
    keyBackground: '#1c2440',
    keyBorder: '#6f7a96',
  },
  'glass-light': {
    text: '#ffffff',
    muted: '#b1bac4',
    keyBackground: '#32383f',
    keyBorder: '#57606a',
  },
} as const;

/** Status colours that need to move to stay readable on the glass fills (see theme.ts). */
export const glassStatusColors = {
  'glass-dark': {
    '#8b949e': '#b9c4dc',
    '#f85149': '#ff8f8a',
    '#3fb950': '#5be37d',
    '#f0883e': '#ffa65c',
    '#d29922': '#f0c24a',
  },
  'glass-light': {
    '#1a7f37': '#14612b',
    '#8f5f00': '#745000',
    '#cf222e': '#ad1b27',
    '#0969da': '#0852b8',
    '#59636e': '#475570',
    '#bc4c00': '#9c3b00',
  },
} as Record<GlassMode, Record<string, string>>;

/** Wallpaper colours: the contrast test uses each of them as a worst-case backdrop. */
export const glassBackdrops = {
  'glass-dark': { base: '#0a0f1f', blobs: ['#4a3fd1', '#0c7ea8', '#b0307a'], dense: '#6f7894' },
  'glass-light': { base: '#e8eefb', blobs: ['#9db8ff', '#ffb3d9', '#a8e8c8'], dense: '#8a93a8' },
} as const;

/** Rounder corners than the default scale; controls stay 28px high so these never become pills. */
export const glassShape = {
  borderRadius: 10,
  borderRadiusSM: 8,
  borderRadiusLG: 16,
  borderRadiusXS: 4,
};

function wallpaperCss(mode: GlassMode): string {
  const [first, second, third] = glassBackdrops[mode].blobs;
  return [
    `radial-gradient(52% 46% at 12% 8%, ${first} 0%, transparent 70%)`,
    `radial-gradient(46% 42% at 92% 18%, ${second} 0%, transparent 68%)`,
    `radial-gradient(54% 48% at 70% 98%, ${third} 0%, transparent 72%)`,
  ].join(', ');
}

const NEUTRAL_SHADOW = '0 0 0 0 transparent';

/**
 * Glass-only CSS variables. Every theme gets the same names (neutral values outside glass or when
 * transparency is reduced) so stylesheets never branch on the theme.
 */
export function glassVars(
  mode: string,
  reducedTransparency: boolean,
  surface: string,
): Record<`--${string}`, string> {
  if (!isGlassMode(mode) || reducedTransparency) {
    return {
      '--dwp-wallpaper': 'none',
      '--dwp-glass-backdrop': 'none',
      '--dwp-glass-backdrop-sharp': 'none',
      '--dwp-glass-edge': NEUTRAL_SHADOW,
      '--dwp-glass-shadow': NEUTRAL_SHADOW,
      '--dwp-inset': surface,
    };
  }
  const dark = mode === 'glass-dark';
  return {
    '--dwp-wallpaper': wallpaperCss(mode),
    '--dwp-glass-backdrop': 'blur(22px) saturate(1.6)',
    // Refracting surfaces blur less, otherwise the bent edge is smeared away.
    '--dwp-glass-backdrop-sharp': 'blur(12px) saturate(1.6)',
    '--dwp-glass-edge': dark
      ? 'inset 0 1px 0 rgba(255, 255, 255, 0.34), inset 0 0 0 1px rgba(255, 255, 255, 0.1)'
      : 'inset 0 1px 0 rgba(255, 255, 255, 0.9), inset 0 0 0 1px rgba(255, 255, 255, 0.55)',
    '--dwp-glass-shadow': dark
      ? '0 10px 32px rgba(0, 0, 0, 0.38)'
      : '0 10px 32px rgba(31, 45, 80, 0.16)',
    '--dwp-inset': dark ? 'rgba(14, 19, 36, 0.86)' : 'rgba(255, 255, 255, 0.9)',
  };
}
