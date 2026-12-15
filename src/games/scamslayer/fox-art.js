// Paper-cut shrine fox. The three tails open out to nine during foxfire.
const ink='#231333', white='#fff9dc';
export function drawFox(c,w,reduced) {
  const f=w.fox, active=f.spirit>0;
  const fur=active?'#18f7cb':'#ff7d19', dark=active?'#0474a7':'#c83838';
  const x=Math.max(36,Math.min(w.W-36,f.x)), y=Math.max(w.top+55,Math.min(w.H-42,f.y));
  c.save();c.lineJoin='round';c.lineCap='round';
  function path(fill,d,stroke=ink,weight=3.8) {
    const p=new Path2D(d);
    c.fillStyle=fill;c.fill(p);
    if(stroke){c.strokeStyle=stroke;c.lineWidth=weight;c.stroke(p);}
  }
  function ring(x,y,r,color,size=4,frac=1){
    c.beginPath();c.arc(x,y,r,-1.571,6.283*frac-1.571);c.strokeStyle=color;c.lineWidth=size;c.stroke();
  }
  if (f.cursor.show) {ring(f.cursor.x,f.cursor.y,28,ink,9);ring(f.cursor.x,f.cursor.y,28,'#fff');}
  c.beginPath(); c.moveTo(f.x,f.y);
  for(const pin of [...f.queue,...f.route]) {
    const p=pin.target&&!pin.target.dead?pin.target:pin;
    c.lineTo(p.x,p.y);
  }
  c.strokeStyle=ink; c.lineWidth=10; c.stroke(); c.strokeStyle='#ffe357';
  c.lineWidth=5;c.setLineDash([11,8]); c.stroke(); c.setLineDash([]);
  for(const p of f.route) if (p.target) ring(p.target.x,p.target.y,p.target.r+7,'#fff56e',5);
  if(!reduced) for(const p of f.tail) {
    c.save();c.translate(p.x,p.y);const a=p.t/.16;c.scale(a,a);
    path(fur,'M-25 0 L-6 -5 L0 -18 L6 -5 L25 0 L5 5 L0 18 L-5 5Z',null);
    c.restore();
  }
  const wave=reduced?0:Math.sin(w.clock*6);
  c.translate(x,y+wave*3); c.scale(f.side,1);
  const count=active?9:3;
  for(let i=0;i<count;i++){
    c.save();c.translate(-15,14);c.rotate(-.4+1.3*i/(count-1)+wave*.12);
    path(fur,'M0 3 Q-30 25 -49 4 Q-56 -4 -62 -4 Q-36 -24 0 -5Z');
    path(white,'M-57 -5 Q-52 -5 -46 3 L-33 9 L-37 2 L-30 1 L-36 -3 L-30 -9 Q-46 -12 -57 -5Z',null);
    c.restore();
  }
  path(dark,'M-20 -9 Q-38 9 -23 24 L-25 33 L-10 33 L-9 25 L8 26 L7 33 L22 33 L22 -9Z');
  path('#ff3665','M15 2 Q-12 13 -44 -7 L-54 1 L-52 -14 Q-17 -3 13 -14 Z');
  path(fur,'M-28 -11 Q-37 -43 -30 -45 L-8 -30 Q0 -33 13 -31 L31 -45 Q38 -40 31 -13 L37 -4 Q27 15 8 17 Q-22 16 -32 0Z');
  path(white,'M-29 -3 Q-15 -9 6 7 Q22 -9 34 -4 Q24 13 8 15 Q-15 14 -29 -3Z',null);
  path(dark,'M-28 -38 L-26 -22 L-16 -28Z M29 -38 L28 -22 L20 -28Z',null);
  path(ink,'M-18 -14 L-4 -9 Q-6 1 -18 -14 M29 -14 L16 -9 Q19 1 29 -14 M2 1 L11 1 Q7 10 2 1',ink,2);
  path(white,'M5 -29 L10 -21 L5 -14 L0 -21Z',null);
  path('#ffcf41','M-2 16 L6 11 L14 16 L6 24Z',ink,2);
  ring(0,2,48,ink,7,.48);
  ring(0,2,48,active?'#5fffdf':'#ffde45',4,.48*(active?f.spirit/4:f.focus));
  c.restore();
}
