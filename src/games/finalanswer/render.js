// FINAL ANSWER: live 60fps Game-Show Studio Stage renderer (Canvas 2D).
// Prime-time amphitheater backdrop, sweeping volumetric spotlights behind podiums, dramatic Spotlight Zoom,
// suspense heartbeat glow, glossy golden stage rings, starbursts, Callouts, Hitstop, AmbientMotes & confetti!
import {
  Particles, Shake, Hitstop, Flash, Callouts, AmbientMotes,
  drawGlow, drawStarburst, drawVignette, drawSpeedLines,
  clamp, lerp, rng,
} from '../kit/fx.js';
import { backdrop } from '../kit/backdrop.js';
import { REDUCED } from '../kit/env.js';

const THEMES = {
  1: { top: '#110730', mid: '#1d1054', bot: '#0c0520', beamA: 'rgba(124, 92, 255, 0.26)', beamB: 'rgba(255, 210, 96, 0.22)', ring: '#8b66ff' },
  2: { top: '#180736', mid: '#321269', bot: '#0e0522', beamA: 'rgba(255, 77, 166, 0.24)', beamB: 'rgba(255, 205, 86, 0.24)', ring: '#ff4da6' },
  3: { top: '#1f0628', mid: '#44124f', bot: '#12041b', beamA: 'rgba(255, 201, 51, 0.28)', beamB: 'rgba(255, 90, 168, 0.24)', ring: '#ffc933' },
  4: { top: '#211008', mid: '#4b234d', bot: '#12061c', beamA: 'rgba(255, 218, 88, 0.36)', beamB: 'rgba(255, 118, 184, 0.28)', ring: '#ffe066' },
};

export function createStudioRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const theater = backdrop('/images/games/scenes/finalanswer.webp');
  const parts = new Particles(640);
  const shake = new Shake({ max: 12, decay: 2.3 });
  const hitstop = new Hitstop();
  const flashFx = new Flash();
  const callouts = new Callouts();
  const stageDust = new AmbientMotes(42, {
    style: 'dust',
    colors: ['#ffe28a', '#ffc933', '#fff4d6', '#b89eff'],
    seed: 20261123,
  });
  const dustDice = rng(20261123);

  const crowd = Array.from({ length: 68 }, (_, i) => {
    const row = i % 3;
    const u = (i / 67) * Math.PI;
    return {
      ang: Math.PI * 0.08 + u * 0.84,
      row,
      ph: dustDice.next() * Math.PI * 2,
      col: dustDice.next() < 0.42 ? '#ffc933' : dustDice.next() < 0.5 ? '#ff4da6' : '#8b66ff',
    };
  });

  const beams = [
    { ax: 0.08, base: 0.46, amp: 0.28, spd: 0.54, ph: 0.0, w: 0.14, warm: true  },
    { ax: 0.24, base: 0.24, amp: 0.24, spd: 0.66, ph: 1.3, w: 0.13, warm: false },
    { ax: 0.42, base: 0.08, amp: 0.2,  spd: 0.5,  ph: 2.6, w: 0.12, warm: true  },
    { ax: 0.58, base: -0.08, amp: 0.2, spd: 0.53, ph: 3.9, w: 0.12, warm: false },
    { ax: 0.76, base: -0.24, amp: 0.24, spd: 0.62, ph: 5.0, w: 0.13, warm: true  },
    { ax: 0.92, base: -0.46, amp: 0.28, spd: 0.57, ph: 0.9, w: 0.14, warm: false },
  ];

  let t = 0;
  let tier = 1;
  let mood = 'idle';      // idle | play | suspense | correct | wrong | million
  let fever = false;
  let heat = false;
  let doubleDown = false;
  let suspenseMix = 0;
  let ddMix = 0;
  let lasers = [];        // { t, dur, y1, y2 }
  let rings = [];         // { t, dur, color }
  let bursts = [];        // { t, dur, color, r }
  let w = 1, h = 1, dpr = 1;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    w = Math.max(1, Math.round(rect.width));
    h = Math.max(1, Math.round(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
  }

  function callout(text, { color = '#ffd966', size = 24, yFrac = 0.24 } = {}) {
    if (!text) return;
    callouts.show(text, { color, size, life: 1.25, yRatio: yFrac });
  }

  function burstCorrect(isBig = false, opts = {}) {
    const isDD = Boolean(opts.doubleDown);
    const grand = isBig || isDD;
    mood = grand ? 'million' : 'correct';
    if (!REDUCED) {
      flashFx.trigger(grand ? '#ffd85e' : '#3ff0c3', grand ? 0.42 : 0.22);
      if (grand) hitstop.hit(0.065);
    }
    rings.push({ t: 0, dur: 0.9, color: grand ? '#ffd85e' : '#3ff0c3' });
    bursts.push({ t: 0, dur: grand ? 0.95 : 0.65, color: grand ? '#ffd85e' : '#52f7d0', r: grand ? Math.min(w, h) * 0.42 : Math.min(w, h) * 0.24 });
    if (grand) {
      rings.push({ t: -0.15, dur: 1.05, color: '#ff4da6' });
      rings.push({ t: -0.28, dur: 1.15, color: '#fff3be' });
    }
    if (opts.label) {
      callout(opts.label, { color: grand ? '#ffe066' : '#63ffd9', size: grand ? 28 : 22, yFrac: 0.22 });
    }
    if (REDUCED) return;
    const count = grand ? 120 : 48;
    const cols = ['#ffd85e', '#3ff0c3', '#ff4da6', '#fffaf0', '#ffc933', '#9d7dff'];
    parts.burst({
      x: w * 0.5, y: h * 0.44, count,
      speed: [150, grand ? 580 : 400],
      life: [0.65, grand ? 2.25 : 1.25],
      size: [6, 13],
      colors: cols, gravity: 370, drag: 1.35, shape: 'star', spin: 7.5, stroke: '#170a36',
    });
    if (grand) {
      for (let i = 0; i < 6; i++) {
        parts.burst({
          x: w * (0.1 + i * 0.16), y: h * 0.12, count: 26,
          speed: [100, 410], angle: [Math.PI * 0.15, Math.PI * 0.85],
          life: [1.25, 2.55], size: [6, 13],
          colors: cols, gravity: 450, drag: 1.08, shape: 'square', spin: 9.5, stroke: '#170a36',
        });
      }
      shake.kick(0.45);
    } else {
      shake.kick(0.18);
    }
  }

  function burstWrong(label = '') {
    mood = 'wrong';
    if (!REDUCED) {
      flashFx.trigger('#ff3d84', 0.3);
      hitstop.hit(0.045);
    }
    rings.push({ t: 0, dur: 0.8, color: '#ff4da6' });
    if (label) callout(label, { color: '#ff70a6', size: 22, yFrac: 0.24 });
    if (!REDUCED) {
      shake.kick(0.38);
      parts.burst({
        x: w * 0.5, y: h * 0.5, count: 28,
        speed: [110, 340], life: [0.38, 0.85], size: [5, 9],
        colors: ['#ff4da6', '#ff5a5f', '#170a36'], gravity: 520, drag: 2.2, shape: 'square', spin: 8,
      });
    }
  }

  function fireLasers() {
    if (REDUCED) return;
    lasers.push({ t: 0, dur: 0.55, y1: h * 0.42, y2: h * 0.64 });
    parts.burst({
      x: w * 0.5, y: h * 0.56, count: 28,
      speed: [140, 420], life: [0.3, 0.7], size: [3, 7],
      colors: ['#3ff0c3', '#ffc933', '#fffaf0'], gravity: 280, drag: 2.8, shape: 'circle',
    });
    shake.kick(0.16);
  }

  function pulseRing(color = '#ffc933') {
    rings.push({ t: 0, dur: 0.72, color });
  }

  function update(dt) {
    const frozen = hitstop.step(dt);
    const simDt = frozen ? dt * 0.14 : dt;
    t += simDt;
    const targetSusp = mood === 'suspense' ? 1 : 0;
    suspenseMix = lerp(suspenseMix, targetSusp, clamp(dt * 4.8, 0, 1));
    ddMix = lerp(ddMix, doubleDown ? 1 : 0, clamp(dt * 5.2, 0, 1));
    flashFx.update(dt);
    callouts.update(dt);
    parts.update(simDt);
    shake.update(dt);
    if (!REDUCED) {
      stageDust.update(simDt, fever || heat ? 1.55 : 1);
    }
    for (let i = lasers.length - 1; i >= 0; i--) {
      lasers[i].t += simDt;
      if (lasers[i].t >= lasers[i].dur) lasers.splice(i, 1);
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      rings[i].t += simDt;
      if (rings[i].t >= rings[i].dur) rings.splice(i, 1);
    }
    for (let i = bursts.length - 1; i >= 0; i--) {
      bursts[i].t += simDt;
      if (bursts[i].t >= bursts[i].dur) bursts.splice(i, 1);
    }
  }

  function draw() {
    if (!ctx) return;
    resize();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const sx = REDUCED ? 0 : shake.x;
    const sy = REDUCED ? 0 : shake.y;
    ctx.save();
    ctx.translate(sx, sy);

    const th = THEMES[tier] || THEMES[1];
    // 1. Deep televised studio dome gradient fallback
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.28, 12, w * 0.5, h * 0.52, Math.max(w, h) * 0.86);
    bg.addColorStop(0, th.mid);
    bg.addColorStop(0.55, th.top);
    bg.addColorStop(1, th.bot);
    ctx.fillStyle = bg;
    ctx.fillRect(-16, -16, w + 32, h + 32);

    // 1b. Prime-Time Grand Quiz Amphitheater painted backdrop (prominent!)
    ctx.globalAlpha = 0.94;
    const painted = theater.draw(ctx, -16, -16, w + 32, h + 32);
    ctx.globalAlpha = 1;

    // 2. Subtle theatrical vignette + dim studio focus during Final Answer suspense or Double-Down
    const vigStrength = 0.36 + suspenseMix * 0.34 + ddMix * 0.16;
    drawVignette(ctx, w, h, doubleDown ? '#1b0824' : '#090418', clamp(vigStrength, 0.32, 0.78));

    if (suspenseMix > 0.01) {
      // Dramatic lub-dub suspense heartbeat pulsing behind the locked choice!
      const hb = REDUCED ? 0.5 : (
        Math.pow(Math.max(0, Math.sin(t * 6.8)), 6) +
        0.6 * Math.pow(Math.max(0, Math.sin(t * 6.8 - 0.85)), 8)
      );
      ctx.fillStyle = `rgba(8, 3, 22, ${(suspenseMix * 0.44).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
      drawGlow(ctx, w * 0.5, h * 0.52, Math.min(w, h) * (0.44 + hb * 0.12), doubleDown ? '#ff4d84' : '#ffb838', suspenseMix * (0.24 + hb * 0.24));
    }

    // 3. Sweeping upper-amphitheater gantry lights behind the podiums
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = painted ? 0.36 : 0.85;
    for (let i = 0; i < 8; i++) {
      const gx = ((i + 0.5) / 8) * w;
      const gy = h * 0.06;
      const sway = REDUCED ? 0 : 0.26 * w * Math.sin(t * (heat ? 0.85 : 0.52) + i * 0.95);
      const targetX = lerp(w * 0.5 + sway, w * 0.5, Math.max(suspenseMix, ddMix) * 0.72);
      const shade = ctx.createLinearGradient(gx, gy, targetX, h * 0.86);
      const warm = doubleDown || heat || i % 2 === 1;
      shade.addColorStop(0, warm ? 'rgba(255, 208, 92, 0.36)' : 'rgba(126, 188, 255, 0.3)');
      shade.addColorStop(0.75, warm ? 'rgba(255, 182, 64, 0.06)' : 'rgba(116, 132, 255, 0.05)');
      shade.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.moveTo(gx - 5, gy);
      ctx.lineTo(gx + 5, gy);
      const spread = lerp(w * 0.14, w * 0.065, Math.max(suspenseMix, ddMix));
      ctx.lineTo(targetX + spread, h * 0.88);
      ctx.lineTo(targetX - spread, h * 0.88);
      ctx.closePath();
      ctx.fill();
      // Gantry lamp glint
      ctx.fillStyle = warm ? '#fff0bd' : '#c0e8ff';
      ctx.fillRect(gx - 6, gy - 2, 12, 3);
    }
    ctx.restore();

    // 4. Distant studio audience LED arc
    const cx = w * 0.5;
    const arcY = h * 0.72;
    const rxBase = Math.min(w * 0.62, 620);
    const ryBase = Math.min(h * 0.24, 175);
    for (const c of crowd) {
      const scale = 0.82 + c.row * 0.14;
      const x = cx - Math.cos(c.ang) * rxBase * scale;
      const y = arcY - Math.sin(c.ang) * ryBase * scale * 0.55;
      const pulse = REDUCED ? 0.32 : 0.16 + 0.28 * (0.5 + 0.5 * Math.sin(t * 2.4 + c.ph));
      const dim = 1 - suspenseMix * 0.65;
      ctx.globalAlpha = pulse * dim;
      ctx.fillStyle = heat || doubleDown ? '#ffd452' : c.col;
      ctx.beginPath();
      ctx.arc(x, y, 2.2 + c.row * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 5. Perspective Hot Seat studio floor rings
    const floorY = h * 0.86;
    const floorRx = Math.min(w * 0.54, 480);
    const floorRy = Math.min(h * 0.16, 108);
    ctx.save();
    const floorGlow = ctx.createRadialGradient(cx, floorY, 10, cx, floorY, floorRx);
    floorGlow.addColorStop(0, doubleDown ? 'rgba(255, 92, 148, 0.3)' : (fever || heat) ? 'rgba(255, 206, 66, 0.28)' : 'rgba(107, 59, 255, 0.2)');
    floorGlow.addColorStop(0.65, 'rgba(23, 10, 54, 0.1)');
    floorGlow.addColorStop(1, 'rgba(23, 10, 54, 0)');
    ctx.fillStyle = floorGlow;
    ctx.beginPath();
    ctx.ellipse(cx, floorY, floorRx * 1.12, floorRy * 1.35, 0, 0, Math.PI * 2);
    ctx.fill();

    const ringCol = mood === 'correct' ? '#3ff0c3' : mood === 'wrong' ? '#ff4da6' : (mood === 'million' || doubleDown || heat) ? '#ffd652' : th.ring;
    for (let i = 1; i <= 4; i++) {
      const k = i / 4;
      const pulse = REDUCED ? 0 : Math.sin(t * (2.6 + tier * 0.5) - i * 0.9) * 0.08;
      ctx.strokeStyle = ringCol;
      ctx.globalAlpha = clamp((0.28 - k * 0.04 + pulse) * (1 - suspenseMix * 0.3), 0.06, 0.5);
      ctx.lineWidth = i === 1 ? 2.6 : 1.5;
      ctx.beginPath();
      ctx.ellipse(cx, floorY, floorRx * k, floorRy * k, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.14 * (1 - suspenseMix * 0.45);
    ctx.lineWidth = 1.2;
    for (let s = 0; s < 12; s++) {
      const a = (s / 12) * Math.PI * 2 + (REDUCED ? 0 : t * (fever || heat ? 0.2 : 0.07));
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * floorRx * 0.22, floorY + Math.sin(a) * floorRy * 0.22);
      ctx.lineTo(cx + Math.cos(a) * floorRx, floorY + Math.sin(a) * floorRy);
      ctx.stroke();
    }
    ctx.restore();

    // 6. Sweeping volumetric prime-time spotlights (with Spotlight Zoom convergence!)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const focusMix = Math.max(suspenseMix * 0.8, ddMix * 0.9);
    const speedMult = (fever || heat ? 1.75 : 1) + (tier - 1) * 0.18;
    for (const b of beams) {
      const ox = w * b.ax;
      const oy = -28;
      const sway = REDUCED ? 0 : Math.sin(t * b.spd * speedMult + b.ph) * b.amp;
      const centerAngle = Math.atan2(cx - ox, h * 0.52 - oy);
      const ang = lerp(b.base + sway, centerAngle, focusMix);
      const len = Math.hypot(w, h) * 1.18;
      const spread = b.w * lerp(1, 0.46, focusMix) * (fever || heat ? 1.12 : 1);

      const x1 = ox + Math.sin(ang - spread) * len;
      const y1 = oy + Math.cos(ang - spread) * len;
      const x2 = ox + Math.sin(ang + spread) * len;
      const y2 = oy + Math.cos(ang + spread) * len;

      const grad = ctx.createLinearGradient(ox, oy, ox + Math.sin(ang) * len * 0.8, oy + Math.cos(ang) * len * 0.8);
      let col = b.warm ? th.beamB : th.beamA;
      if (mood === 'correct') col = 'rgba(63, 240, 195, 0.32)';
      else if (mood === 'wrong') col = 'rgba(255, 77, 166, 0.28)';
      else if (mood === 'million') col = 'rgba(255, 214, 72, 0.4)';
      else if (ddMix > 0.25) col = b.warm ? 'rgba(255, 214, 72, 0.36)' : 'rgba(255, 86, 140, 0.26)';
      else if (heat) col = b.warm ? 'rgba(255, 210, 72, 0.32)' : 'rgba(255, 146, 72, 0.2)';
      else if (suspenseMix > 0.35) col = b.warm ? 'rgba(255, 204, 62, 0.28)' : 'rgba(139, 102, 255, 0.16)';
      grad.addColorStop(0, col);
      grad.addColorStop(0.65, col.replace(/[\d.]+\)$/, '0.07)'));
      grad.addColorStop(1, 'rgba(0,0,0,0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 6b. Dramatic Speed Lines during Double-Down Spotlight or Million Climax
    if (ddMix > 0.15 || mood === 'million') {
      drawSpeedLines(ctx, w, h, t, doubleDown ? '#ffd652' : '#ffe88a', mood === 'million' ? 0.55 : ddMix * 0.45);
    }

    // 7. Floating golden theater stardust (AmbientMotes)
    stageDust.draw(ctx, w, h, 0.52);

    // 8. Golden starburst celebration flares on liar expose / Double-Down / milestones
    for (const b of bursts) {
      const k = clamp(b.t / b.dur, 0, 1);
      const rad = lerp(18, b.r, 1 - (1 - k) ** 3);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = (1 - k) * 0.68;
      drawStarburst(ctx, cx, h * 0.44, rad, 12, b.color, null, t * 0.9 + k * 0.5);
      ctx.restore();
    }

    // 9. Expanding energy rings (correct / milestone / lock)
    for (const r of rings) {
      if (r.t < 0) continue;
      const k = clamp(r.t / r.dur, 0, 1);
      const rad = lerp(24, Math.max(w, h) * 0.62, 1 - (1 - k) ** 3);
      ctx.save();
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = (1 - k) * 0.68;
      ctx.lineWidth = Math.max(1.5, 7 * (1 - k));
      ctx.beginPath();
      ctx.arc(cx, h * 0.48, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 10. 50:50 Laser slice beams
    for (const l of lasers) {
      const k = clamp(l.t / l.dur, 0, 1);
      const sweep = Math.min(1, k * 2.4);
      ctx.save();
      ctx.globalAlpha = (1 - k) * 0.9;
      ctx.strokeStyle = '#3ff0c3';
      ctx.lineWidth = 6 * (1 - k * 0.6);
      ctx.beginPath();
      ctx.moveTo(0, l.y1);
      ctx.lineTo(w * sweep, l.y2);
      ctx.stroke();
      ctx.strokeStyle = '#ff4da6';
      ctx.lineWidth = 4 * (1 - k * 0.6);
      ctx.beginPath();
      ctx.moveTo(w, l.y1 + 24);
      ctx.lineTo(w * (1 - sweep), l.y2 - 20);
      ctx.stroke();
      ctx.restore();
    }

    // 11. Particles (confetti / sparks) & Floating Callouts
    parts.draw(ctx);
    callouts.draw(ctx, w, h);

    // 12. Kit screen flash
    flashFx.draw(ctx, w, h);

    ctx.restore();
  }

  return {
    resize,
    update,
    draw,
    setTier(n) { tier = Math.max(1, Math.min(4, n | 0)); },
    setMood(m) { mood = m || 'idle'; },
    setFever(on) { fever = Boolean(on); },
    setHeat(on) { heat = Boolean(on); },
    setDoubleDown(on) { doubleDown = Boolean(on); },
    callout,
    burstCorrect,
    burstWrong,
    fireLasers,
    pulseRing,
    clear() { parts.clear(); callouts.clear(); lasers = []; rings = []; bursts = []; doubleDown = false; },
  };
}
