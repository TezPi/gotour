import * as THREE from "three";

/** Above this blur the stock five taps break up into visible grain. */
export const WIDE_SHADOW = 4;

// The city designs have a wide, soft sun. `ContactShade` measures its shade ahead of
// the frame, so a pixel only reads it. Where that is off (first person), one even
// blur stands in: Three's five taps leave gaps and hide them with noise, so give
// the wide radius the taps it needs. Boards with a narrow shadow still take five.
THREE.ShaderChunk.shadowmap_pars_fragment =
  THREE.ShaderChunk.shadowmap_pars_fragment
    .replace(
      /shadow = \(\s*texture\( shadowMap,[^;]*\) \* 0\.2;/,
      `int taps = shadowRadius > ${WIDE_SHADOW}.0 ? 24 : 5;
				if ( taps > 5 ) phi = 0.0;
				shadow = 0.0;
				for ( int i = 0; i < 24; i ++ ) {
					if ( i >= taps ) break;
					shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, taps, phi ) * radius, shadowCoord.z ) );
				}
				shadow /= float( taps );`,
    )
    .replace(
      /(sampler2DShadow shadowMap,[^{]*\{\s*float shadow = 1\.0;)/,
      `$1
			#ifdef CONTACT
				float measured = texture2D( contactShade, gl_FragCoord.xy / contactGrid ).z;
				if ( shadowRadius > ${WIDE_SHADOW}.0 && measured >= 0.0 ) return measured;
			#endif`,
    );
