// A deep pond. Floating pads are baked into the sky buffer, only the water rings move.
export function pond(canvas, w, h) {
  const g = canvas.getContext('2d');
  g.save(); g.setTransform(canvas.width/w, 0, 0, canvas.height/h, 0, 0);
  const night = g.createLinearGradient(0, 0, w, h);
  night.addColorStop(0, '#196e72'); night.addColorStop(.37, '#142951');
  night.addColorStop(.69, '#131735'); night.addColorStop(1, '#1b5658');
  g.fillStyle = night; g.fillRect(0,0,w,h);
  for (let i=0; i<26; i++) {
    const size = 18 + (i * 89 % 43);
    g.save(); g.translate(i*229.33 % w, i*97.54 % h);
    g.rotate(i*1.618); g.scale(size,size);
    g.beginPath(); g.moveTo(0,0); g.arc(0,0,1,.2,6.03); g.closePath();
    g.fillStyle = i % 2 ? '#2a877259' : '#28757866'; g.fill();
    g.strokeStyle = '#8defad35'; g.lineWidth = .04; g.stroke();
    for (let a=.8; a<6; a+=.63) {
      g.beginPath(); g.moveTo(0,0); g.lineTo(.86*Math.cos(a), .86*Math.sin(a)); g.stroke();
    }
    if (i % 4 === 0) {
      for (let j=0; j<8; j++) {
        g.rotate(Math.PI/4); g.fillStyle = j%2 ? '#ff91be88' : '#ffe2ee99';
        g.beginPath(); g.ellipse(0,.21,.1,.23,0,0,Math.PI*2); g.fill();
      }
    }
    g.restore();
  }
  g.restore();
}
export function ripples(g, L, t) {
  g.save();
  for (let i=0; i<17; i++) {
    const x = 131.46*i % L.W, y = (i*217.13+59)%L.H;
    const a = (t*.25 + i*.29)%1;
    g.strokeStyle = '#c4ffe8'; g.lineWidth = 1.2; g.globalAlpha = (1-a)*.26;
    g.beginPath(); g.ellipse(x,y,7+a*42,3+a*24,0,0,Math.PI*2); g.stroke();
    g.globalAlpha = .75; g.fillStyle = '#fff9ae';
    g.beginPath(); g.arc(x + Math.cos(t+i)*9,y + Math.sin(t+i)*14,2,0,Math.PI*2); g.fill();
  }
  g.restore();
}
export function petals(g, x, y, s, t) {
  g.save(); g.translate(x,y); g.scale(s,s);
  g.rotate(t*.36);
  g.lineWidth = .032; g.strokeStyle = '#2e1d46';
  for (let i=0; i<8; i++) {
    g.rotate(Math.PI/4);
    g.fillStyle = i%2 ? '#ffc832' : '#fff7ab';
    g.beginPath(); g.ellipse(0,.385,.092,.127+.022*Math.sin(3*t),0,0,2*Math.PI); g.fill(); g.stroke();
  }
  g.restore();
}
