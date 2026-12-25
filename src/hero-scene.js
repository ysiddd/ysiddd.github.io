import * as THREE from "../assets/vendor/three.module.min.js";

// GPU Morphing 3D Neural Starfield: Preserves crisp intersection stars & wireframe filaments across 7 manifolds
const SCULPT_VERT = `
  attribute vec3 aPosTo;
  attribute float aSeed;
  attribute float aSize;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uMorph;
  uniform float uFromWave;
  uniform float uToWave;
  uniform float uFromShell;
  uniform float uToShell;
  uniform float uFromLattice;
  uniform float uToLattice;
  uniform vec3 uPointer;
  uniform float uPointerActive;
  uniform float uWaveTime;
  uniform float uScrollFade;

  varying float vMix;
  varying float vWave;
  varying float vAlpha;

  void main() {
    float t = clamp(uMorph, 0.0, 1.0);
    float m = t * t * t * (t * (t * 6.0 - 15.0) + 10.0);

    vec3 basePos = mix(position, aPosTo, m);
    float wWave = mix(uFromWave, uToWave, m);
    float wShell = mix(uFromShell, uToShell, m);
    float wLattice = mix(uFromLattice, uToLattice, m);
    float wSculpt = max(0.0, 1.0 - wWave - wShell - wLattice);

    // 1. Living wave manifold motion (exact 3b5c0e4 harmonic field)
    float hWave = (
      sin(basePos.x * 1.45 + uTime * 1.25) * 0.42 +
      cos(basePos.z * 1.35 - uTime * 0.95) * 0.34 +
      sin((basePos.x * 0.8 - basePos.z * 0.9) + uTime * 0.75) * 0.18
    );

    // 2. Shell breathing ripple
    float shellRipple = sin(uTime * 1.15 + basePos.y * 2.4 + aSeed * 6.2831) * 0.055;

    // 3. Tensor lattice signal sweep
    float latSweep = sin(basePos.x * 1.8 - uTime * 2.0 + basePos.y * 1.1) * 0.06;

    // 4. Gentle breathing flow for helix / saddle / ripple / vortex shapes
    float sculptBreathe = sin(uTime * 1.2 + basePos.x * 1.15 - basePos.z * 0.95 + aSeed * 6.2831) * 0.065;

    vec3 pos = basePos;
    pos.y += hWave * wWave + latSweep * wLattice + sculptBreathe * wSculpt;
    pos += normalize(basePos + vec3(0.0001)) * (shellRipple * wShell);

    // Smooth ferrofluid cursor interaction
    vec3 toPtr = pos - uPointer;
    float dPtr = length(toPtr);
    float mag = uPointerActive * exp(-dPtr * dPtr * 0.55);
    pos += normalize(toPtr + vec3(0.0001)) * mag * 0.48;
    pos.y += mag * 0.32;

    // Radial shockwave on pulse / morph
    float wf = uWaveTime * 5.6;
    float wDelta = abs(length(pos) - wf);
    float ringWave = (uWaveTime > 0.0 && uWaveTime < 1.35)
      ? exp(-wDelta * wDelta * 2.4) * (1.0 - uWaveTime / 1.35)
      : 0.0;
    pos += normalize(pos + vec3(0.0001)) * ringWave * 0.42;

    pos *= (1.0 + uScrollFade * 0.25);

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float crestWave = clamp((hWave + 0.85) / 1.7, 0.0, 1.0) * wWave;
    float crestOther = clamp((pos.y + 1.55) / 3.1, 0.0, 1.0) * (1.0 - wWave);
    float crest = crestWave + crestOther * 0.65;

    gl_PointSize = (aSize + crest * 1.15 + ringWave * 2.4 + mag * 1.8) * uPixelRatio * (15.5 / max(2.2, -mvPos.z));

    vMix = clamp(crest * 0.55 + aSeed * 0.35 + mag * 0.5 + ringWave * 0.5, 0.0, 1.0);
    vWave = ringWave + mag * 0.65;
    float depthFade = 1.0 - clamp((-mvPos.z - 6.0) / 8.5, 0.0, 0.52);
    vAlpha = (0.52 + 0.44 * depthFade + crest * 0.25) * (1.0 - uScrollFade * 0.84);
  }
`;

const SCULPT_FRAG = `
  uniform vec3 uColorDeep;
  uniform vec3 uColorBright;
  varying float vMix;
  varying float vWave;
  varying float vAlpha;

  void main() {
    float r = length(gl_PointCoord - vec2(0.5)) * 2.0;
    float core = exp(-r * r * 4.2) * (1.0 - smoothstep(0.75, 1.0, r));
    vec3 col = mix(uColorDeep, uColorBright, vMix) + vec3(0.32, 0.26, 0.48) * vWave;
    gl_FragColor = vec4(col, core * clamp(vAlpha, 0.0, 1.0));
  }
`;

const LINE_FRAG = `
  uniform vec3 uColorDeep;
  uniform vec3 uColorBright;
  uniform float uLineOpacity;
  varying float vMix;
  varying float vWave;
  varying float vAlpha;

  void main() {
    vec3 col = mix(uColorDeep, uColorBright, vMix * 0.85 + 0.1) + vec3(0.25, 0.2, 0.4) * vWave;
    gl_FragColor = vec4(col, clamp(vAlpha * uLineOpacity + vWave * 0.22, 0.0, 0.65));
  }
`;

const MODES = ["wave", "shell", "helix", "saddle", "ripple", "vortex", "lattice"];

function damp(curr, target, lambda, dt) {
  return curr + (target - curr) * (1 - Math.exp(-lambda * dt));
}

function makeGlowTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, "rgba(180, 156, 255, 0.28)");
  g.addColorStop(0.38, "rgba(122, 90, 248, 0.12)");
  g.addColorStop(0.75, "rgba(65, 42, 160, 0.03)");
  g.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function modeRoleWeights(idx) {
  return {
    wave: idx === 0 ? 1 : 0,
    shell: idx === 1 ? 1 : 0,
    lattice: idx === 6 ? 1 : 0,
  };
}

export class HeroScene {
  constructor({ canvas, reducedMotion = false, onPulse, onModeChange }) {
    this.canvas = canvas;
    this.reducedMotion = reducedMotion;
    this.onPulse = onPulse;
    this.onModeChange = onModeChange;

    this.width = canvas.clientWidth || window.innerWidth;
    this.height = canvas.clientHeight || window.innerHeight;
    this.inView = true;
    this.disposed = false;
    this.useFallback2D = false;

    this.modeIndex = 0; // 0: wave, 1: shell, 2: helix, 3: saddle, 4: ripple, 5: vortex, 6: lattice
    this.morphValue = 1;
    this.morphGoal = 1;

    this.pointerNDC = new THREE.Vector2(0, 0);
    this.pointerSmooth = { x: 0, y: 0 };
    this.pointerWorld = new THREE.Vector3(0, 0, 0);
    this.pointerActive = 0;
    this.pointerActiveGoal = 0;

    this.orbit = { rotX: 0.42, rotY: -0.58, targetX: 0.42, targetY: -0.58 };
    this.drag = { active: false, lastX: 0, lastY: 0, dist: 0 };
    this.waveTime = -1;
    this.scrollFade = 0;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, this.width / Math.max(1, this.height), 0.1, 60);
    this.raycaster = new THREE.Raycaster();
    this.plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    this.clock = new THREE.Clock();

    this.buildSculpture();
    this.initRenderer();
    this.bindEvents();
    this.resize();
    this.animate();
  }

  setMode(idx) {
    const nextIdx = ((idx % MODES.length) + MODES.length) % MODES.length;
    if (nextIdx === this.modeIndex) return;

    // Bake current interpolated vertices and role weights into FROM attributes so transitions never pop
    const t = Math.min(1, Math.max(0, this.morphValue));
    const m = t * t * t * (t * (t * 6 - 15) + 10);
    const inv = 1 - m;
    for (let i = 0; i < this.fromBuffer.length; i++) {
      this.fromBuffer[i] = this.fromBuffer[i] * inv + this.toBuffer[i] * m;
    }
    this.geometry.getAttribute("position").needsUpdate = true;

    this.toBuffer.set(this.shapes[nextIdx]);
    this.geometry.getAttribute("aPosTo").needsUpdate = true;

    const u = this.uniforms;
    u.uFromWave.value = u.uFromWave.value * inv + u.uToWave.value * m;
    u.uFromShell.value = u.uFromShell.value * inv + u.uToShell.value * m;
    u.uFromLattice.value = u.uFromLattice.value * inv + u.uToLattice.value * m;

    const nextRoles = modeRoleWeights(nextIdx);
    u.uToWave.value = nextRoles.wave;
    u.uToShell.value = nextRoles.shell;
    u.uToLattice.value = nextRoles.lattice;

    this.modeIndex = nextIdx;
    this.morphValue = this.reducedMotion ? 1 : 0;
    this.morphGoal = 1;
    u.uMorph.value = this.morphValue;

    this.triggerPulse(false);
    this.onModeChange?.(this.modeIndex, MODES[this.modeIndex]);
  }

  cycleMode() {
    this.setMode(this.modeIndex + 1);
  }

  buildSculpture() {
    this.group = new THREE.Group();
    this.scene.add(this.group);

    // Atmospheric radial aura right behind sculpture so it pops cleanly above background stars
    const aura = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: makeGlowTexture(),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0.85,
      }),
    );
    aura.scale.set(6.8, 5.2, 1);
    aura.position.set(0, 0, -0.8);
    this.auraSprite = aura;
    this.group.add(aura);

    // 48 rows x 50 cols = 2,400 morphable vertices shared cleanly by Star Points and Contour Lines
    const ROWS = 48;
    const COLS = 50;
    const COUNT = ROWS * COLS;

    const posWave = new Float32Array(COUNT * 3);
    const posShell = new Float32Array(COUNT * 3);
    const posHelix = new Float32Array(COUNT * 3);
    const posSaddle = new Float32Array(COUNT * 3);
    const posRipple = new Float32Array(COUNT * 3);
    const posVortex = new Float32Array(COUNT * 3);
    const posLattice = new Float32Array(COUNT * 3);
    const seeds = new Float32Array(COUNT);
    const sizes = new Float32Array(COUNT);

    // Lattice dimensions: 12 x 10 x 20 = 2400
    const lx = 12;
    const ly = 10;
    const lz = 20;

    for (let r = 0; r < ROWS; r++) {
      const vNorm = r / (ROWS - 1); // 0..1
      const vn = vNorm * 2 - 1; // -1..1

      for (let c = 0; c < COLS; c++) {
        const uNorm = c / (COLS - 1); // 0..1
        const un = uNorm * 2 - 1; // -1..1
        const i = r * COLS + c;

        // Shape 0: Wide sculpted 3D Harmonic Wave Manifold (exact 3b5c0e4)
        const u = (c / (COLS - 1) - 0.5) * 5.0;
        const v = (r / (ROWS - 1) - 0.5) * 4.4;
        posWave[i * 3] = u;
        posWave[i * 3 + 1] = 0;
        posWave[i * 3 + 2] = v;

        // Shape 1: Spherical Latitude/Longitude Harmonic Shell (exact 3b5c0e4)
        const phi = ((r + 0.5) / ROWS) * Math.PI;
        const theta = (c / (COLS - 1)) * Math.PI * 2;
        const rad = 1.98 + 0.14 * Math.sin(phi * 5 + theta * 2);
        posShell[i * 3] = Math.sin(phi) * Math.cos(theta) * rad;
        posShell[i * 3 + 1] = Math.cos(phi) * rad;
        posShell[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * rad;

        // Shape 2: Double-Ribbon Helicoid (flowing twisted star ribbon)
        const twist = un * Math.PI * 2.2;
        const blade = vn * 1.18;
        posHelix[i * 3] = un * 2.85;
        posHelix[i * 3 + 1] = Math.sin(twist) * blade + 0.22 * Math.sin(un * Math.PI * 2);
        posHelix[i * 3 + 2] = Math.cos(twist) * blade;

        // Shape 3: Hyperbolic Paraboloid Saddle Canopy
        posSaddle[i * 3] = un * 2.45;
        posSaddle[i * 3 + 1] = (un * un - vn * vn) * 1.05 + 0.12 * Math.sin(un * 3.1) * Math.cos(vn * 2.6);
        posSaddle[i * 3 + 2] = vn * 2.15;

        // Shape 4: Polar Bessel Standing-Wave Crown
        const radR = 0.2 + vNorm * 2.45;
        posRipple[i * 3] = Math.cos(theta) * radR;
        posRipple[i * 3 + 1] =
          0.92 * Math.cos(radR * 3.55) * Math.exp(-radR * 0.42) + 0.18 * (1 - radR / 2.65);
        posRipple[i * 3 + 2] = Math.sin(theta) * radR;

        // Shape 5: Hyperboloid Spacetime Vortex Funnel
        const waist = 0.46 + 1.54 * vn * vn;
        const tw = theta + vn * 1.2;
        posVortex[i * 3] = Math.cos(tw) * waist;
        posVortex[i * 3 + 1] = vn * 1.72;
        posVortex[i * 3 + 2] = Math.sin(tw) * waist;

        // Shape 6: 3D Isometric Tensor Block Lattice (exact 3b5c0e4)
        const gx = i % lx;
        const gy = Math.floor(i / lx) % ly;
        const gz = Math.floor(i / (lx * ly));
        posLattice[i * 3] = (gx / (lx - 1) - 0.5) * 3.0;
        posLattice[i * 3 + 1] = (gy / (ly - 1) - 0.5) * 2.1;
        posLattice[i * 3 + 2] = (gz / (lz - 1) - 0.5) * 3.0;

        seeds[i] = (i % 7) / 7;
        sizes[i] = c % 2 === 0 && r % 2 === 0 ? 2.3 : 1.35;
      }
    }

    this.shapes = [posWave, posShell, posHelix, posSaddle, posRipple, posVortex, posLattice];
    this.fromBuffer = new Float32Array(posWave);
    this.toBuffer = new Float32Array(posWave);

    // Exact 3b5c0e4 filament topology: every 2nd row + cross-ribs every 8 cols
    const indices = [];
    for (let r = 0; r < ROWS; r++) {
      if (r % 2 !== 0) continue;
      for (let c = 0; c < COLS - 1; c++) {
        indices.push(r * COLS + c, r * COLS + c + 1);
      }
    }
    for (let c = 0; c < COLS; c += 8) {
      for (let r = 0; r < ROWS - 1; r++) {
        indices.push(r * COLS + c, (r + 1) * COLS + c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(this.fromBuffer, 3));
    geo.setAttribute("aPosTo", new THREE.BufferAttribute(this.toBuffer, 3));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
    geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    geo.setIndex(indices);
    this.geometry = geo;

    this.uniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uMorph: { value: 1 },
      uFromWave: { value: 1 },
      uToWave: { value: 1 },
      uFromShell: { value: 0 },
      uToShell: { value: 0 },
      uFromLattice: { value: 0 },
      uToLattice: { value: 0 },
      uPointer: { value: new THREE.Vector3() },
      uPointerActive: { value: 0 },
      uWaveTime: { value: -1 },
      uScrollFade: { value: 0 },
      uColorDeep: { value: new THREE.Color("#7f60f9") },
      uColorBright: { value: new THREE.Color("#f6f4fb") },
      uLineOpacity: { value: 0.24 },
    };

    const pointMat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: SCULPT_VERT,
      fragmentShader: SCULPT_FRAG,
    });

    const lineMat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: SCULPT_VERT,
      fragmentShader: LINE_FRAG,
    });

    this.contourLines = new THREE.LineSegments(geo, lineMat);
    this.points = new THREE.Points(geo, pointMat);
    this.group.add(this.contourLines, this.points);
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
      this.pointerNDC.set(ndcX, ndcY);
      this.raycaster.setFromCamera(this.pointerNDC, this.camera);
      this.raycaster.ray.intersectPlane(this.plane, this.pointerWorld);
      this.group.worldToLocal(this.pointerWorld);
      this.pointerActiveGoal = 1;
    };

    const onPointerDown = (e) => {
      if (document.querySelector(".modal-backdrop.is-open")) return;
      if (e.target.closest("a, button")) return;
      if (e.button !== undefined && e.button !== 0) return;
      this.drag.active = true;
      this.drag.lastX = e.clientX;
      this.drag.lastY = e.clientY;
      this.drag.dist = 0;
      updatePointer(e.clientX, e.clientY);
    };

    const onPointerMove = (e) => {
      updatePointer(e.clientX, e.clientY);
      if (this.drag.active) {
        const dx = e.clientX - this.drag.lastX;
        const dy = e.clientY - this.drag.lastY;
        this.drag.lastX = e.clientX;
        this.drag.lastY = e.clientY;
        this.drag.dist += Math.hypot(dx, dy);
        this.orbit.targetY += dx * 0.007;
        this.orbit.targetX = Math.max(-0.9, Math.min(1.15, this.orbit.targetX + dy * 0.006));
      }
    };

    const onPointerUp = (e) => {
      if (!this.drag.active) return;
      this.drag.active = false;
      if (document.querySelector(".modal-backdrop.is-open")) return;
      if (this.drag.dist < 8 && !e.target.closest("a, button")) {
        this.cycleMode();
      }
    };

    const onPointerLeave = () => {
      this.pointerActiveGoal = 0;
    };

    const onScroll = () => {
      const h = Math.max(1, heroSection.offsetHeight || window.innerHeight);
      this.scrollFade = Math.max(0, Math.min(1, window.scrollY / (h * 0.92)));
    };

    const observer = new IntersectionObserver(
      (entries) => {
        this.inView = entries.some((entry) => entry.isIntersecting);
      },
      { threshold: 0.01 },
    );
    observer.observe(heroSection);

    heroSection.addEventListener("pointerdown", onPointerDown);
    heroSection.addEventListener("pointermove", onPointerMove, { passive: true });
    heroSection.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", () => this.resize());

    this._cleanup = () => {
      observer.disconnect();
      heroSection.removeEventListener("pointerdown", onPointerDown);
      heroSection.removeEventListener("pointermove", onPointerMove);
      heroSection.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      window.removeEventListener("scroll", onScroll);
    };
  }

  triggerPulse(withSound = true) {
    this.waveTime = 0.001;
    if (withSound) this.onPulse?.();
  }

  resize() {
    const parent = this.canvas.parentElement;
    this.width = parent?.clientWidth || window.innerWidth;
    this.height = parent?.clientHeight || window.innerHeight;
    this.camera.aspect = this.width / Math.max(1, this.height);

    // Centered horizontally (x = 0) across desktop, tablet, and mobile while keeping hero text clean beneath
    if (this.width >= 860) {
      this.camera.position.set(0, 0.3, 7.85);
      this.lookTarget = new THREE.Vector3(0, -0.42, 0);
    } else if (this.width >= 600) {
      this.camera.position.set(0, 0.2, 8.8);
      this.lookTarget = new THREE.Vector3(0, -0.52, 0);
    } else {
      this.camera.position.set(0, 0.25, 9.8);
      this.lookTarget = new THREE.Vector3(0, -0.78, 0);
    }
    this.camera.lookAt(this.lookTarget);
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
    if (this.uniforms) this.uniforms.uPixelRatio.value = dpr;
  }

  renderFallback2D(elapsed) {
    const ctx = this.ctx2d;
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);

    const cx = this.width * 0.5;
    const cy = this.width >= 860 ? this.height * 0.42 : this.height * 0.34;
    const span = Math.min(this.width, this.height) * 0.26;

    for (let row = 0; row < 10; row++) {
      ctx.strokeStyle = `rgba(180, 156, 255, ${(0.14 + row * 0.025).toFixed(2)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let c = 0; c <= 40; c++) {
        const u = (c / 40 - 0.5) * 2;
        const v = (row / 9 - 0.5) * 2;
        const wave = Math.sin(u * 2.8 + elapsed * 1.4 + v) * 16 + Math.cos(v * 2.5 - elapsed) * 12;
        const px = cx + u * span + v * span * 0.25;
        const py = cy + v * span * 0.42 + wave;
        if (c === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  }

  animate = () => {
    if (this.disposed) return;
    requestAnimationFrame(this.animate);
    if (document.hidden || !this.inView) return;

    const dt = Math.min(0.035, this.clock.getDelta() || 0.016);
    const elapsed = this.clock.elapsedTime;

    const pLerp = 1 - Math.exp(-7 * dt);
    this.pointerSmooth.x += (this.pointerNDC.x - this.pointerSmooth.x) * pLerp;
    this.pointerSmooth.y += (this.pointerNDC.y - this.pointerSmooth.y) * pLerp;
    this.pointerActive += (this.pointerActiveGoal - this.pointerActive) * pLerp;

    if (this.morphValue < 1) {
      this.morphValue = Math.min(1, this.morphValue + dt * 1.05);
    }

    if (this.waveTime > 0) {
      this.waveTime += dt * 1.15;
      if (this.waveTime >= 1.35) this.waveTime = -1;
    }

    if (!this.reducedMotion && !this.drag.active) {
      this.orbit.targetY += dt * (this.modeIndex === 0 ? 0.08 : 0.16);
    }

    const rDamp = this.drag.active ? 16 : 4.8;
    this.orbit.rotY = damp(this.orbit.rotY, this.orbit.targetY + this.pointerSmooth.x * 0.2, rDamp, dt);
    this.orbit.rotX = damp(this.orbit.rotX, this.orbit.targetX - this.pointerSmooth.y * 0.14, rDamp, dt);

    this.group.rotation.y = this.orbit.rotY;
    this.group.rotation.x = this.orbit.rotX;

    const sScale = (this.waveTime > 0 ? 1 + Math.sin((this.waveTime / 1.35) * Math.PI) * 0.05 : 1) * (1 - this.scrollFade * 0.15);
    this.group.scale.setScalar(sScale);
    if (this.auraSprite) {
      this.auraSprite.material.opacity = 0.85 - this.scrollFade * 0.7;
    }

    if (this.uniforms) {
      const t = Math.min(1, Math.max(0, this.morphValue));
      const m = t * t * t * (t * (t * 6 - 15) + 10);
      const latBlend = this.uniforms.uFromLattice.value * (1 - m) + this.uniforms.uToLattice.value * m;

      this.uniforms.uTime.value = this.reducedMotion ? 0 : elapsed;
      this.uniforms.uMorph.value = this.morphValue;
      this.uniforms.uPointer.value.copy(this.pointerWorld);
      this.uniforms.uPointerActive.value = this.pointerActive;
      this.uniforms.uWaveTime.value = this.waveTime;
      this.uniforms.uScrollFade.value = this.scrollFade;
      this.uniforms.uLineOpacity.value = 0.25 - latBlend * 0.1;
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
