export const clamp = x => Math.max(0,Math.min(1,x));
export const mix = (a,b,t) => a + (b-a)*t;
export const noise = n => { const q = Math.sin(n * 723.13 + 9.2) * 12513.46; return q - Math.floor(q); };

export function path(c, x, y, ...rest) {
  c.beginPath();
  c.moveTo(x,y);
  for (let i = 0; i < rest.length; i+=2) c.lineTo(rest[i],rest[i+1]);
}
export function poly(c, color, ...points) {
  path(c,...points);
  c.fillStyle = color;
  c.fill();
}
export function line(c, color, size, ...points) {
  path(c,...points);
  c.strokeStyle = color;
  c.lineWidth = size;
  c.stroke();
}
export function rect(c, color, x, y, w, h) {
  c.fillStyle = color;
  c.fillRect(x,y,w,h);
}
export function shade(c, top, bottom, ...colors) {
  const g = c.createLinearGradient(0,top,0,bottom);
  colors.forEach((color,i) => g.addColorStop(i / (colors.length - 1),color));
  return g;
}
export function light(c, color, x, y, w, h) {
  c.save();
  c.translate(x,y);
  c.scale(w,h);
  const g = c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color);
  g.addColorStop(1,'transparent');
  rect(c,g,-1,-1,2,2);
  c.restore();
}

export const comic = size => `${size}px Bangers, Impact, sans-serif`;
export const tech = size => `900 ${size}px "AK Sans", system-ui, sans-serif`;
export function lettering(c, font, str, color, x, y, align = 'left', outline = 0) {
  c.font = font;
  c.textBaseline = 'middle';
  c.textAlign = align;
  if (outline > 0) {
    c.lineJoin = 'round';
    c.lineWidth = outline;
    c.strokeStyle = '#090d1b';
    c.strokeText(str,x,y);
  }
  c.fillStyle = color;
  c.fillText(str,x,y);
}
