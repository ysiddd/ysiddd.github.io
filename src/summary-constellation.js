import * as THREE from "../assets/vendor/three.module.min.js";

const HALO_VERT = `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const HALO_FRAG = `
  uniform vec3 uColor;
  uniform float uStrength;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    float softness = pow(max(dot(normalize(vNormal), normalize(vViewDir)), 0.0), 3.0);
    gl_FragColor = vec4(uColor, softness * uStrength);
  }
`;

const PULSE_VERT = `
  attribute float aStrength;
  uniform float uPixelRatio;
  varying float vStrength;
  void main() {
    vStrength = aStrength;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = 6.0 * uPixelRatio;
  }
`;

const PULSE_FRAG = `
  uniform vec3 uColor;
  varying float vStrength;
  void main() {
    float radius = length(gl_PointCoord - vec2(0.5)) * 2.0;
    float glow = exp(-radius * radius * 5.8) * (1.0 - smoothstep(0.75, 1.0, radius));
    gl_FragColor = vec4(uColor, glow * vStrength);
  }
`;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function damp(curr, target, lambda, dt) {
  return curr + (target - curr) * (1 - Math.exp(-lambda * dt));
}

function fibonacciPoint(i, n, r) {
  const y = 1 - ((i + 0.5) / Math.max(1, n)) * 2;
  const rad = Math.sqrt(Math.max(0, 1 - y * y));
  const theta = i * Math.PI * (3 - Math.sqrt(5));
  return new THREE.Vector3(Math.cos(theta) * rad * r, y * r, Math.sin(theta) * rad * r);
}

function computeConstellationLayout(nodes) {
  const positions = new Map();
  const roots = nodes.filter((n) => !n.parentId);
  roots.forEach((n) => positions.set(n.id, new THREE.Vector3(0, 0, 0)));

  const modules = nodes
    .filter((n) => roots.some((r) => r.id === n.parentId))
    .sort((a, b) => a.id.localeCompare(b.id));

  modules.forEach((mod, idx) => {
    const modPos = fibonacciPoint(idx, modules.length, 3.1);
    positions.set(mod.id, modPos);

    const children = nodes
      .filter((n) => n.parentId === mod.id)
      .sort((a, b) => a.id.localeCompare(b.id));

    children.forEach((child, cIdx) => {
      const local = fibonacciPoint(cIdx, children.length, 1.18);
      positions.set(child.id, modPos.clone().add(local));
    });
  });

  nodes.forEach((n, idx) => {
    if (!positions.has(n.id)) {
      positions.set(n.id, fibonacciPoint(idx, nodes.length, 3.9));
    }
  });

  return positions;
}

export class SummaryConstellationScene {
  constructor({
    canvas,
    labelsContainer,
    tooltipEl,
    graph,
    reducedMotion = false,
    onSelectNode,
    onHoverNode,
  }) {
    this.canvas = canvas;
    this.labelsContainer = labelsContainer;
    this.tooltipEl = tooltipEl;
    this.graph = graph;
    this.reducedMotion = reducedMotion;
    this.onSelectNode = onSelectNode;
    this.onHoverNode = onHoverNode;

    this.width = canvas.clientWidth || window.innerWidth;
    this.height = canvas.clientHeight || 620;
    this.inView = true;
    this.disposed = false;
    this.useFallback2D = false;

    this.selectedId = null;
    this.hoveredId = null;
    this.autoRotate = true;

    this.camSpherical = {
      theta: 0.4,
      phi: 1.44,
      radius: this.getDefaultRadius(),
    };
    this.camGoal = { ...this.camSpherical };
    this.lookTarget = new THREE.Vector3(0, 0, 0);
    this.lookGoal = new THREE.Vector3(0, 0, 0);

    this.pointerNDC = new THREE.Vector2(-99, -99);
    this.drag = { active: false, lastX: 0, lastY: 0, distance: 0 };

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, this.width / Math.max(1, this.height), 0.1, 100);
    this.raycaster = new THREE.Raycaster();
    this.clock = new THREE.Clock();

    this.positions = computeConstellationLayout(this.graph.nodes);
    this.nodeMap = new Map(this.graph.nodes.map((n) => [n.id, n]));
    this.nodeMeshes = [];
    this.labelEls = new Map();
    this.wireBeacons = [];
    this.edgeSegments = [];

    this.buildGraph();
    this.initRenderer();
    this.buildLabels();
    this.bindEvents();
    this.resize();
    this.animate();
  }

  getDefaultRadius() {
    if (this.width < 600) return 12.6;
    if (this.width < 960) return 11.4;
    return 10.8;
  }

  buildGraph() {
    const coreGeo = new THREE.SphereGeometry(1, 14, 12);
    const haloGeo = new THREE.SphereGeometry(1, 18, 14);
    const hitGeo = new THREE.SphereGeometry(0.32, 8, 8);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });

    const lavColor = new THREE.Color("#b49cff");
    const ivoryColor = new THREE.Color("#f6f4fb");

    this.starData = this.graph.nodes.map((node) => {
      const pos = this.positions.get(node.id);
      const baseSize =
        node.type === "repository"
          ? 0.095
          : node.type === "module"
            ? 0.068
            : node.type === "entry"
              ? 0.056
              : 0.032;

      const isAccent = node.type === "repository" || node.type === "module" || node.type === "entry";
      const starCol = isAccent ? lavColor.clone() : ivoryColor.clone();

      const coreMat = new THREE.MeshBasicMaterial({
        color: starCol.clone(),
        transparent: true,
        opacity: 0.95,
      });
      const core = new THREE.Mesh(coreGeo, coreMat);
      core.position.copy(pos);
      core.scale.setScalar(baseSize);

      const haloMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uColor: { value: starCol.clone() },
          uStrength: { value: isAccent ? 0.34 : 0.2 },
        },
        vertexShader: HALO_VERT,
        fragmentShader: HALO_FRAG,
      });
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.position.copy(pos);
      halo.scale.setScalar(baseSize * 2.8);

      const hit = new THREE.Mesh(hitGeo, hitMat);
      hit.position.copy(pos);
      hit.userData.nodeId = node.id;

      this.scene.add(core, halo, hit);
      this.nodeMeshes.push(hit);

      // Kerago-style delicate rotating wireframe polyhedra / orbital rings on hubs
      if (node.type === "repository" || node.type === "module") {
        const cageGeo =
          node.type === "repository"
            ? new THREE.IcosahedronGeometry(0.32, 0)
            : new THREE.OctahedronGeometry(0.21, 0);
        const cageMat = new THREE.MeshBasicMaterial({
          color: 0xb49cff,
          wireframe: true,
          transparent: true,
          opacity: node.type === "repository" ? 0.36 : 0.28,
        });
        const cage = new THREE.Mesh(cageGeo, cageMat);
        cage.position.copy(pos);
        this.scene.add(cage);

        let ring = null;
        if (node.type === "repository" || node.id === "mod-craft" || node.id === "mod-research") {
          ring = new THREE.Mesh(
            new THREE.TorusGeometry(node.type === "repository" ? 0.46 : 0.28, 0.005, 6, 48),
            new THREE.MeshBasicMaterial({
              color: 0xdcd1ff,
              transparent: true,
              opacity: 0.26,
            }),
          );
          ring.position.copy(pos);
          ring.rotation.set(Math.PI / 2.7, 0.4, 0);
          this.scene.add(ring);
        }

        this.wireBeacons.push({
          id: node.id,
          cage,
          cageMat,
          ring,
          speed: node.type === "repository" ? 0.25 : 0.35 + Math.random() * 0.15,
        });
      }

      return {
        node,
        pos,
        baseSize,
        starCol,
        core,
        coreMat,
        halo,
        haloMat,
        currentAlpha: 1,
      };
    });

    // Synaptic edges
    this.edgeSegments = this.graph.edges
      .map(([aId, bId, kind]) => {
        const a = this.positions.get(aId);
        const b = this.positions.get(bId);
        if (!a || !b) return null;
        return {
          aId,
          bId,
          a,
          b,
          kind,
          brightness: kind === "imports" ? 0.24 : 0.11,
        };
      })
      .filter(Boolean);

    const linePos = new Float32Array(this.edgeSegments.length * 6);
    const lineCol = new Float32Array(this.edgeSegments.length * 6);
    this.edgeSegments.forEach((seg, i) => {
      linePos[i * 6] = seg.a.x;
      linePos[i * 6 + 1] = seg.a.y;
      linePos[i * 6 + 2] = seg.a.z;
      linePos[i * 6 + 3] = seg.b.x;
      linePos[i * 6 + 4] = seg.b.y;
      linePos[i * 6 + 5] = seg.b.z;
    });
    this.edgeGeo = new THREE.BufferGeometry();
    this.edgeGeo.setAttribute("position", new THREE.BufferAttribute(linePos, 3));
    this.edgeGeo.setAttribute("color", new THREE.BufferAttribute(lineCol, 3));
    this.scene.add(
      new THREE.LineSegments(
        this.edgeGeo,
        new THREE.LineBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0.88,
          depthWrite: false,
        }),
      ),
    );

    // RepoMentor-style traveling trail + pulse sparks along edges
    this.pulseCount = 8;
    this.pulses = Array.from({ length: this.pulseCount }, (_, idx) => ({
      edgeIndex: (idx * 3) % Math.max(1, this.edgeSegments.length),
      progress: idx / this.pulseCount,
      speed: 0.28 + (idx % 3) * 0.08,
      reverse: idx % 2 === 1,
    }));

    const trailPos = new Float32Array(this.pulseCount * 6);
    const trailCol = new Float32Array(this.pulseCount * 6);
    this.trailGeo = new THREE.BufferGeometry();
    this.trailGeo.setAttribute("position", new THREE.BufferAttribute(trailPos, 3));
    this.trailGeo.setAttribute("color", new THREE.BufferAttribute(trailCol, 3));
    this.scene.add(
      new THREE.LineSegments(
        this.trailGeo,
        new THREE.LineBasicMaterial({
          vertexColors: true,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      ),
    );

    const pPos = new Float32Array(this.pulseCount * 3);
    const pStr = new Float32Array(this.pulseCount);
    this.pulseGeo = new THREE.BufferGeometry();
    this.pulseGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    this.pulseGeo.setAttribute("aStrength", new THREE.BufferAttribute(pStr, 1));
    this.pulseUniforms = {
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uColor: { value: new THREE.Color("#e8e0ff") },
    };
    this.scene.add(
      new THREE.Points(
        this.pulseGeo,
        new THREE.ShaderMaterial({
          uniforms: this.pulseUniforms,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          vertexShader: PULSE_VERT,
          fragmentShader: PULSE_FRAG,
        }),
      ),
    );

    // Subtle deep background stars
    const bgCount = 240;
    const bgPos = new Float32Array(bgCount * 3);
    for (let i = 0; i < bgCount; i++) {
      const r = 9 + Math.random() * 16;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      bgPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      bgPos[i * 3 + 1] = r * Math.cos(ph);
      bgPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    }
    const bgGeo = new THREE.BufferGeometry();
    bgGeo.setAttribute("position", new THREE.BufferAttribute(bgPos, 3));
    this.bgStars = new THREE.Points(
      bgGeo,
      new THREE.PointsMaterial({
        color: 0xb49cff,
        size: 0.04,
        transparent: true,
        opacity: 0.25,
      }),
    );
    this.scene.add(this.bgStars);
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

  buildLabels() {
    this.labelsContainer.replaceChildren();
    this.graph.nodes
      .filter((n) => ["repository", "module", "entry"].includes(n.type))
      .forEach((n) => {
        const span = document.createElement("button");
        span.type = "button";
        span.className = `c-label c-label--${n.type}`;
        span.textContent = n.label;
        span.addEventListener("pointerenter", () => this.setHover(n.id));
        span.addEventListener("pointerleave", () => {
          if (this.hoveredId === n.id) this.setHover(null);
        });
        span.addEventListener("click", (e) => {
          e.stopPropagation();
          this.selectNode(n.id);
        });
        this.labelsContainer.append(span);
        this.labelEls.set(n.id, span);
      });
  }

  bindEvents() {
    const section = this.canvas.closest("section") || this.canvas;
    const observer = new IntersectionObserver(
      (entries) => {
        this.inView = entries.some((entry) => entry.isIntersecting);
      },
      { threshold: 0.01 },
    );
    observer.observe(section);

    const onPointerDown = (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      this.drag.active = true;
      this.drag.lastX = e.clientX;
      this.drag.lastY = e.clientY;
      this.drag.distance = 0;
      this.canvas.classList.add("is-grabbing");
    };

    const onPointerMove = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.pointerNDC.set(
        ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
        -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1,
      );

      if (this.drag.active) {
        const dx = e.clientX - this.drag.lastX;
        const dy = e.clientY - this.drag.lastY;
        this.drag.lastX = e.clientX;
        this.drag.lastY = e.clientY;
        this.drag.distance += Math.hypot(dx, dy);
        this.camGoal.theta -= dx * 0.0052;
        this.camGoal.phi = clamp(this.camGoal.phi - dy * 0.0046, 0.45, 2.68);
        return;
      }

      if (e.pointerType !== "touch") {
        const hit = this.pickNode(e.clientX - rect.left, e.clientY - rect.top);
        this.setHover(hit);
      }
    };

    const onPointerUp = (e) => {
      if (!this.drag.active) return;
      this.drag.active = false;
      this.canvas.classList.remove("is-grabbing");

      if (this.drag.distance < 8) {
        const rect = this.canvas.getBoundingClientRect();
        this.pointerNDC.set(
          ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
          -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1,
        );
        const hit = this.pickNode(e.clientX - rect.left, e.clientY - rect.top);
        this.selectNode(hit);
      }
    };

    this.canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    window.addEventListener("resize", () => this.resize());

    this._cleanup = () => {
      observer.disconnect();
      this.canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }

  pickNode(px, py) {
    if (!this.useFallback2D) {
      this.raycaster.setFromCamera(this.pointerNDC, this.camera);
      const hits = this.raycaster.intersectObjects(this.nodeMeshes, false);
      if (hits.length) return hits[0].object.userData.nodeId;
    }
    let best = null;
    let bestDist = 28;
    const v = new THREE.Vector3();
    for (const s of this.starData) {
      v.copy(s.pos).project(this.camera);
      if (v.z > 1) continue;
      const sx = (v.x * 0.5 + 0.5) * this.width;
      const sy = (-v.y * 0.5 + 0.5) * this.height;
      const d = Math.hypot(sx - px, sy - py);
      if (d < bestDist) {
        bestDist = d;
        best = s.node.id;
      }
    }
    return best;
  }

  setHover(nodeId) {
    if (this.hoveredId === nodeId) return;
    this.hoveredId = nodeId;
    this.canvas.style.cursor = nodeId ? "pointer" : "grab";
    if (this.tooltipEl) {
      if (nodeId) {
        const n = this.nodeMap.get(nodeId);
        this.tooltipEl.replaceChildren();
        const strong = document.createElement("strong");
        strong.textContent = n.label;
        const span = document.createElement("span");
        span.textContent = `${n.type} · ${n.path}`;
        this.tooltipEl.append(strong, span);
        this.tooltipEl.hidden = false;
      } else {
        this.tooltipEl.hidden = true;
      }
    }
    this.onHoverNode?.(nodeId);
  }

  selectNode(nodeId) {
    this.selectedId = nodeId;
    if (!nodeId) {
      this.resetCamera();
      this.onSelectNode?.(null);
      return;
    }
    const pos = this.positions.get(nodeId);
    if (pos) {
      this.lookGoal.copy(pos).multiplyScalar(0.45);
      this.camGoal.radius = this.width < 680 ? 7.8 : 6.4;
    }
    this.onSelectNode?.(nodeId);
  }

  resetCamera() {
    this.selectedId = null;
    this.lookGoal.set(0, 0, 0);
    this.camGoal.radius = this.getDefaultRadius();
  }

  setAutoRotate(val) {
    this.autoRotate = Boolean(val);
  }

  getConnectedSet(nodeId) {
    const set = new Set();
    if (!nodeId) return set;
    set.add(nodeId);
    this.edgeSegments.forEach((e) => {
      if (e.aId === nodeId) set.add(e.bId);
      if (e.bId === nodeId) set.add(e.aId);
    });
    return set;
  }

  resize() {
    const parent = this.canvas.parentElement;
    this.width = parent?.clientWidth || window.innerWidth;
    this.height = parent?.clientHeight || 620;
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
    if (this.pulseUniforms) this.pulseUniforms.uPixelRatio.value = dpr;
    if (!this.selectedId) {
      this.camGoal.radius = this.getDefaultRadius();
    }
  }

  updateFrame(dt, elapsed) {
    if (!this.reducedMotion && this.autoRotate && !this.drag.active && !this.hoveredId && !this.selectedId) {
      this.camGoal.theta += dt * 0.04;
    }

    const r = this.reducedMotion ? 20 : this.drag.active ? 16 : 5.2;
    this.camSpherical.theta = damp(this.camSpherical.theta, this.camGoal.theta, r, dt);
    this.camSpherical.phi = damp(this.camSpherical.phi, this.camGoal.phi, r, dt);
    this.camSpherical.radius = damp(this.camSpherical.radius, this.camGoal.radius, r, dt);
    this.lookTarget.x = damp(this.lookTarget.x, this.lookGoal.x, 5.2, dt);
    this.lookTarget.y = damp(this.lookTarget.y, this.lookGoal.y, 5.2, dt);
    this.lookTarget.z = damp(this.lookTarget.z, this.lookGoal.z, 5.2, dt);

    const sinP = Math.sin(this.camSpherical.phi);
    this.camera.position.set(
      this.lookTarget.x + this.camSpherical.radius * sinP * Math.sin(this.camSpherical.theta),
      this.lookTarget.y + this.camSpherical.radius * Math.cos(this.camSpherical.phi),
      this.lookTarget.z + this.camSpherical.radius * sinP * Math.cos(this.camSpherical.theta),
    );
    this.camera.lookAt(this.lookTarget);
    this.camera.updateMatrixWorld();

    const focus = this.hoveredId || this.selectedId;
    const connected = this.getConnectedSet(focus);

    // Stars + halos
    this.starData.forEach((s) => {
      const isFocus = focus === s.node.id;
      const isRel = !focus || connected.has(s.node.id);
      const goalAlpha = isFocus ? 1.0 : isRel ? 0.88 : 0.14;
      s.currentAlpha = damp(s.currentAlpha, goalAlpha, 8.0, dt);

      const scaleBoost = isFocus ? 1.48 : 1.0;
      s.core.scale.setScalar(s.baseSize * scaleBoost);
      s.halo.scale.setScalar(s.baseSize * scaleBoost * 2.9);
      s.coreMat.opacity = s.currentAlpha;
      s.haloMat.uniforms.uStrength.value = (isFocus ? 0.45 : isRel ? 0.25 : 0.05) * s.currentAlpha;
    });

    // Kerago wireframe beacons
    this.wireBeacons.forEach((b) => {
      if (!this.reducedMotion) {
        b.cage.rotation.y += dt * b.speed;
        b.cage.rotation.x += dt * b.speed * 0.45;
        if (b.ring) b.ring.rotation.z += dt * b.speed * 0.6;
      }
      const isRel = !focus || connected.has(b.id);
      b.cageMat.opacity = damp(b.cageMat.opacity, focus === b.id ? 0.65 : isRel ? 0.3 : 0.06, 8, dt);
    });

    // Edges
    const colAttr = this.edgeGeo.getAttribute("color");
    this.edgeSegments.forEach((seg, i) => {
      const isRel = focus && (seg.aId === focus || seg.bId === focus);
      const goal = isRel ? 0.8 : focus ? 0.04 : seg.kind === "imports" ? 0.28 : 0.12;
      seg.brightness = damp(seg.brightness, goal, 7.5, dt);
      const rCol = 0.72 * seg.brightness;
      const gCol = 0.63 * seg.brightness;
      const bCol = 1.0 * seg.brightness;
      colAttr.setXYZ(i * 2, rCol, gCol, bCol);
      colAttr.setXYZ(i * 2 + 1, rCol, gCol, bCol);
    });
    colAttr.needsUpdate = true;

    // Traveling trail pulses
    const tPos = this.trailGeo.getAttribute("position");
    const tCol = this.trailGeo.getAttribute("color");
    const pPos = this.pulseGeo.getAttribute("position");
    const pStr = this.pulseGeo.getAttribute("aStrength");
    this.pulses.forEach((p, i) => {
      if (!this.reducedMotion) {
        p.progress += dt * p.speed;
        if (p.progress > 1) {
          p.progress = 0;
          p.edgeIndex = (p.edgeIndex + 1 + Math.floor(Math.random() * 5)) % Math.max(1, this.edgeSegments.length);
          p.reverse = Math.random() > 0.5;
        }
      }
      const seg = this.edgeSegments[p.edgeIndex];
      if (!seg) return;
      const from = p.reverse ? seg.b : seg.a;
      const to = p.reverse ? seg.a : seg.b;
      const head = clamp(p.progress, 0, 1);
      const tail = Math.max(0, head - 0.12);
      const hx = from.x + (to.x - from.x) * head;
      const hy = from.y + (to.y - from.y) * head;
      const hz = from.z + (to.z - from.z) * head;
      tPos.setXYZ(i * 2, from.x + (to.x - from.x) * tail, from.y + (to.y - from.y) * tail, from.z + (to.z - from.z) * tail);
      tPos.setXYZ(i * 2 + 1, hx, hy, hz);
      const fade = Math.sin(head * Math.PI);
      tCol.setXYZ(i * 2, 0, 0, 0);
      tCol.setXYZ(i * 2 + 1, 0.72 * fade, 0.62 * fade, 0.98 * fade);
      pPos.setXYZ(i, hx, hy, hz);
      pStr.setX(i, fade * 0.9);
    });
    tPos.needsUpdate = true;
    tCol.needsUpdate = true;
    pPos.needsUpdate = true;
    pStr.needsUpdate = true;

    // Projected 2D labels + collision avoidance
    const placed = [];
    const vec = new THREE.Vector3();
    this.starData.forEach((s) => {
      const el = this.labelEls.get(s.node.id);
      if (!el) return;
      vec.copy(s.pos).project(this.camera);
      const sx = (vec.x * 0.5 + 0.5) * this.width;
      const sy = (-vec.y * 0.5 + 0.5) * this.height;
      const w = s.node.label.length * 6.5 + 12;
      const overlaps = placed.some((o) => Math.abs(sx - o.x) < (w + o.w) * 0.5 + 8 && Math.abs(sy - o.y) < 22);
      const offscreen = vec.z > 1 || sx < 24 || sx > this.width - 24 || sy < 24 || sy > this.height - 24;

      if (offscreen || overlaps) {
        el.style.opacity = "0";
        el.style.pointerEvents = "none";
      } else {
        placed.push({ x: sx, y: sy, w });
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${(sy + 14).toFixed(1)}px, 0) translate(-50%, 0)`;
        el.style.opacity = String(clamp(s.currentAlpha, 0.16, 0.95));
        el.style.pointerEvents = "auto";
      }
    });

    if (this.tooltipEl && !this.tooltipEl.hidden && this.hoveredId) {
      const hp = this.positions.get(this.hoveredId);
      if (hp) {
        vec.copy(hp).project(this.camera);
        const tx = clamp((vec.x * 0.5 + 0.5) * this.width, 90, this.width - 90);
        const ty = clamp((-vec.y * 0.5 + 0.5) * this.height - 18, 48, this.height - 40);
        this.tooltipEl.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) translate(-50%, -100%)`;
      }
    }

    if (this.bgStars && !this.reducedMotion) {
      this.bgStars.rotation.y = elapsed * 0.01;
    }
  }

  renderFallback2D() {
    const ctx = this.ctx2d;
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);

    const v = new THREE.Vector3();
    const project = (pt) => {
      v.copy(pt).project(this.camera);
      return {
        x: (v.x * 0.5 + 0.5) * this.width,
        y: (-v.y * 0.5 + 0.5) * this.height,
        z: v.z,
      };
    };

    this.edgeSegments.forEach((seg) => {
      const a = project(seg.a);
      const b = project(seg.b);
      if (a.z > 1 || b.z > 1) return;
      ctx.strokeStyle = `rgba(180, 156, 255, ${clamp(seg.brightness * 1.3, 0.06, 0.85)})`;
      ctx.lineWidth = seg.brightness > 0.35 ? 1.2 : 0.7;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    });

    this.starData.forEach((s) => {
      const p = project(s.pos);
      if (p.z > 1) return;
      const r = s.node.type === "repository" ? 6 : s.node.type === "module" ? 4.2 : 2.6;
      const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3.5);
      grad.addColorStop(0, "rgba(220, 209, 255, 0.95)");
      grad.addColorStop(0.45, "rgba(180, 156, 255, 0.3)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 3.5, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  animate = () => {
    if (this.disposed) return;
    requestAnimationFrame(this.animate);
    if (document.hidden || !this.inView) return;

    const dt = Math.min(0.05, this.clock.getDelta() || 0.016);
    const elapsed = this.clock.elapsedTime;
    this.updateFrame(dt, elapsed);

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
