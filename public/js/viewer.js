(() => {
  const stage = document.getElementById("stage");

  
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x888888);

  const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 4000);
  camera.position.set(0, 0, 170);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.physicallyCorrectLights = true;
  stage.appendChild(renderer.domElement);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1.1);
  scene.add(hemi);

  const dir = new THREE.DirectionalLight(0xffffff, 1.2);
  dir.position.set(2, 2, 2);
  scene.add(dir);

  const grid = new THREE.GridHelper(260, 26, 0x000000, 0x000000);
  grid.material.opacity = 0.35;
  grid.material.transparent = true;
  scene.add(grid);

  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;

 
  const stlLoader = new THREE.STLLoader();
  const gltfLoader = new THREE.GLTFLoader();

  
  let spin = false;
  let currentModelKey = "skate1";
  let currentColor = "#af4c4c";
  let currentSticker = "none";

  
  let loadToken = 0;

  
  let root = null;          // THREE.Group | THREE.Object3D
  let stlMesh = null;       // THREE.Mesh
  let deckInfo = null;      // { mesh, material, originalMap, canvas, ctx, canvasTex }

  
  const stickerDrawers = {
    none: (ctx, w, h) => {},
    bolt: (ctx, w, h) => {
      ctx.save();
      ctx.translate(w * 0.68, h * 0.52);
      ctx.rotate(-0.2);
      ctx.fillStyle = "rgba(255,255,255,0.95)";
      ctx.beginPath();
      ctx.moveTo(-w * 0.05, -h * 0.32);
      ctx.lineTo(w * 0.02, -h * 0.32);
      ctx.lineTo(-w * 0.01, -h * 0.04);
      ctx.lineTo(w * 0.05, -h * 0.04);
      ctx.lineTo(-w * 0.01, h * 0.32);
      ctx.lineTo(-w * 0.05, h * 0.32);
      ctx.lineTo(-w * 0.01, h * 0.05);
      ctx.lineTo(-w * 0.05, h * 0.05);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    },
    star: (ctx, w, h) => {
      const cx = w * 0.66;
      const cy = h * 0.5;
      const spikes = 5;
      const outer = Math.min(w, h) * 0.2;
      const inner = Math.min(w, h) * 0.09;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.12);
      ctx.fillStyle = "rgba(255,255,255,0.95)";
      ctx.beginPath();
      for (let i = 0; i < spikes; i++) {
        let rot = (Math.PI / spikes) * i * 2;
        ctx.lineTo(Math.cos(rot) * outer, Math.sin(rot) * outer);
        rot += Math.PI / spikes;
        ctx.lineTo(Math.cos(rot) * inner, Math.sin(rot) * inner);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    },
    skull: (ctx, w, h) => {
      ctx.save();
      ctx.translate(w * 0.68, h * 0.5);
      ctx.fillStyle = "rgba(255,255,255,0.95)";
      
      ctx.beginPath();
      ctx.ellipse(0, -h * 0.04, w * 0.07, h * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      

      ctx.fillStyle = "rgba(35,35,35,0.95)";
      ctx.beginPath();
      ctx.ellipse(-w * 0.025, -h * 0.06, w * 0.013, h * 0.05, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(w * 0.025, -h * 0.06, w * 0.013, h * 0.05, 0, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.fillRect(-w * 0.03, h * 0.11, w * 0.06, h * 0.03);
      ctx.restore();
    }
  };

  function resize() {
    const w = stage.clientWidth || 300;
    const h = stage.clientHeight || 300;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener("resize", resize);
  resize();

  function clearCurrentModel() {
    if (root) {
      scene.remove(root);
      root.traverse((obj) => {
        if (obj.isMesh) {
          if (obj.geometry) obj.geometry.dispose();
          const mat = obj.material;
          if (Array.isArray(mat)) mat.forEach(m => m && m.dispose());
          else if (mat) mat.dispose();
        }
      });
      root = null;
    }

    if (stlMesh) {
      scene.remove(stlMesh);
      if (stlMesh.geometry) stlMesh.geometry.dispose();
      if (stlMesh.material) {
        if (stlMesh.material.map) stlMesh.material.map.dispose();
        stlMesh.material.dispose();
      }
      stlMesh = null;
    }

    if (deckInfo?.canvasTex) {
      deckInfo.canvasTex.dispose();
    }
    deckInfo = null;
  }

  function fitObject(obj, targetSize = 120) {
    const box = new THREE.Box3().setFromObject(obj);
    const size = new THREE.Vector3();
    box.getSize(size);
    const max = Math.max(size.x, size.y, size.z) || 1;
    const scale = targetSize / max;
    obj.scale.setScalar(scale);

    const center = new THREE.Vector3();
    box.getCenter(center);
    obj.position.sub(center.multiplyScalar(scale));

    
    const big = Math.max(size.x, size.y, size.z);
    if (size.y === big && size.y > size.z * 1.25) {
      obj.rotation.x = -Math.PI / 2;
    }

    controls.target.set(0, 0, 0);
    controls.update();
  }

  function pickDeckMesh(gltfRoot) {
    let best = null;
    let bestScore = -Infinity;
    const tmpBox = new THREE.Box3();
    const tmpSize = new THREE.Vector3();

    gltfRoot.traverse((obj) => {
      if (!obj.isMesh) return;
      const mat = obj.material;
      const hasMap = !!(mat && !Array.isArray(mat) && mat.map);
      tmpBox.setFromObject(obj);
      tmpBox.getSize(tmpSize);
      const volume = tmpSize.x * tmpSize.y * tmpSize.z;
      const name = (obj.name || "").toLowerCase();
      const nameBonus = (name.includes("deck") || name.includes("skate") || name.includes("board")) ? 1.25 : 1;
      const score = volume * (hasMap ? 2 : 1) * nameBonus;

      if (score > bestScore) {
        bestScore = score;
        best = obj;
      }
    });

    return best;
  }

  function ensureDeckCanvas(baseImage) {
    const w = (baseImage && baseImage.width) ? baseImage.width : 1024;
    const h = (baseImage && baseImage.height) ? baseImage.height : 1024;

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(256, w);
    canvas.height = Math.max(256, h);
    const ctx = canvas.getContext("2d");
    return { canvas, ctx };
  }

  function applyDeckAppearance() {
   
    if (deckInfo?.material) {
      
      deckInfo.material.color.set(currentColor);

      const baseMap = deckInfo.originalMap;
      const baseImage = baseMap?.image;

      if (currentSticker === "none") {
        
        if (baseMap) deckInfo.material.map = baseMap;
        deckInfo.material.needsUpdate = true;
        return;
      }

      if (!deckInfo.canvas || !deckInfo.ctx) {
        const { canvas, ctx } = ensureDeckCanvas(baseImage);
        deckInfo.canvas = canvas;
        deckInfo.ctx = ctx;
        deckInfo.canvasTex = new THREE.CanvasTexture(canvas);
        deckInfo.canvasTex.encoding = THREE.sRGBEncoding;
        deckInfo.canvasTex.flipY = false; 
      }

      const ctx = deckInfo.ctx;
      const cw = deckInfo.canvas.width;
      const ch = deckInfo.canvas.height;
      ctx.clearRect(0, 0, cw, ch);

      
      if (baseImage) {
        try {
          ctx.drawImage(baseImage, 0, 0, cw, ch);
        } catch {
          ctx.fillStyle = "#cccccc";
          ctx.fillRect(0, 0, cw, ch);
        }
      } else {
        ctx.fillStyle = "#cccccc";
        ctx.fillRect(0, 0, cw, ch);
      }

      
      ctx.fillStyle = "rgba(0,0,0,0.04)";
      for (let x = 0; x < cw; x += Math.max(60, cw / 16)) {
        ctx.fillRect(x, 0, Math.max(16, cw / 64), ch);
      }

      
      const draw = stickerDrawers[currentSticker] || stickerDrawers.none;
      draw(ctx, cw, ch);

      deckInfo.canvasTex.needsUpdate = true;
      deckInfo.material.map = deckInfo.canvasTex;
      deckInfo.material.needsUpdate = true;
      return;
    }

    
    if (stlMesh?.material?.map && stlMesh.material.map.isCanvasTexture) {
      const tex = stlMesh.material.map;
      const canvas = tex.image;
      const ctx = canvas.getContext("2d");
      const cw = canvas.width;
      const ch = canvas.height;

      ctx.clearRect(0, 0, cw, ch);
      ctx.fillStyle = currentColor;
      ctx.fillRect(0, 0, cw, ch);

      ctx.fillStyle = "rgba(0,0,0,0.06)";
      for (let x = 0; x < cw; x += 80) ctx.fillRect(x, 0, 30, ch);

      const draw = stickerDrawers[currentSticker] || stickerDrawers.none;
      draw(ctx, cw, ch);

      tex.needsUpdate = true;
      stlMesh.material.needsUpdate = true;
    }
  }

  async function loadModel(modelKey) {
    const token = ++loadToken;
    currentModelKey = modelKey;
    clearCurrentModel();

    
    const gltfPath = `/models/${modelKey}/scene.gltf`;
    const stlPath = `/models/${modelKey}.stl`;

    await new Promise((resolve) => {
      gltfLoader.load(
        gltfPath,
        (gltf) => {
          if (token !== loadToken) {
            try {
              gltf.scene.traverse((obj) => {
                if (!obj.isMesh) return;
                if (obj.geometry) obj.geometry.dispose();
                const mat = obj.material;
                if (Array.isArray(mat)) mat.forEach(m => m && m.dispose());
                else if (mat) mat.dispose();
              });
            } catch {}
            resolve();
            return;
          }

          root = gltf.scene;

          const deckMesh = pickDeckMesh(root);
          if (deckMesh && deckMesh.material && !Array.isArray(deckMesh.material)) {
            deckInfo = {
              mesh: deckMesh,
              material: deckMesh.material,
              originalMap: deckMesh.material.map || null,
              canvas: null,
              ctx: null,
              canvasTex: null,
            };

            if (deckInfo.originalMap && !deckInfo.originalMap.image) {
              deckInfo.originalMap.onUpdate = () => applyDeckAppearance();
            }
          }

          root.traverse((obj) => {
            if (!obj.isMesh) return;
            obj.castShadow = true;
            obj.receiveShadow = true;
            if (obj.material && !Array.isArray(obj.material)) {
              obj.material.side = THREE.DoubleSide;
            }
          });

          fitObject(root, 120);
          scene.add(root);
          applyDeckAppearance();
          resolve();
        },
        undefined,
        () => {
          if (token !== loadToken) {
            resolve();
            return;
          }
          stlLoader.load(
            stlPath,
            (geom) => {
              if (token !== loadToken) {
                try { geom.dispose(); } catch {}
                resolve();
                return;
              }
              const canvas = document.createElement("canvas");
              canvas.width = 1024;
              canvas.height = 256;
              const tex = new THREE.CanvasTexture(canvas);
              tex.encoding = THREE.sRGBEncoding;
              tex.wrapS = THREE.RepeatWrapping;
              tex.wrapT = THREE.RepeatWrapping;
              tex.repeat.set(1, 1);

              const material = new THREE.MeshStandardMaterial({
                color: 0xffffff,
                metalness: 0.08,
                roughness: 0.72,
                map: tex,
              });

              stlMesh = new THREE.Mesh(geom, material);

              
              geom.computeBoundingBox();
              const box = geom.boundingBox;
              const size = new THREE.Vector3();
              box.getSize(size);
              const max = Math.max(size.x, size.y, size.z) || 1;
              const scale = 120 / max;
              stlMesh.scale.setScalar(scale);
              const center = new THREE.Vector3();
              box.getCenter(center);
              stlMesh.position.sub(center.multiplyScalar(scale));
              stlMesh.rotation.x = -Math.PI / 2;

              scene.add(stlMesh);
              controls.target.copy(stlMesh.position);
              applyDeckAppearance();
              resolve();
            },
            undefined,
            () => {
              if (token !== loadToken) {
                resolve();
                return;
              }
              const geom = new THREE.BoxGeometry(120, 10, 30);
              const mat = new THREE.MeshStandardMaterial({ color: 0xffffff });
              stlMesh = new THREE.Mesh(geom, mat);
              scene.add(stlMesh);
              controls.target.copy(stlMesh.position);
              resolve();
            }
          );
        }
      );
    });
  }

  function loop() {
    requestAnimationFrame(loop);
    controls.update();

    if (spin) {
      const target = root || stlMesh;
      if (target) target.rotation.z += 0.01;
    }

    renderer.render(scene, camera);
  }
  loop();

  window.addEventListener("message", (e) => {
    const data = e.data || {};
    if (data.type === "setModel" && typeof data.modelKey === "string") {
      loadModel(data.modelKey);
    }
    if (data.type === "setColor" && typeof data.color === "string") {
      currentColor = data.color;
      applyDeckAppearance();
    }
    if (data.type === "setSticker" && typeof data.sticker === "string") {
      currentSticker = data.sticker;
      applyDeckAppearance();
    }
    if (data.type === "setSpin") {
      spin = !!data.spin;
    }
    if (data.type === "resetView") {
      controls.reset();
    }
  });

  
  const url = new URL(window.location.href);
  const qModel = url.searchParams.get("model");
  if (qModel) currentModelKey = qModel;

  loadModel(currentModelKey);
})();
