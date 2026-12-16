// Close-ups for live chat and full-body performance cels for the camera.
import { cast } from '../kit/cast.js';
import { OUTFITS } from './pixel.js';

const crew = cast('goinglive');
let wardrobe = null;

// Keep the dresser choice when cutting from the pixel room to a close-up.
// Remap the lavender cloth below the collar once per change of outfit.
function changeOutfit(id) {
  const side = crew.image.naturalHeight;
  const canvas = document.createElement('canvas');
  canvas.width = side * 3; canvas.height = side * 2;
  const context = canvas.getContext('2d');
  context.drawImage(crew.image, 0, 0, side*3, side, 0, 0, side*3, side);
  context.drawImage(crew.image, side*9, 0, side*3, side, 0, side, side*3, side);
  const y = Math.floor(side * .625);
  const pixels = context.getImageData(0, y, side * 3, side);
  const rgba = pixels.data, color = Number.parseInt(OUTFITS[id].shirt.slice(1),16);
  const shirt = [color >> 16, color >> 8 & 255, color & 255];
  for (let i = 0; i < rgba.length; i += 4) {
    const row = y + Math.floor(i / (12 * side));
    if (row >= side && row < side * 1.285) continue;
    if (rgba[i+2] < 65 || rgba[i+2] - rgba[i+1] < 22 || rgba[i] - rgba[i+1] < 14) continue;
    const shade = rgba[i+2] / 201;
    for (let k = 0; k < 3; k++) rgba[i+k] = shirt[k] * shade;
  }
  context.putImageData(pixels,0,y);
  wardrobe = { id, canvas };
}

export function drawCast(c, frame, outfit, x, y, size) {
  if (!crew.image?.naturalHeight) return false;
  if (!outfit || !OUTFITS[outfit] || (frame >= 3 && frame < 9)) return crew.draw(c, frame, x, y, size);
  if (wardrobe?.id !== outfit) changeOutfit(outfit);
  const {canvas} = wardrobe, side = canvas.height/2;
  c.drawImage(canvas,frame%3*side,frame>=9?side:0,side,side,x-size/2,y-size/2,size,size);
  return true;
}
