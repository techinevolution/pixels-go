import { describe, expect, it } from 'vitest';
import { createCamera, transformFor, zoomAt } from './camera';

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
    expect(zoomedOut.x).toBeCloseTo(55);
    expect(zoomedOut.y).toBe(65);
    expect(zoomedOut.scale).toBe(0.55);
  });
});
