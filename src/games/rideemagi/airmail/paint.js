// The inset-shadowed paper, seals and ink used on both the town and the HUD.
export const INK='#412743', PAPER='#fff8dd', RED='#ed3f37', NAVY='#142f55', SUN='#ffcf3b';
export const PI=Math.PI, TAU=PI*2;
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(v,b));

export function palette(seed) {
  // Art dice are deliberately separate from the course generator.
  let n=seed|0;
  return (ceiling=1)=>{ n=(Math.imul(1664525,n)+1013904223)>>>0; return ceiling*n/4294967296; };
}
export function stamp(width,height,dpr,paint){
  const paper=document.createElement('canvas');
  paper.width=Math.ceil(width*dpr);
  paper.height=Math.ceil(height*dpr);
  const c=paper.getContext('2d');
  c.scale(dpr,dpr); c.lineJoin='round'; c.lineCap='round';
  paint(c);
  return paper;
}
function ink(c,fill,stroke,w,p){
  if(fill){c.fillStyle=fill; if(p)c.fill(p);else c.fill();}
  if(stroke){c.strokeStyle=stroke; c.lineWidth=w; if(p)c.stroke(p);else c.stroke();}
}
export function poly(c,fill,list,stroke,width=1) {
  c.beginPath(); c.moveTo(list[0],list[1]);
  for(let i=2;i<list.length;i+=2)c.lineTo(list[i],list[i+1]);
  if(fill)c.closePath();
  ink(c,fill,stroke,width);
}
export function curve(c,fill,str,stroke,width=1){
  ink(c,fill,stroke,width,new Path2D(str));
}
export function box(c,color,x,y,w,h,r=0,edge,line=1){
  if(!r && !edge){ c.fillStyle=color; c.fillRect(x,y,w,h); return; }
  c.beginPath(); c.roundRect(x,y,w,h,r); ink(c,color,edge,line);
}
export function oval(c,color,x,y,w,h=w,edge,line=1){
  c.beginPath(); c.ellipse(x,y,w,h,0,0,TAU);ink(c,color,edge,line);
}
export function line(c,col,width,...list){poly(c,null,list,col,width);}
export function shine(c,x,y,r,color=PAPER) {
  poly(c,color,[x,y-r,x+r*.24,y-r*.23,x+.82*r,y,x+r*.24,y+r*.18,x,y+r,x-r*.22,y+.22*r,x-.85*r,y,x-.25*r,y-.19*r]);
}
export function gradient(c,y,h,...colors) {
  const g=c.createLinearGradient(0,y,0,y+h);
  colors.forEach((f,i)=>g.addColorStop(i/(colors.length-1),f));
  return g;
}
export function heart(c,x,y,size,fill,edge=INK,width=2){
  c.save(); c.translate(x,y); c.scale(size/19,size/19);
  curve(c,fill,'M0 8L-6 3Q-12 -2 -8 -7Q-4 -11 0 -6Q5 -11 8 -7Q12 -3 7 3Z',edge,width);
  curve(c,'#fff9debd','M-7 -3Q-6 -8 -3 -6Q-5 -2 -7 -3Z');
  c.restore();
}
export function envelope(c,x,y,w,tilt=0){
  c.save(); c.translate(x,y); c.scale(w/40,w/40); c.rotate(tilt);
  box(c,'#ffc472',-20,-14,40,28,3,INK,2.7);
  poly(c,'#ffe29a',[-19,12,0,-2,19,12]);
  line(c,'#cc8652',1.5,-19,11,0,-2,19,11);
  box(c,'#ffeece',-19,10,38,2,1);
  curve(c,PAPER,'M-19 -11L-3 1Q0 4 3 1L19 -11L19 -13H-19Z');
  curve(c,null,'M-19 -11L-3 1Q0 4 3 1L19 -11',INK,1.5);
  heart(c,0,1,14,RED,'#963247',1.9);
  c.restore();
}
export function label(c,text,x,y,size,align='center',color=PAPER,outline=INK,w=4,rounded=false){
  c.font=rounded?'800 '+size+'px "M PLUS Rounded 1c",sans-serif':'400 '+size+'px "Mochiy Pop One",sans-serif';
  c.textAlign=align;c.textBaseline='middle';
  if(outline){ c.strokeStyle=outline; c.lineWidth=w; c.strokeText(text,x,y); }
  c.fillStyle=color; c.fillText(text,x,y);
}
