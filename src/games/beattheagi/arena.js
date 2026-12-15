// The champion's arena. The stands pick up the colour of whoever dropped last.
const stages = ['#643572','#195f8a','#276c7e','#a44e50','#762e80','#563394'];
export function arena(g, view, L, M, t) {
  const { w, h } = view, b = L.board;
  const horizon = b.y + .55*b.h;
  g.save();
  const lights = g.createLinearGradient(0,0,0,h);
  lights.addColorStop(0,'#0c102d');
  lights.addColorStop(.48,M.limit ? '#8f324f' : stages[M.level] || stages[0]);
  lights.addColorStop(.78,'#241234'); lights.addColorStop(1,'#0f102d');
  g.fillStyle=lights;g.fillRect(0,0,w,h);
  const width = Math.min(w, b.w * 2);
  // Sweeping beams from a circular lighting truss.
  for(let side=-1;side<=1;side+=2) {
    const color = side<0 ? '#ff659e' : '#60ffe1';
    for(let i=0;i<3;i++) {
      const x=w/2+side*width*(.32+i*.1);
      const hit=w/2 + side*width*(.15*Math.sin(t*.65+i) + .13*i);
      g.fillStyle=color+'18';
      g.beginPath();g.moveTo(x,0);
      g.lineTo(hit-width*.24,horizon);g.lineTo(hit+width*.24,horizon);g.fill();
    }
  }
  const recent = M.history.at(-1)?.who;
  const lamp = recent === 1 ? '#ff73b8' : '#62ffde';
  for(let tier=0;tier<3;tier++) {
    const y = horizon + b.h*(.12*tier-.13);
    const lift = Math.max(30,b.h*.46);
    g.fillStyle=['#3d285b','#2c1c48','#1d163d'][tier];
    g.beginPath();g.moveTo(0,y-lift);g.quadraticCurveTo(w/2,y+lift,w,y-lift);g.lineTo(w,h);g.lineTo(0,h);g.fill();
    for(let i=0;i<80;i++) {
      const u = i/79, dy = y - lift * ((2*u-1)**2);
      g.fillStyle = (i+tier)%5 === 0 ? lamp : '#ffe597';
      g.globalAlpha = .4 + .28 * Math.sin(t*2+i*.85);
      g.fillRect(w*u,dy+4,3,4);g.fillRect(w*u+4,dy+13,2,3);
    }
    g.globalAlpha=1;
  }
  // Reflections, stage floor and perspective inlay.
  const top = horizon + b.h * .28;
  const floor = g.createLinearGradient(0,top,0,h);
  floor.addColorStop(0,'#301b45'); floor.addColorStop(1,'#11132a');
  g.fillStyle=floor;g.fillRect(0,top,w,h-top);
  g.strokeStyle='#9a78e94d';g.lineWidth=1;
  for(let i=-16;i<=16;i++){
    g.beginPath();g.moveTo(w/2+i*w*.016,top);g.lineTo(w/2+i*w*.11,h);g.stroke();
  }
  for(let i=0;i<9;i++)g.fillRect(0,top+(h-top)*i*i/82,w,1);
  g.strokeStyle=lamp;g.globalAlpha=.4;g.lineWidth=3;
  g.beginPath();g.ellipse(b.x+b.w/2,b.y+b.h+L.C*.38,b.w*.53,L.C*.41,0,0,Math.PI*2);g.stroke();
  g.restore();
}
