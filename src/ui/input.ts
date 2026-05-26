import type { CameraState } from './camera';
import { zoomAt } from './camera';

export interface BoardInputCallbacks {
  onCameraChange(): void;
}

const dragThresholdPixels = 6;

export function attachBoardInput(stage: HTMLElement, camera: CameraState, callbacks: BoardInputCallbacks): void {
  let dragging = false;
  let dragStarted = false;
  let suppressNextClick = false;
  let start = { x: 0, y: 0 };
  let previous = { x: 0, y: 0 };

  stage.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    dragging = true;
    dragStarted = false;
    start = { x: event.clientX, y: event.clientY };
    previous = { x: event.clientX, y: event.clientY };
    stage.setPointerCapture(event.pointerId);
  });

  stage.addEventListener('pointermove', (event) => {
    if (!dragging) return;

    if (!dragStarted && distance(start, { x: event.clientX, y: event.clientY }) <= dragThresholdPixels) {
      return;
    }

    dragStarted = true;
    suppressNextClick = true;
    camera.x += event.clientX - previous.x;
    camera.y += event.clientY - previous.y;
    previous = { x: event.clientX, y: event.clientY };
    callbacks.onCameraChange();
  });

  stage.addEventListener('pointerup', (event) => {
    dragging = false;
    dragStarted = false;
    if (stage.hasPointerCapture(event.pointerId)) stage.releasePointerCapture(event.pointerId);
  });

  stage.addEventListener('pointercancel', () => {
    dragging = false;
    dragStarted = false;
  });

  stage.addEventListener(
    'click',
    (event) => {
      if (!suppressNextClick) return;

      suppressNextClick = false;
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

function distance(left: { x: number; y: number }, right: { x: number; y: number }): number {
  return Math.hypot(right.x - left.x, right.y - left.y);
}
