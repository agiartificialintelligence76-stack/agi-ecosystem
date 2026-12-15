// Enamel signs, letter wagons and a tiny red steam engine with a gold whistle.
const ink='#21143e', paper='#fff6cf', red='#ff4668', mint='#46ffe0', gold='#ffbc37';
function box(c,x,y,w,h,r,color,l=1.35){
  c.beginPath();c.roundRect(x,y,w,h,r);
  c.fillStyle=color;c.fill();if(l){c.lineWidth=l;c.strokeStyle=ink;c.stroke();}
}
function wheel(c,x,y,r,color){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
}
export function railArt(c,S,X,Y,s,still){
  const f=S.express, t=still?0:S.clock;
  for(const [i,st] of f.stops.entries()){
    c.save();c.translate(X(st.x),Y(st.y));c.scale(s/20,s/20);
    if(st.served)c.globalAlpha=.68;
    box(c,-8,-10,3.5,19,1.5,paper);
    box(c,-10,6,17,4,1.5,st.served?mint:gold);
    c.translate(0,st.served?0:Math.sin(t*5+i)*1.5);
    box(c,-7,-17,20,19,3,st.served?mint:red,2);
    c.fillStyle=st.served?ink:paper;c.font='900 13px "AK Display",sans-serif';
    c.textAlign='center';c.textBaseline='middle';
    c.fillText(st.served?'✓':String(i+1),3,-7);
    if(!st.served&&f.cars>=2){
      c.strokeStyle=gold;c.lineWidth=2;c.beginPath();c.arc(1,-3,16+Math.sin(t*6)*1.7,0,Math.PI*2);c.stroke();
    }
    c.restore();
  }
  for(let i=f.cars;i>=1;i--){
    const p=f.history[Math.min(f.history.length-1,i*5)];
    c.save();c.translate(X(p.x),Y(p.y));c.scale(s/21,s/21);
    c.rotate(p.dir%2 ? 0 : Math.PI/2);
    box(c,-10,-6,20,14,3,gold);
    box(c,-8,-8,16,13,2,paper);
    c.lineWidth=1.6;c.strokeStyle=red;c.beginPath();c.moveTo(-8,-7);c.lineTo(0,0);c.lineTo(8,-7);c.stroke();
    wheel(c,-5,8,2,ink);wheel(c,5,8,2,ink);
    c.restore();
  }
}
export function wheels(c,S,x,y,s,still){
  const f=S.express, p=S.player, t=still?0:S.clock;
  c.save();c.translate(x,y);c.scale(s/20,s/20);
  if(p.inv && !still) c.globalAlpha=.74+.26*Math.cos(t*14);
  if(f.rush || S.enc){
    c.lineWidth=3;c.strokeStyle=f.rush?gold:mint;c.beginPath();c.arc(0,0,16,0,Math.PI*2);c.stroke();
  }
  if(p.dir===3)c.scale(-1,1);
  else if(p.dir!==1)c.rotate((p.dir-1)*Math.PI/2);
  for(let i=0;i<3;i++){
    const a=(t*2+i*.333)%1;
    c.globalAlpha=.9-a*.83;
    wheel(c,6-10*a,-12-12*a,2+a*2,paper);
  }
  c.globalAlpha=1;
  const color=f.rush?gold:red;
  box(c,-13,-11,13,18,2,color);
  box(c,-15,-13,17,4,2,paper);
  box(c,-10,-8,8,8,2,mint);
  box(c,3,-11,6,10,1,ink);
  box(c,1,-12,10,4,1,gold);
  box(c,-3,-5,16,11,4,color);
  wheel(c,12,-2,3,paper);
  box(c,-14,4,29,5,2,gold);
  for(const q of [-8,6]){
    wheel(c,q,8,5,ink);wheel(c,q,8,3,paper);wheel(c,q+Math.sin(16*t),8+Math.cos(16*t),1.4,ink);
  }
  c.restore();
}
