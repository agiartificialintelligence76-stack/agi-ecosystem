import { rivalSheets, rivalCells, rivalHeights } from './rivals.js';

// Public sheets have long-lived cache headers. Keep a new atlas and its
// registration data together even for players returning to a running tab.
export const artUrl = name => '/images/vladrunner2049/' + name + '.webp?art=3';

export const sheets = {
  vlad: 'lasttrain/vlad-cels', agi: 'lasttrain/agi-cels', ...rivalSheets,
};

// Bounds, stance center and contact height in atlas pixels. Anchor by
// the supporting boot instead of the coat, scarf or trailing ponytail.
const cells = {
  vlad: [
    [65,11,369,423,218,420], [491,24,806,409,660,406], [903,38,1259,396,1100,393],
    [37,444,396,854,201,851], [437,449,861,849,639,846], [875,444,1286,854,1017,851],
    [49,884,385,1277,232,1274], [459,885,838,1277,695,1274], [902,868,1260,1294,1087,1289],
  ],
  agi: [
    [54,11,379,422,215,419], [472,15,825,419,663,416], [913,40,1249,393,1073,390],
    [44,444,389,853,211,850], [453,447,844,851,642,848], [869,444,1292,854,1029,851],
    [60,872,374,1289,215,1286], [464,880,834,1282,673,1279], [907,870,1255,1291,1080,1288],
  ],
  ...rivalCells,
};

// Cache a single outlined cel per pose. Lighting it once here avoids live canvas
// filters or full-size pixel readbacks on every hit. Warm key light, cool fill.
function cel(source, name, index) {
  const [x,y,right,bottom,hip,foot] = cells[name][index];
  const image = document.createElement('canvas');
  const pad = 5, width = right - x, height = bottom - y;
  image.width = width + pad*2;
  image.height = height + pad*2;
  const c = image.getContext('2d');
  const paint = (dx,dy) => c.drawImage(source,x,y,width,height,pad+dx,pad+dy,width,height);
  const hero = name === 'vlad' || name === 'agi';
  const tint = name === 'agi' ? '#e978ff' : '#40f5ff';
  paint(-3,-1); paint(3,-2); paint(0,2);
  c.globalCompositeOperation = 'source-in';
  const rim = c.createLinearGradient(0,0,0,height);
  rim.addColorStop(0,hero ? '#fffbdd' : '#ffd391');
  rim.addColorStop(.38,hero ? tint : '#ff6145');
  rim.addColorStop(1,hero ? '#8cfbff' : '#7295cc');
  c.fillStyle = rim;
  c.fillRect(0,0,image.width,image.height);
  c.globalCompositeOperation = 'source-over';
  paint(0,0);
  const size = hero ? 406 : rivalHeights[name][index >> 2];
  return { image, x:(x-pad-hip)/size, y:(y-pad-foot)/size, w:image.width/size, h:image.height/size };
}

export function makeCast(art) {
  const cache = new Map();
  return (name, i) => {
    const key = name+i;
    if (!cache.has(key)) cache.set(key,cel(art[name],name,i));
    return cache.get(key);
  };
}

export function drawCel(c, frame, x, y, height, flip, turn = 0, width = height) {
  c.save();
  c.translate(x, y - height * .5);
  if (turn) c.rotate(turn);
  c.scale(flip * width, height);
  c.drawImage(frame.image,frame.x,frame.y+.5,frame.w,frame.h);
  c.restore();
}
