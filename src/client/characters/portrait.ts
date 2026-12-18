import * as THREE from "three";
import type { Appearance } from "../../shared/protocol/index.js";
import { buildCharacterGeometry } from "../scene/character-models.js";

// One hidden renderer draws every portrait, so avatars cost no extra WebGL
// contexts; each look is drawn once and kept as an image URL.
const SIZE = 128;
const cache = new Map<string, string>();
let renderer: THREE.WebGLRenderer | null = null;
let failed = false;

function stage() {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight("#ffffff", "#8fb7c4", 1.6));
  const key = new THREE.DirectionalLight("#fff4e0", 2.4);
  key.position.set(0.6, 1.2, 1.4);
  scene.add(key);
  const rim = new THREE.DirectionalLight("#bfe8ff", 1.2);
  rim.position.set(-1, 0.6, -1);
  scene.add(rim);
  const camera = new THREE.PerspectiveCamera(26, 1, 0.01, 10);
  camera.position.set(0.08, 0.44, 1);
  camera.lookAt(0, 0.38, 0);
  return { scene, camera };
}

/** A PNG data URL of the character's head and shoulders, or null without WebGL. */
export function characterPortrait(look: Appearance): string | null {
  const id = `${look.gender}:${look.skin}`;
  const known = cache.get(id);
  if (known) return known;
  if (failed) return null;
  try {
    renderer ??= new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(1);
    renderer.setSize(SIZE, SIZE, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
  } catch {
    failed = true;
    return null;
  }
  const { scene, camera } = stage();
  const meshes = buildCharacterGeometry(look);
  const materials = [
    new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.5,
      clearcoat: 0.65,
      clearcoatRoughness: 0.28,
    }),
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.2,
      metalness: 0.85,
    }),
    new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  ];
  const figure = new THREE.Group();
  figure.rotation.y = -0.35;
  [meshes.body, meshes.metallic, meshes.glow].forEach((geometry, index) => {
    if (geometry) figure.add(new THREE.Mesh(geometry, materials[index]));
  });
  scene.add(figure);
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL("image/png");
  meshes.body.dispose();
  meshes.metallic?.dispose();
  meshes.glow?.dispose();
  for (const material of materials) material.dispose();
  cache.set(id, url);
  return url;
}

// Many avatars ask at once (the 50-skin grid); draw one per frame instead of
// blocking the page for all of them.
const queue: { look: Appearance; done: (src: string | null) => void }[] = [];
let scheduled = false;
function drain() {
  scheduled = false;
  const next = queue.shift();
  if (next) next.done(characterPortrait(next.look));
  if (queue.length && !scheduled) {
    scheduled = true;
    requestAnimationFrame(drain);
  }
}

export function requestPortrait(look: Appearance): Promise<string | null> {
  const known = cache.get(`${look.gender}:${look.skin}`);
  if (known) return Promise.resolve(known);
  return new Promise((done) => {
    queue.push({ look, done });
    if (!scheduled) {
      scheduled = true;
      requestAnimationFrame(drain);
    }
  });
}
