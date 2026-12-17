// New target mouths and one checked three-pixel icing stroke for each recipe.
// Freehand icing is a solid spring piped as glossy pastel cream dotted with sprinkles.
// Chaining 2+ icing/bank bounces triggers Trick-Shot Multiplier & Sugar Rush Patisserie Fever.
import { drawGlow, gradeOf, rgba } from '../kit/fx.js';

const recipes = [
  [[489,452],[202,654,378,705]],
  [[436,408],[27,555,194,632]],
  [[230,559],[30,772,127,799]],
  [[514,685],[409,458,588,498]],
  [[513,797],[395,551,562,628]],
  [[237,456],[307,703,483,649]],
  [[397,600],[97,233,11,395]],
  [[461,297],[195,526,379,543]],
  [[315,437],[589,586,459,456]],
  [[422,603],[239,585,82,681]],
  [[144,405],[397,144,240,49]],
  [[517,420],[229,541,364,666]],
  [[119,453],[420,393,367,217]],
  [[378,346],[253,698,435,667]],
  [[465,201],[278,441,460,463]],
  [[514,184],[301,421,485,439]],
  [[509,543],[103,555,210,705]],
  [[516,745],[571,97,471,96]],
  [[240,572],[290,811,473,796]],
  [[516,206],[320,40,213,189]],
  [[85,636],[388,823,550,736]],
  [[493,415],[202,644,378,695]],
  [[254,419],[351,698,529,655]],
  [[319,430],[472,685,568,655]],
  [[312,508],[392,786,568,735]],
  [[333,435],[404,698,581,646]],
  [[287,380],[389,635,567,585]],
  [[491,490],[189,661,362,723]],
  [[405,470],[497,50,313,50]],
  [[116,466],[411,783,579,707]],
];

const SPRINKLE_COLORS = ['#ff5ca8', '#ffc933', '#3ff0c3', '#7dd8ff', '#c59bff', '#fff9e6'];

export function frosted(d) {
  if (d.frost) return d;
  const [cat, frost] = recipes[d.index];
  return { ...d, cat, frost, sol: [[0,'pipe', ...frost], ...d.sol] };
}

export function pastryLine(a, b, target = null) {
  const u = p => [Math.max(1, Math.min(599, p.x)), Math.max(1, Math.min(899, p.y))];
  const [x,y] = u(a), [i,j] = u(b);
  const f = Math.min(1, 240 / (Math.hypot(i-x, j-y) || 1));
  if (target && Math.hypot(i-x,j-y) > 28) {
    const [ax,ay,bx,by] = target;
    if (Math.min(Math.hypot(x-ax,y-ay,i-bx,j-by), Math.hypot(x-bx,y-by,i-ax,j-ay)) < 108) return target;
  }
  return [x,y,x+f*(i-x),y+f*(j-y)];
}

export function trickScore(e, fever = false) {
  const pixels = e?.pixels ?? 0;
  const mult = Math.max(1, Math.min(4, e?.trickMult || 1));
  const starMult = (e?.starCookie || fever) ? 2 : 1;
  const base = 300 + pixels * 250 + (e?.bounces || 0) * 120;
  return base * mult * starMult;
}

export function patisserieRank(score) {
  return gradeOf(score, [700, 1250, 2200, 3600]);
}

function zig(g,x,y,x1,y1,ink,w) {
  g.strokeStyle = ink; g.lineWidth = w;
  g.beginPath(); g.moveTo(x,y); g.lineTo(x1,y1); g.stroke();
}

function pipe(g,[x,y,u,v],ghost,t,hot=false) {
  g.save(); g.translate(x,y); g.rotate(Math.atan2(v-y,u-x));
  g.lineCap = 'round';
  const n = Math.hypot(u-x,v-y);
  if (ghost) {
    g.setLineDash([10,14]); g.lineDashOffset = -t*19;
    zig(g,0,0,n,0,'#621947bb',10); zig(g,0,0,n,0,'#ff9ec8',5);
    for (const a of [0,n]) {
      g.beginPath(); g.arc(a,0,18,0,Math.PI*2); g.strokeStyle = '#942662'; g.stroke();
    }
  } else {
    // Warm caramel-berry glow under the piped icing during Fever / Trick chain
    if (hot) {
      drawGlow(g, n * .5, 0, Math.min(120, n * .65 + 24), '#ffc933', .38);
    }
    // Cocoa-plum drop shadow & base outline
    zig(g, 0, 5, n, 5, 'rgba(42, 16, 48, 0.38)', 28);
    zig(g, 0, 0, n, 0, '#4a2148', 27);
    // Luscious pastel strawberry-vanilla piped cream core
    const grad = g.createLinearGradient(0, -13, 0, 13);
    grad.addColorStop(0, hot ? '#fff7d4' : '#fff5f8');
    grad.addColorStop(.45, hot ? '#ffd46b' : '#ff9bc6');
    grad.addColorStop(1, hot ? '#f59842' : '#f05793');
    zig(g, 0, 0, n, 0, grad, 22);
    // Sculpted scalloped buttercream piping dollops along the ribbon
    const step = 16;
    const count = Math.max(1, Math.floor(n / step));
    for (let i = 0; i <= count; i++) {
      const z = (i / count) * n;
      g.fillStyle = hot ? '#fff3c4' : '#ffeef5';
      g.beginPath();
      g.ellipse(z, -1, 10, 8.5, .28, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = hot ? '#e68c3266' : '#e04f8a55';
      g.lineWidth = 1.6;
      g.stroke();
      // Fluted pastry-tip crease
      g.strokeStyle = 'rgba(255,255,255,0.85)';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(z - 2, -3, 4.5, Math.PI * 1.1, Math.PI * 1.75);
      g.stroke();
    }
    // Glossy specular glaze highlight ribbon across the top ridge
    zig(g, 2, -6.5, Math.max(2, n - 2), -6.5, 'rgba(255,255,255,0.78)', 3.6);
    // Colorful candy sprinkles dotted deterministically along the piped ribbon
    for (let i = 0; i <= count * 2; i++) {
      const z = Math.min(n - 4, Math.max(4, (i / Math.max(1, count * 2)) * n));
      const sy = ((i * 37) % 11) - 5;
      const rot = ((i * 53) % 12) * .26;
      const col = SPRINKLE_COLORS[i % SPRINKLE_COLORS.length];
      g.save();
      g.translate(z, sy);
      g.rotate(rot);
      g.fillStyle = col;
      g.strokeStyle = 'rgba(42, 16, 48, 0.5)';
      g.lineWidth = 1;
      g.beginPath();
      g.roundRect(-4.2, -1.7, 8.4, 3.4, 1.7);
      g.fill();
      g.stroke();
      g.restore();
    }
    if (hot) {
      // Sparkling gold sugar-pearl dragees along the ends
      for (const a of [0, n]) {
        g.fillStyle = '#fff9d6';
        g.beginPath(); g.arc(a, 0, 5, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#c97f18'; g.lineWidth = 1.5; g.stroke();
      }
    }
  }
  g.restore();
}

export function glaze(g,world,draft,guide,t,fever=false) {
  const ice = world.icing;
  if (!ice) return;
  const r = ice.rail;
  const hot = fever || world.starCookie || world.trickMult >= 2;
  if (!r && !ice.bites && guide) pipe(g,world.L.frost,true,t,false);
  if (r) pipe(g,[r.ax,r.ay,r.bx,r.by],false,t,hot);
  if (draft) pipe(g,draft,false,t,hot);
  g.save();
  g.translate(300,857);
  g.fillStyle = hot ? '#4d2048f2' : '#3b1d44ee';
  g.beginPath(); g.roundRect(-132,-21,264,44,22); g.fill();
  g.strokeStyle = hot ? '#ffc933' : '#f7c58c';
  g.lineWidth = 2.4;
  g.stroke();
  g.font = '900 18px system-ui'; g.textAlign = 'center'; g.fillStyle = hot ? '#ffe785' : '#fff4cc';
  const label = world.trickMult >= 2 ? `TRICK ×${world.trickMult}` : ice.bites ? 'GLAZED' : r ? 'CUT NOW' : 'PIPE ICING';
  g.fillText(label, 34, 7);
  g.lineCap = 'round';
  for (let i=0;i<2;i++) {
    const x = -98+i*32;
    g.fillStyle = i >= ice.bites ? (hot ? '#ffc933' : '#ff4691') : '#773b52';
    g.beginPath(); g.arc(x,0,11.5,0,Math.PI*2); g.fill();
    g.strokeStyle = '#fff4cc99'; g.lineWidth = 1.5; g.stroke();
    if (i>=ice.bites) zig(g,x-3,-3,x+3,3,'#ffefd6',4.5);
  }
  g.restore();
}
