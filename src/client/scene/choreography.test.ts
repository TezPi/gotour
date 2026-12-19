import { gsap } from "gsap";
import { Group } from "three";
import { describe, expect, it } from "vitest";
import {
  heading,
  restPose,
  steerJet,
  stepLeg,
  walkRoute,
} from "./choreography.js";

describe("board movement", () => {
  it("turns towards the next tile without spinning at the angle boundary", () => {
    const start = heading(0, 0.01, -1);
    const end = heading(start, -0.01, -1);
    expect(end - start).toBeCloseTo(0.02, 4);
    expect(heading(0, 1, 1)).toBeCloseTo(0);
  });

  it("alternates steps and settles within the movement budget", () => {
    const pose = restPose();
    const pawn = new Group();
    const timeline = gsap.timeline({ paused: true });
    let paid = 0;
    walkRoute(
      timeline,
      pawn.position,
      pose,
      [
        [1, 0, 0],
        [1, 0, 1],
        [1, 0, 2],
      ],
      0.9,
      1,
      () => {
        paid++;
      },
    );
    expect(timeline.duration()).toBeCloseTo(0.9);
    const l = new Group(),
      r = new Group();
    let left = false,
      right = false;
    for (let frame = 1; frame < 90; frame++) {
      timeline.time(frame / 100);
      expect(pawn.position.y).toBe(0);
      expect(paid).toBe(frame < 60 ? 0 : 1);
      const swing = Math.sin(pose.phase) * pose.walk,
        lift = Math.cos(pose.phase) * pose.walk;
      stepLeg(l, 0.076, 0, 0.076, swing, Math.max(0, lift));
      stepLeg(r, 0.076, 0, 0.076, -swing, Math.max(0, -lift));
      expect(Math.min(l.position.y, r.position.y)).toBeLessThan(0.08);
      left ||= l.position.y > 0.1;
      right ||= r.position.y > 0.1;
    }
    expect(left && right).toBe(true);
    timeline.progress(1);
    expect(pose).toMatchObject(restPose());
    expect(pawn.position.toArray()).toEqual([1, 0, 2]);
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
