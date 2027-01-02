import * as THREE from "three";

type Seen = {
  frame: number;
  mesh: THREE.Mesh;
  geometry: THREE.BufferGeometry;
  /** Per copy: which shape it shows (-1 for none), then its world matrix. */
  at: Float64Array;
};
const STRIDE = 17;

const now = new Float64Array(STRIDE);
const matrix = new THREE.Matrix4();

function read(mesh: THREE.Mesh, copy: number) {
  now[0] = 0;
  if (mesh instanceof THREE.BatchedMesh) {
    now[0] = mesh.getVisibleAt(copy) ? mesh.getGeometryIdAt(copy) : -1;
    mesh.getMatrixAt(copy, matrix);
  } else if (mesh instanceof THREE.InstancedMesh)
    mesh.getMatrixAt(copy, matrix);
  else matrix.identity();
  matrix.premultiply(mesh.matrixWorld).toArray(now, 1);
}

/**
 * What moved, changed, came or went since the last frame: `places` holds the first
 * `count` spheres it left and fills now. Past the limit they count but have no place.
 */
export class Moves {
  readonly places: THREE.Sphere[];
  count = 0;
  private frame = 0;
  private readonly seen = new Map<THREE.Mesh, Seen>();

  constructor(limit: number) {
    this.places = Array.from({ length: limit }, () => new THREE.Sphere());
  }

  begin() {
    this.frame += 1;
    this.count = 0;
  }

  see(mesh: THREE.Mesh) {
    const { geometry } = mesh;
    const copies =
      mesh instanceof THREE.BatchedMesh
        ? mesh.instanceCount
        : mesh instanceof THREE.InstancedMesh
          ? mesh.count
          : 1;
    let was = this.seen.get(mesh);
    if (was?.geometry !== geometry || was.at.length !== copies * STRIDE) {
      if (was) this.leave(was);
      // Nothing was here before.
      const at = new Float64Array(copies * STRIDE).fill(-1);
      was = { frame: 0, mesh, geometry, at };
      this.seen.set(mesh, was);
    }
    was.frame = this.frame;
    for (let copy = 0; copy < copies; copy++) {
      read(mesh, copy);
      const start = copy * STRIDE;
      let i = 0;
      while (i < STRIDE && now[i] === was.at[start + i]) i++;
      if (i === STRIDE) continue;
      this.add(was, was.at, start);
      this.add(was, now, 0);
      was.at.set(now, start);
    }
  }

  /** Whatever was not seen this frame is gone. */
  end() {
    for (const was of this.seen.values()) {
      if (was.frame === this.frame) continue;
      this.leave(was);
      this.seen.delete(was.mesh);
    }
  }

  private leave(was: Seen) {
    for (let start = 0; start < was.at.length; start += STRIDE)
      this.add(was, was.at, start);
  }

  private add({ mesh, geometry }: Seen, at: Float64Array, start: number) {
    if (at[start] < 0) return;
    const place = this.places[this.count];
    if (place) {
      if (mesh instanceof THREE.BatchedMesh)
        mesh.getBoundingSphereAt(at[start], place);
      else {
        if (!geometry.boundingSphere) geometry.computeBoundingSphere();
        if (geometry.boundingSphere) place.copy(geometry.boundingSphere);
      }
      place.applyMatrix4(matrix.fromArray(at, start + 1));
      // Shrunk to nothing is not there.
      if (place.radius < 1e-3) return;
    }
    this.count += 1;
  }
}

const both = new THREE.Box2();
const sizeOf = ({ min, max }: THREE.Box2) => (max.x - min.x) * (max.y - min.y);

/**
 * Adds an area to the first `count` and returns how many there are then. Two become
 * one where that is no more to draw.
 */
export function joinArea(
  areas: readonly THREE.Box2[],
  count: number,
  area: THREE.Box2,
) {
  let left = count;
  for (let i = left - 1; i >= 0; i--) {
    both.copy(area).union(areas[i]);
    if (sizeOf(both) > sizeOf(area) + sizeOf(areas[i])) continue;
    area.copy(both);
    left -= 1;
    areas[i].copy(areas[left]);
  }
  areas[left].copy(area);
  return left + 1;
}
