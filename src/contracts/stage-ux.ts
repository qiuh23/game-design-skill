import type { ActionDockState, TurnUiInput } from './navigation.ts';

export const STANDARD_VIEWPORTS = [
  { id: 'small-mobile', width: 360, height: 640 },
  { id: 'mobile', width: 390, height: 844 },
  { id: 'short-landscape', width: 844, height: 390 },
  { id: 'desktop', width: 1440, height: 900 },
] as const;
export const STAGE_AREA_THRESHOLDS = { nonTurnMinPct: 92, activeTurnMinPct: 90, placingMinPct: 95, desktopMinPct: 95 } as const;
export const AUTO_PEEK_EXPOSED_PX = 36;
export const AUTO_PEEK_TRANSITION_MS = 220;
export const DRAG_FADE_CONTRACT = {
  opacity: 0.12,
  pointerEvents: 'none',
  dragThresholdPxMin: 3,
  dragThresholdPxMax: 8,
  transitionMsMin: 120,
  transitionMsMax: 180,
  wheelDebounceMsMin: 260,
  wheelDebounceMsMax: 450,
  fadedSelectors: ['hud', 'portal-chat-bubble'],
  exemptLayers: ['dialog', 'decision-dock', 'dice-overlay', 'toast'],
} as const;

export const CHAT_OVERLAY_CONTRACT = {
  enabledEditions: ['global'] as const,
  disabledEditions: ['cn'] as const,
  panelMode: 'anchored-non-modal',
  anchorRelativeTo: 'chat-trigger',
  mountOutsideGameRoot: true,
  forbidCenteredModalBackdrop: true,
  previewOnLiveIncoming: true,
  previewDurationMs: 8000,
  previewExitMs: 220,
  previewSilentOn: ['own-message', 'initial-hydration', 'reconnect-backlog', 'open-chat', 'open-modal'] as const,
  previewClickAction: 'open-chat',
  unreadBadgeCap: 99,
} as const;

export const STAGE_READABILITY_CONTRACT = {
  glanceableInfoPlacement: 'compact-hud-strips',
  forbidPermanentSidebars: true,
  forbidPermanent3dLabels: true,
  requireBuildingSilhouetteContrast: true,
  requireCategoryVisualIdentity: true,
} as const;

export const TRANSIENT_FEEDBACK_CONTRACT = {
  phaseBannerMode: 'non-blocking-horizontal-slash',
  phaseBannerMaxMs: 1200,
  forbidPhaseBannerModalBackdrop: true,
  triggerFeedPlacement: 'top-edge-stack',
  triggerFeedMaxVisible: 3,
  triggerFeedPointerEvents: 'none',
  requireLocalizedDeltaPills: true,
  respectReducedMotion: true,
} as const;

export const TACTICAL_HELPER_CONTRACT = {
  anchorRelativeTo: 'primary-action',
  maxLines: 1,
  riskTiers: ['safe', 'caution', 'danger'] as const,
  requireTabularNums: true,
  forbidLeakingHiddenState: true,
} as const;

export const INSPECTOR_MATRIX_CONTRACT = {
  desktopLayout: 'two-column-summary-and-tabs',
  deckViewMode: 'grouped-visual-card-matrix',
  showEmptySlotWatermarks: true,
  showDraftTargetSlotArrow: true,
  forbidHeavyBackdropBlur: true,
} as const;

export function resolveActionDockState(input: TurnUiInput): ActionDockState {
  const state: ActionDockState = {
    mountPrimaryDock: false,
    showDisabledRollOrConfirm: false,
    showActNowCapsule: false,
    showOfferCapsule: false,
    handMode: 'none',
    showPlacingCancelCapsule: false,
    mountPrivateDecisionDock: false,
  };

  if (input.phase !== 'playing' || input.role === 'spectator') return state;
  if (input.isPaused || input.isPlacing) {
    state.handMode = 'hidden';
    state.showPlacingCancelCapsule = !input.isPaused && input.placingKind === 'voluntary';
    return state;
  }

  if (input.gameGenre === 'card') {
    state.handMode = input.isMyTurn ? 'expanded' : 'auto-peek-36px';
  } else if (!input.isMyTurn && input.cameraMode === 'fixed') {
    state.handMode = 'auto-peek-36px';
  }
  if (input.pendingPrivateDecisionPlayerId === input.localPlayerId) {
    state.mountPrivateDecisionDock = true;
  } else if (input.pendingPrivateDecisionPlayerId === undefined && input.isMyTurn) {
    state.showActNowCapsule = input.previousAnimationPlaying === true;
    state.mountPrimaryDock = !state.showActNowCapsule;
  } else if (!input.isMyTurn) {
    state.showOfferCapsule = input.hasPendingOffer === true;
  }
  return state;
}

type DragFadeOptions = { dragThresholdPx?: number; wheelDebounceMs?: number };

export class DragFadeController {
  readonly dragThresholdPx: number;
  readonly wheelDebounceMs: number;

  private readonly activePointers = new Set<number>();
  private wheelActiveUntilMs = -Infinity;
  private nowMs = 0;
  private dragDistancePx = 0;
  private pointerExploring = false;

  constructor({
    dragThresholdPx = DRAG_FADE_CONTRACT.dragThresholdPxMin,
    wheelDebounceMs = DRAG_FADE_CONTRACT.wheelDebounceMsMin,
  }: DragFadeOptions = {}) {
    if (!(dragThresholdPx >= DRAG_FADE_CONTRACT.dragThresholdPxMin &&
          dragThresholdPx <= DRAG_FADE_CONTRACT.dragThresholdPxMax)) {
      throw new RangeError('Drag threshold must be within 3–8px.');
    }
    if (!(wheelDebounceMs >= DRAG_FADE_CONTRACT.wheelDebounceMsMin &&
          wheelDebounceMs <= DRAG_FADE_CONTRACT.wheelDebounceMsMax)) {
      throw new RangeError('Wheel debounce must be within 260–450ms.');
    }
    this.dragThresholdPx = dragThresholdPx;
    this.wheelDebounceMs = wheelDebounceMs;
  }

  onPointerDown(pointerId: number): void {
    this.activePointers.add(pointerId);
    if (this.activePointers.size > 1) this.pointerExploring = true;
  }

  // distancePx is displacement from pointer-down, not the sum of per-event movement.
  onPointerMove(pointerId: number, distancePx: number, nowMs?: number): void {
    if (nowMs !== undefined) this.tick(nowMs);
    if (!this.activePointers.has(pointerId)) return;
    this.dragDistancePx = Math.max(this.dragDistancePx, distancePx);
    if (this.dragDistancePx > this.dragThresholdPx) this.pointerExploring = true;
  }

  onPointerUp(pointerId: number, nowMs?: number): void {
    if (nowMs !== undefined) this.tick(nowMs);
    this.activePointers.delete(pointerId);
    if (this.activePointers.size === 0) {
      this.dragDistancePx = 0;
      this.pointerExploring = false;
    }
  }

  onPointerCancel(pointerId: number, nowMs?: number): void {
    this.onPointerUp(pointerId, nowMs);
  }

  onWheel(nowMs: number): void {
    this.tick(nowMs);
    this.wheelActiveUntilMs = this.nowMs + this.wheelDebounceMs;
  }

  tick(nowMs: number): void {
    if (Number.isFinite(nowMs)) this.nowMs = Math.max(this.nowMs, nowMs);
  }

  get currentTimeMs(): number {
    return this.nowMs;
  }

  getUiState(): {
    isExploring: boolean;
    hudOpacity: number;
    hudPointerEvents: 'auto' | 'none';
    portalChatFaded: boolean;
    exemptLayers: readonly string[];
  } {
    const isExploring = this.pointerExploring || this.nowMs < this.wheelActiveUntilMs;
    return {
      isExploring,
      hudOpacity: isExploring ? DRAG_FADE_CONTRACT.opacity : 1,
      hudPointerEvents: isExploring ? DRAG_FADE_CONTRACT.pointerEvents : 'auto',
      portalChatFaded: isExploring,
      exemptLayers: DRAG_FADE_CONTRACT.exemptLayers,
    };
  }
}
