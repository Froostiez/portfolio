// Computes the shapes away from the page, so that the picture never stutters.
import { F, PX, fill } from './shapes.js';

onmessage = ({ data }) => {
  if (data.PX) {
    Object.assign(PX, data.PX);
    return;
  }
  const f = F[data.f]();
  for (let k = 0; k < 4; k++) {
    const r = fill(f, data.n);
    postMessage(
      { i: data.i, k, r },
      r.map((a) => a.buffer),
    );
  }
};
