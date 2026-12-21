// Move data from the Cube Guide 3D print sheet. Each array entry is a
// short rehearsal cue. A cycle counts the original pass as well.
import { apply, solved, split, clone } from './core.mjs';
export const guide = 'https://cubeguide3d.com/en/patterns/print';
export const patterns = [
  [
    'Superflip',
    2,
    'Flip all 12 edges while keeping every corner and centre in place.',
    [
      ['U R2 F B R', 'Start on top. Turn the front and back in the same direction as seen from each face.'],
      ['B2 R U2 L B2', 'Bookend this group with back half-turns.'],
      ["R U' D' R2 F", 'Pair the two prime turns, then double the right.'],
      ["R' L B2 U2 F2", 'Finish with three half-turns, from back to top to front.'],
    ],
  ],
  [
    'Checkerboard',
    2,
    'Trade every edge with its opposite to make a two-colour grid on each face.',
    [
      ['U2 D2', 'Start with a half-turn on each horizontal face.'],
      ['F2 B2', 'Turn the front and back halfway.'],
      ['L2 R2', 'Finish on the left and right. Every move is a half-turn.'],
    ],
  ],
  [
    'Four Spots',
    2,
    'Frame four contrasting centres with solid rings. The top and bottom stay solid.',
    [
      ["F2 B2 U D'", 'Turn front and back halfway, then move both horizontal layers together.'],
      ["R2 L2 U D'", 'Switch to right and left. Repeat the same top and bottom finish.'],
    ],
  ],
  [
    'Six Spots',
    3,
    'Create a single contrasting centre on each of the six faces.',
    [
      ["U D' R L'", 'Use opposite faces in pairs. The second turn in each pair is a prime.'],
      ["F B' U D'", 'Pair front with back, then repeat the opening pair.'],
    ],
  ],
  [
    'Crosses',
    2,
    'Build a plus sign on every face, with four matching corners around it.',
    [
      ["U F B'", 'Open on top, then turn the front and back together.'],
      ['L2 U2 L2', 'Remember the symmetric middle group of three half-turns.'],
      ["F' B U2 L2 U", 'Reverse the front and back pair. Close with two doubles and a top turn.'],
    ],
  ],
  [
    'Cube in a Cube',
    3,
    'Trace the outline of a smaller cube across three neighbouring faces.',
    [
      ["F L F U' R U", 'Start with front, left, front. Sandwich a right turn between opposite top turns.'],
      ["F2 L2 U' L'", 'Double the front and left, then make two prime turns.'],
      ["B D' B' L2 U", 'Wrap a bottom prime between back turns, then close with left and top.'],
    ],
  ],
  [
    'Vertical Stripes',
    2,
    'Alternate columns of colour down the four side faces.',
    [
      ['F U F R L2', 'Remember the front, top, front opening. It comes back at the end.'],
      ["B D' R D2 L D' B", 'Use the bottom as a rhythm between right and left.'],
      ['R2 L F U F', 'Double the right, turn left, then repeat the opening.'],
    ],
  ],
  [
    'Cube in a Cube in a Cube',
    3,
    'Nest three layers of colour around one corner for a stepped spiral.',
    [
      ["U' L' U' F' R2", 'Start with four primes, then double the right.'],
      ["B' R F U B2", 'Turn back prime and come around via the right, front and top.'],
      ["U B' L U'", 'Use opposite top turns around back prime and left.'],
      ["F U R F'", 'Frame the last top and right pair with opposite front turns.'],
    ],
  ],
].map(makePattern);
function makePattern([label, cycle, caption, parts]) {
  const state = solved(),
    states = [clone(state)],
    moves = [],
    offsets = [];
  for (const [group] of parts) {
    offsets.push(moves.length);
    for (const token of split(group)) {
      moves.push(token);
      states.push(clone(apply(state, token)));
    }
  }
  return { label, cycle, caption, parts, states, moves, offsets };
}

// Alternate drill. The final orientation as well as every sticker is the
// same as the 20-turn Superflip. The three whole-cube regrips are essential.
export const repeatedFlip = makePattern([
  'Superflip',
  2,
  'Repeat M′ U four times, rotate the whole cube with x then y′, and do that group three times in total.',
  [
    'Start with yellow on top and green in front. M′ turns the middle slice like R.',
    'Keep the new grip. Use the middle slice and the new top, then rotate again.',
    'Finish the last eight turns and both rotations to restore your original grip.',
  ].map((cue) => ["M' U M' U M' U M' U x y'", cue]),
]);
