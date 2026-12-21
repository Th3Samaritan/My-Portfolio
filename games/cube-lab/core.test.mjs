import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons, solved, apply, inverse, build, faceSolved, clone } from './core.mjs';
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isAtEnd = (c, f) => same(c.p, f.p) && same(c.s, f.s);
for (const name of Object.keys(lessons))
  test(`${name}: physical states, stage invariants and solved finish`, () => {
    const { states, offsets, moves } = build(name),
      final = states.at(-1);
    for (const state of states) {
      assert.equal(new Set(state.map((c) => c.p.join(','))).size, 26);
      assert.equal(state.flatMap((c) => c.s).length, 54);
      for (const c of state) {
        assert.ok(c.p.every((n) => [-1, 0, 1].includes(n)));
        for (const s of c.s)
          assert.equal(
            s.n.reduce((a, v) => a + Math.abs(v), 0),
            1,
          );
      }
    }
    assert.ok(faceSolved(final));
    const solvedAt = (i) => states[i].filter((c, j) => isAtEnd(c, final[j]));
    if (name === 'CFOP' || name === 'Record') {
      const cross = (c) => c.p[1] === -1 && Math.abs(c.p[0]) + Math.abs(c.p[2]) === 1;
      for (let s = 1; s < offsets.length; s++) assert.equal(solvedAt(offsets[s]).filter(cross).length, 4);
    }
    if (name === 'Record') {
      assert.equal(moves.length, 32);
      for (let s = 1; s <= 3; s++)
        assert.equal(
          solvedAt(offsets[s]).filter((c) => c.p[1] === -1 && Math.abs(c.p[0]) + Math.abs(c.p[2]) === 2)
            .length,
          s + 1,
        );
    }
    if (name === 'Roux') {
      const left = (c) => c.p[0] === -1 && c.p[1] <= 0;
      assert.equal(solvedAt(offsets[1]).filter(left).length, 6);
      assert.equal(solvedAt(offsets[2]).filter((c) => Math.abs(c.p[0]) === 1 && c.p[1] <= 0).length, 12);
      assert.equal(
        solvedAt(offsets[3]).filter((c) => c.p[1] === 1 && Math.abs(c.p[0]) + Math.abs(c.p[2]) === 2).length,
        4,
      );
    }
    if (name === 'ZZ')
      assert.equal(
        solvedAt(offsets[1]).filter((c) => c.p[0] === 0 && c.p[1] === -1 && Math.abs(c.p[2]) === 1).length,
        2,
      );
  });
test('Moves invert exactly; four quarter-turns restore the original cube', () => {
  for (const face of ['R', 'L', 'U', 'D', 'F', 'B', 'M', 'r', 'x', 'z']) {
    for (const suffix of ['', "'", '2']) {
      const a = solved();
      apply(a, face + suffix);
      apply(a, inverse(face + suffix));
      assert.deepEqual(a, solved());
    }
    const a = solved();
    for (let i = 0; i < 4; i++) apply(a, face);
    assert.deepEqual(a, solved());
  }
});
test('A scramble can be undone without corrupting corners or centres', () => {
  const a = solved(),
    sequence = ['F', "R'", 'D2', 'B', 'U2', "L'", 'M', 'r'];
  sequence.forEach((t) => apply(a, t));
  assert.equal(faceSolved(a), false);
  [...sequence].reverse().forEach((t) => apply(a, inverse(t)));
  assert.deepEqual(a, solved());
});

import { patterns, repeatedFlip } from './patterns.mjs';
const previews = [
  ['YBYRYOYGY', 'GYGRGOGWG', 'OYOGOBOWO'],
  ['YWYWYWYWY', 'GBGBGBGBG', 'ORORORORO'],
  ['YYYYYYYYY', 'BBBBGBBBB', 'RRRRORRRR'],
  ['GGGGYGGGG', 'OOOOGOOOO', 'YYYYOYYYY'],
  ['WYWYYYWYW', 'OGOGGGOGO', 'GOGOOOGOG'],
  ['GGGGYYGYY', 'OGGOGGOOO', 'OOYOOYYYY'],
  ['YYYYYYYYY', 'RGORGORGO', 'BOGBOGBOG'],
  ['OOOOYYOYG', 'YGOYGGYYY', 'YOGOOGGGG'],
];
function visibleFaces(a) {
  return [1, 2, 0].map((i) =>
    a
      .filter((c) => c.p[i] === 1)
      .sort((a, b) =>
        i === 1
          ? a.p[2] - b.p[2] || a.p[0] - b.p[0]
          : b.p[1] - a.p[1] || (i === 2 ? a.p[0] - b.p[0] : b.p[2] - a.p[2]),
      )
      .map((c) => c.s.find((s) => s.n[i] === 1).c)
      .join(''),
  );
}
test('Print sheet has eight distinct patterns', () => {
  assert.equal(patterns.length, 8);
  assert.deepEqual(
    patterns.map((l) => l.moves.length),
    [20, 6, 8, 8, 11, 15, 17, 18],
  );
});
patterns.forEach((l, i) =>
  test(l.label + ' starts solved, matches the preview, reverses and has the expected cycle', () => {
    const a = solved();
    assert.deepEqual(l.states[0], a);
    assert.deepEqual(visibleFaces(l.states.at(-1)), previews[i]);
    for (let n = 1; n <= l.cycle; n++) {
      l.moves.forEach((t) => apply(a, t));
      assert.equal(faceSolved(a), n === l.cycle);
    }
    assert.deepEqual(a, solved());
    const reverse = clone(l.states.at(-1));
    for (let j = l.moves.length - 1; j >= 0; j--)
      assert.deepEqual(apply(reverse, inverse(l.moves[j])), l.states[j]);
  }),
);
test('Both Superflips flip all 12 edges in place, preserve centres and corners and agree exactly', () => {
  const end = patterns[0].states.at(-1);
  assert.deepEqual(repeatedFlip.states.at(-1), end);
  for (const [i, c] of end.entries()) {
    const original = solved()[i];
    assert.deepEqual(c.p, c.home);
    if (c.s.length === 2)
      assert.deepEqual(
        c.s.map((s) => s.n),
        original.s.map((s) => s.n).reverse(),
      );
    else assert.deepEqual(c, original);
  }
});
test('Petrus grows its blocks and orients edges before finishing the layers', () => {
  const { states, offsets } = build('Petrus'),
    final = solved();
  const at = (n) => states[offsets[n]];
  const check = (n, predicate) =>
    final.forEach((c, i) => {
      if (predicate(...c.p)) assert.deepEqual(at(n)[i], c);
    });
  check(1, (x, y, z) => x <= 0 && y <= 0 && z <= 0);
  check(2, (x, y) => x <= 0 && y <= 0);
  check(3, (x, y) => x <= 0 && y <= 0);
  for (const c of at(3).filter((c) => c.s.length === 2)) {
    const primary = c.s.find((s) => 'YW'.includes(s.c)) || c.s.find((s) => 'BG'.includes(s.c));
    assert.ok(primary.n[c.p[1] ? 1 : 2]);
  }
  check(4, (x, y) => y <= 0);
  for (const c of at(5).filter((c) => c.s.length === 3)) assert.deepEqual(c.p, c.home);
  check(6, (x, y, z) => x * y * z !== 0);
});
test('CFCE solves cross, lower layers, corners then edges', () => {
  const { states, offsets } = build('CFCE');
  for (const [i, c] of solved().entries()) {
    if (c.p[1] === -1 && c.s.length === 2) assert.deepEqual(states[offsets[1]][i], c);
    if (c.p[1] < 1) assert.deepEqual(states[offsets[2]][i], c);
    if (c.s.length === 3) assert.deepEqual(states[offsets[3]][i], c);
  }
});

import { PerspectiveCamera, Vector3 } from 'three';
import { pickLayer, dragTurn } from './drag.mjs';
import { parse } from './core.mjs';
test('Swipes across visible rows and columns select all nine layers from either side', () => {
  const reached = new Set();
  for (const sign of [1, -1]) {
    const camera = new PerspectiveCamera(26, 1, 0.1, 100);
    camera.position.set(7.9 * sign, 6.1 * sign, 9.7 * sign).setLength(13.8);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const project = (p) => {
      const q = p.clone().project(camera);
      return [(1 + q.x) * 300, (1 - q.y) * 300];
    };
    for (let face = 0; face < 3; face++)
      for (let axis = 0; axis < 3; axis++) {
        if (face === axis) continue;
        for (const layer of [-1, 0, 1])
          for (const dir of [-1, 1]) {
            const normal = new Vector3().setComponent(face, sign);
            const p = normal.clone().multiplyScalar(1.5).setComponent(axis, layer);
            const [x, y] = project(p);
            const delta = new Vector3().setComponent(axis, dir).cross(normal);
            const [u, v] = project(p.clone().add(delta));
            const hit = pickLayer(camera, 600, 600, x, y);
            const drag = dragTurn(hit, u - x, v - y);
            assert.ok(drag.commit);
            const m = parse(drag.turn);
            assert.equal(m.axis, axis);
            assert.equal(m.layer, layer);
            assert.equal(Math.sign(m.angle), dir);
            assert.equal(dragTurn(hit, x - u, y - v).turn, inverse(drag.turn));
            assert.equal(dragTurn(hit, 0, 0).commit, false);
            reached.add(drag.turn);
          }
      }
  }
  assert.equal(reached.size, 18);
});
test('A background press, tap or small tremor cannot produce a turn', () => {
  const cam = new PerspectiveCamera(26, 1, 0.1, 100);
  cam.position.set(0, 0, 14);
  assert.equal(pickLayer(cam, 400, 400, 3, 3), null);
  const hit = pickLayer(cam, 400, 400, 200, 200);
  assert.equal(dragTurn(hit, 1, 1), null);
  assert.equal(dragTurn(hit, 10, 0).commit, false);
});
test('Middle slices preserve the full cube state on undo and combine with the outer layers into rotations', () => {
  for (const [rotation, moves] of [
    ['x', ['R', "M'", "L'"]],
    ['y', ['U', "E'", "D'"]],
    ['z', ['F', 'S', "B'"]],
  ]) {
    const state = solved();
    moves.forEach((t) => apply(state, t));
    assert.deepEqual(state, apply(solved(), rotation));
    moves.reverse().forEach((t) => apply(state, inverse(t)));
    assert.deepEqual(state, solved());
  }
});
