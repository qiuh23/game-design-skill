import type { HudLayoutOutput, Rect } from '../contracts/navigation.ts';
import { STAGE_AREA_THRESHOLDS } from '../contracts/stage-ux.ts';
import { BREAKPOINTS, TOUCH_TARGET_MIN_PX } from '../contracts/tokens.ts';

type Size = { width: number; height: number };
type Edges = { left: number; right: number; top: number; bottom: number };
export type HitTargetRect = Rect & {
  hitRect?: Omit<Rect, 'id' | 'role'> & { id?: string };
  hitSizePx?: number;
  hitWidthPx?: number;
  hitHeightPx?: number;
};

function positiveSize({ width, height }: Size): boolean {
  return Number.isFinite(width) && width > 0 && Number.isFinite(height) && height > 0;
}

function edges({ x, y, width, height }: Omit<Rect, 'id'>): Edges {
  return { left: x, right: x + width, top: y, bottom: y + height };
}

function overlaps(a: Edges, b: Edges): boolean {
  return Math.max(a.left, b.left) < Math.min(a.right, b.right) &&
    Math.max(a.top, b.top) < Math.min(a.bottom, b.bottom);
}

function validRect(rect: Omit<Rect, 'id'>): boolean {
  return positiveSize(rect) && Object.values(edges(rect)).every(Number.isFinite);
}

export function computeRectUnionArea(rects: Rect[], bounds?: Size): number {
  if (bounds && !positiveSize(bounds)) return 0;
  const visible = rects.filter(validRect).map(rect => {
    const box = edges(rect);
    if (!bounds) return box;
    return {
      left: Math.max(0, box.left),
      right: Math.min(bounds.width, box.right),
      top: Math.max(0, box.top),
      bottom: Math.min(bounds.height, box.bottom),
    };
  }).filter(box => box.left < box.right && box.top < box.bottom);

  const xEdges = [...new Set(visible.flatMap(box => [box.left, box.right]))].sort((a, b) => a - b);
  visible.sort((a, b) => a.top - b.top);
  let area = 0;
  for (let index = 1; index < xEdges.length; index++) {
    const left = xEdges[index - 1];
    const right = xEdges[index];
    let coveredHeight = 0;
    let coveredTo = -Infinity;
    for (const box of visible) {
      if (box.left >= right || box.right <= left || box.bottom <= coveredTo) continue;
      coveredHeight += box.bottom - Math.max(coveredTo, box.top);
      coveredTo = box.bottom;
    }
    area += (right - left) * coveredHeight;
  }
  return area;
}

export function auditPureStageArea({
  viewport, occupiedRects, mode,
}: { viewport: Size; occupiedRects: Rect[]; mode: 'nonTurn' | 'activeTurn' | 'placing' }): {
  pureStagePct: number; occupiedPct: number; minRequiredPct: number; passed: boolean;
} {
  const { nonTurnMinPct, activeTurnMinPct, placingMinPct, desktopMinPct } = STAGE_AREA_THRESHOLDS;
  const modeMinimum = { nonTurn: nonTurnMinPct, activeTurn: activeTurnMinPct, placing: placingMinPct }[mode];
  const desktop = viewport.width >= BREAKPOINTS.desktopMinPx && viewport.height > BREAKPOINTS.shortLandscapeMaxHeightPx;
  const minRequiredPct = desktop ? Math.max(modeMinimum, desktopMinPct) : modeMinimum;
  const viewportArea = viewport.width * viewport.height;
  if (!positiveSize(viewport) || !Number.isFinite(viewportArea) || viewportArea === 0) {
    return { pureStagePct: 0, occupiedPct: 100, minRequiredPct, passed: false };
  }
  const occupiedPct = Math.min(100, (computeRectUnionArea(occupiedRects, viewport) / viewportArea) * 100);
  const pureStagePct = 100 - occupiedPct;
  return { pureStagePct, occupiedPct, minRequiredPct, passed: pureStagePct >= minRequiredPct };
}

export function auditHitTargets(chips: HitTargetRect[], {
  minHitSizePx = TOUCH_TARGET_MIN_PX, minCenterDistancePx = TOUCH_TARGET_MIN_PX,
}: { minHitSizePx?: number; minCenterDistancePx?: number } = {}): { passed: boolean; issues: string[] } {
  const issues: string[] = [];
  const targets = chips.map(chip => {
    const width = chip.hitWidthPx ?? chip.hitSizePx ?? chip.width;
    const height = chip.hitHeightPx ?? chip.hitSizePx ?? chip.height;
    const hit = chip.hitRect ?? {
      x: chip.x + (chip.width - width) / 2,
      y: chip.y + (chip.height - height) / 2,
      width, height,
    };
    if (!validRect(hit) || hit.width < minHitSizePx || hit.height < minHitSizePx) {
      issues.push(`${chip.id} must have a hit target of at least ${minHitSizePx}×${minHitSizePx}px.`);
    }
    return { id: chip.id, ...edges(hit) };
  });
  for (const [index, a] of targets.entries()) {
    for (const b of targets.slice(index + 1)) {
      const horizontal = (a.left - b.left + a.right - b.right) / 2;
      const vertical = (a.top - b.top + a.bottom - b.bottom) / 2;
      const distance = Math.hypot(horizontal, vertical);
      if (distance < minCenterDistancePx) {
        issues.push(`${a.id} and ${b.id} have a ${distance.toFixed(2)}px center distance. Require at least ${minCenterDistancePx}px.`);
      } else if (overlaps(a, b)) {
        issues.push(`${a.id} and ${b.id} have overlapping hit targets.`);
      }
    }
  }
  return { passed: issues.length === 0, issues };
}

export function auditHudCollisions(layout: HudLayoutOutput, viewport: Size): { passed: boolean; issues: string[] } {
  const issues: string[] = [];
  const bubbles = layout.bubbles ?? [];
  const rects = [...layout.chips, ...bubbles];
  if (layout.dockRect) rects.push(layout.dockRect);
  if (layout.handRect) rects.push(layout.handRect);
  if (!positiveSize(viewport)) issues.push('Viewport must have positive, finite dimensions.');

  for (const [index, rect] of rects.entries()) {
    if (!validRect(rect)) {
      issues.push(`${rect.id} has invalid bounds.`);
      continue;
    }
    const box = edges(rect);
    if (box.left < 0 || box.top < 0 || box.right > viewport.width || box.bottom > viewport.height) {
      issues.push(`${rect.id} extends outside the viewport.`);
    }
    for (const other of rects.slice(index + 1)) {
      if (validRect(other) && overlaps(box, edges(other))) issues.push(`${rect.id} overlaps ${other.id}.`);
    }
  }
  for (const protectedRect of layout.protectedRects ?? []) {
    if (!validRect(protectedRect)) {
      issues.push(`${protectedRect.id} has invalid protected bounds.`);
      continue;
    }
    for (const bubble of bubbles) {
      if (validRect(bubble) && overlaps(edges(protectedRect), edges(bubble))) {
        issues.push(`${bubble.id} overlaps protected area ${protectedRect.id}.`);
      }
    }
  }
  return { passed: issues.length === 0, issues };
}
