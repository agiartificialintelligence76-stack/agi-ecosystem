import { hz, soundtrack } from '../../duet/audio.js';

// "Split Rail" · E minor · 146 BPM. The snare cracks in the same
// places as the wheels hitting the track joints. One character per
// eighth note, dots are rests, dashes let the lead bend and sustain.
const pitch = { b:59, c:60, d:62, e:64, f:66, g:67, a:69, B:71, C:72, D:74, E:76, F:78, G:79, A:81, x:63, X:75 };
const harmony = {
  Em:[28,52,55,59], C:[36,52,55,60], Am:[33,52,57,60],
  D:[38,50,54,57], B:[35,51,54,59], G:[31,50,55,59],
  F:[30,54,57,62], A:[33,55,59,64],
};
const parts = [
  // Broken antenna. The octave-up answer is deliberately late.
  'Em .e.g-efg', 'C e--.B-ag', 'Am .aB-D-B-', 'B f--b.xf.',
  'Em .e.g-efg', 'C e--.D-BC', 'D D-E-F-a-', 'B B---..xf',
  // Rain in the express lane
  'Em g--.fe.g', 'D a---f-.d', 'C e--DC-B-', 'B .fx-f-B.',
  'G d-g-B-DB', 'F a--.f-d.', 'Am e-g-a-BC', 'B B----.DX',
  // Main refrain
  'C E--B.G-E', 'D D--a..DF', 'Em G--E.B-D', 'Em E---.EB.',
  'C E--B.G-E', 'D A--FD-a-', 'Am CE--B-ga', 'B f---x-.f',
  'C E--B.G-E', 'D D--a..DF', 'G G--F.D-B', 'F a----fga',
  'Am B-aCE--B', 'C G-E-B-D-', 'B F-X-B-.f', 'B x---..xf',
  // Underpass
  'Em e---....', 'A .....B-a', 'C g---....', 'D ...a..B-',
  'G B---D--B', 'D a--f...a', 'Am e-g-a-gf', 'B x---..xf',
  // Roofline
  'Em E--.B-.g', 'C e.g-C-E-', 'D F--.E-D-', 'B B---.BDX',
  'C E--.B-CE', 'D a--.D-F-', 'B F-X-B-fx', 'Em e---....',
].map(row => {
  const [key, line] = row.split(' ');
  return { key, line, chord:harmony[key] };
});

// Four pointed, syncopated bass figures. The rests leave the big
// beats to the kick, with a pitched slap on the octave jumps.
const groove = [
  'r..ro..f..r.o.f.',
  'r.o.r..f.rr...of',
  'r..f.ro..fr.o..f',
  'r..ro..f..ror.f.',
];

function arrange({ master, wave, seat, note, brush }, step) {
  const reed = wave(1,.71,.51,.35,.33,.18,.12,.035,.093,.09,.064,.06,.031);
  const pulse = wave(1,.26,.39,.2,.16,.16,.09,.08,.08,.056,.035);
  const grit = wave(.9,1,.85,.52,.38,.4,.29,.24,.41,.27,.1,.07,.11,.1,.12,.05,.04,.07,.03,.05,.03);
  const rubber = wave(1,.68,.32,.21,.145,.07,.084,.09,.038,.02);
  const pick = wave(1,.07,.37,.07,.33,.15,.06,.08,.11,.08);
  const lead = seat(-.18,step * 3,.23);
  // A pair of strings share the same overdriven amp. Their beating
  // produces the low fifth which wouldn't fit in either voice alone.
  const c = master.context;
  const guitar = c.createWaveShaper();
  guitar.curve = Float32Array.from({length:1025},(_,i) => .136 * Math.tanh((i/512-1)*24));
  const cabin = c.createBiquadFilter();
  cabin.frequency.value = 2960;
  guitar.connect(cabin).connect(seat(.38,step * 2,.105));
  const organ = seat(-.46);
  const track = seat(.26);
  const hats = seat(-.27);

  return (measure, i, t, s) => {
    const bar = measure % parts.length;
    const { chord, line, key } = parts[bar];
    const bass = chord[0], loop = bar % 4;
    const boss = !!s.boss;
    const train = bar >= 32 && bar < 40 && !boss;
    const lift = s.chain >= 6 || boss || s.overdrive > 0 || s.relayRush > 0;
    const chorus = bar >= 16 && bar < 32;
    const down = i % 4 === 0;
    const fill = bar % 8 === 7;
    const agi = s.hero === 'agi';

    if (i === 0) {
      // Rain sweeping across the carriage. The low layer is wheel noise.
      brush(track,t,step*20,.011,2500,3800,'highpass',.23,.69);
      brush(organ,t,step*20,.024,420,165,'lowpass',.25,.72);
      if (bar % 8 === 0) brush(hats,t,.92,.068,6200,2800,'highpass',.006,.09);
      if (chorus || train || s.district === 2) {
        for (const n of chord.slice(1)) {
          note(organ,reed,n,t,step*21,.023,{attack:.145,hold:.72});
        }
      }
    }
    if (!train || down) {
      const kick = i === 0 || i === 7 || i === 10 || (loop === 1 && i === 3)
        || (boss && i === 14) || (chorus && i === 8);
      if (kick) {
        note(master,'sine',32,t,.266,.242,{attack:.001,from:61,slide:.047});
        brush(master,t,.023,.11,1300,640);
      }
      const back = i === 4 || i === 12;
      if (back || i === 15 && loop === 1 || i === 9 && !loop || fill && i > 12) {
        const v = back ? 1 : fill ? .56 : .32;
        note(master,'triangle',49,t,.172,.117*v,{from:57,slide:.05});
        brush(master,t,.241,.185*v,3430,1300);
        brush(hats,t+.022,.213,.057*v,5100,2600,'highpass');
      }
      const open = i === 6 || i === 14;
      if (i % 2 === 0 || lift && (i === 3 || i === 11 || i === 15))
        brush(hats,t,open ? .16 : .057,open ? .038 : down ? .025 : .019,7600,6100,'highpass');
    }
    if (train || s.district === 1) {
      if (i % 4 === 0 || i % 4 === 3) {
        brush(track,t,.074,.068,770,355);
        note(track,'triangle',41,t,.086,.051,{from:48});
      }
    }

    const hit = groove[loop][i];
    if (hit !== '.' && (!train || i === 0 || i === 7 || i === 10)) {
      const n = bass + (hit === 'o' ? 12 : hit === 'f' ? 7 : 0);
      const length = train ? .75 : groove[loop][i+1] === '.' ? .193 : .099;
      note(master,rubber,n,t,length,hit === 'o' ? .104 : .163,{hold:.46,from:n+.92,slide:.022});
      if (hit === 'o' || lift) note(organ,pick,n+12,t,.143,.037,{from:n+19});
    }

    // Two slightly detuned strings and fret noise, shortened at the
    // palm-muted pickups. The boss turns them into an answering riff.
    if (!train && (i === 0 || i === 7 || i === 10 || ((i === 3 || i === 14) && (chorus || boss || s.echo >= 70)))) {
      const power = bass + 12, len = i === 0 ? .631 : i === 7 ? .28 : .175;
      const v = (lift ? .063 : .048) * (down ? 1 : .78);
      note(guitar,grit,power-.042,t,len,v,{hold:.53,from:power+.83,slide:.023});
      note(guitar,grit,power+7.04,t+.006,len,v*.85,{hold:.52,from:power+7.8,slide:.021});
      if (down || i === 7)
        note(organ,grit,power+12.12,t+.019,len,.038,{hold:.56});
      brush(guitar,t,.062,.041,2590,740);
    }
    if (i % 2 === 0) {
      const k = i/2, n = pitch[line[k]];
      if (n) {
        let span = 1;
        while (line[k+span] === '-') span++;
        const len = step*2*(span+.31);
        const v = (train ? .048 : .061) * (down ? 1 : .83);
        note(lead,agi ? pulse : reed,n,t,len,v,{attack:.013,hold:.67,from:n-(span > 1 ? .54 : .14),vibrato:11});
        if (down || span > 1) note(track,pulse,n+.086,t+.009,len,.027,{attack:.021,hold:.49});
        if (!train)
          note(organ,agi ? reed : pulse,n-12.06,t+.013,len,.043,{attack:.026,hold:.44});
      }
    }
    if ((s.chain >= 4 || boss || bar >= 40) && i % 4 === 3) {
      const high = chord[1 + (i+loop)%3] + (key === 'B' ? 12 : 24);
      note(track,pick,high,t,.175,.027);
    }
  };
}

// Body, metallic crack and a high harmonic are separate. Only a
// well-timed impact gets the climbing tune. Tag hits sound as one
// chord, regardless of the number of enemies they sweep up.
function effects(audio, dust) {
  const tone = (freq, slide, dur, vol, at = 0, type = 'sine', filter) =>
    audio.tone({freq,slide,dur,vol:.90*vol,at,type,filter,attack:.0015,release:dur*.88});
  const chime = (n, at, vol, len) => {
    const f = hz(n);
    tone(f,null,len,vol,at,'triangle');
    tone(f*2.016,null,len*.59,vol*.34,at+.002);
  };
  const burst = (notes, gap, gain, offset = 0) =>
    notes.forEach((n,i) => chime(n,offset+i*gap,gain*(1-i*.05),.46));

  function punch(e, s) {
    if (e.tag) return;
    const snap = s.hero === 'agi', high = e.chain % 3 === 0;
    const v = e.perfect ? .81 : .72;
    dust(high ? 3680 : 2650,920,.121,.26*v);
    dust(1200,510,.157,.188*v,.019);
    tone(high ? 205 : snap ? 166 : 141,43,.177,.231*v);
    tone(snap ? 315 : 231,87,.109,.103*v,.003,'sawtooth',960);
    if (e.kill) {
      dust(1150,270,.284,.185,.038,'lowpass');
      tone(84,29,.287,.108,.021);
    }
    if (e.perfect) {
      const n = [64,67,69,71,74,76,79,81][Math.min(7,e.chain-1)];
      chime(n,.014,.072,.27);
      chime(n+12,.065,.034,.34);
      if (e.driveStreak >= 2 || e.overdrive) audio.comboChime((e.driveStreak || 1) + 1, { base: 440, vol: .11 });
      dust(7100,3500,.182,.063,.01,'highpass');
    }
  }

  return (e, s) => {
    switch (e.type) {
      case 'swing':
        dust(480,4200,.14,.136);
        break;
      case 'miss':
        dust(e.side < 0 ? 980 : 770,2210,.199,.138);
        break;
      case 'hit': punch(e,s); break;
      case 'hurt':
        dust(3000,660,.214,.232);
        tone(190,38,.24,.171);
        tone(171,42,.305,.106,.012,'sawtooth',880);
        tone(388,131,.217,.068,.036,'square',950);
        break;
      case 'ready':
        burst([71,76,83],.058,.075);
        break;
      case 'driveReady':
        audio.sfx('shimmer', { pitch: 1.06 });
        burst([69,76,81,88],.048,.065);
        break;
      case 'overdrive':
        audio.sfx('fever');
        audio.impact(1.45);
        burst([64,71,76,83,88],.038,.085);
        break;
      case 'overdriveEnd':
        audio.fever(false);
        break;
      case 'tag':
        // Reverse sweep followed by a near-unison octave hit.
        tone(92,1240,.215,.095,0,'sawtooth',2290);
        dust(640,6340,.34,.205);
        tone(209,33,.366,.19,.122);
        dust(2150,410,.55,.184,.126);
        dust(6200,1900,.33,.093,.132,'highpass');
        burst([59,64,71,76,83],.044,.077,.087);
        tone(146,82,.57,.093,.199,'triangle');
        break;
      case 'boss':
        // The warning is also a train horn.
        for (const at of [0,.34]) {
          for (const f of [123.47,146.83,184.99])
            audio.tone({freq:f*.96,slide:f,type:'sawtooth',filter:840,vol:.063,dur:at ? .72 : .257,at,attack:.031});
        }
        dust(1400,270,.58,.26,.037);
        break;
      case 'clear':
        burst([52,59,62,64,71,76],.072,.079,.079);
        dust(1300,5300,.58,.115,.064);
        break;
      case 'won':
        burst([52,59,64,67,71,74,76,83,88],.079,.087);
        audio.chord([40,47,55,59,64].map(hz),{at:.457,type:'triangle',vol:.049,dur:1.38,strum:.019});
        dust(5800,1400,.824,.115,.53,'highpass');
        break;
      case 'lost':
        tone(247,54,.54,.13,.17,'sawtooth',870);
        burst([64,59,55,52,47,40],.089,.078,.116);
        break;
      case 'select':
        dust(2600,4400,.041,.082);
        chime(64,0,.085,.124);
        chime(71,.058,.061,.148);
        break;
    }
  };
}

export function createScore(audio) {
  return soundtrack(audio,{bpm:146,arrange,effects});
}
