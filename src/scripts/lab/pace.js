/** Watches the time between two images of a 3D version. Every 4 seconds: 'lighter' when the device does not keep up,
    then 'slow' if the lighter drawing did not help. A device without a graphics card is 'slow' at once.
    The median is used: a short pause (another tab, a shader being prepared) does not count. */
export function pace() {
  let times = [], sum = 0, late = false;
  return (ms) => {
    times.push(ms);
    sum += ms;
    if (sum < 4000 || times.length < 3) return '';
    const median = times.sort((a, b) => a - b)[times.length >> 1];
    times = [];
    sum = 0;
    if (median < 120) {
      late = false;
      return '';
    }
    const verdict = late || median > 700 ? 'slow' : 'lighter';
    late = true;
    return verdict;
  };
}
