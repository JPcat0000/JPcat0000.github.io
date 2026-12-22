/**
 * Three.js / WebGL 3D Interactive Scenes for 古坑咖啡物語 (Stages 1 to 4).
 */
window.Gukeng3D = (function () {
  let scene, camera, renderer, container;
  let currentStage = 1;
  let stageGroup = null;
  let animId = null;
  let raycaster, mouse;

  // Stage-specific references
  let cherries = [];
  let roasterDrum = null;
  let roastBeans = [];
  let roastProgress = 0;
  let grinderHandle = null;
  let grindProgress = 0;
  let kettleGroup = null;
  let waterStream = null;
  let coffeeLiquid = null;
  let steamParticles = [];
  let pourProgress = 0;
  let currentTilt = 0;

  let onProgressCb = null;

  function init(el, onProgress) {
    container = el;
    onProgressCb = onProgress;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xF6EFE6);

    const w = container.clientWidth || 720;
    const h = container.clientHeight || 440;
    camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
    camera.position.set(0, 2.2, 6.2);
    camera.lookAt(0, 0.4, 0);

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Warm studio lighting
    scene.add(new THREE.AmbientLight(0xFFF5E6, 0.78));
    const dirLight = new THREE.DirectionalLight(0xFFF2DC, 1.05);
    dirLight.position.set(4, 7, 5);
    dirLight.castShadow = true;
    scene.add(dirLight);

    const fillLight = new THREE.DirectionalLight(0xD8E8DC, 0.4);
    fillLight.position.set(-5, 3, -3);
    scene.add(fillLight);

    // Warm wooden table surface
    const table = new THREE.Mesh(
      new THREE.CylinderGeometry(5.5, 5.5, 0.3, 48),
      new THREE.MeshStandardMaterial({ color: 0xDFCBB5, roughness: 0.8 })
    );
    table.position.y = -1.35;
    table.receiveShadow = true;
    scene.add(table);

    raycaster = new THREE.Raycaster();
    mouse = new THREE.Vector2();

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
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
    if (stageGroup) {
      scene.remove(stageGroup);
    }
    stageGroup = new THREE.Group();
    scene.add(stageGroup);
    cherries = [];
    roastBeans = [];
    steamParticles = [];
    roasterDrum = null;
    grinderHandle = null;
    kettleGroup = null;
    waterStream = null;
    coffeeLiquid = null;
  }

  function loadStage(num) {
    currentStage = num;
    clearStage();

    if (num === 1) buildStage1Harvest();
    else if (num === 2) buildStage2Roast();
    else if (num === 3) buildStage3Grind();
    else if (num === 4) buildStage4PourOver();
  }

  /* STAGE 1: Coffee Cherry Branch */
  function buildStage1Harvest() {
    camera.position.set(0, 1.4, 5.8);
    camera.lookAt(0, 0.4, 0);

    // Branch
    const branch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.18, 5.2, 16),
      new THREE.MeshStandardMaterial({ color: 0x5C3A21, roughness: 0.9 })
    );
    branch.rotation.z = Math.PI / 2.25;
    branch.position.set(0, 0.8, 0);
    stageGroup.add(branch);

    // Leaves
    const leafGeo = new THREE.SphereGeometry(0.55, 12, 10);
    leafGeo.scale(1.6, 0.16, 0.7);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x3E6B48, roughness: 0.6 });
    [[-1.8, 1.3, -0.3, 0.3], [0, 1.4, -0.4, -0.2], [1.7, 1.1, -0.2, 0.4], [-0.9, 0.6, -0.5, -0.5], [1.1, 0.4, -0.4, 0.5]].forEach(([x, y, z, rz]) => {
      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.position.set(x, y, z);
      leaf.rotation.z = rz;
      stageGroup.add(leaf);
    });

    // 6 Ripe Red Cherries + 3 Unripe Green Cherries
    const coords = [
      [-1.7, 0.75, 0.35, true], [-1.1, 0.35, 0.45, true], [-0.35, 0.85, 0.4, false],
      [0.15, 0.35, 0.5, true], [0.85, 0.75, 0.35, true], [1.45, 0.25, 0.45, true],
      [1.85, 0.7, 0.3, false], [-0.6, 0.1, 0.3, false], [0.55, 0.05, 0.4, true],
    ];
    coords.forEach(([x, y, z, ripe]) => {
      const mat = new THREE.MeshStandardMaterial({
        color: ripe ? 0xC83E37 : 0x7BA05B,
        roughness: 0.25,
        metalness: 0.08,
      });
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 20), mat);
      mesh.position.set(x, y, z);
      mesh.userData = { ripe, picked: false };
      stageGroup.add(mesh);
      cherries.push(mesh);
    });
  }

  /* STAGE 2: 3D Stainless Drum Roaster */
  function buildStage2Roast() {
    camera.position.set(0, 1.8, 6.2);
    camera.lookAt(0, 0.3, 0);
    roastProgress = 0;

    // Stand
    const standMat = new THREE.MeshStandardMaterial({ color: 0x3A251B, roughness: 0.6, metalness: 0.3 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.24, 1.8), standMat);
    base.position.y = -1.05;
    stageGroup.add(base);

    [-1.4, 1.4].forEach((x) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.7, 0.28), standMat);
      leg.position.set(x, -0.15, 0);
      stageGroup.add(leg);
    });

    // Rotating Drum Group
    roasterDrum = new THREE.Group();
    roasterDrum.position.set(0, 0.55, 0);
    stageGroup.add(roasterDrum);

    const drumMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.95, 2.4, 32, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xC8C4BE, metalness: 0.65, roughness: 0.28, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    drumMesh.rotation.z = Math.PI / 2;
    roasterDrum.add(drumMesh);

    // End caps
    const capMat = new THREE.MeshStandardMaterial({ color: 0x8C7B6E, metalness: 0.7, roughness: 0.3 });
    [-1.2, 1.2].forEach((x) => {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 0.96, 0.08, 32), capMat);
      cap.rotation.z = Math.PI / 2;
      cap.position.x = x;
      roasterDrum.add(cap);
    });

    // Crank handle
    const crankArm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 0.1), capMat);
    crankArm.position.set(1.5, 0.35, 0);
    roasterDrum.add(crankArm);
    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 0.45, 16),
      new THREE.MeshStandardMaterial({ color: 0x8B4A24, roughness: 0.7 })
    );
    grip.rotation.z = Math.PI / 2;
    grip.position.set(1.75, 0.7, 0);
    roasterDrum.add(grip);

    // Coffee beans inside drum
    const beanGeo = new THREE.SphereGeometry(0.13, 10, 10);
    beanGeo.scale(1.3, 0.8, 0.9);
    for (let i = 0; i < 28; i++) {
      const bMat = new THREE.MeshStandardMaterial({ color: 0xB8C79B, roughness: 0.6 });
      const bean = new THREE.Mesh(beanGeo, bMat);
      bean.position.set((Math.random() - 0.5) * 1.9, (Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9);
      roasterDrum.add(bean);
      roastBeans.push(bean);
    }
  }

  /* STAGE 3: Hand Grinder */
  function buildStage3Grind() {
    camera.position.set(0, 2.0, 5.8);
    camera.lookAt(0, 0.2, 0);
    grindProgress = 0;

    // Wooden Grinder Body
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.85, 1.8, 24),
      new THREE.MeshStandardMaterial({ color: 0x8B5A2B, roughness: 0.65 })
    );
    body.position.y = -0.3;
    stageGroup.add(body);

    // Metal Hopper
    const hopper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.82, 0.55, 0.55, 24),
      new THREE.MeshStandardMaterial({ color: 0xC0B9B0, metalness: 0.7, roughness: 0.25 })
    );
    hopper.position.y = 0.85;
    stageGroup.add(hopper);

    // Rotating Handle Group
    grinderHandle = new THREE.Group();
    grinderHandle.position.y = 1.2;
    stageGroup.add(grinderHandle);

    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.08, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x4A382E, metalness: 0.6, roughness: 0.3 })
    );
    arm.position.x = 0.65;
    grinderHandle.add(arm);

    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0x5C3A21, roughness: 0.5 })
    );
    knob.position.set(1.3, 0.2, 0);
    grinderHandle.add(knob);
  }

  /* STAGE 4: 3D Pour-Over Kettle + Dripper + Water Stream */
  function buildStage4PourOver() {
    camera.position.set(0, 2.0, 6.2);
    camera.lookAt(0, 0.4, 0);
    pourProgress = 0;

    // Glass Server
    const server = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.9, 1.15, 28),
      new THREE.MeshStandardMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.35, roughness: 0.1, metalness: 0.1 })
    );
    server.position.set(-0.7, -0.62, 0);
    stageGroup.add(server);

    // Coffee liquid rising inside server
    coffeeLiquid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.82, 0.9, 24),
      new THREE.MeshStandardMaterial({ color: 0x3B1E0E, roughness: 0.2 })
    );
    coffeeLiquid.position.set(-0.7, -1.1, 0);
    coffeeLiquid.scale.y = 0.05;
    stageGroup.add(coffeeLiquid);

    // V60 Dripper Cone
    const dripper = new THREE.Mesh(
      new THREE.ConeGeometry(0.75, 0.9, 24, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xD46B34, roughness: 0.4, side: THREE.DoubleSide })
    );
    dripper.rotation.x = Math.PI;
    dripper.position.set(-0.7, 0.35, 0);
    stageGroup.add(dripper);

    // Gooseneck Kettle Group
    kettleGroup = new THREE.Group();
    kettleGroup.position.set(1.35, 1.35, 0);
    stageGroup.add(kettleGroup);

    const kBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.72, 1.25, 28),
      new THREE.MeshStandardMaterial({ color: 0xD2C6B8, metalness: 0.75, roughness: 0.22 })
    );
    kettleGroup.add(kBody);

    const kSpout = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.1, 1.15, 14),
      new THREE.MeshStandardMaterial({ color: 0xD2C6B8, metalness: 0.75, roughness: 0.22 })
    );
    kSpout.rotation.z = Math.PI / 3.2;
    kSpout.position.set(-0.85, 0.15, 0);
    kettleGroup.add(kSpout);

    const kHandle = new THREE.Mesh(
      new THREE.TorusGeometry(0.38, 0.07, 10, 20, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x4E2E1A, roughness: 0.7 })
    );
    kHandle.rotation.z = -Math.PI / 2;
    kHandle.position.set(0.62, 0.05, 0);
    kettleGroup.add(kHandle);

    // Water Stream
    waterStream = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.05, 1.45, 12),
      new THREE.MeshStandardMaterial({ color: 0xA8D8EA, transparent: true, opacity: 0.78, roughness: 0.1 })
    );
    waterStream.position.set(-0.7, 0.95, 0);
    waterStream.visible = false;
    stageGroup.add(waterStream);

    // Steam particles
    const steamGeo = new THREE.SphereGeometry(0.12, 8, 8);
    const steamMat = new THREE.MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.35 });
    for (let i = 0; i < 10; i++) {
      const p = new THREE.Mesh(steamGeo, steamMat);
      p.position.set(-0.7 + (Math.random() - 0.5) * 0.4, 0.6 + Math.random() * 1.2, (Math.random() - 0.5) * 0.3);
      p.visible = false;
      stageGroup.add(p);
      steamParticles.push(p);
    }
  }

  function onPointerDown(event) {
    if (currentStage !== 1) return;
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
        onProgressCb?.(1, null, '這顆果實尚未成熟（綠色），請選擇飽滿的紅色咖啡櫻桃！');
      }
    }
  }

  function spinRoaster() {
    if (currentStage !== 2 || !roasterDrum) return;
    roastProgress = Math.min(100, roastProgress + 12);
    roasterDrum.rotation.x += 0.9;
    window.GukengSensors.sfxCrack();
    window.GukengSensors.emit({ gesture: 'FIST_CIRCLE', gyroSpeed: 48, stage: 2 });

    // Transition bean color: green -> golden -> medium brown -> dark roast
    const t = roastProgress / 100;
    const c = new THREE.Color().setHSL(0.08 + (1 - t) * 0.14, 0.45 + t * 0.15, 0.62 - t * 0.42);
    roastBeans.forEach((b) => b.material.color.copy(c));

    const label = roastProgress < 40 ? '脫水期（淺黃）' : roastProgress < 80 ? '梅納反應（金黃）' : '第一爆完成（中深焙）';
    onProgressCb?.(2, roastProgress, `烘焙進度 ${roastProgress}% · ${label}`);
    if (roastProgress >= 100) window.GukengSensors.sfxComplete();
  }

  function turnGrinder() {
    if (currentStage !== 3 || !grinderHandle) return;
    grindProgress = Math.min(100, grindProgress + 15);
    grinderHandle.rotation.y += Math.PI / 2;
    window.GukengSensors.sfxPick();
    window.GukengSensors.emit({ gesture: 'GRIND_TURN', stage: 3 });
    onProgressCb?.(3, grindProgress, `研磨進度 ${grindProgress}%`);
    if (grindProgress >= 100) window.GukengSensors.sfxComplete();
  }

  function setTilt(deg) {
    currentTilt = deg;
  }

  function animate() {
    animId = requestAnimationFrame(animate);
    const t = performance.now() * 0.001;

    if (currentStage === 1) {
      cherries.forEach((c, idx) => {
        if (!c.userData.picked && c.userData.ripe) {
          c.scale.setScalar(1 + Math.sin(t * 3 + idx) * 0.06);
        }
      });
    } else if (currentStage === 2 && roasterDrum) {
      roasterDrum.rotation.x += 0.006;
    } else if (currentStage === 4 && kettleGroup) {
      // Smoothly tilt kettle
      const targetRad = (currentTilt * Math.PI) / 180;
      kettleGroup.rotation.z += (targetRad - kettleGroup.rotation.z) * 0.15;

      const isPouring = currentTilt >= 28 && currentTilt <= 78 && pourProgress < 100;
      if (waterStream) {
        waterStream.visible = isPouring;
        waterStream.position.x = -0.7 + Math.sin(t * 4) * 0.18;
      }
      if (isPouring) {
        pourProgress = Math.min(100, pourProgress + 0.45);
        if (coffeeLiquid) {
          const s = 0.05 + (pourProgress / 100) * 0.95;
          coffeeLiquid.scale.y = s;
          coffeeLiquid.position.y = -1.12 + s * 0.45;
        }
        if (Math.random() < 0.08) window.GukengSensors.sfxPour();
        onProgressCb?.(4, Math.round(pourProgress), `手沖萃取中（傾角 ${Math.round(currentTilt)}°）· ${Math.round(pourProgress)}%`);
        if (pourProgress >= 100) window.GukengSensors.sfxComplete();
      }
      steamParticles.forEach((p, idx) => {
        p.visible = pourProgress > 10;
        if (p.visible) {
          p.position.y += 0.012;
          if (p.position.y > 2.2) p.position.y = 0.55;
          p.position.x = -0.7 + Math.sin(t * 2 + idx) * 0.22;
        }
      });
    }

    renderer.render(scene, camera);
  }

  return { init, loadStage, spinRoaster, turnGrinder, setTilt };
})();
