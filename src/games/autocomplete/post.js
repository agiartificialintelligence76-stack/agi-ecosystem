// A dispatch desk with folded letters and an air-mail border. Drawn at resize only.
export function desk(b, L, w, h) {
  const s = L.pitch, {x,y} = L.board;
  const lamp = b.createRadialGradient(x+2*s,y+3*s,s,x+2*s,y+3*s,Math.max(w,h)*.78);
  lamp.addColorStop(0,'#397466'); lamp.addColorStop(.72,'#19444c'); lamp.addColorStop(1,'#0b253a');
  b.fillStyle=lamp; b.fillRect(0,0,w,h);
  for (let i=0; i<22; i++) {
    b.save(); b.translate(i*217.56%w,i*131.43%h); b.rotate(Math.sin(i*912)*.62);
    b.scale(s,s);
    b.fillStyle='#d5e8d909'; b.fillRect(-1.1,-.72,2.2,1.44);
    b.lineWidth=.022;b.strokeStyle='#e4ffed28'; b.strokeRect(-1.1,-.72,2.2,1.44);
    b.beginPath(); b.moveTo(-1.1,-.72);b.lineTo(0,.28);b.lineTo(1.1,-.72);b.stroke();
    b.strokeStyle='#e4ffed1c';b.beginPath();b.arc(.76,-.36,.24,0,Math.PI*2);b.stroke();
    b.restore();
  }
}
export function border(b,x,y,w,h,s) {
  b.save();
  b.lineWidth = s*.067; b.setLineDash([s*.25,s*.45]);
  for(const [offset, color] of [[0,'#ff7570'],[.35,'#68bfff']]){
    b.lineDashOffset=s*offset; b.strokeStyle=color;
    b.beginPath(); b.moveTo(x+s*.3,y+s*.063);b.lineTo(x+w-s*.3,y+s*.063);
    b.moveTo(x+s*.3,y+h-s*.063);b.lineTo(x+w-s*.3,y+h-s*.063);b.stroke();
  }
  b.restore();
}

export function postal(g,x,y,size,from,t,ready) {
  g.save();g.translate(x-size*.305, y-size*.30);
  const k = size * (.35 + (ready ? .032*Math.cos(t*7) : 0));
  g.scale(k,k);g.rotate(from ? -.16 : .12);
  g.lineWidth=.085;g.strokeStyle='#11253c'; g.lineJoin='round'; g.lineCap='round';
  if (from) {
    g.fillStyle = '#1174d5';g.fillRect(-.52,-.38,1.04,.76);g.strokeRect(-.52,-.38,1.04,.76);
    g.strokeStyle='#fff8ec';
    g.beginPath(); g.moveTo(-.43,-.27); g.lineTo(0,.05);g.lineTo(.43,-.27);g.stroke();
  } else {
    g.fillStyle = '#ef4544';
    g.beginPath();g.arc(0,-.1,.438,Math.PI*.79, Math.PI*2+.21*Math.PI);
    g.lineTo(0,.61);g.closePath();g.fill();g.stroke();
    g.fillStyle='#fff8ec';g.beginPath();g.arc(0,-.12,.18,0,Math.PI*2);g.fill();
  }
  g.restore();
}
