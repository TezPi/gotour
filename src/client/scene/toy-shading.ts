import * as THREE from "three";

/**
 * A soft Fresnel rim on every lit material, so pieces read as molded plastic
 * and lift off the ground behind them. Patching the shared chunk once covers
 * instanced, baked and glTF materials alike; it has to load before the first
 * material compiles.
 */
const CHUNK = "lights_fragment_end";
const RIM = `
	float toyRim = pow( 1.0 - saturate( dot( geometryNormal, geometryViewDir ) ), 3.5 );
	reflectedLight.indirectDiffuse += toyRim * 0.42 * ( diffuseColor.rgb * 0.6 + vec3( 0.36, 0.42, 0.5 ) );
`;
if (!THREE.ShaderChunk[CHUNK].includes("toyRim"))
  THREE.ShaderChunk[CHUNK] += RIM;

/** Contact and cast shadows lean periwinkle instead of gray. */
export const SHADOW_TINT = "#33448c";
