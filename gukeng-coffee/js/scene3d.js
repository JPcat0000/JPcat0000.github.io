/**
 * Upgraded Three.js / WebGL 3D Interactive Scenes for 古坑咖啡物語 (Stages 1 to 4).
 * Features: Procedural PBR Textures (Wood Grain, Brushed Metal, Coffee Beans),
 * ACES Filmic Tone Mapping, Soft Shadows, and Direct Finger/Mouse Drag-to-Turn Controls.
 */
window.Gukeng3D = (function () {
  let scene, camera, renderer, container;
  let currentStage = 1;
  let stageGroup = null;
  let raycaster, mouse;

  // Procedural Textures
  let woodTex, darkWoodTex, metalTex, tableTex;

  // Stage-specific references
  let cherries = [];
  let roasterDrum = null;
  let roastBeans = [];
  let roastFlame = null;
  let roastProgress = 0;

  let grinderHandle = null;
  let groundPile = null;
  let grindProgress = 0;

  let kettleGroup = null;
  let waterStream = null;
  let coffeeLiquid = null;
  let bloomFoam = null;
  let steamParticles = [];
  let pourProgress = 0;
  let currentTilt = 0;
  let pourSwirlX = 0;

  // Drag-to-turn / Drag-to-tilt state
  let isDragging = false;
  let lastAngle = 0;
  let lastPointer = { x: 0, y: 0 };

  let onProgressCb = null;

  /* --- Procedural Canvas Texture Generators --- */
  function createWoodTexture(baseHex, grainHex, streaks = 60) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < streaks; i++) {
      ctx.strokeStyle = grainHex;
      ctx.globalAlpha = 0.08 + Math.random() * 0.16;
      ctx.lineWidth = 1 + Math.random() * 5;
      ctx.beginPath();
      const y = Math.random() * 512;
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(170, y + (Math.random() - 0.5) * 28, 340, y + (Math.random() - 0.5) * 28, 512, y);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function createBrushedMetalTexture() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 512, 512);
    grad.addColorStop(0, '#DCD6CE');
    grad.addColorStop(0.5, '#C4BCB2');
    grad.addColorStop(1, '#E2DDD6');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 420; i++) {
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(60,50,40,0.08)';
      ctx.lineWidth = 1;
      const y = Math.random() * 512;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y + (Math.random() - 0.5) * 2);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function init(el, onProgress) {
    container = el;
    onProgressCb = onProgress;

    woodTex = createWoodTexture('#9C6638', '#5E3617', 75);
    darkWoodTex = createWoodTexture('#5A341C', '#2E1609', 65);
    tableTex = createWoodTexture('#DEC6AA', '#B89672', 90);
    tableTex.repeat.set(3, 3);
    metalTex = createBrushedMetalTexture();

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xF6EFE6);
    scene.fog = new THREE.Fog(0xF6EFE6, 12, 24);

    const w = container.clientWidth || 720;
    const h = container.clientHeight || 460;
    camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 100);
    camera.position.set(0, 2.2, 6.2);
    camera.lookAt(0, 0.4, 0);

    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    renderer.domElement.style.touchAction = 'none';

    // Warm Cafe Studio Lighting
    scene.add(new THREE.HemisphereLight(0xFFF9F0, 0xA88B72, 0.72));
    const keyLight = new THREE.DirectionalLight(0xFFF0D8, 1.35);
    keyLight.position.set(4.5, 7.5, 5.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xFFE0B2, 0.55);
    rimLight.position.set(-5, 4, -4);
    scene.add(rimLight);

    // Textured Wooden Workshop Table
    const table = new THREE.Mesh(
      new THREE.CylinderGeometry(6.5, 6.5, 0.35, 64),
      new THREE.MeshStandardMaterial({ map: tableTex, roughness: 0.78, metalness: 0.04 })
    );
    table.position.y = -1.35;
    table.receiveShadow = true;
    scene.add(table);

    raycaster = new THREE.Raycaster();
    mouse = new THREE.Vector2();

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('resize', onResize);

    loadStage(1);
    animate();
  }

  function onResize() {
    if (!container || !renderer) return;
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (w === 0 || h === 0) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }

  function clearStage() {
    if (stageGroup) scene.remove(stageGroup);
    stageGroup = new THREE.Group();
    scene.add(stageGroup);
    cherries = [];
    roastBeans = [];
    steamParticles = [];
    roasterDrum = null;
    roastFlame = null;
    grinderHandle = null;
    groundPile = null;
    kettleGroup = null;
    waterStream = null;
    coffeeLiquid = null;
    bloomFoam = null;
  }

  function loadStage(num) {
    currentStage = num;
    isDragging = false;
    clearStage();
    if (num === 1) buildStage1Harvest();
    else if (num === 2) buildStage2Roast();
    else if (num === 3) buildStage3Grind();
    else if (num === 4) buildStage4PourOver();
  }

  /* STAGE 1: Detailed Coffee Branch & Glossy Cherries */
  function buildStage1Harvest() {
    camera.position.set(0, 1.35, 5.8);
    camera.lookAt(0, 0.35, 0);

    // Curved organic branch
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.8, 1.35, -0.2),
      new THREE.Vector3(-1.0, 0.95, 0.05),
      new THREE.Vector3(0.8, 0.72, 0.1),
      new THREE.Vector3(2.7, 0.45, -0.15),
    ]);
    const branch = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 32, 0.11, 12, false),
      new THREE.MeshStandardMaterial({ map: darkWoodTex, roughness: 0.88 })
    );
    branch.castShadow = true;
    stageGroup.add(branch);

    // Glossy Coffee Leaves
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0);
    leafShape.bezierCurveTo(0.35, 0.4, 0.3, 1.1, 0, 1.45);
    leafShape.bezierCurveTo(-0.3, 1.1, -0.35, 0.4, 0, 0);
    const leafGeo = new THREE.ExtrudeGeometry(leafShape, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x35683D, roughness: 0.35, metalness: 0.05 });

    [
      [-2.0, 1.25, -0.2, 0.2, 0.4, 0.8],
      [-0.7, 1.0, -0.2, -0.3, -0.2, -0.6],
      [0.4, 0.85, -0.25, 0.2, 0.3, 0.9],
      [1.7, 0.65, -0.2, -0.2, -0.4, -0.8],
      [-1.3, 0.85, -0.3, 0.3, 0.1, 2.2],
      [1.1, 0.55, -0.3, -0.3, 0.1, -2.3],
    ].forEach(([x, y, z, rx, ry, rz]) => {
      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.position.set(x, y, z);
      leaf.rotation.set(rx, ry, rz);
      leaf.castShadow = true;
      stageGroup.add(leaf);
    });

    // Ripe Red & Unripe Green Cherries with tiny stems
    const coords = [
      [-1.85, 0.82, 0.28, true], [-1.2, 0.42, 0.38, true], [-0.45, 0.72, 0.35, false],
      [0.12, 0.28, 0.42, true], [0.82, 0.52, 0.35, true], [1.45, 0.15, 0.4, true],
      [2.0, 0.42, 0.28, false], [-0.7, 0.12, 0.25, false], [0.55, -0.05, 0.38, true],
    ];
    coords.forEach(([x, y, z, ripe]) => {
      const mat = new THREE.MeshStandardMaterial({
        color: ripe ? 0xC92A2A : 0x7BA05B,
        roughness: 0.18,
        metalness: 0.12,
        emissive: ripe ? 0x3A0808 : 0x000000,
      });
      const cherry = new THREE.Mesh(new THREE.SphereGeometry(0.26, 24, 24), mat);
      cherry.scale.set(0.95, 1.08, 0.95);
      cherry.position.set(x, y, z);
      cherry.castShadow = true;
      cherry.userData = { ripe, picked: false };
      stageGroup.add(cherry);
      cherries.push(cherry);
    });
  }

  /* STAGE 2: Detailed Brushed-Steel Drum Roaster with Flame & Crank */
  function buildStage2Roast() {
    camera.position.set(0.3, 1.9, 6.2);
    camera.lookAt(0.2, 0.3, 0);
    roastProgress = 0;

    const frameMat = new THREE.MeshStandardMaterial({ map: darkWoodTex, roughness: 0.65 });
    const steelMat = new THREE.MeshStandardMaterial({ map: metalTex, metalness: 0.78, roughness: 0.24 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xD4A24E, metalness: 0.82, roughness: 0.22 });

    // Wooden Base + Cast Iron Legs
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.26, 2.0), frameMat);
    base.position.y = -1.04;
    base.castShadow = true;
    base.receiveShadow = true;
    stageGroup.add(base);

    [-1.45, 1.45].forEach((x) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.75, 16), new THREE.MeshStandardMaterial({ color: 0x2B2420, metalness: 0.5, roughness: 0.4 }));
      leg.position.set(x, -0.12, 0);
      leg.castShadow = true;
      stageGroup.add(leg);
    });

    // Subtle Warm Heat Glow under drum
    roastFlame = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 0.9, 0.14, 24),
      new THREE.MeshBasicMaterial({ color: 0xFF7B29, transparent: true, opacity: 0.45 })
    );
    roastFlame.position.set(0, -0.82, 0);
    stageGroup.add(roastFlame);

    // Rotating Drum Group
    roasterDrum = new THREE.Group();
    roasterDrum.position.set(0, 0.65, 0);
    stageGroup.add(roasterDrum);

    // Perforated-look Glass/Metal Viewing Drum
    const drumMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.96, 0.96, 2.45, 36, 1, true),
      new THREE.MeshStandardMaterial({ map: metalTex, metalness: 0.72, roughness: 0.22, transparent: true, opacity: 0.48, side: THREE.DoubleSide })
    );
    drumMesh.rotation.z = Math.PI / 2;
    roasterDrum.add(drumMesh);

    // Brass Reinforcing Rings & End Caps
    [-1.22, 0, 1.22].forEach((x, idx) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.97, 0.045, 12, 36), brassMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.x = x;
      roasterDrum.add(ring);
      if (idx !== 1) {
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.08, 32), steelMat);
        cap.rotation.z = Math.PI / 2;
        cap.position.x = x;
        roasterDrum.add(cap);
      }
    });

    // Prominent Brass + Walnut Crank Handle (Right Side)
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.65, 16), steelMat);
    axle.rotation.z = Math.PI / 2;
    axle.position.x = 1.52;
    roasterDrum.add(axle);

    const crankArm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.95, 0.14), brassMat);
    crankArm.position.set(1.82, 0.42, 0);
    roasterDrum.add(crankArm);

    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.11, 0.55, 20),
      new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.55 })
    );
    grip.rotation.z = Math.PI / 2;
    grip.position.set(2.12, 0.85, 0);
    grip.castShadow = true;
    roasterDrum.add(grip);

    // Coffee Beans inside drum
    const beanGeo = new THREE.SphereGeometry(0.13, 12, 12);
    beanGeo.scale(1.35, 0.78, 0.92);
    for (let i = 0; i < 34; i++) {
      const bMat = new THREE.MeshStandardMaterial({ color: 0xB8C79B, roughness: 0.55 });
      const bean = new THREE.Mesh(beanGeo, bMat);
      bean.position.set((Math.random() - 0.5) * 2.0, (Math.random() - 0.5) * 1.1, (Math.random() - 0.5) * 1.1);
      bean.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      roasterDrum.add(bean);
      roastBeans.push(bean);
    }
  }

  /* STAGE 3: Detailed Hand Coffee Grinder with Glass Catch Jar & Walnut Handle */
  function buildStage3Grind() {
    camera.position.set(0, 2.6, 5.4);
    camera.lookAt(0, 0.35, 0);
    grindProgress = 0;

    const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.55 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xD4A24E, metalness: 0.8, roughness: 0.22 });
    const steelMat = new THREE.MeshStandardMaterial({ map: metalTex, metalness: 0.78, roughness: 0.25 });

    // Lower Glass Catch Jar
    const jar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.76, 0.82, 1.05, 32),
      new THREE.MeshStandardMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.32, roughness: 0.08, metalness: 0.1 })
    );
    jar.position.y = -0.65;
    stageGroup.add(jar);

    // Rising Coffee Grounds Pile inside jar
    groundPile = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.74, 0.85, 24),
      new THREE.MeshStandardMaterial({ color: 0x4A2A15, roughness: 0.95 })
    );
    groundPile.position.y = -1.12;
    groundPile.scale.y = 0.08;
    stageGroup.add(groundPile);

    // Mid Wooden Collar & Brass Ring
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.78, 32), woodMat);
    collar.position.y = 0.26;
    collar.castShadow = true;
    stageGroup.add(collar);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.81, 0.04, 12, 32), brassMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.64;
    stageGroup.add(ring);

    // Top Brushed-Steel Hopper
    const hopper = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.62, 0.52, 32), steelMat);
    hopper.position.y = 0.9;
    hopper.castShadow = true;
    stageGroup.add(hopper);

    // Rotating Handle Group
    grinderHandle = new THREE.Group();
    grinderHandle.position.y = 1.24;
    stageGroup.add(grinderHandle);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.22, 16), brassMat);
    grinderHandle.add(hub);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.08, 0.16), steelMat);
    arm.position.x = 0.72;
    arm.castShadow = true;
    grinderHandle.add(arm);

    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 24), new THREE.MeshStandardMaterial({ map: darkWoodTex, roughness: 0.45 }));
    knob.scale.set(1, 1.18, 1);
    knob.position.set(1.45, 0.24, 0);
    knob.castShadow = true;
    grinderHandle.add(knob);
  }

  /* STAGE 4: Detailed Gooseneck Kettle + Ribbed V60 Dripper + Glass Server */
  function buildStage4PourOver() {
    camera.position.set(0, 2.0, 6.2);
    camera.lookAt(0, 0.4, 0);
    pourProgress = 0;

    const steelMat = new THREE.MeshStandardMaterial({ map: metalTex, metalness: 0.82, roughness: 0.2 });
    const woodMat = new THREE.MeshStandardMaterial({ map: darkWoodTex, roughness: 0.55 });

    // Glass Server
    const server = new THREE.Mesh(
      new THREE.CylinderGeometry(0.64, 0.92, 1.18, 32),
      new THREE.MeshStandardMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.34, roughness: 0.08, metalness: 0.12 })
    );
    server.position.set(-0.75, -0.58, 0);
    stageGroup.add(server);

    // Coffee Liquid rising inside server
    coffeeLiquid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 0.84, 0.92, 28),
      new THREE.MeshStandardMaterial({ color: 0x361A0C, roughness: 0.15, metalness: 0.05 })
    );
    coffeeLiquid.position.set(-0.75, -1.1, 0);
    coffeeLiquid.scale.y = 0.04;
    stageGroup.add(coffeeLiquid);

    // Ceramic V60 Dripper + Rim
    const dripper = new THREE.Mesh(
      new THREE.ConeGeometry(0.78, 0.92, 32, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xC85A2B, roughness: 0.32, side: THREE.DoubleSide })
    );
    dripper.rotation.x = Math.PI;
    dripper.position.set(-0.75, 0.4, 0);
    dripper.castShadow = true;
    stageGroup.add(dripper);

    const dripperBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.72, 0.72, 0.06, 32),
      new THREE.MeshStandardMaterial({ color: 0xC85A2B, roughness: 0.32 })
    );
    dripperBase.position.set(-0.75, 0.02, 0);
    stageGroup.add(dripperBase);

    // Coffee Bed + Blooming Foam inside V60
    bloomFoam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.54, 0.36, 0.12, 24),
      new THREE.MeshStandardMaterial({ color: 0x6F4324, roughness: 0.85 })
    );
    bloomFoam.position.set(-0.75, 0.56, 0);
    stageGroup.add(bloomFoam);

    // Gooseneck Kettle Group
    kettleGroup = new THREE.Group();
    kettleGroup.position.set(1.42, 1.45, 0);
    stageGroup.add(kettleGroup);

    const kBody = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.74, 1.28, 32), steelMat);
    kBody.castShadow = true;
    kettleGroup.add(kBody);

    const kLid = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.55, 0.08, 32), steelMat);
    kLid.position.y = 0.66;
    kettleGroup.add(kLid);

    const kKnob = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 16), woodMat);
    kKnob.position.y = 0.78;
    kettleGroup.add(kKnob);

    // S-Curved Gooseneck Spout
    const spoutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.62, -0.35, 0),
      new THREE.Vector3(-0.98, -0.1, 0),
      new THREE.Vector3(-1.05, 0.45, 0),
      new THREE.Vector3(-1.35, 0.58, 0),
    ]);
    const kSpout = new THREE.Mesh(new THREE.TubeGeometry(spoutCurve, 24, 0.065, 12, false), steelMat);
    kSpout.castShadow = true;
    kettleGroup.add(kSpout);

    // Wooden Handle
    const kHandle = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.075, 12, 24, Math.PI), woodMat);
    kHandle.rotation.z = -Math.PI / 2;
    kHandle.position.set(0.64, 0.05, 0);
    kettleGroup.add(kHandle);

    // Water Stream
    waterStream = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.048, 1.55, 14),
      new THREE.MeshStandardMaterial({ color: 0xBCE3F2, transparent: true, opacity: 0.76, roughness: 0.08 })
    );
    waterStream.position.set(-0.75, 1.0, 0);
    waterStream.visible = false;
    stageGroup.add(waterStream);

    // Rising Steam Particles
    const steamGeo = new THREE.SphereGeometry(0.11, 10, 10);
    const steamMat = new THREE.MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.3 });
    for (let i = 0; i < 12; i++) {
      const p = new THREE.Mesh(steamGeo, steamMat);
      p.position.set(-0.75 + (Math.random() - 0.5) * 0.4, 0.65 + Math.random() * 1.3, (Math.random() - 0.5) * 0.3);
      p.visible = false;
      stageGroup.add(p);
      steamParticles.push(p);
    }
  }

  /* --- Pointer / Finger Drag Controls --- */
  function getPointerAngle(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    return Math.atan2(event.clientY - cy, event.clientX - cx);
  }

  function onPointerDown(event) {
    if (currentStage === 1) {
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);
      const hits = raycaster.intersectObjects(cherries);
      if (hits.length > 0) {
        const target = hits[0].object;
        if (target.userData.picked) return;
        if (target.userData.ripe) {
          target.userData.picked = true;
          target.visible = false;
          window.GukengSensors.sfxPick();
          const pickedCount = cherries.filter((c) => c.userData.ripe && c.userData.picked).length;
          const totalRipe = cherries.filter((c) => c.userData.ripe).length;
          const pct = Math.round((pickedCount / totalRipe) * 100);
          window.GukengSensors.emit({ gesture: 'PINCH_PICK', stage: 1 });
          onProgressCb?.(1, pct, `已採摘 ${pickedCount} / ${totalRipe} 顆成熟紅果`);
          if (pct >= 100) window.GukengSensors.sfxComplete();
        } else {
          onProgressCb?.(1, null, '這顆果實尚未成熟（綠色），請點選飽滿的紅色咖啡櫻桃！');
        }
      }
      return;
    }

    isDragging = true;
    lastAngle = getPointerAngle(event);
    lastPointer = { x: event.clientX, y: event.clientY };
  }

  function onPointerMove(event) {
    if (!isDragging) return;

    if (currentStage === 2 || currentStage === 3) {
      const angle = getPointerAngle(event);
      let delta = angle - lastAngle;
      if (delta > Math.PI) delta -= Math.PI * 2;
      if (delta < -Math.PI) delta += Math.PI * 2;
      lastAngle = angle;

      if (Math.abs(delta) > 0.015) {
        if (currentStage === 2) advanceRoaster(Math.abs(delta));
        else advanceGrinder(delta);
      }
    } else if (currentStage === 4) {
      const dx = event.clientX - lastPointer.x;
      const dy = event.clientY - lastPointer.y;
      lastPointer = { x: event.clientX, y: event.clientY };
      // Dragging left or down tilts the kettle more; horizontal movement swirls stream
      currentTilt = Math.max(0, Math.min(82, currentTilt - dx * 0.25 + dy * 0.3));
      pourSwirlX = Math.max(-0.22, Math.min(0.22, pourSwirlX + dx * 0.004));
      window.GukengSensors.emit({ tiltDeg: Math.round(currentTilt), source: 'DRAG_KETTLE' });
    }
  }

  function onPointerUp() {
    isDragging = false;
  }

  function advanceRoaster(radDelta) {
    if (!roasterDrum) return;
    roasterDrum.rotation.x += radDelta * 1.4;
    roastProgress = Math.min(100, roastProgress + radDelta * 4.2);
    if (Math.random() < 0.22) window.GukengSensors.sfxCrack();
    window.GukengSensors.emit({ gesture: 'CRANK_DRAG', gyroSpeed: Math.round(radDelta * 120), stage: 2 });

    const t = roastProgress / 100;
    const c = new THREE.Color().setHSL(0.075 + (1 - t) * 0.14, 0.48 + t * 0.16, 0.6 - t * 0.42);
    roastBeans.forEach((b) => b.material.color.copy(c));

    const pct = Math.round(roastProgress);
    const label = pct < 40 ? '脫水期（淺黃）' : pct < 80 ? '梅納反應（金黃）' : '第一爆完成（中深焙）';
    onProgressCb?.(2, pct, `手轉烘焙進度 ${pct}% · ${label}`);
    if (pct >= 100 && roastProgress < 100.5) {
      roastProgress = 101;
      window.GukengSensors.sfxComplete();
    }
  }

  function advanceGrinder(radDelta) {
    if (!grinderHandle) return;
    grinderHandle.rotation.y -= radDelta * 1.5;
    grindProgress = Math.min(100, grindProgress + Math.abs(radDelta) * 5.2);
    if (groundPile) {
      const s = 0.08 + (grindProgress / 100) * 0.92;
      groundPile.scale.y = s;
      groundPile.position.y = -1.12 + s * 0.42;
    }
    if (Math.random() < 0.18) window.GukengSensors.sfxPick();
    window.GukengSensors.emit({ gesture: 'GRIND_CRANK', stage: 3 });

    const pct = Math.round(grindProgress);
    onProgressCb?.(3, pct, `手搖研磨進度 ${pct}%（持續畫圓拖曳把手）`);
    if (pct >= 100 && grindProgress < 100.5) {
      grindProgress = 101;
      window.GukengSensors.sfxComplete();
    }
  }

  function spinRoaster() { advanceRoaster(2.5); }
  function turnGrinder() { advanceGrinder(2.2); }
  function setTilt(deg) { currentTilt = deg; }

  function animate() {
    requestAnimationFrame(animate);
    const t = performance.now() * 0.001;

    if (currentStage === 1) {
      cherries.forEach((c, idx) => {
        if (!c.userData.picked && c.userData.ripe) {
          c.scale.set(0.95 + Math.sin(t * 3 + idx) * 0.05, 1.08 + Math.sin(t * 3 + idx) * 0.05, 0.95 + Math.sin(t * 3 + idx) * 0.05);
        }
      });
    } else if (currentStage === 2 && roastFlame) {
      roastFlame.material.opacity = 0.35 + Math.sin(t * 9) * 0.12;
    } else if (currentStage === 4 && kettleGroup) {
      const targetRad = (currentTilt * Math.PI) / 180;
      kettleGroup.rotation.z += (targetRad - kettleGroup.rotation.z) * 0.16;

      const isPouring = currentTilt >= 28 && currentTilt <= 78 && pourProgress < 100;
      if (waterStream) {
        waterStream.visible = isPouring;
        waterStream.position.x = -0.75 + (isDragging ? pourSwirlX : Math.sin(t * 4) * 0.16);
      }
      if (isPouring) {
        pourProgress = Math.min(100, pourProgress + 0.45);
        if (coffeeLiquid) {
          const s = 0.04 + (pourProgress / 100) * 0.96;
          coffeeLiquid.scale.y = s;
          coffeeLiquid.position.y = -1.12 + s * 0.45;
        }
        if (bloomFoam) {
          bloomFoam.scale.setScalar(1 + Math.sin(t * 5) * 0.04);
        }
        if (Math.random() < 0.08) window.GukengSensors.sfxPour();
        onProgressCb?.(4, Math.round(pourProgress), `手沖萃取中（傾角 ${Math.round(currentTilt)}°）· ${Math.round(pourProgress)}%`);
        if (pourProgress >= 100) window.GukengSensors.sfxComplete();
      }
      steamParticles.forEach((p, idx) => {
        p.visible = pourProgress > 10;
        if (p.visible) {
          p.position.y += 0.012;
          if (p.position.y > 2.3) p.position.y = 0.6;
          p.position.x = -0.75 + Math.sin(t * 2 + idx) * 0.22;
        }
      });
    }

    renderer.render(scene, camera);
  }

  return { init, loadStage, spinRoaster, turnGrinder, setTilt };
})();
