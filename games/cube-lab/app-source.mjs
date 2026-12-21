import { lessons, solved, parse, apply, inverse, build, faceSolved } from './core.mjs';
import { patterns, guide, repeatedFlip } from './patterns.mjs';
import { createViewer, thumbnail } from './renderer.mjs';
import { icon } from './icons.mjs';

const $ = (id) => document.getElementById(id);
const set = (id, t) => ($(id).textContent = t);
const visible = (id, show) => ($(id).hidden = !show);
const pressed = (btn, on) => btn.setAttribute('aria-pressed', String(on));
const button = (content, action) => {
  const b = document.createElement('button');
  b.innerHTML = content;
  b.onclick = action;
  return b;
};
const fmt = (t) => t.replaceAll("'", '′');
const two = (n) => String(n).padStart(2, '0');
const reference = {
  CFOP: 'https://jperm.net/3x3/cfop',
  Roux: 'https://tutorial.rouxers.com/beginners/cmll.html',
  ZZ: 'https://cube.rider.biz/zz.php?v=beginner',
  Petrus: 'https://lar5.com/cube/',
  CFCE: 'https://www.speedsolving.com/wiki/index.php/CFCE',
  Record: 'https://reco.nz/solve/14240',
};
const methods = Object.keys(reference).map((key) => ({ key, ...lessons[key], ...build(key) }));
const viewer = createViewer($('viewport'), $('axis'));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const face = {
  R: 'Right',
  L: 'Left',
  U: 'Top',
  D: 'Bottom',
  F: 'Front',
  B: 'Back',
  x: 'Rotate as R',
  y: 'Rotate as U',
  M: 'Middle (from left)',
  E: 'Equator (from below)',
  S: 'Standing (from front)',
  r: 'Right two layers',
};
const describe = (t) =>
  face[t[0]] + ' · ' + (t.includes('2') ? '180°' : t.includes("'") ? '90° anticlockwise' : '90° clockwise');
let mode = 'patterns',
  selected = { patterns: 0, methods: 0 },
  stage = 0,
  index = 0,
  preview = true,
  playing = false,
  paused = false,
  loop = false,
  quiz = false;
let usedHint = false,
  mistakes = 0,
  generation = 0,
  waitTimer,
  animating = '',
  backward = false;
let free = solved(),
  history = [],
  queue = [],
  timed = false,
  started = null,
  finished = null;
const isPattern = () => mode === 'patterns';
const list = () => (isPattern() ? patterns : methods);
const alternate = () => isPattern() && selected.patterns === 0 && $('variant').value === 'repeat';
const lesson = () => (alternate() ? repeatedFlip : list()[selected[mode]]);
const from = () => (isPattern() ? 0 : lesson().offsets[stage]);
const end = () =>
  isPattern() ? lesson().moves.length : (lesson().offsets[stage + 1] ?? lesson().moves.length);
const token = () => lesson().moves[index];
const saved = new Set();
try {
  for (const key of JSON.parse(localStorage.getItem('mast.cube.recalled') || '[]')) saved.add(key);
} catch {}
const badge = () => lesson().label + (alternate() ? '-repeat' : '') + '-' + stage;
function homeState() {
  if (mode === 'free') return free;
  return preview ? lesson().states.at(-1) : lesson().states[index];
}
function display() {
  const target = mode === 'methods' && $('focus').checked && lesson().stages[stage][3];
  const final = target && lesson().states.at(-1);
  viewer.display($('labels').checked, (c) => {
    if (!target) return false;
    const [x, y, z] = final.find((q) => q.home.every((v, i) => v === c.home[i])).p;
    const edge = Math.abs(x) + Math.abs(y) + Math.abs(z) === 2;
    return !{
      cross: y === -1 && edge,
      fr: x === 1 && z === 1 && y <= 0,
      fl: x === -1 && z === 1 && y <= 0,
      br: x === 1 && z === -1 && y <= 0,
      bl: x === -1 && z === -1 && y <= 0,
      top: y === 1,
      lower: y < 1,
      left: x === -1 && y <= 0,
      right: x === 1 && y <= 0,
      corners: y === 1 && x !== 0 && z !== 0,
      small: x <= 0 && y <= 0 && z <= 0,
      block: x <= 0 && y <= 0,
      lse: edge && !(Math.abs(x) === 1 && y <= 0),
      line: edge,
    }[target];
  });
}
function stop() {
  generation++;
  clearTimeout(waitTimer);
  playing = paused = false;
  animating = '';
  queue = [];
  viewer.show(homeState());
}
function sync() {
  viewer.show(homeState());
  display();
  update();
}
function select(next, i, part = 0) {
  stop();
  mode = next;
  stage = part;
  quiz = false;
  loop = false;
  preview = isPattern();
  document.querySelectorAll('[data-mode]').forEach((b) => pressed(b, b.dataset.mode === mode));
  for (const id of ['learn', 'library']) visible(id, mode !== 'free');
  visible('keys', mode === 'free');
  set('gesture', mode === 'free' ? 'Drag a tile to turn' : 'Drag to rotate');
  $('viewport').setAttribute(
    'aria-label',
    mode === 'free'
      ? 'Drag a tile to turn its layer. Drag the background to orbit. Pinch or scroll to zoom.'
      : 'Drag to orbit. Pinch or scroll to zoom.',
  );
  visible('free', mode === 'free');
  visible('options', false);
  $('views').setAttribute('aria-expanded', 'false');
  visible('focus-wrap', mode === 'methods');
  if (mode === 'free') {
    sync();
    return;
  }
  selected[mode] = i;
  const l = lesson();
  index = from();
  visible('variant', isPattern() && i === 0);
  visible('method', !isPattern());
  visible('advance', !isPattern());
  visible('guide', isPattern());
  set(
    'category',
    l.key === 'Record'
      ? 'Solve reconstruction'
      : (isPattern() ? 'Pattern ' : 'Method ') +
          two(i + 1) +
          ' / ' +
          two(isPattern() ? patterns.length : methods.length - 1),
  );
  set('name', l.label);
  $('name').classList.toggle('long', l.label.length > 18);
  set('heading', isPattern() ? 'Pattern library' : 'Solving methods');
  $('guide').href = guide;
  if (!isPattern()) {
    $('stage').replaceChildren(...l.stages.map(([name], j) => new Option(j + 1 + '. ' + name, j)));
    $('stage').value = stage;
    $('continue').disabled = stage === l.stages.length - 1;
  }
  $('sequence').replaceChildren(
    ...l.moves.slice(from(), end()).map((t, j) => {
      const b = button(fmt(t), () => seek(from() + j));
      b.title = 'Show position before turn ' + (j + 1) + ' · ' + describe(t);
      b.setAttribute('aria-label', b.title);
      return b;
    }),
  );
  pressed($('repeat'), false);
  cards();
  notes();
  sync();
}
function goToPlayer() {
  if ($('workspace').getBoundingClientRect().top < 0)
    $('workspace').scrollIntoView({ block: 'start', behavior: reduced.matches ? 'instant' : 'smooth' });
}
function cards() {
  $('cards').replaceChildren(
    ...list().map((l, i) => {
      const learned = isPattern() && saved.has(l.label + (i === 0 && alternate() ? '-repeat' : '') + '-0');
      const b = button(
        '<span><strong>' +
          l.label +
          '</strong><small>' +
          (isPattern()
            ? (i === 0 && alternate() ? 30 : l.moves.length) + ' moves'
            : l.stages.length + ' stages') +
          (learned ? ' · Recalled' : '') +
          '</small></span>',
        () => {
          select(mode, i);
          viewer.view();
          goToPlayer();
        },
      );
      b.prepend(thumbnail(isPattern() ? l.states.at(-1) : l.states[0]));
      pressed(b, i === selected[mode]);
      if (i === selected[mode]) b.insertAdjacentHTML('beforeend', '<em>' + icon('check') + '</em>');
      return b;
    }),
  );
}
function notes() {
  const l = lesson();
  set('note-title', isPattern() ? 'Memory guide' : 'Solve breakdown');
  set('note-name', l.label);
  set(
    'summary',
    isPattern()
      ? 'Start solved, with yellow on top and green facing you. Practise each group in order. Performing the full sequence ' +
          l.cycle +
          ' times in total restores the solved cube.'
      : l.caption,
  );
  $('source').href = isPattern() ? guide : reference[l.key];
  $('source').innerHTML =
    (isPattern() ? 'Cube Guide 3D' : l.key === 'Record' ? 'Published reconstruction' : 'Method reference') +
    icon('out');
  $('parts').replaceChildren(
    ...(isPattern() ? l.parts : l.stages).map(([title, tip], i) => {
      const b = button(
        '<span>' +
          two(i + 1) +
          '</span><div><strong>' +
          fmt(title) +
          '</strong><p>' +
          tip +
          '</p></div>' +
          icon('play'),
        () => {
          if (isPattern()) {
            seek(l.offsets[i]);
            playTo(l.offsets[i + 1] ?? end());
          } else select(mode, selected[mode], i);
          goToPlayer();
        },
      );
      b.title = isPattern() ? 'Play this group' : 'Open this stage';
      return b;
    }),
  );
}
function update() {
  if (mode === 'free') {
    set('caption', timed ? 'Timed solve' : 'Free play');
    set('moves', history.length + (history.length === 1 ? ' turn' : ' turns'));
    $('undo').disabled = !history.length || viewer.busy || finished !== null;
    return;
  }
  const l = lesson(),
    done = index === end(),
    step = index - from(),
    size = end() - from();
  visible('watch', !quiz);
  visible('quiz', quiz);
  visible('library', !quiz);
  set('desc', isPattern() ? l.caption : l.stages[stage][1]);
  set(
    'caption',
    preview
      ? 'Pattern preview'
      : animating
        ? fmt(animating) + '   ·   ' + describe(animating)
        : done
          ? isPattern()
            ? 'Pattern complete'
            : index === l.moves.length
              ? 'Solved'
              : 'Stage complete'
          : quiz
            ? 'Memory practice'
            : isPattern()
              ? 'Follow along'
              : 'Stage ' + (stage + 1) + ' of ' + l.stages.length,
  );
  if (quiz) {
    set('challenge', done ? 'Sequence complete' : 'Move ' + (step + 1) + ' of ' + size);
    $('hint').disabled = viewer.busy;
    visible('answers', !done);
    visible('hint', !done);
    if (done) {
      if (!usedHint && !mistakes) {
        saved.add(badge());
        try {
          localStorage.setItem('mast.cube.recalled', JSON.stringify([...saved]));
        } catch {}
        set('feedback', 'Perfect recall. All ' + size + ' moves correct without a hint.');
      } else
        set(
          'feedback',
          'Finished with ' +
            mistakes +
            ' incorrect ' +
            (mistakes === 1 ? 'turn' : 'turns') +
            (usedHint ? ' and hints.' : '.') +
            ' Try a clean run.',
        );
    }
    return;
  }
  [...$('sequence').children].forEach((b, j) => {
    b.classList.toggle('past', j < step);
    if (!preview && j === step - (backward && animating ? 1 : 0)) b.setAttribute('aria-current', 'step');
    else b.removeAttribute('aria-current');
  });
  const now = animating || token();
  set(
    'instruction',
    preview
      ? 'Starts from a solved cube'
      : done && !animating
        ? index === l.moves.length
          ? isPattern()
            ? 'Pattern complete'
            : 'Cube solved'
          : 'Stage complete'
        : (animating ? '' : 'Next  ') + fmt(now) + '  ·  ' + describe(now),
  );
  set('count', step + ' / ' + size);
  $('seek').max = size;
  $('seek').value = step;
  $('seek').style.setProperty('--progress', (100 * step) / size + '%');
  $('prev').disabled = ((!index || index === from()) && !preview) || viewer.busy;
  $('next').disabled = done || viewer.busy;
  $('play').innerHTML = playing
    ? icon('pause') + 'Pause'
    : paused
      ? icon('play') + 'Resume'
      : done && !viewer.busy
        ? icon('reset') + 'Replay'
        : icon('play') + 'Play';
  $('practice').innerHTML = icon('cap') + (saved.has(badge()) ? 'Practise again' : 'Practise from memory');
}
function seek(n) {
  stop();
  preview = false;
  index = n;
  sync();
}
let bound = null;
function playTo(limit = null) {
  bound = limit;
  playing = true;
  paused = false;
  if (viewer.busy) {
    viewer.pause(false);
    update();
    return;
  }
  if (preview || index === end()) {
    index = from();
    preview = false;
    sync();
  }
  advance();
}
function toggle() {
  if (paused) {
    paused = false;
    playing = true;
    viewer.pause(false);
    update();
    if (!viewer.busy) advance();
    return;
  }
  if (!playing) {
    playTo();
    return;
  }
  playing = false;
  paused = true;
  clearTimeout(waitTimer);
  viewer.pause(true);
  update();
}
function advance() {
  if (!playing) return;
  if (index === (bound ?? end())) {
    if (bound === null && loop) {
      seek(from());
      playTo();
      return;
    }
    if (bound === null && mode === 'methods' && $('auto').checked && stage + 1 < lesson().stages.length) {
      select(mode, selected[mode], stage + 1);
      playTo();
      return;
    }
    playing = false;
    update();
    return;
  }
  stepTurn(1);
}
async function stepTurn(direction, manual = false) {
  if (viewer.busy) return;
  if (manual) {
    playing = paused = false;
    clearTimeout(waitTimer);
    bound = null;
  }
  if (preview) {
    preview = false;
    index = direction < 0 ? end() : from();
    viewer.show(homeState());
  }
  if (direction < 0 ? index <= from() : index >= end()) return;
  const gen = generation;
  backward = direction < 0;
  animating = backward ? inverse(lesson().moves[index - 1]) : token();
  const speed = +$('speed').value;
  const duration = quiz ? 300 : (animating.includes('2') ? 740 : 555) / speed;
  const turn = viewer.turn(parse(animating), reduced.matches ? 1 : duration);
  update();
  if (!(await turn) || gen !== generation) return;
  index += direction;
  animating = '';
  if (quiz) set('feedback', 'Correct. What comes next?');
  sync();
  if (
    playing &&
    index === (bound ?? end()) &&
    (bound !== null || (!loop && (isPattern() || !$('auto').checked || stage + 1 === lesson().stages.length)))
  ) {
    playing = false;
    update();
  }
  if (playing)
    waitTimer = setTimeout(
      advance,
      (index === (bound ?? end()) ? 560 : 180) / speed + (reduced.matches ? duration : 0),
    );
}
$('variant').onchange = () => select('patterns', 0);
$('play').onclick = toggle;
$('prev').onclick = () => stepTurn(-1, true);
$('next').onclick = () => stepTurn(1, true);
$('start').onclick = () => seek(from());
$('seek').oninput = (e) => seek(+e.target.value + from());
$('repeat').onclick = () => {
  loop = !loop;
  pressed($('repeat'), loop);
};
$('stage').onchange = (e) => select(mode, selected[mode], +e.target.value);
$('continue').onclick = () => select(mode, selected[mode], stage + 1);
for (const [id, offset] of [
  ['older', -1],
  ['newer', 1],
])
  $(id).onclick = () => select(mode, (selected[mode] + offset + list().length) % list().length);
document
  .querySelectorAll('[data-mode]')
  .forEach((b) => (b.onclick = () => select(b.dataset.mode, selected[b.dataset.mode])));

function pad(id, faces, action) {
  $(id).style.setProperty('--faces', faces.length);
  $(id).replaceChildren(
    ...['', "'", '2'].flatMap((suffix) =>
      faces.map((f) => {
        const t = f + suffix,
          b = button(fmt(t), () => action(t));
        b.title = describe(t);
        return b;
      }),
    ),
  );
}
function practise() {
  quiz = true;
  mistakes = 0;
  usedHint = false;
  seek(from());
  const extras = ['M', 'r', 'x', 'y'].filter((f) =>
    lesson()
      .moves.slice(from(), end())
      .some((t) => t[0] === f),
  );
  pad('answers', ['R', 'L', 'U', 'D', 'F', 'B', ...extras], guess);
  set('feedback', 'Choose the next turn. A wrong guess leaves the cube in place.');
}
function guess(t) {
  if (viewer.busy || index === end()) return;
  if (t === token().replace("2'", '2')) stepTurn(1, true);
  else {
    mistakes++;
    set('feedback', fmt(t) + ' is not the next move. Try again or reveal a hint.');
  }
}
$('practice').onclick = $('retry').onclick = practise;
$('hint').onclick = () => {
  if (!viewer.busy) {
    usedHint = true;
    set('feedback', fmt(token()) + ' · ' + describe(token()));
  }
};
$('leave').onclick = () => {
  quiz = false;
  seek(index);
  cards();
};

function dialog(title, content) {
  set('dialog-title', title);
  $('details').innerHTML = content;
  $('dialog').showModal();
}
$('notation').onclick = () =>
  dialog(
    'Reading the moves',
    '<p>Look directly at the face you are turning. Keep the same grip as you follow the sequence. Dragging changes your view only.</p><p><b>R</b> right · <b>L</b> left · <b>U</b> top · <b>D</b> bottom · <b>F</b> front · <b>B</b> back</p><p><b>R</b> turns clockwise. <b>R′</b> turns anticlockwise. <b>R2</b> is a half-turn in either direction.</p><p><b>M</b> moves the middle slice like L. <b>r</b> moves the two right layers together. <b>x</b>, <b>y</b> and <b>z</b> rotate the whole cube like R, U and F. A prime reverses the rotation.</p><p>Select a move to jump to the position just before it. Use ← and → to step or Space to play and pause.</p>',
  );
$('setupBtn').onclick = () =>
  dialog(
    'Set up this solve',
    '<p>Start solved with green facing you and yellow on top. Apply the setup once, then start at stage one.</p><strong>' +
      fmt(
        lesson().scramble ||
          [...lesson().moves]
            .reverse()
            .map((t) => inverse(t).replace("2'", '2'))
            .join(' '),
      ) +
      '</strong><p>' +
      lesson().caption +
      '</p>',
  );

function clock() {
  if (started === null) return;
  const cs = Math.floor(((finished ?? performance.now()) - started) / 10);
  set('time', Math.floor(cs / 6000) + ':' + two(Math.floor(cs / 100) % 60) + '.' + two(cs % 100));
  if (finished === null) requestAnimationFrame(clock);
}
function reset(random) {
  stop();
  free = solved();
  history = [];
  started = finished = null;
  timed = random;
  set('time', '0:00.00');
  const scr = [];
  if (random) {
    while (scr.length < 20) {
      const f = 'RLUDFB'[Math.floor(Math.random() * 6)];
      if (scr.at(-1)?.[0] === f) continue;
      const t = f + ['', "'", '2'][Math.floor(Math.random() * 3)];
      scr.push(t);
      apply(free, t);
    }
  }
  set('mix', scr.length ? 'Scramble  ·  ' + fmt(scr.join(' ')) : '');
  set(
    'message',
    random
      ? 'Ready. Your first turn starts the timer.'
      : 'Solved cube. Try a few turns or start a timed solve.',
  );
  sync();
}
let previousMessage;
function gestureLabel(t) {
  if (t) {
    previousMessage ??= $('message').textContent;
    set('message', fmt(t) + '  ·  ' + describe(t));
  } else if (previousMessage !== undefined) {
    set('message', previousMessage);
    previousMessage = undefined;
  }
  set('caption', t ? fmt(t) + ' · ' + describe(t) : timed ? 'Timed solve' : 'Free play');
}
viewer.directTurns(
  () => mode === 'free' && finished === null,
  ({ turn, angle }) => {
    previousMessage = undefined;
    freeTurn(turn, false, angle);
  },
  gestureLabel,
);
async function freeTurn(t, undo = false, startAngle = 0) {
  if (viewer.dragging) return;
  if (mode !== 'free' || finished !== null) return;
  if (viewer.busy) {
    if (!undo && queue.length < 30) queue.push(t);
    return;
  }
  if (timed && started === null) {
    started = performance.now();
    clock();
  }
  const gen = generation;
  set('message', fmt(t) + '  ·  ' + describe(t));
  $('undo').disabled = true;
  const motion = parse(t);
  const duration = startAngle ? Math.max(55, 155 * (1 - Math.abs(startAngle / motion.angle))) : 195;
  if (!(await viewer.turn(motion, reduced.matches ? 1 : duration, startAngle)) || gen !== generation) return;
  apply(free, t);
  if (undo) history.pop();
  else history.push(t);
  if (timed && faceSolved(free)) {
    finished = performance.now();
    queue = [];
    set('message', 'Solved! Scramble again to beat your time.');
  }
  sync();
  if (queue.length) freeTurn(queue.shift());
}
pad('pad', ['R', 'L', 'U', 'D', 'F', 'B', 'M', 'E', 'S'], freeTurn);
$('undo').onclick = () => freeTurn(inverse(history.at(-1)), true);
$('scramble').onclick = () => reset(true);
$('clear').onclick = () => reset(false);

$('views').onclick = () => {
  const show = $('options').hidden;
  visible('options', show);
  $('views').setAttribute('aria-expanded', String(show));
};
$('arrows').onchange = () => viewer.arrows($('arrows').checked);
$('labels').onchange = $('focus').onchange = display;
$('home').onclick = () => viewer.view();
document.querySelectorAll('[data-view]').forEach(
  (b) =>
    (b.onclick = () => {
      viewer.view(b.dataset.view);
      $('views').click();
    }),
);
document.addEventListener('pointerdown', (e) => {
  if (!$('options').hidden && !e.target.closest('#views,#options')) $('views').click();
});
$('full').onclick = () => {
  const expanded = document.body.classList.toggle('expanded');
  $('full').innerHTML = icon(expanded ? 'collapse' : 'expand');
  $('full').title = expanded ? 'Exit expanded view' : 'Expand workspace';
  $('full').setAttribute('aria-label', $('full').title);
};
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || $('dialog').open) return;
  if (e.key === 'Escape') {
    if (!$('options').hidden) $('views').click();
    else if (document.body.classList.contains('expanded')) $('full').click();
    return;
  }
  if (e.target.matches('select,input,textarea')) return;
  if (mode === 'free' || quiz) {
    const key = e.key.toUpperCase();
    if ((quiz ? /^[RLUDFBM]$/ : /^[RLUDFBMES]$/).test(key) && !e.repeat) {
      e.preventDefault();
      (quiz ? guess : freeTurn)(key + (e.shiftKey ? "'" : ''));
    }
  } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault();
    stepTurn(e.key === 'ArrowRight' ? 1 : -1, true);
  } else if (e.code === 'Space' && !e.target.matches('button,a')) {
    e.preventDefault();
    toggle();
  }
});
select('patterns', 0);
