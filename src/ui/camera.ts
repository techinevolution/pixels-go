export interface CameraState {
  x: number;
  y: number;
  scale: number;
}

export interface BoardPointPixels {
  x: number;
  y: number;
}

const minScale = 0.55;
const maxScale = 2.5;

export function createCamera(): CameraState {
  return { x: 0, y: 0, scale: 1 };
}

export function clampCamera(camera: CameraState): CameraState {
  return {
    x: camera.x,
    y: camera.y,
    scale: clampScale(camera.scale),
  };
}

export function zoomAt(camera: CameraState, deltaScale: number, originX: number, originY: number): CameraState {
  const nextScale = clampScale(camera.scale * deltaScale);
  const ratio = nextScale / camera.scale;

  return {
    x: originX - (originX - camera.x) * ratio,
    y: originY - (originY - camera.y) * ratio,
    scale: nextScale,
  };
}

export function transformFor(camera: CameraState): string {
  const clamped = clampCamera(camera);
  return `translate(${clamped.x}px, ${clamped.y}px) scale(${clamped.scale})`;
}

export function cameraForBoardFit(
  boardWidth: number,
  boardHeight: number,
  viewportWidth: number,
  viewportHeight: number,
  widthRatio = 0.88,
  heightRatio = 0.82,
): CameraState {
  const scale = clampScale(
    Math.min((viewportWidth * widthRatio) / boardWidth, (viewportHeight * heightRatio) / boardHeight, 1),
  );

  return { x: 0, y: 0, scale };
}

export function cameraForPointFocus(
  point: BoardPointPixels,
  boardWidth: number,
  boardHeight: number,
  scale = 1.25,
): CameraState {
  const clampedScale = clampScale(scale);

  return {
    x: -(point.x - boardWidth / 2) * clampedScale,
    y: -(point.y - boardHeight / 2) * clampedScale,
    scale: clampedScale,
  };
}

function clampScale(scale: number): number {
  return Math.min(maxScale, Math.max(minScale, scale));
}
