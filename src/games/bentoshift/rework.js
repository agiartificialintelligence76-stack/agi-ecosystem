// Each diner requests a complete lunch. Deal by cutting an already packed
// bento, retaining one flavour mark per serving as a clue.
import { roll, box, disc, line, path, text, sky, star, clamp } from '../kit/ink.js';

export const info = {
  title: 'Picnic Club', genre: 'Packing puzzle', line: 'Turn sushi and pack perfect picnic boxes', tags: ['puzzle', 'chill'],
  goal: 'Finish two picnic boxes without a hint', hint: 'Tap a dish to turn it. Drag to pack.',
  steps: [['Pack a picnic', 'Place every serving in the lacquer box. Match the coloured dots to their dish.'],
    ['Turn and move', 'Tap a spare dish to select or turn it. Tap the board to place its top left corner. Tap a packed dish to take it back.'],
    ['Six guests', 'Finish six boxes. Fewer takebacks earn a bigger tip. Chef will set a piece for you but clears any pieces blocking it.']],
  keys: [['1 – 6', 'Select dish'], ['Arrows', 'Move'], ['R', 'Rotate'], ['Space', 'Place or lift'], ['Enter', 'Place only'], ['H', 'Chef help']],
  touch: [['Drag', 'Pack a dish'], ['Tap', 'Select, rotate, place or lift']],
  accent: '#ffde86', bg: '#401b25',
  win: 'your picnic made six people miss their train.', lose: 'a tiny snack break. very reasonable.',
};
const foods = ['#ff8254','#fffada','#ffc440','#a6e67d','#ff9eb3','#7edce4'];
const soy = '#421b26', cream = '#fff5d9';
const order = ['Miso','Mochi','Daikon','Tofu','Nori','Sesame'];
const grid = 64, ox = 72, oy = 104;
function normalize(points) {
  const mx = Math.min(...points.map(p => p[0])), my = Math.min(...points.map(p => p[1]));
  return points.map(([x,y]) => [x-mx,y-my]);
}
const rotate = a => normalize(a.map(([x,y]) => [-y,x]));
function deal(s) {
  const n = s.round < 2 ? 6 : 5;
  // Connected territories expand one square at a time, then merge small ones.
  let cuts = Array.from({length:16}, (_,i) => [[i%4, i>>2]]);
  while (cuts.length > n) {
    const pairs = [];
    for (let i = 0; i < cuts.length; i++) for (let j = i+1; j < cuts.length; j++) {
      if (cuts[i].length + cuts[j].length > 5) continue;
      if (cuts[i].some(([x,y]) => cuts[j].some(([u,v]) => Math.abs(x-u)+Math.abs(y-v) === 1))) pairs.push([i,j]);
    }
    if (!pairs.length) {
      // A pair of long servings can fence off several single squares.
      // Recut this box along a snake so it still fits the six tray slots.
      const cells=Array.from({length:16},(_,i)=>[(i&4)?3-i%4:i%4,i>>2]);
      cuts=Array.from({length:n},(_,i)=>cells.splice(0,Math.ceil(cells.length/(n-i))));
      break;
    }
    const [a,b] = pairs[Math.floor(roll(s) * pairs.length)];
    cuts[a].push(...cuts.splice(b,1)[0]);
  }
  s.pieces = cuts.map((cut, i) => {
    const x = Math.min(...cut.map(p => p[0])), y = Math.min(...cut.map(p => p[1]));
    let cells = normalize(cut);
    for (let j = Math.floor(roll(s) * (s.round === 1 ? 1 : 4)); j > 0; j--) cells = rotate(cells);
    return { i, cells, cut, x, y, mark: cut[Math.floor(roll(s)*cut.length)], placed: false };
  });
  s.sel = 0; s.cx = s.cy = 0; s.undo = 0; s.aided = false; s.drag = null;
}
export function create(seed) {
  const s = { seed, round: 1, score: 0, t: 0, perfect: 0, solo: 0, served: 0 };
  deal(s); return s;
}
const tiles = (p,x,y) => p.cells.map(([u,v]) => [u+x,v+y]);
const at = (a,x,y) => a.some(([u,v]) => x===u && y===v);
const packed = (s,x,y) => s.pieces.find(p => p.placed && at(tiles(p,p.x,p.y),x,y));
function fits(s,p,x,y) {
  const cells = tiles(p,x,y);
  return cells.every(([u,v]) => u>=0 && u<4 && v>=0 && v<4 && !packed(s,u,v)) &&
    at(cells,...p.mark) && !s.pieces.some(q=>q!==p && at(cells,...q.mark));
}
function select(s,i) {
  const p = s.pieces[i];
  if (!p || p.placed) return;
  if (s.sel === i) p.cells = rotate(p.cells);
  s.sel = i; s.sound = 'tick';
}
function place(s,x,y,canLift=true) {
  const p = s.pieces[s.sel], q = packed(s,x,y);
  if (canLift && q) {
    q.placed = false; s.sel = q.i; s.sound = 'pop'; s.undo++; return;
  }
  if (!p || p.placed || !fits(s,p,x,y)) {
    s.sound = 'error'; s.flash = s.t+.35; s.hint = 'Cover the matching dot with this dish'; return;
  }
  p.x=x; p.y=y; p.placed = true;
  s.sound = 'merge'; s.hint = info.hint;
  s.sel = s.pieces.findIndex(q=>!q.placed);
  if (s.sel !== -1) return;
  s.served++; s.sound='clear'; s.finish=s.t+1.1;
  s.score += 400 + Math.max(0, 240-s.undo*40) + (s.aided ? 0 : 200);
  if (!s.aided) s.solo++;
  if (!s.aided && !s.undo) s.perfect++;
  s.star = s.solo >= 2;
}
function help(s) {
  const p = s.pieces.find(q => !q.placed);
  for (const q of s.pieces) {
    if (q.placed && p.cut.some(([x,y]) => at(tiles(q,q.x,q.y),x,y))) q.placed = false;
  }
  s.sel=p.i; s.aided=true; p.cells=normalize(p.cut);
  place(s, Math.min(...p.cut.map(a=>a[0])), Math.min(...p.cut.map(a=>a[1])),false);
}
const tileX = x => Math.floor((x-ox)/grid), tileY = y => Math.floor((y-oy)/grid);
export function input(s,e) {
  if (s.over || s.finish) return;
  if (e.type === 'blur' || e.type === 'cancel') { s.drag=null; return; }
  if (e.type === 'key') {
    s.cursor=true; s.drag=null;
    const k=e.key;
    if ('123456'.includes(k)) select(s,Number(k)-1);
    if (k==='r') select(s,s.sel);
    if (k==='h') help(s);
    if (k==='arrowleft' || k==='arrowright') s.cx=(s.cx+(k==='arrowleft'?3:1))%4;
    if (k==='arrowup' || k==='arrowdown') s.cy=(s.cy+(k==='arrowup'?3:1))%4;
    if (k===' ' || k==='enter') place(s,s.cx,s.cy,k===' ');
  }
  if (e.type==='down' && !s.drag) {
    s.cursor=false;
    if (e.y<85 && e.x>286) { help(s); return; }
    const i = Math.floor(e.x/134) + (e.y>=481?3:0);
    if (e.y>=376 && s.pieces[i] && !s.pieces[i].placed) {
      s.drag={id:e.id,was:s.sel,x:e.x,y:e.y}; s.sel=i;
    } else if (e.y >= oy && e.y < oy+256 && e.x>=ox && e.x<ox+256) place(s,tileX(e.x),tileY(e.y));
  }
  if (s.drag && s.drag.id===e.id && (e.type==='move' || e.type==='up')) {
    const p = s.pieces[s.sel];
    s.cx = clamp(Math.round((e.x-ox)/grid - (1+Math.max(...p.cells.map(a=>a[0])))/2),0,3);
    s.cy = clamp(Math.round((e.y-oy)/grid - (1+Math.max(...p.cells.map(a=>a[1])))/2),0,3);
    s.cursor=e.y<380;
    if (e.type==='up') {
      if (s.cursor) place(s,s.cx,s.cy,false);
      else if (s.drag.was===s.sel && Math.hypot(e.x-s.drag.x,e.y-s.drag.y)<16) select(s,s.sel);
      s.drag=null; s.cursor=false;
    }
  }
}
export function tick(s) {
  if (!s.finish || s.over || s.t < s.finish) return;
  if (s.round===6) {
    s.over=s.won=true; s.stats=[['Perfect boxes',s.perfect],['Solo boxes',s.solo]];
  } else { s.round++; s.finish=0; deal(s); }
}
export function bot(s) {
  if (s.over || s.finish || s.t<(s.next||.45)) return;
  const p=s.pieces[s.sel];
  if (!tiles(p,p.x,p.y).every(([x,y]) => at(p.cut,x,y))) input(s,{type:'key',key:'r'});
  else {
    const w=1+Math.max(...p.cells.map(a=>a[0])), h=1+Math.max(...p.cells.map(a=>a[1]));
    input(s,{type:'down',id:1,x:67+133*(s.sel%3),y:s.sel<3?430:532});
    input(s,{type:'up',id:1,x:ox+grid*(p.x+w/2),y:oy+grid*(p.y+h/2)});
  }
  s.next=s.t+.56;
}
function dish(c,x,y,k,w) {
  c.save(); c.translate(x,y); c.scale(w/60,w/60);
  box(c,-30,-29,60,61,14,'#2e0e1f');
  box(c,-29,-30,58,56,13,foods[k],cream,2);
  if (k===0) {
    for (let i=-16;i<=16;i+=16) path(c,[[i+6,-24],[i-5,-1],[i-1,19]],null,'#ffe6b8',5);
  } else if (k===1) {
    disc(c,0,0,22,'#26433c'); disc(c,0,0,17,cream); disc(c,1,-3,9,'#ff704a'); disc(c,-7,4,6,'#75bd5a');
  } else if (k===2) {
    box(c,-8,-30,16,56,1,'#324039'); line(c,-21,-16,-14,-16,cream,4); line(c,13,13,20,13,cream,4);
  } else if (k===3) {
    for(let j=-1;j<=1;j++) { disc(c,j*13,j*10,11,'#469d54'); disc(c,j*13-3,j*10-4,5,'#d0ed7d'); }
  } else if (k===4) {
    for(let j=0;j<6;j++) disc(c,Math.cos(j*1.047)*13,Math.sin(j*1.047)*13,9,'#fff0da');
    disc(c,0,0,7,'#ea564d');
  } else {
    disc(c,0,0,19,'#fde1ac'); disc(c,0,0,13,'#fff'); disc(c,0,0,7,'#ee604d');
  }
  c.restore();
}
export function draw(c,s,reduced) {
  sky(c,'#b44938','#733134');
  for(let x=0;x<400;x+=32) box(c,x,0,15,600,0,'#ffd26d13');
  for(let y=0;y<600;y+=32) box(c,0,y,400,15,0,'#ffd26d18');
  box(c,12,11,376,65,20,cream,soy,3);
  for (const x of [39,68]) disc(c,x,26,10,'#b7784d');
  disc(c,54,44,24,'#df9953'); disc(c,54,51,14,cream);
  for(const x of [44,64]) disc(c,x,39,3,soy);
  disc(c,54,48,4,soy);
  text(c,order[s.round-1]+'’s lunch',90,33,18,soy,'left');
  text(c,'PICNIC  '+s.round+' / 6',90,55,13,'#a04c37','left');
  box(c,286,20,92,46,13,soy); text(c,'Chef help',332,43,15,cream);
  box(c,58,90,284,284,22,'#7f2526',soy,4); box(c,66,98,268,268,14,soy,'#ffd274',2);
  for(let i=0;i<16;i++) box(c,ox+(i%4)*64+1,oy+(i>>2)*64+1,62,62,10,'#5a2730');
  for(const p of s.pieces) {
    if (p.placed) {
      for(const [x,y] of tiles(p,p.x,p.y)) dish(c,ox+x*64+32,oy+y*64+32,p.i,60);
    } else {
      const x=ox+p.mark[0]*64+32, y=oy+p.mark[1]*64+32;
      disc(c,x,y,16,foods[p.i],p.i===s.sel?cream:soy,3);
      text(c,p.i+1,x,y,17,soy);
    }
  }
  const sel=s.pieces[s.sel];
  if (sel && s.cursor) {
    const ok=fits(s,sel,s.cx,s.cy);
    for(const [x,y] of tiles(sel,s.cx,s.cy)) if (x<4 && y<4) {
      box(c,ox+x*64+2,oy+y*64+2,60,60,10,ok?'#9eff7855':'#ff475d33',ok?'#bcff6e':'#ff8992',3);
    }
  }
  for(const p of s.pieces) {
    const x=67+133*(p.i%3), y=p.i<3?430:532;
    box(c,x-60,y-46,120,92,15,p.placed?'#50232688':p===sel?'#fff4d1':'#582430',p===sel?'#ffce50':soy,p===sel?4:2);
    if(p.placed) { star(c,x,y,17,'#ffcc72'); continue; }
    const cols=1+Math.max(...p.cells.map(a=>a[0])), rows=1+Math.max(...p.cells.map(a=>a[1]));
    const w=Math.min(36,86/cols,78/rows);
    for(const [u,v] of p.cells) dish(c,x+6+(u-(cols-1)/2)*w,y+(v-(rows-1)/2)*w,p.i,w);
    text(c,p.i+1,x-46,y-29,15,p===sel?soy:cream);
    if (p===sel) text(c,'↻',x-44,y+24,22,soy);
  }
  if (s.flash>s.t && !reduced) box(c,58,90,284,284,22,null,'#ff8792',4);
  if (s.finish) {
    box(c,78,200,244,58,18,soy,'#ffce50',3);
    text(c,'Lunch is served!',200,230,23,cream);
  }
}
