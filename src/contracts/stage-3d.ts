export const QUIET_LUXURY_CONTRACT = {
  matteGroundTargetMinPct: 80,
  accentBudgetMaxPct: 10,
  requireHairlineGeometry: true,
  forbidOrnateFiligreeSpam: true,
  forbidGarishNeonOrGoldGlare: true,
  forbidDecorativeParticleSpam: true,
  requireL3MaterialTranslation: true,
} as const;

export const STAGE_3D_MATERIAL_CONTRACT = {
  depthLayerOrder: [
    'environment-ground',
    'sculpted-table-frame',
    'matte-play-surface',
    'high-contrast-pieces',
  ] as const,
  requireLitCardFaces: true,
  requireStandardTierPmrem: true,
  requireSubtleSpecialCardSheen: true,
  forbidDroppingSpatialAnchorsOnCompact: true,
  preservedCompactAnchors: [
    'seat-rim-state',
    'center-pointer',
    'physical-deck-stack',
  ] as const,
} as const;

export const DIEGETIC_TELEMETRY_CONTRACT = {
  preferDiegeticOverFloatingHud: true,
  channels: [
    'seat-rim-channel',
    'center-progress-ring',
    'center-turn-pointer',
    'physical-deck-stack',
    'recessed-seat-slots',
  ] as const,
  rimGlowMode: 'subtle-recessed-channel',
  forbidFullTableRainbowSweep: true,
} as const;

export const LOADING_PERFORMANCE_CONTRACT = {
  homeStageModes: ['progressive-3d-showcase', 'instant-poster-deferred-3d'] as const,
  forbidBlockingHomeFirstPaintOn3d: true,
  requireHome3dShowcaseMinimalSubset: true,
  progressiveSecondaryProps: true,
  requirePersistentCanvas: true,
  requireShaderAndTextureWarmup: true,
  requireIdleAndHiddenRafPause: true,
  uiMotionCompositorOnly: ['transform', 'opacity'] as const,
  qualityTiers: ['standard-3d', 'smooth-3d', 'pure-2d'] as const,
} as const;
