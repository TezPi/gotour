import { useLoader } from "@react-three/fiber";
import { use, useMemo } from "react";
import { Mesh } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

// gltfjsx node layout, adapted for R3F's shared loader and instanced scenery.
// The cache owns geometry. Instances only own transforms and materials.
// Delay the WebAssembly decoder until a browser actually renders a model.
// The framing and geometry tests also import this module inside workerd.
const importDecoder = () =>
  import("three/examples/jsm/libs/meshopt_decoder.module.js");
let decoder: ReturnType<typeof importDecoder> | undefined;
function loadDecoder() {
  decoder ??= importDecoder();
  return decoder;
}

export function useMiniatures(asset: "scenery" | "cast" | "houses") {
  const { MeshoptDecoder } = use(loadDecoder());
  return useLoader(GLTFLoader, `/assets/miniatures/${asset}.glb`, (loader) => {
    loader.setMeshoptDecoder(MeshoptDecoder);
  }).nodes;
}

export function mesh(nodes: Record<string, unknown>, name: string) {
  const node = nodes[name];
  if (!(node instanceof Mesh)) throw new Error(`Missing miniature: ${name}`);
  return node;
}

export function useScenery() {
  const nodes = useMiniatures("scenery");
  return useMemo(() => {
    const building = (name: "house" | "hotel" | "villa") => ({
      body: mesh(nodes, `${name}_body`).geometry,
      trim: mesh(nodes, `${name}_trim`).geometry,
      glass: mesh(nodes, `${name}_glass`).geometry,
    });
    return {
      house: building("house"),
      hotel: building("hotel"),
      resortVilla: building("villa"),
      jet: mesh(nodes, "jet_body").geometry,
      palm: mesh(nodes, "palm_tree").geometry,
      parasol: mesh(nodes, "parasol_canvas").geometry,
    };
  }, [nodes]);
}
