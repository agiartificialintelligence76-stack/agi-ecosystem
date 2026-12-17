import { project } from './nova.js';
import { SIZE, x, y } from './rules.js';
import { crane, glint, glow, landscape, mix, poly } from './sky.js';
import { cast } from '../kit/cast.js';
import { backdrop } from '../kit/backdrop.js';
import { AmbientMotes, Flash, Callouts, drawGlow, drawStarburst, drawVignette } from '../kit/fx.js';

const paper = cast('starfold');
const village = backdrop('/images/games/scenes/starfold.webp');

const TAU = Math.PI * 2;
const clamp = t => Math.min(1, Math.max(t, 0));
const ease = t => .5 - .5 * Math.cos(Math.PI * clamp(t));
const STEP = 94;
const cx = i => 65 + STEP * x(i);
const cy = i => 65 + STEP * y(i);
const PAPER = '#fff4d5';
const colors = [
  ['#ffce43', '#fff597', '#ff992e', '#ed612c'],
  ['#50f0dc', '#b8fff0', '#18bdcb', '#167ab4'],
  ['#ff7790', '#ffd1b0', '#fa416b', '#b42063'],
  ['#c5a0ff', '#fbe2ff', '#996bff', '#6340c7'],
  ['#fff2be', '#ffffff', '#ffb662', '#e95e6d'],
];

function line(c, a, b, u, v, color, width = 1) {
  c.beginPath();
  c.moveTo(a, b);
  c.lineTo(u, v);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}

function ring(c, x, y, r, color, width) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}

function star(c, px, py, radius, kind, tilt = 0) {
  const [light, high, mid, dark] = colors[kind];
  const points = [5, 4, 6, 8, 12][kind];
  const inner = [.59, .47, .62, .67, .72][kind];
  c.save();
  c.translate(px, py);
  c.rotate(tilt);
  c.scale(radius, radius);
  const pos = i => {
    const a = Math.PI * i / points;
    const r = i % 2 ? inner : 1;
    return [r * Math.sin(a), -r * Math.cos(a)];
  };
  c.lineJoin = 'round';
  c.beginPath();
  for (let i = 0; i < 2 * points; i++) c.lineTo(...pos(i));
  c.closePath();
  c.save();
  c.translate(0, .1);
  c.strokeStyle = '#080d30';
  c.lineWidth = .19;
  c.stroke();
  c.restore();
  c.strokeStyle = high;
  c.lineWidth = .085;
  c.stroke();
  for (let i = 0; i < 2 * points; i++) {
    const fill = (i % 2 ? [high, light, mid, light] : [light, mid, dark, mid])[Math.floor(i * 2 / points)];
    poly(c, fill, 0, 0, ...pos(i), ...pos(i + 1));
  }
  // Little cut-paper faces. Point count and eyes distinguish even similar hues.
  c.lineWidth = .061;
  c.lineCap = 'round';
  c.strokeStyle = '#20173f';
  c.fillStyle = '#20173f';
  for (const dir of [-1, 1]) {
    const a = dir * .217;
    c.beginPath();
    if (kind === 2) {
      c.arc(a, .016, .083, Math.PI * 1.1, Math.PI * 1.9);
      c.stroke();
    } else {
      c.ellipse(a, -.02, .058, kind === 3 ? .072 : .118, 0, 0, TAU);
      c.fill();
    }
  }
  c.beginPath();
  c.arc(0, .092, .091, .16, Math.PI - .16);
  c.stroke();
  c.restore();
}

function chart(c, sky) {
  const ink = c.createLinearGradient(70, 0, 580, 620);
  const palette = [
    ['#342670','#162050','#0a4660'],
    ['#712964','#322158','#412457'],
    ['#11415e','#12214c','#12665f'],
    ['#81414f','#322451','#252659'],
  ][(sky - 1) % 4];
  ink.addColorStop(0,palette[0]);
  ink.addColorStop(.55,palette[1]);
  ink.addColorStop(1,palette[2]);
  c.fillStyle = ink;
  c.fillRect(0, 0, 600, 600);
  glow(c, 418, 122, 300, '#248aff26');
  glow(c, 0, 550, 370, '#cf85ff23');
  // Each paper sky contains a different gilded, folded constellation.
  const figures = [
    [[28,212],[115,140],[217,265],[425,66],[374,300],[561,236],[353,466],[257,405],[75,145]],
    [[53,84],[282,186],[543,84],[458,326],[508,436],[300,512],[92,436],[142,326],[53,84]],
    [[33,223],[171,283],[386,127],[558,217],[483,407],[251,464],[112,369],[33,416],[74,320]],
    [[46,59],[211,137],[300,279],[389,137],[554,59],[518,280],[394,328],[510,487],[363,516],[300,405],[237,516],[90,487],[206,328],[82,280]],
  ];
  const silhouette = figures[(sky-1)%figures.length];
  for (let i=0;i<silhouette.length;i++) {
    const a = silhouette[i], b = silhouette[(i+1)%silhouette.length];
    poly(c,i%2 ? '#ffa48532':'#83b6ff37',300,313,...a,...b);
    line(c,...a,...b,'#ffe0bb69',1.6);
    line(c,...a,300,313,'#fff3d532',1);
    glint(c,...a,6,'#ffdbb4b3');
  }
  for (let i=0;i<4;i++) {
    const x = i%2 ? 548 : 52, y = i<2 ? 56 : 544;
    ring(c,x,y,28,'#ffe0a477',1);
    ring(c,x,y,23,'#ffe0a433',2);
  }
  // Fine astronomical markings and a dotted lattice, behind the pieces.
  for (const r of [208, 274, 282]) ring(c, 300, 300, r, '#aec5ff28', 1.4);
  for (let i = 0; i < 120; i++) {
    const d = i % 5 ? 275 : 269;
    const a = i * TAU / 120;
    const u = Math.cos(a), v = Math.sin(a);
    line(c, 300 + d * u, 300 + d * v, 300 + 281 * u, 300 + 281 * v, '#d4dcff46', i % 5 ? 1.1 : 2);
  }
  for (let i = 0; i < 240; i++) {
    const x = 12 + i * 997 % 576, y = 12 + (i * i * 193 + 7 * i) % 576;
    glint(c, x, y, 1 + i % 3, '#b5d5ff42');
  }
  // Luminous textured washi paper fibers & gilded gold-leaf flecks
  c.save();
  for (let i = 0; i < 95; i++) {
    const fx = (i * 173 + 29) % 580 + 10;
    const fy = (i * 251 + 47) % 580 + 10;
    const ang = ((i * 37) % 100) * 0.062;
    const len = 8 + (i % 5) * 4;
    c.strokeStyle = i % 6 === 0 ? 'rgba(255, 214, 130, 0.18)' : 'rgba(255, 248, 232, 0.07)';
    c.lineWidth = i % 6 === 0 ? 1.1 : 0.8;
    c.beginPath();
    c.moveTo(fx, fy);
    c.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len);
    c.stroke();
  }
  const sheen = c.createLinearGradient(0, 0, 600, 600);
  sheen.addColorStop(0, 'rgba(255, 244, 213, 0.09)');
  sheen.addColorStop(0.38, 'rgba(255, 244, 213, 0)');
  sheen.addColorStop(0.65, 'rgba(255, 206, 130, 0.06)');
  sheen.addColorStop(1, 'rgba(10, 12, 42, 0.16)');
  c.fillStyle = sheen;
  c.fillRect(0, 0, 600, 600);
  c.restore();
  for (let i = 0; i < SIZE; i++) {
    const d = cx(i);
    line(c, 18, d, 582, d, '#a1cbff21', 1.25);
    line(c, d, 18, d, 582, '#a1cbff21', 1.25);
    for (let j = 0; j < SIZE; j++) glint(c, d, cx(j), 6, '#c4d7ff7a');
  }
  c.strokeStyle = '#fdd594a3';
  c.lineWidth = 1.8;
  c.strokeRect(10, 10, 580, 580);
  for (let i = 0; i < 4; i++) {
    c.translate(600, 0);
    c.rotate(Math.PI / 2);
    poly(c, '#ffce8b', 0, 0, 32, 0, 0, 32);
    line(c, 0, 42, 42, 0, '#ffce8b', 2);
    glint(c, 300, 10, 9);
  }
}

function wings(c,i,t,free) {
  const a = Math.sin(t*4.5);
  c.save();
  c.translate(cx(i),cy(i));
  ring(c,0,0,45,'#ffcc77',3);
  for (const side of [-1,1]) {
    c.save();
    c.scale(side,1);
    c.translate(29,-17);
    c.rotate(-.09*a);
    poly(c, free ? '#cefff9':'#fff9da',0,0,25,-28,19,-10,29,-16,18,7,5,15);
    poly(c, '#ffae77',5,15,25,-28,0,0);
    poly(c, PAPER,7,9,19,-10,25,-28,2,0);
    line(c,2,0,25,-28,'#fff8ef',2);
    glint(c,22,-32,6+a,PAPER);
    c.restore();
  }
  c.restore();
}

function aurora(c,w,h,t) {
  c.save();
  c.globalCompositeOperation = 'screen';
  for (let j=0;j<3;j++) {
    const color = ['#3ccbdc','#9164ef','#ffaeb3'][j];
    const wash = c.createLinearGradient(0,0,0,h*.5);
    wash.addColorStop(0,color+'00');
    wash.addColorStop(.52,color+'3b');
    wash.addColorStop(1,color+'00');
    c.fillStyle = wash;
    c.beginPath();
    c.moveTo(0,0);
    for (let i=0;i<=40;i++) {
      const y = h*(.26+.16*Math.sin(i*.19+t*.42+j*.9)+.038*Math.cos(i*.63+t*.5+j));
      c.lineTo(i*w/40,y);
    }
    c.lineTo(w,0);
    c.fill();
  }
  c.restore();
}

// Register the three poses at the eye, keeping the head steady throughout
// the wingbeat. The outstretched wings need more space than the upstroke.
const flight = [
  { frame: 0, dx: -.02, dy: -.186, span: .81 },
  { frame: 1, dx: .006, dy: -.021, span: 1 },
  { frame: 2, dx: -.038, dy: .084, span: .875 },
];
const wingbeat = [0, 0, 1, 2, 2, 1];
function paperCrane(c, x, y, size, t) {
  const pose = flight[wingbeat[Math.floor(t * 6) % wingbeat.length]];
  const wave = Math.sin(t * TAU);
  c.save();
  c.translate(x, y + size * .022 * wave);
  c.rotate(.034 * wave);
  const drawn = paper.draw(c, pose.frame, pose.dx * size, pose.dy * size, size * pose.span);
  c.restore();
  if (drawn) {
    for (let i = 0; i < 10; i++) {
      const p = (t * .57 + i / 10) % 1;
      const u = x - size * (.19 + .46 * p);
      const v = y + size * (.045 + .06 * Math.sin(p * 5 + t) + .06 * p);
      glint(c, u, v, size * .013 * (1 - p), PAPER);
    }
  }
  return drawn;
}

export function createRenderer(canvas) {
  const c = canvas.getContext('2d', { alpha: false });
  const scene = document.createElement('canvas');
  const sheet = document.createElement('canvas');
  const sprites = colors.map((_, i) => {
    const s = document.createElement('canvas');
    s.width = s.height = 240;
    const ctx = s.getContext('2d');
    glow(ctx, 120, 120, 120, colors[i][0] + '65');
    star(ctx, 120, 120, 77, i);
    return s;
  });
  let w, h, dpr, mobile, box, title, sheetSky;
  const starMotes = new AmbientMotes(34, { style: 'dust', colors: ['#fff4d5', '#ffc933', '#7efffa', '#e4d9ff'], seed: 9103 });
  const clearFlash = new Flash();
  const callouts = new Callouts();
  let lastT = 0;

  function layout(isTitle, rect) {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    const scale = Math.min(devicePixelRatio || 1, 2, 3200 / Math.max(1, width));
    box = rect;
    if (width === w && height === h && scale === dpr && title === isTitle) return;
    w = width;
    h = height;
    dpr = scale;
    title = isTitle;
    mobile = w <= 720 && w < h;
    scene.width = canvas.width = Math.round(w * dpr);
    scene.height = canvas.height = Math.round(h * dpr);
    const bg = scene.getContext('2d');
    bg.scale(dpr, dpr);
    landscape(bg, w, h, title, mobile);
    sheet.width = sheet.height = Math.min(1500, Math.ceil(Math.min(w, h) * dpr));
    sheetSky = null;
  }

  function at(p, board) {
    const target = local(p);
    let best = -1, nearest = 53;
    for (let i = 0; i < board.length; i++) {
      if (board[i] == null) continue;
      const dist = Math.hypot(cx(i) - target.x, cy(i) - target.y);
      if (dist < nearest) { nearest = dist; best = i; }
    }
    return best;
  }

  function local(p) {
    return { x: (p.x - box.left) * 600 / box.width, y: (p.y - box.top) * 600 / box.width };
  }

  let growing;
  function piece(kind, x, y, r) {
    if (!growing || !paper.draw(c, kind + 3, x, y, Math.min(90, 1.42 * r))) {
      c.drawImage(sprites[kind], x - r, y - r, 2 * r, 2 * r);
    }
  }
  function pieces(board, t, focus, cursor, hits, lift, size) {
    for (let i = 0; i < board.length; i++) {
      const kind = board[i];
      if (kind === null) continue;
      const highlight = focus >= 0 && board[focus] === kind;
      const pair = hits?.some(p => p.includes(i));
      const x = cx(i), y = cy(i);
      c.save();
      if (focus >= 0 && !highlight && !pair) c.globalAlpha *= .54;
      if (highlight || pair) {
        ring(c, x, y, 43, colors[kind][0], 2.7);
        if (pair) ring(c, x, y, 47, '#fff3d96b', 2);
      }
      if (cursor === i) {
        c.globalAlpha = 1;
        c.strokeStyle = PAPER;
        c.lineWidth = 3;
        c.strokeRect(x - 44, y - 44, 88, 88);
      }
      c.translate(x, y + Math.sin(t * 2 + i * 3) * 1.4);
      c.rotate(.07 * Math.sin(i * 15 + t * 1.4));
      const r = (i === focus ? 66 : pair ? 63 : 58) * size * (pair ? lift : 1) * (growing ? .87+kind*.09 : 1);
      piece(kind, 0, 0, r);
      c.restore();
    }
  }

  function draw({ t, run, board, focus, cursor, target, drag, hits, turn, elapsed, reduced, entering }) {
    if (!w || !h) return;
    c.setTransform(1, 0, 0, 1, 0, 0);
    // The portrait crop follows the lanterns to the pagoda.
    if (village.draw(c, 0, 0, canvas.width, canvas.height, mobile ? .04 : .5)) {
      c.fillStyle = title ? '#060a2a44' : '#060a2a24';
      c.fillRect(0, 0, canvas.width, canvas.height);
    } else c.drawImage(scene, 0, 0);
    c.scale(dpr, dpr);
    if (reduced) t = 0;
    const mdt = Math.min(0.05, Math.max(0, t - lastT));
    lastT = t;
    starMotes.update(mdt, (run?.solarStreak || 0) >= 2 ? 1.7 : 1);
    clearFlash.update(mdt);
    callouts.update(mdt);
    drawVignette(c, w, h, '#050820', title ? 0.36 : 0.44);
    starMotes.draw(c, w, h, 0.65);
    if (title) {
      const size = mobile ? Math.min(.78 * w, .315 * h) : Math.min(.46 * w, .72 * h);
      const x = w * (mobile ? .5 : .737), y = h * (mobile ? .218 : .452);
      if (!paperCrane(c, x, y + size * .07, size, t)) crane(c, x, y, size, t, star);
      return;
    }
    if (!box?.width || !board) return;
    aurora(c,w,h,t);
    if (run.nova && box.left > 120) {
      const width = Math.min(box.left * .76, 220);
      const progress = turn ? clamp(elapsed / .46) : 0;
      const lift = reduced ? 0 : Math.sin(progress * Math.PI) * width * .28;
      paperCrane(c, box.left * .5, h * .46 - lift, width, t);
    } else if (run.nova && mobile && box.top > 205) {
      const room = box.top - 125;
      paperCrane(c, w * .64, 67 + room * .54, Math.min(w * .44, room * 1.08), t);
    }
    const sky = turn?.sky ?? run.sky;
    if (sheetSky !== sky) {
      const map = sheet.getContext('2d');
      map.setTransform(sheet.width/600,0,0,sheet.height/600,0,0);
      chart(map,sky);
      sheetSky = sky;
    }
    c.translate(box.left, box.top);
    c.scale(box.width / 600, box.width / 600);
    c.fillStyle = '#080b2f91';
    c.fillRect(-4, 3, 608, 609);
    c.fillStyle = (run.echo || run.armed) ? '#7efffa' : '#f4c992';
    c.fillRect(-3, -3, 606, 606);
    c.drawImage(sheet, 0, 0, 600, 600);
    growing=run.nova;
    if (growing) {
      const nest=turn?.nest ?? run.nest;
      c.save();
      c.translate(cx(nest),cy(nest));
      const flare=turn?.clear ? Math.max(0,Math.sin((elapsed-.2)*4.3)) : 0;
      const sun=c.createRadialGradient(0,0,4,0,0,120+flare*190);
      sun.addColorStop(0,'#ffce56c9'); sun.addColorStop(1,'#ff883000');
      c.fillStyle=sun;
      c.fillRect(-320,-320,640,640);
      ring(c,0,0,47,'#ffc76e',3);
      ring(c,0,0,51,'#fff8db',1);
      for(let i=0;i<16;i++) {
        const a=i*TAU/16+t*.29;
        const r=54+flare*68;
        glint(c,r*Math.cos(a),r*Math.sin(a),i%4?4:9,PAPER);
      }
      poly(c,'#61312f',-25,-38,-30,-64,-11,-55,0,-73,11,-55,30,-64,25,-38);
      poly(c,'#ffcc51',-21,-41,-25,-58,-10,-50,0,-67,10,-50,25,-58,21,-41);
      line(c,-20,-45,20,-45,'#fff0ae',4);
      c.restore();
      if (!turn && focus>=0 && target>=0) {
        const p=project(board,nest,focus,target);
        if (!p) ring(c,cx(target),cy(target),45,'#ff6a6b',6);
        else for (const [a,b] of p.drift) {
          c.save();
          c.setLineDash([4,8]);
          line(c,cx(a),cy(a),cx(b),cy(b),'#ffcfae',3);
          ring(c,cx(b),cy(b),38,'#ffe8ac',3);
          c.globalAlpha=.45;
          piece(board[a], cx(b), cy(b), 49);
          c.restore();
        }
      }
    }
    const wing = turn?.wing ?? run.wing;
    if (wing >= 0 && (!turn || elapsed < .19)) wings(c,wing,t,run.armed||run.echo);
    if (!turn && run.echo) {
      c.save();
      c.setLineDash([14,8]);
      c.lineDashOffset = -t*35;
      c.lineWidth = 4;
      c.strokeStyle = '#84ffef';
      c.strokeRect(6,6,588,588);
      c.restore();
    }
    const size = reduced ? 1 : .55 + .45 * ease(entering / .24);
    const folding = turn && !reduced && elapsed < .46;
    if (turn) {
      focus = turn.a;
      target = turn.b;
      hits = turn.pairs;
    }
    const overlay = () => {
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      clearFlash.draw(c, w, h);
      callouts.draw(c, w, h);
    };
    if (focus < 0 || (target < 0 && !drag)) {
      pieces(board, t, focus, cursor, hits, 1, size);
      overlay();
      return;
    }
    const a = cx(focus), b = cy(focus);
    const end = target >= 0 ? { x: cx(target), y: cy(target) } : drag;
    const dx = end.x - a, dy = end.y - b;
    const distance = Math.hypot(dx, dy);
    if (distance < 5) {
      pieces(board, t, focus, cursor, null, 1, size);
      overlay();
      return;
    }
    const u = dx / distance, v = dy / distance;
    const ox = (a + end.x) / 2, oy = (b + end.y) / 2;
    const pulse = folding ? Math.sin(Math.PI * elapsed / .46) : 0;
    const axis = (d, l) => [ox + u * d - v * l, oy + v * d + u * l];
    function half(dir) {
      c.beginPath();
      c.moveTo(...axis(0, -1200));
      c.lineTo(...axis(dir * 1200, -1200));
      c.lineTo(...axis(dir * 1200, 1200));
      c.lineTo(...axis(0, 1200));
      c.clip();
    }
    c.save();
    c.beginPath();
    c.rect(0, 0, 600, 600);
    c.clip();
    if (!turn || folding) {
      c.save();
      half(-1);
      c.fillStyle = folding ? '#090f2b99' : '#a2c8ff2a';
      c.fillRect(0, 0, 600, 600);
      c.restore();
      // Dramatic 3D-feel fold shadow cast onto the flat half near the crease
      if (folding) {
        c.save();
        half(1);
        const sDepth = 95 * Math.sin(Math.PI * pulse);
        if (sDepth > 2) {
          const sg = c.createLinearGradient(ox, oy, ox + u * sDepth, oy + v * sDepth);
          sg.addColorStop(0, `rgba(6, 7, 28, ${0.65 * Math.sin(Math.PI * pulse)})`);
          sg.addColorStop(1, 'rgba(6, 7, 28, 0)');
          c.fillStyle = sg;
          c.fillRect(0, 0, 600, 600);
        }
        c.restore();
      }
      const guides = hits.length ? hits : [[focus, -1]];
      for (const [i, j] of guides) {
        const color = colors[(turn?.board ?? board)[i]][0];
        const ex = j < 0 ? end.x : cx(j), ey = j < 0 ? end.y : cy(j);
        line(c, cx(i), cy(i), ex, ey, color + '38', 15);
        line(c, cx(i), cy(i), ex, ey, color, 4);
        const f = reduced ? .5 : t * 1.35 % 1;
        glint(c, mix(cx(i), ex, f), mix(cy(i), ey, f), 12, PAPER);
      }
      // Constellation Resonance: luminous golden starlight lines connecting folded stars when 2+ pairs fuse
      if (hits.length >= 2) {
        c.save();
        c.globalCompositeOperation = 'lighter';
        for (let k = 0; k < hits.length; k++) {
          const [, j0] = hits[k];
          const [, j1] = hits[(k + 1) % hits.length];
          if (hits.length === 2 && k === 1) break;
          line(c, cx(j0), cy(j0), cx(j1), cy(j1), 'rgba(255, 201, 51, 0.35)', 12);
          line(c, cx(j0), cy(j0), cx(j1), cy(j1), '#ffe699', 3);
        }
        c.restore();
      }
      // Metallic gold-leaf crease preview line & shimmering golden dust sparkles along the crease
      c.save();
      c.globalCompositeOperation = 'lighter';
      line(c, ...axis(0, -1100), ...axis(0, 1100), 'rgba(255, 206, 98, 0.32)', 11);
      c.setLineDash([16, 8]);
      c.lineDashOffset = reduced ? 0 : -t * 32;
      line(c, ...axis(0, -1100), ...axis(0, 1100), '#ffd76b', 4);
      c.setLineDash([6, 18]);
      line(c, ...axis(0, -1100), ...axis(0, 1100), '#fffaf0', 1.8);
      c.setLineDash([]);
      if (!reduced) {
        for (let s = -4; s <= 4; s++) {
          const dPos = s * 64 + ((t * 42 + s * 19) % 64) - 32;
          const [gx, gy] = axis(Math.sin(t * 5 + s) * 3, dPos);
          if (gx >= 0 && gx <= 600 && gy >= 0 && gy <= 600) {
            glint(c, gx, gy, 5 + 3.5 * Math.sin(t * 7 + s * 2), s % 2 ? '#ffd76b' : PAPER);
          }
        }
      }
      c.restore();
    }
    if (!turn) {
      pieces(board, t, focus, cursor, hits, 1, size);
      if (target < 0) ring(c, end.x, end.y, 30, PAPER, 3);
    } else if (folding) {
      // Project the leaf onto the chart as it hinges from 0 to 180 degrees
      // and back. Clip in sheet space so unrelated stars unfold in place.
      const k = Math.cos(Math.PI * pulse);
      c.save();
      half(1);
      pieces(elapsed < .23 ? turn.board : board, t, -1, -1, hits, k < -.9 ? .7 : 1, 1);
      c.restore();
      c.save();
      if (Math.abs(k) > .001) {
        c.translate(ox, oy);
        c.transform(1 + (k - 1) * u * u, (k - 1) * u * v, (k - 1) * u * v, 1 + (k - 1) * v * v, 0, 0);
        c.translate(-ox, -oy);
        half(-1);
        c.globalAlpha = k < 0 ? .63 : 1;
        c.drawImage(sheet, 0, 0, 600, 600);
        c.fillStyle = k < 0 ? '#9aabff70' : '#fff3be28';
        c.fillRect(0, 0, 600, 600);
        c.globalAlpha = 1;
        pieces(elapsed < .23 ? turn.board : board, t, -1, -1, null, 1, 1);
      }
      c.restore();
    } else {
      pieces(board, t, -1, -1, null, 1, 1);
    }
    c.restore();
    if (turn && elapsed > .19 && !reduced) {
      const p = clamp((elapsed - .19) / .49);
      // Golden Constellation Resonance burst lines connecting fused stars
      if (hits.length >= 2) {
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = (1 - p) * 0.9;
        for (let k = 0; k < hits.length; k++) {
          const [, j0] = hits[k];
          const [, j1] = hits[(k + 1) % hits.length];
          if (hits.length === 2 && k === 1) break;
          line(c, cx(j0), cy(j0), cx(j1), cy(j1), '#ffc933', 10 * (1 - p * 0.6));
          line(c, cx(j0), cy(j0), cx(j1), cy(j1), '#fffaf0', 3 * (1 - p * 0.5));
        }
        c.restore();
      }
      // Breathtaking golden supernova shockwave on level clear!
      if (turn.clear) {
        const sp = clamp((elapsed - 0.19) / 0.72);
        const sx = growing && turn.nest >= 0 ? cx(turn.nest) : 300;
        const sy = growing && turn.nest >= 0 ? cy(turn.nest) : 300;
        c.save();
        c.globalAlpha = (1 - sp) * 0.9;
        drawGlow(c, sx, sy, 80 + sp * 340, '#ffc933', (1 - sp) * 0.7);
        drawStarburst(c, sx, sy, 36 + sp * 210, 14, '#ffd76b', '#170a36', sp * 0.8);
        ring(c, sx, sy, 30 + sp * 320, '#fff4d5', 8 * (1 - sp));
        ring(c, sx, sy, 16 + sp * 240, '#ffc933', 5 * (1 - sp));
        c.restore();
      }
      if (turn.clear && growing && elapsed > .44) {
        // Once the paper lies flat the new sun takes wing from the crown.
        const u = clamp((elapsed - .44) / .5);
        c.save();
        c.globalAlpha = Math.min(1, u * 6) * (1 - u ** 4);
        paper.draw(c, 8, cx(turn.nest), cy(turn.nest) - 128 * ease(u), 92 + Math.sin(u * Math.PI) * 92);
        c.restore();
      }
      if (turn.rescued) {
        const to = hits.find(([i]) => i===wing)[1];
        c.save();
        c.globalAlpha = 1-p**4;
        crane(c,mix(cx(to),515,p),mix(cy(to),-10,p)-Math.sin(p*Math.PI)*70,96+88*Math.sin(p*Math.PI),t*3,star);
        c.restore();
      }
      for (const [i, j] of hits) {
        const shade = colors[turn.board[i]][0];
        c.globalAlpha = 1 - p;
        ring(c, cx(j), cy(j), 23 + 62 * p, shade, 6 * (1 - p));
        for (let n = 0; n < 12; n++) {
          const ang = n * TAU / 12 + i;
          const r = 12 + (n % 2 ? 98 : 63) * (1 - (1 - p) ** 3);
          glint(c, cx(j) + Math.cos(ang) * r, cy(j) + Math.sin(ang) * r + p * p * 18,
            (1 - p) * 14, n % 2 ? PAPER : shade);
        }
      }
      c.globalAlpha = 1;
    }
    overlay();
  }
  return {
    at, local, draw, layout,
    flash: (color = '#ffc933', alpha = 0.36, dur = 0.24) => clearFlash.trigger(color, alpha, dur),
    callout: (text, opts) => callouts.show(text, opts),
    clearFx: () => { clearFlash.clear(); callouts.clear(); },
  };
}
