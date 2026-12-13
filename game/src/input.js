// Mouse and keyboard input for Tidebound Sigils.
//
// The canvas is a fixed 1280x800 stage scaled to fit the window, so
// pointer positions are converted back into stage coordinates here.
// The renderer registers clickable regions each frame; input simply
// reports stage-space clicks, hovers and keys to the game.

import { VIEW } from './art.js';

/** Fit the canvas into the window, keeping the 1280x800 aspect. */
export function fitCanvas(canvas) {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
  return scale;
}

/** Convert a pointer event to stage coordinates. */
export function stagePoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
    y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
  };
}

/**
 * Wire pointer and keyboard events to callbacks:
 *   onMove(point), onClick(point), onKey(key), onAnyGesture()
 */
export function attachInput(canvas, { onMove, onClick, onKey, onAnyGesture }) {
  canvas.addEventListener('pointermove', (event) => onMove(stagePoint(canvas, event)));
  canvas.addEventListener('pointerdown', (event) => {
    onAnyGesture();
    onClick(stagePoint(canvas, event));
  });
  window.addEventListener('keydown', (event) => {
    onAnyGesture();
    if ([' ', 'ArrowUp', 'ArrowDown'].includes(event.key)) event.preventDefault();
    onKey(event.key);
  });
  window.addEventListener('resize', () => fitCanvas(canvas));
}

/** The topmost registered region containing a point, or null. */
export function hitAt(regions, point) {
  for (let i = regions.length - 1; i >= 0; i -= 1) {
    const r = regions[i];
    if (point.x >= r.x && point.x <= r.x + r.w && point.y >= r.y && point.y <= r.y + r.h) return r;
  }
  return null;
}
