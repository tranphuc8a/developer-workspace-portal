import { useMemo } from 'react';
import { REFRACTION_FILTER_ID, displacementMapUrl } from './refraction';

/**
 * The SVG filter behind `backdrop-filter: url(#dwp-refract)` (Chromium). Rendered only while the
 * refraction is on; the map is drawn once. Everything is expressed in fractions of the element
 * (`objectBoundingBox`), so one filter fits popups of any size.
 */
export function RefractionDefs() {
  const map = useMemo(() => displacementMapUrl(), []);
  if (!map) return null;
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="0"
      height="0"
      style={{ position: 'absolute', pointerEvents: 'none' }}
    >
      <filter
        id={REFRACTION_FILTER_ID}
        x="0"
        y="0"
        width="1"
        height="1"
        filterUnits="objectBoundingBox"
        primitiveUnits="objectBoundingBox"
        colorInterpolationFilters="sRGB"
      >
        <feImage
          href={map}
          x="0"
          y="0"
          width="1"
          height="1"
          preserveAspectRatio="none"
          result="map"
        />
        <feDisplacementMap
          in="SourceGraphic"
          in2="map"
          scale="0.12"
          xChannelSelector="R"
          yChannelSelector="G"
        />
      </filter>
    </svg>
  );
}
