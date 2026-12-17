export const FONT_SIZE_SCALE_9 = [11, 12, 13, 14, 16, 18, 20, 24, 32] as const;
export const FONT_SIZE_SCALE_5 = [12, 14, 16, 22, 32] as const;
export const MIN_READABLE_FONT_PX = 11;
export const FONT_WEIGHT_SCALE = [400, 500, 600, 700, 800] as const;
export const MAX_CORE_FONT_FAMILIES = 2;
export const ICON_SIZES_PX = [16, 20, 24, 40] as const;
export const CHIP_ICON_RANGE_PX = { min: 17, max: 20 } as const;
export const ICON_STROKE_WIDTH = { target: 1.7, min: 1.65, max: 1.75 } as const;
export const RADII = { xs: 4, sm: 8, md: 12, lg: 14, pill: 999, circle: '50%' } as const;
export const BANNED_STRAY_RADII_PX = [10, 16, 999] as const;
export const SPACING_PX = [4, 8, 12, 16, 24, 32] as const;
export const Z_INDEX = { base: 0, sticky: 10, dock: 20, banner: 30, menu: 40, modal: 50, toast: 60 } as const;
export const DURATION_MS = { micro: 120, regular: 180, panel: 240 } as const;
export const EASING = 'cubic-bezier(.2,.7,.3,1)';
export const FOCUS_RING = { widthPx: 3, offsetPx: 3, style: 'solid', token: '--ui-focus' } as const;
export const TOUCH_TARGET_MIN_PX = 44;
export const CHIP_VISUAL_RANGE_PX = { min: 30, max: 38 } as const;
export const BREAKPOINTS = {
  mobileMaxPx: 640, tabletMinPx: 641, tabletMaxPx: 1024, desktopMinPx: 1025, shortLandscapeMaxHeightPx: 600,
} as const;
export const CONTRAST_MIN = { bodyText: 4.5, largeOrControl: 3.0, nightParchmentBody: 7.0 } as const;

export const REQUIRED_CSS_TOKENS = [
  '--radius-sm', '--radius-md', '--radius-lg', '--radius-pill', '--radius-circle',
  '--z-base', '--z-sticky', '--z-dock', '--z-banner', '--z-menu', '--z-modal', '--z-toast',
  '--duration-1', '--duration-2', '--duration-3', FOCUS_RING.token, '--ui-touch-size',
  '--shadow-1', '--shadow-2', '--shadow-3',
] as const;

export type FontSizePx = (typeof FONT_SIZE_SCALE_9 | typeof FONT_SIZE_SCALE_5)[number];
export type FontWeight = typeof FONT_WEIGHT_SCALE[number];
export type RequiredCssToken = typeof REQUIRED_CSS_TOKENS[number];

export const EXISTING_GAME_PALETTES = {
  'magical-athlete-online': ['#fffdf4', '#25464c', '#ffda27', '#f44735', '#b5d66b', '#254de4'],
  'wizard-friends': ['#254d49', '#183933', '#111c25', '#f5efe2', '#e6c486', '#fff4b8'],
  'catan-friends': [
    '#173b3d', '#f5f0e3', '#eee0c8', '#b8d8d2', '#b8914b', '#b65c35', '#9a4c26',
    '#397456', '#ae674a', '#66863e', '#a28027', '#637e8c',
  ],
} as const satisfies Record<string, readonly `#${string}`[]>;

export type ExistingGame = keyof typeof EXISTING_GAME_PALETTES;
