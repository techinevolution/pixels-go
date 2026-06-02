import { describe, expect, it, vi } from 'vitest';
import { attachBoardInput, findNearestElementWithinRadius } from './input';

describe('attachBoardInput', () => {
  it('allows a normal tile click without panning', () => {
    const { button, stage } = setupStage();
    const onTileClick = vi.fn();
    button.addEventListener('click', onTileClick);

    dispatchPointer(button, 'pointerdown', { clientX: 20, clientY: 20 });
    dispatchPointer(button, 'pointerup', { clientX: 20, clientY: 20 });
    button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: 20, clientY: 20 }));

    expect(onTileClick).toHaveBeenCalledOnce();
    expect(stage.setPointerCapture).not.toHaveBeenCalled();
  });

  it('allows a slightly imprecise tile tap without treating it as a pan', () => {
    const { button, camera, onCameraChange } = setupStage();
    const onTileClick = vi.fn();
    button.addEventListener('click', onTileClick);

    dispatchPointer(button, 'pointerdown', { clientX: 20, clientY: 20 });
    dispatchPointer(button, 'pointermove', { clientX: 28, clientY: 20 });
    dispatchPointer(button, 'pointerup', { clientX: 28, clientY: 20 });
    button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: 28, clientY: 20 }));

    expect(onTileClick).toHaveBeenCalledOnce();
    expect(camera.x).toBe(0);
    expect(onCameraChange).not.toHaveBeenCalled();
  });

  it('allows a wobbly tile tap without swallowing the click', () => {
    const { button, camera, onCameraChange } = setupStage();
    const onTileClick = vi.fn();
    button.addEventListener('click', onTileClick);

    dispatchPointer(button, 'pointerdown', { clientX: 20, clientY: 20 });
    dispatchPointer(button, 'pointermove', { clientX: 38, clientY: 20 });
    dispatchPointer(button, 'pointerup', { clientX: 38, clientY: 20 });
    button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: 38, clientY: 20 }));

    expect(onTileClick).toHaveBeenCalledOnce();
    expect(camera.x).toBe(0);
    expect(onCameraChange).not.toHaveBeenCalled();
  });

  it('suppresses the click that follows a board drag-pan beyond the movement threshold', () => {
    const { button, stage } = setupStage();
    const onTileClick = vi.fn();
    button.addEventListener('click', onTileClick);

    dispatchPointer(stage, 'pointerdown', { clientX: 20, clientY: 20 });
    dispatchPointer(stage, 'pointermove', { clientX: 52, clientY: 20 });
    dispatchPointer(stage, 'pointerup', { clientX: 52, clientY: 20 });
    button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: 52, clientY: 20 }));

    expect(onTileClick).not.toHaveBeenCalled();
  });

  it('announces that a tile-origin drag should suppress tile release activation', () => {
    const { button } = setupStage();
    const onDragGesture = vi.fn();
    button.parentElement?.addEventListener('board-drag-gesture', onDragGesture);

    dispatchPointer(button, 'pointerdown', { clientX: 20, clientY: 20 });
    dispatchPointer(button, 'pointermove', { clientX: 80, clientY: 20 });

    expect(onDragGesture).toHaveBeenCalledWith(
      expect.objectContaining({
        detail: { active: true },
      }),
    );
  });

  it('allows a sloppy tile-origin tap instead of treating it as a board pan', () => {
    const { button, camera, onCameraChange } = setupStage();
    const onTileClick = vi.fn();
    button.addEventListener('click', onTileClick);

    dispatchPointer(button, 'pointerdown', { clientX: 20, clientY: 20 });
    dispatchPointer(button, 'pointermove', { clientX: 56, clientY: 20 });
    dispatchPointer(button, 'pointerup', { clientX: 56, clientY: 20 });
    button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: 56, clientY: 20 }));

    expect(onTileClick).toHaveBeenCalledOnce();
    expect(camera.x).toBe(0);
    expect(onCameraChange).not.toHaveBeenCalled();
  });

  it('does not let an old drag-pan suppress a later independent tile click', () => {
    const { button, stage } = setupStage();
    const onTileClick = vi.fn();
    button.addEventListener('click', onTileClick);

    dispatchPointer(stage, 'pointerdown', { clientX: 20, clientY: 20 });
    dispatchPointer(stage, 'pointermove', { clientX: 64, clientY: 20 });
    dispatchPointer(stage, 'pointerup', { clientX: 64, clientY: 20 });
    button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: 140, clientY: 80 }));

    expect(onTileClick).toHaveBeenCalledOnce();
  });

  it('updates camera and notifies when the wheel zooms the board', () => {
    const { stage, camera, onCameraChange } = setupStage();

    stage.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: 50, clientY: 50, deltaY: -1 }));

    expect(camera.scale).toBeGreaterThan(1);
    expect(onCameraChange).toHaveBeenCalledOnce();
  });

  it('pinch zooms the board when two active touch pointers move apart', () => {
    const { stage, camera, onCameraChange } = setupStage();

    dispatchPointer(stage, 'pointerdown', { clientX: 20, clientY: 20, pointerId: 1 });
    dispatchPointer(stage, 'pointerdown', { clientX: 60, clientY: 20, pointerId: 2 });
    dispatchPointer(stage, 'pointermove', { clientX: 80, clientY: 20, pointerId: 2 });

    expect(camera.scale).toBeGreaterThan(1);
    expect(onCameraChange).toHaveBeenCalled();
  });

  it('finds the nearest element inside a bounded radius', () => {
    const near = document.createElement('button');
    const far = document.createElement('button');
    mockRect(near, { left: 40, top: 40, width: 48, height: 48 });
    mockRect(far, { left: 160, top: 40, width: 48, height: 48 });

    expect(findNearestElementWithinRadius([far, near], { x: 92, y: 64 }, 8)).toBe(near);
    expect(findNearestElementWithinRadius([far, near], { x: 92, y: 64 }, 3)).toBeNull();
  });
});

function setupStage(): {
  stage: HTMLElement;
  button: HTMLButtonElement;
  camera: { x: number; y: number; scale: number };
  onCameraChange: ReturnType<typeof vi.fn>;
} {
  const stage = document.createElement('section');
  const button = document.createElement('button');
  button.className = 'tile';
  const camera = { x: 0, y: 0, scale: 1 };
  const onCameraChange = vi.fn();

  stage.append(button);
  stage.setPointerCapture = vi.fn();
  stage.releasePointerCapture = vi.fn();
  stage.hasPointerCapture = vi.fn(() => true);
  attachBoardInput(stage, camera, { onCameraChange });

  return { stage, button, camera, onCameraChange };
}

function dispatchPointer(
  target: HTMLElement,
  type: 'pointerdown' | 'pointermove' | 'pointerup',
  init: { clientX: number; clientY: number; pointerId?: number },
): void {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperties(event, {
    button: { value: 0 },
    clientX: { value: init.clientX },
    clientY: { value: init.clientY },
    pointerId: { value: init.pointerId ?? 1 },
  });
  target.dispatchEvent(event);
}

function mockRect(element: HTMLElement, rect: { left: number; top: number; width: number; height: number }): void {
  Object.defineProperty(element, 'getBoundingClientRect', {
    configurable: true,
    value: () => ({
      ...rect,
      right: rect.left + rect.width,
      bottom: rect.top + rect.height,
      x: rect.left,
      y: rect.top,
      toJSON: () => ({}),
    }),
  });
}
