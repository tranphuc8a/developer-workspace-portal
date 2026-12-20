/**
 * Displacement map for the glass edge refraction (`feDisplacementMap`): the colour channels say how
 * far each pixel of the backdrop is moved. Neutral grey (128) in the middle, pushing towards the
 * centre in a thin band along every edge, so the content seen through the rim looks bent like the
 * edge of a lens. The map is stretched over the element, so the band scales with its size.
 */

export const REFRACTION_FILTER_ID = 'dwp-refract';

/** RGBA pixels of a `size` × `size` map. `bezel` is the band width as a fraction of the side. */
export function displacementPixels(size: number, bezel: number): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(size * size * 4);
  const strength = (distance: number) => {
    const t = Math.min(1, Math.max(0, 1 - distance / bezel));
    return t * t;
  };
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const u = (x + 0.5) / size;
      const v = (y + 0.5) / size;
      const dx = (u < 0.5 ? 1 : -1) * strength(Math.min(u, 1 - u));
      const dy = (v < 0.5 ? 1 : -1) * strength(Math.min(v, 1 - v));
      const at = (y * size + x) * 4;
      pixels[at] = 128 + 127 * dx;
      pixels[at + 1] = 128 + 127 * dy;
      pixels[at + 2] = 128;
      pixels[at + 3] = 255;
    }
  }
  return pixels;
}

/** PNG data URL of the map, or `null` where canvas is unavailable (tests, locked-down browsers). */
export function displacementMapUrl(size = 128, bezel = 0.09): string | null {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext('2d');
    if (!context) return null;
    const image = context.createImageData(size, size);
    image.data.set(displacementPixels(size, bezel));
    context.putImageData(image, 0, 0);
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}
