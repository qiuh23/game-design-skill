import assert from 'node:assert/strict';
import test from 'node:test';
import { A11Y_LABELS, CANONICAL_COPY, DragFadeController, EDITION_CAPABILITIES, STANDARD_VIEWPORTS, resolveActionDockState } from '../src/contracts/index.ts';
import type { GamePhase, GameShellController, PlayerRole, Rect } from '../src/contracts/index.ts';
import { auditHitTargets, auditHudCollisions, auditPureStageArea, computeRectUnionArea } from '../src/verifiers/verify-geometry.ts';
import {
  auditCopyRoomCode, auditDragFadeBehavior, auditDualSiteRelease, auditForcedDecisionModal, auditReturnLobbyProtocol,
  auditRoomCodePlacement, auditSettlementAccess,
} from '../src/verifiers/verify-protocol.ts';

const rect = (id: string, x: number, y: number, width: number, height: number): Rect => ({ id, x, y, width, height });
const viewport = { width: 100, height: 100 };

test('rectangle union handles overlap, containment, shared edges and fractional clipping', () => {
  const a = rect('a', -5, -5, 15, 15);
  const b = rect('b', 5, 5, 10, 10);
  const c = rect('c', 9, 9, 1, 1);
  assert.equal(computeRectUnionArea([a, b, c, a]), 300);
  assert.equal(computeRectUnionArea([a, b, c, a], { width: 12, height: 12 }), 124);
  assert.equal(computeRectUnionArea([a, b, c], { width: 10.5, height: 10.5 }), 105.25);
  assert.equal(computeRectUnionArea([rect('a', 0, 0, 10, 10), rect('b', 10, 0, 10, 10)]), 200);
  assert.equal(computeRectUnionArea([rect('offscreen', 100, 110, 20, 20)], viewport), 0);
  assert.equal(computeRectUnionArea([rect('empty', 0, 0, 0, 10), rect('invalid', NaN, 0, 20, 20)]), 0);
});

test('pure stage uses visible occupied union and mode-specific thresholds', () => {
  const occupiedRects = [rect('dock', 0, 0, 80, 10), rect('chip', 55, 0, 15, 10)];
  const base = { viewport, occupiedRects };
  assert.deepEqual(auditPureStageArea({ ...base, mode: 'nonTurn' }),
    { pureStagePct: 92, occupiedPct: 8, minRequiredPct: 92, passed: true });
  assert.equal(auditPureStageArea({ ...base, mode: 'activeTurn' }).minRequiredPct, 90);
  assert.equal(auditPureStageArea({ ...base, mode: 'placing' }).passed, false);
  assert.equal(auditPureStageArea({ ...base, viewport: { width: 1440, height: 900 }, mode: 'activeTurn' }).minRequiredPct, 95);
  assert.equal(auditPureStageArea({ ...base, viewport: { width: 1100, height: 400 }, mode: 'activeTurn' }).minRequiredPct, 90);
  assert.equal(auditPureStageArea({ ...base, viewport: { width: 0, height: 100 }, mode: 'nonTurn' }).passed, false);
});

test('pure stage audits the same bottom dock on all standard viewports', () => {
  const results = STANDARD_VIEWPORTS.map(viewport => {
    const occupiedRects = [rect('dock', 0, viewport.height - 52, viewport.width, 52)];
    const { pureStagePct, minRequiredPct, passed } = auditPureStageArea({ viewport, occupiedRects, mode: 'nonTurn' });
    return [viewport.id, pureStagePct.toFixed(3), minRequiredPct, passed];
  });
  assert.deepEqual(results, [
    ['small-mobile', '91.875', 92, false],
    ['mobile', '93.839', 92, true],
    ['short-landscape', '86.667', 92, false],
    ['desktop', '94.222', 95, false],
  ]);
});

test('hit targets catch the 34px + 6px gap and accept padded, shifted hit regions', () => {
  const left = { ...rect('left', 5, 5, 34, 34), hitSizePx: 44 };
  const right = { ...rect('right', 45, 5, 34, 34), hitSizePx: 44 };
  assert.match(auditHitTargets([left, right]).issues.join('\n'), /40\.00px center distance/);
  assert.deepEqual(auditHitTargets([left, { ...right, x: 49 }]), { passed: true, issues: [] });
  const explicit = { ...right, hitRect: { x: 44, y: 0, width: 44, height: 44 } };
  assert.deepEqual(auditHitTargets([left, explicit]), { passed: true, issues: [] });
  assert.equal(auditHitTargets([rect('small', 0, 0, 43, 70)]).passed, false);
  assert.match(auditHitTargets([rect('a', 0, 0, 44, 44), rect('b', 40, 40, 44, 44)]).issues.join('\n'), /overlapping/);
});

test('HUD collision audit checks boundaries and protects board elements from bubbles', () => {
  const dockRect = rect('dock', 0, 80, 40, 20);
  const handRect = rect('hand', 40, 80, 60, 20);
  const protectedRects = [rect('number', 30, 15, 20, 20)];
  const good = {
    chips: [rect('top-left', 0, 0, 20, 20)], dockRect, handRect, protectedRects,
    bubbles: [rect('chat', 50, 15, 35, 20)],
  };
  assert.deepEqual(auditHudCollisions(good, viewport), { passed: true, issues: [] });
  const bad = auditHudCollisions({
    ...good, chips: [rect('top-left', -1, 0, 20, 20), rect('bottom', 25, 79, 20, 20)],
    bubbles: [rect('chat', 40, 20, 20, 20), rect('second-chat', 51, 30, 20, 20)],
  }, viewport);
  assert.match(bad.issues.join('\n'), /outside the viewport/);
  assert.match(bad.issues.join('\n'), /bottom overlaps dock/);
  assert.match(bad.issues.join('\n'), /bottom overlaps hand/);
  assert.match(bad.issues.join('\n'), /chat overlaps second-chat/);
  assert.match(bad.issues.join('\n'), /chat overlaps protected area number/);
});

const controller: GameShellController = {
  handleReturnLobby(phase) {
    return { emittedMessages: [], clearedResumeToken: false, navigatedToLobby: true, confirmShown: phase !== 'home', entryPointsCount: 1 };
  },
  getRoomCodePlacement(phase, roomKind) {
    if (roomKind === 'practice' || (phase !== 'waiting' && phase !== 'playing')) {
      return { visible: false, location: 'hidden', clicksToCopy: 0, controlHeightPx: 0 };
    }
    return {
      visible: true,
      location: phase === 'waiting' ? 'topBar' : 'menuFirstRow',
      clicksToCopy: phase === 'waiting' ? 1 : 2,
      controlHeightPx: 44,
      ariaLabel: A11Y_LABELS.copyRoomCode,
    };
  },
  getSettlementControls(role, isPaused) {
    return { hudUnmounted: true, returnLobbyReachable: true, leaveRoomReachable: true, hostCanResumeIfPaused: role === 'host' && isPaused };
  },
  computeHudLayout() { return { chips: [] }; },
  resolveTurnUiState: resolveActionDockState,
  handleBackdropClose({ targetIsBackdrop, pointerDownId, pointerUpId }) {
    const closedOverlay = targetIsBackdrop && pointerDownId === pointerUpId;
    return { closedOverlay, suppressedUnderlyingClickForPointerIds: closedOverlay ? [pointerUpId] : [] };
  },
  handleForcedDecisionModal({ kind }) {
    return kind === 'mandatory-decision'
      ? { maskCloseDisabled: true, hasStashButton: true, stashLabel: CANONICAL_COPY.stashModal, topCenterRestoreLabel: '继续弃牌', usesForcedDecisionStyle: true }
      : { maskCloseDisabled: false, hasStashButton: false, usesForcedDecisionStyle: false };
  },
  handleCopyRoomCode(publicCode, clipboardAvailable) {
    return clipboardAvailable
      ? { copiedText: publicCode, toastMessage: CANONICAL_COPY.copiedRoomCode, usedManualFallbackModal: false }
      : { copiedText: '', toastMessage: '', usedManualFallbackModal: true };
  },
  getEditionConfig(edition) {
    return { edition, ...EDITION_CAPABILITIES[edition], lobbyUrl: `https://${edition}.example.test/` };
  },
};

test('lobby protocol audits all phase–role pairs and detects leave, lost tokens and missing navigation', () => {
  const calls = new Set<string>();
  const adapter: GameShellController = {
    ...controller,
    handleReturnLobby(phase: GamePhase, role: PlayerRole) {
      calls.add(`${phase}/${role}`);
      return controller.handleReturnLobby(phase, role);
    },
  };
  assert.deepEqual(auditReturnLobbyProtocol(adapter), { passed: true, issues: [] });
  assert.equal(calls.size, 12);
  adapter.handleReturnLobby = (phase, role) => phase === 'settlement' && role === 'spectator'
    ? { emittedMessages: ['{"type":"leave"}'], clearedResumeToken: true, navigatedToLobby: false, confirmShown: false, entryPointsCount: 2 }
    : controller.handleReturnLobby(phase, role);
  const bad = auditReturnLobbyProtocol(adapter);
  assert.equal(bad.issues.length, 5);
  assert.ok(bad.issues.every(issue => issue.includes('settlement/spectator')));
});

test('room code audit checks all required discoverability and accessibility details', () => {
  assert.equal(auditRoomCodePlacement(controller).passed, true);
  const bad = auditRoomCodePlacement({
    ...controller,
    getRoomCodePlacement(phase, kind) {
      const placement = controller.getRoomCodePlacement(phase, kind);
      return phase === 'playing' ? { ...placement, clicksToCopy: 3, controlHeightPx: 36, ariaLabel: '房间码' }
        : { ...placement, visible: true, location: 'topBar', clicksToCopy: 2 };
    },
  });
  assert.equal(bad.issues.length, 6);
});

test('room code copy audit checks both clipboard outcomes', () => {
  const calls: [string, boolean][] = [];
  const audit = auditCopyRoomCode({
    ...controller,
    handleCopyRoomCode(code, clipboardAvailable) {
      calls.push([code, clipboardAvailable]);
      return controller.handleCopyRoomCode(code, clipboardAvailable);
    },
  });
  assert.deepEqual(audit, { passed: true, issues: [] });
  assert.deepEqual(calls, [['C-1234', true], ['C-1234', false]]);

  const wrongSuccess = auditCopyRoomCode({
    ...controller,
    handleCopyRoomCode(code, clipboardAvailable) {
      return clipboardAvailable ? { copiedText: 'A-1234', toastMessage: '', usedManualFallbackModal: true }
        : controller.handleCopyRoomCode(code, clipboardAvailable);
    },
  });
  assert.equal(wrongSuccess.passed, false);
  assert.equal(wrongSuccess.issues.length, 3);

  const missingModal = auditCopyRoomCode({
    ...controller,
    handleCopyRoomCode(code, clipboardAvailable) {
      return { ...controller.handleCopyRoomCode(code, clipboardAvailable), usedManualFallbackModal: false };
    },
  });
  assert.equal(missingModal.passed, false);
  assert.match(missingModal.issues.join('\n'), /manual-copy modal/);

  const prematureToast = auditCopyRoomCode({
    ...controller,
    handleCopyRoomCode(code, clipboardAvailable) {
      return { ...controller.handleCopyRoomCode(code, clipboardAvailable), toastMessage: CANONICAL_COPY.copiedRoomCode };
    },
  });
  assert.equal(prematureToast.passed, false);
  assert.match(prematureToast.issues.join('\n'), /copy-success toast/);
});

test('settlement access covers all roles and paused states', () => {
  const calls = new Set<string>();
  assert.equal(auditSettlementAccess({
    ...controller,
    getSettlementControls(role, paused) {
      calls.add(`${role}/${paused}`);
      return controller.getSettlementControls(role, paused);
    },
  }).passed, true);
  assert.equal(calls.size, 6);
  const bad = auditSettlementAccess({
    ...controller,
    getSettlementControls(role, paused) {
      const state = controller.getSettlementControls(role, paused);
      return { ...state, returnLobbyReachable: role !== 'spectator', hostCanResumeIfPaused: false };
    },
  });
  assert.equal(bad.issues.length, 3);
});

test('drag fade protocol audits either end order, cancellation and exemption', () => {
  const drag = new DragFadeController({ dragThresholdPx: 8, wheelDebounceMs: 450 });
  assert.equal(auditDragFadeBehavior(drag).passed, true);
  assert.equal(auditDragFadeBehavior(drag).passed, true);
  class BrokenFade extends DragFadeController {
    getUiState() {
      return { ...super.getUiState(), portalChatFaded: false, exemptLayers: ['dialog'] };
    }
  }
  const bad = auditDragFadeBehavior(new BrokenFade());
  assert.ok(bad.issues.some(issue => issue.includes('portal chat')));
  assert.ok(bad.issues.some(issue => issue.includes('exempt')));
});

test('forced decision modal has a stash and restoration and pause avoids forced state', () => {
  assert.equal(auditForcedDecisionModal(controller).passed, true);
  const bad = auditForcedDecisionModal({
    ...controller,
    handleForcedDecisionModal({ kind }) {
      return {
        maskCloseDisabled: false, hasStashButton: false, usesForcedDecisionStyle: kind === 'non-host-pause',
        topCenterRestoreLabel: kind === 'non-host-pause' ? '去弃牌' : '',
      };
    },
  });
  assert.equal(bad.issues.length, 4);
});

test('dual-site audit rejects a missing, failed or shared release', () => {
  const cn = { ok: true, distDir: 'dist/cn', entryUrl: 'https://cn.example.test/' };
  const global = { ok: true, distDir: 'dist/global', entryUrl: 'https://global.example.test/' };
  assert.equal(auditDualSiteRelease({ cn, global }).passed, true);
  assert.equal(auditDualSiteRelease({ cn }).passed, false);
  assert.equal(auditDualSiteRelease({ cn: { ok: false }, global }).passed, false);
  assert.equal(auditDualSiteRelease({ cn, global: { ...global, distDir: 'dist/../dist/cn' } }).passed, false);
  assert.equal(auditDualSiteRelease({ cn, global: { ...global, entryUrl: 'https://CN.example.test' } }).passed, false);
});
