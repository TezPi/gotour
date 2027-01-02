import * as THREE from "three";
import { expect, it } from "vitest";
import { joinArea, Moves } from "./moves.js";

const shape = new THREE.SphereGeometry(1);
const see = (moves: Moves, ...meshes: THREE.Mesh[]) => {
  moves.begin();
  for (const mesh of meshes) {
    mesh.updateMatrixWorld();
    moves.see(mesh);
  }
  moves.end();
  return moves.places.slice(0, moves.count).map(({ center }) => center.x);
};

it("reports the place a thing left and the one it fills", () => {
  const moves = new Moves(8);
  const still = new THREE.Mesh(shape);
  const walker = new THREE.Mesh(shape);
  still.position.x = 5;
  expect(see(moves, still, walker)).toEqual([5, 0]);
  expect(see(moves, still, walker)).toEqual([]);
  walker.position.x = 2;
  expect(see(moves, still, walker)).toEqual([0, 2]);
  expect(see(moves, still)).toEqual([2]);
  expect(see(moves, still, walker)).toEqual([2]);
});

it("follows one copy of many and counts past its limit", () => {
  const moves = new Moves(2);
  const crowd = new THREE.InstancedMesh(shape, undefined, 3);
  const place = new THREE.Matrix4();
  for (let i = 0; i < 3; i++)
    crowd.setMatrixAt(i, place.makeTranslation(i, 0, 0));
  see(moves, crowd);
  expect(moves.count).toBe(3);
  crowd.setMatrixAt(1, place.makeTranslation(9, 0, 0));
  expect(see(moves, crowd)).toEqual([1, 9]);
});

it("sees a batched house change its model and disappear", () => {
  const moves = new Moves(8);
  const row = new THREE.BatchedMesh(2, 5000, 9000);
  const small = row.addGeometry(shape);
  const tall = row.addGeometry(new THREE.SphereGeometry(2));
  const house = row.addInstance(small);
  see(moves, row);
  expect(moves.count).toBe(1);
  see(moves, row);
  expect(moves.count).toBe(0);
  row.setGeometryIdAt(house, tall);
  see(moves, row);
  expect(moves.places.slice(0, moves.count).map((p) => p.radius)).toEqual([
    expect.closeTo(1),
    expect.closeTo(2),
  ]);
  row.setVisibleAt(house, false);
  see(moves, row);
  expect(moves.count).toBe(1);
  see(moves, row);
  expect(moves.count).toBe(0);
});

it("joins areas that nearly cover each other, and only those", () => {
  const box = (x: number, y: number, size = 10) =>
    new THREE.Box2(
      new THREE.Vector2(x, y),
      new THREE.Vector2(x + size, y + size),
    );
  const areas = [box(0, 0), box(0, 0), box(0, 0)];
  let count = joinArea(areas, 0, box(0, 0));
  count = joinArea(areas, count, box(50, 0));
  // Corners that touch would make one area twice the size.
  count = joinArea(areas, count, box(9, 9));
  expect(count).toBe(3);
  // A car a little farther on, then one thing that covers all.
  count = joinArea(areas, count, box(2, 0));
  expect(count).toBe(3);
  expect(areas[count - 1]).toEqual(
    new THREE.Box2(new THREE.Vector2(0, 0), new THREE.Vector2(12, 10)),
  );
  count = joinArea(areas, count, box(-5, -5, 100));
  expect(count).toBe(1);
  expect(areas[0]).toEqual(box(-5, -5, 100));
});
