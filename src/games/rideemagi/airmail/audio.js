import { hz, soundtrack } from '../../duet/audio.js';

// "Wish You Were Here" · G major. Three sixteen-bar postcards. The
// skipped eighths leave little holes for the bells on the envelope trails.
// Lower case = middle octave, upper = high. A dash ties two eighths.
const pitch = { a:57,b:59,c:60,d:62,e:64,f:66,g:67,h:69,i:71,
  C:72,D:74,E:76,F:78,G:79,A:81,B:83, s:68, u:65, w:63 };
const chords = {
  G:[43,50,55,59,64], G3:[35,50,55,59,62], G7:[43,50,55,59,65],
  Am:[45,52,55,60,64], A7:[45,52,55,61,64], Bm:[35,42,54,57,62],
  C:[36,43,55,59,64], Cm:[36,43,55,60,63], D:[38,45,54,60,64],
  D3:[42,45,54,57,62], Em:[40,47,55,59,62], E7:[40,47,56,59,62],
  F:[41,48,53,57,64], B7:[35,42,51,57,62], E3:[44,47,56,59,62],
};
const score = [
  // Sunbell Port. A little leap up to the bell tower, then home.
  'G d-gh.ig-', 'Em e---.d-e', 'Am g-h-C-i-', 'D h--.f-e.',
  'Bm d-fg.hi-', 'E7 s--.i-D-', 'Am C-i-h-ge', 'D f---.d-e',
  'G g--hi-g.', 'G3 D---.i-D', 'C E-D-C-i-', 'Cm g---.w-g',
  'G d-g-i-D-', 'A7 E--.h--g', 'D f-h-C-hf', 'G g---..de',
  // Apricot Hills. A squeezebox answers the whistle.
  'C e-g-E-D-', 'G3 i---.h-g', 'Am e-gh.C-i', 'G h-g-d--.',
  'C e-g-E-D-', 'G3 i---.i-D', 'A7 E-F-E-h-', 'D f--..def',
  'G g---ihg.', 'G7 u--.D-i-', 'C C-i-ghge', 'E3 s--.e-s-',
  'Am C--i.h-g', 'D f-h-d-e-', 'G g---hi-D', 'B7 i---.f-w',
  // Moonlight Pier. Minor verse, then the first motif finds the octave.
  'Em e-giD-i.', 'Bm f--.d-f-', 'C g-hi.C-i', 'G3 g---..gd',
  'F u--.h-C-', 'C E---.D-C', 'Am i-h-ge.d', 'D f--..def',
  'G g-hi.Di-', 'Em E---.D-E', 'Am G-A-G-E-', 'D D--.i-h-',
  'C g-C-E-D-', 'Cm C--.g-w-', 'G d-gi.h-g', 'D f---.d-e',
].map(row => {
  const [key,line] = row.split(' ');
  return { h:chords[key], line };
});

function arrange({ master, wave, seat, note, brush }, step) {
  const string = wave(1,.46,.27,.035,.21,.082,.053,.02,.012);
  const upright = wave(1,.72,.25,.065,.1,.06);
  const bell = wave(1,.09,.032,.42,.015,.04,.08);
  const flute = wave(1,.14,.26,.04,.078,.024,.015);
  const reed = wave(1,.72,.44,.29,.21,.13,.05,.02,.041,.036);
  const pluck = seat(-.41), keys = seat(.39);
  const melody = seat(-.09,step*3,.102);
  const chimes = seat(.36,step*4,.13);
  const bells = [3,4,2,4];

  return (measure, i, t, s) => {
    const bar = measure % score.length;
    const { h,line } = score[bar];
    const moon = s.route === 2;
    const festive = s.fever > 0 || s.boost > 0;
    const backbeat = i === 4 || i === 12;
    const answer = (bar % 8 >= 4) !== (s.route === 1);
    const strong = i % 4 === 0;

    if (i === 0 || i === 8) {
      const n = i === 0 ? h[0] : h[1] - (h[1] >= 48 ? 12 : 0);
      note(master,upright,n,t,.57,.136,{from:n+.74,slide:.03,hold:.071});
      note(master,'sine',39,t,.166,.142,{from:57,slide:.057});
      brush(pluck,t,.073,.055,770,340);
      // One long, gently wavering pair of reeds behind each sombre bar.
      if ((moon || bar < 8 || bar >= 40) && !i) {
        note(keys,reed,h[2]+.049,t,step*18,.037,{attack:.28,hold:.7});
        note(pluck,reed,h[3]-.032,t+.026,step*19,.034,{attack:.31,hold:.68});
      }
    }
    if (backbeat) {
      // Fingered triad, fingers landing just a few ms apart.
      for (let k=2;k<5;k++) {
        const at = t + (i === 4 ? k-2 : 4-k) * .009;
        note(pluck,string,h[k],at,.29,.057,{hold:.06});
        if (s.route === 1 || festive)
          note(keys,reed,h[k]+.064,at+.015,.23,.023,{attack:.027,hold:.41});
      }
      brush(keys,t,.18,.11,3600,1800);
      note(keys,'triangle',61,t,.076,.044,{from:65});
    }
    if (i % 2 === 0) {
      brush(pluck,t,.101, strong ? .019 : .034,8500,5400,'highpass',.01);
      const k = i / 2, n = pitch[line[k]];
      if (n) {
        let span = 1;
        while (line[k+span] === '-') span++;
        const len = step*2*(span+.27) - (i%4 ? .048 : 0);
        const level = strong ? .088 : .071;
        if (answer) {
          note(melody,flute,n,t,len,level,{attack:.016,hold:.64,from:n-.57,vibrato:21});
          brush(melody,t,.132,.027,2100,3800,'bandpass',.013);
          if (span > 1) note(keys,flute,n+12.046,t+.013,len,.019,{attack:.026,hold:.43});
        } else {
          note(melody,reed,n,t,len,level*.82,{attack:.027,hold:.55,vibrato:8});
          note(melody,reed,n+.087,t+.01,len,.021,{attack:.032,hold:.41});
          note(chimes,bell,n+12,t,.36,.019);
        }
      }
    }
    if (i%4 === 2) {
      const n = h[bells[(Math.floor(i/4) + measure)%4]] + 12;
      note(keys,string,n,t,.31,moon ? .025 : .038);
      if (s.chain >= 3 || moon) note(chimes,bell,n+12,t,.42,.019);
    }
    if (festive) {
      if (i%4 === 3) note(chimes,string,h[i%3+2]+24,t,.217,.036);
      if (strong) brush(keys,t,.125,.052,8100,3700,'highpass');
      if (i === 7 || i === 14) note(master,upright,h[0]+12,t,.18,.052,{from:h[0]+19});
    }
  };
}

// The five sounds that trace a letter trail are a pentatonic handbell
// run. A perfect address stamps the envelope with a bright extra chord.
const mail = [[67,69,71,74,76], [79,76,74,71,69], [71,74,76,79,74]];
const roofs = [55,59,62,64,67,69,71,74];
function effects(audio, puff) {
  let lastDive = -1, lastGlide = -1;
  const tone = (freq, slide, dur, vol, at=0, type='sine') =>
    audio.tone({freq,slide,dur,vol:.87*vol,at,type,attack:.003,release:dur*.86});
  function bell(note, at, vol, len=.38) {
    const f = hz(note);
    tone(f,null,len,vol,at);
    tone(f*4.04,null,len*.31,vol*.32,at+.002);
    tone(f*2.006,null,len*.63,vol*.23,at);
  }
  function run(notes, start, gap, vol) {
    notes.forEach((n,i) => bell(n,start+gap*i,vol*(1-i*.06),.5));
  }
  function chirp(up) {
    // A two-vowel trill with a brief descending tail.
    const end = up ? 815 : 455;
    for (const k of [1,2]) {
      const vol = k === 1 ? .076 : .024;
      audio.tone({freq:530*k,slide:end*k,dur:.116,vol,at:.014,type:'triangle',attack:.027,release:.023});
      audio.tone({freq:end*k,slide:.72*end*k,dur:.245,vol,at:.117,type:'triangle',attack:.012});
    }
    puff(1830,2400,.189,.03);
  }
  return (e, s) => {
    switch (e.type) {
      case 'dive':
        // Ignore repeated fold/unfold taps within the same gust.
        if (audio.ctx.currentTime-lastDive < .18) break;
        lastDive=audio.ctx.currentTime;
        puff(2550,520,.264,.12);
        tone(572,180,.19,.022);
        break;
      case 'glide':
        if (audio.ctx.currentTime-lastGlide < .22) break;
        lastGlide=audio.ctx.currentTime;
        puff(1680,4750,.275,.061);
        puff(3600,2020,.106,.054,.054);
        break;
      case 'bounce':
        tone(185,87,.106,.156);
        puff(850,490,.152,.136);
        tone(242,132,.082,.063,.041);
        break;
      case 'delivery': {
        const n = roofs[Math.min(roofs.length-1,e.chain-1)], f = hz(n);
        tone(207,80,.126,.136);
        puff(1150,480,.156,.139,.013);
        tone(f*.68,f,.18,.1,.02,'triangle');
        tone(f,null,.324,.056,.063,'triangle');
        bell(n+12,.046,.065,.446);
        if (e.perfect) {
          run(e.chain%2 ? [74,79,83] : [71,74,79],.088,.042,.049);
          if (e.chain >= 2) audio.comboChime(e.chain, { base: 392, vol: .09 });
          puff(4130,6540,.272,.057,.039);
        }
        break;
      }
      case 'slipReady':
        audio.sfx('shimmer', { pitch: 1.08 });
        run([74, 79, 83, 86], 0, .045, .052);
        break;
      case 'boost':
        audio.sfx('fever', { pitch: 1.1 });
        puff(980, 6800, .42, .14);
        run([67, 71, 74, 79, 83, 86], .03, .042, .062);
        break;
      case 'miss':
        puff(1550,730,.141,.082);
        tone(330,220,.166,.039);
        break;
      case 'letter': {
        const n = mail[s.deliveries%3][(s.letters-1)%5];
        bell(n+12,0,.036,.25);
        if (s.fever > 0) bell(n,.021,.031,.224);
        break;
      }
      case 'treat':
        chirp(true);
        run([71,74,79,83],.185,.049,.078);
        break;
      case 'hurt':
        puff(1660,690,.211,.191);
        tone(239,71,.244,.195,.012,'triangle');
        chirp(false);
        break;
      case 'fever':
        run([62,67,71,74,79,83,86,91],.193,.053,.053);
        audio.chord([55,62,71].map(hz),{at:.255,dur:.77,strum:.033,type:'triangle',vol:.042});
        puff(1670,6380,.629,.084,.113);
        break;
      case 'clear':
        if (s.status !== 'won') run([67,71,74,79],0,.092,.082);
        break;
      case 'won':
        run([62,67,71,74,76,74,79],0,.1,.084);
        audio.chord([43,50,59,67,74].map(hz),{at:.59,type:'triangle',dur:1.35,strum:.021,vol:.057});
        chirp(true);
        break;
      case 'lost':
        run([79,74,71,67,62,55],.195,.113,.078);
        tone(196,98,.48,.117,.55,'triangle');
        break;
      case 'select':
        puff(4200,2850,.047,.084);
        bell(71,0,.067,.17);
        bell(79,.049,.067,.25);
        break;
    }
  };
}

export function createScore(audio) {
  return soundtrack(audio,{bpm:132,swing:.261,arrange,effects});
}
