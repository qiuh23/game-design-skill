import { resolve } from 'node:path';
import { A11Y_LABELS, CANONICAL_COPY } from '../contracts/copy.ts';
import type { GamePhase, GameShellController, PlayerRole } from '../contracts/navigation.ts';
import type { DualSiteBuildManifest } from '../contracts/platforms.ts';
import { DRAG_FADE_CONTRACT } from '../contracts/stage-ux.ts';
import type { DragFadeController } from '../contracts/stage-ux.ts';
import { TOUCH_TARGET_MIN_PX } from '../contracts/tokens.ts';

type AuditResult = { passed: boolean; issues: string[] };

const phases = ['home', 'waiting', 'playing', 'settlement'] as const satisfies readonly GamePhase[];
const roles = ['host', 'player', 'spectator'] as const satisfies readonly PlayerRole[];

function result(issues: string[]): AuditResult {
  return { passed: issues.length === 0, issues };
}

export function auditReturnLobbyProtocol(controller: GameShellController): AuditResult {
  const issues: string[] = [];
  for (const phase of phases) {
    for (const role of roles) {
      const scenario = `${phase}/${role}`;
      const trace = controller.handleReturnLobby(phase, role);
      if (trace.emittedMessages.some(message => /\bleave\b/i.test(message))) {
        issues.push(`${scenario}: returning to the lobby emitted leave.`);
      }
      if (trace.clearedResumeToken !== false) issues.push(`${scenario}: preserve the resume token.`);
      if (trace.navigatedToLobby !== true) issues.push(`${scenario}: navigate to the lobby.`);
      if (trace.confirmShown !== (phase !== 'home')) issues.push(`${scenario}: incorrect confirmation behavior.`);
      if (trace.entryPointsCount !== 1) issues.push(`${scenario}: expose exactly one return-lobby entry point.`);
    }
  }
  return result(issues);
}

export function auditRoomCodePlacement(controller: GameShellController): AuditResult {
  const issues: string[] = [];
  for (const kind of ['online', 'practice'] as const) {
    const home = controller.getRoomCodePlacement('home', kind);
    if (home.visible !== false || home.location !== 'hidden') issues.push(`home/${kind}: hide the room code.`);
  }

  const waiting = controller.getRoomCodePlacement('waiting', 'online');
  if (waiting.visible !== true || waiting.location !== 'topBar' || waiting.clicksToCopy !== 1) {
    issues.push('waiting/online: show the room code in the top bar with one-click copying.');
  }

  const playing = controller.getRoomCodePlacement('playing', 'online');
  if (playing.visible !== true || playing.location !== 'menuFirstRow' ||
      !(playing.clicksToCopy >= 1 && playing.clicksToCopy <= 2)) {
    issues.push('playing/online: put the room code in the menu first row, at most two clicks away.');
  }
  if (!(playing.controlHeightPx >= TOUCH_TARGET_MIN_PX)) {
    issues.push(`playing/online: make the room-code control at least ${TOUCH_TARGET_MIN_PX}px tall.`);
  }
  if (playing.ariaLabel !== A11Y_LABELS.copyRoomCode) {
    issues.push(`playing/online: set the room-code aria-label to 「${A11Y_LABELS.copyRoomCode}」.`);
  }
  return result(issues);
}

export function auditCopyRoomCode(controller: GameShellController): AuditResult {
  const issues: string[] = [];
  const code = 'C-1234';
  const copied = controller.handleCopyRoomCode(code, true);
  if (copied.copiedText !== code) issues.push(`Clipboard success: copy the public room code ${code}.`);
  if (copied.toastMessage !== CANONICAL_COPY.copiedRoomCode) {
    issues.push(`Clipboard success: show 「${CANONICAL_COPY.copiedRoomCode}」.`);
  }
  if (copied.usedManualFallbackModal !== false) issues.push('Clipboard success: skip the manual-copy modal.');

  const fallback = controller.handleCopyRoomCode(code, false);
  if (fallback.usedManualFallbackModal !== true) issues.push('Clipboard failure: open the manual-copy modal.');
  if (fallback.toastMessage === CANONICAL_COPY.copiedRoomCode) {
    issues.push('Clipboard failure: wait for manual copying before showing the copy-success toast.');
  }
  return result(issues);
}

export function auditSettlementAccess(controller: GameShellController): AuditResult {
  const issues: string[] = [];
  for (const role of roles) {
    for (const paused of [false, true]) {
      const controls = controller.getSettlementControls(role, paused);
      const scenario = `settlement/${role}/${paused ? 'paused' : 'unpaused'}`;
      if (controls.hudUnmounted !== true) issues.push(`${scenario}: unmount the in-game HUD.`);
      if (controls.returnLobbyReachable !== true) issues.push(`${scenario}: keep return to lobby reachable.`);
      if (controls.leaveRoomReachable !== true) issues.push(`${scenario}: keep leave room reachable.`);
      if (controls.hostCanResumeIfPaused !== (role === 'host' && paused)) {
        issues.push(`${scenario}: offer resume only to the paused host.`);
      }
    }
  }
  return result(issues);
}

export function auditDragFadeBehavior(controller: DragFadeController): AuditResult {
  const issues: string[] = [];
  const contract = DRAG_FADE_CONTRACT;
  const threshold = controller.dragThresholdPx;
  const debounce = controller.wheelDebounceMs;
  if (!(threshold >= contract.dragThresholdPxMin && threshold <= contract.dragThresholdPxMax)) {
    issues.push('Configure a drag threshold within 3–8px.');
  }
  if (!(debounce >= contract.wheelDebounceMsMin && debounce <= contract.wheelDebounceMsMax)) {
    issues.push('Configure wheel debounce within 260–450ms.');
  }

  function expectState(scenario: string, exploring: boolean): void {
    const state = controller.getUiState();
    if (state.isExploring !== exploring) issues.push(`${scenario}: incorrect exploring state.`);
    if (state.hudOpacity !== (exploring ? contract.opacity : 1)) issues.push(`${scenario}: incorrect HUD opacity.`);
    if (state.hudPointerEvents !== (exploring ? contract.pointerEvents : 'auto')) {
      issues.push(`${scenario}: incorrect HUD pointer-events.`);
    }
    if (state.portalChatFaded !== exploring) issues.push(`${scenario}: incorrect portal chat fade.`);
    if (state.exemptLayers.length !== contract.exemptLayers.length ||
        contract.exemptLayers.some(layer => !state.exemptLayers.includes(layer))) {
      issues.push(`${scenario}: exempt dialogs, decision docks, dice overlays and toasts.`);
    }
  }

  const start = controller.currentTimeMs + 1;
  controller.tick(start);
  expectState('idle', false);
  controller.onPointerDown(1);
  controller.onPointerMove(1, threshold);
  expectState('at drag threshold', false);
  controller.onPointerMove(1, threshold + 0.5);
  expectState('past drag threshold', true);
  controller.onPointerUp(1);
  expectState('after releasing the last pointer', false);

  controller.onPointerDown(1);
  controller.onPointerDown(2);
  expectState('two-finger gesture', true);
  controller.onPointerUp(1);
  expectState('one finger remains', true);
  controller.onPointerCancel(2);
  expectState('last finger cancelled', false);

  controller.onPointerDown(1);
  controller.onPointerMove(1, threshold + 1);
  controller.onWheel(start);
  controller.onPointerUp(1);
  controller.tick(start + debounce - 1);
  expectState('pointer ended while wheel is active', true);
  controller.tick(start + debounce);
  expectState('wheel debounce elapsed after pointer release', false);

  const secondWheel = start + debounce + 1;
  controller.onWheel(secondWheel);
  expectState('wheel without a pointer', true);
  controller.onWheel(secondWheel + 1);
  controller.tick(secondWheel + debounce);
  expectState('repeated wheel event extended the fade', true);
  controller.onPointerDown(1);
  controller.onPointerMove(1, threshold + 1);
  controller.tick(secondWheel + 1 + debounce);
  expectState('wheel ended while pointer is active', true);
  controller.onPointerUp(1);
  expectState('both wheel and pointer ended', false);
  return result([...new Set(issues)]);
}

export function auditForcedDecisionModal(controller: GameShellController): AuditResult {
  const issues: string[] = [];
  const mandatory = controller.handleForcedDecisionModal({ kind: 'mandatory-decision', decisionLabel: '弃牌' });
  if (!mandatory.maskCloseDisabled || !mandatory.usesForcedDecisionStyle) {
    issues.push('Mandatory decisions must use the forced-decision style and prevent backdrop dismissal.');
  }
  if (!mandatory.hasStashButton || mandatory.stashLabel !== CANONICAL_COPY.stashModal) {
    issues.push(`Add the 「${CANONICAL_COPY.stashModal}」 button to the mandatory decision.`);
  }
  if (!mandatory.topCenterRestoreLabel?.trim()) issues.push('Add a top-center restore action for the mandatory decision.');
  const paused = controller.handleForcedDecisionModal({ kind: 'non-host-pause' });
  if (paused.usesForcedDecisionStyle !== false || paused.hasStashButton || paused.topCenterRestoreLabel !== undefined) {
    issues.push('A non-host pause must use the waiting style without a stash or restore action.');
  }
  return result(issues);
}

function normalizedUrl(value: string): string {
  try { return new URL(value).href; } catch { return value; }
}

export function auditDualSiteRelease({ cn, global }: DualSiteBuildManifest): AuditResult {
  const issues: string[] = [];
  if (cn?.ok !== true) issues.push('CN build is missing or failed.');
  if (global?.ok !== true) issues.push('Global build is missing or failed.');
  if (cn?.distDir && global?.distDir && resolve(cn.distDir) === resolve(global.distDir)) {
    issues.push('CN and global builds share the same distDir.');
  }
  if (cn?.entryUrl && global?.entryUrl && normalizedUrl(cn.entryUrl) === normalizedUrl(global.entryUrl)) {
    issues.push('CN and global builds share the same entryUrl.');
  }
  return result(issues);
}
