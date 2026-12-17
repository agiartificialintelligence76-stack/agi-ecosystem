// The Escher golden chronometer temple backdrop + astrolabe dial.
import { backdrop } from '../kit/backdrop.js';
import { drawVignette } from '../kit/fx.js';
const gallery = backdrop('/images/games/scenes/epochs.webp');

const skies = ['#932d65', '#215b77', '#a84a38', '#116969', '#643495'];
export function clocktower(g, view, geo, world, t, tick) {
  if (!geo) return;
  const {w,h} = view, {x0,y0,bw,bh} = geo;
  const x = x0 + bw / 2, y = y0 + bh / 2, r = Math.min(w * .52, h * .5, bw * .72);
  g.save();
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#14102f'); sky.addColorStop(.42, skies[world - 1] || skies[0]);
  sky.addColorStop(.77, '#2a1e4d'); sky.addColorStop(1, '#100c24');
  g.fillStyle = sky; g.fillRect(0,0,w,h);
  g.globalAlpha = .92;
  const painted = gallery.draw(g, 0, 0, w, h, .52, .42);
  g.globalAlpha = 1;
  if (painted) {
    g.fillStyle = 'rgba(12, 9, 28, 0.22)';
    g.fillRect(0, 0, w, h);
    drawVignette(g, w, h, '#0b081b', 0.46);
  }
  g.save(); g.translate(x,y); g.scale(r,r);
  g.fillStyle = 'rgba(16, 11, 38, 0.34)'; g.strokeStyle = 'rgba(255, 214, 128, 0.45)'; g.lineWidth = .007;
  for (const radius of [1,.96,.84,.81,.58]) {
    g.beginPath(); g.arc(0,0,radius,0,Math.PI*2); g.stroke();
    if (radius === 1) g.fill();
  }
  g.fillStyle = 'rgba(255, 224, 152, 0.56)';
  for (let i = 0; i < 60; i++) {
    g.fillRect(-.005,-.94,.01,i%5 === 0 ? .08 : .032);
    g.rotate(Math.PI/30);
  }
  g.rotate(tick * Math.PI / 6);
  g.fillRect(-.009,-.9,.018,.88);
  g.rotate(Math.PI/6 * 5); g.fillRect(-.014,-.74,.028,.7);
  g.restore();
  // Spires, flying buttresses, windows and passing embers.
  const step = Math.max(25, Math.min(h,w)/10);
  for (let i = 0; !painted && i * step < w; i++) {
    const x0 = i * step, top = h * (.48 + .14 * Math.cos(i * 9.32));
    g.fillStyle = '#17102bda';
    g.fillRect(x0, top, step-2, h);
    g.beginPath(); g.moveTo(x0,top); g.lineTo(x0 + .49*step,top - step * (i%3+1)); g.lineTo(x0+step-2,top); g.fill();
    g.fillStyle = '#ffcd825c';
    for (let j = 0; j < 8; j++) if ((i+j)%3) {
      g.fillRect(x0+step*.23,top+j*19+8,3,8);
      g.fillRect(x0+step*.6,top+j*19+8,3,8);
    }
  }
  g.fillStyle = '#ffeab2bb';
  for (let i=0; i<55; i++) {
    const x0=(i*131 + 13*Math.cos(t*.6+i*7)) % w, y0=h-((i*87 + t*11)%h);
    g.fillRect(x0,y0,2,2);
  }
  g.restore();
}

export function hourglass(g, c, s, t) {
  g.save(); g.translate(c.x, c.y - s * (.04 + .05 * Math.sin(t*3 + c.x)));
  g.scale(s,s);
  g.fillStyle = '#36ffe62b'; g.beginPath(); g.arc(0,0,.43,0,Math.PI*2); g.fill();
  g.lineJoin = 'round'; g.lineWidth = .055; g.strokeStyle = '#191538';
  g.beginPath(); g.moveTo(-.18,-.24); g.lineTo(.18,-.24); g.lineTo(-.18,.23); g.lineTo(.18,.23); g.closePath();
  g.fillStyle = '#95ffe7'; g.stroke(); g.fill();
  g.fillStyle = '#ffd25c';
  for(const y of [-.29,.225])g.fillRect(-.22,y,.44,.065);
  g.fillStyle = '#fcffed'; g.fillRect(-.11,-.17,.15,.04); g.fillRect(-.075,.15,.18,.04);
  g.restore();
}
