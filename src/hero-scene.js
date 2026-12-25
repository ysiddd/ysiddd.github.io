import * as THREE from "../assets/vendor/three.module.min.js";

// GPU-Morphed Interactive 3D Sculptures:
// 7 Distinct Mathematical Manifolds sharing a 48x50 contour lattice (2,400 morphable vertices)
const SCULPT_VERT = `
  attribute vec3 aPosTo;
  attribute float aPhase;

  uniform float uMorph;
  uniform float uMorphPulse;
  uniform float uTime;
  uniform vec2 uPointer;
  uniform float uHover;
  uniform float uPixelRatio;

  varying float vElevation;
  varying float vHighlight;
  varying float vDist;

  void main() {
    float t = clamp(uMorph, 0.0, 1.0);
    // Quintic smoothstep for silkier transition inflection
    float m = t * t * t * (t * (t * 6.0 - 15.0) + 10.0);

    vec3 basePos = mix(position, aPosTo, m);

    // Subtle helical shimmer wave during morph transitions
    float swirl = uMorphPulse * 0.22;
    float s = sin(swirl * basePos.y + aPhase * 0.5);
    float c = cos(swirl * basePos.y + aPhase * 0.5);
    basePos.xz += uMorphPulse * 0.12 * vec2(c - 1.0, s);

    // Gentle continuous atmospheric breathing
    float breathe = sin(uTime * 1.18 + aPhase * 2.1 + basePos.x * 0.72) * 0.075
                  + cos(uTime * 0.88 - aPhase * 1.4 + basePos.z * 0.68) * 0.055;
    basePos.y += breathe * (1.0 - 0.35 * uMorphPulse);

    // Smooth localized pointer field deflection
    vec3 cursorTarget = vec3(uPointer.x * 3.1, uPointer.y * 2.0 + 0.15, 0.4);
    float dist = length(basePos.xy - cursorTarget.xy);
    float influence = exp(-dist * dist * 0.42) * uHover;
    vec3 pushDir = normalize(basePos - vec3(cursorTarget.xy, basePos.z - 1.1));
    basePos += pushDir * influence * 0.44;
    basePos.y += influence * 0.18 * sin(uTime * 2.4 + dist * 2.2);

    vElevation = clamp((basePos.y + 1.9) / 3.8, 0.0, 1.0);
    vHighlight = clamp(influence * 1.2 + uMorphPulse * 0.45, 0.0, 1.0);

    vec4 mvPos = modelViewMatrix * vec4(basePos, 1.0);
    vDist = -mvPos.z;
    gl_Position = projectionMatrix * mvPos;

    float ptSize = (2.15 + vElevation * 1.35 + vHighlight * 2.1) * uPixelRatio;
    gl_PointSize = clamp(ptSize * (7.2 / max(2.2, vDist)), 1.4, 7.6);
  }
`;

const POINTS_FRAG = `
  uniform vec3 uColorLow;
  uniform vec3 uColorMid;
  uniform vec3 uColorHigh;

  varying float vElevation;
  varying float vHighlight;
  varying float vDist;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float r = length(uv);
    if (r > 0.5) discard;

    float glow = pow(1.0 - r * 2.0, 1.45);
    vec3 col = mix(uColorLow, uColorMid, smoothstep(0.12, 0.72, vElevation));
    col = mix(col, uColorHigh, clamp(vHighlight * 0.85 + smoothstep(0.75, 1.0, vElevation) * 0.35, 0.0, 1.0));
    float depthFade = smoothstep(14.5, 4.2, vDist);

    gl_FragColor = vec4(col, glow * (0.48 + vHighlight * 0.44) * depthFade);
  }
`;

const LINES_FRAG = `
  uniform vec3 uColorLow;
  uniform vec3 uColorMid;
  uniform vec3 uColorHigh;

  varying float vElevation;
  varying float vHighlight;
  varying float vDist;

  void main() {
    vec3 col = mix(uColorLow * 0.78, uColorMid, smoothstep(0.12, 0.82, vElevation));
    col = mix(col, uColorHigh, vHighlight * 0.58);
    float depthFade = smoothstep(15.0, 4.0, vDist);
    float alpha = (0.14 + vElevation * 0.14 + vHighlight * 0.24) * depthFade;

    gl_FragColor = vec4(col, alpha);
  }
`;

export const HERO_MODES = [
  "wave",
  "shell",
  "helix",
  "saddle",
  "ripple",
  "vortex",
  "lattice",
];

const ROWS = 48;
const COLS = 50;
const COUNT = ROWS * COLS;

function buildMorphShapes() {
  const wave = new Float32Array(COUNT * 3);
  const shell = new Float32Array(COUNT * 3);
  const helix = new Float32Array(COUNT * 3);
  const saddle = new Float32Array(COUNT * 3);
  const ripple = new Float32Array(COUNT * 3);
  const vortex = new Float32Array(COUNT * 3);
  const lattice = new Float32Array(COUNT * 3);
  const phases = new Float32Array(COUNT);

  for (let r = 0; r < ROWS; r++) {
    const vNorm = r / (ROWS - 1); // 0..1
    const vn = vNorm * 2 - 1; // -1..1

    for (let c = 0; c < COLS; c++) {
      const uNorm = c / (COLS - 1); // 0..1
      const un = uNorm * 2 - 1; // -1..1
      const idx = r * COLS + c;
      const p3 = idx * 3;

      phases[idx] = (Math.sin(r * 12.9898 + c * 78.233) * 43758.5453) % 1;

      // 1. Harmonic Topographic Wave
      const wx = un * 3.05;
      const wz = vn * 2.1;
      const wy =
        0.58 * Math.sin(wx * 1.45 + 0.35) * Math.cos(wz * 1.55) +
        0.24 * Math.cos((wx - wz) * 2.05) +
        0.08 * Math.sin(wx * 3.1);
      wave[p3] = wx;
      wave[p3 + 1] = wy;
      wave[p3 + 2] = wz;

      // 2. Geodesic Meridian Shell (sculpted orb)
      const phi = 0.08 + vNorm * (Math.PI - 0.16);
      const theta = uNorm * Math.PI * 2;
      const geoR = 2.0 + 0.11 * Math.sin(phi * 4.0) * Math.cos(theta * 3.0);
      shell[p3] = geoR * Math.sin(phi) * Math.cos(theta);
      shell[p3 + 1] = geoR * Math.cos(phi) * 0.94;
      shell[p3 + 2] = geoR * Math.sin(phi) * Math.sin(theta);

      // 3. Double-Ribbon Helicoid (DNA twisted wave ribbon)
      const hSpan = un * 2.95;
      const twist = un * Math.PI * 2.25;
      const blade = vn * 1.18;
      helix[p3] = hSpan;
      helix[p3 + 1] = Math.sin(twist) * blade + 0.22 * Math.sin(un * Math.PI * 2.0);
      helix[p3 + 2] = Math.cos(twist) * blade;

      // 4. Hyperbolic Paraboloid Saddle Canopy
      const sx = un * 2.45;
      const sz = vn * 2.15;
      const sy =
        (un * un - vn * vn) * 1.05 +
        0.13 * Math.sin(un * 3.2) * Math.cos(vn * 2.6);
      saddle[p3] = sx;
      saddle[p3 + 1] = sy;
      saddle[p3 + 2] = sz;

      // 5. Bessel Radial Standing-Wave Crown
      const radAngle = uNorm * Math.PI * 2;
      const radR = 0.18 + vNorm * 2.48;
      const rx = radR * Math.cos(radAngle);
      const rz = radR * Math.sin(radAngle);
      const ry =
        0.92 * Math.cos(radR * 3.55) * Math.exp(-radR * 0.42) +
        0.18 * (1.0 - radR / 2.66);
      ripple[p3] = rx;
      ripple[p3 + 1] = ry;
      ripple[p3 + 2] = rz;

      // 6. Hyperboloid Spacetime Vortex Funnel
      const vortexAngle = uNorm * Math.PI * 2 + vn * 1.2;
      const waist = 0.44 + 1.56 * vn * vn;
      vortex[p3] = waist * Math.cos(vortexAngle);
      vortex[p3 + 1] = vn * 1.75;
      vortex[p3 + 2] = waist * Math.sin(vortexAngle);

      // 7. Tensor Torus Lattice (faceted sculptural ring manifold)
      const torusU = uNorm * Math.PI * 2;
      const torusV = vNorm * Math.PI * 2;
      const majorR = 1.62 + 0.12 * Math.cos(torusU * 4.0);
      const minorR = 0.66 + 0.08 * Math.cos(torusV * 4.0);
      const lRad = majorR + minorR * Math.cos(torusV);
      lattice[p3] = lRad * Math.cos(torusU);
      lattice[p3 + 1] = minorR * Math.sin(torusV) * 1.15;
      lattice[p3 + 2] = lRad * Math.sin(torusU);
    }
  }

  return {
    shapes: [wave, shell, helix, saddle, ripple, vortex, lattice],
    phases,
  };
}

function buildLatticeIndices() {
  const lineIndices = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const a = r * COLS + c;
      if (c < COLS - 1) lineIndices.push(a, a + 1);
      if (r < ROWS - 1 && c % 2 === 0) lineIndices.push(a, a + COLS);
    }
  }
  return lineIndices;
}

export class HeroScene {
  constructor(canvasOrOptions, maybeOptions = {}) {
    const isConfigObj = canvasOrOptions && !(canvasOrOptions instanceof HTMLElement);
    const opts = isConfigObj ? canvasOrOptions : maybeOptions;
    this.canvas = isConfigObj ? opts.canvas : canvasOrOptions;
    this.reducedMotion = Boolean(opts.reducedMotion);
    this.onModeChange = typeof opts.onModeChange === "function" ? opts.onModeChange : null;
    this.onPulse = typeof opts.onPulse === "function" ? opts.onPulse : null;

    this.modeIndex = 0;
    this.morphProgress = 1;
    this.morphDuration = 1.05;
    this.morphActive = false;

    this.pointer = new THREE.Vector2(0, 0);
    this.smoothPointer = new THREE.Vector2(0, 0);
    this.targetHover = 0;
    this.smoothHover = 0;

    this.isDragging = false;
    this.dragStartX = 0;
    this.dragStartY = 0;
    this.dragRotY = 0;
    this.dragRotX = 0;
    this.velRotY = 0;
    this.velRotX = 0;
    this.movedDistance = 0;

    this.disposed = false;
    this.rafId = 0;
    this.lastTime = performance.now();
    this.elapsed = 0;
    this.lookTarget = new THREE.Vector3(0, -0.45, 0);

    this.initThree();
    this.bindEvents();
    this.resize();
    this.emitModeChange();
    this.animate();
  }

  initThree() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    this.renderer.setClearColor(0x000000, 0);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);

    this.group = new THREE.Group();
    this.group.rotation.x = 0.24;
    this.scene.add(this.group);

    const { shapes, phases } = buildMorphShapes();
    this.shapes = shapes;

    this.fromBuffer = new Float32Array(shapes[0]);
    this.toBuffer = new Float32Array(shapes[0]);

    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.BufferAttribute(this.fromBuffer, 3));
    geom.setAttribute("aPosTo", new THREE.BufferAttribute(this.toBuffer, 3));
    geom.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
    this.geometry = geom;

    const lineGeom = new THREE.BufferGeometry();
    lineGeom.setAttribute("position", geom.getAttribute("position"));
    lineGeom.setAttribute("aPosTo", geom.getAttribute("aPosTo"));
    lineGeom.setAttribute("aPhase", geom.getAttribute("aPhase"));
    lineGeom.setIndex(buildLatticeIndices());
    this.lineGeometry = lineGeom;

    this.uniforms = {
      uMorph: { value: 1.0 },
      uMorphPulse: { value: 0.0 },
      uTime: { value: 0.0 },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uHover: { value: 0.0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uColorLow: { value: new THREE.Color("#6b52c7") },
      uColorMid: { value: new THREE.Color("#b49cff") },
      uColorHigh: { value: new THREE.Color("#f0eaff") },
    };

    this.pointsMat = new THREE.ShaderMaterial({
      vertexShader: SCULPT_VERT,
      fragmentShader: POINTS_FRAG,
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.linesMat = new THREE.ShaderMaterial({
      vertexShader: SCULPT_VERT,
      fragmentShader: LINES_FRAG,
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.linesMesh = new THREE.LineSegments(lineGeom, this.linesMat);
    this.pointsMesh = new THREE.Points(geom, this.pointsMat);
    this.group.add(this.linesMesh, this.pointsMesh);
  }

  bindEvents() {
    this._onPointerDown = (e) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      this.isDragging = true;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      this.movedDistance = 0;
      this.updatePointerFromEvent(e);
      this.targetHover = 1;
    };

    this._onPointerMove = (e) => {
      this.updatePointerFromEvent(e);
      this.targetHover = 1;
      if (!this.isDragging) return;
      const dx = e.clientX - this.dragStartX;
      const dy = e.clientY - this.dragStartY;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      this.movedDistance += Math.hypot(dx, dy);

      const rotStepY = dx * 0.0052;
      const rotStepX = dy * 0.0042;
      this.dragRotY += rotStepY;
      this.dragRotX = THREE.MathUtils.clamp(this.dragRotX + rotStepX, -0.75, 0.75);
      this.velRotY = rotStepY * 0.9;
      this.velRotX = rotStepX * 0.9;
    };

    this._onPointerUp = (e) => {
      if (!this.isDragging) return;
      this.isDragging = false;
      const modalOpen = Boolean(document.querySelector(".modal-backdrop.is-open"));
      if (!modalOpen && this.movedDistance < 6 && e.target === this.canvas) {
        this.cycleMode();
      }
    };

    this._onPointerLeave = () => {
      this.targetHover = 0;
    };

    this._onResize = () => this.resize();

    this.canvas.addEventListener("pointerdown", this._onPointerDown);
    window.addEventListener("pointermove", this._onPointerMove, { passive: true });
    window.addEventListener("pointerup", this._onPointerUp);
    this.canvas.addEventListener("pointerleave", this._onPointerLeave);
    window.addEventListener("resize", this._onResize);
  }

  updatePointerFromEvent(e) {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    this.pointer.set(THREE.MathUtils.clamp(nx, -1.2, 1.2), THREE.MathUtils.clamp(ny, -1.2, 1.2));
  }

  bakeCurrentPositionsIntoFromBuffer() {
    const t = Math.min(1, Math.max(0, this.morphProgress));
    const m = t * t * t * (t * (t * 6 - 15) + 10);
    const inv = 1 - m;
    for (let i = 0; i < this.fromBuffer.length; i++) {
      this.fromBuffer[i] = this.fromBuffer[i] * inv + this.toBuffer[i] * m;
    }
    this.geometry.getAttribute("position").needsUpdate = true;
  }

  setModeIndex(index) {
    const nextIdx = ((index % HERO_MODES.length) + HERO_MODES.length) % HERO_MODES.length;
    if (nextIdx === this.modeIndex && !this.morphActive && this.morphProgress >= 1) {
      return HERO_MODES[nextIdx];
    }

    this.bakeCurrentPositionsIntoFromBuffer();
    this.toBuffer.set(this.shapes[nextIdx]);
    this.geometry.getAttribute("aPosTo").needsUpdate = true;

    this.modeIndex = nextIdx;
    this.onPulse?.();
    this.emitModeChange();

    if (this.reducedMotion) {
      this.morphProgress = 1;
      this.morphActive = false;
      this.uniforms.uMorph.value = 1;
      this.uniforms.uMorphPulse.value = 0;
    } else {
      this.morphProgress = 0;
      this.morphActive = true;
      this.uniforms.uMorph.value = 0;
    }
    return HERO_MODES[nextIdx];
  }

  cycleMode() {
    return this.setModeIndex(this.modeIndex + 1);
  }

  getModeName() {
    return HERO_MODES[this.modeIndex] || HERO_MODES[0];
  }

  emitModeChange() {
    if (this.onModeChange) {
      this.onModeChange(this.modeIndex, this.getModeName(), HERO_MODES.length);
    }
  }

  resize() {
    const parent = this.canvas.parentElement;
    this.width = parent?.clientWidth || window.innerWidth;
    this.height = parent?.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.camera.aspect = this.width / Math.max(1, this.height);

    // Horizontally centered (x = 0) across desktop, tablet, and mobile so typography sits cleanly beneath
    if (this.width >= 860) {
      this.camera.position.set(0, 0.42, 7.95);
      this.lookTarget.set(0, -0.45, 0);
    } else if (this.width >= 600) {
      this.camera.position.set(0, 0.32, 8.75);
      this.lookTarget.set(0, -0.52, 0);
    } else {
      this.camera.position.set(0, 0.28, 9.7);
      this.lookTarget.set(0, -0.76, 0);
    }

    this.camera.lookAt(this.lookTarget);
    this.camera.updateProjectionMatrix();

    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.width, this.height, false);
    this.uniforms.uPixelRatio.value = dpr;
  }

  animate() {
    if (this.disposed) return;
    this.rafId = window.requestAnimationFrame(() => this.animate());

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (!this.reducedMotion) {
      this.elapsed += dt;
    }

    if (this.morphActive) {
      this.morphProgress = Math.min(1, this.morphProgress + dt / this.morphDuration);
      this.uniforms.uMorph.value = this.morphProgress;
      this.uniforms.uMorphPulse.value = Math.sin(this.morphProgress * Math.PI);
      if (this.morphProgress >= 1) {
        this.morphActive = false;
        this.uniforms.uMorphPulse.value = 0;
      }
    }

    // Smooth cursor follow & drag rotational inertia
    const followRate = 1 - Math.exp(-8.5 * dt);
    this.smoothPointer.lerp(this.pointer, followRate);
    this.smoothHover += (this.targetHover - this.smoothHover) * followRate;

    if (!this.isDragging) {
      this.dragRotY += this.velRotY;
      this.dragRotX = THREE.MathUtils.clamp(this.dragRotX + this.velRotX, -0.75, 0.75);
      const damping = Math.exp(-4.2 * dt);
      this.velRotY *= damping;
      this.velRotX *= damping;
    }

    const autoYaw = this.reducedMotion ? 0 : this.elapsed * 0.14;
    const parallaxY = this.smoothPointer.x * 0.14;
    const parallaxX = -this.smoothPointer.y * 0.08;

    this.group.rotation.y = autoYaw + this.dragRotY + parallaxY;
    this.group.rotation.x = 0.24 + this.dragRotX + parallaxX;

    this.uniforms.uTime.value = this.elapsed;
    this.uniforms.uPointer.value.copy(this.smoothPointer);
    this.uniforms.uHover.value = this.smoothHover;

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.disposed = true;
    window.cancelAnimationFrame(this.rafId);
    this.canvas.removeEventListener("pointerdown", this._onPointerDown);
    window.removeEventListener("pointermove", this._onPointerMove);
    window.removeEventListener("pointerup", this._onPointerUp);
    this.canvas.removeEventListener("pointerleave", this._onPointerLeave);
    window.removeEventListener("resize", this._onResize);
    this.geometry.dispose();
    this.lineGeometry.dispose();
    this.pointsMat.dispose();
    this.linesMat.dispose();
    this.renderer.dispose();
  }
}
