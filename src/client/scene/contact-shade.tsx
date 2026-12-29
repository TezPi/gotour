import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import * as THREE from "three";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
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
	for ( int i = 0; i < 4; i ++ ) {
		float low = 0.18 * pow( 4.0, fract( shift + float( i ) * 0.25 ) );
		vec2 spot = DISK( 4.0 ) * low;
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
	for ( int i = 0; i < 8; i ++ ) sun += SKY( DISK( 8.0 ) * height / found, 0.0 ) / 8.0;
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
vec3 placeAt( ivec2 p ) {
	vec3 screen = vec3( ( vec2( p ) + 0.5 ) / resolution, texelFetch( tDepth, p, 0 ).x );
	return ( cameraProjectionMatrixInverse * vec4( screen * 2.0 - 1.0, 1.0 ) ).xyz;
}
vec3 normalAt( ivec2 p ) { return texelFetch( tNormal, p, 0 ).xyz * 2.0 - 1.0; }
void main() {
	ivec2 last = ivec2( resolution ) - 1;
	ivec2 p = ivec2( gl_FragCoord.xy );
	vec3 here = placeAt( p );
	vec3 normal = normalAt( p );
	vec3 light = vec3( 0.0 );
	for ( int x = -2; x <= 2; x ++ ) for ( int y = -2; y <= 2; y ++ ) {
		ivec2 q = clamp( p + ivec2( x, y ), ivec2( 0 ), last );
		float near = max( 0.0, 1.0 - 30.0 * abs( dot( placeAt( q ) - here, normal ) ) );
		light += near * vec3( texelFetch( tDiffuse, q, 0 ).yx, 1.0 );
	}
	vec3 eased = normal;
	for ( int i = 0; i < 12; i ++ ) {
		float turn = float( i ) * 2.39996;
		vec2 reach = vec2( cos( turn ), sin( turn ) ) * radius * sqrt( ( float( i ) + 0.5 ) / 12.0 );
		vec2 spot = gl_FragCoord.xy + reach;
		ivec2 q = clamp( ivec2( spot ), ivec2( 0 ), last );
		if ( abs( placeAt( q ).z - here.z ) < 0.1 )
			eased += texture( tNormal, spot / resolution ).xyz * 2.0 - 1.0;
	}
	gl_FragColor = vec4( normalize( eased ).xy, light.xy / max( light.z, 0.001 ) );
}`;

/** Sheets one sees through, and shaders that place their own corners (the house
 * plates), would measure as walls. */
const seeThrough = (material: THREE.Material) =>
  material.transparent || material instanceof THREE.ShaderMaterial;

function markSolid({ material, layers }: THREE.Mesh) {
  if (
    Array.isArray(material) ? material.some(seeThrough) : seeThrough(material)
  )
    layers.disable(SOLID);
  else layers.enable(SOLID);
}

/**
 * The depth of the city designs: a soft dark where things meet (under a car, below
 * a cornice, on each step of a pyramid) and eased edges that catch the light.
 * Before every frame it measures how much open air each pixel sees, and the lit
 * materials take that share off their sky light (`toy-shading.ts`), so sun,
 * antialiasing and tone mapping stay as they are.
 */
export function ContactShade() {
  const { gl, scene, camera, size } = useThree();
  useEffect(() => {
    if (!(camera instanceof THREE.OrthographicCamera)) return;
    const scale = Math.min(1, MAX_WIDTH / size.width);
    const pass = new GTAOPass(
      scene,
      camera,
      Math.round(size.width * scale),
      Math.round(size.height * scale),
    );
    pass.updateGtaoMaterial({ radius: 1, thickness: 0.9 });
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
    const grid = new THREE.Vector2();
    let measuring = false;
    const mark = (object: THREE.Object3D) => {
      if (object instanceof THREE.Mesh) markSolid(object);
      if (!(object instanceof THREE.DirectionalLight)) return;
      object.layers.enable(SOLID);
      if (object.castShadow) sun = object;
    };
    scene.onBeforeRender = () => {
      if (measuring) return;
      measuring = true;
      const { mask } = camera.layers;
      scene.traverseVisible(mark);
      pdMaterial.uniforms.radius.value =
        (EDGE * camera.projectionMatrix.elements[0] * pass.width) / 2;
      camera.layers.set(SOLID);
      const target = gl.getRenderTarget();
      // Draws the shadow map too, so the frame that follows need not.
      pass.render(gl, pass.gtaoRenderTarget, pass.gtaoRenderTarget, 0, false);
      gl.setRenderTarget(target);
      gl.shadowMap.autoUpdate = false;
      camera.layers.mask = mask;
      contactShade.map.value = pass.gtaoMap;
      contactShade.grid.value.copy(gl.getDrawingBufferSize(grid));
      measuring = false;
    };
    scene.onAfterRender = () => {
      if (!measuring) gl.shadowMap.autoUpdate = true;
    };
    return () => {
      scene.onBeforeRender = scene.onAfterRender = () => {};
      contactShade.map.value = null;
      contactShade.grid.value.set(1, 1);
      pass.dispose();
    };
  }, [gl, scene, camera, size.width, size.height]);
  return null;
}
