// Each row contains guard, stride, contact and recoil. Register the belt
// and the sole of the weight-bearing boot independently of coat tails,
// the runner's scarf and the Archon's clock. Bounds exclude adjacent cels.
export const rivalSheets = {
  enemies: 'lasttrain/staff',
  bosses: 'lasttrain/chiefs',
};

export const rivalHeights = {
  enemies: [337, 301, 319],
  bosses: [339, 336, 344],
};

// [left, top, right, bottom, pivot X, ground Y] in native atlas pixels.
export const rivalCells = {
  enemies: [
    // Clock inspector
    [25,13,309,364,177,356], [358,25,664,361,486,353],
    [699,29,1064,363,917,355], [1112,10,1427,362,1281,354],
    // Turnstile
    [12,396,333,702,167,694], [347,389,671,701,502,693],
    [687,407,1093,704,933,696], [1103,382,1447,703,1278,695],
    // Signal runner
    [23,739,343,1072,169,1064], [371,751,687,1065,481,1057],
    [709,746,1077,1071,895,1063], [1091,739,1445,1062,1262,1054],
  ],
  bosses: [
    // Neon Warden
    [44,3,289,356,147,348], [371,24,701,351,480,343],
    [717,29,1079,350,927,342], [1114,6,1424,356,1287,348],
    // Solar Juggernaut
    [6,363,328,713,166,705], [360,373,699,707,514,699],
    [721,379,1095,712,935,704], [1113,360,1446,712,1278,704],
    // Memory Archon
    [36,723,312,1083,152,1075], [378,741,697,1081,479,1073],
    [741,732,1087,1076,932,1068], [1117,729,1438,1068,1285,1060],
  ],
};
