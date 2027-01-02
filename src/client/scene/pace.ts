/** How far the board has eased off because the machine could not keep up. At one the
 * city measures its shade at half size; at two ambient life takes half the frames. */
export const strain = { level: 0 };
/** Below 45 frames a second over a stretch of 90 is not keeping up. */
const STRETCH = { frames: 90, ms: 2000 };

/** Fed the time of every frame, eases the board off one step per slow stretch. */
export function watchPace() {
  let start = 0;
  let last = 0;
  let frames = 0;
  return (now: number) => {
    // A long gap is a rest or a load, and says nothing about the machine.
    if (now - last > 250) {
      start = now;
      frames = 0;
    } else if (++frames === STRETCH.frames) {
      if (now - start > STRETCH.ms)
        strain.level = Math.min(2, strain.level + 1);
      start = now;
      frames = 0;
    }
    last = now;
  };
}
