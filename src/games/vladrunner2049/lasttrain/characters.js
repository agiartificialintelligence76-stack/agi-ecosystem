// Each pose is cropped separately. The adjacent drawings share a few rows of pixels
// where an outstretched hand, boot or lock of hair crosses the atlas grid.
import { ANIMATION_META } from '../animation-meta.js';

const cells = {
  // Last Train sheets each have nine drawings. The fifth coordinate is
  // the horizontal root, the sixth the point of support on the train.
  vlad: [
    [56,8,364,414,205,408], [448,35,756,414,610,408], [857,63,1195,414,1031,408],
    [40,428,391,833,193,827], [421,434,834,833,612,827], [844,425,1235,833,957,827],
    [33,859,362,1254,201,1251], [422,865,786,1254,647,1249], [864,831,1222,1254,1054,1250],
  ],
  agi: [
    [60,3,365,410,212,404], [455,18,779,411,626,405], [887,76,1208,410,1043,404],
    [34,426,366,826,194,820], [412,434,804,826,603,820], [841,420,1241,826,967,820],
    [38,844,351,1252,198,1246], [417,851,771,1252,614,1245], [874,836,1202,1252,1037,1246],
  ],
  enforcerMotion: [
    [35,13,324,380],[400,18,694,378],[753,26,1056,382],[1107,23,1424,376],
    [59,413,326,721],[365,415,747,721],[711,403,1108,721],[1138,399,1429,724],
    [55,778,317,1058],[397,740,688,1059],[716,743,1065,1037],[1089,843,1442,1060],
  ],
  // For the six unique passengers, register hips manually in atlas coordinates.
  // The fourth frame is drawn in the air and rotates around the waist.
  enemies: [
    ,,,,
    [16,488,295,827,155],[305,497,590,827,444],[596,501,991,828,816],[964,502,1246,833,1115],
    [9,882,280,1222,151],[303,900,605,1222,435],[562,904,968,1222,780],[952,900,1241,1212,1110],
  ],
  bosses: [
    [19,52,253,418,120],[288,68,592,394,425],[555,83,982,391,821],[976,70,1245,417,1120],
    [3,442,324,787,158],[322,448,590,787,456],[586,480,992,783,852],[992,458,1251,789,1128],
    [14,799,263,1219,139],[288,818,598,1218,425],[506,832,981,1206,803],[971,867,1249,1210,1108],
  ],
};

const splits = {
  enforcerMotion: [[5,6,708,550,751,635]],
  enemies: [[6,7,961,727,994,754],[9,10,557,1040,610,1110],[10,11,948,1128,972,1165]],
  bosses: [[1,2,551,187,597,227],[2,3,984,306,971,336],[5,6,581,569,595,592],
    [9,10,501,913,539,953,549,985,602,1020],[10,11,967,1082,984,1098]],
};

export const sheets = {
  vlad: 'lasttrain/vlad-cels', agi: 'lasttrain/agi-cels',
  enforcerMotion: 'enforcer-motion', enemies: 'enemies', bosses: 'bosses',
};

// Shirt lettering sits between the neckline and folds on front-facing
// poses only. Reverse the type before flipping a left-facing cel.
const print = [
  [228,164,36,-.10], [654,190,26,-.18], [1074,237,34,-.16],
  [191,574,47,-.09], null, [990,553,35,-.45], [227,1018,34,-.25],
];
function shirt(c, index, left) {
  const [x,y,w,angle] = print[index];
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  c.scale(left ? -1 : 1,1);
  c.fillStyle = '#fff6ec';
  c.font = '900 20px "AK Sans", sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('AGI',0,0,w);
  c.restore();
}

function crop(c, name, index) {
  for (const [a,b,...line] of splits[name] || []) {
    if (index !== a && index !== b) continue;
    const side = index === a ? -10 : 1800;
    const x = line[0], endX = line.at(-2);
    c.beginPath();
    c.moveTo(side,-10);
    c.lineTo(x,-10);
    for (let i = 0; i < line.length; i+=2) c.lineTo(line[i],line[i+1]);
    c.lineTo(endX,1800);
    c.lineTo(side,1800);
    c.closePath();
    c.clip();
  }
}

// Cache a single outlined cel per pose. Lighting it once here avoids live canvas
// filters or full-size pixel readbacks on every hit. Warm key light, cool fill.
function cel(source, name, index, left) {
  const [x,y,right,bottom,hip,foot] = cells[name][index];
  const image = document.createElement('canvas');
  const pad = 5, width = right - x, height = bottom - y;
  image.width = width + pad*2;
  image.height = height + pad*2;
  const c = image.getContext('2d');
  const paint = (dx,dy) => {
    c.save();
    c.translate(pad - x + dx, pad - y + dy);
    crop(c, name, index);
    c.drawImage(source,x,y,width,height,x,y,width,height);
    c.restore();
  };
  const hero = foot != null;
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
  if (name === 'agi' && print[index]) {
    c.translate(pad - x,pad - y);
    shirt(c,index,left);
  }
  // Only the enforcer still uses a grid-relative anchor.
  const meta = hero ? null : ANIMATION_META[name], frame = meta?.frames[index];
  const size = hero ? 400 : meta?.sourceHeight || (name === 'bosses' ? [363,344,402] : [0,337,333])[index>>2];
  const anchor = frame ? (index % 4) * source.width / 4 + frame.anchorX : hip;
  const floor = frame ? Math.floor(index / 4) * source.height / meta.rows + frame.baseline : foot ?? bottom - 2;
  return { image, x:(x - pad - anchor) / size, y:(y - pad - floor) / size, w:image.width / size, h:image.height / size };
}

export function makeCast(art) {
  const cache = new Map();
  return (name, i, facing = 1) => {
    const left = facing < 0 && name === 'agi' && Boolean(print[i]);
    const key = name+i+(left ? 'L' : '');
    if (!cache.has(key)) cache.set(key, cel(art[name],name,i,left));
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
