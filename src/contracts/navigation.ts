import type { SiteEdition } from './platforms.ts';

export type GamePhase = 'home' | 'waiting' | 'playing' | 'settlement';
export type PlayerRole = 'host' | 'player' | 'spectator';
export type RoomKind = 'online' | 'practice';

export type ReturnLobbyTrace = {
  emittedMessages: string[];
  clearedResumeToken: boolean;
  navigatedToLobby: boolean;
  confirmShown: boolean;
  confirmMessage?: string;
  entryPointsCount: number;
};

export type RoomCodePlacement = {
  visible: boolean;
  location: 'hidden' | 'topBar' | 'menuFirstRow';
  clicksToCopy: number;
  controlHeightPx: number;
  ariaLabel?: string;
};

export type SettlementControls = {
  hudUnmounted: boolean;
  returnLobbyReachable: boolean;
  leaveRoomReachable: boolean;
  hostCanResumeIfPaused: boolean;
};

export type Rect = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  role?: 'tl' | 'tc' | 'tr' | 'bl' | 'br' | 'dock' | 'hand' | 'bubble' | 'modal' | 'protected';
};

export type HudLayoutInput = {
  viewport: { width: number; height: number };
  phase: GamePhase;
  isMyTurn: boolean;
  isPlacing?: boolean;
  isPaused?: boolean;
  showChatBubbles?: boolean;
};

export type HudLayoutOutput = {
  chips: Rect[];
  dockRect?: Rect;
  handRect?: Rect;
  bubbles?: Rect[];
  protectedRects?: Rect[];
  adjacentChipSpacingPx?: number;
};

export type TurnUiInput = {
  phase: GamePhase;
  role: PlayerRole;
  isMyTurn: boolean;
  pendingPrivateDecisionPlayerId?: string;
  localPlayerId: string;
  hasPendingOffer?: boolean;
  isPlacing?: boolean;
  placingKind?: 'voluntary' | 'mandatory';
  isPaused?: boolean;
  previousAnimationPlaying?: boolean;
  gameGenre?: 'card' | 'board' | 'race';
  cameraMode?: 'fixed' | 'free';
};

export type ActionDockState = {
  mountPrimaryDock: boolean;
  showDisabledRollOrConfirm: boolean;
  showActNowCapsule: boolean;
  showOfferCapsule: boolean;
  handMode: 'none' | 'expanded' | 'auto-peek-36px' | 'hidden';
  showPlacingCancelCapsule: boolean;
  mountPrivateDecisionDock: boolean;
};

export type BackdropCloseInput = { pointerDownId: number; pointerUpId: number; targetIsBackdrop: boolean };
export type BackdropCloseResult = { closedOverlay: boolean; suppressedUnderlyingClickForPointerIds: number[] };

export type ForcedDecisionInput = { kind: 'mandatory-decision' | 'non-host-pause'; decisionLabel?: string };
export type ForcedDecisionOutput = {
  maskCloseDisabled: boolean;
  hasStashButton: boolean;
  stashLabel?: string;
  topCenterRestoreLabel?: string;
  usesForcedDecisionStyle: boolean;
};

export type CopyRoomCodeResult = { copiedText: string; toastMessage: string; usedManualFallbackModal: boolean };

export interface GameShellController {
  handleReturnLobby(phase: GamePhase, role: PlayerRole): ReturnLobbyTrace;
  getRoomCodePlacement(phase: GamePhase, roomKind: RoomKind): RoomCodePlacement;
  getSettlementControls(role: PlayerRole, isPaused: boolean): SettlementControls;
  computeHudLayout(input: HudLayoutInput): HudLayoutOutput;
  resolveTurnUiState(input: TurnUiInput): ActionDockState;
  handleBackdropClose(input: BackdropCloseInput): BackdropCloseResult;
  handleForcedDecisionModal(input: ForcedDecisionInput): ForcedDecisionOutput;
  handleCopyRoomCode(publicCode: string, clipboardAvailable: boolean): CopyRoomCodeResult;
  getEditionConfig(edition: SiteEdition): {
    edition: SiteEdition;
    chatEnabled: boolean;
    codePrefix: 'A-' | 'C-';
    lobbyUrl: string;
  };
}
