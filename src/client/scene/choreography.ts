import type { Group, Object3D, Vector3 } from "three";
import type { Vec3 } from "./board-layout.js";

export function restPose() {
  return { yaw: 0, phase: 0, walk: 0, cheer: 0 };
}
export type PawnPose = ReturnType<typeof restPose>;

// The aircraft's local +X is its nose. Use the derivative of the flight path
// to steer, so even short transfers have a continuous approach heading.
export function steerJet(
  plane: Group,
  body: Group,
  t: number,
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  altitude: number,
  curve: number,
) {
  const arc = 4 * t * (1 - t);
  const tangent = 4 * (1 - 2 * t) * curve;
  plane.position.set(
    x + dx * t - dz * curve * arc,
    y + dy * t + altitude * arc,
    z + dz * t + dx * curve * arc,
  );
  plane.rotation.y = Math.atan2(-dz - dx * tangent, dx - dz * tangent);
  body.rotation.x = -curve * 2.8 * Math.sin(Math.PI * t);
  body.rotation.z = Math.sin(2 * Math.PI * t) * (altitude > 0 ? 0.34 : -0.22);
}

export function heading(previous: number, dx: number, dz: number) {
  const turn = Math.atan2(dx, dz) - Math.PI / 4 - previous;
  return previous + Math.atan2(Math.sin(turn), Math.cos(turn));
}

// Keep a continuous gait across tile boundaries. The Director owns the
// timeline, including the salary cue and the exact end of the walk.
export function walkRoute(
  timeline: gsap.core.Timeline,
  position: Vector3,
  pose: PawnPose,
  path: readonly Vec3[],
  seconds: number,
  startIndex = -1,
  crossStart?: () => void,
) {
  if (!path.length) return;
  const step = seconds / path.length;
  const ramp = Math.min(0.105, seconds * 0.28);
  const cycles = Math.max(1, Math.round(seconds * 2.45));
  timeline.to(
    pose,
    { phase: cycles * 2 * Math.PI, duration: seconds, ease: "none" },
    0,
  );
  timeline.to(pose, { walk: 1, duration: ramp, ease: "sine.out" }, 0);
  timeline.to(
    pose,
    { walk: 0, duration: ramp, ease: "sine.in" },
    seconds - ramp,
  );
  let px = position.x;
  let pz = position.z;
  let yaw = pose.yaw;
  for (const [i, [x, y, z]] of path.entries()) {
    const at = i * step;
    const turn = Math.min(0.135, step * 0.48);
    const next = heading(yaw, x - px, z - pz);
    if (Math.abs(next - yaw) > 0.001)
      timeline.to(
        pose,
        { yaw: next, duration: turn, ease: "sine.inOut" },
        i === 0 ? 0 : at - turn / 2,
      );
    yaw = next;
    px = x;
    pz = z;
    const ease =
      path.length === 1
        ? "sine.inOut"
        : i === 0
          ? "sine.in"
          : i === path.length - 1
            ? "sine.out"
            : "none";
    timeline.to(position, { x, y, z, duration: step, ease }, at);
    if (i === startIndex && crossStart)
      timeline.call(crossStart, [], at + step);
  }
  const facing = Math.round(yaw / (2 * Math.PI)) * 2 * Math.PI;
  const settle = Math.min(0.16, step * 0.5);
  timeline.to(
    pose,
    { yaw: facing, duration: settle, ease: "sine.inOut" },
    seconds - settle,
  );
  timeline.set(pose, { yaw: 0, phase: 0, walk: 0 }, seconds);
}

// Local +Z is forward. A foot travels back during support and clears the
// ground on the forward swing. Compensate for the arc about the hip.
export function stepLeg(
  leg: Object3D,
  hip: number,
  restZ: number,
  reach: number,
  swing: number,
  lift: number,
) {
  const angle = -0.52 * swing;
  leg.rotation.x = angle;
  leg.position.z = restZ + 0.021 * swing;
  leg.position.y =
    hip -
    reach * (1 - Math.cos(angle)) +
    0.012 * Math.abs(Math.sin(angle)) +
    0.031 * lift * lift;
}
