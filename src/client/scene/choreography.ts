import type { Group } from "three";
import type { PawnPose } from "./Mascot.js";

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

/** One alternating bound, including a cushioned contact within the existing step. */
export function stride(
  timeline: gsap.core.Timeline,
  pose: PawnPose,
  yaw: number,
  step: number,
  last: boolean,
  at: number,
  seconds: number,
) {
  const direction = step % 2 === 1 ? 1 : -1;
  timeline.to(pose, { yaw, duration: seconds * 0.45, ease: "sine.inOut" }, at);
  timeline.to(
    pose,
    {
      stride: direction * 0.74,
      lean: 0.16,
      height: 1.045,
      duration: seconds * 0.39,
      ease: "sine.out",
    },
    at,
  );
  timeline.to(
    pose,
    {
      stride: direction * 0.18,
      lean: -0.045,
      height: 0.895,
      duration: seconds * 0.39,
      ease: "power1.in",
    },
    at + seconds * 0.39,
  );
  timeline.to(
    pose,
    {
      stride: 0,
      lean: 0,
      height: 1,
      duration: seconds * 0.22,
      ease: last ? "back.out(1.4)" : "sine.out",
    },
    at + seconds * 0.78,
  );
  if (last) {
    const facing = Math.round(yaw / (Math.PI * 2)) * Math.PI * 2;
    timeline.to(
      pose,
      { yaw: facing, duration: seconds * 0.52, ease: "sine.inOut" },
      at + seconds * 0.48,
    );
    timeline.set(pose, { yaw: 0 }, at + seconds);
  }
}
