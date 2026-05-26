import type { CameraState } from './camera';
import { zoomAt } from './camera';

export interface BoardInputCallbacks {
  onCameraChange(): void;
}

export function attachBoardInput(stage: HTMLElement, camera: CameraState, callbacks: BoardInputCallbacks): void {
  let dragging = false;
  let previous = { x: 0, y: 0 };

  stage.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    dragging = true;
    previous = { x: event.clientX, y: event.clientY };
    stage.setPointerCapture(event.pointerId);
  });

  stage.addEventListener('pointermove', (event) => {
    if (!dragging) return;

    camera.x += event.clientX - previous.x;
    camera.y += event.clientY - previous.y;
    previous = { x: event.clientX, y: event.clientY };
    callbacks.onCameraChange();
  });

  stage.addEventListener('pointerup', (event) => {
    dragging = false;
    if (stage.hasPointerCapture(event.pointerId)) stage.releasePointerCapture(event.pointerId);
  });

  stage.addEventListener('pointercancel', () => {
    dragging = false;
  });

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
