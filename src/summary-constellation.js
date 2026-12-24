import * as THREE from "../assets/vendor/three.module.min.js";

// RepoMentor timing & animation constants (from RepoMentor ConstellationCanvas & experienceStore)
const TIMING = {
  playbackRate: 1.9,
  nodeBloom: 2.9,
  childBloom: 1.35,
  edgeDraw: 2.1,
  pulseFade: 0.22,
  labelStart: 0.55,
  labelTyping: 1.6,
  childLabelStart: 0.1,
  childLabelTyping: 0.8,
};

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function damp(curr, target, lambda, dt) {
  return curr + (target - curr) * (1 - Math.exp(-lambda * dt));
}

function fnvHash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function motionFor(id) {
  return {
    bloom: 1.14 + fnvHash(`${id}:bloom`) * 0.22,
    lead: 1.05 + fnvHash(`${id}:lead`) * 0.15,
    launchOffset: fnvHash(`${id}:launch`) * 0.1,
    swell: 0.07 + fnvHash(`${id}:swell`) * 0.08,
    rim: 0.26 + fnvHash(`${id}:rim`) * 0.16,
  };
}

function bloomSpan(isRoot, childBloom = TIMING.childBloom) {
  return 2 * (isRoot ? 1 : childBloom / TIMING.nodeBloom);
}

function smoothstep01(t, start, dur) {
  const x = clamp((t - start) / dur, 0, 1);
  return x * x * (3 - 2 * x);
}

function quintic(t) {
  const x = clamp(t, 0, 1);
  return x * x * x * (x * (x * 6 - 15) + 10);
}

function buildDelays(nodes) {
  const map = new Map(nodes.map((n) => [n.id, n]));
  const depths = new Map();
  const getDepth = (node, seen = new Set()) => {
    if (depths.has(node.id)) return depths.get(node.id);
    if (seen.has(node.id)) return 0;
    seen.add(node.id);
    const parent = node.parentId ? map.get(node.parentId) : undefined;
    const d = parent ? getDepth(parent, seen) + 1 : 0;
    depths.set(node.id, d);
    return d;
  };

  const ordered = [...nodes].sort((a, b) => a.id.localeCompare(b.id));
  ordered.forEach((n) => getDepth(n));

  const rank = { repository: 0, module: 1, directory: 1, entry: 2, file: 3, symbol: 4 };
  ordered.sort(
    (a, b) =>
      depths.get(a.id) - depths.get(b.id) ||
      (rank[a.type] ?? 3) - (rank[b.type] ?? 3) ||
      a.id.localeCompare(b.id),
  );

  let prevKey = "";
  let waveStart = 0;
  let waveEnd = 0;
  const delays = new Map();
  ordered.forEach((n, idx) => {
    const key = `${depths.get(n.id)}:${rank[n.type] ?? 3}`;
    if (idx > 0 && key !== prevKey) waveStart = waveEnd;
    prevKey = key;
    const m = motionFor(n.id);
    const isRoot = !n.parentId;
    const start = isRoot ? waveStart : waveStart + m.launchOffset + m.lead;
    waveEnd = Math.max(waveEnd, start + bloomSpan(isRoot, m.bloom));
    delays.set(n.id, start);
  });
  return delays;
}

function edgeSchedule(edge, delays) {
  const sTime = delays.get(edge.source) ?? 0;
  const tTime = delays.get(edge.target) ?? 0;
  const sourceLater = sTime > tTime;
  const to = sourceLater ? edge.source : edge.target;
  const from = sourceLater ? edge.target : edge.source;
  const m = motionFor(to);
  const isContains = edge.kind === "contains";
  return {
    from,
    to,
    start: Math.max(0, Math.max(sTime, tTime) + (isContains ? -m.lead : bloomSpan(false, m.bloom) + fnvHash(`${edge.id}:wait`) * 0.16)),
    duration: isContains ? m.lead + bloomSpan(false, m.bloom) + 0.04 : 1.6 + fnvHash(`${edge.id}:travel`) * 0.45,
    strength: 0.65 + fnvHash(`${edge.id}:light`) * 0.3,
    tail: 0.08 + fnvHash(`${edge.id}:tail`) * 0.08,
  };
}

function starMotion(t, delay, isRoot, m) {
  const local = (t - delay) * (isRoot ? 1 : TIMING.nodeBloom / (m?.bloom ?? TIMING.childBloom));
  const bloom = quintic(local / 2);
  const settle = quintic((local - 2) / (TIMING.nodeBloom - 2));
  const rimWave = quintic(local / 1.5) * (1 - settle);
  const swell = isRoot ? 0.12 : m?.swell ?? 0.12;
  const coreScale = Math.max(0.001, bloom * (1 + swell * (1 - settle)));
  return {
    coreScale,
    haloScale: coreScale * 1.65,
    light: quintic(local / 1.6),
    haloLight: quintic(local / 1.8) * (0.7 + rimWave * (isRoot ? 0.4 : m?.rim ?? 0.4)),
  };
}

function edgeProgress(t, start, duration = TIMING.edgeDraw) {
  return {
    progress: smoothstep01(t, start, duration),
    light: smoothstep01(t, start, 0.12) * (1 - smoothstep01(t, start + duration, TIMING.pulseFade)),
  };
}

function ambientPulses(t, segCount) {
  if (t < 0 || segCount === 0) return [];
  const out = [];
  for (let lane = 0; lane < 2; lane++) {
    const laneT = t - lane * 2.3;
    if (laneT < 0) continue;
    const cycle = Math.floor(laneT / 4.6);
    const key = `ambient:${lane}:${cycle}`;
    const wait = cycle * 4.6 + fnvHash(`${key}:wait`) * 0.65;
    const speed = 1.5 + fnvHash(`${key}:speed`) * 0.9;
    const st = edgeProgress(laneT, wait, speed);
    if (st.light > 0) {
      out.push({
        index: Math.floor(fnvHash(`${key}:edge`) * segCount),
        progress: st.progress,
        light: st.light * (0.3 + fnvHash(`${key}:light`) * 0.2),
        reverse: fnvHash(`${key}:direction`) > 0.5,
      });
    }
  }
  return out;
}

function fibonacciSphere(i, total, radius) {
  const y = 1 - ((i + 0.5) / Math.max(1, total)) * 2;
  const r = Math.sqrt(Math.max(0, 1 - y * y));
  const theta = i * Math.PI * (3 - Math.sqrt(5));
  return [Math.cos(theta) * r * radius, y * radius, Math.sin(theta) * r * radius];
}

function computeLayout(nodes) {
  const pos = new Map();
  const roots = nodes.filter((n) => !n.parentId);
  roots.forEach((n) => pos.set(n.id, [0, 0, 0]));

  const modules = nodes
    .filter((n) => roots.some((r) => r.id === n.parentId))
    .sort((a, b) => a.id.localeCompare(b.id));

  modules.forEach((mod, idx) => {
    const mPos = fibonacciSphere(idx, modules.length, 3.05);
    pos.set(mod.id, mPos);
    const children = nodes
      .filter((n) => n.parentId === mod.id)
      .sort((a, b) => a.id.localeCompare(b.id));
    children.forEach((child, cIdx) => {
      const cPos = fibonacciSphere(cIdx, children.length, 1.1);
      pos.set(child.id, [mPos[0] + cPos[0], mPos[1] + cPos[1], mPos[2] + cPos[2]]);
    });
  });

  [...nodes]
    .sort((a, b) => a.id.localeCompare(b.id))
    .forEach((n, idx) => {
      if (!pos.has(n.id)) pos.set(n.id, fibonacciSphere(idx, nodes.length, 4));
    });

  return pos;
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
    onInteract,
  }) {
    this.canvas = canvas;
    this.labelsContainer = labelsContainer;
    this.tooltipEl = tooltipEl;
    this.graph = graph;
    this.reducedMotion = reducedMotion;
    this.onSelectNode = onSelectNode;
    this.onHoverNode = onHoverNode;
    this.onInteract = onInteract;

    this.width = canvas.clientWidth || window.innerWidth;
    this.height = canvas.clientHeight || 620;
    this.inView = false;
    this.formationStarted = false;
    this.disposed = false;
    this.useFallback2D = false;

    this.selectedId = null;
    this.hoveredId = null;
    this.autoRotate = true;
    this.pausedHover = false;
    this.filterMode = "all"; // "all" | "structure" | "builds"
    this.filterQuery = "";

    const startDist = this.getDefaultDistance();
    this.camSpherical = {
      theta: 0.08,
      phi: 1.52,
      radius: reducedMotion ? startDist : startDist + 5,
    };
    this.camGoal = {
      theta: 0.08,
      phi: 1.52,
      radius: startDist,
    };
    this.lookTarget = new THREE.Vector3(0, 0, 0);
    this.lookGoal = new THREE.Vector3(0, 0, 0);

    this.pointerNDC = new THREE.Vector2(-99, -99);
    this.drag = { active: false, lastX: 0, lastY: 0, distance: 0 };

    this.nodes = this.graph.nodes;
    this.nodeMap = new Map(this.nodes.map((n) => [n.id, n]));
    this.edges = this.graph.edges.map(([source, target, kind], idx) => ({
      id: `${kind}:${source}:${target}:${idx}`,
      source,
      target,
      kind,
    }));

    this.positions = computeLayout(this.nodes);
    this.delays = buildDelays(this.nodes);
    this.totalDuration =
      Math.max(0, ...this.delays.values()) +
      Math.max(TIMING.nodeBloom, bloomSpan(false, 1.36) + 0.16 + 2.05 + TIMING.pulseFade);
    this.timeline = reducedMotion ? this.totalDuration : 0;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#000000");
    this.camera = new THREE.PerspectiveCamera(43, this.width / Math.max(1, this.height), 0.1, 100);
    this.raycaster = new THREE.Raycaster();
    this.clock = new THREE.Clock();

    this.starMeta = [];
    this.edgeSegments = [];
    this.labelEls = new Map();
    this.filteredNodesSet = new Set(this.nodes.map((n) => n.id));
    this.connectedSet = new Set();

    this.buildStars();
    this.buildEdges();
    this.initRenderer();
    this.buildLabels();
    this.bindEvents();
    this.resize();
    this.animate();
  }

  getDefaultDistance() {
    return this.width < 650 ? 17 : 13;
  }

  buildStars() {
    const count = this.nodes.length;
    const coreGeo = new THREE.SphereGeometry(1, 10, 8);
    const coreMat = new THREE.MeshBasicMaterial({ toneMapped: false });
    this.coreInstanced = new THREE.InstancedMesh(coreGeo, coreMat, count);
    this.coreInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    const haloGeo = new THREE.SphereGeometry(1, 12, 10);
    const haloMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec3 glowColor;
        varying vec3 glowNormal;
        varying vec3 viewDirection;
        void main() {
          vec4 viewPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          glowNormal = normalize(normalMatrix * mat3(instanceMatrix) * normal);
          viewDirection = -viewPosition.xyz;
          glowColor = instanceColor;
          gl_Position = projectionMatrix * viewPosition;
        }
      `,
      fragmentShader: `
        varying vec3 glowColor;
        varying vec3 glowNormal;
        varying vec3 viewDirection;
        void main() {
          float softness = pow(max(dot(normalize(glowNormal), normalize(viewDirection)), 0.0), 3.0);
          gl_FragColor = vec4(glowColor, softness * 0.2);
        }
      `,
    });
    this.haloInstanced = new THREE.InstancedMesh(haloGeo, haloMat, count);
    this.haloInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    this.dummyObj = new THREE.Object3D();
    this.tmpColor = new THREE.Color();

    this.starMeta = this.nodes.map((node, i) => {
      const p = this.positions.get(node.id);
      const size =
        node.type === "repository"
          ? 0.072
          : node.type === "module"
            ? 0.055
            : node.type === "entry"
              ? 0.048
              : 0.024;
      const delay = this.delays.get(node.id) ?? 0;
      const motion = motionFor(node.id);

      this.dummyObj.position.set(p[0], p[1], p[2]);
      this.dummyObj.scale.setScalar(size * 3);
      this.dummyObj.updateMatrix();
      this.coreInstanced.setMatrixAt(i, this.dummyObj.matrix);
      this.haloInstanced.setMatrixAt(i, this.dummyObj.matrix);
      this.tmpColor.setScalar(0.8);
      this.coreInstanced.setColorAt(i, this.tmpColor);
      this.haloInstanced.setColorAt(i, this.tmpColor);

      return {
        node,
        pos: p,
        size,
        delay,
        isRoot: !node.parentId,
        motion,
      };
    });

    this.coreInstanced.computeBoundingSphere();
    this.haloInstanced.computeBoundingSphere();
    this.scene.add(this.coreInstanced, this.haloInstanced);
  }

  buildEdges() {
    this.edgeSegments = [...this.edges]
      .sort((a, b) => a.id.localeCompare(b.id))
      .flatMap((edge) => {
        const sched = edgeSchedule(edge, this.delays);
        const a = this.positions.get(sched.from);
        const b = this.positions.get(sched.to);
        if (!a || !b) return [];
        return [
          {
            source: edge.source,
            target: edge.target,
            kind: edge.kind,
            a,
            b,
            ...sched,
            length: Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
          },
        ];
      });

    const n = this.edgeSegments.length;
    this.edgeGeo = new THREE.BufferGeometry();
    this.edgeGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage));
    this.edgeGeo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage));

    this.trailGeo = new THREE.BufferGeometry();
    this.trailGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage));
    this.trailGeo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage));

    this.pulseGeo = new THREE.BufferGeometry();
    this.pulseGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.pulseGeo.setAttribute("strength", new THREE.BufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage));

    this.edgeLines = new THREE.LineSegments(
      this.edgeGeo,
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
      }),
    );
    this.edgeLines.frustumCulled = false;

    this.trailLines = new THREE.LineSegments(
      this.trailGeo,
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    );
    this.trailLines.frustumCulled = false;

    this.pulseUniforms = {
      pixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    };
    this.pulsePoints = new THREE.Points(
      this.pulseGeo,
      new THREE.ShaderMaterial({
        uniforms: this.pulseUniforms,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        blending: THREE.AdditiveBlending,
        vertexShader: `
          attribute float strength;
          uniform float pixelRatio;
          varying float pulseStrength;
          void main() {
            pulseStrength = strength;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = 5.5 * pixelRatio;
          }
        `,
        fragmentShader: `
          varying float pulseStrength;
          void main() {
            float radius = length(gl_PointCoord - vec2(0.5)) * 2.0;
            float glow = exp(-radius * radius * 6.0) * (1.0 - smoothstep(0.75, 1.0, radius));
            gl_FragColor = vec4(vec3(0.92, 0.87, 1.0), glow * pulseStrength);
          }
        `,
      }),
    );
    this.pulsePoints.frustumCulled = false;

    this.scene.add(this.edgeLines, this.trailLines, this.pulsePoints);
  }

  initRenderer() {
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: window.innerWidth >= 650,
        alpha: false,
        powerPreference: window.innerWidth < 650 ? "low-power" : "high-performance",
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 650 ? 1.25 : 1.75));
      this.renderer.setSize(this.width, this.height, false);
      this.renderer.setClearColor(0x000000, 1);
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
    this.nodes
      .filter((n) => ["module", "repository", "entry"].includes(n.type))
      .forEach((n) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "star-label projected-label";
        btn.id = `label-${n.id}`;
        btn.textContent = n.label;
        btn.style.clipPath = "inset(0 100% 0 0)";
        btn.style.opacity = "0";
        btn.addEventListener("pointerenter", () => this.setHover(n.id));
        btn.addEventListener("pointerleave", () => {
          if (this.hoveredId === n.id) this.setHover(null);
        });
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          this.selectNode(n.id);
        });
        this.labelsContainer.append(btn);
        this.labelEls.set(n.id, btn);
      });
  }

  bindEvents() {
    const section = this.canvas.closest("section") || this.canvas;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting);
        this.inView = visible;
        if (visible && !this.formationStarted) {
          this.formationStarted = true;
        }
      },
      { threshold: 0.08 },
    );
    observer.observe(section);

    const resizeObs = new ResizeObserver(() => this.resize());
    resizeObs.observe(this.canvas.parentElement || this.canvas);

    const onPointerDown = (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      this.drag.active = true;
      this.drag.lastX = e.clientX;
      this.drag.lastY = e.clientY;
      this.drag.distance = 0;
      this.pausedHover = true;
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
        this.camGoal.phi = clamp(this.camGoal.phi - dy * 0.0046, 0.35, 2.75);
        this.onInteract?.();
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

    const onPointerEnter = () => {
      this.pausedHover = true;
    };
    const onPointerLeave = () => {
      this.pausedHover = false;
      if (!this.drag.active) this.setHover(null);
    };

    this.canvas.addEventListener("pointerdown", onPointerDown);
    this.canvas.addEventListener("pointerenter", onPointerEnter);
    this.canvas.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);

    this._cleanup = () => {
      observer.disconnect();
      resizeObs.disconnect();
      this.canvas.removeEventListener("pointerdown", onPointerDown);
      this.canvas.removeEventListener("pointerenter", onPointerEnter);
      this.canvas.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }

  pickNode(px, py) {
    if (!this.useFallback2D && this.coreInstanced) {
      this.raycaster.setFromCamera(this.pointerNDC, this.camera);
      const hits = this.raycaster.intersectObject(this.coreInstanced, false);
      if (hits.length && hits[0].instanceId !== undefined) {
        const meta = this.starMeta[hits[0].instanceId];
        if (meta && this.filteredNodesSet.has(meta.node.id)) {
          return meta.node.id;
        }
      }
    }
    let best = null;
    let bestDist = 26;
    const v = new THREE.Vector3();
    for (const m of this.starMeta) {
      if (!this.filteredNodesSet.has(m.node.id)) continue;
      v.set(m.pos[0], m.pos[1], m.pos[2]).project(this.camera);
      if (v.z > 1) continue;
      const sx = (v.x * 0.5 + 0.5) * this.width;
      const sy = (-v.y * 0.5 + 0.5) * this.height;
      const d = Math.hypot(sx - px, sy - py);
      if (d < bestDist) {
        bestDist = d;
        best = m.node.id;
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
    this.onInteract?.();
    if (!nodeId) {
      this.lookGoal.set(0, 0, 0);
      this.onSelectNode?.(null);
      return;
    }
    const p = this.positions.get(nodeId);
    if (p) {
      // Exact RepoMentor focus target (0.3 interpolation keeps full neighborhood visible)
      this.lookGoal.set(p[0] * 0.3, p[1] * 0.3, p[2] * 0.3);
      if (this.camGoal.radius > (this.width < 650 ? 12 : 10)) {
        this.camGoal.radius = this.width < 650 ? 11.5 : 9.4;
      }
    }
    this.onSelectNode?.(nodeId);
  }

  setFilter({ mode = this.filterMode, query = this.filterQuery }) {
    this.filterMode = mode;
    this.filterQuery = query;
    const q = query.trim().toLowerCase();

    const visibleByMode = this.nodes.filter((n) => {
      if (mode === "structure") return ["repository", "module"].includes(n.type);
      if (mode === "builds") return ["repository", "module", "entry"].includes(n.type);
      return true;
    });
    this.filteredNodesSet = new Set(visibleByMode.map((n) => n.id));
    this.queryMatchSet = q
      ? new Set(visibleByMode.filter((n) => `${n.label} ${n.path} ${n.technology || ""}`.toLowerCase().includes(q)).map((n) => n.id))
      : null;

    if (this.selectedId && !this.filteredNodesSet.has(this.selectedId)) {
      this.selectNode(null);
    }

    return {
      nodesCount: visibleByMode.length,
      edgesCount: this.edges.filter((e) => this.filteredNodesSet.has(e.source) && this.filteredNodesSet.has(e.target)).length,
    };
  }

  zoomIn() {
    this.camGoal.radius = clamp(this.camGoal.radius - 1.8, 6.5, 24);
    this.onInteract?.();
  }

  zoomOut() {
    this.camGoal.radius = clamp(this.camGoal.radius + 1.8, 6.5, 24);
    this.onInteract?.();
  }

  resetCamera() {
    this.selectedId = null;
    this.lookGoal.set(0, 0, 0);
    this.camGoal.theta = 0.08;
    this.camGoal.phi = 1.52;
    this.camGoal.radius = this.getDefaultDistance();
    this.onSelectNode?.(null);
  }

  replayFormation() {
    this.formationStarted = true;
    this.timeline = this.reducedMotion ? this.totalDuration : 0;
    this.onInteract?.();
  }

  setAutoRotate(val) {
    this.autoRotate = Boolean(val);
  }

  getConnectedSet(nodeId) {
    const set = new Set();
    if (!nodeId) return set;
    set.add(nodeId);
    this.edges.forEach((e) => {
      if (e.source === nodeId) set.add(e.target);
      if (e.target === nodeId) set.add(e.source);
    });
    return set;
  }

  resize() {
    const box = this.canvas.parentElement;
    this.width = this.canvas.clientWidth || box?.clientWidth || window.innerWidth;
    this.height = this.canvas.clientHeight || box?.clientHeight || 620;
    this.camera.aspect = this.width / Math.max(1, this.height);
    this.camera.updateProjectionMatrix();

    const dpr = Math.min(window.devicePixelRatio || 1, this.width < 650 ? 1.25 : 1.75);
    if (this.useFallback2D) {
      this.canvas.width = Math.round(this.width * dpr);
      this.canvas.height = Math.round(this.height * dpr);
    } else if (this.renderer) {
      this.renderer.setPixelRatio(dpr);
      this.renderer.setSize(this.width, this.height, false);
    }
    if (this.pulseUniforms) this.pulseUniforms.pixelRatio.value = dpr;
    if (!this.selectedId) {
      this.camGoal.radius = this.getDefaultDistance();
    }
  }

  updateFrame(dt) {
    if (this.formationStarted) {
      this.timeline = this.reducedMotion
        ? this.totalDuration
        : Math.min(this.totalDuration + 10000, this.timeline + Math.min(dt, 0.05) * TIMING.playbackRate);
    }

    if (
      !this.reducedMotion &&
      this.timeline >= this.totalDuration &&
      this.autoRotate &&
      !this.pausedHover &&
      !this.drag.active &&
      !this.selectedId
    ) {
      this.camGoal.theta += dt * 0.025;
    }

    const r = this.reducedMotion ? 24 : this.drag.active ? 16 : 4.2;
    this.camSpherical.theta = damp(this.camSpherical.theta, this.camGoal.theta, r, dt);
    this.camSpherical.phi = damp(this.camSpherical.phi, this.camGoal.phi, r, dt);
    this.camSpherical.radius = damp(this.camSpherical.radius, this.camGoal.radius, r, dt);
    this.lookTarget.x = damp(this.lookTarget.x, this.lookGoal.x, 4.2, dt);
    this.lookTarget.y = damp(this.lookTarget.y, this.lookGoal.y, 4.2, dt);
    this.lookTarget.z = damp(this.lookTarget.z, this.lookGoal.z, 4.2, dt);

    const sinP = Math.sin(this.camSpherical.phi);
    this.camera.position.set(
      this.lookTarget.x + this.camSpherical.radius * sinP * Math.sin(this.camSpherical.theta),
      this.lookTarget.y + this.camSpherical.radius * Math.cos(this.camSpherical.phi),
      this.lookTarget.z + this.camSpherical.radius * sinP * Math.cos(this.camSpherical.theta),
    );
    this.camera.lookAt(this.lookTarget);
    this.camera.updateMatrixWorld();

    const focus = this.hoveredId ?? this.selectedId;
    const connected = this.getConnectedSet(focus);

    // Update instanced stars & halos
    this.starMeta.forEach((m, i) => {
      const visible = this.filteredNodesSet.has(m.node.id);
      const dimmedByFocus = focus && !connected.has(m.node.id);
      const dimmedByQuery = this.queryMatchSet && !this.queryMatchSet.has(m.node.id);
      const isFocused = focus === m.node.id;
      const emphasis = isFocused ? 1.5 : 1.0;
      const brightness = !visible
        ? 0.0
        : dimmedByFocus || dimmedByQuery
          ? 0.11
          : isFocused
            ? 1.0
            : m.node.type === "module"
              ? 0.88
              : 0.69;

      const anim = starMotion(this.timeline, m.delay, m.isRoot, m.motion);
      this.dummyObj.position.set(m.pos[0], m.pos[1], m.pos[2]);

      const cScale = visible ? m.size * emphasis * anim.coreScale : 0.0001;
      this.dummyObj.scale.setScalar(cScale);
      this.dummyObj.updateMatrix();
      this.coreInstanced.setMatrixAt(i, this.dummyObj.matrix);

      // Subtle silver-lavender tint on focused/module stars, pure crisp white otherwise
      const coreLevel = brightness * anim.light;
      if (isFocused) {
        this.tmpColor.setRGB(coreLevel * 0.92, coreLevel * 0.86, coreLevel * 1.0);
      } else {
        this.tmpColor.setScalar(coreLevel);
      }
      this.coreInstanced.setColorAt(i, this.tmpColor);

      const hScale = visible ? m.size * emphasis * anim.haloScale : 0.0001;
      this.dummyObj.scale.setScalar(hScale);
      this.dummyObj.updateMatrix();
      this.haloInstanced.setMatrixAt(i, this.dummyObj.matrix);
      const haloLevel = brightness * anim.haloLight;
      this.tmpColor.setRGB(haloLevel * 0.84, haloLevel * 0.77, haloLevel * 1.0);
      this.haloInstanced.setColorAt(i, this.tmpColor);
    });
    this.coreInstanced.instanceMatrix.needsUpdate = true;
    this.coreInstanced.instanceColor.needsUpdate = true;
    this.haloInstanced.instanceMatrix.needsUpdate = true;
    this.haloInstanced.instanceColor.needsUpdate = true;

    // Update edges, light trails & pulse sparks
    const ePos = this.edgeGeo.getAttribute("position");
    const eCol = this.edgeGeo.getAttribute("color");
    const tPos = this.trailGeo.getAttribute("position");
    const tCol = this.trailGeo.getAttribute("color");
    const pPos = this.pulseGeo.getAttribute("position");
    const pStr = this.pulseGeo.getAttribute("strength");

    tCol.array.fill(0);
    pStr.array.fill(0);

    const writePulse = (segIdx, progress, light, reverse = false) => {
      const seg = this.edgeSegments[segIdx];
      if (!seg) return;
      if (!this.filteredNodesSet.has(seg.source) || !this.filteredNodesSet.has(seg.target)) return;
      const from = reverse ? seg.b : seg.a;
      const to = reverse ? seg.a : seg.b;
      const bright = focus ? (seg.source === focus || seg.target === focus ? 0.64 : 0.035) : seg.kind === "imports" ? 0.22 : 0.1;

      const hx = from[0] + (to[0] - from[0]) * progress;
      const hy = from[1] + (to[1] - from[1]) * progress;
      const hz = from[2] + (to[2] - from[2]) * progress;
      const tailProg = Math.max(0, progress - Math.min(0.065, seg.tail / Math.max(seg.length, 0.001)));

      tPos.setXYZ(
        segIdx * 2,
        from[0] + (to[0] - from[0]) * tailProg,
        from[1] + (to[1] - from[1]) * tailProg,
        from[2] + (to[2] - from[2]) * tailProg,
      );
      tPos.setXYZ(segIdx * 2 + 1, hx, hy, hz);
      tCol.setXYZ(segIdx * 2, 0, 0, 0);
      const q = light * seg.strength * Math.min(0.7, bright * 4);
      tCol.setXYZ(segIdx * 2 + 1, q * 0.88, q * 0.8, q);
      pPos.setXYZ(segIdx, hx, hy, hz);
      pStr.setX(segIdx, light * seg.strength * (focus && bright < 0.1 ? 0.15 : 0.85));
    };

    this.edgeSegments.forEach((seg, idx) => {
      const vis = this.filteredNodesSet.has(seg.source) && this.filteredNodesSet.has(seg.target);
      const bright = !vis
        ? 0
        : focus
          ? seg.source === focus || seg.target === focus
            ? 0.64
            : 0.035
          : seg.kind === "imports"
            ? 0.24
            : 0.16;

      const st = edgeProgress(this.timeline, seg.start, seg.duration);
      ePos.setXYZ(idx * 2, seg.a[0], seg.a[1], seg.a[2]);
      ePos.setXYZ(
        idx * 2 + 1,
        seg.a[0] + (seg.b[0] - seg.a[0]) * st.progress,
        seg.a[1] + (seg.b[1] - seg.a[1]) * st.progress,
        seg.a[2] + (seg.b[2] - seg.a[2]) * st.progress,
      );
      const c = bright * Math.min(1, st.progress * 8);
      eCol.setXYZ(idx * 2, c, c, c);
      eCol.setXYZ(idx * 2 + 1, c, c, c);

      if (st.light > 0) writePulse(idx, st.progress, st.light, false);
    });

    if (!this.reducedMotion && this.timeline >= this.totalDuration) {
      for (const pulse of ambientPulses(this.timeline - this.totalDuration - 0.6, this.edgeSegments.length)) {
        writePulse(pulse.index, pulse.progress, pulse.light, pulse.reverse);
      }
    }

    ePos.needsUpdate = true;
    eCol.needsUpdate = true;
    tPos.needsUpdate = true;
    tCol.needsUpdate = true;
    pPos.needsUpdate = true;
    pStr.needsUpdate = true;

    // Projected RepoMentor star labels + collision culling + typewriter reveal
    const placed = [];
    const vec = new THREE.Vector3();
    for (const m of this.starMeta) {
      const el = this.labelEls.get(m.node.id);
      if (!el) continue;
      if (!this.filteredNodesSet.has(m.node.id)) {
        el.style.visibility = "hidden";
        el.style.opacity = "0";
        continue;
      }

      vec.set(m.pos[0], m.pos[1], m.pos[2]).project(this.camera);
      const sx = (vec.x * 0.5 + 0.5) * this.width;
      const sy = (-vec.y * 0.5 + 0.5) * this.height;
      const estW = m.node.label.length * 6;
      const collides = placed.some((b) => Math.abs(sx - b.x) < (estW + b.w) / 2 + 6 && Math.abs(sy - b.y) < 20);
      const clipped = vec.z > 1 || sx < 24 || sx > this.width - 24 || sy < 24 || sy > this.height - 28;

      el.style.transform = `translate(-50%, 18px) translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
      el.style.visibility = clipped || collides ? "hidden" : "visible";
      if (!(clipped || collides)) placed.push({ x: sx, y: sy, w: estW });

      const isRoot = !m.node.parentId;
      const ratio = isRoot ? 1 : m.motion.bloom / TIMING.childBloom;
      const since = this.timeline - m.delay - (isRoot ? TIMING.labelStart : TIMING.childLabelStart * ratio);
      const typeT = clamp(since / (isRoot ? TIMING.labelTyping : TIMING.childLabelTyping * ratio), 0, 1);
      const chars = Array.from(m.node.label).length;
      const clip = `inset(0 ${(1 - Math.floor(typeT * chars) / chars) * 100}% 0 0)`;
      if (el.style.clipPath !== clip) el.style.clipPath = clip;

      const alpha = smoothstep01(since, 0, 0.3);
      const dimmed =
        (this.selectedId && this.selectedId !== m.node.id) ||
        (this.queryMatchSet && !this.queryMatchSet.has(m.node.id));
      el.style.opacity = String(alpha * (dimmed ? 0.28 : 1));
      el.classList.toggle("is-active", this.selectedId === m.node.id || this.hoveredId === m.node.id);
    }

    if (this.tooltipEl && !this.tooltipEl.hidden && this.hoveredId) {
      const hp = this.positions.get(this.hoveredId);
      if (hp) {
        vec.set(hp[0], hp[1], hp[2]).project(this.camera);
        const tx = clamp((vec.x * 0.5 + 0.5) * this.width, 90, this.width - 90);
        const ty = clamp((-vec.y * 0.5 + 0.5) * this.height - 22, 48, this.height - 40);
        this.tooltipEl.style.transform = `translate(-50%, -100%) translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px)`;
      }
    }
  }

  renderFallback2D() {
    const ctx = this.ctx2d;
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, this.width, this.height);

    const v = new THREE.Vector3();
    const proj = (arr) => {
      v.set(arr[0], arr[1], arr[2]).project(this.camera);
      return { x: (v.x * 0.5 + 0.5) * this.width, y: (-v.y * 0.5 + 0.5) * this.height, z: v.z };
    };

    const focus = this.hoveredId ?? this.selectedId;
    const connected = this.getConnectedSet(focus);

    this.edgeSegments.forEach((seg) => {
      if (!this.filteredNodesSet.has(seg.source) || !this.filteredNodesSet.has(seg.target)) return;
      const a = proj(seg.a);
      const b = proj(seg.b);
      if (a.z > 1 || b.z > 1) return;
      const rel = focus && (seg.source === focus || seg.target === focus);
      ctx.strokeStyle = `rgba(235, 228, 255, ${rel ? 0.65 : focus ? 0.05 : seg.kind === "imports" ? 0.25 : 0.12})`;
      ctx.lineWidth = rel ? 1.15 : 0.7;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    });

    this.starMeta.forEach((m) => {
      if (!this.filteredNodesSet.has(m.node.id)) return;
      const p = proj(m.pos);
      if (p.z > 1) return;
      const dim = focus && !connected.has(m.node.id);
      const r = m.node.type === "repository" ? 4.5 : m.node.type === "module" ? 3.2 : 2.1;
      ctx.fillStyle = `rgba(244, 240, 255, ${dim ? 0.16 : 0.9})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  animate = () => {
    if (this.disposed) return;
    requestAnimationFrame(this.animate);
    if (document.hidden || !this.inView) return;

    const dt = Math.min(0.05, this.clock.getDelta() || 0.016);
    this.updateFrame(dt);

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
