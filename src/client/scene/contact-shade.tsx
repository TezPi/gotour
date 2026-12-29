import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import * as THREE from "three";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { Moves } from "./moves.js";
import { strain } from "./pace.js";
import { contactShade } from "./toy-shading.js";

/** Everything opaque lives here too while the shade is measured. */
const SOLID = 1;
/** Wider screens measure at this width and stretch the result. */
const MAX_WIDTH = 1920;

/** The sun of the designs: how fast its shade softens with height, and how much
 * of the shadow map one board unit takes, across and in depth. */
const SUN = { spread: Math.tan(THREE.MathUtils.degToRad(5.5)), width: 27 };
export const SHADOW_DEPTH = 54;

/** The stock measurement, told that our view is flat (it looks from a point, which
 * bends the shade) and to fetch the sun along with the open air. */
export const PATCHES: [stock: string, ours: string][] = [
  ["normalize(-viewPos.xyz)", "vec3(0., 0., 1.)"],
  [
    "gl_FragColor = FRAGMENT_OUTPUT;",
    "gl_FragColor = vec4( ao, sunAt( viewPos + viewNormal * 0.018, noiseTexel.xy * 2.0 - 1.0 ), 0.0, 1.0 );",
  ],
  ["void main() {", "SUN_AT\nvoid main() {"],
];

// The sun is a disk: a shadow is dark and sharp where a thing touches the ground
// and softens with the height it falls from. The map only answers "is something
// here higher than this?", so ask it in three bands of height, each as wide as the
// disk looks from there, then blur the whole shadow by the height found. Every
// pixel of the noise tile turns the disk and moves the bands, and SOFTEN averages.
const SUN_AT = `
uniform highp sampler2DShadow sunMap;
uniform mat4 sunView;
float sunAt( vec3 place, vec2 noise ) {
	vec3 at = ( sunView * vec4( place, 1.0 ) ).xyz;
	if ( any( lessThan( at, vec3( 0.0 ) ) ) || any( greaterThan( at, vec3( 1.0 ) ) ) ) return 1.0;
	float turn = atan( noise.y, noise.x );
	float shift = turn / PI2 + 0.5;
	#define DISK( n ) vec2( cos( turn + 2.39996 * float( i ) ), sin( turn + 2.39996 * float( i ) ) ) * sqrt( ( float( i ) + fract( shift * 7.0 ) ) / n )
	#define SKY( spot, low ) texture( sunMap, vec3( at.xy + ( spot ) * ${SUN.spread / SUN.width}, at.z - ( low + 0.01 ) / ${SHADOW_DEPTH}.0 ) )
	float found = 0.0;
	float height = 0.0;
	for ( int i = 0; i < 3; i ++ ) {
		float low = 0.18 * pow( 4.0, fract( shift + float( i ) / 3.0 ) );
		vec2 spot = DISK( 3.0 ) * low;
		vec3 hit = vec3(
			SKY( spot * 0.5, low ) - SKY( spot * 0.5, 0.0 ),
			SKY( spot * 2.0, low * 4.0 ) - SKY( spot * 2.0, low ),
			1.0 - SKY( spot * 6.0, low * 4.0 )
		);
		found += hit.x + hit.y + hit.z;
		height += dot( hit, vec3( 0.5, 2.0, 6.0 ) ) * low;
	}
	if ( found <= 0.0 ) return 1.0;
	float sun = 0.0;
	for ( int i = 0; i < 6; i ++ ) sun += SKY( DISK( 6.0 ) * height / found, 0.0 ) / 6.0;
	return sun;
}`;

/** Every edge of the designs is eased by about this much, in board units. */
const EDGE = 0.018;

// The measurement repeats its noise every five pixels, so an average over that
// window leaves none; samples off the pixel's own plane do not count. The normals
// around each pixel blend as over a rounded edge. Packs xy normal, z sun, w open.
const SOFTEN = `
varying vec2 vUv;
uniform sampler2D tDiffuse;
uniform highp sampler2D tNormal;
uniform highp sampler2D tDepth;
uniform vec2 resolution;
uniform float radius;
uniform mat4 cameraProjectionMatrixInverse;
void main() {
	ivec2 last = ivec2( resolution ) - 1;
	ivec2 p = ivec2( gl_FragCoord.xy );
	// The view is flat: one pixel aside and one step of depth are always as far.
	mat4 back = cameraProjectionMatrixInverse;
	vec3 unit = 2.0 * vec3( back[ 0 ].x / resolution.x, back[ 1 ].y / resolution.y, back[ 2 ].z );
	float here = texelFetch( tDepth, p, 0 ).x;
	vec3 normal = texelFetch( tNormal, p, 0 ).xyz * 2.0 - 1.0;
	vec3 slope = normal * unit * 30.0;
	vec3 light = vec3( 0.0 );
	for ( int x = -2; x <= 2; x ++ ) for ( int y = -2; y <= 2; y ++ ) {
		ivec2 q = clamp( p + ivec2( x, y ), ivec2( 0 ), last );
		vec3 to = vec3( x, y, texelFetch( tDepth, q, 0 ).x - here );
		light += max( 0.0, 1.0 - abs( dot( to, slope ) ) ) * vec3( texelFetch( tDiffuse, q, 0 ).yx, 1.0 );
	}
	vec3 eased = normal;
	// All on one plane: no edge near (close up, an edge reaches farther than we looked).
	if ( radius > 2.5 || light.z < 24.9 ) for ( int i = 0; i < 12; i ++ ) {
		float turn = float( i ) * 2.39996;
		vec2 reach = vec2( cos( turn ), sin( turn ) ) * radius * sqrt( ( float( i ) + 0.5 ) / 12.0 );
		vec2 spot = gl_FragCoord.xy + reach;
		ivec2 q = clamp( ivec2( spot ), ivec2( 0 ), last );
		if ( abs( texelFetch( tDepth, q, 0 ).x - here ) * abs( unit.z ) < 0.1 )
			eased += textureLod( tNormal, spot / resolution, 0.0 ).xyz * 2.0 - 1.0;
	}
	gl_FragColor = vec4( normalize( eased ).xy, light.xy / max( light.z, 0.001 ) );
}`;

/** Sheets one sees through, and shaders that place their own corners (the house
 * plates), would measure as walls. */
const seeThrough = (material: THREE.Material) =>
  material.transparent || material instanceof THREE.ShaderMaterial;

function markSolid({ material, layers }: THREE.Mesh) {
  const solid = !(Array.isArray(material)
    ? material.some(seeThrough)
    : seeThrough(material));
  if (solid) layers.enable(SOLID);
  else layers.disable(SOLID);
  return solid;
}

/** More moves than this, and the whole screen is measured again. */
const MANY = 64;
/** A thing small enough to move darkens the air this far around it. */
const REACH = 0.6;
/** The street, the lowest place a shadow lands on. */
const STREET = -0.24;

/**
 * The depth of the city designs: a soft dark where things meet (under a car, below
 * a cornice, on each step of a pyramid) and eased edges that catch the light.
 * Before every frame it measures how much open air each pixel sees, and the lit
 * materials take that share off their sky light (`toy-shading.ts`), so sun,
 * antialiasing and tone mapping stay as they are. A pixel keeps its answer until
 * the view changes or something moves near it.
 */
export function ContactShade() {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    if (!(camera instanceof THREE.OrthographicCamera)) return;
    const pass = new GTAOPass(scene, camera, 1, 1);
    pass.updateGtaoMaterial({
      radius: 1,
      thickness: 0.9,
      samples: 8,
      scale: 1.5,
    });
    pass.output = GTAOPass.OUTPUT.Off;
    const { gtaoMaterial, pdMaterial } = pass;
    for (const [stock, ours] of PATCHES)
      gtaoMaterial.fragmentShader = gtaoMaterial.fragmentShader.replace(
        stock,
        ours.replace("SUN_AT", SUN_AT),
      );
    let sun: THREE.DirectionalLight | undefined;
    const sunMap: THREE.IUniform = { value: null };
    const sunView = { value: new THREE.Matrix4() };
    Object.assign(gtaoMaterial.uniforms, { sunMap, sunView });
    gtaoMaterial.onBeforeRender = () => {
      if (!sun) return;
      const { map, matrix } = sun.shadow;
      sunMap.value = map?.depthTexture;
      sunView.value.multiplyMatrices(matrix, camera.matrixWorld);
    };
    pdMaterial.fragmentShader = SOFTEN;
    pass.normalTexture.minFilter = THREE.LinearFilter;
    pass.normalTexture.magFilter = THREE.LinearFilter;

    const targets = [pass.gtaoRenderTarget, pass.pdRenderTarget];
    for (const target of targets) target.scissorTest = true;
    const moves = new Moves(MANY);
    const mark = (object: THREE.Object3D) => {
      if (object instanceof THREE.Mesh && markSolid(object)) moves.see(object);
      if (!(object instanceof THREE.DirectionalLight)) return;
      object.layers.enable(SOLID);
      if (object.castShadow) sun = object;
    };

    // The parts of the screen to measure again, in pixels of the measurement.
    const areas = Array.from({ length: MANY }, () => new THREE.Box2());
    const area = new THREE.Box2();
    const at = new THREE.Vector3();
    const rays = new THREE.Vector3();
    const screen = new THREE.Vector2();
    const grid = new THREE.Vector2();
    const lastView = new THREE.Matrix4();
    const lastEye = new THREE.Matrix4();
    const lastRays = new THREE.Vector3();
    const widen = (radius: number) => {
      const { elements } = camera.projectionMatrix;
      at.applyMatrix4(camera.matrixWorldInverse).applyMatrix4(
        camera.projectionMatrix,
      );
      const x = ((at.x + 1) / 2) * pass.width;
      const y = ((at.y + 1) / 2) * pass.height;
      const w = (radius * elements[0] * pass.width) / 2;
      const h = (radius * elements[5] * pass.height) / 2;
      area.min.set(Math.min(area.min.x, x - w), Math.min(area.min.y, y - h));
      area.max.set(Math.max(area.max.x, x + w), Math.max(area.max.y, y + h));
    };
    /** Fills `areas` around everything that moved and the shadow it throws. */
    const gather = () => {
      let count = 0;
      for (let i = 0; i < moves.count; i++) {
        const { center, radius } = moves.places[i];
        area.makeEmpty();
        at.copy(center);
        widen(radius + REACH);
        const fall = Math.max(0, center.y - STREET) / rays.y;
        at.copy(center).addScaledVector(rays, -fall);
        widen(radius / rays.y + fall * SUN.spread + REACH);
        area.min.floor().max(screen.set(0, 0));
        area.max.ceil().min(screen.set(pass.width, pass.height));
        if (area.isEmpty()) continue;
        for (let j = count - 1; j >= 0; j--) {
          if (!areas[j].intersectsBox(area)) continue;
          area.union(areas[j]);
          count -= 1;
          areas[j].copy(areas[count]);
        }
        areas[count].copy(area);
        count += 1;
      }
      return count;
    };

    // A graphics card that restarts forgets every answer.
    const forget = () => lastView.elements.fill(0);
    gl.domElement.addEventListener("webglcontextrestored", forget);
    let measuring = false;
    scene.onBeforeRender = () => {
      if (measuring) return;
      measuring = true;
      gl.getSize(screen);
      screen
        .multiplyScalar(
          Math.min(1, MAX_WIDTH / screen.x) * (strain.level ? 0.5 : 1),
        )
        .round();
      const resized = pass.width !== screen.x || pass.height !== screen.y;
      if (resized) pass.setSize(screen.x, screen.y);
      moves.begin();
      scene.traverseVisible(mark);
      moves.end();
      if (sun)
        rays
          .setFromMatrixPosition(sun.matrixWorld)
          .sub(at.setFromMatrixPosition(sun.target.matrixWorld))
          .normalize();
      const all =
        resized ||
        moves.count > MANY ||
        !lastView.equals(camera.projectionMatrix) ||
        !lastEye.equals(camera.matrixWorld) ||
        !lastRays.equals(rays);
      if (all) {
        areas[0].min.set(0, 0);
        areas[0].max.copy(screen);
      }
      const count = all ? 1 : gather();
      if (count) {
        lastView.copy(camera.projectionMatrix);
        lastEye.copy(camera.matrixWorld);
        lastRays.copy(rays);
        pdMaterial.uniforms.radius.value =
          (EDGE * camera.projectionMatrix.elements[0] * pass.width) / 2;
        const { mask } = camera.layers;
        camera.layers.set(SOLID);
        const screenTarget = gl.getRenderTarget();
        for (let i = 0; i < count; i++) {
          const { min, max } = areas[i];
          for (const target of targets) {
            target.scissor.set(min.x, min.y, max.x - min.x, max.y - min.y);
          }
          // The first round draws the shapes, and the shadow map with them.
          (pass as unknown as { _renderGBuffer: boolean })._renderGBuffer = !i;
          pass.render(
            gl,
            pass.gtaoRenderTarget,
            pass.gtaoRenderTarget,
            0,
            false,
          );
        }
        gl.setRenderTarget(screenTarget);
        camera.layers.mask = mask;
        contactShade.map.value = pass.gtaoMap;
        contactShade.grid.value.copy(gl.getDrawingBufferSize(grid));
      }
      // The frame that follows need not draw the shadow map again.
      gl.shadowMap.autoUpdate = false;
      measuring = false;
    };
    scene.onAfterRender = () => {
      if (!measuring) gl.shadowMap.autoUpdate = true;
    };
    return () => {
      gl.domElement.removeEventListener("webglcontextrestored", forget);
      scene.onBeforeRender = scene.onAfterRender = () => {};
      contactShade.map.value = null;
      contactShade.grid.value.set(1, 1);
      pass.dispose();
    };
  }, [gl, scene, camera]);
  return null;
}
