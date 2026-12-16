// Artwork is right-weighted so the wide layouts can keep live buttons on the
// left. On a phone, frame the cast above the menu without stretching the cel.
export function paintCover(c, image, w, h, train) {
  const portrait = w < .96 * h;
  const ratio = image.naturalWidth / image.naturalHeight;
  const height = portrait
    ? Math.max(w / ratio, Math.min(w * (train ? .89 : .9), train ? h * .54 : h * .51 - 52))
    : Math.min(h * 1.1, Math.max(w / ratio, Math.min(h, w / 1.57)));
  const width = ratio * height;
  const x = w - width;
  const y = portrait ? Math.min(55, Math.max(52, h * .067)) : Math.min(0, (h - height) * .25);
  const bottom = height + y;
  const sky = train ? '#141534' : '#097cca';
  const ground = train ? '#090b1c' : '#026094';
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  c.drawImage(image, x, y, width, height);

  // Blend the outside edges into the night platform or the sea. The artwork
  // stays in a fixed frame while the rain and waves move independently.
  function fade(x1, y1, x2, y2, color) {
    const fill = c.createLinearGradient(x1, y1, x2, y2);
    fill.addColorStop(0, color + '00');
    fill.addColorStop(1, color);
    c.fillStyle = fill;
    c.fillRect(0, 0, w, h);
  }
  if (x > 0) fade(x + width * .19, 0, x, 0, sky);
  if (y > 0) fade(0, y + height * .044, 0, y, sky);
  if (bottom < h) fade(0, bottom - height * (train ? .24 : .084), 0, bottom - 1, ground);
  if (train) fade(0, h * .7, 0, h, ground);
  return bottom;
}
