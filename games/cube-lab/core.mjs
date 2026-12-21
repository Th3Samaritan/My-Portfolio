// Integer cubie model; visual animation never changes the authoritative state.
const split = (s) => (s.trim() ? s.trim().split(/\s+/) : []);
const lessons = {
  Petrus: {
    label: 'Petrus',
    caption: 'Expand one corner into a block, orient the edges early and finish with two free faces.',
    stages: [
      [
        'Build a 2×2×2',
        'Join the back, left and bottom edges around the white-red-blue corner. Check it from below.',
        "L' U2 L B' U B",
        'small',
      ],
      [
        'Extend to 2×2×3',
        'Add the front-left corner and its two adjacent edges. Look for a solid bar across the lower left.',
        "F2 U' F2 U L' U L",
        'block',
      ],
      [
        'Orient the edges',
        'Spot the misoriented edges. This short sequence fixes them and restores the block, leaving only R and U turns for the first two layers.',
        "F R U R' U' F'",
        'line',
      ],
      [
        'Finish two layers',
        'Return the bottom-right edge, then tuck in the back pair and the front pair. Keep the left block intact.',
        "U R2 U' R' U' R U R U R'",
        'right',
      ],
      [
        'Position the corners',
        'Put the corners over their correct slots. Check the three colours of each corner, even if yellow points sideways.',
        "R U R' U' R' F R2 U' R' U' R U R' F'",
        'corners',
      ],
      [
        'Twist the corners',
        'Use Sune and a final top adjustment. All four yellow corners should now face up and match their side centres.',
        "R U R' U R U2 R' U2",
        'corners',
      ],
      [
        'Cycle the edges',
        'The corners stay fixed. Cycle the three misplaced edges into their final positions.',
        "R U' R U R U R U' R' U' R2",
        'top',
      ],
    ],
  },
  CFCE: {
    label: 'CFCE',
    caption: 'Start like CFOP, then solve the last-layer corners and edges separately.',
    stages: [
      [
        'Cross',
        'Plan all four white edges before moving. Check that the sides line up with their centres.',
        "B2 D F2 L2 R2 D'",
        'cross',
      ],
      [
        'First two layers',
        'Insert the four pairs, alternating between right and left slots. Track the next pair while the previous one drops in.',
        "R U R' L' U' L R' U' R L U L'",
        'lower',
      ],
      [
        'CLL · corners',
        'Solve all four corners in one sequence. Ignore the top edges until every corner matches both side centres.',
        "R U R' U R U2 R'",
        'corners',
      ],
      [
        'ELL · edges',
        'Use the middle slice and top layer to flip and place the remaining edges. M turns like the left face.',
        "M' U M U2 M' U M",
        'top',
      ],
    ],
  },
  CFOP: {
    label: 'CFOP',
    caption: 'Constructed practice solve · Cross → four F2L pairs → OLL → PLL',
    stages: [
      [
        'Cross',
        'Match the four bottom edges to their side centres; a single-colour cross is not enough.',
        'L2 B2 R2 F2',
        'cross',
      ],
      ['F2L · front-right', 'Insert the corner and edge together into the front-right slot.', "R U R'", 'fr'],
      [
        'F2L · front-left',
        'Insert this pair on the left, preserving the cross and completed slots.',
        "L' U' L",
        'fl',
      ],
      [
        'F2L · back-right',
        'Fill the back-right slot; rotate the cube to inspect hidden pieces.',
        "R' U' R",
        'br',
      ],
      ['F2L · back-left', 'Insert the fourth pair to complete the first two layers.', "L U L'", 'bl'],
      [
        'OLL · orient last layer',
        'This Sune case turns every top sticker upward; side colours can still be misplaced.',
        "R U R' U R U2 R'",
        'top',
      ],
      [
        'PLL · permute last layer',
        'This T-perm puts the top pieces in their final positions.',
        "R U R' U' R' F R2 U' R' U' R U R' F'",
        'top',
      ],
    ],
  },
  Roux: {
    label: 'Roux',
    caption: 'Constructed practice solve · Two 1×2×3 blocks → CMLL → last six edges',
    stages: [
      [
        'First block · left',
        'Build a 1×2×3 block on the lower left: two corners, three edges and the left centre.',
        "L' U L U2 L' U' L",
        'left',
      ],
      [
        'Second block · right',
        'Build the matching block on the lower right while preserving the left block.',
        "R U' R' U2 R U R'",
        'right',
      ],
      [
        'CMLL · top corners',
        'Solve the four top corners. In this example, Sune completes CMLL; ignore the remaining edges.',
        "R U R' U R U2 R'",
        'corners',
      ],
      [
        'LSE · last six edges',
        'Finish the remaining edges using only M and U turns; keep both blocks and the corners intact.',
        "M' U2 M U2 M' U M U2 M' U2 M U'",
        'lse',
      ],
    ],
  },
  ZZ: {
    label: 'ZZ',
    caption: 'Conrad Rider example · Classic EOLine variant · Exact starting scramble in the linked tutorial',
    scramble: "U' L' U F' R2 B F' R' F L R' B' D' U' B R2 B2 R B' F2 L D2 L' D2 U2",
    stages: [
      [
        'EOLine',
        'Orient all 12 edges and solve the bottom-front and bottom-back edges to make a line.',
        "F' D' F' R U2 B D2",
        'line',
      ],
      [
        'Right block · first section',
        'Use R, U and L turns to build around the line without undoing edge orientation.',
        'U2 R U R',
        'right',
      ],
      [
        'Left block · first section',
        'Build on the other side while keeping the two line edges solved.',
        "U' L' U2 L' U' L'",
        'left',
      ],
      [
        'Right block · finish',
        'Complete the right-hand first-two-layer block.',
        "U' R U' R' U2 R U' R'",
        'right',
      ],
      [
        'Left block · finish',
        'Complete the left block. The top edges are already oriented.',
        "U L' U2 L",
        'left',
      ],
      [
        'Last layer · ZBLL example',
        'This advanced ZBLL case solves the last layer; beginners can use corner orientation then PLL.',
        "R2 D L' D2 R' U R D R' D U' L D' R' U",
        'top',
      ],
    ],
  },
  Record: {
    label: 'Record · 2.51 s',
    caption:
      "Xuanyi Geng · 6 Oct 2026 · Stewy reconstruction · Inspection x' z' already applied · Teaching playback, not original timing",
    scramble: "B2 D2 B2 D R2 U' F2 D' U' B' D2 B2 U2 R2 D F D' F2 R x' z'",
    stages: [
      [
        'XXCross · 11 turns',
        'The opening solves the cross and TWO F2L pairs together.',
        "U' r' R2 U' R2' D' R2 U R' U' D'",
        'lower',
      ],
      ['Third pair · 3 turns', 'A short insertion completes the third F2L pair.', "R' U' R", 'lower'],
      [
        'Last pair / ZBLS · 3 turns',
        'Finish F2L with the last-layer edges oriented, setting up ZBLL.',
        "L' U' L",
        'lower',
      ],
      [
        'ZBLL · 15 turns',
        'One algorithm solves the whole last layer; there is no separate OLL then PLL.',
        "R' U R U R' U2' R U R D R' U2 R D' R'",
        'top',
      ],
    ],
  },
};
const dirs = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ],
  cols = ['O', 'R', 'Y', 'W', 'G', 'B'];
function solved() {
  const a = [];
  for (let x = -1; x <= 1; x++)
    for (let y = -1; y <= 1; y++)
      for (let z = -1; z <= 1; z++) {
        if (!x && !y && !z) continue;
        const p = [x, y, z];
        a.push({
          p,
          home: p.slice(),
          s: dirs.flatMap((n, i) =>
            p.some((v, k) => n[k] && v === n[k]) ? [{ n: n.slice(), c: cols[i] }] : [],
          ),
        });
      }
  return a;
}
function rot(p, axis, ang) {
  const q = p.slice(),
    i = (axis + 1) % 3,
    j = (axis + 2) % 3,
    c = Math.cos(ang),
    s = Math.sin(ang);
  q[i] = p[i] * c - p[j] * s;
  q[j] = p[i] * s + p[j] * c;
  return q;
}
function parse(t) {
  const f = t[0],
    base = {
      R: [0, 1, -1],
      L: [0, -1, 1],
      U: [1, 1, -1],
      D: [1, -1, 1],
      F: [2, 1, -1],
      B: [2, -1, 1],
      M: [0, 0, 1],
      E: [1, 0, 1],
      S: [2, 0, -1],
      x: [0, 9, -1],
      y: [1, 9, -1],
      z: [2, 9, -1],
      r: [0, 2, -1],
      l: [0, -2, 1],
      u: [1, 2, -1],
    };
  const d = base[f];
  if (!d) throw Error('Unknown move ' + t);
  return {
    axis: d[0],
    layer: d[1],
    angle: (d[2] * (t.includes('2') ? 2 : 1) * (t.includes("'") ? -1 : 1) * Math.PI) / 2,
  };
}
function affected(p, m) {
  return (
    m.layer === 9 ||
    (m.layer === 2 && p[m.axis] >= 0) ||
    (m.layer === -2 && p[m.axis] <= 0) ||
    p[m.axis] === m.layer
  );
}
function apply(a, t) {
  const m = parse(t);
  for (const c of a)
    if (affected(c.p, m)) {
      c.p = rot(c.p, m.axis, m.angle).map((n) => Math.round(n) || 0);
      c.s.forEach((s) => (s.n = rot(s.n, m.axis, m.angle).map((n) => Math.round(n) || 0)));
    }
  return a;
}
const inverse = (t) => (t.includes("'") ? t.replace("'", '') : t + "'");
const clone = (a) => JSON.parse(JSON.stringify(a));
function build(key) {
  const l = lessons[key];
  let a = solved();
  const all = l.stages.flatMap((s) => split(s[2]));
  if (l.scramble) split(l.scramble).forEach((t) => apply(a, t));
  else [...all].reverse().forEach((t) => apply(a, inverse(t)));
  const ss = [clone(a)];
  all.forEach((t) => {
    apply(a, t);
    ss.push(clone(a));
  });
  let n = 0;
  const oo = l.stages.map((s) => {
    const o = n;
    n += split(s[2]).length;
    return o;
  });
  return { states: ss, moves: all, offsets: oo };
}
function faceSolved(a) {
  return dirs.every((n) => {
    const s = a.flatMap((c) => c.s.filter((s) => s.n.every((v, i) => v === n[i])));
    return s.length === 9 && s.every((x) => x.c === s[0].c);
  });
}

export { lessons, dirs, cols, split, solved, rot, parse, affected, apply, inverse, clone, build, faceSolved };
