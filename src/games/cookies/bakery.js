import { flickVelocity, GRAVITY } from './physics.js';

export function drawFlick(g,x,y,flick,t) {
  g.save(); g.translate(x,y);
  g.rotate(t*.95);
  for (let i = 0; i < 12; i++) {
    g.rotate(Math.PI/6);
    g.fillStyle = ['#932e62','#e54596','#e58728'][i%3];
    g.fillRect(-2.8,-38,5.6,9);
  }
  g.restore();
  if (!flick) return;
  const v = flickVelocity(flick.dx, flick.dy);
  if (!v) return;
  g.save(); g.translate(x,y);
  for (let i=1; i<=12; i++) {
    const h = i / 26;
    g.fillStyle = '#fcf6b9'; g.strokeStyle = '#672754'; g.lineWidth = 3;
    g.beginPath(); g.arc(v.x*h,v.y*h+.5*GRAVITY*h*h,7-i*.29,0,Math.PI*2); g.fill(); g.stroke();
  }
  g.rotate(Math.atan2(v.y,v.x));
  g.fillStyle = '#ff4d8a'; g.strokeStyle = '#401e50'; g.lineWidth = 3;
  const u = 45 + Math.hypot(v.x,v.y)/12;
  g.beginPath(); g.moveTo(0,-6); g.lineTo(u,-6); g.lineTo(u,-16);
  g.lineTo(u+24,0); g.lineTo(u,16); g.lineTo(u,6); g.lineTo(0,6);g.closePath();g.fill();g.stroke();
  g.restore();
}

// Page-specific window dressings, baked into the existing cached browser frame.
export function bakery(g, site) {
  const colors = site==='recipes' ? ['#fa888b','#ffc8aa','#ffeecd']
    : site==='news' ? ['#7484c1','#bfc7ee','#e0ebff'] : ['#6fbc9d','#c6e6ac','#efefce'];
  g.save();
  g.fillStyle = colors[2]; g.fillRect(0,0,600,900);
  g.fillStyle = '#fffdf4';
  for(let i=0;i<6;i++)g.fillRect(28+i*100,0,49,900);
  g.globalAlpha = .8;
  // Circular skylight, fluffy clouds and a distant row of rooftops.
  g.save();
  g.beginPath();g.arc(300,345,229,0,Math.PI*2);
  g.fillStyle='#b8e9f7';g.fill();g.strokeStyle=colors[1];g.lineWidth=24;g.stroke();g.clip();
  g.fillStyle='#fff8db';g.beginPath();g.arc(417,220,56,0,Math.PI*2);g.fill();
  g.fillStyle='#ffffff';
  for(let i=0;i<7;i++) {
    g.beginPath();g.ellipse(90+i*75,270+Math.cos(i*9)*95,92,24,0,0,Math.PI*2);g.fill();
  }
  for (let i=0;i<9;i++){
    const x=i*84-36, y=360+i*43%86;
    g.fillStyle=i%2?colors[1]:'#ead8d9';g.fillRect(x,y,82,300);
    g.beginPath();g.moveTo(x-4,y);g.lineTo(x+41,y-45);g.lineTo(x+86,y);g.fill();
    g.fillStyle='#fffaf0'; for (let j=0; j<8; j++)g.fillRect(x+15+(j%2)*33,y+18+(j>>1)*37,19,20);
  }
  g.fillStyle='#ffffff';g.fillRect(293,100,14,500);g.fillRect(40,323,520,14);g.restore();
  // Gingham counter, striped canopy and scalloped hem.
  g.fillStyle=colors[1];g.fillRect(0,670,600,230);
  g.fillStyle='#fffaf2a0';
  for(let i=0;i<14;i++){g.fillRect(i*51,670,23,240);g.fillRect(0,670+i*51,600,23);}
  g.fillStyle=colors[0];g.fillRect(0,669,600,8);
  for(let i=0;i<12;i++){
    g.fillStyle=i%2?colors[0]:'#fffcf0';
    g.fillRect(i*50,0,50,52);g.beginPath();g.arc(i*50+25,51,25,0,Math.PI);g.fill();
  }
  g.restore();
}
