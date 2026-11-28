// One rAF loop shared by everything. Subscribers run only when
// time - last > framerate(), so 0 = every tick.
const subs = new Set();
let rafId = 0;

const loop = (time) => {
  rafId = requestAnimationFrame(loop);
  for (const s of [...subs]) {
    if (time - s.last > s.framerate()) {
      s.last = time;
      s.cb(time);
    }
  }
};

export function subscribe(cb, framerate = () => 0) {
  const s = { cb, framerate, last: -Infinity };
  subs.add(s);
  if (!rafId) rafId = requestAnimationFrame(loop);
  return () => {
    subs.delete(s);
    if (!subs.size && rafId) { cancelAnimationFrame(rafId); rafId = 0; }
  };
}
