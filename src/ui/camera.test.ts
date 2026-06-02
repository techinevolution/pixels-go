import { describe, expect, it } from 'vitest';
import { cameraForBoardFit, cameraForPointFocus, createCamera, transformFor, zoomAt } from './camera';

describe('camera helpers', () => {
  it('creates the default board transform', () => {
    expect(transformFor(createCamera())).toBe('translate(0px, 0px) scale(1)');
  });

  it('keeps zoom inside the playable clamp while preserving the zoom origin', () => {
    expect(zoomAt({ x: 10, y: 20, scale: 1 }, 10, 110, 120)).toEqual({
      x: -140,
      y: -130,
      scale: 2.5,
    });

    const zoomedOut = zoomAt({ x: 10, y: 20, scale: 1 }, 0.1, 110, 120);
    expect(zoomedOut.x).toBeCloseTo(78);
    expect(zoomedOut.y).toBe(88);
    expect(zoomedOut.scale).toBe(0.32);
  });

  it('fits a large board into the viewport', () => {
    expect(cameraForBoardFit(776, 776, 500, 360)).toEqual({
      x: 0,
      y: 0,
      scale: 0.3804123711340206,
    });
  });

  it('fits a 16x16 board into a narrow mobile viewport instead of stopping at the old zoom floor', () => {
    expect(cameraForBoardFit(888, 888, 430, 740)).toEqual({
      x: 0,
      y: 0,
      scale: 0.4261261261261261,
    });
  });

  it('focuses a board point while preserving the board coordinate as the focal center', () => {
    expect(cameraForPointFocus({ x: 500, y: 500 }, 800, 800, 1.25)).toEqual({
      x: -125,
      y: -125,
      scale: 1.25,
    });
  });
});
