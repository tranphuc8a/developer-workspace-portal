import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  readPreference,
  readRefractionPreference,
  readStoredReducedTransparency,
  supportsRefraction,
} from '../../src/design-system/appearance';
import { displacementMapUrl, displacementPixels } from '../../src/design-system/refraction';

const SIZE = 32;
const pixel = (pixels: Uint8ClampedArray, x: number, y: number) => {
  const at = (y * SIZE + x) * 4;
  return { r: pixels[at]!, g: pixels[at + 1]!, b: pixels[at + 2]!, a: pixels[at + 3]! };
};

describe('refraction displacement map', () => {
  const pixels = displacementPixels(SIZE, 0.1);

  it('is neutral grey in the middle, so the content there is not moved', () => {
    expect(pixel(pixels, 16, 16)).toEqual({ r: 128, g: 128, b: 128, a: 255 });
  });

  it('pushes the rim towards the centre: left/top positive, right/bottom negative', () => {
    expect(pixel(pixels, 0, 16).r).toBeGreaterThan(200);
    expect(pixel(pixels, SIZE - 1, 16).r).toBeLessThan(60);
    expect(pixel(pixels, 16, 0).g).toBeGreaterThan(200);
    expect(pixel(pixels, 16, SIZE - 1).g).toBeLessThan(60);
    // A side edge moves content along x only; the other channel stays neutral.
    expect(pixel(pixels, 0, 16).g).toBe(128);
  });

  it('combines both channels in the corners and is mirror-symmetric', () => {
    const corner = pixel(pixels, 0, 0);
    expect(corner.r).toBeGreaterThan(200);
    expect(corner.g).toBeGreaterThan(200);
    const far = pixel(pixels, SIZE - 1, SIZE - 1);
    expect(corner.r + far.r).toBeGreaterThanOrEqual(255);
    expect(corner.r + far.r).toBeLessThanOrEqual(257);
  });

  it('says so with null when there is no canvas to draw on', () => {
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    expect(displacementMapUrl()).toBeNull();
    getContext.mockRestore();
  });
});

describe('stored appearance', () => {
  afterEach(() => window.localStorage.clear());

  it('reads every theme preference, ignoring unknown values', () => {
    for (const value of [
      'system',
      'light',
      'dark',
      'blueprint',
      'glass',
      'glass-light',
      'glass-dark',
    ]) {
      window.localStorage.setItem('dwp.ui.theme', value);
      expect(readPreference()).toBe(value);
    }
    window.localStorage.setItem('dwp.ui.theme', 'neon');
    expect(readPreference()).toBe('system');
  });

  it('keeps "never chosen" apart from an explicit transparency choice', () => {
    expect(readStoredReducedTransparency()).toBeNull();
    window.localStorage.setItem('dwp.ui.reducedTransparency', 'true');
    expect(readStoredReducedTransparency()).toBe(true);
    window.localStorage.setItem('dwp.ui.reducedTransparency', 'false');
    expect(readStoredReducedTransparency()).toBe(false);
  });

  it('wants refraction unless it was switched off, and never claims support in jsdom', () => {
    expect(readRefractionPreference()).toBe(true);
    window.localStorage.setItem('dwp.ui.refraction', 'false');
    expect(readRefractionPreference()).toBe(false);
    expect(supportsRefraction()).toBe(false);
  });
});
