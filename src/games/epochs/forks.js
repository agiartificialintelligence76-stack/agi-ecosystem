import { LEVELS } from "./levels.js";

// The two ends of each rift and its solution. B exchanges bodies just
// before the echoes move. A path may only become possible on its replay.
const forks = [
  [[12,28],["RR","DDBDRRR"]], // 1-1
  [[29,15],["WWWWWWRWR","UURRRRRBRRRR"]], // 1-2
  [[21,25],["RRDRR","DDWWWBR"]], // 1-3
  [[34,15],["DDRRRWR","WRRRRBRRRR"]], // 1-4
  [[34,18],["WWWWDDWRWLLLL","RRRRRRBRRRRRRRRD"]], // 1-5
  [[13,23],["WRRWRRURR","RRDBWWWDLDDRRRRRR"]], // 1-6
  [[29,16],["RRDRDLL","RRRRRRWBRRRRR"]], // 2-1
  [[52,28],["DRRRRDRRDD","DDWWWWWWWWBLLLLLL"]], // 2-2
  [[31,29],["WWWWDDRRRWR","RRRLLLDDRBRRR"]], // 2-3
  [[12,14],["WWRWDRRR","RRRBDWRDDDRRRR"]], // 2-4
  [[25,37],["WDRRRRURDR","DDDWWWWWWWBDDD"]], // 2-5
  [[17,41],["RRRDRRUR","DDDWWWWWBDDLDRLDD"]], // 2-6
  [[21,35],["RRDWWRR","RDRDDWWBR"]], // 3-1
  [[18,15],["RRRDWD","WWWDBDDD"]], // 3-2
  [[47,16],["RRRRDDDDLLL","WRRRRRRWWWWBL"]], // 3-3
  [[37,13],["DDDRRRRWR","WWWRRRRBRDD"]], // 3-4
  [[32,14],["RDRRRDWR","WWRRRRBRRDDD"]], // 3-5
  [[10,15],["WWWWWWRDLD","RRRRRBDDDDRRRRRR"]], // 3-6
  [[29,15],["WWDDRWR","RRRRRBRRRRRD"]], // 4-1
  [[29,15],["WWDDRWR","RRRRRBRRRRR"]], // 4-2
  [[34,18],["DDRRWWWR","WRRRRRRRBRRRR"]], // 4-3
  [[29,16],["RRRRRRDDLLLLL","RRRRRRWWWWWWWBL"]], // 4-4
  [[30,14],["WWUUDRRWR","UUURRRRBRRRRD"]], // 4-5
  [[43,21],["DDRRRWWRRR","WWRRRRRRRRBRRR"]], // 4-6
  [[34,10],["RRR","RRRDD","LLLWWBLLLDD"]], // 5-1
  [[37,31],["RRRDRRRD","RRRDRRR","DDWWWWWWBDD"]], // 5-2
  [[38,25],["WDLLWU","LLLDWUUU","RRRUBRRRDD"]], // 5-3
  [[43,39],["WWWWWWDD","RRRRRRDDDWD","WWWWRRDDDBDDDLLLLLL"]], // 5-4
  [[36,19],["WRRRDRRRRDDL","WWWWWWWWRRDD","RRRDRRURRWWWBDD"]], // 5-5
  [[64,12],["DDWWDDRRRR","RRRR","DDWWDDLLLL","LLLLWWWWWWBDD"]], // 5-6
];

export const paradox = LEVELS.map((d, i) => {
  const [rift, sol] = forks[i];
  const tip = i === 0 ? "Walk right twice, start a New epoch, then walk down twice. Tap either spiral to swap." :
    "Stand on one spiral while an echo stands on the other. Tap a spiral or press F to swap.";
  return { ...d, sol, tip, rift, flip: true, T: d.T + 1, par: { epochs: sol.length, ticks: sol.join('').length } };
});
