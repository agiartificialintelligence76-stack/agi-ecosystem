// Poster inks and clipped lacquer highlights, in the same world units as
// the hand-painted street. The speaker cones double as a pulse countdown.
const ink='#0e0c22', mint='#59fff4', cream='#fff6ca', pop='#ff4364', gold='#ffb23e';
const tau=Math.PI*2;
function disc(g,x,y,r,color,edge=null,lw=3) {
  g.beginPath(); g.arc(x,y,r,0,tau); g.fillStyle=color;g.fill();
  if(edge){g.lineWidth=lw;g.strokeStyle=edge;g.stroke()}
}
function rect(g,x,y,w,h,r,color,edge=null,lw=3) {
  g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=color;g.fill();
  if(edge){g.lineWidth=lw;g.strokeStyle=edge;g.stroke()}
}
function tape(g,reel) {
  rect(g,-36,-24,72,48,6,pop,ink,5);
  rect(g,-31,-20,62,34,4,cream,ink,2);
  rect(g,-27,-16,54,5,2,gold);
  rect(g,-26,-9,52,18,8,ink);
  for(const x of [-16,16]) {
    disc(g,x,0,7.6,mint);
    disc(g,x,0,4.9,ink);
    for(let i=0;i<5;i++) {
      const a=tau*i/5+reel;
      disc(g,x+Math.cos(a)*5,Math.sin(a)*5,1.6,cream);
    }
  }
  rect(g,-20,14,40,9,3,'#a72949',ink,2);
  for(const x of [-13,13])disc(g,x,18,2.5,ink);
}
function box(g,r,clock) {
  const warning=r.pulse<.72;
  const color=warning?pop:mint;
  rect(g,-61,-76,122,41,10,ink,ink,7);
  rect(g,-56,-71,112,26,5,'#433654',cream,3);
  rect(g,-48,-63,96,23,4,ink);
  g.save();
  g.translate(-93,-35);g.rotate(-.48);
  rect(g,-2,-68,5,69,2,cream,ink);
  disc(g,0,-70,5,pop,ink);
  g.restore();
  const paint=g.createLinearGradient(0,-49,0,45);
  paint.addColorStop(0,cream);paint.addColorStop(.12,gold);
  paint.addColorStop(.58,'#ff7534');paint.addColorStop(1,'#9b254a');
  rect(g,-125,-51,250,109,8,ink,color,3);
  rect(g,-120,-54,240,103,6,r.flash>.21?cream:paint,ink,6);
  rect(g,-96,-49,193,21,3,'#252242',ink,3);
  for(let i=0;i<26;i++) {
    const h=6+4*Math.sin(clock*12+i*.83);
    rect(g,-89+7*i,-32-h,5,h,1,i%8===0?cream:color);
  }
  for(const x of [-73,73]) {
    disc(g,x,9,38,'#385a84',ink,5);
    disc(g,x,9,32,ink,cream,2);
    const kick=warning?Math.sin(clock*17)*4:Math.sin(clock*8)*2;
    disc(g,x,9,24+kick,'#4d385d',color,4);
    disc(g,x,9,14+kick,ink);
    disc(g,x,9,8+kick*.6,'#aab4dc');
    disc(g,x-3,5,3,cream);
    rect(g,x-24,54,48,8,4,color,ink);
  }
  g.save();g.translate(0,8);g.scale(.82,.82);tape(g,clock*6);g.restore();
  for(let i=0;i<r.max;i++)rect(g,(i-r.max*.5)*34+1,-95,32,14,3,i>=r.hp?ink:cream,ink);
  g.beginPath();g.moveTo(-94,-47);g.lineTo(-76,-47);g.lineTo(-58,-29);g.lineTo(-76,-29);g.fillStyle='#ffffff44';g.fill();
}

export function broadcastArt(g,t,camera,clock,text,reduced) {
  const r=t.relay;
  if(!r||(!r.hp&&!r.flash))return;
  g.save();
  g.translate(-camera,0);
  for(const wave of t.ripples) {
    g.save();g.translate(wave.x,475);
    g.transform(wave.face,0,0,1,0,0);
    for(let i=0;i<3;i++) {
      g.beginPath();
      for(let j=0;j<=26;j++)g.lineTo(-14*i+Math.sin(j*2+clock*23)*6,j*7);
      g.strokeStyle=[cream,pop,'#ff335689'][i];g.lineWidth=7;g.stroke();
    }
    g.restore();
  }
  g.translate(r.x,r.y-r.z-37);
  if(!r.hp){
    const u=1-r.flash/.35;
    g.globalAlpha=1-u;
    if(!reduced)for(let i=0;i<21;i++) {
      g.rotate(2.4);
      rect(g,0,60+u*(70+70*Math.sin(i)),9,44,2,i%2?gold:mint,ink);
    }
    g.restore();g.save();text(g,'OFF AIR',r.x-camera,r.y-r.z,44,gold);g.restore();return;
  }
  for(let i=0;i<3;i++){
    const phase=(clock*.83+i/3)%1;
    g.beginPath();g.ellipse(0,76+phase*57,106+46*phase,10,0,0,tau);
    g.strokeStyle='rgba(98,255,233,'+(.67-phase*.6)+')';g.lineWidth=3;g.stroke();
  }
  g.rotate(Math.sin(clock*1.96)*.07);
  box(g,r,clock);
  if(r.pulse<.72) text(g,'JUMP!',0,86,40,cream);
  else if(r.age<2.85) text(g,'HEAVY!',0,86,34,gold);
  g.restore();
}

export function tapeArt(g,t,camera,clock,text,reduced) {
  const held=t.mode==='held';
  const v=t.window>0;
  const tone=v?gold:t.heat?pop:mint;
  g.save();g.translate(-camera,0);
  if(!held && !reduced) {
    for(const offset of [-1,1]){
      for(let i=t.trail.length-1;i>=1;i--) {
        const a=t.trail[i],b=t.trail[i-1];
        g.beginPath();
        g.moveTo(a.x,a.y+offset*14+Math.sin(clock*28+i*.44)*7);
        g.lineTo(b.x,b.y+offset*14+Math.sin(clock*28+(i-1)*.44)*7);
        g.strokeStyle=offset===1?tone:cream;g.lineWidth=10-i*.55;g.stroke();
      }
    }
  }
  g.translate(t.x,t.y-t.z);
  if(v) {
    g.beginPath();g.arc(0,0,71,-Math.PI/2,tau*t.window/.38-Math.PI/2);
    g.lineWidth=12;g.strokeStyle=gold;g.stroke();
    text(g,'HIT!',0,-95,42,cream);
  }
  if(held)g.scale(.72,.72);
  if(t.heat>0)text(g,'×'+(1+t.heat),62,-42,32,cream);
  g.rotate(held?-.26+Math.sin(clock*4)*.11:clock*10);
  if(!held){
    for(let i=0;i<4;i++) {
      g.rotate(Math.PI*.5);
      g.beginPath();g.arc(0,0,50,0,1.13);g.strokeStyle=tone;g.lineWidth=5;g.stroke();
    }
  }
  g.shadowColor=tone;g.shadowBlur=11;
  tape(g,clock*14);
  g.restore();
}
