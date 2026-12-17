// CPU path for devices without WebGL 2. These are orthographic renders of
// the same rigs, packed as twenty 5×4 contact sheets in a single texture.
import { REDUCED } from '../kit/env.js';
import { vinyl, speaker, crowd } from './prints.js';
import atlas from './poses.webp';

const { sin, cos, min, max, floor, PI } = Math;
const TAU = PI * 2;
const hero = {
  idle:[0,6], run:[6,4], jab:[10,4], hook:[14,4], kick:[18,4], spin:[22,8],
  parry:[30,4], dodge:[34,6], hurt:[40,3], ko:[43,5],
};
const rival = { idle:[0,4], run:[4,4], windup:[8,4], strike:[12,4], hurt:[16,3], ko:[19,4] };
const first = { hero:0, punk:192, heavy:261, boss:330 };

function plate(w, h, paint) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  paint(el.getContext('2d'), w, h);
  return el;
}

export function createFallback(canvas) {
  const c = canvas.getContext('2d');
  const sheet = new Image();
  sheet.src = atlas;
  const deck = plate(1280,1280,vinyl);
  const box = plate(384,768,speaker);
  const fans = plate(2048,160,crowd);
  const glow = plate(384,384,c => {
    const halo = c.createRadialGradient(192,192,128,192,192,192);
    halo.addColorStop(0,'#dd2d99a0');
    halo.addColorStop(.43,'#923cff36');
    halo.addColorStop(1,'#6212a500');
    c.fillStyle = halo;
    c.fillRect(0,0,384,384);
  });
  let w = 0, h = 0, unit = 1, depth = .49, ox = 0, oy = 0, shake = 0;

  function project(x,y,z) {
    return { x: ox + x*unit, y: oy + (z*depth - y*.88)*unit };
  }

  function venue(beat, encore = false) {
    const frac = beat - floor(beat);
    const kick = REDUCED ? 0 : Math.exp(-7*frac);
    c.save();
    c.translate(ox,oy);
    c.scale(unit,unit);
    // Sweeping spotlights across the night sky
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (const [idx, side] of [-1, 1].entries()) {
      const sweep = REDUCED ? 0 : sin(beat * .65 + idx * 1.9) * 2.4;
      c.fillStyle = encore ? (idx ? 'rgba(255,206,38,0.16)' : 'rgba(255,44,124,0.14)') : (idx ? 'rgba(255,44,124,0.11)' : 'rgba(47,250,250,0.11)');
      c.beginPath();
      c.moveTo(side * 6.8, -8.5);
      c.lineTo(sweep - 1.6, 1.5);
      c.lineTo(sweep + 1.6, 1.5);
      c.closePath();
      c.fill();
    }
    c.restore();
    const edge = -5.64*depth, width = w/unit + 1;
    c.fillStyle = '#160d31';
    c.fillRect(-width/2,edge,width,h/unit);
    c.save();
    c.beginPath();
    c.rect(-width/2,edge,width,h/unit);
    c.clip();
    c.globalAlpha = .65+.35*kick;
    c.drawImage(glow,-8,-7.58*depth,16,16*depth);
    c.restore();
    c.drawImage(fans,-10.5,edge-1.22-.11*kick,21,1.32);
    c.fillStyle = '#f62b82';
    c.fillRect(-width/2,edge,width,.08);
    c.fillStyle = '#3feeda';
    c.fillRect(-width/2,edge+.1,width,.03);
    for (let i = 0; i < 40; i++) {
      const meter = .13 + (1+sin(4*beat+i*.52)*cos(7*i-3*beat))*.14 + .23*kick;
      c.fillRect((i-20)*.18,edge-meter,.12,meter);
    }
    for (const side of [-1,1]) {
      c.save();
      c.scale(side,1);
      for (const [x,z,size] of [[5.84,-3.65,1.8],[4.35,-4.46,1.49],[6.26,-1.38,1.34]]) {
        const height = (1.8+.05*kick)*size;
        c.save();
        c.translate(x,z*depth);
        c.transform(.88,-.13,0,1,0,0);
        c.fillStyle = '#09031c99';
        c.beginPath();
        c.ellipse(size*.52,0,size*.8,.23,0,0,TAU);
        c.fill();
        // The inner side of the cabinet catches light from the platter.
        c.fillStyle = '#412a75';
        c.beginPath();
        c.moveTo(0,0);
        c.lineTo(-.36,-.25);
        c.lineTo(-.36,-height-.25);
        c.lineTo(0,-height);
        c.fill();
        c.fillStyle = '#9c235f';
        c.beginPath();
        c.moveTo(0,-height);
        c.lineTo(size,-height);
        c.lineTo(size-.36,-height-.25);
        c.lineTo(-.36,-height-.25);
        c.fill();
        c.fillStyle='#f02e7f';
        c.fillRect(0,-height-.055,size,.065);
        c.drawImage(box,0,-height,size,height);
        c.restore();
      }
      c.restore();
    }
    c.scale(1,depth);
    c.beginPath();
    c.ellipse(0,.25,5.5,5.52,0,0,TAU);
    c.fillStyle='#422b76';
    c.fill();
    c.beginPath();
    c.arc(0,0,5.48,0,TAU);
    c.clip();
    c.drawImage(deck,-5.48,-5.48,10.96,10.96);
    c.globalAlpha=.55+.45*kick;
    c.strokeStyle=encore ? '#ffce26' : '#57ffff';
    c.lineWidth=.036+.046*kick;
    c.beginPath();
    c.arc(0,0,4.94,0,TAU);
    c.stroke();
    if (!REDUCED) {
      c.globalAlpha = (1 - frac) * (encore ? .55 : .32);
      c.strokeStyle = encore ? '#ff2c7c' : '#57ffff';
      c.lineWidth = .09;
      c.beginPath();
      c.arc(0,0,3.2 + frac * 2.25,0,TAU);
      c.stroke();
    }
    c.restore();
  }

  function draw(f,beat) {
    const main = f.kind === 'hero';
    const { x,y } = project(f.x,0,f.z);
    const facing = Math.acos(cos(f.angle));
    const view = min(main ? 3 : 2, floor(facing / PI * (main ? 4 : 3)));
    const p = max(0,min(1,(beat - f.since)/f.duration));
    // Loop walking and resting with the music. The other actions end
    // on their final cel, including the last pose after a knockout.
    const t = f.action === 'run' ? beat : f.action === 'idle' ? beat/2 + f.id*.19 : p;
    const phase = f.action === 'run' || f.action === 'idle' ? t-floor(t) : p;
    const [offset,count] = (main ? hero : rival)[f.action];
    const frame = first[f.kind] + view*(main ? 48 : 23) + offset + min(count-1,floor(phase*count));
    const sx = (floor(frame/20)%4*5 + frame%5)*140;
    const sy = (floor(frame/80)*4 + floor(frame%20/5))*168;
    const fade = f.action === 'ko' && !main ? min(1,(1-p)*4) : 1;
    c.save();
    c.translate(x,y);
    c.scale(unit*(sin(f.angle)<0 ? -1 : 1),unit);
    c.globalAlpha = fade;
    const size = f.kind === 'boss' ? .94 : f.kind === 'heavy' ? .76 : .56;
    c.fillStyle='#0b062eaa';
    c.beginPath(); c.ellipse(0,0,size,size*depth*.72,0,0,TAU); c.fill();
    // The tumble cels have extra margin to fit the outstretched ears.
    if (f.action === 'ko') c.scale(1/.56,1/.56);
    c.drawImage(sheet,sx,sy,140,168,-1.6,-2.69,3.2,3.84);
    c.restore();
  }

  function frame(state,beat,dt) {
    if (w !== canvas.clientWidth || h !== canvas.clientHeight) {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      const ratio = min(devicePixelRatio,2,1800/max(w,h));
      canvas.width = Math.round(w*ratio);
      canvas.height = Math.round(h*ratio);
      c.setTransform(ratio,0,0,ratio,0,0);
    }
    if (!w || !h) return;
    const portrait = h>w;
    unit = min(w*.091,h*(h<550 ? .086 : .094));
    depth = portrait ? .65 : .49;
    ox = w*.5 + shake*sin(beat*93)*unit;
    oy = h*(portrait ? .536 : .576) + shake*cos(beat*79)*unit;
    shake *= Math.exp(-15*dt);
    c.clearRect(0,0,w,h);
    const encore = state.overdriveUntil > 0 && state.beat < state.overdriveUntil;
    venue(REDUCED ? 0 : beat, encore);
    if (!sheet.naturalWidth) return;
    const cast = [...state.enemies,state.hero].sort((a,b) => a.z-b.z);
    for (const f of cast) draw(f,beat);
  }

  return {
    frame, project,
    reset() { shake = 0; },
    impact(power) { if (!REDUCED) shake = max(shake,power*.055); },
  };
}
