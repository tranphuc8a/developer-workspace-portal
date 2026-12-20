import { theme, type MappingAlgorithm, type ThemeConfig } from 'antd';
import type { CSSProperties } from 'react';
import {
  glassPalettes,
  glassShape,
  glassSolid,
  glassStatusColors,
  glassTooltipPalettes,
  glassVars,
  isGlassMode,
} from './glass-theme';

export type Mode = 'dark' | 'light' | 'blueprint' | 'glass-dark' | 'glass-light';
/** `glass` follows the operating-system light/dark setting, like `system` does for the plain themes. */
export type ThemePreference = 'system' | 'glass' | Mode;
export type Skin = 'standard' | 'blueprint' | 'glass';
/** Brightness a mode is drawn at: picks the antd algorithm and light-on-dark status colours. */
export const surfaceOf = (mode: Mode): 'dark' | 'light' =>
  mode === 'light' || mode === 'glass-light' ? 'light' : 'dark';
export const isDarkSurface = (mode: Mode): boolean => surfaceOf(mode) === 'dark';
export const skinOf = (mode: Mode): Skin =>
  mode === 'blueprint' ? 'blueprint' : isGlassMode(mode) ? 'glass' : 'standard';
export type Density = 'compact' | 'comfortable';

const commonTokens = {
  fontFamily:
    'Inter, "Segoe UI", system-ui, -apple-system, "Noto Sans", "Helvetica Neue", Arial, sans-serif',
  fontFamilyCode:
    '"JetBrains Mono", "Cascadia Code", "Cascadia Mono", Consolas, "SFMono-Regular", monospace',
  fontSize: 13,
  lineHeight: 1.5,
  borderRadius: 6,
  borderRadiusSM: 4,
  borderRadiusLG: 8,
  borderRadiusXS: 2,
  controlHeight: 28,
  controlHeightSM: 24,
  controlHeightLG: 32,
  sizeUnit: 4,
  sizeStep: 4,
  motionDurationFast: '0.1s',
  motionDurationMid: '0.15s',
  motionDurationSlow: '0.25s',
  boxShadow: 'none',
  wireframe: false,
};

const palettes = {
  dark: {
    colorPrimary: '#4c9aff',
    colorSuccess: '#3fb950',
    colorWarning: '#d29922',
    colorError: '#f85149',
    colorErrorHover: '#ff7b72',
    colorErrorActive: '#e5534b',
    colorInfo: '#58a6ff',
    colorBgBase: '#0d1117',
    colorBgLayout: '#0d1117',
    colorBgContainer: '#161b22',
    colorBgElevated: '#1c2128',
    colorBgSpotlight: '#2d333b',
    colorText: '#e6edf3',
    colorTextSecondary: '#9da7b3',
    colorTextTertiary: '#8b949e',
    colorTextQuaternary: '#6e7681',
    colorTextLightSolid: '#0d1117',
    colorBorder: '#6e7681',
    colorBorderSecondary: '#2d333b',
    colorFillTertiary: '#1f2630',
    colorPrimaryBg: '#1f2f45',
    colorPrimaryBorder: '#4c9aff',
    colorPrimaryHover: '#79b3ff',
    colorPrimaryActive: '#3b87e6',
    colorLink: '#4c9aff',
    boxShadowSecondary: '0 8px 24px rgba(1, 4, 9, 0.6), 0 0 0 1px #2d333b',
  },
  light: {
    colorPrimary: '#0969da',
    colorSuccess: '#1a7f37',
    colorWarning: '#8f5f00',
    // Hover/active are explicit like colorPrimaryHover: antd's derived tint of colorError is lighter
    // than 4.5:1 on white, and a danger button keeps its hover color while its popconfirm is open.
    colorError: '#cf222e',
    colorErrorHover: '#a40e26',
    colorErrorActive: '#82071e',
    colorInfo: '#0969da',
    colorBgBase: '#f6f8fa',
    colorBgLayout: '#f6f8fa',
    colorBgContainer: '#ffffff',
    colorBgElevated: '#ffffff',
    colorBgSpotlight: '#1f2328',
    colorText: '#1f2328',
    colorTextSecondary: '#4b5563',
    colorTextTertiary: '#59636e',
    colorTextQuaternary: '#8c959f',
    colorTextLightSolid: '#ffffff',
    colorBorder: '#848d97',
    colorBorderSecondary: '#d0d7de',
    colorFillTertiary: '#eef1f4',
    colorPrimaryBg: '#ebf3fc',
    colorPrimaryBorder: '#0969da',
    colorPrimaryHover: '#0860c7',
    colorPrimaryActive: '#0550ae',
    colorLink: '#0969da',
    boxShadowSecondary: '0 8px 24px rgba(31, 35, 40, 0.15)',
  },
  // Technical-drawing palette: Prussian-blue sheet, pale line work, cyan accent. Contrast of text and
  // status colours is asserted in test/design-system/blueprint-theme.test.ts.
  blueprint: {
    colorPrimary: '#5cc8ff',
    colorSuccess: '#56d364',
    colorWarning: '#e3b341',
    colorError: '#ff8a84',
    colorErrorHover: '#ffa8a3',
    colorErrorActive: '#ff6e67',
    colorInfo: '#79c0ff',
    colorBgBase: '#091f38',
    colorBgLayout: '#091f38',
    colorBgContainer: '#0c2d50',
    colorBgElevated: '#0f3860',
    colorBgSpotlight: '#041525',
    colorText: '#e8f4ff',
    colorTextSecondary: '#a9c7e6',
    colorTextTertiary: '#8fb2d6',
    colorTextQuaternary: '#7ea3c9',
    colorTextLightSolid: '#06182b',
    colorBorder: '#5b8fc4',
    colorBorderSecondary: '#3a6ea8',
    colorFillTertiary: '#123f6b',
    colorPrimaryBg: '#0f3d6e',
    colorPrimaryBorder: '#5cc8ff',
    colorPrimaryHover: '#8adaff',
    colorPrimaryActive: '#3fb4f0',
    colorLink: '#5cc8ff',
    boxShadowSecondary: '0 0 0 1px #5b8fc4',
  },
  ...glassPalettes,
} as const;

/** The palette a mode is drawn with; glass falls back to opaque fills when transparency is reduced. */
function paletteFor(mode: Mode, reducedTransparency: boolean) {
  const palette = palettes[mode];
  return reducedTransparency && isGlassMode(mode) ? { ...palette, ...glassSolid[mode] } : palette;
}

const tooltipPalettes = {
  dark: {
    text: '#e6edf3',
    muted: '#b1bac4',
    keyBackground: '#1c2128',
    keyBorder: '#484f58',
  },
  light: {
    text: '#ffffff',
    muted: '#b1bac4',
    keyBackground: '#32383f',
    keyBorder: '#57606a',
  },
  blueprint: {
    text: '#e8f4ff',
    muted: '#a9c7e6',
    keyBackground: '#0c2d50',
    keyBorder: '#5b8fc4',
  },
  ...glassTooltipPalettes,
} as const;

/** Shared state colors: components read these instead of inventing status colors. */
const baseStatusTokens = {
  dark: {
    execution: {
      Pending: {
        color: '#8b949e',
        labelKey: 'status.execution.Pending',
        icon: 'MinusCircleOutlined',
      },
      Queued: { color: '#8b949e', labelKey: 'status.execution.Queued', icon: 'HourglassOutlined' },
      Starting: {
        color: '#79c0ff',
        labelKey: 'status.execution.Starting',
        icon: 'LoadingOutlined',
        spin: true,
      },
      Running: { color: '#56d364', labelKey: 'status.execution.Running', pulse: true },
      Succeeded: {
        color: '#3fb950',
        labelKey: 'status.execution.Succeeded',
        icon: 'CheckCircleFilled',
      },
      Failed: { color: '#f85149', labelKey: 'status.execution.Failed', icon: 'CloseCircleFilled' },
      Cancelled: {
        color: '#8b949e',
        labelKey: 'status.execution.Cancelled',
        icon: 'StopOutlined',
        strike: true,
      },
      TimedOut: {
        color: '#f0883e',
        labelKey: 'status.execution.TimedOut',
        icon: 'FieldTimeOutlined',
      },
      Unknown: {
        color: '#8b949e',
        labelKey: 'status.execution.Unknown',
        icon: 'QuestionCircleOutlined',
      },
    },
    process: {
      Starting: {
        color: '#79c0ff',
        labelKey: 'status.process.Starting',
        icon: 'LoadingOutlined',
        spin: true,
      },
      Running: { color: '#56d364', labelKey: 'status.process.Running', pulse: true },
      Stopping: {
        color: '#d29922',
        labelKey: 'status.process.Stopping',
        icon: 'LoadingOutlined',
        spin: true,
      },
      Stopped: {
        color: '#8b949e',
        labelKey: 'status.process.Stopped',
        icon: 'PauseCircleOutlined',
      },
      Exited: { color: '#3fb950', labelKey: 'status.process.Exited', icon: 'CheckCircleFilled' },
      Crashed: { color: '#f85149', labelKey: 'status.process.Crashed', icon: 'CloseCircleFilled' },
      Orphan: { color: '#d29922', labelKey: 'status.process.Orphan', icon: 'WarningFilled' },
      Unknown: {
        color: '#8b949e',
        labelKey: 'status.process.Unknown',
        icon: 'QuestionCircleOutlined',
      },
    },
    service: {
      Stopped: {
        color: '#8b949e',
        labelKey: 'status.service.Stopped',
        icon: 'PauseCircleOutlined',
      },
      Starting: {
        color: '#79c0ff',
        labelKey: 'status.service.Starting',
        icon: 'LoadingOutlined',
        spin: true,
      },
      Ready: { color: '#56d364', labelKey: 'status.service.Ready', pulse: true },
      Degraded: {
        color: '#d29922',
        labelKey: 'status.service.Degraded',
        icon: 'ExclamationCircleFilled',
      },
      Failed: { color: '#f85149', labelKey: 'status.service.Failed', icon: 'CloseCircleFilled' },
      Blocked: { color: '#8b949e', labelKey: 'status.service.Blocked', icon: 'LockOutlined' },
      Unknown: {
        color: '#8b949e',
        labelKey: 'status.service.Unknown',
        icon: 'QuestionCircleOutlined',
      },
    },
  },
  light: {
    execution: {
      Pending: {
        color: '#59636e',
        labelKey: 'status.execution.Pending',
        icon: 'MinusCircleOutlined',
      },
      Queued: { color: '#59636e', labelKey: 'status.execution.Queued', icon: 'HourglassOutlined' },
      Starting: {
        color: '#0969da',
        labelKey: 'status.execution.Starting',
        icon: 'LoadingOutlined',
        spin: true,
      },
      Running: { color: '#1a7f37', labelKey: 'status.execution.Running', pulse: true },
      Succeeded: {
        color: '#116329',
        labelKey: 'status.execution.Succeeded',
        icon: 'CheckCircleFilled',
      },
      Failed: { color: '#cf222e', labelKey: 'status.execution.Failed', icon: 'CloseCircleFilled' },
      Cancelled: {
        color: '#59636e',
        labelKey: 'status.execution.Cancelled',
        icon: 'StopOutlined',
        strike: true,
      },
      TimedOut: {
        color: '#bc4c00',
        labelKey: 'status.execution.TimedOut',
        icon: 'FieldTimeOutlined',
      },
      Unknown: {
        color: '#59636e',
        labelKey: 'status.execution.Unknown',
        icon: 'QuestionCircleOutlined',
      },
    },
    process: {
      Starting: {
        color: '#0969da',
        labelKey: 'status.process.Starting',
        icon: 'LoadingOutlined',
        spin: true,
      },
      Running: { color: '#1a7f37', labelKey: 'status.process.Running', pulse: true },
      Stopping: {
        color: '#8f5f00',
        labelKey: 'status.process.Stopping',
        icon: 'LoadingOutlined',
        spin: true,
      },
      Stopped: {
        color: '#59636e',
        labelKey: 'status.process.Stopped',
        icon: 'PauseCircleOutlined',
      },
      Exited: { color: '#116329', labelKey: 'status.process.Exited', icon: 'CheckCircleFilled' },
      Crashed: { color: '#cf222e', labelKey: 'status.process.Crashed', icon: 'CloseCircleFilled' },
      Orphan: { color: '#8f5f00', labelKey: 'status.process.Orphan', icon: 'WarningFilled' },
      Unknown: {
        color: '#59636e',
        labelKey: 'status.process.Unknown',
        icon: 'QuestionCircleOutlined',
      },
    },
    service: {
      Stopped: {
        color: '#59636e',
        labelKey: 'status.service.Stopped',
        icon: 'PauseCircleOutlined',
      },
      Starting: {
        color: '#0969da',
        labelKey: 'status.service.Starting',
        icon: 'LoadingOutlined',
        spin: true,
      },
      Ready: { color: '#1a7f37', labelKey: 'status.service.Ready', pulse: true },
      Degraded: {
        color: '#8f5f00',
        labelKey: 'status.service.Degraded',
        icon: 'ExclamationCircleFilled',
      },
      Failed: { color: '#cf222e', labelKey: 'status.service.Failed', icon: 'CloseCircleFilled' },
      Blocked: { color: '#59636e', labelKey: 'status.service.Blocked', icon: 'LockOutlined' },
      Unknown: {
        color: '#59636e',
        labelKey: 'status.service.Unknown',
        icon: 'QuestionCircleOutlined',
      },
    },
  },
} as const;

/** Dark status colours that fall under 4.5:1 on the blueprint surfaces, mapped to lighter ones. */
const blueprintStatusColors: Record<string, string> = {
  '#8b949e': '#a9c7e6',
  '#f85149': '#ff8a84',
  '#3fb950': '#56d364',
  '#f0883e': '#ffa65c',
  '#d29922': '#e3b341',
};

function recolorStatus<T>(value: T, map: Record<string, string>): T {
  if (Array.isArray(value)) return value.map((entry) => recolorStatus(entry, map)) as T;
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [
      key,
      key === 'color' && typeof entry === 'string'
        ? (map[entry] ?? entry)
        : recolorStatus(entry, map),
    ]),
  ) as T;
}

export const statusTokens = {
  ...baseStatusTokens,
  blueprint: recolorStatus(baseStatusTokens.dark, blueprintStatusColors),
  'glass-dark': recolorStatus(baseStatusTokens.dark, glassStatusColors['glass-dark']),
  'glass-light': recolorStatus(baseStatusTokens.light, glassStatusColors['glass-light']),
} as const;

export type StatusKind = keyof (typeof statusTokens)['dark'];
export type StatusState<K extends StatusKind> = keyof (typeof statusTokens)['dark'][K] & string;

const componentTokens = {
  Layout: {
    headerHeight: 40,
    headerPadding: '0 12px',
  },
  Menu: {
    itemHeight: 32,
    itemMarginInline: 4,
    itemBorderRadius: 4,
    iconSize: 16,
    activeBarBorderWidth: 0,
  },
  Table: {
    cellPaddingBlock: 6,
    cellPaddingInline: 8,
    cellPaddingBlockSM: 4,
    headerBg: 'transparent',
    headerSplitColor: 'transparent',
  },
  Tabs: {
    horizontalItemPadding: '6px 12px',
    horizontalMargin: '0 0 0 0',
    titleFontSize: 13,
  },
  Button: {
    defaultShadow: 'none',
    primaryShadow: 'none',
    dangerShadow: 'none',
    paddingInlineSM: 8,
    fontWeight: 500,
  },
  Card: {
    bodyPadding: 12,
    headerHeight: 36,
    boxShadow: 'none',
  },
  Tag: {
    borderRadiusSM: 4,
    fontSizeSM: 11,
  },
  Splitter: {
    splitBarSize: 1,
    splitTriggerSize: 8,
    splitBarDraggableSize: 24,
  },
  Statistic: {
    titleFontSize: 12,
    contentFontSize: 20,
  },
  Alert: {
    withDescriptionPadding: '8px 12px',
    defaultPadding: '4px 12px',
  },
  Tooltip: {
    colorTextLightSolid: undefined,
  },
  Tree: {
    titleHeight: 24,
  },
  Typography: {
    titleMarginBottom: 0,
  },
} as const;

/** Corner radii: blueprint is square and hairline-framed, glass is rounder, the rest use the base scale. */
const shapes = {
  rounded: { borderRadius: 6, borderRadiusSM: 4, borderRadiusLG: 8, borderRadiusXS: 2 },
  square: { borderRadius: 2, borderRadiusSM: 2, borderRadiusLG: 2, borderRadiusXS: 0 },
} as const;
const shapeFor = (mode: Mode) =>
  mode === 'blueprint' ? shapes.square : isGlassMode(mode) ? glassShape : shapes.rounded;

/** Sheet grid drawn behind the layout (blueprint only; transparent elsewhere). */
const gridFor = (mode: Mode) =>
  mode === 'blueprint'
    ? { size: '24px', minor: 'rgba(92, 200, 255, 0.07)', major: 'rgba(92, 200, 255, 0.16)' }
    : { size: '24px', minor: 'transparent', major: 'transparent' };

type ThemeVariables = CSSProperties & Record<`--${string}`, string>;

export function resolvedMode(preference: ThemePreference, systemDark: boolean): Mode {
  if (preference === 'system') return systemDark ? 'dark' : 'light';
  if (preference === 'glass') return systemDark ? 'glass-dark' : 'glass-light';
  return preference;
}

/**
 * antd 6 applies algorithms to semantic seed values. A final mapping algorithm
 * restores the approved DWP palette and compact scale after those transforms.
 */
export function buildTheme(
  mode: Mode,
  density: Density = 'compact',
  reducedMotion = false,
  reducedTransparency = false,
): ThemeConfig {
  const palette = paletteFor(mode, reducedTransparency);
  const baseAlgorithm = isDarkSurface(mode) ? theme.darkAlgorithm : theme.defaultAlgorithm;
  const shape = shapeFor(mode);
  const restoreDwpTokens: MappingAlgorithm = (_seedTokens, derivedTokens) =>
    ({
      ...(derivedTokens ?? {}),
      ...palette,
      ...commonTokens,
      ...shape,
      fontSize: density === 'compact' ? 13 : 14,
      fontSizeSM: density === 'compact' ? 12 : 13,
      fontSizeLG: density === 'compact' ? 14 : 16,
      lineHeight: density === 'compact' ? 1.5 : 1.5,
      controlHeight: density === 'compact' ? 28 : 32,
      controlHeightSM: density === 'compact' ? 24 : 28,
      controlHeightLG: density === 'compact' ? 32 : 40,
      motion: !reducedMotion,
      motionDurationFast: reducedMotion ? '0s' : commonTokens.motionDurationFast,
      motionDurationMid: reducedMotion ? '0s' : commonTokens.motionDurationMid,
      motionDurationSlow: reducedMotion ? '0s' : commonTokens.motionDurationSlow,
    }) as ReturnType<typeof theme.darkAlgorithm>;
  const algorithms: MappingAlgorithm[] = [baseAlgorithm];
  if (density === 'compact') algorithms.push(theme.compactAlgorithm);
  algorithms.push(restoreDwpTokens);

  return {
    algorithm: algorithms,
    hashed: false,
    token: {
      ...commonTokens,
      ...palette,
      ...shape,
      fontSize: density === 'compact' ? 13 : 14,
      fontSizeSM: density === 'compact' ? 12 : 13,
      fontSizeLG: density === 'compact' ? 14 : 16,
      controlHeight: density === 'compact' ? 28 : 32,
      controlHeightSM: density === 'compact' ? 24 : 28,
      controlHeightLG: density === 'compact' ? 32 : 40,
      lineWidthFocus: 2,
      motion: !reducedMotion,
      motionDurationFast: reducedMotion ? '0s' : commonTokens.motionDurationFast,
      motionDurationMid: reducedMotion ? '0s' : commonTokens.motionDurationMid,
      motionDurationSlow: reducedMotion ? '0s' : commonTokens.motionDurationSlow,
    },
    components: {
      ...componentTokens,
      Layout: {
        ...componentTokens.Layout,
        headerBg: palette.colorBgContainer,
        siderBg: palette.colorBgContainer,
        bodyBg: palette.colorBgLayout,
      },
      Menu: {
        ...componentTokens.Menu,
        itemBorderRadius: shape.borderRadiusSM,
        itemSelectedBg: palette.colorPrimaryBg,
        itemSelectedColor: palette.colorPrimary,
      },
      Table: {
        ...componentTokens.Table,
        borderColor: palette.colorBorderSecondary,
        rowHoverBg: palette.colorFillTertiary,
      },
      Button: {
        ...componentTokens.Button,
        primaryColor: palette.colorTextLightSolid,
      },
      Tag: {
        ...componentTokens.Tag,
        borderRadiusSM: shape.borderRadiusSM,
      },
      Tooltip: {
        colorTextLightSolid: tooltipPalettes[mode].text,
      },
      Segmented: {
        itemSelectedBg: palette.colorBgElevated,
      },
    } as NonNullable<ThemeConfig['components']>,
  };
}

export function dwpCssVars(
  mode: Mode,
  density: Density = 'compact',
  reducedTransparency = false,
): ThemeVariables {
  const palette = paletteFor(mode, reducedTransparency);
  const tooltip = tooltipPalettes[mode];
  const compact = density === 'compact';
  const shape = shapeFor(mode);
  const grid = gridFor(mode);
  return {
    '--dwp-bg': palette.colorBgLayout,
    '--dwp-meta-theme-color': palette.colorBgLayout,
    '--dwp-surface': palette.colorBgContainer,
    '--dwp-elevated': palette.colorBgElevated,
    '--dwp-hover': palette.colorFillTertiary,
    '--dwp-border': palette.colorBorderSecondary,
    '--dwp-control-border': palette.colorBorder,
    '--dwp-text': palette.colorText,
    '--dwp-text-secondary': palette.colorTextSecondary,
    '--dwp-text-tertiary': palette.colorTextTertiary,
    '--dwp-primary': palette.colorPrimary,
    '--dwp-primary-bg': palette.colorPrimaryBg,
    // Caution marks (border/icon); text on it keeps `--dwp-text` so contrast stays >= 4.5:1.
    '--dwp-caution': palette.colorWarning,
    '--dwp-focus-ring': `0 0 0 2px ${palette.colorPrimary}`,
    '--dwp-tooltip-bg': palette.colorBgSpotlight,
    '--dwp-tooltip-text': tooltip.text,
    '--dwp-tooltip-muted': tooltip.muted,
    '--dwp-tooltip-kbd-bg': tooltip.keyBackground,
    '--dwp-tooltip-kbd-border': tooltip.keyBorder,
    '--dwp-space-1': '4px',
    '--dwp-space-2': '8px',
    '--dwp-space-3': '12px',
    '--dwp-space-4': '16px',
    '--dwp-space-6': '24px',
    '--dwp-space-8': '32px',
    '--dwp-header-height': '40px',
    '--dwp-sidebar-width': '208px',
    '--dwp-sidebar-collapsed-width': '48px',
    '--dwp-statusbar-height': '24px',
    '--dwp-menu-height': '32px',
    '--dwp-panel-min-height': '120px',
    '--dwp-control-height': compact ? '28px' : '32px',
    '--dwp-control-height-sm': compact ? '24px' : '28px',
    '--dwp-status-dot-size': '8px',
    '--dwp-palette-width': '560px',
    '--dwp-font-size-body': compact ? '13px' : '14px',
    '--dwp-font-size-caption': compact ? '11px' : '12px',
    '--dwp-font-size-meta': compact ? '12px' : '13px',
    '--dwp-font-size-subhead': compact ? '14px' : '16px',
    '--dwp-font-size-section': '16px',
    '--dwp-font-size-heading': '20px',
    '--dwp-line-height-body': '1.5',
    '--dwp-radius-xs': `${shape.borderRadiusXS}px`,
    '--dwp-radius-sm': `${shape.borderRadiusSM}px`,
    '--dwp-radius': `${shape.borderRadius}px`,
    '--dwp-radius-lg': `${shape.borderRadiusLG}px`,
    '--dwp-grid-size': grid.size,
    '--dwp-grid-minor': grid.minor,
    '--dwp-grid-major': grid.major,
    ...glassVars(mode, reducedTransparency, palette.colorBgContainer),
    '--dwp-border-width': '1px',
    '--dwp-active-bar-width': '2px',
    '--dwp-status-pulse-ring': '6px',
    '--dwp-state-max-width': '640px',
    '--dwp-loading-max-width': '480px',
    '--dwp-gallery-max-width': '1200px',
    '--dwp-command-list-max-height': '480px',
    '--dwp-search-trigger-width': '190px',
    '--dwp-search-trigger-compact-width': '32px',
    '--dwp-grid-cell-min': '160px',
    '--dwp-state-grid-min': '240px',
    '--dwp-content-max-width': '720px',
    // Role tokens on the single spacing scale (docs/design/10-layout-redesign.md §B7): screens use
    // these names, never a raw px value, for margins, paddings and gaps.
    '--dwp-gutter': 'var(--dwp-space-4)',
    '--dwp-gap-block': 'var(--dwp-space-3)',
    '--dwp-gap-inline': 'var(--dwp-space-2)',
    '--dwp-gap-tight': 'var(--dwp-space-1)',
    '--dwp-pad-pane': 'var(--dwp-space-2)',
    '--dwp-pad-form': 'var(--dwp-space-3)',
    '--dwp-bar-height': '36px',
    '--dwp-row-height': compact ? '28px' : '32px',
    '--dwp-scrollbar-size': '8px',
    '--dwp-focus-width': '2px',
    '--dwp-focus-offset': '1px',
    '--dwp-visually-hidden-size': '1px',
    '--dwp-visually-hidden-offset': '-1px',
    '--dwp-font-family': commonTokens.fontFamily,
    '--dwp-font-family-code': commonTokens.fontFamilyCode,
    '--dwp-spec-label-min': '64px',
  };
}

export function statusTint(mode: Mode, color: string): string {
  return `color-mix(in srgb, ${color} ${isDarkSurface(mode) ? '12%' : '7%'}, ${palettes[mode].colorBgContainer})`;
}
