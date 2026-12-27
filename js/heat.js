// =====================================================================
// The heat ramp every canvas and shader on this branch shares.
// blue -> cyan -> amber -> ember -> red -> white-hot. No purple stop.
// =====================================================================
export const STOPS = [
  [0, [10, 16, 51]], [0.2, [47, 107, 255]], [0.42, [25, 195, 214]], [0.62, [255, 204, 61]],
  [0.8, [255, 107, 26]], [0.92, [240, 40, 60]], [1, [255, 244, 214]],
];
export const C = { cold: '#0a1033', deep: '#111a4a', blue: '#2f6bff', cyan: '#19c3d6', amber: '#ffcc3d', ember: '#ff6b1a', red: '#f0283c', whitehot: '#fff4d6', frost: '#eef1ff', frost3: '#8d97c9' };
export function ramp(t) {
  t = Math.min(1, Math.max(0, t));
  for (let i = 1; i < STOPS.length; i++) {
    const [b, cb] = STOPS[i]; if (t > b) continue;
    const [a, ca] = STOPS[i - 1], u = (t - a) / (b - a);
    return ca.map((v, k) => Math.round(v + (cb[k] - v) * u));
  }
  return STOPS[STOPS.length - 1][1];
}
export const heat = (t, a = 1) => { const [r, g, b] = ramp(t); return `rgba(${r},${g},${b},${a})`; };
