import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AUTO_PEEK_EXPOSED_PX, AUTO_PEEK_TRANSITION_MS, CHAT_OVERLAY_CONTRACT, DIEGETIC_TELEMETRY_CONTRACT,
  DRAG_FADE_CONTRACT, DragFadeController, INSPECTOR_MATRIX_CONTRACT, LOADING_PERFORMANCE_CONTRACT,
  QUIET_LUXURY_CONTRACT, RADII, STAGE_3D_MATERIAL_CONTRACT, STAGE_READABILITY_CONTRACT,
  STANDARD_VIEWPORTS, TACTICAL_HELPER_CONTRACT, TRANSIENT_FEEDBACK_CONTRACT, renderDesignTemplate,
  resolveActionDockState,
} from '../src/contracts/index.ts';
import type { ActionDockState, TurnUiInput } from '../src/contracts/index.ts';
import { lintDesignDoc, parseDesignFrontmatter } from '../src/linters/lint-design-doc.ts';

const input: TurnUiInput = {
  phase: 'playing', role: 'player', isMyTurn: false, localPlayerId: 'local', gameGenre: 'board',
};
const idle: ActionDockState = {
  mountPrimaryDock: false,
  showDisabledRollOrConfirm: false,
  showActNowCapsule: false,
  showOfferCapsule: false,
  handMode: 'none',
  showPlacingCancelCapsule: false,
  mountPrivateDecisionDock: false,
};

test('action docks follow turn ownership and private-decision priority', () => {
  assert.deepEqual(resolveActionDockState(input), idle);
  assert.deepEqual(resolveActionDockState({ ...input, isMyTurn: true, role: 'host' }), { ...idle, mountPrimaryDock: true });
  assert.deepEqual(resolveActionDockState({ ...input, hasPendingOffer: true }), { ...idle, showOfferCapsule: true });
  assert.deepEqual(resolveActionDockState({ ...input, isMyTurn: true, hasPendingOffer: true }), { ...idle, mountPrimaryDock: true });
  assert.deepEqual(
    resolveActionDockState({ ...input, pendingPrivateDecisionPlayerId: 'local', hasPendingOffer: true }),
    { ...idle, mountPrivateDecisionDock: true },
  );
  assert.deepEqual(
    resolveActionDockState({ ...input, pendingPrivateDecisionPlayerId: 'other', isMyTurn: true }),
    idle,
  );
  assert.deepEqual(resolveActionDockState({ ...input, previousAnimationPlaying: true }), idle);
  assert.deepEqual(
    resolveActionDockState({ ...input, isMyTurn: true, previousAnimationPlaying: true, gameGenre: 'race' }),
    { ...idle, showActNowCapsule: true },
  );
});

test('spectators, non-playing phases, pause and placing suppress action controls', () => {
  const action: TurnUiInput = {
    ...input, isMyTurn: true, pendingPrivateDecisionPlayerId: 'local', hasPendingOffer: true, previousAnimationPlaying: true,
  };
  for (const phase of ['home', 'waiting', 'settlement'] as const) {
    assert.deepEqual(resolveActionDockState({ ...action, phase }), idle);
  }
  assert.deepEqual(resolveActionDockState({ ...action, role: 'spectator', gameGenre: 'card' }), idle);
  assert.deepEqual(resolveActionDockState({ ...action, isPaused: true }), { ...idle, handMode: 'hidden' });
  assert.deepEqual(resolveActionDockState({ ...action, isPlacing: true, placingKind: 'mandatory' }), { ...idle, handMode: 'hidden' });
  assert.deepEqual(resolveActionDockState({ ...action, isPlacing: true, placingKind: 'voluntary' }),
    { ...idle, handMode: 'hidden', showPlacingCancelCapsule: true });
  assert.deepEqual(resolveActionDockState({ ...action, isPaused: true, isPlacing: true, placingKind: 'voluntary' }),
    { ...idle, handMode: 'hidden' });
});

test('card hands peek during another turn and expand on the local turn', () => {
  assert.equal(AUTO_PEEK_EXPOSED_PX, 36);
  assert.equal(AUTO_PEEK_TRANSITION_MS, 220);
  assert.equal(resolveActionDockState({ ...input, gameGenre: 'card' }).handMode, 'auto-peek-36px');
  assert.equal(resolveActionDockState({ ...input, gameGenre: 'card', isMyTurn: true }).handMode, 'expanded');
  assert.equal(resolveActionDockState({ ...input, gameGenre: 'card', isPaused: true }).handMode, 'hidden');
});

test('fixed-camera hands peek during another turn in active play', () => {
  const fixed: TurnUiInput = { ...input, cameraMode: 'fixed' };
  assert.equal(resolveActionDockState(fixed).handMode, 'auto-peek-36px');
  assert.equal(resolveActionDockState({ ...fixed, gameGenre: 'race', role: 'host' }).handMode, 'auto-peek-36px');
  assert.equal(resolveActionDockState({ ...fixed, gameGenre: undefined }).handMode, 'auto-peek-36px');
  assert.equal(resolveActionDockState({ ...fixed, isMyTurn: true }).handMode, 'none');
  assert.equal(resolveActionDockState({ ...fixed, isPaused: true }).handMode, 'hidden');
  assert.equal(resolveActionDockState({ ...fixed, isPlacing: true }).handMode, 'hidden');
  assert.equal(resolveActionDockState({ ...fixed, role: 'spectator' }).handMode, 'none');
  assert.equal(resolveActionDockState({ ...fixed, phase: 'waiting' }).handMode, 'none');
  assert.equal(resolveActionDockState({ ...input, cameraMode: 'free' }).handMode, 'none');
  assert.equal(resolveActionDockState({ ...input, cameraMode: 'free', gameGenre: 'card' }).handMode, 'auto-peek-36px');
});

test('the contracts export all four standard viewports', () => {
  assert.deepEqual(STANDARD_VIEWPORTS, [
    { id: 'small-mobile', width: 360, height: 640 },
    { id: 'mobile', width: 390, height: 844 },
    { id: 'short-landscape', width: 844, height: 390 },
    { id: 'desktop', width: 1440, height: 900 },
  ]);
});

test('drag fade starts beyond the threshold or on two pointers and ends on last release', () => {
  const drag = new DragFadeController({ dragThresholdPx: 8 });
  drag.onPointerMove(1, 10);
  assert.equal(drag.getUiState().isExploring, false);
  drag.onPointerDown(1);
  drag.onPointerMove(1, 7);
  drag.onPointerMove(1, 8);
  assert.equal(drag.getUiState().isExploring, false);
  drag.onPointerMove(1, 8.1);
  assert.deepEqual(drag.getUiState(), {
    isExploring: true, hudOpacity: 0.12, hudPointerEvents: 'none', portalChatFaded: true,
    exemptLayers: DRAG_FADE_CONTRACT.exemptLayers,
  });
  drag.onPointerCancel(1);
  assert.equal(drag.getUiState().isExploring, false);
  drag.onPointerDown(2);
  assert.equal(drag.getUiState().isExploring, false);
  drag.onPointerDown(3);
  assert.equal(drag.getUiState().isExploring, true);
  drag.onPointerUp(2);
  assert.equal(drag.getUiState().isExploring, true);
  drag.onPointerUp(3);
  assert.equal(drag.getUiState().hudPointerEvents, 'auto');
});

test('wheel events extend the deadline and both input sources must finish', () => {
  const drag = new DragFadeController({ wheelDebounceMs: 450 });
  drag.onWheel(10);
  drag.onWheel(20);
  drag.onPointerDown(1);
  drag.onPointerMove(1, 4, 21);
  drag.onPointerUp(1, 22);
  drag.tick(469);
  assert.equal(drag.getUiState().isExploring, true);
  drag.tick(470);
  assert.equal(drag.getUiState().isExploring, false);
  drag.onWheel(480);
  drag.onPointerDown(1);
  drag.onPointerMove(1, 4);
  drag.tick(930);
  assert.equal(drag.getUiState().isExploring, true);
  drag.onPointerUp(1);
  assert.equal(drag.getUiState().isExploring, false);
  assert.throws(() => new DragFadeController({ dragThresholdPx: 2 }), RangeError);
  assert.throws(() => new DragFadeController({ wheelDebounceMs: 451 }), RangeError);
});

test('renderDesignTemplate produces a valid DESIGN.md skeleton and safely inserts a name', () => {
  const template = renderDesignTemplate();
  assert.equal(parseDesignFrontmatter(template).name, '游戏名 · 视觉名片');
  assert.deepEqual(lintDesignDoc(template), []);
  const named = renderDesignTemplate('卡坦岛 "测试" $&');
  assert.equal(parseDesignFrontmatter(named).name, '卡坦岛 "测试" $& · 视觉名片');
  assert.match(named, /^# 卡坦岛 "测试" \$& · 视觉名片$/m);
  assert.deepEqual(lintDesignDoc(named), []);
});

test('chat overlay and 3D stage readability contracts encode studio-wide standards', () => {
  assert.deepEqual(CHAT_OVERLAY_CONTRACT.enabledEditions, ['global']);
  assert.deepEqual(CHAT_OVERLAY_CONTRACT.disabledEditions, ['cn']);
  assert.equal(CHAT_OVERLAY_CONTRACT.panelMode, 'anchored-non-modal');
  assert.equal(CHAT_OVERLAY_CONTRACT.forbidCenteredModalBackdrop, true);
  assert.equal(CHAT_OVERLAY_CONTRACT.previewOnLiveIncoming, true);
  assert.equal(CHAT_OVERLAY_CONTRACT.previewDurationMs, 8000);
  assert.equal(CHAT_OVERLAY_CONTRACT.unreadBadgeCap, 99);
  assert.equal(STAGE_READABILITY_CONTRACT.forbidPermanentSidebars, true);
  assert.equal(STAGE_READABILITY_CONTRACT.forbidPermanent3dLabels, true);
  assert.equal(STAGE_READABILITY_CONTRACT.requireBuildingSilhouetteContrast, true);
  assert.equal(STAGE_READABILITY_CONTRACT.requireCategoryVisualIdentity, true);
});

test('quiet luxury, 3D diegetic telemetry, transient feedback, tactical helper, and inspector contracts hold', () => {
  assert.equal(RADII.xs, 4);
  assert.equal(QUIET_LUXURY_CONTRACT.matteGroundTargetMinPct, 80);
  assert.equal(QUIET_LUXURY_CONTRACT.forbidOrnateFiligreeSpam, true);
  assert.equal(QUIET_LUXURY_CONTRACT.forbidGarishNeonOrGoldGlare, true);
  assert.equal(QUIET_LUXURY_CONTRACT.requireL3MaterialTranslation, true);

  assert.deepEqual(STAGE_3D_MATERIAL_CONTRACT.depthLayerOrder, [
    'environment-ground', 'sculpted-table-frame', 'matte-play-surface', 'high-contrast-pieces',
  ]);
  assert.equal(STAGE_3D_MATERIAL_CONTRACT.requireLitCardFaces, true);
  assert.equal(STAGE_3D_MATERIAL_CONTRACT.requireStandardTierPmrem, true);
  assert.equal(STAGE_3D_MATERIAL_CONTRACT.forbidDroppingSpatialAnchorsOnCompact, true);

  assert.equal(DIEGETIC_TELEMETRY_CONTRACT.preferDiegeticOverFloatingHud, true);
  assert.equal(DIEGETIC_TELEMETRY_CONTRACT.rimGlowMode, 'subtle-recessed-channel');
  assert.equal(DIEGETIC_TELEMETRY_CONTRACT.forbidFullTableRainbowSweep, true);

  assert.equal(TRANSIENT_FEEDBACK_CONTRACT.phaseBannerMode, 'non-blocking-horizontal-slash');
  assert.equal(TRANSIENT_FEEDBACK_CONTRACT.phaseBannerMaxMs, 1200);
  assert.equal(TRANSIENT_FEEDBACK_CONTRACT.forbidPhaseBannerModalBackdrop, true);
  assert.equal(TRANSIENT_FEEDBACK_CONTRACT.triggerFeedMaxVisible, 3);
  assert.equal(TRANSIENT_FEEDBACK_CONTRACT.triggerFeedPointerEvents, 'none');

  assert.equal(TACTICAL_HELPER_CONTRACT.anchorRelativeTo, 'primary-action');
  assert.deepEqual(TACTICAL_HELPER_CONTRACT.riskTiers, ['safe', 'caution', 'danger']);
  assert.equal(TACTICAL_HELPER_CONTRACT.forbidLeakingHiddenState, true);

  assert.equal(INSPECTOR_MATRIX_CONTRACT.desktopLayout, 'two-column-summary-and-tabs');
  assert.equal(INSPECTOR_MATRIX_CONTRACT.deckViewMode, 'grouped-visual-card-matrix');
  assert.equal(INSPECTOR_MATRIX_CONTRACT.forbidHeavyBackdropBlur, true);

  assert.deepEqual(LOADING_PERFORMANCE_CONTRACT.homeStageModes, [
    'progressive-3d-showcase', 'instant-poster-deferred-3d',
  ]);
  assert.equal(LOADING_PERFORMANCE_CONTRACT.forbidBlockingHomeFirstPaintOn3d, true);
  assert.equal(LOADING_PERFORMANCE_CONTRACT.requireHome3dShowcaseMinimalSubset, true);
  assert.equal(LOADING_PERFORMANCE_CONTRACT.requirePersistentCanvas, true);
  assert.equal(LOADING_PERFORMANCE_CONTRACT.requireShaderAndTextureWarmup, true);
  assert.deepEqual(LOADING_PERFORMANCE_CONTRACT.uiMotionCompositorOnly, ['transform', 'opacity']);
});
