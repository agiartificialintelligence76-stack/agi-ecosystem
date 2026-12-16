// Each pose is cropped separately. The adjacent drawings share a few rows of pixels
// where an outstretched hand, boot or lock of hair crosses the atlas grid.
import { ANIMATION_META } from '../animation-meta.js';

const cells = {
  vlad: [[23,33,347,492],,,,,,[793,533,1087,968],[1146,656,1532,957]],
  agi: [[26,17,333,482],,,,,,[754,512,1058,962],[1058,528,1536,978]],
  agiLeft: [[30,48,344,489],,,,,,[736,528,1033,972],[1008,553,1524,987]],
  vladCombo: [
    [51,33,339,364],[405,28,769,364],[798,28,1202,363],[1207,28,1505,364],
    [47,375,359,696],[397,370,779,694],[784,376,1197,694],[1218,377,1499,697],
    [77,734,319,1005],[430,661,664,1003],[801,690,1139,1005],[1209,687,1476,1006],
  ],
  agiCombo: [
    [27,14,328,358],[379,11,756,359],[781,17,1170,359],[1220,11,1525,360],
    [24,365,366,694],[391,364,762,694],[804,364,1165,695],[1226,366,1512,697],
    [72,747,325,1011],[444,680,703,1015],[794,691,1156,1018],[1241,738,1478,1013],
  ],
  agiComboLeft: [
    [23,12,334,354],[411,10,772,358],[811,11,1171,354],[1214,11,1516,355],
    [15,359,348,691],[406,358,753,691],[782,357,1154,693],[1188,358,1517,692],
    [37,718,321,1011],[450,673,704,1015],[789,680,1127,1018],[1253,720,1495,1007],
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
  agiLeft: [[6,7,1016,623,1014,670,1036,685,1036,740,1005,775]],
  vladCombo: [[5,9,464,698,500,658,613,658,640,698],[6,10,850,696,871,687,953,687,1015,696],
    [7,11,1285,700,1318,682,1392,682,1416,696]],
  agiCombo: [[5,9,485,697,518,677,625,677,648,697],[6,10,858,698,889,688,958,688,990,698]],
  agiComboLeft: [[5,9,491,697,510,667,643,667,675,697],[6,10,898,695,947,676,1047,676,1084,695]],
  enforcerMotion: [[5,6,708,550,751,635]],
  enemies: [[6,7,961,727,994,754],[9,10,557,1040,610,1110],[10,11,948,1128,972,1165]],
  bosses: [[1,2,551,187,597,227],[2,3,984,306,971,336],[5,6,581,569,595,592],
    [9,10,501,913,539,953,549,985,602,1020],[10,11,967,1082,984,1098]],
};

export const sheets = Object.keys(cells);

function crop(c, name, index) {
  for (const [a,b,...line] of splits[name] || []) {
    if (index !== a && index !== b) continue;
    const vertical = b === a + 4;
    const side = index === a ? -10 : 1800;
    const [x,y] = line, [endX,endY] = line.slice(-2);
    c.beginPath();
    if (vertical) { c.moveTo(-10,side); c.lineTo(-10,y); }
    else { c.moveTo(side,-10); c.lineTo(x,-10); }
    for (let i = 0; i < line.length; i+=2) c.lineTo(line[i],line[i+1]);
    if (vertical) { c.lineTo(1800,endY); c.lineTo(1800,side); }
    else { c.lineTo(endX,1800); c.lineTo(side,1800); }
    c.closePath();
    c.clip();
  }
}

// Cache a single outlined cel per pose. Lighting it once here avoids live canvas
// filters or full-size pixel readbacks on every hit. Warm key light, cool fill.
function cel(source, name, index) {
  const [x,y,right,bottom,hip] = cells[name][index];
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
  const hero = name.startsWith('agi') || name.startsWith('vlad');
  const tint = name.startsWith('agi') ? '#e978ff' : '#40f5ff';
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
  const meta = ANIMATION_META[name], frame = meta?.frames[index];
  const size = meta?.sourceHeight || (name === 'bosses' ? [363,344,402] : [0,337,333])[index>>2];
  const anchor = frame ? (index % 4) * source.width / 4 + frame.anchorX : hip;
  const floor = frame ? Math.floor(index / 4) * source.height / meta.rows + frame.baseline : bottom - 2;
  return { image, x:(x - pad - anchor) / size, y:(y - pad - floor) / size, w:image.width / size, h:image.height / size };
}

export function makeCast(art) {
  const cache = new Map();
  return (name, i) => {
    const key = name+i;
    if (!cache.has(key)) cache.set(key, cel(art[name],name,i));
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
