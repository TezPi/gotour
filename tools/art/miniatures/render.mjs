// Run at the repository root after building the GLBs. All images come from
// the same vertex colours and geometry as the live scene.
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const browser = await chromium.launch({
  channel: process.argv.includes("--chrome") ? "chrome" : undefined,
  args: ["--enable-unsafe-swiftshader"],
});
const server = await createServer({
  configFile: false,
  server: { host: "127.0.0.1", port: 5217 },
  optimizeDeps: { noDiscovery: true },
});
try {
  await server.listen();
  mkdirSync(".local/miniatures", { recursive: true });
  const page = await browser.newPage({
    viewport: { width: 1080, height: 640 },
  });
  await page.route("**/contact-sheet", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<!doctype html><body style="background:#e7edf3;margin:0;display:grid;grid-template-columns:repeat(3,360px)"></body>',
    }),
  );
  for (const mode of process.argv.includes("--houses-only")
    ? ["houses"]
    : ["cast", "scenery", "houses"]) {
    await page.setViewportSize({
      width: mode === "houses" ? 1440 : 1080,
      height: 640,
    });
    await page.goto(
      new URL("contact-sheet", server.resolvedUrls.local[0]).href,
    );
    const portraits = await page.evaluate(
      async ({ mode, angle }) => {
        if (mode === "houses")
          document.body.style.gridTemplateColumns = "repeat(4,360px)";
        const T = await import("/node_modules/three/build/three.module.js");
        const { GLTFLoader } = await import(
          "/node_modules/three/examples/jsm/loaders/GLTFLoader.js"
        );
        const { MeshoptDecoder } = await import(
          "/node_modules/three/examples/jsm/libs/meshopt_decoder.module.js"
        );
        const gltf = await new GLTFLoader()
          .setMeshoptDecoder(MeshoptDecoder)
          .loadAsync(`/assets/miniatures/${mode}.glb`);
        const scene = new T.Scene(),
          camera = new T.OrthographicCamera(
            -0.355,
            0.355,
            0.315,
            -0.315,
            0.01,
            10,
          );
        const key = new T.DirectionalLight(0xfff2dd, 2.45);
        key.position.set(-0.75, 1, 1.1);
        const rim = new T.DirectionalLight(0xfffeff, 2.4);
        rim.position.set(1, 1, -1);
        scene.add(key, rim, new T.HemisphereLight(0xfffaff, 0xecd3dc, 1.35));
        const ren = new T.WebGLRenderer({
          antialias: true,
          alpha: true,
          preserveDrawingBuffer: true,
        });
        const names = [
          ...new Set(gltf.scene.children.map((c) => c.name.split("_")[0])),
        ];
        if (names.length !== { cast: 9, scenery: 6, houses: 20 }[mode])
          throw new Error("Unexpected miniature count");
        const out = {};
        ren.setClearColor(0, 0);
        for (const [index, name] of names.entries()) {
          const group = new T.Group();
          for (const m of gltf.scene.children)
            if (m.name.startsWith(`${name}_`)) {
              const mat = new T.MeshStandardMaterial({
                vertexColors: true,
                roughness: 0.56,
                color: m.name.endsWith("glass")
                  ? 0x358ec4
                  : m.name.endsWith("trim")
                    ? mode === "houses"
                      ? [0xb94431, 0x257876, 0x374f87, 0xb35824, 0x69569d][
                          index % 5
                        ]
                      : 0xe44030
                    : 0xffffff,
              });
              group
                .add(new T.Mesh(m.geometry, mat))
                .children.at(-1)
                .position.copy(m.position);
            }
          scene.add(group);
          const bounds = new T.Box3().setFromObject(group),
            c = bounds.getCenter(new T.Vector3()),
            ext = bounds.getSize(new T.Vector3());
          camera.left = -0.355;
          camera.right = 0.355;
          const k =
            mode === "houses"
              ? 0.765
              : mode === "cast"
                ? 1
                : Math.max(ext.x, ext.y, ext.z) * 1.95;
          camera.position.set(0, c.y + (mode === "cast" ? 0.12 : 0.85), 1.8);
          camera.lookAt(0, c.y, 0);
          camera.zoom = 1 / k;
          camera.updateProjectionMatrix();
          group.rotation.y = angle;
          ren.setSize(720, 640);
          ren.render(scene, camera);
          const img = document.createElement("img");
          img.width = 360;
          img.height = 320;
          img.src = ren.domElement.toDataURL();
          document.body.append(img);
          await img.decode();
          if (mode === "cast") {
            camera.position.set(0, c.y + 0.16, 1.8);
            camera.lookAt(0, c.y + 0.09, 0);
            camera.zoom = 1.44;
            camera.left = -0.315;
            camera.right = 0.315;
            camera.updateProjectionMatrix();
            group.rotation.y = -0.16;
            ren.setSize(192, 192);
            ren.render(scene, camera);
            out[name] = ren.domElement
              .toDataURL("image/webp", 0.94)
              .split(",")[1];
          }
          scene.remove(group);
          for (const child of group.children) child.material.dispose();
        }
        ren.dispose();
        return out;
      },
      { mode, angle: mode === "cast" ? -0.45 : -0.61 },
    );
    for (const [name, webp] of Object.entries(portraits)) {
      if (!/^[a-z]+$/.test(name)) throw new Error("Invalid model name");
      writeFileSync(
        `public/assets/miniatures/${name}.webp`,
        Buffer.from(webp, "base64"),
      );
    }
    await page.screenshot({
      path: `.local/miniatures/${mode}-sheet.png`,
      fullPage: true,
    });
  }
} finally {
  await browser.close();
  await server.close();
}
