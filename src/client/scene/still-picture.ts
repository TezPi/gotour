import * as THREE from "three";

/** The `userData` of a mesh that hardly ever changes. It may be moved, tinted or given
 * another print now and then, but each change draws the whole picture again. */
export const STANDS_STILL = { still: true };
/** Such meshes draw on this layer alone while the picture stands in for them. */
export const STILL = 2;

/** Moves a mesh from the canvas to the picture. */
export function keepStill({ layers, material }: THREE.Mesh) {
  layers.set(STILL);
  // See `StillPicture.draw`.
  (material as THREE.Material).depthFunc = THREE.LessDepth;
}

// The depth of the picture is one number per pixel, so a print lying on the board
// would fight with it inside a pixel. One pixel further down its slope it lies
// below; the flatter neighbour tells the slope, as the other may be another thing.
const SHEET = `
uniform sampler2D picture;
uniform highp sampler2D depth;
float at( ivec2 p ) { return texelFetch( depth, p, 0 ).x; }
void main() {
	ivec2 p = ivec2( gl_FragCoord.xy );
	float here = at( p );
	vec2 before = abs( here - vec2( at( p - ivec2( 1, 0 ) ), at( p - ivec2( 0, 1 ) ) ) );
	vec2 after = abs( here - vec2( at( p + ivec2( 1, 0 ) ), at( p + ivec2( 0, 1 ) ) ) );
	vec2 slope = min( before, after );
	gl_FragDepth = here + slope.x + slope.y;
	gl_FragColor = texelFetch( picture, p, 0 );
}`;

/**
 * A picture of all that stands still, with the lights, antialiasing and tone mapping
 * the canvas would give it. `sheet` puts it on the canvas together with its depth,
 * before anything else is drawn, so whatever moves can still pass behind a tree.
 */
export class StillPicture {
  readonly sheet: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly target: THREE.WebGLRenderTarget;

  constructor() {
    this.target = new THREE.WebGLRenderTarget(1, 1, {
      samples: 4,
      colorSpace: THREE.SRGBColorSpace,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthTexture: new THREE.DepthTexture(1, 1),
    });
    this.target.scissorTest = true;
    // Three treats only such a target like the canvas: tone mapped, in sRGB.
    Object.assign(this.target, { isXRRenderTarget: true });
    this.target.texture.internalFormat = "RGBA8";
    const corners = new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]);
    this.sheet = new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute(
        "position",
        new THREE.BufferAttribute(corners, 3),
      ),
      new THREE.ShaderMaterial({
        uniforms: {
          picture: { value: this.target.texture },
          depth: { value: this.target.depthTexture },
        },
        vertexShader: "void main() { gl_Position = vec4( position, 1.0 ); }",
        fragmentShader: SHEET,
        depthFunc: THREE.AlwaysDepth,
      }),
    );
    this.sheet.frustumCulled = false;
    this.sheet.renderOrder = -1e6;
  }

  setSize(width: number, height: number) {
    this.target.setSize(width, height);
  }

  /**
   * Empties the first `count` areas and draws them again, all in one go. The rest
   * keeps its depth: what is there already is not nearer than itself, so it stays.
   */
  draw(
    gl: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    areas: readonly THREE.Box2[],
    count: number,
  ) {
    const { target } = this;
    for (let i = 0; i < count; i++) {
      const { min, max } = areas[i];
      target.scissor.set(min.x, min.y, max.x - min.x, max.y - min.y);
      gl.setRenderTarget(target);
      gl.clear();
    }
    target.scissor.set(0, 0, target.width, target.height);
    gl.setRenderTarget(target);
    camera.layers.set(STILL);
    const { autoClear } = gl;
    gl.autoClear = false;
    gl.render(scene, camera);
    gl.autoClear = autoClear;
  }

  dispose() {
    this.target.depthTexture?.dispose();
    this.target.dispose();
    this.sheet.geometry.dispose();
    this.sheet.material.dispose();
  }
}
