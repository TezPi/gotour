import * as THREE from "three";

/**
 * A soft Fresnel rim on every lit material, so pieces read as molded plastic
 * and lift off the ground behind them. Patching the shared chunk once covers
 * instanced, baked and glTF materials alike; it has to load before the first
 * material compiles. The modelled cities opt out: their design has no rim.
 */
const CHUNK = "lights_fragment_end";
const RIM = `
#ifndef NO_TOY_RIM
	float toyRim = pow( 1.0 - saturate( dot( geometryNormal, geometryViewDir ) ), 3.5 );
	reflectedLight.indirectDiffuse += toyRim * 0.42 * ( diffuseColor.rgb * 0.6 + vec3( 0.36, 0.42, 0.5 ) );
#endif
`;
if (!THREE.ShaderChunk[CHUNK].includes("toyRim"))
  THREE.ShaderChunk[CHUNK] += RIM;

/** What a pixel reads until `ContactShade` measures a frame: no sun yet, all open. */
export const NO_CONTACT = new THREE.DataTexture(
  new Float32Array([0, 0, -1, 1]),
  1,
  1,
  THREE.RGBAFormat,
  THREE.FloatType,
);
NO_CONTACT.needsUpdate = true;

/** Per pixel: xy its eased normal, z the sun it gets, w the open air it sees. */
export const contactShade = {
  map: { value: NO_CONTACT as THREE.Texture },
  grid: { value: new THREE.Vector2(1, 1) },
};

// Light bounces between bright walls, so a corner keeps more of a light colour
// and its hue deepens (the multi-bounce fit of Jimenez et al., 2016).
const CONTACT = `
#ifdef CONTACT
	float contactOpen = contactSeen.w;
	vec3 contactLit = max( vec3( contactOpen ), ( ( contactOpen * ( 2.0404 * diffuseColor.rgb - 0.3324 )
		+ ( -4.7951 * diffuseColor.rgb + 0.6417 ) ) * contactOpen + ( 2.7552 * diffuseColor.rgb + 0.6903 ) ) * contactOpen );
	reflectedLight.indirectDiffuse *= contactLit;
	reflectedLight.indirectSpecular *= contactOpen;
#endif
`;
// An outline pixel may read the thing behind it: a normal that far off is not its own.
const EASED = `
#ifdef CONTACT
	vec4 contactSeen = texture2D( contactShade, gl_FragCoord.xy / contactGrid );
	vec3 contactNormal = vec3( contactSeen.xy, sqrt( max( 0.0, 1.0 - dot( contactSeen.xy, contactSeen.xy ) ) ) );
	normal = normalize( mix( normal, contactNormal, step( 0.0, contactSeen.z ) * smoothstep( 0.4, 0.6, dot( normal, contactNormal ) ) ) );
#endif
`;
if (!THREE.ShaderChunk.aomap_fragment.includes("contactOpen")) {
  THREE.ShaderChunk.normal_fragment_maps += EASED;
  THREE.ShaderChunk.aomap_fragment += CONTACT;
}

function readContact(shader: THREE.WebGLProgramParametersWithUniforms) {
  shader.uniforms.contactShade = contactShade.map;
  shader.uniforms.contactGrid = contactShade.grid;
  shader.fragmentShader = `#define CONTACT
uniform sampler2D contactShade;
uniform vec2 contactGrid;
${shader.fragmentShader}`;
}
THREE.MeshStandardMaterial.prototype.onBeforeCompile = readContact;
THREE.ShadowMaterial.prototype.onBeforeCompile = readContact;

/**
 * The moulded plastic of the city designs: no rim, but the shade that tall blocks
 * throw on the street. `sky` in tools/art/cities/game.py bakes how much of the sky
 * each spot sees at three heights over its ground into one picture per city. What
 * the sky does not reach is lit by the walls around it.
 */
export function cityPlastic(sky: THREE.Texture) {
  return {
    vertexColors: true,
    roughness: 0.5,
    metalness: 0,
    defines: { STANDARD: "", NO_TOY_RIM: "" },
    customProgramCacheKey: () => "city-sky",
    onBeforeCompile(shader: THREE.WebGLProgramParametersWithUniforms) {
      readContact(shader);
      shader.uniforms.citySky = { value: sky };
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nvarying vec3 vCityAt;\nvarying vec3 vCityNormal;",
        )
        .replace(
          "#include <project_vertex>",
          `#include <project_vertex>
	mat4 cityPlace = mat4( 1.0 );
	#ifdef USE_BATCHING
		cityPlace = batchingMatrix;
	#endif
	#ifdef USE_INSTANCING
		cityPlace = instanceMatrix;
	#endif
	vCityAt = ( cityPlace * vec4( transformed, 1.0 ) ).xyz;
	vCityNormal = mat3( cityPlace ) * objectNormal;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform sampler2D citySky;\nvarying vec3 vCityAt;\nvarying vec3 vCityNormal;",
        )
        .replace(
          "#include <emissivemap_fragment>",
          "#ifdef OWN_GLOW\n\ttotalEmissiveRadiance *= vColor.rgb;\n#endif",
        )
        .replace(
          "#include <aomap_fragment>",
          `#include <aomap_fragment>
	vec3 cityNormal = normalize( vCityNormal );
	vec3 cityAt = vCityAt + cityNormal * 0.16;
	bool onBoard = max( abs( cityAt.x ), abs( cityAt.z ) ) < 5.18;
	float above = cityAt.y - ( onBoard ? 0.3 : -0.12 );
	vec3 levels = texture2D( citySky, cityAt.xz / 28.0 + 0.5 ).rgb;
	float open = mix( levels.r, levels.g, clamp( above, 0.0, 1.0 ) );
	open = mix( open, levels.b, clamp( ( above - 1.0 ) / 1.7, 0.0, 1.0 ) );
	open = mix( open, 1.0, clamp( ( above - 2.7 ) / 2.0, 0.0, 1.0 ) );
	// A wall only ever faces half the sky, and its own half is already counted.
	open = mix( min( 1.0, open * 2.0 ), open, abs( cityNormal.y ) );
	reflectedLight.indirectDiffuse *= mix( vec3( 0.26, 0.24, 0.22 ), vec3( 1.0 ), open );
	reflectedLight.indirectSpecular *= open;`,
        );
    },
  };
}

/** Contact and cast shadows lean periwinkle instead of gray. */
export const SHADOW_TINT = "#33448c";
