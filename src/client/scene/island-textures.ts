import * as THREE from "three";

/**
 * Hand-painted procedural CanvasTextures for the 3D floating island diorama
 * and sky backdrop. Generates painterly grass/sand gradients, baked board AO,
 * stratified cliff walls, soft feathered clouds and subtle sunbeams at zero
 * asset download cost, and returns `null` safely in non-DOM test environments.
 */

function makeCanvas(width: number, height: number) {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  return { canvas, ctx };
}

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function finishTexture(
  canvas: HTMLCanvasElement,
  repeat = false,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Hand-painted island top surface texture (512x512).
 * UV space covers the island deck centered at (0.5, 0.5): includes a sunlit
 * directional gradient, organic foliage/sand brushwork, soft edge vignette,
 * and a baked warm-dark ambient occlusion cradle under the board plinth.
 */
export function createIslandTopTexture(
  grassLight: string,
  grassBase: string,
  grassShade: string,
  mode: "grass" | "sand",
): THREE.CanvasTexture | null {
  const pair = makeCanvas(512, 512);
  if (!pair) return null;
  const { canvas, ctx } = pair;
  const rand = seeded(mode === "sand" ? 77123 : 44891);

  // 1. Directional sunlit painterly base gradient (lit from upper-left)
  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, grassLight);
  grad.addColorStop(0.5, grassBase);
  grad.addColorStop(1, grassShade);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // 2. Soft sunlit dappled hills/meadow mottling
  for (let i = 0; i < 42; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 24 + rand() * 58;
    const spot = ctx.createRadialGradient(x, y, 2, x, y, r);
    const bright = rand() > 0.45;
    spot.addColorStop(
      0,
      bright ? "rgba(255, 255, 215, 0.14)" : "rgba(18, 62, 30, 0.11)",
    );
    spot.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = spot;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Delicate organic brushwork (grass blades/clover or wind-swept sand ripples)
  if (mode === "sand") {
    ctx.strokeStyle = "rgba(180, 122, 54, 0.18)";
    ctx.lineWidth = 3;
    for (let y = 14; y < 512; y += 18) {
      ctx.beginPath();
      for (let x = 0; x <= 512; x += 24) {
        const wy = y + Math.sin(x * 0.03 + y * 0.05) * 4.5;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
  } else {
    for (let i = 0; i < 240; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const h = 4 + rand() * 6;
      ctx.strokeStyle =
        rand() > 0.5 ? "rgba(235, 255, 175, 0.24)" : "rgba(24, 88, 36, 0.22)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 4, y - h);
      ctx.stroke();
    }
  }

  // 4. Soft edge bevel shading around the island perimeter
  const edge = ctx.createRadialGradient(256, 256, 170, 256, 256, 275);
  edge.addColorStop(0, "rgba(0, 0, 0, 0)");
  edge.addColorStop(0.8, "rgba(12, 48, 22, 0.08)");
  edge.addColorStop(1, "rgba(10, 42, 20, 0.26)");
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, 512, 512);

  // 5. Soft baked contact AO shadow directly beneath the board plinth square
  ctx.save();
  ctx.shadowColor =
    mode === "sand" ? "rgba(92, 52, 16, 0.42)" : "rgba(14, 48, 22, 0.42)";
  ctx.shadowBlur = 24;
  ctx.fillStyle =
    mode === "sand" ? "rgba(102, 58, 18, 0.24)" : "rgba(18, 56, 26, 0.24)";
  const pad = 76;
  ctx.fillRect(pad, pad, 512 - pad * 2, 512 - pad * 2);
  ctx.restore();

  return finishTexture(canvas, false);
}

/**
 * Hand-painted stratified cliff rock texture (512x256) with deep overhang AO
 * along the top edge, layered warm earth bands, and carved vertical fissures.
 */
export function createCliffStrataTexture(
  soilLight: string,
  soilMid: string,
  soilDeep: string,
): THREE.CanvasTexture | null {
  const pair = makeCanvas(512, 256);
  if (!pair) return null;
  const { canvas, ctx } = pair;
  const rand = seeded(91827);

  // 1. Base vertical cliff gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, soilDeep);
  grad.addColorStop(0.24, soilLight);
  grad.addColorStop(0.58, soilMid);
  grad.addColorStop(1, soilDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // 2. Layered undulating geological bands
  const bands = [
    { y: 58, h: 34, color: "rgba(255, 220, 175, 0.14)" },
    { y: 112, h: 28, color: "rgba(38, 16, 8, 0.16)" },
    { y: 158, h: 36, color: "rgba(255, 210, 165, 0.1)" },
    { y: 205, h: 32, color: "rgba(30, 12, 6, 0.22)" },
  ];
  for (const b of bands) {
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.moveTo(0, b.y);
    for (let x = 0; x <= 512; x += 32) {
      ctx.lineTo(x, b.y + Math.sin(x * 0.025 + b.y) * 8);
    }
    ctx.lineTo(512, b.y + b.h);
    for (let x = 512; x >= 0; x -= 32) {
      ctx.lineTo(x, b.y + b.h + Math.cos(x * 0.022 + b.y) * 7);
    }
    ctx.closePath();
    ctx.fill();
  }

  // 3. Subtle sculpted rock facets & vertical fissures
  for (let i = 0; i < 28; i++) {
    const x = rand() * 512;
    const y = 30 + rand() * 190;
    const len = 35 + rand() * 75;
    ctx.strokeStyle =
      rand() > 0.4 ? "rgba(32, 14, 8, 0.22)" : "rgba(255, 224, 185, 0.12)";
    ctx.lineWidth = 2 + rand() * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 14, y + len);
    ctx.stroke();
  }

  // 4. Deep crisp ambient occlusion shadow right beneath the grass overhang lip
  const topAO = ctx.createLinearGradient(0, 0, 0, 68);
  topAO.addColorStop(0, "rgba(18, 8, 4, 0.56)");
  topAO.addColorStop(0.55, "rgba(22, 10, 5, 0.2)");
  topAO.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = topAO;
  ctx.fillRect(0, 0, 512, 68);

  return finishTexture(canvas, true);
}

/**
 * Dreamy soft multi-lobe storybook cloud sprite texture (256x160).
 * Silky radial gradients replace clunky low-poly white sphere blobs.
 */
export function createSoftCloudTexture(
  topTint: string,
  bottomTint: string,
): THREE.CanvasTexture | null {
  const pair = makeCanvas(256, 160);
  if (!pair) return null;
  const { canvas, ctx } = pair;
  ctx.clearRect(0, 0, 256, 160);

  const puffs: readonly [number, number, number, number, string][] = [
    [128, 96, 84, 40, bottomTint],
    [82, 92, 56, 36, bottomTint],
    [176, 94, 54, 34, bottomTint],
    [124, 74, 68, 46, topTint],
    [76, 82, 46, 34, topTint],
    [172, 82, 44, 32, topTint],
    [104, 62, 42, 32, topTint],
    [148, 66, 38, 28, topTint],
  ];

  for (const [cx, cy, rx, ry, color] of puffs) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, -rx * 0.12, rx * 0.1, 0, 0, rx);
    g.addColorStop(0, color);
    g.addColorStop(0.68, color);
    g.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  return finishTexture(canvas, false);
}

/** Ultra-soft translucent diagonal sunbeam shaft texture (128x256). */
export function createSunbeamTexture(
  color: string,
): THREE.CanvasTexture | null {
  const pair = makeCanvas(128, 256);
  if (!pair) return null;
  const { canvas, ctx } = pair;
  const hGrad = ctx.createLinearGradient(0, 0, 128, 0);
  hGrad.addColorStop(0, "rgba(255, 255, 255, 0)");
  hGrad.addColorStop(0.5, color);
  hGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, 128, 256);

  ctx.globalCompositeOperation = "destination-in";
  const vGrad = ctx.createLinearGradient(0, 0, 0, 256);
  vGrad.addColorStop(0, "rgba(255, 255, 255, 0.95)");
  vGrad.addColorStop(0.6, "rgba(255, 255, 255, 0.35)");
  vGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, 128, 256);
  ctx.globalCompositeOperation = "source-over";

  return finishTexture(canvas, false);
}
