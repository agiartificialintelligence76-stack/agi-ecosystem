// The cabinet alphabet is deliberately narrow so the entire name can
// stay on one line. Draw a silhouette first, then several offset strikes
// of the same type for the dark keyline, bevel and painted face.
const type = {
  S: ['0111110','1111111','1100011','1100000','1111100','0111110','0000111','0000011','1100011','1111111','0111110'],
  I: ['1111','1111','0110','0110','0110','0110','0110','0110','0110','1111','1111'],
  N: ['1100011','1110011','1110011','1111011','1111011','1101111','1101111','1100111','1100111','1100011','1100011'],
  G: ['0111110','1111111','1100011','1100000','1101111','1101111','1100011','1100011','1100011','1111111','0111110'],
  U: ['1100011','1100011','1100011','1100011','1100011','1100011','1100011','1100011','1100011','1111111','0111110'],
  L: ['110000','110000','110000','110000','110000','110000','110000','110000','110000','111111','111111'],
  A: ['0011100','0111110','1110111','1100011','1100011','1111111','1111111','1100011','1100011','1100011','1100011'],
  R: ['1111110','1111111','1100011','1100011','1100011','1111110','1111100','1101110','1100111','1100011','1100011'],
  T: ['11111111','11111111','00011000','00011000','00011000','00011000','00011000','00011000','00011000','00011000','00011000'],
  Y: ['11000011','11000011','11000011','01100110','01111110','00111100','00011000','00011000','00011000','00011000','00011000']
};

export function wordmark(){
  const canvas=document.createElement('canvas');
  const stamp=[];
  let x=6;
  for(const letter of 'SINGULARITY'){
    const matrix=type[letter];
    matrix.forEach((row,y)=>{
      const slant=Math.round((10-y)*.26);
      for(let i=0;i<row.length;i++) if(row[i]==='1')stamp.push([x+i*2+slant,y*2+5]);
    });
    x+=2*matrix[0].length+2;
  }
  canvas.width=x+6;
  canvas.height=38;
  canvas.className='sg-wordmark';
  canvas.setAttribute('aria-hidden','true');
  const c=canvas.getContext('2d');
  const strike=(offset,spread,color)=>{
    c.fillStyle=color;
    for(const [x,y] of stamp)c.fillRect(x-spread,y+offset-spread,2+2*spread,2+2*spread);
  };
  for(let i=5;i>=0;i--)strike(i,3,'#100c31');
  for(let i=4;i>=0;i--)strike(i,2,'#673779');
  for(let i=3;i>=0;i--)strike(i,1,'#241544');
  strike(3,0,'#b53258');
  strike(2,0,'#ea4c37');
  strike(1,0,'#f78232');
  for(const [x,y] of stamp){
    c.fillStyle=y<9?'#fffde8':y<15?'#fff2ad':y<19?'#ffe160':y<23?'#ffc036':'#ff9e24';
    c.fillRect(x,y,2,2);
  }
  for(const [a,b] of [[14,5],[63,9],[x-11,24]]){
    c.fillStyle='#fff';
    c.fillRect(a-3,b,7,1);c.fillRect(a,b-4,1,9);c.fillRect(a-1,b-1,3,3);
    c.fillStyle='#ffdf80';c.fillRect(a-3,b-3,1,1);c.fillRect(a+3,b+3,1,1);
  }
  return canvas;
}
