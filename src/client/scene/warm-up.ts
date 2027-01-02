import * as THREE from "three";

/**
 * Compiles every material of the mounted scene at once, hidden props included.
 * Otherwise the first house, dice score or cash flight would each stop the
 * match while its shader links. One pass over a single pixel also covers the
 * shadow variants, which `compile` cannot reach; without `pass` it is left out,
 * as the still picture of a city must not be drawn that small.
 */
export function warmUpScene(
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  pass: boolean,
) {
  gl.compile(scene, camera);
  if (!pass) return;
  const hidden: THREE.Object3D[] = [];
  const culled: THREE.Object3D[] = [];
  scene.traverse((object) => {
    if (!object.visible) {
      hidden.push(object);
      object.visible = true;
    }
    if (object.frustumCulled) {
      culled.push(object);
      object.frustumCulled = false;
    }
  });
  const scissor = gl.getScissor(new THREE.Vector4());
  const scissorTest = gl.getScissorTest();
  gl.setScissor(0, 0, 1, 1);
  gl.setScissorTest(true);
  gl.shadowMap.needsUpdate = true;
  try {
    gl.render(scene, camera);
  } finally {
    gl.setScissor(scissor);
    gl.setScissorTest(scissorTest);
    for (const object of hidden) object.visible = false;
    for (const object of culled) object.frustumCulled = true;
    gl.shadowMap.needsUpdate = true;
  }
}
