import { Board } from './rules.js';
import { dirOf, CELL, BRIDGE, DX, DY } from './puzzle.js';

const rotate = m => (m << 1 & 15) | m >> 3;
const straight = m => m === 5 || m === 10;

// Each conducting unit has a four-bit compass mask. Unlike a normal rotor,
// turning a numbered bevel also turns its partner the opposite way.
export class Organ extends Board {
  constructor(pz) {
    super(pz);
    this.target = new Uint8Array(this.N2);
    this.family = new Int8Array(this.N2);
    this.mate = new Int16Array(this.N2).fill(-1);
    this.label = new Uint8Array(this.N2);
    this.bloom = -1;
    for (const [c,P] of pz.sol.entries()) for (let j=0;j<P.length;j++) {
      const i = P[j];
      this.family[i] = c;
      for (const k of [j-1,j+1]) if (k>=0 && k<P.length) this.target[i] |= 1 << dirOf(pz.n,i,P[k]);
    }
    this.mask = this.target.slice();
    const all = Array.from(this.mask.keys()).filter(i => this.turnable(i));
    let seed = this.target.reduce((h,m)=>Math.imul(h ^ m,16777619), 1237);
    const rand = n => ((seed = Math.imul(seed,1664525)+1013904223|0)>>>0)%n;
    const corners = all.filter(i=>!straight(this.mask[i]));
    for (let k=0;k<this.n-5 && corners.length>1;k++) {
      const a = corners.splice(rand(corners.length),1)[0];
      const b = corners.splice(rand(corners.length),1)[0];
      this.mate[a] = b; this.mate[b] = a;
      this.label[a] = this.label[b] = k+1;
    }
    for (const i of all) {
      if (this.mate[i]>=0 && this.mate[i]<i) continue;
      if (rand(10)<6) this.twist(i,-(straight(this.mask[i]) ? 1 : 1+rand(3)));
    }
    this.trace();
    if (this.solved() && all.length) { this.twist(all[0],-1); this.trace(); }
    this.initial = this.mask.slice();
    this.par = this.remaining();
    this.polyphonies = 0;
    this.resonance = 0;
    this.polyHistory = [];
  }
  turnable(i) { return this.pz.kind[i]===CELL && this.endAt[i]<0; }
  twist(i,k) {
    for (const [v,n] of [[i,k],[this.mate[i],-k]]) if (v>=0) {
      for (let j=0;j<(n+4)%4;j++) this.mask[v] = rotate(this.mask[v]);
    }
  }
  trace() {
    this.paths = this.pz.pairs.map(({s})=>{
      const P = [s];
      let i = s, d = -1;
      for (let n=0;n<this.units;n++) {
        if (this.pz.kind[i] !== BRIDGE) {
          const m = d<0 ? this.mask[i] : this.mask[i] & ~(1 << ((d+2)%4));
          if (!m) break;
          d = Math.log2(m);
        }
        const j = this.nb[4*i+d];
        if (j<0 || !(this.mask[j] & 1<<((d+2)%4)) || this.endAt[j]>=0 && this.endAt[j]!==this.endAt[s]) break;
        P.push(j); i = j;
        if (this.endAt[j]>=0) break;
      }
      return P;
    });
    this.view = this.paths; this.derive();
  }
  remaining() {
    return this.mask.reduce((k, m, i)=>{
      if (this.mate[i]>=0 && this.mate[i]<i) return k;
      let a = 0;
      while (m!==this.target[i] && a<4) { m=rotate(m); a++; }
      return k+(this.mate[i]>=0 ? Math.min(a,4-a) : a);
    },0);
  }
  next() {
    const i = this.mask.findIndex((m,k)=>m!==this.target[k]);
    const j = this.mate[i];
    return j>=0 && rotate(this.mask[j])===this.target[j] ? j : i;
  }
  turn(i) {
    if (!this.turnable(i)) return null;
    const off = this.paths.map((_,c)=>!this.connected(c));
    this.history.push(this.mask.slice());
    this.polyHistory.push([this.polyphonies, this.resonance]);
    this.moves++; this.twist(i,1); this.trace();
    const newly = [];
    for (let k = 0; k < this.K; k++) if (off[k] && this.connected(k)) newly.push(k);
    const c = newly.length ? newly[0] : -1;
    const polyphonic = newly.length >= 2;
    if (polyphonic) {
      this.polyphonies++;
      this.resonance = Math.min(1, +(this.resonance + 0.55).toFixed(3));
    } else if (newly.length === 1) {
      this.resonance = Math.min(1, +(this.resonance + 0.24).toFixed(3));
    }
    if (this.solved() && this.perfect) this.bloom = this.K;
    return { c: c<0 ? this.family[i] : c, connected: c>=0, newly, polyphonic, overdrive: this.resonance >= 1 };
  }
  get perfect() { return !this.hints && !this.undos && this.moves<=this.par; }
  get overdrive() { return this.resonance >= 1 || this.polyphonies > 0; }
  undo() {
    if (!this.history.length) return false;
    this.mask = this.history.pop();
    const prev = this.polyHistory.pop();
    if (prev) [this.polyphonies, this.resonance] = prev;
    this.moves--; this.undos++; this.trace(); return true;
  }
  restart() {
    this.history.length = 0; this.polyHistory.length = 0; this.mask = this.initial.slice();
    this.moves = this.undos = 0; this.polyphonies = 0; this.resonance = 0; this.trace(); return true;
  }
  hint() {
    const i = this.next();
    if (i<0) return -1;
    this.hints++;
    return this.turn(i).c;
  }
}

// Pure deterministic Polyphonic Harmony & Virtuoso Par Streak calculator
export function virtuosoBonus({ moves = 0, par = 1, perfect = false, polyphonies = 0, streak = 0, hints = 0, undos = 0 } = {}) {
  const clean = !hints && !undos;
  const underPar = clean && moves <= par;
  const saved = Math.max(0, par - moves);
  const nextStreak = (underPar || perfect) ? streak + 1 : 0;
  const poly = Math.max(0, Math.floor(polyphonies));
  const resonant = poly > 0 || (underPar && nextStreak >= 2);
  const mult = +(1 + Math.min(2, nextStreak * 0.25 + (poly > 0 ? 0.5 : 0))).toFixed(2);
  const score = Math.round((200 + poly * 180 + (underPar ? 220 : 0) + saved * 60) * mult);
  const choirMeter = Math.min(1, +(nextStreak * 0.24 + poly * 0.35 + (underPar ? 0.2 : 0)).toFixed(3));
  const rank = score >= 1400 ? 'S+' : score >= 900 ? 'S' : score >= 550 ? 'A' : score >= 280 ? 'B' : 'C';
  return { underPar, resonant, nextStreak, mult, score, choirMeter, rank };
}

// Sculpted rotating beveled brass cogs and luminous emerald-gold organ conduits.
export function keys(g,L,b,t,overdrive=false) {
  g.save(); g.translate(L.x,L.y); g.scale(L.C,L.C);
  for (let i=0;i<b.N2;i++) {
    if (!b.mask[i]) continue;
    g.save(); g.translate(i%b.n+.5,Math.floor(i/b.n)+.5);
    const paired = b.mate[i]>=0;
    const powered = b.own[i] > 0;
    const brass = overdrive ? '#ffe680' : paired ? '#ffd36b' : powered ? '#9df5d8' : '#a89a78';
    const rimDark = paired ? '#543112' : '#183430';
    if (b.turnable(i)) {
      // Ambient slow-turning beveled brass cogwheel behind each junction
      g.save();
      const spin = (powered ? 0.45 : 0.14) * (paired ? -1 : 1) * (i % 2 ? 1 : -1);
      g.rotate(t * spin + i * 0.52);
      // Outer sculpted brass teeth
      g.fillStyle = brass;
      for (let k=0;k<12;k++) {
        g.rotate(Math.PI/6);
        g.beginPath();
        g.moveTo(-.052, .37); g.lineTo(-.038, .465); g.lineTo(.038, .465); g.lineTo(.052, .37);
        g.closePath(); g.fill();
      }
      // Beveled cog body (deep emerald-obsidian core with gilded brass rim)
      const bodyGrad = g.createRadialGradient(-.12, -.14, .04, 0, 0, .43);
      bodyGrad.addColorStop(0, paired ? '#84502b' : powered ? '#1e5a50' : '#243c44');
      bodyGrad.addColorStop(0.65, paired ? '#422218' : '#112529');
      bodyGrad.addColorStop(1, '#0b141a');
      g.beginPath(); g.arc(0,0,.415,0,Math.PI*2);
      g.fillStyle = bodyGrad; g.fill();
      g.strokeStyle = brass; g.lineWidth = .034; g.stroke();
      // Recessed inner filigree ring and brass spokes
      g.strokeStyle = rimDark; g.lineWidth = .028;
      g.beginPath(); g.arc(0,0,.28,0,Math.PI*2); g.stroke();
      g.strokeStyle = overdrive ? 'rgba(255,235,148,0.65)' : 'rgba(255,222,138,0.36)';
      g.lineWidth = .018;
      g.beginPath(); g.arc(0,0,.34,0,Math.PI*2); g.stroke();
      for (let k=0;k<4;k++) {
        const a = k * Math.PI / 2;
        g.fillStyle = brass;
        g.beginPath(); g.arc(Math.cos(a) * .34, Math.sin(a) * .34, .026, 0, Math.PI*2); g.fill();
      }
      g.restore();
    }
    if (b.click && (b.click.i===i || b.mate[i]===b.click.i)) {
      const age = Math.max(0,1-(t-b.click.t)*6.5);
      g.rotate((b.click.i===i?-1:1)*Math.PI*.5*age*age);
    }
    const m = b.mask[i];
    g.lineCap = 'round';
    const pipeOuter = overdrive ? '#ffe27a' : powered ? '#3ff0c3' : '#96a8b8';
    const pipeCore = overdrive ? '#fff9d6' : powered ? '#d6fff4' : '#e2edf2';
    for (const [color,w] of [['#121628',.325],[pipeOuter,.22],[pipeCore,.082]]) {
      g.beginPath();
      for (let d=0;d<4;d++) if (m & 1<<d) {
        g.moveTo(0,0); g.lineTo(DX[d]*.48,DY[d]*.48);
      }
      g.strokeStyle = color; g.lineWidth = w; g.stroke();
    }
    // Central brass valve hub cap
    g.fillStyle = brass;
    g.beginPath(); g.arc(0, 0, .095, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#18142a';
    g.beginPath(); g.arc(0, 0, .042, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  g.restore();
}

export function bevels(g,L,b) {
  g.save(); g.translate(L.x,L.y); g.scale(L.C,L.C);
  g.textAlign = 'center'; g.font = 'bold .29px monospace';
  for (let i=0;i<b.N2;i++) if (b.label[i]) {
    const x = i%b.n+.79, y = Math.floor(i/b.n)+.23;
    g.fillStyle = '#ffcf66'; g.beginPath(); g.arc(x,y,.174,0,Math.PI*2); g.fill();
    g.lineWidth = .025; g.strokeStyle = '#201536'; g.stroke();
    g.fillStyle = '#231235'; g.fillText(b.label[i],x,y+.103);
  }
  g.restore();
}
