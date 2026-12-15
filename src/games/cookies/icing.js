// New target mouths and one checked three-pixel icing stroke for each recipe.
// Freehand icing is a solid spring with the same radius as the stroke.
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

function zig(g,x,y,x1,y1,ink,w) {
  g.strokeStyle = ink; g.lineWidth = w;
  g.beginPath(); g.moveTo(x,y); g.lineTo(x1,y1); g.stroke();
}

function pipe(g,[x,y,u,v],ghost,t) {
  g.save(); g.translate(x,y); g.rotate(Math.atan2(v-y,u-x));
  g.lineCap = 'round';
  const n = Math.hypot(u-x,v-y);
  if (ghost) {
    g.setLineDash([10,14]); g.lineDashOffset = -t*19;
    zig(g,0,0,n,0,'#621947bb',9); zig(g,0,0,n,0,'#ff85b7',5);
    for (const a of [0,n]) {
      g.beginPath(); g.arc(a,0,18,0,Math.PI*2); g.strokeStyle = '#942662'; g.stroke();
    }
  } else {
    zig(g,0,3,n,3,'#4a2148',26); zig(g,0,0,n,0,'#ff548c',21);
    for (let j=0;j<n+8;j+=15) {
      const z = Math.min(n,j);
      zig(g,z-3,-5,z+3,5,'#ffe8df',9);
    }
    zig(g,0,-7,n,-7,'#ffffffb6',4);
  }
  g.restore();
}

export function glaze(g,world,draft,guide,t) {
  const ice = world.icing;
  if (!ice) return;
  const r = ice.rail;
  if (!r && !ice.bites && guide) pipe(g,world.L.frost,true,t);
  if (r) pipe(g,[r.ax,r.ay,r.bx,r.by],false,t);
  if (draft) pipe(g,draft,false,t);
  g.save();
  g.translate(300,857);
  g.fillStyle = '#3b1d44'; g.beginPath(); g.roundRect(-118,-20,236,42,21); g.fill();
  g.font = '900 19px system-ui'; g.textAlign = 'center'; g.fillStyle = '#fff4cc';
  g.fillText(ice.bites ? 'GLAZED' : r ? 'CUT NOW' : 'DRAW ICING',35,7);
  g.lineCap = 'round';
  for (let i=0;i<2;i++) {
    const x = -90+i*31;
    g.fillStyle = i >= ice.bites ? '#ff4691' : '#773b52';
    g.beginPath(); g.arc(x,0,11,0,Math.PI*2); g.fill();
    if (i>=ice.bites) zig(g,x-3,-3,x+3,3,'#ffefd6',5);
  }
  g.restore();
}
