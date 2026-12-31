// ============================================
// Bloom Camz — 3D hero digicam + falling snow
// Uses globals from script.js: SETTINGS, IS_WINTER, prefersReducedMotion,
// getLiveProducts. If WebGL or the CDN fails, the hero photo stays visible.
// ============================================

/* ---- Falling snow (hero + coming soon), only while on screen ---- */
if (IS_WINTER && !prefersReducedMotion) {
  document.querySelectorAll('[data-snow]').forEach((canvas) => {
    const ctx = canvas.getContext('2d');
    let width = 0;
    let height = 0;
    let flakes = [];
    let frame = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      flakes = Array.from({ length: Math.min(130, Math.round((width * height) / 9000)) }, () => {
        const depth = Math.random();
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          r: 0.8 + depth * 2.6,
          speed: 0.25 + depth * 0.8,
          phase: Math.random() * 6.28,
          alpha: 0.3 + depth * 0.5
        };
      });
    };

    const draw = (time) => {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = '#fff';
      flakes.forEach((f) => {
        f.y += f.speed;
        f.x += Math.sin(time / 1600 + f.phase) * 0.35 * f.speed;
        if (f.y > height + 5) { f.y = -5; f.x = Math.random() * width; }
        ctx.globalAlpha = f.alpha;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, 6.2832);
        ctx.fill();
      });
      frame = requestAnimationFrame(draw);
    };

    new ResizeObserver(resize).observe(canvas);
    new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) frame = requestAnimationFrame(draw);
    }).observe(canvas);
  });
}

/* ---- 3D digicam ---- */
(async function initHeroCamera() {
  const stage = document.getElementById('heroStage');
  const canvas = document.getElementById('heroCanvas');
  const controls = document.getElementById('heroControls');
  const turnBtn = document.getElementById('heroTurn');
  if (!stage || !canvas) return;

  let THREE;
  let renderer;
  try {
    THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.min.js');
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch (error) {
    return; // photo fallback
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  const view = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  view.position.set(0, IS_WINTER ? 0.35 : 0.2, 8.6);
  view.lookAt(0, IS_WINTER ? -0.24 : 0, 0);

  /* Studio reflections: a dark room with a few softboxes */
  const room = new THREE.Scene();
  room.background = new THREE.Color(0x59686e);
  const softbox = (color, power, w, h, x, y, z) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide })
    );
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  softbox(0xffffff, 7, 6, 3, 0, 6, 2);
  softbox(0xe8f6ff, 4, 2, 6, -6, 1, 3);
  softbox(0xffc9cd, 4, 2, 6, 6, 1, 2);
  softbox(0xffffff, 3, 5, 3, 0, 2, -6);
  softbox(0xfff6ec, 2.6, 7, 5, -1, 1.5, 7);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(room, 0.03).texture;

  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(-2, 3, 7);
  scene.add(key);

  const metal = (color, roughness = 0.32, metalness = 0.9) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const add = (parent, geometry, material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  function slab(w, h, d, radius, bevel) {
    const x = w / 2 - bevel;
    const y = h / 2 - bevel;
    const s = new THREE.Shape();
    s.moveTo(-x + radius, -y);
    s.lineTo(x - radius, -y); s.quadraticCurveTo(x, -y, x, -y + radius);
    s.lineTo(x, y - radius); s.quadraticCurveTo(x, y, x - radius, y);
    s.lineTo(-x + radius, y); s.quadraticCurveTo(-x, y, -x, y - radius);
    s.lineTo(-x, -y + radius); s.quadraticCurveTo(-x, -y, -x + radius, -y);
    const geometry = new THREE.ExtrudeGeometry(s, {
      depth: d - bevel * 2, bevelEnabled: true, bevelThickness: bevel,
      bevelSize: bevel, bevelSegments: 5, curveSegments: 10
    });
    geometry.center();
    return geometry;
  }

  function painted(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d'), w, h);
    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
  }
  const decal = (parent, texture, w, h, x, y, z) => add(
    parent, new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ map: texture, transparent: true, roughness: 0.5 }), x, y, z
  );

  try { await Promise.all([document.fonts.load('80px Parisienne'), document.fonts.load('700 40px Quicksand')]); }
  catch { /* system fonts are fine */ }

  /* ---- Camera body ---- */
  const world = new THREE.Group();
  scene.add(world);
  const cam = new THREE.Group();
  world.add(cam);

  const silver = metal(0xd9d2c4, 0.34);
  const chrome = metal(0xf2f2f0, 0.14, 1);
  const black = metal(0x14171a, 0.4, 0.4);
  add(cam, slab(2, 1.22, 0.44, 0.14, 0.06), silver);

  // Lens barrel: turned on the Y axis, then faced forward
  const lens = new THREE.Group();
  lens.position.set(0.4, -0.06, 0.2);
  lens.rotation.x = Math.PI / 2;
  cam.add(lens);
  const turned = (points, material) => add(
    lens, new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 64), material
  );
  turned([[0.5, 0], [0.5, 0.05], [0.47, 0.08], [0.41, 0.08], [0.4, 0.05]], chrome);
  turned([[0.4, 0.04], [0.4, 0.17], [0.38, 0.19], [0.32, 0.19], [0.31, 0.14]], silver);
  turned([[0.31, 0.1], [0.31, 0.24], [0.29, 0.26], [0.23, 0.26], [0.15, 0.16], [0, 0.16]], black);
  turned([[0.235, 0.262], [0.225, 0.268], [0.215, 0.262]], chrome);
  const glass = add(
    lens, new THREE.SphereGeometry(0.3, 40, 20, 0, 6.2832, 0, 0.55),
    new THREE.MeshPhysicalMaterial({
      color: 0x0c1b2c, roughness: 0.04, metalness: 0.2, clearcoat: 1,
      iridescence: 1, iridescenceIOR: 1.8, envMapIntensity: 1.6
    }), 0, -0.05, 0
  );
  glass.material.side = THREE.DoubleSide;

  // Flash, viewfinder, shutter, zoom
  add(cam, slab(0.38, 0.17, 0.05, 0.03, 0.015), chrome, -0.24, 0.42, 0.215);
  const bulb = add(cam, slab(0.31, 0.11, 0.04, 0.02, 0.01), new THREE.MeshStandardMaterial({
    color: 0xf4f7f7, roughness: 0.25, emissive: 0xffffff, emissiveIntensity: 0.12
  }), -0.24, 0.42, 0.235);
  add(cam, new THREE.CylinderGeometry(0.15, 0.16, 0.07, 40), chrome, -0.5, 0.63, 0);
  add(cam, new THREE.CylinderGeometry(0.09, 0.09, 0.06, 32), silver, -0.5, 0.68, 0);
  add(cam, slab(0.22, 0.05, 0.1, 0.02, 0.01), black, -0.05, 0.615, 0);

  decal(cam, painted(512, 128, (c, w, h) => {
    c.fillStyle = '#4d1c28';
    c.font = '92px Parisienne, cursive';
    c.textBaseline = 'middle';
    c.fillText('Bloom Camz', 12, h / 2);
  }), 0.6, 0.15, -0.6, 0.18, 0.2225);

  // Little stickers, like the ones on the real cameras
  const sticker = (draw) => painted(128, 128, (c) => {
    c.translate(64, 64);
    c.lineWidth = 12;
    c.lineJoin = 'round';
    c.strokeStyle = '#fff';
    draw(c);
    c.stroke();
    c.fill();
  });
  const flower = (color) => sticker((c) => {
    c.beginPath();
    for (let a = 0; a <= 6.3; a += 0.05) {
      const r = 36 + 14 * Math.cos(5 * a);
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
    c.fillStyle = color;
  });
  const heart = sticker((c) => {
    c.beginPath();
    c.moveTo(0, 42);
    c.bezierCurveTo(-70, -6, -36, -58, 0, -22);
    c.bezierCurveTo(36, -58, 70, -6, 0, 42);
    c.fillStyle = '#c8506a';
  });
  decal(cam, flower('#eeb0b8'), 0.24, 0.24, -0.76, -0.12, 0.2225).rotation.z = 0.3;
  decal(cam, heart, 0.19, 0.19, -0.42, -0.36, 0.2225).rotation.z = -0.25;
  decal(cam, flower('#8fbcc6'), 0.17, 0.17, -0.34, 0.06, 0.2225);
  decal(cam, heart, 0.13, 0.13, 0.87, 0.44, 0.2225).rotation.z = 0.35;

  // Back: LCD and buttons
  const lcdCanvas = document.createElement('canvas');
  lcdCanvas.width = 640;
  lcdCanvas.height = 480;
  const lcdTexture = new THREE.CanvasTexture(lcdCanvas);
  lcdTexture.colorSpace = THREE.SRGBColorSpace;
  lcdTexture.anisotropy = 8;
  add(cam, slab(1.24, 0.95, 0.03, 0.05, 0.012), black, 0.26, -0.02, -0.222);
  const lcd = add(
    cam, new THREE.PlaneGeometry(1.12, 0.84),
    new THREE.MeshBasicMaterial({ map: lcdTexture, toneMapped: false }), 0.26, -0.02, -0.24
  );
  lcd.rotation.y = Math.PI;
  [[-0.66, 0.36, 0.07], [-0.66, -0.42, 0.07]].forEach(([x, y, r]) => {
    add(cam, new THREE.CylinderGeometry(r, r, 0.04, 28), chrome, x, y, -0.225).rotation.x = Math.PI / 2;
  });
  add(cam, new THREE.TorusGeometry(0.13, 0.045, 14, 40), chrome, -0.66, -0.03, -0.22);
  add(cam, new THREE.CylinderGeometry(0.06, 0.06, 0.05, 28), silver, -0.66, -0.03, -0.225).rotation.x = Math.PI / 2;

  /* ---- Beaded charm, swings as the camera turns ---- */
  const charm = new THREE.Group();
  charm.position.set(-1.06, 0.36, 0.12);
  cam.add(charm);
  add(cam, new THREE.TorusGeometry(0.045, 0.014, 10, 24), chrome, -1.02, 0.38, 0.1);
  add(charm, new THREE.CylinderGeometry(0.009, 0.009, 0.85, 8), black, 0, -0.42, 0);
  const beadColors = [0xf6d9dc, 0xffffff, 0xe59aa6, 0xf6d9dc, 0x9cc4cc, 0xffffff, 0xd97b8c];
  beadColors.forEach((color, i) => {
    add(charm, new THREE.SphereGeometry(i % 3 === 2 ? 0.062 : 0.046, 20, 14),
      new THREE.MeshPhysicalMaterial({ color, roughness: 0.15, clearcoat: 1 }), 0, -0.26 - i * 0.092, 0);
  });
  [-1, 1].forEach((side) => {
    const loop = add(charm, new THREE.TorusGeometry(0.06, 0.013, 10, 28), chrome, side * 0.062, -0.93, 0);
    loop.scale.y = 0.68;
    loop.rotation.z = side * 0.35;
    const tail = add(charm, new THREE.CylinderGeometry(0.012, 0.012, 0.13, 8), chrome, side * 0.035, -1, 0);
    tail.rotation.z = side * 0.45;
  });

  /* ---- Snow globe ---- */
  let globeSnow = null;
  const RADIUS = 1.72;
  if (IS_WINTER) {
    cam.position.y = 0.14;
    cam.rotation.z = 0.05;

    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf3f8fb, roughness: 0.95 });
    const inner = RADIUS - 0.05;
    const mound = [];
    for (let y = -inner * 0.98; y < -0.78; y += 0.06) mound.push(new THREE.Vector2(Math.sqrt(inner * inner - y * y), y));
    const edge = mound[mound.length - 1];
    for (let i = 1; i <= 14; i += 1) {
      const t = i / 14;
      mound.push(new THREE.Vector2(edge.x * (1 - t), edge.y + 0.3 * Math.sin((t * Math.PI) / 2)));
    }
    add(world, new THREE.LatheGeometry(mound, 72), snowMat).material.side = THREE.DoubleSide;

    const pine = new THREE.MeshStandardMaterial({ color: 0x2f6a66, roughness: 0.85 });
    [[-1.02, -0.72, 0.8], [1.08, -0.62, 1], [0.72, -1.05, 0.7]].forEach(([x, z, size]) => {
      const tree = new THREE.Group();
      tree.position.set(x, -0.72, z);
      tree.scale.setScalar(size);
      [0, 1, 2].forEach((i) => {
        const r = 0.32 - i * 0.075;
        add(tree, new THREE.ConeGeometry(r, 0.4, 20), pine, 0, 0.2 + i * 0.23, 0);
        add(tree, new THREE.ConeGeometry(r * 0.56, 0.23, 20), snowMat, 0, 0.292 + i * 0.23, 0);
      });
      world.add(tree);
    });

    const lacquer = new THREE.MeshPhysicalMaterial({ color: 0x6e2a3a, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.15 });
    const base = [[0, -1.24], [1.2, -1.24], [1.3, -1.26], [1.32, -1.34], [1.27, -1.42], [1.3, -1.52], [1.42, -1.82], [1.46, -1.88], [1.46, -1.98], [1.42, -2.03], [0, -2.03]];
    const baseMesh = add(world, new THREE.LatheGeometry(base.map(([r, y]) => new THREE.Vector2(r, y)).reverse(), 80), lacquer);
    baseMesh.material.side = THREE.DoubleSide;
    add(world, new THREE.TorusGeometry(1.29, 0.03, 12, 90), metal(0xe3b98f, 0.25), 0, -1.42, 0).rotation.x = Math.PI / 2;

    const label = painted(1024, 160, (c, w, h) => {
      c.fillStyle = '#f7d9d2';
      c.font = '118px Parisienne, cursive';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('Bloom Camz', w / 2, h / 2);
    });
    // Curved band that follows the base, front and back
    [0, Math.PI].forEach((turn) => {
      const band = new THREE.CylinderGeometry(1.315, 1.425, 0.29, 48, 1, true, -0.6, 1.2);
      add(world, band, new THREE.MeshBasicMaterial({ map: label, transparent: true }), 0, -1.67, 0).rotation.y = turn;
    });

    // Snow inside the globe
    const count = 260;
    const positions = new Float32Array(count * 3);
    const velocity = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const r = 1.55 * Math.cbrt(Math.random());
      const a = Math.random() * 6.2832;
      const u = Math.random() * 2 - 1;
      positions[i * 3] = r * Math.sqrt(1 - u * u) * Math.cos(a);
      positions[i * 3 + 1] = Math.max(-0.6, r * u);
      positions[i * 3 + 2] = r * Math.sqrt(1 - u * u) * Math.sin(a);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const dot = painted(32, 32, (c) => {
      const g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
      g.addColorStop(0.45, '#fff');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 32, 32);
    });
    const points = new THREE.Points(geometry, new THREE.PointsMaterial({
      size: 0.05, map: dot, transparent: true, depthWrite: false
    }));
    points.renderOrder = 1;
    scene.add(points);
    globeSnow = { positions, velocity, geometry, count };

    // Glass: clear in the middle, bright at the rim, two window reflections
    const globeGlass = new THREE.Mesh(
      new THREE.SphereGeometry(RADIUS, 72, 48),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader: `
          varying vec3 vN; varying vec3 vV;
          void main(){
            vec4 p = modelViewMatrix * vec4(position, 1.0);
            vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz);
            gl_Position = projectionMatrix * p;
          }`,
        fragmentShader: `
          varying vec3 vN; varying vec3 vV;
          void main(){
            vec3 n = normalize(vN);
            float rim = pow(1.0 - max(dot(n, normalize(vV)), 0.0), 2.6);
            float w1 = smoothstep(0.955, 0.985, dot(n, normalize(vec3(-0.62, 0.62, 0.48))));
            float w2 = smoothstep(0.985, 0.995, dot(n, normalize(vec3(0.66, -0.2, 0.72))));
            float a = clamp(0.04 + rim * 0.75 + w1 * 0.42 + w2 * 0.25, 0.0, 0.95);
            gl_FragColor = vec4(mix(vec3(0.72, 0.88, 0.94), vec3(1.0), clamp(rim + w1, 0.0, 1.0)), a);
          }`
      })
    );
    globeGlass.renderOrder = 2;
    scene.add(globeGlass);
  } else {
    cam.scale.setScalar(1.55);
  }

  /* ---- LCD slideshow of real cameras in stock ---- */
  const inStock = getLiveProducts().filter((p) => (p.status || '').toLowerCase() !== 'sold');
  const slides = inStock.map((p) => ({ src: p.cardImage || p.images[0], name: p.name }));
  let slide = -1;

  function drawLcd(image, name) {
    const c = lcdCanvas.getContext('2d');
    c.fillStyle = '#24505d';
    c.fillRect(0, 0, 640, 480);
    if (image) {
      // Posters are 4:5 with the camera in the middle: crop in on it
      const sw = image.naturalWidth * 0.52;
      const sh = sw * 0.75;
      c.drawImage(image, (image.naturalWidth - sw) / 2, image.naturalHeight * 0.51 - sh / 2, sw, sh, 0, 0, 640, 480);
    }
    c.fillStyle = 'rgba(15,37,48,.78)';
    c.fillRect(0, 400, 640, 80);
    c.fillStyle = '#fff';
    c.textBaseline = 'middle';
    c.font = '700 34px Quicksand, sans-serif';
    c.fillText(name, 26, 441, 588);
    lcdTexture.needsUpdate = true;
  }

  function nextSlide() {
    if (!slides.length) return;
    slide = (slide + 1) % slides.length;
    const { src, name } = slides[slide];
    if (window.location.protocol === 'file:') { drawLcd(null, name); return; } // images are blocked on file://
    const image = new Image();
    image.onload = () => { drawLcd(image, name); if (prefersReducedMotion) render(); };
    image.onerror = () => drawLcd(null, name);
    image.src = src;
  }
  drawLcd(null, 'Bloom Camz');
  nextSlide();

  /* ---- Interaction ---- */
  let yaw = -0.35;
  let yawSpeed = 0;
  let restYaw = 0;
  let pitch = 0;
  let pitchTarget = 0;
  let swing = 0;
  let swingSpeed = 0;
  let flash = 0;
  let stir = 0;
  let dragging = false;
  let dragDistance = 0;
  let lastX = 0;
  let lastSlideAt = 0;

  const showingBack = () => Math.abs(Math.round(restYaw / Math.PI)) % 2 === 1;
  const updateTurnLabel = () => {
    turnBtn.querySelector('span').textContent = showingBack() ? 'See the front' : 'See the screen';
  };

  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    dragDistance = 0;
    lastX = e.clientX;
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('is-grabbed');
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const delta = (e.clientX - lastX) * 0.011;
    lastX = e.clientX;
    dragDistance += Math.abs(delta);
    yaw += delta;
    yawSpeed = delta;
    stir = Math.min(1, stir + Math.abs(delta) * 0.6);
    if (prefersReducedMotion) render();
  });
  const release = (e) => {
    if (!dragging) return;
    dragging = false;
    canvas.classList.remove('is-grabbed');
    if (dragDistance < 0.05) {
      if (e.type === 'pointerup') { flash = 1; stir = Math.max(stir, 0.5); nextSlide(); }
    } else {
      // Settle on whichever side is closer, carrying the throw
      restYaw = Math.round((yaw + yawSpeed * 9) / Math.PI) * Math.PI;
      updateTurnLabel();
    }
    if (prefersReducedMotion) { flash = 0; yaw = restYaw; render(); }
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  turnBtn.addEventListener('click', () => {
    restYaw += Math.PI;
    stir = 0.8;
    updateTurnLabel();
    if (prefersReducedMotion) { yaw = restYaw; render(); }
  });
  if (!prefersReducedMotion && window.matchMedia('(hover: hover)').matches) {
    window.addEventListener('pointermove', (e) => {
      pitchTarget = (e.clientY / window.innerHeight - 0.5) * 0.16;
    }, { passive: true });
  }

  const flashLight = new THREE.PointLight(0xffffff, 0, 8);
  flashLight.position.set(-0.24, 0.5, 1.2);
  cam.add(flashLight);

  function stepSnow(dt, time) {
    const { positions: p, velocity: v, geometry, count } = globeSnow;
    for (let i = 0; i < count; i += 1) {
      const k = i * 3;
      const fall = -0.12 - (i % 7) * 0.02;
      v[k] += (Math.sin(time * 0.7 + i) * 0.04 - v[k]) * dt * 1.4;
      v[k + 1] += (fall - v[k + 1]) * dt * 1.4;
      v[k + 2] += (Math.cos(time * 0.6 + i * 1.7) * 0.04 - v[k + 2]) * dt * 1.4;
      if (stir > 0.02) {
        v[k] += (Math.random() - 0.5) * stir * dt * 9 + p[k + 2] * yawSpeed * 2 * dt * 9;
        v[k + 1] += Math.random() * stir * dt * 6;
        v[k + 2] += (Math.random() - 0.5) * stir * dt * 9 - p[k] * yawSpeed * 2 * dt * 9;
      }
      p[k] += v[k] * dt;
      p[k + 1] += v[k + 1] * dt;
      p[k + 2] += v[k + 2] * dt;
      const d = Math.hypot(p[k], p[k + 1], p[k + 2]);
      if (d > 1.6) { // slide along the glass
        p[k] *= 1.6 / d; p[k + 1] *= 1.6 / d; p[k + 2] *= 1.6 / d;
      }
      if (p[k + 1] < -0.6) { // landed: start again from the top
        const a = Math.random() * 6.2832;
        const r = Math.sqrt(Math.random()) * 1.1;
        p[k] = Math.cos(a) * r;
        p[k + 1] = 0.9 + Math.random() * 0.2;
        p[k + 2] = Math.sin(a) * r;
        v[k + 1] = 0;
      }
    }
    geometry.attributes.position.needsUpdate = true;
  }

  function render() {
    world.rotation.set(pitch, yaw, 0);
    charm.rotation.z = -cam.rotation.z + swing;
    flashLight.intensity = flash * 30;
    bulb.material.emissiveIntensity = 0.12 + flash * 6;
    renderer.render(scene, view);
  }

  let frame = 0;
  let previous = 0;
  function loop(now) {
    frame = requestAnimationFrame(loop);
    const dt = Math.min((now - previous) / 1000, 0.04);
    previous = now;
    const time = now / 1000;

    if (!dragging) {
      const target = restYaw + Math.sin(time * 0.55) * 0.32;
      const before = yaw;
      yaw += (target - yaw) * (1 - Math.exp(-dt * 3.2));
      yawSpeed = yaw - before;
    }
    pitch += (pitchTarget - pitch) * (1 - Math.exp(-dt * 4));
    swingSpeed += (-swing * 42 - swingSpeed * 2.4 - yawSpeed * 26) * dt;
    swing = Math.max(-0.5, Math.min(0.5, swing + swingSpeed * dt));
    flash = Math.max(0, flash - dt * 3);
    stir *= Math.exp(-dt * 1.6);
    if (globeSnow) stepSnow(dt, time);
    if (showingBack() && now - lastSlideAt > 3200) { lastSlideAt = now; nextSlide(); }
    render();
  }

  const resize = () => {
    const size = canvas.clientWidth;
    if (!size) return;
    renderer.setSize(size, size, false);
    render();
  };
  new ResizeObserver(resize).observe(canvas);
  resize();

  stage.classList.add('is-3d');
  controls.hidden = false;
  canvas.addEventListener('webglcontextlost', () => {
    cancelAnimationFrame(frame);
    stage.classList.remove('is-3d');
    controls.hidden = true;
  });

  if (!prefersReducedMotion) {
    new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) {
        previous = performance.now();
        frame = requestAnimationFrame(loop);
      }
    }).observe(canvas);
  }
})();
