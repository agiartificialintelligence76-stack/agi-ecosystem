// Splice room. The photograph is cut into two sleeves of negatives.
// The splice plan depends only on the picture and its position in the pack.
export function splice(id,round) {
  const cols=round<3?2:3,n=cols*2,order=Array.from({length:n},(_,k)=>k);
  let seed=Array.from(String(id)).reduce((a,b)=>(Math.imul(a,33)+b.charCodeAt(0))>>>0,round+1);
  const random=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed*n/4294967296)};
  const tiles=[...order];let swaps=Math.min(n/2,round<1?1:round<6?2:3);
  for(let k=0;k<swaps;k++){
    const a=tiles.splice(random(tiles.length),1)[0],b=tiles.splice(random(tiles.length),1)[0];
    order[a]=b;order[b]=a;
  }
  return {cols,order,swaps,moves:0,selected:-1,focus:-1,done:false,hint:false,parClear:false};
}
export function slide(f,k) {
  if(!Number.isInteger(k)||k<0||k>=f.order.length||f.done)return false;
  const i=f.selected;
  if(i===k){f.selected=-1;return false;}
  if(i<0){f.selected=k;return false;}
  const a=f.order[i];f.order[i]=f.order[k];f.order[k]=a;
  f.selected=-1;f.moves++;f.hint=f.moves>f.swaps;
  f.done=f.order.every((v,j)=>v===j);
  if (f.done) f.parClear = f.moves <= f.swaps && !f.hint;
  return true;
}

export function nextCut(f){
  const i=f.selected;
  return i===-1?f.order.findIndex((v,k)=>v!==k):f.order[i];
}

// Pure Forensic Loupe inspection cue unlocked by a par-or-under splice restore.
export function forensicCue(f, pic) {
  if (!f || !f.done || !f.parClear || !pic) return null;
  const clue = pic.clues?.[0];
  if (clue) return { x: clue.x, y: clue.y, r: Math.max(0.14, Math.min(0.28, (clue.r || 0.12) * 1.45)) };
  return { x: 0.5, y: 0.5, r: 0.22 };
}

export function focusState(run, film) {
  const streak = run?.eagleStreak || 0;
  const mult = streak >= 3 ? 3 : streak >= 2 ? 2 : 1;
  const loupeReady = Boolean(film?.parClear);
  if (loupeReady && streak >= 2) return { ratio: 1, hot: true, text: `EAGLE ×${mult}` };
  if (loupeReady) return { ratio: Math.max(0.5, streak / 3), hot: true, text: 'LOUPE ON' };
  if (streak > 0) return { ratio: Math.min(1, streak / 3), hot: streak >= 2, text: `EAGLE ×${mult}` };
  return { ratio: 0, hot: false, text: 'Focus' };
}

// Rasterize only when the negative changes. Source pictures are never edited.
export function negative(f,img,cv) {
  if(!img || f.done)return img;
  const c=cv.getContext('2d');
  const mx=Math.min(1,1100/Math.max(img.width,img.height));
  cv.width=Math.round(img.width*mx);cv.height=Math.round(img.height*mx);
  const w=cv.width/f.cols,h=cv.height/2;
  const ink='#1f1016',cream='#fff2cb',amber='#ff972e';
  f.order.forEach((v,k)=>{
    const x=k%f.cols*w,y=Math.floor(k/f.cols)*h,sel=f.selected===k;
    c.save();c.translate(x,y);
    c.fillStyle=ink;c.fillRect(0,0,w+1,h+1);
    c.drawImage(img,v%f.cols*img.width/f.cols,Math.floor(v/f.cols)*img.height/2,img.width/f.cols,img.height/2,3,3,w-6,h-6);
    if(sel){c.fillStyle='#ffbc3844';c.fillRect(2,2,w-4,h-4)}
    const s=Math.min(w,h)/100;
    c.scale(s,s);const W=w/s,H=h/s;
    c.lineWidth=sel?3:1;
    c.strokeStyle=sel?amber:f.focus===k?cream:'#351924';
    c.strokeRect(1.5,1.5,W-3,H-3);
    const band=f.hint?16:10;
    c.fillStyle=ink;c.fillRect(0,H-band,W,band);
    c.fillStyle=sel?amber:cream;
    for(let j=5;j<W-2;j+=10)c.fillRect(j,H-6,5,3);
    c.fillStyle=sel?amber:ink;c.fillRect(0,0,17,14);
    c.fillStyle=sel?ink:cream;c.font='bold 10px monospace';c.fillText((k+1).toString().padStart(2,'0'),2,10);
    if(f.hint){
      c.fillStyle=v===k?'#74ffb4':amber;c.font='bold 8px monospace';
      c.fillText('FRAME '+(v+1).toString().padStart(2,'0'),4,H-8);
    }
    c.restore();
  });
  return cv;
}
