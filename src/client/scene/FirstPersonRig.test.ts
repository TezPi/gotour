import { describe, expect, it } from "vitest";
import {
  clampFirstPersonLook,
  DEFAULT_FP_LOOK,
  FP_MAX_FOV,
  FP_MAX_PITCH,
  FP_MIN_FOV,
  FP_MIN_PITCH,
  tileForwardHeading,
} from "./FirstPersonRig.js";

describe("FirstPersonRig helpers", () => {
  it("clamps pitch and fov while preserving unrestricted horizontal yaw", () => {
    const clamped = clampFirstPersonLook({
      yaw: 9.5,
      pitch: 2.5,
      fov: 120,
    });
    expect(clamped.yaw).toBe(9.5);
    expect(clamped.pitch).toBe(FP_MAX_PITCH);
    expect(clamped.fov).toBe(FP_MAX_FOV);

    const low = clampFirstPersonLook({
      yaw: -7.2,
      pitch: -3,
      fov: 10,
    });
    expect(low.yaw).toBe(-7.2);
    expect(low.pitch).toBe(FP_MIN_PITCH);
    expect(low.fov).toBe(FP_MIN_FOV);
    expect(clampFirstPersonLook(DEFAULT_FP_LOOK)).toEqual(DEFAULT_FP_LOOK);
  });

  it("points down each clockwise side with a slight inward bias", () => {
    // Side 0: along = [-1, 0], inward = [0, -1]
    const h0 = tileForwardHeading(0, 32);
    expect(Math.sin(h0)).toBeLessThan(-0.9);
    expect(Math.cos(h0)).toBeLessThan(0);

    // Side 1: along = [0, -1], inward = [1, 0]
    const h1 = tileForwardHeading(9, 32);
    expect(Math.cos(h1)).toBeLessThan(-0.9);
    expect(Math.sin(h1)).toBeGreaterThan(0);

    // Side 2: along = [1, 0], inward = [0, 1]
    const h2 = tileForwardHeading(17, 32);
    expect(Math.sin(h2)).toBeGreaterThan(0.9);
    expect(Math.cos(h2)).toBeGreaterThan(0);

    // Side 3: along = [0, 1], inward = [-1, 0]
    const h3 = tileForwardHeading(25, 32);
    expect(Math.cos(h3)).toBeGreaterThan(0.9);
    expect(Math.sin(h3)).toBeLessThan(0);
  });
});
