// "The light on the other shore" / a waltz for SINGULARITY.
// The Kit owns the context, the two volume controls and suspension.
// A bar holds six eighth notes. Uppercase is the upper octave, a dash
// continues the note and a dot leaves room for the player to answer.
const NOTES = { c:60,d:62,e:64,f:65,g:67,a:69,b:71,C:72,D:74,E:76,F:77,G:79,A:81,B:83 };
const CHORDS = {
  C: [36,55,60,64], B: [35,55,59,62], Am: [33,52,57,60],
  G: [43,55,59,62], Em: [40,55,59,64], F: [41,53,57,60],
  C3: [40,55,60,64], Dm: [38,53,57,62], E7: [40,56,59,62],
  G4: [43,55,60,62], D7: [38,54,57,60], Fm: [41,53,56,60],
};
const SCORE = [
  // Lanterns. The little skipping fourth in the first bar returns
  // after the tide turns, this time with a longer, higher answer.
  'C g-C-ED','B D--b-g','Am a---eg','Em b---.g',
  'F a-C-ED','C3 C--g-e','Dm f-a-gf','G d---.e',
  'C g-C-ED','B D-g-bD','Am E--G-E','Em b---.g',
  'F a--C-g','C3 e--g-e','Dm d-ac-d','G4 g---..',

  // The climb.
  'Am e-aaCe','Em g--b-D','F C--a-C','G b---dg',
  'Am a-CE-G','C3 E--D-C','D7 a--d-a','G b---..',
  'Am e-a-CE','Em G--EDb','F C-a-CF','C3 E---.g',
  'Dm a--a-D','Em b--g-b','F C-D-EG','G D---..',

  // The tide recedes. A quiet answer an octave lower.
  'C e---..','B ...d-g','Am c---..','G ...b-g',
  'F a---fg','C3 e--c-e','Dm f---..','E7 .d-e-b',
  'Am a--e-g','Em b---..','F a-f-ag','C3 e---.c',
  'Dm d-f-aC','Em b--g-D','F C---a-','G g---..',

  // The second light is the reflection of the first.
  'C g-C-EG','B D--b-g','Am a-CE-A','Em G-E-Db',
  'F a-C-FE','C3 E--C-g','Dm a-C-Da','G b---.e',
  'C g-C-ED','B D--b-g','Am a---eg','Em b---.g',
  'F a-C-EF','Fm f--C-D','C C---..','G4 ...d-e',
].map(bar => {
  const [chord, melody] = bar.split(' ');
  return { harmony: CHORDS[chord], melody };
});
const EIGHTH = 30/108;
const hz = note => 440 * 2 ** ((note-69)/12);

function waltz(state) {
  let timer, master;
  function stop() {
    clearTimeout(timer);
    if (!master) return;
    const node = master;
    node.gain.setTargetAtTime(0, node.context.currentTime, .009);
    setTimeout(() => node.disconnect(), 100);
    master = null;
  }

  function start(audio) {
    stop();
    const ctx = audio.ctx;
    if (!ctx) return;
    master = ctx.createGain();
    master.connect(audio.musicBus());

    // Only the melody casts a reflection. A single repeat on the
    // far bank leaves the bass and the catch sounds dry and precise.
    function seat(side) {
      if (!ctx.createStereoPanner) return master;
      const pan = ctx.createStereoPanner();
      pan.pan.value = side;
      pan.connect(master);
      return pan;
    }
    const melody = ctx.createGain();
    melody.connect(seat(-.13));
    const echo = ctx.createDelay(), wet = ctx.createGain();
    echo.delayTime.value = EIGHTH * 1.5;
    wet.gain.value = .16;
    melody.connect(echo).connect(wet).connect(seat(.49));
    const left = seat(-.43), right = seat(.34);
    const wave = (...partials) => ctx.createPeriodicWave(
      new Float32Array(partials.length+1), Float32Array.of(0,...partials));
    const flute = wave(1,.14,.26,.035,.072,.018,.03);
    const bass = wave(1,.42,.12,.06);
    const harp = wave(1,.55,.1,.24,.08,.028,.02);
    const bow = wave(1,.56,.26,.24,.17,.14,.12,.08);
    const celesta = wave(1,.04,.05,.52,.05,.02,.08);

    function note(bus, shape, pitch, time, len, level, attack=.004, hold=.05) {
      const osc = ctx.createOscillator(), env = ctx.createGain();
      osc.setPeriodicWave(shape);
      osc.frequency.value = hz(pitch);
      env.gain.setValueAtTime(0,time);
      env.gain.linearRampToValueAtTime(level,time+attack);
      env.gain.linearRampToValueAtTime(.76*level,time+Math.max(attack,len*hold));
      env.gain.exponentialRampToValueAtTime(.00001,time+len);
      osc.connect(env).connect(bus);
      osc.start(time);
      osc.stop(time+len+.008);
    }

    function step(tick, time) {
      const bar = Math.floor(tick/6), beat = tick%6;
      const { harmony: h, melody: line } = SCORE[bar%SCORE.length];
      const { stage, chain, frenzy, syzygy } = state;
      const lowTide = bar%64 >= 32 && bar%64 < 48;
      const strong = beat%2 === 0;
      const answer = Math.floor(bar/64)%2;
      const flow = frenzy || syzygy || chain >= 3;
      const lift = frenzy || syzygy || chain >= 7;
      const n = NOTES[line[beat]];
      if (n) {
        let beats = 1;
        while (line[beat+beats] === '-') beats++;
        const length = EIGHTH*(beats+.45);
        const level = (strong ? .069 : .052)*(lowTide ? .71 : 1);
        // Swap the soloists on alternate passes through the song.
        if (answer !== Number(lowTide)) {
          note(melody,harp,n,time,length+.24,level,.003);
          note(melody,celesta,n+12,time,.42,.012);
        } else {
          note(melody,flute,n,time,length,level,.023,.51);
          if (beats >= 2) note(right,flute,n+.045,time+.01,length,.014,.09,.37);
        }
        if (stage >= 3 && beat === 0 && bar%2 === 0)
          note(left,celesta,n+12,time+.009,.96,.018);
      }
      if (beat === 0) {
        note(master,bass,h[0],time,1.53,.095,.012,.23);
        if (stage >= 1) note(right,bow,h[1],time,1.93,.031,.35,.62);
        if (stage >= 4) note(left,bow,h[2]-.05,time+.03,1.82,.022,.36,.6);
      }
      if (beat===2 || beat===4) {
        const v = beat===2 ? .039 : .031;
        note(left,harp,h[beat===2?1:2],time,.73,v);
        note(left,harp,h[3],time+.014,.64,v);
      }
      if (stage >= 2 || flow) {
        if (!strong) {
          const pick = beat===1 ? 2 : beat===3 ? 3 : 1;
          note(right,harp,h[pick]+12,time+.008,.59,flow ? .034 : .021);
        }
        if (lift && beat===4) note(master,bass,h[0]+12,time,.44,.047);
      }
      if ((stage===5 || lift) && bar%4===3 && beat>=3)
        note(right,celesta,h[beat-2]+24,time,.78,.021);
      if ((frenzy || syzygy) && !strong)
        note(left,harp,h[1]+12,time+EIGHTH/2,.19,.027);
      if (syzygy && beat%3===0)
        note(right,celesta,h[2]+24,time+EIGHTH/3,.28,.024);
    }

    let next=ctx.currentTime+.05, tick=0;
    function schedule() {
      if (ctx.state==='closed') return;
      if (ctx.state==='running') {
        const t=ctx.currentTime;
        // A suspended tab or a slow frame must never dump old notes
        // into the current beat. Keep time even with music turned off.
        if (next<t) {
          const skipped=Math.ceil((t-next)/EIGHTH);
          next+=skipped*EIGHTH;
          tick+=skipped;
        }
        while (next<t+.19) {
          if (audio.settings.music) step(tick,next);
          next+=EIGHTH;
          tick++;
        }
      }
      timer=setTimeout(schedule,ctx.state==='running'?55:180);
    }
    schedule();
  }
  return { start,stop };
}

// A collision has two pitches. The lower one climbs with the volley,
// while a newly lit crystal answers in its own fixed, higher voice.
const CRYSTAL = [72,74,76,79,81];
const STEPS = [60,64,67,69,72,74,76,79];
export function createCarillon(audio) {
  const state = { stage:0, chain:0, frenzy:false, syzygy:false };
  const music = waltz(state);
  let quietMiss = false;
  const tone = opts => audio.tone(opts);
  const brush = (from,to,dur,vol,at=0) => audio.noise({
    filter:from, slideFilter:to, dur, vol, at, type:'bandpass', q:.78,
  });
  function chime(n, at=0, vol=.067, dur=.47) {
    const freq=hz(n);
    tone({freq,vol,dur,at,type:'sine',attack:.002,release:dur-.014});
    tone({freq:freq*3.987,vol:vol*.29,dur:dur*.29,at,type:'sine',attack:.001});
  }
  const run = (notes,gap,vol=.061,offset=0) =>
    notes.forEach((n,i)=>chime(n,offset+i*gap,vol*(1-.055*i),.49+.06*i));
  function mallet(n, vol, at=0, dur=.23) {
    const f=hz(n);
    tone({freq:f,vol,dur,at,type:'triangle',attack:.002,filter:f*3.4,release:dur*.9});
  }
  function impact({caught,full,j,chain,fresh}) {
    if (!caught) {
      // Someone browsing the factory may let the comet drift for
      // minutes. Sound the break in the volley just once.
      if (!quietMiss) {
        tone({freq:330,slide:156,vol:.062,dur:.16,type:'triangle',filter:830});
        brush(900,350,.23,.047);
      }
      quietMiss=true;
      return;
    }
    quietMiss=false;
    const note = STEPS[Math.min(STEPS.length-1,chain-1)];
    tone({freq:185,slide:78,vol:.118,dur:.088,attack:.001});
    brush(3450,1440,.042,.063);
    if (full) {
      mallet(48,.135,0,.72);
      run([67,72,76,79,86,84],.069,.097);
      audio.chord([hz(60),hz(67),hz(76)],{at:.35,type:'triangle',vol:.042,dur:.94,strum:.013,attack:.066});
      brush(1150,5900,.66,.083);
      return;
    }
    mallet(note,.109);
    if (fresh) chime(CRYSTAL[j],.033,.087,.66);
    if (chain>=3) chime(note+12,.084,.039,.27);
    if (chain>=7 && chain%4===0) chime(CRYSTAL[j]+12,.142,.039,.45);
  }

  return {
    music,impact,
    setState({stage,chain,frenzy,syzygy=false}) {
      state.stage=stage;
      state.chain=chain;
      state.frenzy=frenzy>0;
      state.syzygy=Boolean(syzygy);
    },
    tap(streak=0) { mallet(STEPS[Math.min(7,streak)],.07,0,.095); },
    build(tier,many=false) {
      const key=STEPS[tier%5]+(tier>=5?12:0);
      brush(960,1750,.045,.06);
      mallet(key-12,.094,0,.155);
      mallet(key,.076,.045,.184);
      if (many) chime(key+7,.105);
    },
    milestone() { run([72,79,76,84],.064,.081); },
    upgrade() {
      brush(450,5100,.34,.086);
      mallet(55,.11,0,.3);
      run([67,71,76,79],.053,.069,.08);
    },
    nope() { mallet(55,.059,0,.081); mallet(52,.046,.071,.105); },
    eurekaAppear() { run([81,88,86,81],.116,.05); },
    eureka(frenzy) {
      brush(1200,6200,.55,.096);
      run(frenzy?[69,76,81,84,88]:[79,76,72,67,72],.079,.087);
    },
    frenzyEnd() { run([79,74,72],.096,.044); },
    line() { mallet(76,.033,0,.09); mallet(79,.033,.077,.117); },
    stage() {
      brush(480,5400,.8,.092);
      run([67,72,76,74,79,84],.105,.074);
      audio.chord([hz(48),hz(55),hz(64)],{at:.49,dur:1.15,vol:.054,type:'triangle',attack:.09});
    },
    perk() { run([72,76,79,84],.084,.067); },
    ascend() {
      // The fold resolves at 1.35 seconds, right on the new mind.
      brush(380,6150,1.34,.128);
      tone({freq:131,slide:49,type:'sine',dur:1.35,vol:.139,attack:.18});
      run([84,81,79,76,74,72,69,67],.096,.054,.06);
      audio.chord([48,55,64,71,76].map(hz),{at:1.35,type:'triangle',vol:.049,dur:1.85,strum:.046,attack:.085});
      run([72,79,84],.164,.057,1.35);
    },
    select() { mallet(67,.051,0,.061); mallet(72,.05,.04,.083); },
  };
}
