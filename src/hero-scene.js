import * as THREE from "../assets/vendor/three.module.min.js";

const PARTICLE_VERT = `
  attribute float aSize;
  attribute float aSeed;
  attribute float aMix;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform vec3 uPointer;
  uniform float uPointerActive;
  uniform float uWaveTime;
  uniform float uScrollFade;
  varying float vAlpha;
  varying float vMix;
  varying float vWave;

  void main() {
    vec3 pos = position;
    float r = length(pos.xz);
    float angle = atan(pos.z, pos.x) + uTime * (0.14 / (1.0 + r * 0.25));
    float cosA = cos(angle - atan(pos.z, pos.x));
    float sinA = sin(angle - atan(pos.z, pos.x));

    // Gentle orbital drift
    float nx = pos.x * cosA - pos.z * sinA;
    float nz = pos.x * sinA + pos.z * cosA;
    pos.x = nx;
    pos.z = nz;
    pos.y += sin(uTime * 0.9 + aSeed * 12.0) * 0.14;

    // Pointer repulsion / swirl in 3D
    vec3 toPointer = pos - uPointer;
    float pDist = length(toPointer);
    float influence = uPointerActive * exp(-pDist * pDist * 0.36);
    pos += normalize(toPointer + vec3(0.0001)) * influence * 0.72;
    pos.y += influence * 0.25;

    // Radial shockwave on core pulse
    float waveFront = uWaveTime * 9.5;
    float waveDelta = abs(length(pos) - waveFront);
    float wave = (uWaveTime > 0.0 && uWaveTime < 1.8) ? exp(-waveDelta * waveDelta * 1.4) * (1.0 - uWaveTime / 1.8) : 0.0;
    pos += normalize(pos + vec3(0.0001)) * wave * 0.65;

    // Subtle scroll dispersion
    pos *= (1.0 + uScrollFade * 0.45);

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = (aSize + wave * 2.2) * uPixelRatio * (13.5 / max(2.2, -mvPos.z));

    vMix = clamp(aMix + wave * 0.45 + influence * 0.3, 0.0, 1.0);
    vWave = wave;
    vAlpha = (0.38 + 0.55 * (1.0 - clamp(r / 8.5, 0.0, 1.0))) * (1.0 - uScrollFade * 0.75);
  }
`;

const PARTICLE_FRAG = `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying float vAlpha;
  varying float vMix;
  varying float vWave;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
    float glow = exp(-d * d * 4.4) * (1.0 - smoothstep(0.75, 1.0, d));
    vec3 col = mix(uColorA, uColorB, vMix) + vec3(0.25) * vWave;
    gl_FragColor = vec4(col, glow * vAlpha);
  }
`;

export class HeroScene {
  constructor({ canvas, reducedMotion = false, onPulse }) {
    this.canvas = canvas;
    this.reducedMotion = reducedMotion;
    this.onPulse = onPulse;

    this.width = canvas.clientWidth || window.innerWidth;
    this.height = canvas.clientHeight || window.innerHeight;
    this.inView = true;
    this.disposed = false;
    this.useFallback2D = false;

    this.pointerNorm = { x: 0, y: 0 };
    this.pointerSmooth = { x: 0, y: 0 };
    this.pointerWorld = new THREE.Vector3(0, 0, 0);
    this.pointerActive = 0;
    this.pointerActiveGoal = 0;
    this.waveTime = -1;
    this.scrollFade = 0;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, this.width / Math.max(1, this.height), 0.1, 80);
    this.camera.position.set(0, 0.75, this.width < 680 ? 11.4 : 9.0);

    this.clock = new THREE.Clock();
    this.raycaster = new THREE.Raycaster();
    this.plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);

    this.buildScene();
    this.initRenderer();
    this.bindEvents();
    this.resize();
    this.animate();
  }

  buildScene() {
    // Central sculptural 3D singularity (TorusKnot + twin orbital rings)
    this.coreGroup = new THREE.Group();
    this.scene.add(this.coreGroup);

    const knotGeo = new THREE.TorusKnotGeometry(1.12, 0.3, 128, 20, 2, 3);
    const knotInnerMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#0b0816"),
      transparent: true,
      opacity: 0.92,
    });
    this.knotInner = new THREE.Mesh(knotGeo, knotInnerMat);

    const knotWireMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#b49cff"),
      wireframe: true,
      transparent: true,
      opacity: 0.28,
    });
    this.knotWire = new THREE.Mesh(knotGeo, knotWireMat);
    this.knotWire.scale.setScalar(1.015);

    const ringGeoA = new THREE.TorusGeometry(2.05, 0.012, 10, 96);
    const ringMatA = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#dcd1ff"),
      transparent: true,
      opacity: 0.36,
    });
    this.ringA = new THREE.Mesh(ringGeoA, ringMatA);
    this.ringA.rotation.set(Math.PI / 2.5, 0.32, 0);

    const ringGeoB = new THREE.TorusGeometry(2.55, 0.009, 10, 108);
    const ringMatB = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#7a5af8"),
      transparent: true,
      opacity: 0.3,
    });
    this.ringB = new THREE.Mesh(ringGeoB, ringMatB);
    this.ringB.rotation.set(-Math.PI / 3.2, -0.45, 0.2);

    this.coreGroup.add(this.knotInner, this.knotWire, this.ringA, this.ringB);

    // 3,000 interactive spiral / orbital particles
    const count = 3000;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const seeds = new Float32Array(count);
    const mixes = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const arm = i % 3;
      const t = Math.pow(Math.random(), 0.72);
      const radius = 1.65 + t * 6.8;
      const theta = arm * ((Math.PI * 2) / 3) + radius * 0.65 + (Math.random() - 0.5) * 0.9;
      const spreadY = (Math.random() - 0.5) * (0.45 + t * 1.9);

      positions[i * 3] = Math.cos(theta) * radius;
      positions[i * 3 + 1] = spreadY;
      positions[i * 3 + 2] = Math.sin(theta) * radius;
      sizes[i] = 0.9 + Math.random() * 2.1;
      seeds[i] = Math.random();
      mixes[i] = Math.min(1, t * 0.9 + Math.random() * 0.25);
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    pGeo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    pGeo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
    pGeo.setAttribute("aMix", new THREE.BufferAttribute(mixes, 1));

    this.pUniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uPointer: { value: new THREE.Vector3() },
      uPointerActive: { value: 0 },
      uWaveTime: { value: -1 },
      uScrollFade: { value: 0 },
      uColorA: { value: new THREE.Color("#f6f4fb") },
      uColorB: { value: new THREE.Color("#9f83ff") },
    };

    const pMat = new THREE.ShaderMaterial({
      uniforms: this.pUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: PARTICLE_VERT,
      fragmentShader: PARTICLE_FRAG,
    });

    this.particles = new THREE.Points(pGeo, pMat);
    this.particles.rotation.x = 0.28;
    this.scene.add(this.particles);
  }

  initRenderer() {
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(this.width, this.height, false);
      this.renderer.setClearColor(0x000000, 0);
      this.canvas.addEventListener("webglcontextlost", (e) => {
        e.preventDefault();
        this.switchFallback2D();
      });
    } catch {
      this.switchFallback2D();
    }
  }

  switchFallback2D() {
    if (this.useFallback2D) return;
    this.useFallback2D = true;
    this.renderer = null;
    this.ctx2d = this.canvas.getContext("2d");
  }

  bindEvents() {
    const heroSection = this.canvas.closest("section") || this.canvas;

    const updatePointer = (clientX, clientY) => {
      const rect = this.canvas.getBoundingClientRect();
      const ndcX = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ndcY = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      this.pointerNorm.x = ndcX;
      this.pointerNorm.y = ndcY;
      this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
      this.raycaster.ray.intersectPlane(this.plane, this.pointerWorld);
      this.pointerActiveGoal = 1;
    };

    const onPointerMove = (e) => updatePointer(e.clientX, e.clientY);
    const onPointerLeave = () => {
      this.pointerActiveGoal = 0;
    };
    const onPointerDown = (e) => {
      if (e.target.closest("a, button")) return;
      updatePointer(e.clientX, e.clientY);
      this.triggerPulse();
    };

    const onScroll = () => {
      const h = Math.max(1, heroSection.offsetHeight || window.innerHeight);
      this.scrollFade = Math.max(0, Math.min(1, window.scrollY / (h * 0.9)));
    };

    const observer = new IntersectionObserver(
      (entries) => {
        this.inView = entries.some((entry) => entry.isIntersecting);
      },
      { threshold: 0.01 },
    );
    observer.observe(heroSection);

    heroSection.addEventListener("pointermove", onPointerMove);
    heroSection.addEventListener("pointerleave", onPointerLeave);
    heroSection.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", () => this.resize());

    this._cleanup = () => {
      observer.disconnect();
      heroSection.removeEventListener("pointermove", onPointerMove);
      heroSection.removeEventListener("pointerleave", onPointerLeave);
      heroSection.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("scroll", onScroll);
    };
  }

  triggerPulse() {
    this.waveTime = 0.001;
    this.onPulse?.();
  }

  resize() {
    const parent = this.canvas.parentElement;
    this.width = parent?.clientWidth || window.innerWidth;
    this.height = parent?.clientHeight || window.innerHeight;
    this.camera.aspect = this.width / Math.max(1, this.height);
    this.camera.position.z = this.width < 680 ? 11.4 : 9.0;
    this.camera.updateProjectionMatrix();

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (this.useFallback2D) {
      this.canvas.width = Math.round(this.width * dpr);
      this.canvas.height = Math.round(this.height * dpr);
      this.canvas.style.width = `${this.width}px`;
      this.canvas.style.height = `${this.height}px`;
    } else if (this.renderer) {
      this.renderer.setPixelRatio(dpr);
      this.renderer.setSize(this.width, this.height, false);
    }
    if (this.pUniforms) this.pUniforms.uPixelRatio.value = dpr;
  }

  renderFallback2D(elapsed) {
    const ctx = this.ctx2d;
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);

    const cx = this.width * 0.5 + this.pointerSmooth.x * 24;
    const cy = this.height * 0.48 - this.pointerSmooth.y * 18;
    const radius = Math.min(this.width, this.height) * 0.28;

    const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, radius * 1.45);
    grad.addColorStop(0, "rgba(180, 156, 255, 0.35)");
    grad.addColorStop(0.45, "rgba(122, 90, 248, 0.14)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.45, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 42; i++) {
      const a = (i / 42) * Math.PI * 2 + elapsed * 0.18;
      const r = radius * (0.45 + (i % 5) * 0.14);
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r * 0.52;
      ctx.fillStyle = i % 2 ? "rgba(180,156,255,0.65)" : "rgba(246,244,251,0.55)";
      ctx.beginPath();
      ctx.arc(px, py, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = "rgba(180, 156, 255, 0.5)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, radius * 0.9, radius * 0.36, 0.28 + Math.sin(elapsed * 0.4) * 0.1, 0, Math.PI * 2);
    ctx.stroke();
  }

  animate = () => {
    if (this.disposed) return;
    requestAnimationFrame(this.animate);
    if (document.hidden || !this.inView) return;

    const dt = Math.min(0.05, this.clock.getDelta() || 0.016);
    const elapsed = this.clock.elapsedTime;

    const lerpRate = 1 - Math.exp(-6.5 * dt);
    this.pointerSmooth.x += (this.pointerNorm.x - this.pointerSmooth.x) * lerpRate;
    this.pointerSmooth.y += (this.pointerNorm.y - this.pointerSmooth.y) * lerpRate;
    this.pointerActive += (this.pointerActiveGoal - this.pointerActive) * lerpRate;

    if (this.waveTime > 0) {
      this.waveTime += dt * 1.15;
      if (this.waveTime >= 1.8) this.waveTime = -1;
    }

    if (!this.reducedMotion) {
      this.coreGroup.rotation.y = elapsed * 0.22 + this.pointerSmooth.x * 0.35;
      this.coreGroup.rotation.x = 0.22 - this.pointerSmooth.y * 0.25;
      this.ringA.rotation.z += dt * 0.28;
      this.ringB.rotation.z -= dt * 0.2;
    }

    const waveScale = this.waveTime > 0 ? 1 + Math.sin((this.waveTime / 1.8) * Math.PI) * 0.14 : 1;
    this.coreGroup.scale.setScalar(waveScale * (1 - this.scrollFade * 0.22));
    this.camera.position.x = this.pointerSmooth.x * 0.45;
    this.camera.position.y = 0.75 + this.pointerSmooth.y * 0.32;
    this.camera.lookAt(0, 0, 0);

    if (this.pUniforms) {
      this.pUniforms.uTime.value = this.reducedMotion ? 0 : elapsed;
      this.pUniforms.uPointer.value.copy(this.pointerWorld);
      this.pUniforms.uPointerActive.value = this.pointerActive;
      this.pUniforms.uWaveTime.value = this.waveTime;
      this.pUniforms.uScrollFade.value = this.scrollFade;
    }

    if (this.useFallback2D) {
      this.renderFallback2D(elapsed);
    } else if (this.renderer) {
      this.renderer.render(this.scene, this.camera);
    }
  };

  destroy() {
    this.disposed = true;
    this._cleanup?.();
    this.renderer?.dispose();
  }
}
