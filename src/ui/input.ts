import type { CameraState } from './camera';
import { zoomAt } from './camera';

export interface BoardInputCallbacks {
  onCameraChange(): void;
}

const dragThresholdPixels = 24;
const tileDragThresholdPixels = 56;
const syntheticClickSuppressWindowMs = 120;
const syntheticClickSuppressRadius = 16;
const boardDragGestureEventName = 'board-drag-gesture';

export function attachBoardInput(stage: HTMLElement, camera: CameraState, callbacks: BoardInputCallbacks): void {
  let dragging = false;
  let dragStarted = false;
  let suppressedGestureClick: { x: number; y: number; expiresAt: number } | null = null;
  let start = { x: 0, y: 0 };
  let previous = { x: 0, y: 0 };
  let lastPinchDistance: number | null = null;
  let dragPointerId: number | null = null;
  let dragStartedOnTile = false;
  const activePointers = new Map<number, { x: number; y: number }>();

  stage.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    const point = { x: event.clientX, y: event.clientY };
    activePointers.set(event.pointerId, point);

    if (activePointers.size === 1) {
      dragging = true;
      dragStarted = false;
      dragPointerId = event.pointerId;
      dragStartedOnTile = event.target instanceof Element && Boolean(event.target.closest('.tile, [data-tile-index]'));
      start = point;
      previous = point;
    } else if (activePointers.size === 2) {
      dragging = false;
      dragStarted = false;
      dragStartedOnTile = false;
      lastPinchDistance = pointerDistance(activePointers);
      stage.setPointerCapture(event.pointerId);
    }
  });

  stage.addEventListener('pointermove', (event) => {
    if (activePointers.has(event.pointerId)) {
      activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    }

    if (activePointers.size >= 2) {
      pinchZoom(stage, camera, activePointers, callbacks, lastPinchDistance);
      lastPinchDistance = pointerDistance(activePointers);
      suppressedGestureClick = suppressClickNear(event.clientX, event.clientY);
      return;
    }

    if (!dragging) return;

    const threshold = dragStartedOnTile ? tileDragThresholdPixels : dragThresholdPixels;
    if (!dragStarted && distance(start, { x: event.clientX, y: event.clientY }) <= threshold) {
      return;
    }

    dragStarted = true;
    stage.dispatchEvent(new CustomEvent(boardDragGestureEventName, { detail: { active: true } }));
    if (dragPointerId === event.pointerId && !stage.hasPointerCapture(event.pointerId)) {
      stage.setPointerCapture(event.pointerId);
    }
    suppressedGestureClick = suppressClickNear(event.clientX, event.clientY);
    camera.x += event.clientX - previous.x;
    camera.y += event.clientY - previous.y;
    previous = { x: event.clientX, y: event.clientY };
    callbacks.onCameraChange();
  });

  stage.addEventListener('pointerup', (event) => {
    activePointers.delete(event.pointerId);
    lastPinchDistance = activePointers.size >= 2 ? pointerDistance(activePointers) : null;

    if (activePointers.size === 1) {
      const [remaining] = activePointers.values();
      const [remainingPointerId] = activePointers.keys();
      dragging = true;
      dragStarted = false;
      dragPointerId = remainingPointerId ?? null;
      dragStartedOnTile = false;
      start = remaining;
      previous = remaining;
    } else {
      if (dragStarted) {
        stage.dispatchEvent(new CustomEvent(boardDragGestureEventName, { detail: { active: false } }));
      }
      dragging = false;
      dragStarted = false;
      dragPointerId = null;
      dragStartedOnTile = false;
    }

    if (stage.hasPointerCapture(event.pointerId)) stage.releasePointerCapture(event.pointerId);
  });

  stage.addEventListener('pointercancel', (event) => {
    activePointers.delete(event.pointerId);
    lastPinchDistance = activePointers.size >= 2 ? pointerDistance(activePointers) : null;
    if (dragStarted) {
      stage.dispatchEvent(new CustomEvent(boardDragGestureEventName, { detail: { active: false } }));
    }
    dragging = false;
    dragStarted = false;
    dragPointerId = null;
    dragStartedOnTile = false;
  });

  stage.addEventListener(
    'click',
    (event) => {
      if (!shouldSuppressClick(event, suppressedGestureClick)) return;

      suppressedGestureClick = null;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    true,
  );

  stage.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      const rect = stage.getBoundingClientRect();
      const originX = event.clientX - rect.left - rect.width / 2;
      const originY = event.clientY - rect.top - rect.height / 2;
      const next = zoomAt(camera, event.deltaY < 0 ? 1.08 : 0.92, originX, originY);

      camera.x = next.x;
      camera.y = next.y;
      camera.scale = next.scale;
      callbacks.onCameraChange();
    },
    { passive: false },
  );
}

function suppressClickNear(x: number, y: number): { x: number; y: number; expiresAt: number } {
  return { x, y, expiresAt: Date.now() + syntheticClickSuppressWindowMs };
}

function shouldSuppressClick(
  event: MouseEvent,
  suppressedGestureClick: { x: number; y: number; expiresAt: number } | null,
): boolean {
  if (!suppressedGestureClick) return false;
  if (Date.now() > suppressedGestureClick.expiresAt) return false;

  const clickPoint = { x: event.clientX, y: event.clientY };
  const suppressedPoint = { x: suppressedGestureClick.x, y: suppressedGestureClick.y };
  return distance(clickPoint, suppressedPoint) <= syntheticClickSuppressRadius;
}

export function findNearestElementWithinRadius<T extends HTMLElement>(
  elements: Iterable<T>,
  point: { x: number; y: number },
  radius: number,
): T | null {
  let nearest: T | null = null;
  let nearestDistance = radius;

  for (const element of elements) {
    const rect = element.getBoundingClientRect();
    const distanceToElement = distanceToRect(point, rect);
    if (distanceToElement > nearestDistance) continue;

    nearest = element;
    nearestDistance = distanceToElement;
  }

  return nearest;
}

function distance(left: { x: number; y: number }, right: { x: number; y: number }): number {
  return Math.hypot(right.x - left.x, right.y - left.y);
}

function distanceToRect(point: { x: number; y: number }, rect: DOMRect): number {
  const dx = Math.max(rect.left - point.x, 0, point.x - rect.right);
  const dy = Math.max(rect.top - point.y, 0, point.y - rect.bottom);

  return Math.hypot(dx, dy);
}

function pinchZoom(
  stage: HTMLElement,
  camera: CameraState,
  activePointers: Map<number, { x: number; y: number }>,
  callbacks: BoardInputCallbacks,
  lastPinchDistance: number | null,
): void {
  const nextDistance = pointerDistance(activePointers);
  if (!lastPinchDistance || !nextDistance) return;

  const midpoint = pointerMidpoint(activePointers);
  const rect = stage.getBoundingClientRect();
  const originX = midpoint.x - rect.left - rect.width / 2;
  const originY = midpoint.y - rect.top - rect.height / 2;
  const next = zoomAt(camera, nextDistance / lastPinchDistance, originX, originY);

  camera.x = next.x;
  camera.y = next.y;
  camera.scale = next.scale;
  callbacks.onCameraChange();
}

function pointerDistance(activePointers: Map<number, { x: number; y: number }>): number {
  const [first, second] = Array.from(activePointers.values());
  if (!first || !second) return 0;

  return distance(first, second);
}

function pointerMidpoint(activePointers: Map<number, { x: number; y: number }>): { x: number; y: number } {
  const [first, second] = Array.from(activePointers.values());
  if (!first || !second) return { x: 0, y: 0 };

  return {
    x: (first.x + second.x) / 2,
    y: (first.y + second.y) / 2,
  };
}
