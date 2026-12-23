import * as THREE from "../assets/vendor/three.module.min.js";

const HALO_VERTEX = `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const HALO_FRAGMENT = `
  uniform vec3 uColor;
  uniform float uIntensity;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    float rim = max(dot(normalize(vNormal), normalize(vViewDir)), 0.0);
    float glow = pow(rim, 2.75) * uIntensity;
    gl_FragColor = vec4(uColor, clamp(glow, 0.0, 0.72));
  }
`;

const DUST_VERTEX = `
  attribute float aSize;
  attribute float aAlpha;
  attribute vec3 aColor;
  uniform float uPixelRatio;
  uniform float uTime;
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    vAlpha = aAlpha * (0.72 + 0.28 * sin(uTime * 0.9 + position.x * 1.3 + position.y));
    vColor = aColor;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = aSize * uPixelRatio * (14.0 / max(2.0, -mvPos.z));
  }
`;

const DUST_FRAGMENT = `
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
    float alpha = exp(-d * d * 4.2) * (1.0 - smoothstep(0.75, 1.0, d));
    gl_FragColor = vec4(vColor, alpha * vAlpha);
  }
`;

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function damp(current, target, lambda, dt) {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

function createHitMaterial() {
  return new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    colorWrite: false,
  });
}

function buildNodeSculpture(node) {
  const group = new THREE.Group();
  const color = new THREE.Color(node.accent);
  const color2 = new THREE.Color(node.accent2 || node.accent);

  const wireMat = new THREE.MeshBasicMaterial({
    color,
    wireframe: true,
    transparent: true,
    opacity: 0.42,
  });

  const coreMat = new THREE.MeshBasicMaterial({
    color: color.clone().lerp(new THREE.Color("#ffffff"), 0.28),
    transparent: true,
    opacity: 0.92,
  });

  const ringMat = new THREE.MeshBasicMaterial({
    color: color2,
    transparent: true,
    opacity: 0.65,
  });

  const haloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: color.clone() },
      uIntensity: { value: 0.34 },
    },
    vertexShader: HALO_VERTEX,
    fragmentShader: HALO_FRAGMENT,
  });

  const haloMesh = new THREE.Mesh(new THREE.SphereGeometry(1.0, 20, 16), haloMat);
  haloMesh.scale.setScalar(node.id === "about" ? 1.55 : 1.05);
  group.add(haloMesh);

  const spinGroup = new THREE.Group();
  group.add(spinGroup);

  if (node.shape === "core") {
    const inner = new THREE.Mesh(new THREE.IcosahedronGeometry(0.46, 1), coreMat);
    const cage = new THREE.Mesh(new THREE.IcosahedronGeometry(0.68, 1), wireMat);
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.016, 10, 56), ringMat);
    ringA.rotation.set(Math.PI / 2.6, 0.35, 0);
    const ringB = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.012, 10, 64), wireMat.clone());
    ringB.material.wireframe = false;
    ringB.material.opacity = 0.34;
    ringB.rotation.set(-Math.PI / 3.1, -0.5, 0.2);
    spinGroup.add(inner, cage, ringA, ringB);
  } else if (node.shape === "atom") {
    const nuc = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), coreMat);
    const shell = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), wireMat);
    const orbit1 = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.014, 8, 48), ringMat);
    orbit1.rotation.set(Math.PI / 3, 0.4, 0);
    const orbit2 = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.014, 8, 48), ringMat);
    orbit2.rotation.set(-Math.PI / 3, -0.4, 0);
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), coreMat);
    bead.position.set(0.66, 0, 0);
    orbit1.add(bead);
    spinGroup.add(nuc, shell, orbit1, orbit2);
  } else if (node.shape === "arena") {
    const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(0.29, 0), coreMat);
    const pitch = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.018, 10, 48), ringMat);
    pitch.rotation.x = Math.PI / 2.2;
    const outer = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.01, 8, 48), wireMat);
    outer.material.wireframe = false;
    outer.rotation.x = Math.PI / 2.2;
    for (let i = -1; i <= 1; i++) {
      const stump = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.36, 0.04), coreMat);
      stump.position.set(i * 0.11, 0.36, 0);
      spinGroup.add(stump);
    }
    spinGroup.add(dome, pitch, outer);
  } else if (node.shape === "citadel") {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.6, 0.05, 6), wireMat);
    base.position.y = -0.22;
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.5, 0.24), coreMat);
    b1.position.set(-0.14, 0.06, 0.06);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.3), ringMat);
    b2.position.set(0.18, -0.03, -0.08);
    const b3 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.16), wireMat);
    b3.position.set(0, -0.08, 0.22);
    spinGroup.add(base, b1, b2, b3);
  } else if (node.shape === "beacon") {
    const pin = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), coreMat);
    pin.position.y = 0.08;
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(0.56, 0.016, 10, 48, Math.PI * 1.35),
      ringMat,
    );
    arc.rotation.set(0.5, 0.2, -0.35);
    const pulseRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.01, 8, 36), wireMat);
    pulseRing.material.wireframe = false;
    pulseRing.rotation.x = Math.PI / 2;
    pulseRing.position.y = -0.22;
    spinGroup.add(pin, arc, pulseRing);
  } else if (node.shape === "constellation") {
    const center = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), coreMat);
    spinGroup.add(center);
    const pts = [
      [0.46, 0.18, 0.14],
      [-0.42, 0.24, -0.2],
      [0.14, -0.44, 0.26],
      [-0.24, -0.26, -0.4],
      [0.16, 0.42, -0.28],
    ];
    const lineCoords = [];
    pts.forEach((p, idx) => {
      const star = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), idx % 2 ? ringMat : coreMat);
      star.position.set(...p);
      spinGroup.add(star);
      lineCoords.push(0, 0, 0, ...p);
      const next = pts[(idx + 1) % pts.length];
      lineCoords.push(...p, ...next);
    });
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute("position", new THREE.Float32BufferAttribute(lineCoords, 3));
    const lines = new THREE.LineSegments(
      lineGeo,
      new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.6 }),
    );
    spinGroup.add(lines);
  } else if (node.shape === "scope") {
    const gem = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3, 0), coreMat);
    const frame = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.015, 4, 4), ringMat);
    frame.rotation.z = Math.PI / 4;
    const outer = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), wireMat);
    spinGroup.add(gem, frame, outer);
  } else {
    // Contact / Signal
    const orbA = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 14), coreMat);
    orbA.position.set(-0.22, 0.05, 0);
    const orbB = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 14), ringMat);
    orbB.position.set(0.24, -0.05, 0);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.012, 8, 42), wireMat);
    halo.material.wireframe = false;
    halo.rotation.set(0.65, 0.4, 0);
    spinGroup.add(orbA, orbB, halo);
  }

  const hitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(node.id === "about" ? 1.15 : 0.92, 10, 10),
    createHitMaterial(),
  );
  hitMesh.userData.nodeId = node.id;
  group.add(hitMesh);

  return {
    node,
    group,
    spinGroup,
    haloMat,
    coreMat,
    wireMat,
    ringMat,
    hitMesh,
    basePos: new THREE.Vector3(),
    currentPos: new THREE.Vector3(),
    scale: 0.001,
    targetScale: 1,
  };
}

function sphericalToVec3(theta, phi, radius) {
  const sinPhi = Math.sin(phi);
  return new THREE.Vector3(
    radius * sinPhi * Math.sin(theta),
    radius * Math.cos(phi),
    radius * sinPhi * Math.cos(theta),
  );
}

export class ConstellationScene {
  constructor({
    canvas,
    labelsContainer,
    nodes,
    reducedMotion = false,
    onSelectNode,
    onHoverNode,
    onIgnite,
  }) {
    this.canvas = canvas;
    this.labelsContainer = labelsContainer;
    this.nodes = nodes;
    this.reducedMotion = reducedMotion;
    this.onSelectNode = onSelectNode;
    this.onHoverNode = onHoverNode;
    this.onIgnite = onIgnite;

    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.activeId = "hub";
    this.hoveredId = null;
    this.paused = false;
    this.disposed = false;
    this.useFallback2D = false;

    this.pointerNDC = new THREE.Vector2(-99, -99);
    this.pointerNorm = { x: 0, y: 0 };
    this.dragState = {
      active: false,
      startX: 0,
      startY: 0,
      lastX: 0,
      lastY: 0,
      distance: 0,
      holdTimer: null,
      ignited: false,
    };

    // Camera spherical orbit state
    this.camSpherical = {
      theta: 0.35,
      phi: 1.46,
      radius: this.getHubRadius(),
    };
    this.camTargetSpherical = { ...this.camSpherical };
    this.lookTarget = new THREE.Vector3(0, -0.2, 0);
    this.lookTargetGoal = new THREE.Vector3(0, -0.2, 0);
    this.viewOffset = new THREE.Vector3(0, 0, 0);
    this.viewOffsetGoal = new THREE.Vector3(0, 0, 0);

    this.raycaster = new THREE.Raycaster();
    this.camera = new THREE.PerspectiveCamera(42, this.width / Math.max(1, this.height), 0.1, 120);
    this.scene = new THREE.Scene();

    this.nodeItems = new Map();
    this.labelButtons = new Map();
    this.edgeSegments = [];
    this.pulseWave = { active: false, time: 0, origin: new THREE.Vector3() };
    this.introProgress = this.reducedMotion ? 1 : 0;
    this.clock = new THREE.Clock();

    this.initGeometryData();
    this.initRenderer();
    this.buildLabels();
    this.bindEvents();
    this.resize();
    this.animate();
  }

  getHubRadius() {
    if (this.width < 520) return 17.2;
    if (this.width < 880) return 15.2;
    return 13.6;
  }

  initGeometryData() {
    // Position nodes cleanly in 3D space
    this.nodes.forEach((node) => {
      const item = buildNodeSculpture(node);
      if (node.orbit.radius === 0) {
        item.basePos.set(0, 0.15, 0);
      } else {
        const pos = sphericalToVec3(node.orbit.theta, node.orbit.phi, node.orbit.radius);
        item.basePos.copy(pos);
      }
      item.currentPos.copy(item.basePos);
      item.group.position.copy(item.basePos);
      this.scene.add(item.group);
      this.nodeItems.set(node.id, item);
    });

    // Build unique synaptic edges
    const seen = new Set();
    this.nodes.forEach((n) => {
      (n.connections || []).forEach((targetId) => {
        const key = [n.id, targetId].sort().join("::");
        if (seen.has(key)) return;
        const a = this.nodeItems.get(n.id);
        const b = this.nodeItems.get(targetId);
        if (!a || !b) return;
        seen.add(key);
        this.edgeSegments.push({
          aId: n.id,
          bId: targetId,
          aPos: a.currentPos,
          bPos: b.currentPos,
          brightness: 0.14,
          color: new THREE.Color(n.id === "about" ? b.node.accent : a.node.accent),
        });
      });
    });

    // Synaptic LineSegments
    const linePositions = new Float32Array(this.edgeSegments.length * 6);
    const lineColors = new Float32Array(this.edgeSegments.length * 6);
    this.edgeGeo = new THREE.BufferGeometry();
    this.edgeGeo.setAttribute("position", new THREE.BufferAttribute(linePositions, 3));
    this.edgeGeo.setAttribute("color", new THREE.BufferAttribute(lineColors, 3));
    this.edgeLines = new THREE.LineSegments(
      this.edgeGeo,
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    );
    this.scene.add(this.edgeLines);

    // Traveling light pulses along edges
    this.pulseCount = Math.min(5, this.edgeSegments.length);
    this.pulses = Array.from({ length: this.pulseCount }, (_, idx) => ({
      edgeIndex: idx % Math.max(1, this.edgeSegments.length),
      progress: idx / Math.max(1, this.pulseCount),
      speed: 0.24 + (idx % 3) * 0.08,
      reverse: idx % 2 === 1,
    }));
    const pulsePos = new Float32Array(this.pulseCount * 3);
    const pulseAlpha = new Float32Array(this.pulseCount).fill(0.95);
    const pulseSize = new Float32Array(this.pulseCount).fill(3.2);
    const pulseColors = new Float32Array(this.pulseCount * 3);
    for (let i = 0; i < this.pulseCount; i++) {
      pulseColors[i * 3] = 0.96;
      pulseColors[i * 3 + 1] = 0.92;
      pulseColors[i * 3 + 2] = 0.84;
    }
    this.pulseGeo = new THREE.BufferGeometry();
    this.pulseGeo.setAttribute("position", new THREE.BufferAttribute(pulsePos, 3));
    this.pulseGeo.setAttribute("aAlpha", new THREE.BufferAttribute(pulseAlpha, 1));
    this.pulseGeo.setAttribute("aSize", new THREE.BufferAttribute(pulseSize, 1));
    this.pulseGeo.setAttribute("aColor", new THREE.BufferAttribute(pulseColors, 3));
    this.pulseUniforms = {
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uTime: { value: 0 },
    };
    this.pulsePoints = new THREE.Points(
      this.pulseGeo,
      new THREE.ShaderMaterial({
        uniforms: this.pulseUniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: DUST_VERTEX,
        fragmentShader: DUST_FRAGMENT,
      }),
    );
    this.scene.add(this.pulsePoints);

    // Ambient cosmic dust / bokeh field
    const count = 170;
    const dustPos = new Float32Array(count * 3);
    const dustSize = new Float32Array(count);
    const dustAlpha = new Float32Array(count);
    const dustColor = new Float32Array(count * 3);
    const palette = [
      new THREE.Color("#f4efe6"),
      new THREE.Color("#e2b86b"),
      new THREE.Color("#8fa8ff"),
      new THREE.Color("#7cdcf0"),
      new THREE.Color("#f08327"),
    ];
    for (let i = 0; i < count; i++) {
      const r = 7 + Math.random() * 19;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      dustPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      dustPos[i * 3 + 1] = r * Math.cos(ph) * 0.72;
      dustPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
      dustSize[i] = 0.9 + Math.random() * 2.4;
      dustAlpha[i] = 0.14 + Math.random() * 0.36;
      const c = palette[i % palette.length];
      dustColor[i * 3] = c.r;
      dustColor[i * 3 + 1] = c.g;
      dustColor[i * 3 + 2] = c.b;
    }
    this.dustGeo = new THREE.BufferGeometry();
    this.dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    this.dustGeo.setAttribute("aSize", new THREE.BufferAttribute(dustSize, 1));
    this.dustGeo.setAttribute("aAlpha", new THREE.BufferAttribute(dustAlpha, 1));
    this.dustGeo.setAttribute("aColor", new THREE.BufferAttribute(dustColor, 3));
    this.dustUniforms = {
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uTime: { value: 0 },
    };
    this.dustPoints = new THREE.Points(
      this.dustGeo,
      new THREE.ShaderMaterial({
        uniforms: this.dustUniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: DUST_VERTEX,
        fragmentShader: DUST_FRAGMENT,
      }),
    );
    this.scene.add(this.dustPoints);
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
        this.switchToFallback2D();
      });
    } catch {
      this.switchToFallback2D();
    }
  }

  switchToFallback2D() {
    if (this.useFallback2D) return;
    this.useFallback2D = true;
    this.renderer = null;
    this.ctx2d = this.canvas.getContext("2d");
  }

  buildLabels() {
    this.labelsContainer.replaceChildren();
    this.nodes.forEach((node) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `node-pill node-pill--${node.kind}`;
      btn.dataset.nodeId = node.id;
      btn.style.setProperty("--node-accent", node.accent);
      btn.setAttribute("aria-label", `${node.name} — ${node.shortTag}`);

      const idx = document.createElement("span");
      idx.className = "node-pill-index";
      idx.textContent = node.index;

      const labelWrap = document.createElement("span");
      labelWrap.className = "node-pill-text";

      const title = document.createElement("span");
      title.className = "node-pill-name";
      title.textContent = node.name;

      const tag = document.createElement("span");
      tag.className = "node-pill-tag";
      tag.textContent = node.shortTag;

      labelWrap.append(title, tag);
      btn.append(idx, labelWrap);

      btn.addEventListener("pointerenter", () => this.setHover(node.id));
      btn.addEventListener("pointerleave", () => {
        if (this.hoveredId === node.id) this.setHover(null);
      });
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.onSelectNode?.(node.id);
      });

      this.labelsContainer.append(btn);
      this.labelButtons.set(node.id, btn);
    });
  }

  bindEvents() {
    const onPointerDown = (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      this.dragState.active = true;
      this.dragState.startX = e.clientX;
      this.dragState.startY = e.clientY;
      this.dragState.lastX = e.clientX;
      this.dragState.lastY = e.clientY;
      this.dragState.distance = 0;
      this.dragState.ignited = false;
      this.canvas.classList.add("is-grabbing");

      if (this.activeId === "hub") {
        window.clearTimeout(this.dragState.holdTimer);
        this.dragState.holdTimer = window.setTimeout(() => {
          if (this.dragState.active && this.dragState.distance < 10) {
            this.dragState.ignited = true;
            this.triggerPulse("about");
            this.onIgnite?.();
          }
        }, 480);
      }
    };

    const onPointerMove = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.pointerNDC.set(
        ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
        -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1,
      );
      this.pointerNorm.x = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      this.pointerNorm.y = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;

      if (this.dragState.active) {
        const dx = e.clientX - this.dragState.lastX;
        const dy = e.clientY - this.dragState.lastY;
        this.dragState.lastX = e.clientX;
        this.dragState.lastY = e.clientY;
        this.dragState.distance += Math.hypot(dx, dy);

        this.camTargetSpherical.theta -= dx * 0.0055;
        this.camTargetSpherical.phi = clamp(this.camTargetSpherical.phi - dy * 0.0048, 0.58, 2.52);
        return;
      }

      if (e.pointerType !== "touch" && !this.useFallback2D) {
        const hit = this.pickNode();
        this.setHover(hit);
      } else if (e.pointerType !== "touch" && this.useFallback2D) {
        const hit = this.pickNode2D(e.clientX - rect.left, e.clientY - rect.top);
        this.setHover(hit);
      }
    };

    const onPointerUp = (e) => {
      window.clearTimeout(this.dragState.holdTimer);
      if (!this.dragState.active) return;
      this.dragState.active = false;
      this.canvas.classList.remove("is-grabbing");

      if (this.dragState.distance < 8 && !this.dragState.ignited) {
        const rect = this.canvas.getBoundingClientRect();
        this.pointerNDC.set(
          ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
          -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1,
        );
        const hit = this.useFallback2D
          ? this.pickNode2D(e.clientX - rect.left, e.clientY - rect.top)
          : this.pickNode();
        if (hit) {
          this.onSelectNode?.(hit);
        }
      }
    };

    const onWheel = (e) => {
      if (this.activeId !== "hub") return;
      e.preventDefault();
      const base = this.getHubRadius();
      this.camTargetSpherical.radius = clamp(
        this.camTargetSpherical.radius + e.deltaY * 0.008,
        Math.max(7.2, base - 4.2),
        base + 4.5,
      );
    };

    this.canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    this.canvas.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("resize", () => this.resize());

    this._cleanup = () => {
      this.canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      this.canvas.removeEventListener("wheel", onWheel);
    };
  }

  pickNode() {
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const meshes = [];
    this.nodeItems.forEach((item) => meshes.push(item.hitMesh));
    const hits = this.raycaster.intersectObjects(meshes, false);
    if (!hits.length) return null;
    return hits[0].object.userData.nodeId || null;
  }

  pickNode2D(px, py) {
    let best = null;
    let minDist = 42;
    const v = new THREE.Vector3();
    this.nodeItems.forEach((item) => {
      v.copy(item.currentPos).project(this.camera);
      if (v.z > 1) return;
      const sx = (v.x * 0.5 + 0.5) * this.width;
      const sy = (-v.y * 0.5 + 0.5) * this.height;
      const d = Math.hypot(sx - px, sy - py);
      if (d < minDist) {
        minDist = d;
        best = item.node.id;
      }
    });
    return best;
  }

  setHover(nodeId) {
    if (this.hoveredId === nodeId) return;
    this.hoveredId = nodeId;
    this.canvas.style.cursor = nodeId ? "pointer" : "";
    this.labelButtons.forEach((btn, id) => {
      btn.classList.toggle("is-hovered", id === nodeId);
    });
    this.onHoverNode?.(nodeId);
  }

  triggerPulse(originId = "about") {
    const item = this.nodeItems.get(originId);
    if (item) {
      this.pulseWave.origin.copy(item.currentPos);
    } else {
      this.pulseWave.origin.set(0, 0, 0);
    }
    this.pulseWave.active = true;
    this.pulseWave.time = 0;
  }

  focusNode(nodeId) {
    this.activeId = nodeId || "hub";
    this.labelButtons.forEach((btn, id) => {
      btn.classList.toggle("is-active", id === this.activeId);
    });

    if (this.activeId === "hub") {
      this.camTargetSpherical.radius = this.getHubRadius();
      this.lookTargetGoal.set(0, -0.2, 0);
      if (this.width >= 880) {
        this.viewOffsetGoal.set(-1.15, 0.08, 0);
      } else {
        this.viewOffsetGoal.set(0, 0.55, 0);
      }
      return;
    }

    const item = this.nodeItems.get(this.activeId);
    if (!item) return;

    this.triggerPulse(this.activeId);
    this.lookTargetGoal.copy(item.basePos);

    if (this.activeId === "about") {
      this.camTargetSpherical.radius = this.width < 880 ? 5.8 : 5.0;
    } else {
      // Swing camera smoothly to face the node from outward-front angle
      const dir = item.basePos.clone().normalize();
      if (dir.lengthSq() > 0.01) {
        const targetTheta = Math.atan2(dir.x, dir.z) + 0.35;
        const delta = Math.atan2(
          Math.sin(targetTheta - this.camTargetSpherical.theta),
          Math.cos(targetTheta - this.camTargetSpherical.theta),
        );
        this.camTargetSpherical.theta += delta;
        this.camTargetSpherical.phi = clamp(Math.acos(clamp(dir.y, -0.6, 0.6)) + 0.06, 0.9, 2.0);
      }
      this.camTargetSpherical.radius = this.width < 880 ? 5.0 : 4.35;
    }

    // Offset framing so the 3D artifact sits cleanly beside/above the spatial room
    if (this.width >= 880) {
      this.viewOffsetGoal.set(1.1, 0.08, 0);
    } else {
      this.viewOffsetGoal.set(0, -0.78, 0);
    }
  }

  resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.camera.aspect = this.width / Math.max(1, this.height);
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

    if (this.dustUniforms) this.dustUniforms.uPixelRatio.value = dpr;
    if (this.pulseUniforms) this.pulseUniforms.uPixelRatio.value = dpr;

    if (this.activeId === "hub") {
      this.camTargetSpherical.radius = this.getHubRadius();
      if (this.width >= 880) {
        this.viewOffsetGoal.set(-1.15, 0.08, 0);
      } else {
        this.viewOffsetGoal.set(0, 0.55, 0);
      }
    } else if (this.width >= 880) {
      this.viewOffsetGoal.set(0.95, 0.05, 0);
    } else {
      this.viewOffsetGoal.set(0, -0.78, 0);
    }
  }

  updateCamera(dt, elapsed) {
    // Gentle resting orbital rotation on hub
    if (!this.reducedMotion && !this.dragState.active && !this.hoveredId && this.activeId === "hub") {
      this.camTargetSpherical.theta += dt * 0.055;
    } else if (!this.reducedMotion && !this.dragState.active && this.activeId !== "hub") {
      this.camTargetSpherical.theta += dt * 0.04;
    }

    const dampRate = this.reducedMotion ? 30 : this.dragState.active ? 16 : 5.2;
    this.camSpherical.theta = damp(this.camSpherical.theta, this.camTargetSpherical.theta, dampRate, dt);
    this.camSpherical.phi = damp(this.camSpherical.phi, this.camTargetSpherical.phi, dampRate, dt);
    this.camSpherical.radius = damp(this.camSpherical.radius, this.camTargetSpherical.radius, dampRate, dt);

    this.lookTarget.x = damp(this.lookTarget.x, this.lookTargetGoal.x, 5.2, dt);
    this.lookTarget.y = damp(this.lookTarget.y, this.lookTargetGoal.y, 5.2, dt);
    this.lookTarget.z = damp(this.lookTarget.z, this.lookTargetGoal.z, 5.2, dt);

    this.viewOffset.x = damp(this.viewOffset.x, this.viewOffsetGoal.x, 5.2, dt);
    this.viewOffset.y = damp(this.viewOffset.y, this.viewOffsetGoal.y, 5.2, dt);

    const parallaxX = this.reducedMotion ? 0 : this.pointerNorm.x * (this.activeId === "hub" ? 0.35 : 0.14);
    const parallaxY = this.reducedMotion ? 0 : -this.pointerNorm.y * (this.activeId === "hub" ? 0.25 : 0.1);

    const rel = sphericalToVec3(
      this.camSpherical.theta + parallaxX * 0.08,
      this.camSpherical.phi + parallaxY * 0.05,
      this.camSpherical.radius,
    );
    this.camera.position.copy(this.lookTarget).add(rel);
    this.camera.lookAt(this.lookTarget);
    this.camera.updateMatrixWorld();

    // Apply subtle screen-space camera offset so focused sculpture pairs next to drawer/sheet
    if (this.viewOffset.lengthSq() > 0.0001) {
      const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrix, 0);
      const up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrix, 1);
      const shift = right.multiplyScalar(this.viewOffset.x).add(up.multiplyScalar(this.viewOffset.y));
      this.camera.position.add(shift);
      this.camera.lookAt(this.lookTarget.clone().add(shift));
      this.camera.updateMatrixWorld();
    }

    if (this.dustPoints && !this.reducedMotion) {
      this.dustPoints.rotation.y = elapsed * 0.012;
      this.dustUniforms.uTime.value = elapsed;
    }
    if (this.pulseUniforms) {
      this.pulseUniforms.uTime.value = elapsed;
    }
  }

  updateNodesAndEdges(dt, elapsed) {
    if (this.introProgress < 1) {
      this.introProgress = Math.min(1, this.introProgress + dt * 1.15);
    }

    if (this.pulseWave.active) {
      this.pulseWave.time += dt;
      if (this.pulseWave.time > 2.2) {
        this.pulseWave.active = false;
      }
    }

    const focusKey = this.hoveredId || (this.activeId !== "hub" ? this.activeId : null);

    this.nodeItems.forEach((item, id) => {
      const isFocused = focusKey === id;
      const isSelected = this.activeId === id;
      const isConnected =
        focusKey &&
        ((this.nodeItems.get(focusKey)?.node.connections || []).includes(id) ||
          (item.node.connections || []).includes(focusKey));

      // Gentle cosmic hover float
      const floatY =
        this.reducedMotion || id === "about"
          ? 0
          : Math.sin(elapsed * 0.85 + item.node.orbit.floatPhase) * 0.16;
      const floatX =
        this.reducedMotion || id === "about"
          ? 0
          : Math.cos(elapsed * 0.65 + item.node.orbit.floatPhase) * 0.09;

      item.currentPos.set(item.basePos.x + floatX, item.basePos.y + floatY, item.basePos.z);
      item.group.position.copy(item.currentPos);

      // Wave shockwave response
      let waveBoost = 0;
      if (this.pulseWave.active) {
        const dist = item.currentPos.distanceTo(this.pulseWave.origin);
        const front = this.pulseWave.time * 7.2;
        const delta = Math.abs(dist - front);
        if (delta < 1.6) {
          waveBoost = (1 - delta / 1.6) * 0.35;
        }
      }

      const introBloom = Math.min(1, Math.max(0.001, this.introProgress * 1.25 - (id === "about" ? 0 : 0.12)));
      const targetScale =
        (isSelected ? 1.38 : isFocused ? 1.28 : focusKey && !isConnected ? 0.82 : 1.0) * introBloom + waveBoost;

      item.scale = damp(item.scale, targetScale, 9.5, dt);
      item.group.scale.setScalar(item.scale);

      // Spin sculpture gently
      if (!this.reducedMotion) {
        const spinSpeed = isFocused || isSelected ? 0.52 : 0.22;
        item.spinGroup.rotation.y += dt * spinSpeed;
        item.spinGroup.rotation.x = Math.sin(elapsed * 0.4 + item.node.orbit.floatPhase) * 0.16;
      }

      // Opacity & halo intensity
      const targetHalo = isSelected ? 0.68 : isFocused ? 0.6 : focusKey && !isConnected ? 0.14 : 0.34;
      item.haloMat.uniforms.uIntensity.value =
        damp(item.haloMat.uniforms.uIntensity.value, targetHalo + waveBoost, 8, dt);

      const targetWire = isFocused || isSelected ? 0.78 : focusKey && !isConnected ? 0.18 : 0.42;
      item.wireMat.opacity = damp(item.wireMat.opacity, targetWire, 8, dt);
      item.coreMat.opacity = damp(
        item.coreMat.opacity,
        focusKey && !isConnected && !isSelected ? 0.45 : 0.94,
        8,
        dt,
      );
    });

    // Update synaptic lines & pulse particles
    const posAttr = this.edgeGeo.getAttribute("position");
    const colAttr = this.edgeGeo.getAttribute("color");

    this.edgeSegments.forEach((seg, i) => {
      posAttr.setXYZ(i * 2, seg.aPos.x, seg.aPos.y, seg.aPos.z);
      posAttr.setXYZ(i * 2 + 1, seg.bPos.x, seg.bPos.y, seg.bPos.z);

      const activeEdge = focusKey && (seg.aId === focusKey || seg.bId === focusKey);
      const goal = activeEdge ? 0.78 : focusKey ? 0.04 : 0.16;
      seg.brightness = damp(seg.brightness, goal, 7.5, dt);

      const pulseBoost = this.pulseWave.active ? 0.15 : 0;
      const b = clamp(seg.brightness + pulseBoost, 0, 1);
      const r = seg.color.r * b;
      const g = seg.color.g * b;
      const bl = seg.color.b * b;
      colAttr.setXYZ(i * 2, r, g, bl);
      colAttr.setXYZ(i * 2 + 1, r, g, bl);
    });
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;

    const pulsePosAttr = this.pulseGeo.getAttribute("position");
    const pulseAlphaAttr = this.pulseGeo.getAttribute("aAlpha");
    this.pulses.forEach((p, i) => {
      if (!this.reducedMotion) {
        p.progress += dt * p.speed;
        if (p.progress > 1) {
          p.progress = 0;
          p.edgeIndex = (p.edgeIndex + 1 + Math.floor(Math.random() * 2)) % Math.max(1, this.edgeSegments.length);
          p.reverse = Math.random() > 0.5;
        }
      }
      const seg = this.edgeSegments[p.edgeIndex];
      if (!seg) return;
      const t = p.reverse ? 1 - p.progress : p.progress;
      const x = seg.aPos.x + (seg.bPos.x - seg.aPos.x) * t;
      const y = seg.aPos.y + (seg.bPos.y - seg.aPos.y) * t;
      const z = seg.aPos.z + (seg.bPos.z - seg.aPos.z) * t;
      pulsePosAttr.setXYZ(i, x, y, z);
      pulseAlphaAttr.setX(i, Math.sin(p.progress * Math.PI) * (this.activeId === "hub" ? 0.9 : 0.45));
    });
    pulsePosAttr.needsUpdate = true;
    pulseAlphaAttr.needsUpdate = true;
  }

  updateProjectedLabels() {
    const projected = [];
    const vec = new THREE.Vector3();
    const isHub = this.activeId === "hub";
    const introRect = isHub ? document.getElementById("hub-intro")?.getBoundingClientRect() : null;

    this.nodeItems.forEach((item, id) => {
      const btn = this.labelButtons.get(id);
      if (!btn) return;

      vec.copy(item.currentPos).project(this.camera);
      const visible = vec.z <= 1 && this.introProgress > 0.25;
      const rawX = (vec.x * 0.5 + 0.5) * this.width;
      const rawY = (-vec.y * 0.5 + 0.5) * this.height;

      // In room mode, hide non-active labels so they never fight with the drawer
      if (!isHub && id !== this.activeId) {
        btn.style.opacity = "0";
        btn.style.pointerEvents = "none";
        return;
      }

      if (!visible) {
        btn.style.opacity = "0";
        btn.style.pointerEvents = "none";
        return;
      }

      const padX = this.width < 600 ? 78 : 96;
      const padTop = 94;
      const padBottom = 112;
      const x = clamp(rawX, padX, this.width - padX);
      let ny = clamp(rawY + (id === "about" ? 42 : 34), padTop, this.height - padBottom);

      // Keep clear of the quiet hub intro anchor
      if (introRect && x - 72 < introRect.right + 18 && ny < introRect.bottom + 18) {
        ny = introRect.bottom + 20;
      }

      // Gentle collision nudge against already placed labels
      for (const prev of projected) {
        if (Math.abs(prev.x - x) < 118 && Math.abs(prev.y - ny) < 38) {
          ny = prev.y + 40;
        }
      }
      ny = clamp(ny, padTop, this.height - padBottom);
      projected.push({ id, x, y: ny });

      btn.style.transform = `translate3d(${x.toFixed(1)}px, ${ny.toFixed(1)}px, 0) translate(-50%, 0)`;
      btn.style.opacity = !isHub && id === this.activeId ? "0" : String(Math.min(1, (this.introProgress - 0.25) * 1.4));
      btn.style.pointerEvents = isHub ? "auto" : "none";
    });
  }

  renderFallback2D() {
    const ctx = this.ctx2d;
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);

    const v = new THREE.Vector3();
    const projectPt = (pt) => {
      v.copy(pt).project(this.camera);
      return {
        x: (v.x * 0.5 + 0.5) * this.width,
        y: (-v.y * 0.5 + 0.5) * this.height,
        z: v.z,
      };
    };

    // Draw dust points
    const dustPos = this.dustGeo.getAttribute("position");
    const dustCol = this.dustGeo.getAttribute("color");
    for (let i = 0; i < dustPos.count; i++) {
      const p = projectPt(new THREE.Vector3(dustPos.getX(i), dustPos.getY(i), dustPos.getZ(i)));
      if (p.z > 1) continue;
      ctx.fillStyle = `rgba(244, 239, 230, 0.24)`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw synaptic lines
    this.edgeSegments.forEach((seg) => {
      const a = projectPt(seg.aPos);
      const b = projectPt(seg.bPos);
      if (a.z > 1 || b.z > 1) return;
      ctx.strokeStyle = `rgba(${Math.round(seg.color.r * 255)}, ${Math.round(seg.color.g * 255)}, ${Math.round(seg.color.b * 255)}, ${clamp(seg.brightness * 1.4, 0.08, 0.85)})`;
      ctx.lineWidth = seg.brightness > 0.4 ? 1.5 : 0.9;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    });

    // Draw traveling pulses
    this.pulses.forEach((p) => {
      const seg = this.edgeSegments[p.edgeIndex];
      if (!seg) return;
      const t = p.reverse ? 1 - p.progress : p.progress;
      const pt = new THREE.Vector3().lerpVectors(seg.aPos, seg.bPos, t);
      const sp = projectPt(pt);
      if (sp.z > 1) return;
      ctx.fillStyle = "#f4efe6";
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    });

    // Draw nodes sorted back to front
    const items = [...this.nodeItems.values()]
      .map((item) => {
        const sp = projectPt(item.currentPos);
        const dist = this.camera.position.distanceTo(item.currentPos);
        return { item, sp, dist };
      })
      .sort((a, b) => b.dist - a.dist);

    items.forEach(({ item, sp, dist }) => {
      if (sp.z > 1) return;
      const r = clamp((item.node.id === "about" ? 260 : 185) / Math.max(2, dist), 10, 74) * item.scale;
      const grad = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, r * 2.1);
      grad.addColorStop(0, item.node.accent);
      grad.addColorStop(0.35, `${item.node.accent}55`);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, r * 2.1, 0, Math.PI * 2);
      ctx.fill();

      // Wireframe orbital ring
      ctx.strokeStyle = item.node.accent2 || item.node.accent;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.y, r * 1.15, r * 0.45, item.spinGroup.rotation.y * 0.5, 0, Math.PI * 2);
      ctx.stroke();

      // Inner facet core
      ctx.fillStyle = "#fff8ef";
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  animate = () => {
    if (this.disposed) return;
    requestAnimationFrame(this.animate);
    if (document.hidden || this.paused) return;

    const dt = Math.min(0.05, this.clock.getDelta() || 0.016);
    const elapsed = this.clock.elapsedTime;

    this.updateCamera(dt, elapsed);
    this.updateNodesAndEdges(dt, elapsed);
    this.updateProjectedLabels();

    if (this.useFallback2D) {
      this.renderFallback2D();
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
