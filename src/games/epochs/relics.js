// Two lost minutes in every room. Each pair has a verified route in epochs.test.js.
export const RELICS = {
  '1-1': [30, 29],
  '1-2': [19, 10],
  '1-3': [27, 26],
  '1-4': [17, 18],
  '1-5': [13, 14],
  '1-6': [12, 23],
  '2-1': [19, 20],
  '2-2': [29, 30],
  '2-3': [11, 12],
  '2-4': [34, 12],
  '2-5': [38, 39],
  '2-6': [18, 28],
  '3-1': [34, 33],
  '3-2': [15, 22],
  '3-3': [51, 11],
  '3-4': [10, 11],
  '3-5': [11, 12],
  '3-6': [32, 31],
  '4-1': [11, 12],
  '4-2': [11, 12],
  '4-3': [12, 14],
  '4-4': [11, 13],
  '4-5': [16, 19],
  '4-6': [22, 14],
  '5-1': [19, 28],
  '5-2': [32, 33],
  '5-3': [11, 12],
  '5-4': [19, 28],
  '5-5': [20, 31],
  '5-6': [23, 34],
};

// Derive from the recordings so undo, replay, epoch restart and full reset all agree.
export function recovered(run, id) {
  return RELICS[id].filter(p => run.track.includes(p) || run.recs.some(r => r.track.includes(p)));
}
