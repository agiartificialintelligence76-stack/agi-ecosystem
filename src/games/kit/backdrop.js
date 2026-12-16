// Paint a local scene with the same cropping rules as CSS object-fit: cover.
// The caller controls opacity, layering and any camera motion.
import { REWORK } from './env.js';

const scenes = new Map();
export function backdrop(src) {
  if (scenes.has(src)) return scenes.get(src);
  const image = REWORK && typeof Image !== 'undefined' ? new Image() : null;
  const ready = new Promise(resolve => {
    if (!image) return resolve(false);
    image.onload = () => resolve(true);
    image.onerror = () => resolve(false);
    image.src = src;
  });

  function draw(ctx, x, y, width, height, anchorX = .5, anchorY = .5) {
    if (!image?.complete || !image.naturalWidth || width <= 0 || height <= 0) return false;
    const w = image.naturalWidth, h = image.naturalHeight;
    const scale = Math.min(w / width, h / height);
    const sw = width * scale, sh = height * scale;
    ctx.drawImage(image, (w - sw) * anchorX, (h - sh) * anchorY, sw, sh, x, y, width, height);
    return true;
  }
  const scene = { image, ready, draw };
  scenes.set(src, scene);
  return scene;
}
