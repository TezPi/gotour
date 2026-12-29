import * as THREE from "three";

/** Above this blur the stock five taps break up into visible grain. */
export const WIDE_SHADOW = 4;

// The city designs have a wide, soft sun. Three's filter takes five samples and
// hides the gaps with noise, so give the wide radius the taps it needs. Boards
// that keep a narrow shadow still take five.
THREE.ShaderChunk.shadowmap_pars_fragment =
  THREE.ShaderChunk.shadowmap_pars_fragment.replace(
    /shadow = \(\s*texture\( shadowMap,[^;]*\) \* 0\.2;/,
    `int taps = shadowRadius > ${WIDE_SHADOW}.0 ? 20 : 5;
				shadow = 0.0;
				for ( int i = 0; i < 20; i ++ ) {
					if ( i >= taps ) break;
					shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, taps, phi ) * radius, shadowCoord.z ) );
				}
				shadow /= float( taps );`,
  );
