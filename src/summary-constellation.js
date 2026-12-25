import * as THREE from "../assets/vendor/three.module.min.js";

// Formation timing & animation constants
const TIMING = {
  playbackRate: 2.0,
  nodeBloom: 2.75,
  childBloom: 1.32,
  edgeDraw: 2.0,
  pulseFade: 0.24,
  labelStart: 0.45,
  labelTyping: 1.45,
  childLabelStart: 0.08,
  childLabelTyping: 0.72,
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
    bloom: 1.12 + fnvHash(`${id}:bloom`) * 0.22,
    lead: 1.02 + fnvHash(`${id}:lead`) * 0.14,
    launchOffset: fnvHash(`${id}:launch`) * 0.09,
    swell: 0.08 + fnvHash(`${id}:swell`) * 0.08,
    rim: 0.28 + fnvHash(`${id}:rim`) * 0.16,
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
  return {
    from,
    to,
    start: Math.max(0, Math.max(sTime, tTime) - m.lead),
    duration: m.lead + bloomSpan(false, m.bloom) + 0.04,
    strength: 0.7 + fnvHash(`${edge.id}:light`) * 0.28,
    tail: 0.1 + fnvHash(`${edge.id}:tail`) * 0.08,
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
    haloScale: coreScale * 1.75,
    light: quintic(local / 1.6),
    haloLight: quintic(local / 1.8) * (0.76 + rimWave * (isRoot ? 0.42 : m?.rim ?? 0.42)),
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
  for (let lane = 0; lane < 3; lane++) {
    const laneT = t - lane * 1.7;
    if (laneT < 0) continue;
    const cycle = Math.floor(laneT / 3.8);
    const key = `ambient:${lane}:${cycle}`;
    const wait = cycle * 3.8 + fnvHash(`${key}:wait`) * 0.55;
    const speed = 1.35 + fnvHash(`${key}:speed`) * 0.75;
    const st = edgeProgress(laneT, wait, speed);
    if (st.light > 0) {
      out.push({
        index: Math.floor(fnvHash(`${key}:edge`) * segCount),
        progress: st.progress,
        light: st.light * (0.42 + fnvHash(`${key}:light`) * 0.25),
        reverse: fnvHash(`${key}:direction`) > 0.5,
      });
    }
  }
  return out;
}

// Asymmetric organic 3D hub directions with wide quadrant clearance around ysidd.xyz
const HUB_ANCHORS = {
  "mod-builds": [-3.35, 0.85, 0.72],
  "mod-interests": [1.75, 2.15, -0.78],
  "mod-contact": [3.2, -0.68, 0.88],
  "mod-sports": [-1.05, -2.15, -1.0],
};

function computeOutwardLeafFan(hubVec, idx, total, baseRadius) {
  // Construct orthonormal basis pointing strictly outward away from ysidd.xyz (0,0,0)
  const outward = hubVec.clone().normalize();
  const upRef = Math.abs(outward.y) < 0.88 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const orthoSide = new THREE.Vector3().crossVectors(outward, upRef).normalize();
  const orthoVert = new THREE.Vector3().crossVectors(orthoSide, outward).normalize();

  // Spread across forward hemisphere with alternating tiers so all labels keep vertical & horizontal spacing
  const u = total <= 1 ? 0 : (idx / (total - 1)) * 2 - 1;
  const fanAngle = u * (total >= 6 ? 1.18 : 1.02);
  const signTier = idx % 2 === 0 ? 1 : -1;
  const pitch = signTier * (0.44 + 0.22 * (1 - Math.abs(u)));

  const dir = new THREE.Vector3()
    .addScaledVector(outward, Math.cos(fanAngle) * 0.9 + 0.45)
    .addScaledVector(orthoVert, Math.sin(fanAngle) * 0.88)
    .addScaledVector(orthoSide, pitch * 0.68)
    .normalize();

  const tierRadius = baseRadius * (idx % 2 === 0 ? 1.08 : 0.92);
  return hubVec.clone().addScaledVector(dir, tierRadius);
}

function computeLayout(nodes) {
  const pos = new Map();
  const roots = nodes.filter((n) => !n.parentId);
  roots.forEach((n) => pos.set(n.id, [0, 0, 0]));

  const modules = nodes
    .filter((n) => roots.some((r) => r.id === n.parentId))
    .sort((a, b) => a.id.localeCompare(b.id));

  modules.forEach((mod, idx) => {
    const anchor = HUB_ANCHORS[mod.id] || [
      Math.cos((idx / Math.max(1, modules.length)) * Math.PI * 2) * 3.1,
      (idx % 2 === 0 ? 1 : -1) * 1.3,
      Math.sin((idx / Math.max(1, modules.length)) * Math.PI * 2) * 2.2,
    ];
    pos.set(mod.id, anchor);
    const hubVec = new THREE.Vector3(anchor[0], anchor[1], anchor[2]);
    const hubNorm = hubVec.clone().normalize();
    const minOutwardDist = hubVec.length() + 0.58;

    const children = nodes
      .filter((n) => n.parentId === mod.id)
      .sort((a, b) => a.id.localeCompare(b.id));

    const leafRadius = children.length >= 6 ? 1.96 : children.length === 5 ? 1.54 : 1.36;
    const childVecs = children.map((_, cIdx) =>
      computeOutwardLeafFan(hubVec, cIdx, children.length, leafRadius)
    );

    // Pairwise repulsion pass so sibling stars & labels stay cleanly separated and never pull inward
    const minSep = children.length >= 6 ? 1.34 : 1.04;
    for (let pass = 0; pass < 10; pass++) {
      for (let i = 0; i < childVecs.length; i++) {
        for (let j = i + 1; j < childVecs.length; j++) {
          const delta = new THREE.Vector3().subVectors(childVecs[i], childVecs[j]);
          const dist = delta.length();
          if (dist > 0.001 && dist < minSep) {
            const push = (minSep - dist) * 0.45;
            delta.normalize();
            childVecs[i].addScaledVector(delta, push);
            childVecs[j].addScaledVector(delta, -push);
          }
        }
        // Keep leaves outside parent hub radius toward outer constellation rim
        const curDist = childVecs[i].length();
        if (curDist < minOutwardDist) {
          childVecs[i].addScaledVector(hubNorm, minOutwardDist - curDist);
        }
      }
    }

    children.forEach((child, cIdx) => {
      const worldPt = childVecs[cIdx];
      pos.set(child.id, [worldPt.x, worldPt.y, worldPt.z]);
    });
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
    this.filterMode = "all"; // "all" | "hubs" | "builds" | "interests" | "sports"
    this.filterQuery = "";

    const startDist = this.getDefaultDistance();
    this.camSpherical = {
      theta: 0.06,
      phi: 1.5,
      radius: reducedMotion ? startDist : startDist + 4.2,
    };
    this.camGoal = {
      theta: 0.06,
      phi: 1.5,
      radius: startDist,
    };
    this.lookTarget = new THREE.Vector3(0, 0, 0);
    this.lookGoal = new THREE.Vector3(0, 0, 0);

    this.pointerNDC = new THREE.Vector2(-99, -99);
    this.pointerParallax = { x: 0, y: 0 };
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
      Math.max(TIMING.nodeBloom, bloomSpan(false, 1.34) + 0.14 + 1.9 + TIMING.pulseFade);
    this.timeline = reducedMotion ? this.totalDuration : 0;

    // Pure transparent scene so the constellation floats directly on the global starfield background
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, this.width / Math.max(1, this.height), 0.1, 100);
    this.raycaster = new THREE.Raycaster();
    this.clock = new THREE.Clock();

    this.starMeta = [];
    this.edgeSegments = [];
    this.labelEls = new Map();
    this.filteredNodesSet = new Set(this.nodes.map((n) => n.id));
    this.queryMatchSet = null;

    this.buildStars();
    this.buildEdges();
    this.buildFocusRing();
    this.initRenderer();
    this.buildLabels();
    this.bindEvents();
    this.resize();
    this.animate();
  }

  getDefaultDistance() {
    const aspect = this.width / Math.max(1, this.height);
    const tanHalfV = Math.tan(THREE.MathUtils.degToRad(21));
    const hHalfSpan = this.width < 600 ? 5.35 : 5.75;
    const fitWidth = hHalfSpan / Math.max(0.14, tanHalfV * aspect);
    const base = this.width < 600 ? 15.8 : this.width < 940 ? 13.6 : 12.1;
    return Math.min(34, Math.max(base, fitWidth));
  }

  buildStars() {
    const count = this.nodes.length;
    const coreGeo = new THREE.SphereGeometry(1, 12, 10);
    const coreMat = new THREE.MeshBasicMaterial({ toneMapped: false });
    this.coreInstanced = new THREE.InstancedMesh(coreGeo, coreMat, count);
    this.coreInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    const haloGeo = new THREE.SphereGeometry(1, 14, 12);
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
          float softness = pow(max(dot(normalize(glowNormal), normalize(viewDirection)), 0.0), 2.8);
          gl_FragColor = vec4(glowColor, softness * 0.28);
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
          ? 0.088
          : node.type === "module"
            ? 0.066
            : node.type === "entry"
              ? 0.052
              : 0.038;
      const delay = this.delays.get(node.id) ?? 0;
      const motion = motionFor(node.id);

      this.dummyObj.position.set(p[0], p[1], p[2]);
      this.dummyObj.scale.setScalar(size * 3);
      this.dummyObj.updateMatrix();
      this.coreInstanced.setMatrixAt(i, this.dummyObj.matrix);
      this.haloInstanced.setMatrixAt(i, this.dummyObj.matrix);
      this.tmpColor.setScalar(0.85);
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
        opacity: 0.78,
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
            gl_PointSize = 6.2 * pixelRatio;
          }
        `,
        fragmentShader: `
          varying float pulseStrength;
          void main() {
            float radius = length(gl_PointCoord - vec2(0.5)) * 2.0;
            float glow = exp(-radius * radius * 5.8) * (1.0 - smoothstep(0.75, 1.0, radius));
            gl_FragColor = vec4(vec3(0.86, 0.79, 1.0), glow * pulseStrength);
          }
        `,
      }),
    );
    this.pulsePoints.frustumCulled = false;

    this.scene.add(this.edgeLines, this.trailLines, this.pulsePoints);
  }

  buildFocusRing() {
    const pts = [];
    const segs = 48;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * 0.24, Math.sin(a) * 0.24, 0));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    this.focusRingMat = new THREE.LineBasicMaterial({
      color: 0xb49cff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.focusRing = new THREE.LineLoop(geo, this.focusRingMat);
    this.focusRing.visible = false;
    this.scene.add(this.focusRing);
    this.focusRingScale = 1;
  }

  initRenderer() {
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: window.innerWidth >= 650,
        alpha: true,
        powerPreference: window.innerWidth < 650 ? "low-power" : "high-performance",
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 650 ? 1.25 : 1.75));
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
    // Create labels for all nodes; leaves stay subtle until their branch/hub is focused or hovered
    this.nodes.forEach((n) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `star-label projected-label star-label--${n.type}`;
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

    const setCursorState = (state) => {
      if (!document.documentElement.classList.contains("has-custom-cursor")) {
        this.canvas.style.cursor = state || "";
      }
      document.body.dataset.cursor3d = state || "";
    };

    const onPointerDown = (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      this.drag.active = true;
      this.drag.lastX = e.clientX;
      this.drag.lastY = e.clientY;
      this.drag.distance = 0;
      this.pausedHover = true;
      this.canvas.classList.add("is-grabbing");
      setCursorState("grabbing");
    };

    const onPointerMove = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.pointerNDC.set(
        ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
        -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1,
      );
      this.pointerParallax.x = clamp(this.pointerNDC.x, -1, 1);
      this.pointerParallax.y = clamp(this.pointerNDC.y, -1, 1);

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
        setCursorState(hit ? "pointer" : "grab");
      }
    };

    const onPointerUp = (e) => {
      if (!this.drag.active) return;
      this.drag.active = false;
      this.canvas.classList.remove("is-grabbing");
      setCursorState(this.hoveredId ? "pointer" : "grab");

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
      setCursorState(this.hoveredId ? "pointer" : "grab");
    };
    const onPointerLeave = () => {
      this.pausedHover = false;
      this.pointerParallax.x = 0;
      this.pointerParallax.y = 0;
      if (!this.drag.active) {
        this.setHover(null);
        setCursorState("");
      }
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
    let bestDist = 28;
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
    if (!document.documentElement.classList.contains("has-custom-cursor")) {
      this.canvas.style.cursor = nodeId ? "pointer" : "grab";
    }
    document.body.dataset.cursor3d = nodeId ? "pointer" : "grab";
    if (this.tooltipEl) {
      if (nodeId) {
        const n = this.nodeMap.get(nodeId);
        this.tooltipEl.replaceChildren();
        const strong = document.createElement("strong");
        strong.textContent = n.label;
        const span = document.createElement("span");
        span.textContent = `${n.technology || n.type} · ${n.path}`;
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
      this.lookGoal.set(p[0] * 0.34, p[1] * 0.34, p[2] * 0.34);
      if (this.camGoal.radius > (this.width < 650 ? 11.2 : 9.6)) {
        this.camGoal.radius = this.width < 650 ? 10.8 : 8.9;
      }
    }
    this.onSelectNode?.(nodeId);
  }

  setFilter({ mode = this.filterMode, query = this.filterQuery }) {
    this.filterMode = mode;
    this.filterQuery = query;
    const q = query.trim().toLowerCase();

    const visibleByMode = this.nodes.filter((n) => {
      if (mode === "hubs") return ["repository", "module"].includes(n.type);
      if (mode === "builds") return n.type === "repository" || n.branch === "builds";
      if (mode === "interests") return n.type === "repository" || n.branch === "interests";
      if (mode === "sports") return n.type === "repository" || n.branch === "sports";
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
    this.camGoal.radius = clamp(this.camGoal.radius - 1.6, 6.2, 22);
    this.onInteract?.();
  }

  zoomOut() {
    this.camGoal.radius = clamp(this.camGoal.radius + 1.6, 6.2, 22);
    this.onInteract?.();
  }

  resetCamera() {
    this.selectedId = null;
    this.lookGoal.set(0, 0, 0);
    this.camGoal.theta = 0.06;
    this.camGoal.phi = 1.5;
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
        : Math.min(this.totalDuration + 10000, this.timeline + Math.min(dt, 0.035) * TIMING.playbackRate);
    }

    if (
      !this.reducedMotion &&
      this.timeline >= this.totalDuration &&
      this.autoRotate &&
      !this.pausedHover &&
      !this.drag.active &&
      !this.selectedId
    ) {
      this.camGoal.theta += dt * 0.032;
    }

    const pxOff = this.drag.active ? 0 : this.pointerParallax.x * 0.07;
    const pyOff = this.drag.active ? 0 : this.pointerParallax.y * 0.05;

    const r = this.reducedMotion ? 24 : this.drag.active ? 16 : 4.6;
    this.camSpherical.theta = damp(this.camSpherical.theta, this.camGoal.theta + pxOff, r, dt);
    this.camSpherical.phi = damp(this.camSpherical.phi, clamp(this.camGoal.phi - pyOff, 0.35, 2.75), r, dt);
    this.camSpherical.radius = damp(this.camSpherical.radius, this.camGoal.radius, r, dt);
    this.lookTarget.x = damp(this.lookTarget.x, this.lookGoal.x, 4.6, dt);
    this.lookTarget.y = damp(this.lookTarget.y, this.lookGoal.y, 4.6, dt);
    this.lookTarget.z = damp(this.lookTarget.z, this.lookGoal.z, 4.6, dt);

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

    // Update focus selection orbit ring smoothly
    if (this.focusRing && focus && this.positions.has(focus) && this.filteredNodesSet.has(focus)) {
      const fp = this.positions.get(focus);
      this.focusRing.visible = true;
      this.focusRing.position.set(fp[0], fp[1], fp[2]);
      this.focusRing.quaternion.copy(this.camera.quaternion);
      const targetScale = this.hoveredId === focus ? 1.05 : 0.88;
      this.focusRingScale = damp(this.focusRingScale, targetScale, 9, dt);
      this.focusRing.scale.setScalar(this.focusRingScale);
      this.focusRingMat.opacity = damp(this.focusRingMat.opacity, 0.72, 10, dt);
    } else if (this.focusRing) {
      this.focusRingMat.opacity = damp(this.focusRingMat.opacity, 0, 10, dt);
      if (this.focusRingMat.opacity < 0.02) this.focusRing.visible = false;
    }

    // Update instanced stars & halos
    this.starMeta.forEach((m, i) => {
      const visible = this.filteredNodesSet.has(m.node.id);
      const dimmedByFocus = focus && !connected.has(m.node.id);
      const dimmedByQuery = this.queryMatchSet && !this.queryMatchSet.has(m.node.id);
      const isFocused = focus === m.node.id;
      const isConnected = connected.has(m.node.id);
      const emphasis = isFocused ? 1.55 : isConnected && focus ? 1.15 : 1.0;
      const brightness = !visible
        ? 0.0
        : dimmedByFocus || dimmedByQuery
          ? 0.14
          : isFocused
            ? 1.0
            : m.node.type === "module"
              ? 0.92
              : 0.76;

      const anim = starMotion(this.timeline, m.delay, m.isRoot, m.motion);
      this.dummyObj.position.set(m.pos[0], m.pos[1], m.pos[2]);

      const cScale = visible ? m.size * emphasis * anim.coreScale : 0.0001;
      this.dummyObj.scale.setScalar(cScale);
      this.dummyObj.updateMatrix();
      this.coreInstanced.setMatrixAt(i, this.dummyObj.matrix);

      const coreLevel = brightness * anim.light;
      if (isFocused || m.node.type === "repository" || m.node.type === "module") {
        this.tmpColor.setRGB(coreLevel * 0.9, coreLevel * 0.84, coreLevel * 1.0);
      } else {
        this.tmpColor.setRGB(coreLevel * 0.96, coreLevel * 0.94, coreLevel * 1.0);
      }
      this.coreInstanced.setColorAt(i, this.tmpColor);

      const hScale = visible ? m.size * emphasis * anim.haloScale : 0.0001;
      this.dummyObj.scale.setScalar(hScale);
      this.dummyObj.updateMatrix();
      this.haloInstanced.setMatrixAt(i, this.dummyObj.matrix);
      const haloLevel = brightness * anim.haloLight;
      this.tmpColor.setRGB(haloLevel * 0.74, haloLevel * 0.64, haloLevel * 1.0);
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
      const bright = focus ? (seg.source === focus || seg.target === focus ? 0.72 : 0.04) : 0.24;

      const hx = from[0] + (to[0] - from[0]) * progress;
      const hy = from[1] + (to[1] - from[1]) * progress;
      const hz = from[2] + (to[2] - from[2]) * progress;
      const tailProg = Math.max(0, progress - Math.min(0.08, seg.tail / Math.max(seg.length, 0.001)));

      tPos.setXYZ(
        segIdx * 2,
        from[0] + (to[0] - from[0]) * tailProg,
        from[1] + (to[1] - from[1]) * tailProg,
        from[2] + (to[2] - from[2]) * tailProg,
      );
      tPos.setXYZ(segIdx * 2 + 1, hx, hy, hz);
      tCol.setXYZ(segIdx * 2, 0, 0, 0);
      const q = light * seg.strength * Math.min(0.85, bright * 4);
      tCol.setXYZ(segIdx * 2 + 1, q * 0.78, q * 0.66, q);
      pPos.setXYZ(segIdx, hx, hy, hz);
      pStr.setX(segIdx, light * seg.strength * (focus && bright < 0.1 ? 0.16 : 0.92));
    };

    this.edgeSegments.forEach((seg, idx) => {
      const vis = this.filteredNodesSet.has(seg.source) && this.filteredNodesSet.has(seg.target);
      const isDirect = focus && (seg.source === focus || seg.target === focus);
      const bright = !vis ? 0 : focus ? (isDirect ? 0.72 : 0.045) : 0.22;

      const st = edgeProgress(this.timeline, seg.start, seg.duration);
      ePos.setXYZ(idx * 2, seg.a[0], seg.a[1], seg.a[2]);
      ePos.setXYZ(
        idx * 2 + 1,
        seg.a[0] + (seg.b[0] - seg.a[0]) * st.progress,
        seg.a[1] + (seg.b[1] - seg.a[1]) * st.progress,
        seg.a[2] + (seg.b[2] - seg.a[2]) * st.progress,
      );
      const c = bright * Math.min(1, st.progress * 8);
      eCol.setXYZ(idx * 2, c * 0.82, c * 0.74, c);
      eCol.setXYZ(idx * 2 + 1, c * 0.82, c * 0.74, c);

      if (st.light > 0) writePulse(idx, st.progress, st.light, false);
    });

    if (!this.reducedMotion && this.timeline >= this.totalDuration) {
      for (const pulse of ambientPulses(this.timeline - this.totalDuration - 0.5, this.edgeSegments.length)) {
        writePulse(pulse.index, pulse.progress, pulse.light, pulse.reverse);
      }
    }

    ePos.needsUpdate = true;
    eCol.needsUpdate = true;
    tPos.needsUpdate = true;
    tCol.needsUpdate = true;
    pPos.needsUpdate = true;
    pStr.needsUpdate = true;

    // Projected star labels + collision culling + branch focus leaf auto-reveal
    const placed = [];
    const vec = new THREE.Vector3();
    const focusedNode = focus ? this.nodeMap.get(focus) : null;
    const focusedBranch = focusedNode?.branch;

    // Priority order so root & hubs always place cleanly before leaves
    const sortedForLabels = [...this.starMeta].sort((a, b) => {
      const rank = { repository: 0, module: 1, entry: 2, file: 3 };
      return (rank[a.node.type] ?? 3) - (rank[b.node.type] ?? 3);
    });

    for (const m of sortedForLabels) {
      const el = this.labelEls.get(m.node.id);
      if (!el) continue;

      const isLeaf = m.node.type === "file";
      const showLeaf =
        isLeaf &&
        (focus === m.node.id ||
          connected.has(m.node.id) ||
          (focusedBranch && m.node.branch === focusedBranch) ||
          this.filterMode === "interests" ||
          this.filterMode === "sports" ||
          (this.queryMatchSet && this.queryMatchSet.has(m.node.id)));

      if (!this.filteredNodesSet.has(m.node.id) || (isLeaf && !showLeaf)) {
        el.style.visibility = "hidden";
        el.style.opacity = "0";
        el.style.pointerEvents = "none";
        continue;
      }

      vec.set(m.pos[0], m.pos[1], m.pos[2]).project(this.camera);
      const sx = (vec.x * 0.5 + 0.5) * this.width;
      const sy = (-vec.y * 0.5 + 0.5) * this.height;
      const estW = m.node.label.length * 6.4 + 8;
      const edgeX = this.width < 600 ? 12 : 22;
      const collides = placed.some((b) => Math.abs(sx - b.x) < (estW + b.w) / 2 + 8 && Math.abs(sy - b.y) < 23);
      const clipped = vec.z > 1 || sx < edgeX || sx > this.width - edgeX || sy < 20 || sy > this.height - 26;

      el.style.transform = `translate(-50%, 16px) translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
      el.style.visibility = clipped || collides ? "hidden" : "visible";
      el.style.pointerEvents = clipped || collides ? "none" : "auto";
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
        (focus && !connected.has(m.node.id) && m.node.branch !== focusedBranch) ||
        (this.queryMatchSet && !this.queryMatchSet.has(m.node.id));
      el.style.opacity = String(alpha * (dimmed ? 0.24 : 1));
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
    ctx.clearRect(0, 0, this.width, this.height);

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
      ctx.strokeStyle = `rgba(196, 178, 255, ${rel ? 0.72 : focus ? 0.08 : 0.25})`;
      ctx.lineWidth = rel ? 1.25 : 0.85;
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
      const r = m.node.type === "repository" ? 5 : m.node.type === "module" ? 3.6 : 2.4;
      ctx.fillStyle = `rgba(224, 214, 255, ${dim ? 0.18 : 0.92})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  animate = () => {
    if (this.disposed) return;
    requestAnimationFrame(this.animate);
    if (document.hidden || !this.inView) return;

    const dt = Math.min(0.035, this.clock.getDelta() || 0.016);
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
