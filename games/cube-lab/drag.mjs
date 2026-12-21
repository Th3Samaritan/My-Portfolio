import { Box3, Raycaster, Vector2, Vector3 } from 'three';
import { parse } from './core.mjs';

const bounds = new Box3(new Vector3(-1.5, -1.5, -1.5), new Vector3(1.5, 1.5, 1.5));
const names = ['LMR', 'DEU', 'BSF'];
const quarter = Math.PI / 2;

// Use the same outer surface for both renderers. Project the two local face
// directions at the actual contact point so a reversed camera needs no special cases.
export function pickLayer(camera, width, height, x, y) {
  camera.updateMatrixWorld();
  const ray = new Raycaster();
  ray.setFromCamera(new Vector2((2 * x) / width - 1, 1 - (2 * y) / height), camera);
  const point = ray.ray.intersectBox(bounds, new Vector3());
  if (!point) return null;
  const coords = point.toArray();
  const face = coords.findIndex((v) => Math.abs(v) > 1.499999);
  if (face < 0) return null;
  const normal = new Vector3().setComponent(face, Math.sign(coords[face]));
  const options = [];
  for (let axis = 0; axis < 3; axis++) {
    if (axis === face) continue;
    const along = new Vector3().setComponent(axis, 1).cross(normal);
    const pixel = (t) => {
      const projected = point.clone().addScaledVector(along, t).project(camera);
      return new Vector2((projected.x * width) / 2, (-projected.y * height) / 2);
    };
    const direction = pixel(0.5).sub(pixel(-0.5));
    const scale = direction.length();
    const layer = Math.max(-1, Math.min(1, Math.round(coords[axis])));
    options.push({ direction: direction.normalize(), scale, token: names[axis][layer + 1] });
  }
  return { options, lock: null };
}

export function dragTurn(hit, dx, dy) {
  const delta = new Vector2(dx, dy);
  if (!hit.lock) {
    if (delta.length() < 7) return null;
    const [a, b] = hit.options;
    hit.lock = Math.abs(delta.dot(a.direction)) > Math.abs(delta.dot(b.direction)) ? a : b;
  }
  const { direction, scale, token } = hit.lock;
  const travel = delta.dot(direction);
  const length = Math.max(48, 1.65 * scale);
  const angle = quarter * Math.max(-1, Math.min(1, travel / length));
  const turn = token + (parse(token).angle * travel < 0 ? "'" : '');
  return { turn, angle, commit: Math.abs(travel) >= Math.max(13, length * 0.23) };
}

// OrbitControls still owns pointer capture and pinch. Suppress one-finger
// camera rotation only while the first pointer is holding the cube.
export function bindDrag(canvas, camera, controls, handlers) {
  let grip = null;
  function cancel() {
    if (!grip) return;
    grip = null;
    controls.enableRotate = true;
    handlers.cancel();
  }
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (grip) {
        cancel();
        return;
      }
      if (!handlers.enabled() || e.button !== 0 || !e.isPrimary) return;
      const rect = canvas.getBoundingClientRect();
      const hit = pickLayer(camera, rect.width, rect.height, e.clientX - rect.left, e.clientY - rect.top);
      if (!hit) return;
      controls.enableRotate = false;
      grip = { id: e.pointerId, hit, x: e.clientX, y: e.clientY };
    },
    true,
  );
  const action = (e) => dragTurn(grip.hit, e.clientX - grip.x, e.clientY - grip.y);
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (!grip || grip.id !== e.pointerId) return;
      const drag = action(e);
      if (drag) handlers.preview(drag);
    },
    true,
  );
  canvas.addEventListener(
    'pointerup',
    (e) => {
      if (!grip || grip.id !== e.pointerId) return;
      const drag = action(e);
      grip = null;
      controls.enableRotate = true;
      if (drag?.commit) handlers.commit(drag);
      else handlers.cancel();
    },
    true,
  );
  for (const event of ['pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(
      event,
      (e) => {
        if (e.pointerId === grip?.id) cancel();
      },
      true,
    );
  }
  canvas.addEventListener('wheel', cancel, true);
  window.addEventListener('blur', cancel);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') cancel();
  });
  return {
    cancel,
    get active() {
      return !!grip;
    },
  };
}
