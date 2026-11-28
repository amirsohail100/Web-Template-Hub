// STAND-IN DATA. The spec's 900-point centreline and its 8,004-dot halftone
// were not transcribed. These are generated shapes in the same coordinate
// spaces, so the animation logic runs. Replace CIRCUIT_PATH and CIRCUIT_MARKERS
// with the spec's arrays for the real layout.
const N = 900;
const raw = [];
for (let i = 0; i < N; i += 1) {
  const a = (i / N) * Math.PI * 2;
  const r = 1 + 0.18 * Math.sin(3 * a) + 0.08 * Math.cos(5 * a);
  raw.push([720 + 560 * r * Math.cos(a), 400 + 300 * r * Math.sin(a)]);
}
raw.push(raw[0]);
export const CIRCUIT_PATH = raw;

// Distance along the path at which each marker lights (in path units).
const cum = [0];
for (let i = 1; i < raw.length; i += 1) {
  cum.push(cum[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
}
export const CUMULATIVE = cum;
export const TOTAL = cum[cum.length - 1];
export const CIRCUIT_MARKERS = [0.14, 0.4, 0.62, 0.88].map((f) => {
  const idx = Math.floor(f * (raw.length - 1));
  return { x: raw[idx][0], y: raw[idx][1], d: cum[idx] };
});
