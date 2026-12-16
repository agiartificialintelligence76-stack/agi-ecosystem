// A cabinet of miniature machines. Each drawing has room for a one-pixel
// silhouette inside its 24 px tile. Dots are clear and # is an interior seam.
// Each ramp goes from the darkest shade to the lit face and the highlight.
const dyes = {
  '#': '#141331', i: '#2c2558', s: '#504179', l: '#8f7fba', w: '#d1c8fe', W: '#fff9de',
  v: '#5530af', p: '#8652f4', P: '#b58fff', V: '#e9bbff',
  b: '#254797', c: '#3875e3', B: '#65b7ff', C: '#abeaff',
  t: '#156269', g: '#15ae95', m: '#48f3c3', M: '#c5ffdd',
  o: '#99422f', r: '#f4732e', a: '#ffb233', y: '#ffe362',
  d: '#99355e', h: '#ec457f', H: '#ff999d', L: '#ffce94',
};

const drawings = {
  // Spark Notebook, gold spiral and a ribbon for the newest entry.
  0: `
....yyyWWWWWWWWWWyya
...aPVlvppppppppyayr
...aPplvppppppppvyaa
.yyaypvpppppVpppppva
.WaaovpppppWyWpppvvr
...aPppppppWyWppppva
...aPpppppWWyyWpppva
.yyaypppWWWyyyyaWppa
.WaaovpppWyyyaaWppva
...aPpppppWyaaWppvva
...aPppppppWaWppvPva
.yyaypppppppWppvPPva
.WaaovppppppppvPPpva
...aPppppppppvPPppva
...aPppppppvvPPppvva
...aPpppppppppppvyar
...oaavvvvvvvvvvryo
....oLWWWWWWWWWWWWW
....oLLLwLLLmgtLLwL
....ovvvvvvimgtivvva
............m.t`,
  // Gaming Rig, smoked side window and a color wheel fan.
  1: `
...WWWWWWWWWCCCCCC
..CCBBBBBBCCBBBBBwW
.BBBWWWWWWWWWWWWWwb
.BwiiiiiiiiWWWmgtws
.BwiCVCCBiiwsssssws
.BwiBVPPbiiwiiiiiws
.Bwibpvvbiiw#HVB#ws
.BwibbbbiiiwiHpBiws
.Bwi#ilss##wH##CBws
.Bwiayyrroiwh#W#mws
.Bwisoorrriwh##mgws
.Bwi###bb#iwiraaiws
.BwiMmggi#iwiiiiiws
.Bwi#tgti#iw#MMM#ws
.Bwi#tigW#iw#####ws
.Bwi#hhdi#iwbbbbbws
.BwiHhHhdiiscppphws
.bsiiiiiiiislPPPPws
.bsssssssssslllllls
..siis.....si..siis`,
  // GPU Rack, a second board peeks out behind the pair of turbines.
  2: `
....mmmmmmmmmmmMMMmm
...mggtgtttggtgtgggm
...mWtgttrayaaygtWtg
.lwmgttttttttttttttg
.sliiiiiiiiiiiiiiiii
.llMMMMMMMMMMMMMMMMMm
.llmggggggggggggggggt
.llgttiitttggtttiittg
.llgt#MwB#tgmt#MwB#tg
.llgtP#l#WtgmtP#l#Wtg
.llgtw#W#wtgmtw#W#wtg
.llgtW#l#PtgmtW#l#Ptg
.llgt#BwM#tgmt#BwM#tg
.llgtgiittggmtgiiittg
.llmMgMtggggggggmMmgg
.lsmttttttttttttttttt
.ls...yayaaya.yaaya
......ararraa.raara`,
  // Server Room, latched hot-swap bays.
  3: `
....CCCCCCCCCCCCCC
...CBBBBBBBBBBBBBBw
..CBBcccBBBBBBBBBBbs
.WWWWWWWWWWWWWWWwbs
.Ciiiisiiiisiiiisbs
.CBBmmBBBBBBBCBBcbs
.CbMggbiiiiisiWicbs
.Cbtttbbbbbbbbbicbs
.Ciiiisiiiisiiiisbs
.CBBBBBBBBBBBCCBcbs
.CbyrrbiiiiisiWicbs
.Cbooobbbbbbbbbicbs
.Ciiiisiiiisiiiisbs
.CBBBBBBBBBBBCCBcbs
.CbMggbiiiiisiWicbs
.Cbtttbbbbbbbbbicbs
.Ciiiisiiiisiiiisbs
.CWWwwwCCBBBBBbbccs
.bsssssbbbbbbbbbbbb
..sib........sib`,
  // Datacenter, rooftop cooling coils above a striped glass facade.
  4: `
........WWW
......WWPVPWW
....WWPPPPPVPWW
..WWPVpvvpPPPVVWW
.WPPPvttMttvPPPPVW
WPPPPvMg#gMvPPPPPPW
VWWPPPvmmmvPPPPPWwP
VppWWPPPPPppPPWwppv
VCBppWWPPPPPWWppppv
VccCBppWWPWWpvppCCv
VvvccCBbpWppppCCcbv
VPPpvccbbWvpCCcbvvv
VmmPPpvviWvvcbvvPPv
VggmmPPpiWviviPPmmv
VvvggmmPiWvPPmmggtv
VppvvggmiWvmmggttvv
VyaPPpvviWvggttvvav
ssyaaPPpiWvvvvaayis
..ssyaaPiWvaaayis
....ssyPiWayais
......ssiWais
........sis`,
  // Hyperscale Campus, a sea of lights on the night shift.
  5: `
...........H
...........d
...........s
.........wwww
........wHHHHh
........Wddhhds
........Wyyddhs...M
.....C..Wdyydhs...g
.....b..Wdddyhs..mmg
...CCBw.WyaadHs.mMggg
..CBBbbwWhhhhHs.mitgt
..CibibwWHHHHHs.mgggt
..CyyibwWddhdds.mMggt
..CibibwWydydhs.mgggt
..CbyybwWhhhwiwwwwgtt
..CiiibwWHHWPppppPVgp
..CyyibwWddWyvyvyPppv
..CibibwWdyWavavaPppv
.wwwBBbwWHHWPvPvPPPpv
WLLWWWWWWWWWWwWWwwwwlv
.ssssssssssssssssssss`,
  // Fusion Plant, magnetic confinement chamber around an artificial sun.
  6: `
........yyWWyy
.......yorHHyro
....p..o######o..p
...PVv..CrayrC..VPv
..Ppv...Cayyya..vPpv
.PPv..CayWWWWyaC..vPv
.Pp..CaWWWWyWWyaC..pv
.Vp.CaWWWWyyWWWyaC.pv
.Vp.CaWWWyaayWWyaC.vp
..WhhLLaayyyaaaLHHhh
.hHaayyyLyyLLyyyyaaar
.rrrooodHLyyLHdoorrro
..vvCrayLLyyLLyarCvv
..PvvCoaaayayaaroCvv
..Ppv.CrrrrrrrrrC.vp
..Ppv..CCoooooCC..vp
..PWvpvvvvCCCvvvvpWp
..WPVWWWVVVVVVVWWWpV
.PpppviihHyWyHhiivppv
.PViissiiiiiiiiissViv
.iii..............iii`,
  // Orbital Array, matching solar wings and a dish on the turret.
  7: `
..............y
.............Ly
........W...w
........WW.w
........wWW..W
........wWWWWw
.........lwwws
......mmm.iss..mmm
.CCCCBBCCawwaggBBCWWWW
.CcBcbBcbWwwWbBcbcCBcB
.CbbbbbbbWwwWbbbbbbbbB
.CcBcbcBcWyyaBcBcbBcBB
.WCCWbCCCWaaBCCCWbCCCB
.CcBcbcBcWaaBcBcBbcBcB
.CbbbbbbbwaalbbbbbbbbB
.CcBcbcBcWaawcBcBbcBcB
.ccccbcccLwwoccccbcccc
.........WCCw
..........bb
..........ii
..........H`,
  // Lunar Foundry, lamps and furnaces on the dark side.
  8: `
........Wwwww
......WWwwww
....WWWwlw......y
...WWWww........W
..WWwllw......yWWWy
..Wwwlsw........W
.WWwwww.........y
.Wwwwwl.....yy
.WwwwPl.....ro...H
.Wwwwwl.....#l..Wro
.Vwlwwl.....#s..W#l
.Vlllwwl..WWWWWWW#l..
.Pllswwwl.WaaahhyhHh
.PwlwwwwlwWrroooodhd.
..PwwwwwwwWorrorrdhdv
..PlwllwVVWaaaayaydhi
...PlllwVVWrrrorroovi
....PPwwVVPvvvvvvvvp
.....vPPPPPPPPPPPPp
.......vvPPPPPPPpv
.........vvvvvvv`,
  // Dyson Swarm, solar collectors framing the central ignition.
  9: `
.........mMMm
.....BB..gttg..BC
....BCcc......CccB
....cb...LLL...bbB
.......LyyyyyL
..W...yWWWWWyya...W
.BcB.yWWWWWWWyya.BcB
.BbB.aWWWWWyWWya.BbB
..b.yWWWWWyyWWyya.b
....yWWWWyyyyWWya
....yWWWyyWWyyWyr
....yWWWWyyWyyWyr
..b.aWWWWWyyyWWyr.b
.BcB.aWWWWWyWWyr.BcB
.BbB.aWWWWWWyyyr.BbB
..b...raWWyyyyro..b
.......rrraarro
....C....ooo....C
...BCBb........BCBb
....bc...mMMm...cb
.........gttg`,
  // Matrioshka Brain, nested shells around a single watchful eye.
  10: `
........mMMMMm
.....mMMmggggmMMm
....MmgtttgttttgmM
...MgtgmmmmmMmmgtgM
..MgtmmttttttttmgtmM
.mgtmgtgmmmmmmgtmgtgm
.MgtmgmmmMgcgmmmggtgM
MmtmgtgccttttccgggggmM
mgmtgctttgmmgttttcttgm
gttggtmmggggggmmgttttg
gtggttlvppVVppvllttggg
gtgmmlVpPVWWVPpvllmgtg
gtggmmvPpVWWVppvmmggtg
mttgttmPPpVVppPmttggtm
.MgtgttmPPppPPmttgttM
.mggmmttvppppvttmmggm
..mgmmgmtvvvvttgmmgm
...mgttggmmmmmgtggm
....mggttttttttggm
.....tmggggggggmt
........tgttgt`,
  // Universe Sim, a tiny spiral galaxy inside the last machine.
  11: `
.........VVVV
.......VVPPPPVV
.....VVPPpPPpppVV
...VVPPHpHHHPppppVV
.VVPPpHHLaaHhhPPWppVV
WPPpHHLLVyHppppWCWpPPW
VWWPHhHPPpppppppWhPWWP
VppWWPPpppVpppppPWWppv
VvpvvWWPppppppPWWpvpPv
VpppvvvWWpPppWWppVpvpv
VPcpMMpcvWWWWvvPHpWpPv
VvvBccpcvvpWvvppppvppv
VvCccvpPpBpWpvvvPHpppv
VvBccvWWBCpWvpCccBHvpv
VvvBCBcccvvWppcPcBHvpv
VvvvBBBBvvvWppcpvBHvpv
VvvvpPvvvvvWvvvPHHppvv
.PPvpppvvvpWvpHHPPvvv
...PPvvpppvWpPPpvvv
.....PPpPvvWppvvv
.......PPvvWvvv
.........PvWv`,
  lock: `
.....wwwwww
...wWWWwwwllw
..wWwllllllslw
..Wwl......ssl
..Wwl......ssl
..Wwl......ssl
..Wwl......ssl
.WWWWWWWwWWWWww
Wwwwllllllllllls
Wwllslllllllills
Wlllsll##lllills
Wlllsl####llills
Wlllsl####llills
Wlllsll##lllills
Wlllsll##lllills
Wlllllwwwwllllls
.Wwwlllllllllls
..ssssssssssss`,
  build: `
........CC
.......WCCc
......WWWCBc
.....WwWWCCBc
....WwwwWWCCBc
...WwlslwWWCCBc
..Wwl..slwWWCCBc
.Wwl....slwWWCCBc
.ww......lawWWCCBc
..w.....LyaowWWCCBc
.......Lyao.lwwwwwwl
......Lyao..lwwwwwwl
.....Lyao....ssssss
....Lyao
...Lyao
..Lyao
.Lyao
.Lao
..o`,
  upgrades: `
.........M
........MWm
.......MWWmm
......MWWWmmm
.....MWWWWmmmm
....MWWWWWmmmmm
...MWWWWWWmmmmmm
..MWWWWWWWmmmmmmm
.MMMMMMMMMmmmmmmmm
.mmmMMMmMmmmmmmmgm
.gggggMWWmmmmggggg
......MWWmmmg
......MWWmmmg
......MMmmmmg
......ggggggg
......mmmmmmm
......ggggggg
......ggggggg`,
  insight: `
.........W
........WWW
........WWy
.......LWWya
.......WWWya
......WWWWyya
....WWWWWWyyya
..WWWWWWWyyaaarL
WWWWWWWWyyaaaaaaarW
..LyyWWyyyaaaaarr
....Lyyyyyyaarr
......Lyyyyaar
.......Lyyyra
.......Lyyyr
........Lyr
........Lyr
.........a
.........r`,
  log: `
..WWW........WWW
.WWWWWWW..WWWWWWW
hWLLLWWWWWWLLLLLWh
hWLLLlL##LWLLllLWh
hWlllLL##LWLLlllWh
hWLLLLL##LWLLLllWh
hWllllL##LWLLLLLWh
hWLLLLL##LWllllLWh
hWLLllL##LWLLLLLWh
hWLLLLL##LWLLllLWh
hWWWWLL##LWLLLLLWh
hHHHWWL##LWWWWWWWd
.hhhhWW##WWhhhhhd
...hhhd##dhhhh
.......dd`,
  flops: `
.........yyy
........yWWy
.......yWWya
......yWWya
.....yWWya
.....yWWya
....yWWya
...yWWyyWWWWy
..yWWWWWWWWya
..yyyyyyyyya
..aaaarayya
......ryya
.....ayya
.....rya
....aya
....ra
...ra
...r`,
  chain: `
...........WWWWWW
..........WMMMMMMm
.........WMgggggmmg
........Wmg.....gmg
.......Wmg......gmg
.......Mmg.....gmmg
.......mmg..WMgmmt
.......gmg.WMgmmg
........g.WMgmmt
.....WM..WMgggt
....WMm.WMg
...WMm.WMg.gmg
..WMm.Wmg..gmg
.WMm.......gmt
WMmg......gmt
Mmg......gmmt
Mmg.....gmmt
.Mmgggggmmt
..ggmmmmgt
....tttt`,
  crystal: `
........CC
.......CWWB
......CWWWBc
.....CWWWWBcB
....CWWWWWBccB
...CWWWWWWBcccB
..CWWWWWWWBccccB
.CWWWWWWWWBcccccB
CWWWWWWWWWBBBBBBBB
CBCCCCCCCCBBcccccb
.BccBBBBBBcccccbb
..BcccBBBBccccbb
...BcccBBBcccbb
....BcccBBccbb
.....BccBBcbb
......BccBbb
.......Bbbb
........bb`,
};

export function pixelIcon(name) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 24;
  tile.className = 'sg-pixel';
  tile.setAttribute('aria-hidden', 'true');
  tile.style.setProperty('image-rendering', 'pixelated');
  const ctx = tile.getContext('2d');
  const rows = drawings[name].trim().split('\n');
  const left = Math.floor((24 - Math.max(...rows.map(row => row.length))) / 2);
  const top = Math.floor((24 - rows.length) / 2);
  for (let pass = 0; pass < 2; pass++) {
    for (const [j, row] of rows.entries()) {
      for (let i = 0; i < row.length; i++) {
        if (row[i] === '.') continue;
        const x = i + left, y = j + top;
        if (pass === 0) {
          ctx.fillStyle = dyes['#'];
          ctx.fillRect(x - 1, y, 3, 1);
          ctx.fillRect(x, y - 1, 1, 3);
        } else {
          ctx.fillStyle = dyes[row[i]];
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  }
  return tile;
}
