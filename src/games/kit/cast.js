// Each game requests only its own row of square, transparent animation cels.
// Share the decoded image between the title, the stage and the result screen.
import { REWORK } from './env.js';

const sheets = new Map();
export function cast(slug) {
  if (sheets.has(slug)) return sheets.get(slug);
  const image = REWORK && typeof Image !== 'undefined' ? new Image() : null;
  const ready = new Promise(resolve => {
    if (!image) return resolve(false);
    image.onload = () => resolve(image.naturalHeight > 0 && image.naturalWidth % image.naturalHeight === 0);
    image.onerror = () => resolve(false);
    image.src = '/images/games/cast/' + slug + '.webp';
  });

  function draw(ctx, frame, x, y, width, height = width) {
    const side = image?.naturalHeight;
    if (!side || !image.complete || !Number.isInteger(frame) || frame < 0 ||
        (frame + 1) * side > image.naturalWidth || width <= 0 || height <= 0) return false;
    ctx.drawImage(image, frame * side, 0, side, side, x - width / 2, y - height / 2, width, height);
    return true;
  }
  const sheet = { image, ready, draw };
  sheets.set(slug, sheet);
  return sheet;
}
