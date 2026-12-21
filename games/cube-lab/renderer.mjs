import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { bindDrag } from './drag.mjs';
import { solved, affected, dirs, parse } from './core.mjs';

const colors = {
  W: '#fcfbf3',
  Y: '#ffcf0a',
  R: '#e51d38',
  O: '#ff6715',
  G: '#00ad69',
  B: '#1668ed',
  dim: '#70747b',
};
const vec = (p) => new T.Vector3(...p);
const clamp = (n) => Math.min(1, Math.max(0, n));
const easing = (t) => t * t * (3 - 2 * t);
const axes = ['x', 'y', 'z'];
function cameraFor(width, height) {
  const camera = new T.PerspectiveCamera(26, width / height, 0.1, 100);
  camera.position.set(7.9, 6.1, 9.7).normalize().multiplyScalar(13.8);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  return camera;
}
// The same perspective projection supplies thumbnails and a non-WebGL renderer.
// Project the body and sticker corners after the layer transform, then paint
// back to front, culling interior-facing polygons.
function projectCube(canvas, camera, model, move, angle, labels, dim) {
  const w = canvas.width,
    h = canvas.height,
    ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  const faces = [];
  const rot = new T.Matrix4();
  if (move) rot.makeRotationAxis(vec(dirs[move.axis * 2]), angle);
  for (const c of model) {
    const moving = move && affected(c.p, move);
    const transform = (v) => (moving ? v.applyMatrix4(rot) : v);
    const centre = transform(vec(c.p));
    for (const normal of dirs) {
      const n = transform(vec(normal));
      const mid = centre.clone().addScaledVector(n, 0.5);
      if (camera.position.clone().sub(mid).dot(n) < 0) continue;
      const i = normal.findIndex(Boolean);
      const u = transform(vec(dirs[((i + 1) % 3) * 2])),
        v = transform(vec(dirs[((i + 2) % 3) * 2]));
      const sticker = c.s.find((s) => s.n[i] === normal[i]);
      const project = (p) => {
        p.project(camera);
        return [((p.x + 1) * w) / 2, ((1 - p.y) * h) / 2];
      };
      const square = (size) =>
        [
          [-1, -1],
          [-1, 1],
          [1, 1],
          [1, -1],
        ].map(([x, y]) =>
          project(
            mid
              .clone()
              .addScaledVector(u, x * size)
              .addScaledVector(v, y * size),
          ),
        );
      faces.push({
        d: mid.distanceToSquared(camera.position),
        n,
        body: square(0.5),
        face: square(0.443),
        pos: project(mid),
        letter: sticker && (dim(c) ? 'dim' : sticker.c),
      });
    }
  }
  function fill(points, r, color) {
    ctx.beginPath();
    points.forEach(([x, y], i) => {
      const [a, b] = points[(i + 3) % 4],
        [c, d] = points[(i + 1) % 4];
      ctx[i ? 'lineTo' : 'moveTo'](x + (a - x) * r, y + (b - y) * r);
      ctx.quadraticCurveTo(x, y, x + (c - x) * r, y + (d - y) * r);
    });
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
  for (const { body, face, letter, n, pos } of faces.sort((a, b) => b.d - a.d)) {
    fill(body, 0.08, '#1b1c21');
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = '#17171b';
    ctx.stroke();
    if (!letter) continue;
    fill(face, 0.14, colors[letter]);
    const shade = 0.095 * n.x - 0.09 * n.y;
    ctx.fillStyle = shade > 0 ? 'rgba(0,0,0,' + shade + ')' : 'rgba(255,255,255,' + -shade + ')';
    ctx.fill();
    if (labels && letter !== 'dim') {
      ctx.fillStyle = '#19191b';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold ' + h * 0.051 + 'px sans-serif';
      ctx.fillText(letter, ...pos);
    }
  }
}
export function thumbnail(state) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 192;
  const cam = cameraFor(1, 1);
  cam.position.set(8, 7, 9).setLength(11.7);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld();
  projectCube(canvas, cam, state, null, 0, false, () => false);
  canvas.setAttribute('aria-hidden', 'true');
  return canvas;
}
function makeScene(renderer) {
  const scene = new T.Scene(),
    pivot = new T.Group();
  scene.add(pivot);
  const box = new RoundedBoxGeometry(0.989, 0.989, 0.989, 3, 0.105);
  const body = new T.MeshStandardMaterial({ color: 0x17181c, roughness: 0.39, metalness: 0.08 });
  // Bevel the rim independently from the corner radius so the panels stay thin.
  const shape = new T.Shape(),
    a = 0.423,
    r = 0.105;
  shape.moveTo(-a + r, -a);
  shape.lineTo(a - r, -a);
  shape.quadraticCurveTo(a, -a, a, -a + r);
  shape.lineTo(a, a - r);
  shape.quadraticCurveTo(a, a, a - r, a);
  shape.lineTo(-a + r, a);
  shape.quadraticCurveTo(-a, a, -a, a - r);
  shape.lineTo(-a, -a + r);
  shape.quadraticCurveTo(-a, -a, -a + r, -a);
  const tile = new T.ExtrudeGeometry(shape, {
    depth: 0.009,
    bevelThickness: 0.018,
    bevelSize: 0.023,
    bevelSegments: 3,
    curveSegments: 5,
  });
  const materials = {},
    marked = {};
  for (const [key, color] of Object.entries(colors)) {
    materials[key] = new T.MeshStandardMaterial({ color, roughness: 0.32 });
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#191b21';
    ctx.font = 'bold 58px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(key, 64, 85);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.offset.set(0.5, 0.5);
    marked[key] = new T.MeshStandardMaterial({ map, roughness: 0.4 });
  }
  const pieces = solved().map((c) => {
    const group = new T.Group();
    scene.add(group);
    const core = new T.Mesh(box, body);
    group.add(core);
    const tiles = c.s.map((s) => {
      const mesh = new T.Mesh(tile, materials[s.c]);
      group.add(mesh);
      return mesh;
    });
    return { group, tiles };
  });
  scene.add(new T.Mesh(new T.SphereGeometry(0.78, 24, 16), body));
  scene.add(new T.HemisphereLight(0xfffaff, 0xd6deff, 1.72));
  function light(p, color, power) {
    const l = new T.DirectionalLight(color, power);
    l.position.set(...p);
    scene.add(l);
  }
  light([-4, 7, 5], 0xfffaf1, 1.97);
  light([5, 2, 3], 0xfffaff, 0.93);
  light([2, 4, -5], 0xe7f2ff, 1.63);
  light([-3, -4, -2], 0xffffff, 1.15);
  return {
    sync(model, move, labels, dim) {
      pivot.rotation.set(0, 0, 0);
      model.forEach((c, i) => {
        const { group, tiles } = pieces[i],
          parent = move && affected(c.p, move) ? pivot : scene;
        if (parent !== group.parent) parent.add(group);
        group.position.fromArray(c.p);
        c.s.forEach((s, j) => {
          const tile = tiles[j],
            normal = vec(s.n);
          tile.position.copy(normal).multiplyScalar(0.493);
          tile.quaternion.setFromUnitVectors(vec([0, 0, 1]), normal);
          tile.material = dim(c) ? materials.dim : (labels ? marked : materials)[s.c];
        });
      });
    },
    draw(cam, move, angle) {
      if (move) pivot.rotation[axes[move.axis]] = angle;
      renderer.render(scene, cam);
    },
  };
}

export function createViewer(container, axis) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', '3D Rubik’s Cube');
  container.append(canvas);
  const camera = cameraFor(1, 1),
    controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.12;
  controls.minDistance = 8;
  controls.maxDistance = 23;
  let renderer, scene;
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
  if (gl) {
    renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
    renderer.setClearColor(0, 0);
    scene = makeScene(renderer);
  }
  let model = solved(),
    move = null,
    angle = 0,
    labels = false,
    dim = () => false,
    frame,
    task,
    dirty = true;
  let gestures;
  function sync() {
    scene?.sync(model, move, labels, dim);
    dirty = true;
    request();
  }
  function resize() {
    const w = container.clientWidth,
      h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.zoom = Math.min(1, (w / h) * 1.02);
    camera.updateProjectionMatrix();
    const pixel = Math.min(Math.max(devicePixelRatio || 1, 1.25), 2, Math.sqrt(1100000 / (w * h)));
    if (renderer) {
      renderer.setPixelRatio(pixel);
      renderer.setSize(w, h, false);
    } else {
      canvas.width = w * pixel;
      canvas.height = h * pixel;
    }
    dirty = true;
    request();
  }
  const overlay = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  overlay.setAttribute('aria-hidden', 'true');
  overlay.id = 'direction';
  container.append(overlay);
  let arrows = true;
  // Project a short arc around the actual turn axis. For a hidden face place
  // it on the visible strip, preserving the correct direction as we orbit.
  function drawArrow() {
    if (!arrows || !move) {
      overlay.replaceChildren();
      return;
    }
    const w = container.clientWidth,
      h = container.clientHeight;
    const up = vec(dirs[move.axis * 2]);
    const norm = camera.position.clone().normalize(),
      dot = up.dot(norm);
    const faceOn = Math.abs(dot) > 0.84 && Math.sign(dot) === Math.sign(move.layer);
    const radial = norm.addScaledVector(up, -dot);
    if (radial.lengthSq() < 0.0001) radial.copy(vec(dirs[((move.axis + 1) % 3) * 2]));
    radial.normalize();
    const depth = faceOn
      ? Math.sign(move.layer) * 1.57
      : move.layer === 9
        ? 0
        : Math.sign(move.layer) * (Math.abs(move.layer) === 2 ? 0.5 : 1);
    const radius = faceOn ? 1.15 : 1.92;
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const a = (i / 16 - 0.5) * (faceOn ? 1.55 : 0.72) * Math.sign(move.angle);
      const pos = radial
        .clone()
        .applyAxisAngle(up, a)
        .multiplyScalar(radius)
        .addScaledVector(up, depth)
        .project(camera);
      pts.push([((pos.x + 1) * w) / 2, ((1 - pos.y) * h) / 2]);
    }
    const [x, y] = pts.at(-1),
      [a, b] = pts.at(-3),
      theta = Math.atan2(y - b, x - a);
    const head = (d) => [x - 11 * Math.cos(theta + d), y - 11 * Math.sin(theta + d)];
    const path = 'M' + pts.join(' L') + ' M' + head(0.68) + ' L' + [x, y] + ' L' + head(-0.68);
    overlay.innerHTML =
      '<g stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="' +
      path +
      '" stroke="#161717bd" stroke-width="7"/><path d="' +
      path +
      '" stroke="white" stroke-width="3.5"/></g>';
  }
  const gizmo = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  gizmo.setAttribute('viewBox', '-38 -38 76 76');
  axis.append(gizmo);
  function orient() {
    gizmo.innerHTML =
      ['R', 'U', 'F']
        .map((label, i) => {
          const v = vec(dirs[i * 2]).transformDirection(camera.matrixWorldInverse);
          const color = ['#cc571e', '#716b3f', '#127453'][i];
          return (
            '<g fill="' +
            color +
            '"><path d="M0 0L' +
            v.x * 22 +
            ' ' +
            -v.y * 22 +
            '" stroke="' +
            color +
            '" stroke-width="1.8"/><text x="' +
            v.x * 32 +
            '" y="' +
            (-v.y * 32 + 4) +
            '" font-size="12" text-anchor="middle" font-weight="700">' +
            label +
            '</text></g>'
          );
        })
        .join('') + '<circle r="3" fill="#434340"/>';
  }
  function request() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function draw(now) {
    frame = 0;
    if (!gestures?.active && controls.update()) {
      dirty = true;
      request();
    }
    let done;
    if (task) {
      if (!task.paused) {
        task.time += Math.max(0, now - task.last);
        task.last = now;
        const t = clamp(task.time / task.duration);
        angle = task.start + (move.angle - task.start) * easing(t);
        dirty = true;
        if (t === 1) {
          done = task.resolve;
          task = null;
        } else request();
      }
    }
    if (dirty) {
      camera.updateMatrixWorld();
      if (scene) scene.draw(camera, move, angle);
      else projectCube(canvas, camera, model, move, angle, labels, dim);
      orient();
      drawArrow();
      dirty = false;
    }
    done?.(true);
  }
  controls.addEventListener('change', () => {
    dirty = true;
    request();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    dirty = true;
    request();
  });
  new ResizeObserver(resize).observe(container);
  resize();
  function view(name = 'front') {
    gestures?.cancel();
    controls.enableDamping = false;
    controls.update();
    camera.position
      .fromArray(
        { front: [7.9, 6.1, 9.7], back: [-7.9, 6.1, -9.7], top: [0, 1, 0.001], bottom: [0, -1, 0.001] }[name],
      )
      .setLength(13.8);
    controls.update();
    controls.enableDamping = true;
    dirty = true;
    request();
  }
  return {
    view,
    arrows(value) {
      arrows = value;
      dirty = true;
      request();
    },
    directTurns(enabled, commit, preview) {
      gestures = bindDrag(canvas, camera, controls, {
        enabled: () => !task && enabled(),
        preview(drag) {
          const first = !move;
          preview(drag.turn);
          move = parse(drag.turn);
          angle = drag.angle;
          if (first) sync();
          else {
            dirty = true;
            request();
          }
        },
        cancel() {
          preview(null);
          move = null;
          angle = 0;
          sync();
        },
        commit,
      });
    },
    get dragging() {
      return !!gestures?.active;
    },
    show(state) {
      gestures?.cancel();
      task?.resolve(false);
      task = null;
      move = null;
      angle = 0;
      model = state;
      sync();
    },
    display(marked, predicate) {
      labels = marked;
      dim = predicate;
      sync();
    },
    turn(m, duration, start = 0) {
      move = m;
      angle = start;
      sync();
      return new Promise((resolve) => {
        task = { start, resolve, paused: false, last: performance.now(), time: 0, duration };
      });
    },
    pause(paused) {
      if (task) {
        task.paused = paused;
        task.last = performance.now();
        request();
      }
    },
    get busy() {
      return !!task;
    },
  };
}
