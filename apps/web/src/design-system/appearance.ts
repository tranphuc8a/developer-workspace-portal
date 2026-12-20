import type { Density, ThemePreference } from './theme';

/**
 * Stored appearance choices and what the browser can do, read by `main.tsx` (first paint) and by
 * `ThemeProvider`, so both start from the same values. Every read is guarded: storage and
 * `matchMedia` can throw or be missing (private windows, tests).
 */

const PREFERENCES: readonly ThemePreference[] = [
  'system',
  'light',
  'dark',
  'blueprint',
  'glass',
  'glass-light',
  'glass-dark',
];

function stored(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function media(query: string): boolean {
  try {
    return window.matchMedia(query).matches;
  } catch {
    return false;
  }
}

export function readPreference(): ThemePreference {
  const value = stored('dwp.ui.theme');
  return PREFERENCES.find((preference) => preference === value) ?? 'system';
}

export function readDensity(): Density {
  return stored('dwp.ui.density') === 'comfortable' ? 'comfortable' : 'compact';
}

export function readReducedMotion(): boolean {
  const value = stored('dwp.ui.reducedMotion');
  if (value === 'true') return true;
  if (value === 'false') return false;
  return media('(prefers-reduced-motion: reduce)');
}

/** `null` = the user never chose: follow the operating system. */
export function readStoredReducedTransparency(): boolean | null {
  const value = stored('dwp.ui.reducedTransparency');
  return value === 'true' ? true : value === 'false' ? false : null;
}

export function readOsReducedTransparency(): boolean {
  return media('(prefers-reduced-transparency: reduce)');
}

export function readRefractionPreference(): boolean {
  return stored('dwp.ui.refraction') !== 'false';
}

/** Without `backdrop-filter` the glass fills would show the wallpaper unblurred behind text. */
export function supportsBackdropBlur(): boolean {
  try {
    return (
      CSS.supports('backdrop-filter', 'blur(1px)') ||
      CSS.supports('-webkit-backdrop-filter', 'blur(1px)')
    );
  } catch {
    return false;
  }
}

/** SVG filters inside `backdrop-filter` only render in Chromium; elsewhere they are ignored. */
export function supportsRefraction(): boolean {
  try {
    return (
      /Chrom(?:e|ium)\/\d+/.test(navigator.userAgent) &&
      CSS.supports('backdrop-filter', 'url(#dwp-refract) blur(1px)')
    );
  } catch {
    return false;
  }
}

/** Effective transparency setting: the user's choice, else the OS, and always reduced if unsupported. */
export function effectiveReducedTransparency(
  preference: boolean | null,
  osReduced: boolean,
  backdropSupported: boolean,
): boolean {
  return !backdropSupported || (preference ?? osReduced);
}
