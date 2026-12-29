import { buildGraph, type ObjectMap, useLoader } from "@react-three/fiber";
import { use, useMemo } from "react";
import { type Material, Mesh, type Object3D, type Texture } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  type CityMapId,
  type CountryMapId,
  isCityMapId,
} from "../../shared/board/index.js";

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

const ASSETS = ["scenery", "houses", "cast"] as const;
const ASSET_URLS = ASSETS.map((asset) => `/assets/miniatures/${asset}.glb`);

/** All three files load as one: React throws away the half-built island each
    time the scene suspends, so waiting for them in turn built it three times. */
export function useMiniatures(asset: (typeof ASSETS)[number]) {
  const { MeshoptDecoder } = use(loadDecoder());
  return useLoader(GLTFLoader, ASSET_URLS, (loader) => {
    loader.setMeshoptDecoder(MeshoptDecoder);
  })[ASSETS.indexOf(asset)].nodes;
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

type Nodes = ObjectMap["nodes"];
const cities = new Map<CityMapId, Promise<Nodes>>();

/** City lots are painted once in this face; a slow font never holds them back. */
const nameFont = () =>
  Promise.race([
    document.fonts
      .load("800 40px 'Be Vietnam Pro'", "Aạğ")
      .catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, 2_500)),
  ]);

/** The model file of a city map, or null for the maps drawn in code. */
export function useCity(map: CityMapId): Nodes;
export function useCity(map: CountryMapId): Nodes | null;
export function useCity(map: CountryMapId): Nodes | null {
  if (!isCityMapId(map)) return null;
  let city = cities.get(map);
  if (!city) {
    city = Promise.all([
      loadDecoder().then(({ MeshoptDecoder }) =>
        new GLTFLoader()
          .setMeshoptDecoder(MeshoptDecoder)
          .loadAsync(`/assets/cities/${map}.glb`),
      ),
      nameFont(),
    ]).then(async ([{ scene, parser }]) => {
      const { nodes } = buildGraph(scene);
      nodes.city.userData.sky = await parser.getDependency("texture", 0);
      return nodes;
    });
    cities.set(map, city);
  }
  return use(city);
}

/** The picture of open sky that shades a city's streets (`cityPlastic`). */
export function citySkyOf(nodes: Nodes): Texture {
  return nodes.city.userData.sky;
}

/** One building of a city file, split like the shared miniatures. */
export function cityBuilding(node: Object3D) {
  const layer = (name: string) => {
    const part = node.children.find(
      (child) =>
        child instanceof Mesh && (child.material as Material).name === name,
    );
    if (!(part instanceof Mesh)) throw new Error(`Missing layer: ${name}`);
    return part.geometry;
  };
  return { body: layer("solid"), trim: layer("trim"), glass: layer("glass") };
}

/** The shared scenery, with the hotel a city map brings along. */
export function useBuildings(map: CountryMapId) {
  const scenery = useScenery();
  const city = useCity(map);
  return useMemo(
    () => (city ? { ...scenery, hotel: cityBuilding(city.hotel0) } : scenery),
    [scenery, city],
  );
}
