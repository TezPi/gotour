import { gsap } from "gsap";
import { Group } from "three";
import { describe, expect, it } from "vitest";
import { heading, steerJet, stride } from "./choreography.js";

describe("board movement", () => {
  it("turns towards the next tile without spinning at the angle boundary", () => {
    const start = heading(0, 0.01, -1);
    const end = heading(start, -0.01, -1);
    expect(end - start).toBeCloseTo(0.02, 4);
    expect(heading(0, 1, 1)).toBeCloseTo(0);
  });

  it("alternates steps and settles within the movement budget", () => {
    const pose = { yaw: 0, stride: 0, lean: 0, height: 1, cheer: 0 };
    const timeline = gsap.timeline({ paused: true });
    stride(timeline, pose, 0.7, 1, false, 0, 0.3);
    stride(timeline, pose, 2.3, 2, true, 0.3, 0.3);
    expect(timeline.duration()).toBeCloseTo(0.6);
    timeline.time(0.12);
    expect(pose.stride).toBeGreaterThan(0);
    expect(pose.height).toBeGreaterThan(1);
    timeline.time(0.24);
    expect(pose.height).toBeLessThan(1);
    timeline.time(0.42);
    expect(pose.stride).toBeLessThan(0);
    timeline.progress(1);
    expect(pose).toMatchObject({ yaw: 0, stride: 0, lean: 0, height: 1 });
    timeline.kill();
  });

  it.each([
    [2, 0.18],
    [-1, -0.14],
  ])(
    "follows the tangent and levels out on the flight with altitude %s",
    (altitude, curve) => {
      const plane = new Group();
      const body = new Group();
      const fly = (t: number) =>
        steerJet(plane, body, t, 3, 2, 4, -7, 1, -6, altitude, curve);
      fly(0);
      expect(plane.position.toArray()).toEqual([3, 2, 4]);
      fly(0.499);
      const before = plane.position.clone();
      fly(0.501);
      const tangent = plane.position.clone().sub(before);
      fly(0.5);
      expect(plane.position.y).toBeCloseTo(2.5 + altitude);
      expect(plane.rotation.y).toBeCloseTo(Math.atan2(-tangent.z, tangent.x));
      expect(body.rotation.x * curve).toBeLessThan(0);
      fly(1);
      expect(plane.position.toArray()).toEqual([-4, 3, -2]);
      expect(body.rotation.x).toBeCloseTo(0);
      expect(body.rotation.z).toBeCloseTo(0);
    },
  );
});
