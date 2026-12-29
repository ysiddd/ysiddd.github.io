import * as THREE from "../assets/vendor/three.module.min.js";

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function drawProceduralArtwork(ctx, w, h, project) {
  ctx.save();
  if (project.id === "farecheck") {
    // Architectural radar + Pune-Mumbai curved transit arc
    ctx.strokeStyle = "rgba(180, 156, 255, 0.16)";
    ctx.lineWidth = 1.5;
    for (let r = 65; r <= 240; r += 55) {
      ctx.beginPath();
      ctx.arc(w * 0.52, h * 0.54, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    const p1 = { x: w * 0.24, y: h * 0.65 };
    const p2 = { x: w * 0.76, y: h * 0.36 };
    ctx.strokeStyle = "#b49cff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.quadraticCurveTo(w * 0.48, h * 0.24, p2.x, p2.y);
    ctx.stroke();

    [p1, p2].forEach((pt, idx) => {
      ctx.fillStyle = idx === 0 ? "#dcd1ff" : "#b49cff";
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(220, 209, 255, 0.4)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 16, 0, Math.PI * 2);
      ctx.stroke();
    });

    ctx.fillStyle = "rgba(180, 156, 255, 0.72)";
    ctx.font = '500 15px "JetBrains Mono", monospace';
    ctx.fillText("PUNE ⇄ MUMBAI · 9.4 KM", w * 0.24, h * 0.76);
  } else if (project.id === "repomentor") {
    // Mini 3D star-graph schematic
    const pts = [
      [w * 0.5, h * 0.48, 8],
      [w * 0.34, h * 0.36, 5],
      [w * 0.66, h * 0.35, 5],
      [w * 0.38, h * 0.64, 4.5],
      [w * 0.64, h * 0.62, 5.5],
      [w * 0.51, h * 0.28, 4],
      [w * 0.25, h * 0.5, 3.5],
      [w * 0.75, h * 0.5, 3.5],
    ];
    const edges = [
      [0, 1], [0, 2], [0, 3], [0, 4], [0, 5],
      [1, 5], [1, 6], [2, 5], [2, 7], [3, 6], [4, 7],
    ];
    ctx.strokeStyle = "rgba(180, 156, 255, 0.38)";
    ctx.lineWidth = 1.4;
    edges.forEach(([a, b]) => {
      ctx.beginPath();
      ctx.moveTo(pts[a][0], pts[a][1]);
      ctx.lineTo(pts[b][0], pts[b][1]);
      ctx.stroke();
    });
    pts.forEach(([x, y, r], i) => {
      const grad = ctx.createRadialGradient(x, y, 0, x, y, r * 4);
      grad.addColorStop(0, i === 0 ? "#ffffff" : "#b49cff");
      grad.addColorStop(0.4, "rgba(180, 156, 255, 0.35)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r * 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#f6f4fb";
      ctx.beginPath();
      ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (project.id === "briefready") {
    // EvidenceGuard source-bracketed lines schematic
    const x0 = w * 0.16;
    const barW = w * 0.68;
    const rows = [
      { y: h * 0.34, w: 0.75, hi: false },
      { y: h * 0.42, w: 0.92, hi: true },
      { y: h * 0.5, w: 0.62, hi: false },
      { y: h * 0.58, w: 0.84, hi: true },
      { y: h * 0.66, w: 0.5, hi: false },
    ];
    rows.forEach((row) => {
      ctx.fillStyle = row.hi ? "rgba(180, 156, 255, 0.24)" : "rgba(255, 255, 255, 0.08)";
      ctx.fillRect(x0, row.y, barW * row.w, 13);
      if (row.hi) {
        ctx.fillStyle = "#b49cff";
        ctx.fillRect(x0, row.y, 4, 13);
      }
    });
    ctx.strokeStyle = "rgba(180, 156, 255, 0.4)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x0 - 20, h * 0.27, barW + 40, h * 0.48);
  } else if (project.id === "foundry") {
    // Minimal QR label + matching signal rings schematic
    const cx = w * 0.5;
    const cy = h * 0.47;
    ctx.strokeStyle = "rgba(180, 156, 255, 0.2)";
    ctx.lineWidth = 1.5;
    [58, 102, 148].forEach((r) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.strokeStyle = "#b49cff";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(cx - 34, cy - 34, 68, 68);
    ctx.fillStyle = "rgba(220, 209, 255, 0.85)";
    [[cx - 20, cy - 20], [cx + 8, cy - 20], [cx - 20, cy + 8]].forEach(([rx, ry]) => {
      ctx.fillRect(rx, ry, 14, 14);
    });
    ctx.fillStyle = "#b49cff";
    ctx.fillRect(cx + 8, cy + 8, 14, 14);
  }
  ctx.restore();
}

function createMonolithTexture(project) {
  const w = 768;
  const h = 512;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  const paint = (img = null) => {
    // Base deep obsidian-lavender gradient
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, "#0b0913");
    bg.addColorStop(1, "#030306");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    if (img) {
      // Draw cover artwork with sleek obsidian + lavender duotone framing
      const scale = Math.max(w / img.width, (h * 0.72) / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.save();
      ctx.globalAlpha = project.id === "foundry" ? 0.56 : 0.78;
      ctx.drawImage(img, (w - dw) * 0.5, (h - dh) * 0.44, dw, dh);
      // Lavender atmospheric glaze + dark fade toward top & bottom plates
      ctx.globalCompositeOperation = "color";
      ctx.fillStyle = "rgba(155, 130, 245, 0.48)";
      ctx.fillRect(0, 0, w, h);
      if (project.id === "foundry") {
        ctx.globalCompositeOperation = "source-over";
        ctx.fillStyle = "rgba(10, 8, 18, 0.34)";
        ctx.fillRect(0, 0, w, h);
      }
      ctx.restore();
    } else {
      drawProceduralArtwork(ctx, w, h, project);
    }

    // Top & Bottom clean dark vignettes so typography is ultra-legible
    const topFade = ctx.createLinearGradient(0, 0, 0, 120);
    topFade.addColorStop(0, "rgba(0, 0, 0, 0.92)");
    topFade.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = topFade;
    ctx.fillRect(0, 0, w, 120);

    const botFade = ctx.createLinearGradient(0, h - 175, 0, h);
    botFade.addColorStop(0, "rgba(0, 0, 0, 0)");
    botFade.addColorStop(0.55, "rgba(5, 4, 10, 0.88)");
    botFade.addColorStop(1, "rgba(5, 4, 10, 0.98)");
    ctx.fillStyle = botFade;
    ctx.fillRect(0, h - 175, w, 175);

    // Subtle hairline inner frame
    ctx.strokeStyle = "rgba(180, 156, 255, 0.25)";
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, w - 36, h - 36);

    // Top code bar
    ctx.fillStyle = "#b49cff";
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText(`// ${project.index}`, 40, 56);

    ctx.fillStyle = "rgba(246, 244, 251, 0.68)";
    ctx.font = '500 16px "JetBrains Mono", monospace';
    const tagMetrics = ctx.measureText(project.codeTag);
    ctx.fillText(project.codeTag, w - 40 - tagMetrics.width, 56);

    // Bottom clean plate typography (no cluttered description)
    ctx.fillStyle = "#f6f4fb";
    ctx.font = '700 42px "Space Grotesk", sans-serif';
    ctx.fillText(project.name, 40, h - 82);

    ctx.fillStyle = "#b49cff";
    ctx.font = '500 19px "JetBrains Mono", monospace';
    ctx.fillText(project.subtitle, 40, h - 46);

    ctx.fillStyle = "rgba(246, 244, 251, 0.72)";
    ctx.font = '500 16px "JetBrains Mono", monospace';
    const cta = "INSPECT [↗]";
    const ctaW = ctx.measureText(cta).width;
    ctx.fillText(cta, w - 40 - ctaW, h - 46);

    texture.needsUpdate = true;
  };

  paint(null);

  if (project.image) {
    const img = new Image();
    img.onload = () => paint(img);
    img.src = project.image;
  }

  return { texture, canvas };
}

export class MonolithScene {
  constructor({ canvas, projects, reducedMotion = false, onChangeIndex, onOpenProject, onHoverProject }) {
    this.canvas = canvas;
    this.projects = projects;
    this.reducedMotion = reducedMotion;
    this.onChangeIndex = onChangeIndex;
    this.onOpenProject = onOpenProject;
    this.onHoverProject = onHoverProject;

    this.width = canvas.clientWidth || window.innerWidth;
    this.height = canvas.clientHeight || 520;
    this.inView = true;
    this.disposed = false;
    this.useFallback2D = false;

    this.activeIndex = 0;
    this.orbitAngle = 0;
    this.targetOrbitAngle = 0;
    this.hoveredIndex = -1;

    this.pointerNDC = new THREE.Vector2(-99, -99);
    this.pointerNorm = { x: 0, y: 0 };
    this.drag = { active: false, startX: 0, lastX: 0, distance: 0 };

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, this.width / Math.max(1, this.height), 0.1, 80);
    this.camera.position.set(0, 0.25, this.getCameraZ());

    this.raycaster = new THREE.Raycaster();
    this.clock = new THREE.Clock();
    this.slabs = [];

    this.buildSlabs();
    this.initRenderer();
    this.bindEvents();
    this.resize();
    this.animate();
  }

  getCameraZ() {
    if (this.width < 560) return 10.6;
    if (this.width < 920) return 9.4;
    return 8.4;
  }

  buildSlabs() {
    this.carouselGroup = new THREE.Group();
    this.scene.add(this.carouselGroup);

    const slabW = 3.55;
    const slabH = 2.36;

    this.projects.forEach((project, idx) => {
      const group = new THREE.Group();
      const { texture, canvas } = createMonolithTexture(project);

      const faceMat = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: 1,
      });
      const faceMesh = new THREE.Mesh(new THREE.PlaneGeometry(slabW, slabH), faceMat);
      faceMesh.userData.projectIndex = idx;

      const backMat = new THREE.MeshBasicMaterial({
        color: 0x05040a,
        transparent: true,
        opacity: 0.96,
      });
      const backMesh = new THREE.Mesh(new THREE.BoxGeometry(slabW, slabH, 0.06), backMat);
      backMesh.position.z = -0.035;

      const edgesGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(slabW + 0.03, slabH + 0.03, 0.08));
      const edgesMat = new THREE.LineBasicMaterial({
        color: 0xb49cff,
        transparent: true,
        opacity: 0.36,
      });
      const rimLines = new THREE.LineSegments(edgesGeo, edgesMat);
      rimLines.position.z = -0.02;

      group.add(backMesh, faceMesh, rimLines);
      this.carouselGroup.add(group);

    this.slabs.push({
        project,
        idx,
        group,
        faceMesh,
        faceMat,
        edgesMat,
        canvas2dTex: canvas,
        tiltX: 0,
        tiltY: 0,
        zBoost: 0,
      });
    });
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

  setIndex(index) {
    const count = this.projects.length;
    const target = ((index % count) + count) % count;
    const step = (Math.PI * 2) / count;
    const currentNorm = ((this.activeIndex % count) + count) % count;
    let delta = target - currentNorm;
    if (delta > count / 2) delta -= count;
    if (delta < -count / 2) delta += count;

    this.activeIndex = target;
    this.targetOrbitAngle -= delta * step;
    this.onChangeIndex?.(target);
  }

  step(delta) {
    this.setIndex(this.activeIndex + delta);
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

    const setCursorState = (state) => {
      if (!document.documentElement.classList.contains("has-custom-cursor")) {
        this.canvas.style.cursor = state || "";
      }
      document.body.dataset.cursor3d = state || "";
    };

    const onPointerDown = (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      this.drag.active = true;
      this.drag.startX = e.clientX;
      this.drag.lastX = e.clientX;
      this.drag.distance = 0;
      this.canvas.classList.add("is-grabbing");
      setCursorState("grabbing");
    };

    const onPointerMove = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.pointerNDC.set(
        ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
        -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1,
      );
      this.pointerNorm.x = this.pointerNDC.x;
      this.pointerNorm.y = this.pointerNDC.y;

      if (this.drag.active) {
        const dx = e.clientX - this.drag.lastX;
        this.drag.lastX = e.clientX;
        this.drag.distance += Math.abs(dx);
        this.targetOrbitAngle += dx * 0.0052;
        return;
      }

      if (e.pointerType !== "touch") {
        const hit = this.pickSlab();
        if (hit !== this.hoveredIndex) {
          this.hoveredIndex = hit;
          setCursorState(hit >= 0 ? "pointer" : "grab");
          if (hit >= 0) this.onHoverProject?.(hit);
        }
      }
    };

    const onPointerLeave = () => {
      if (!this.drag.active) setCursorState("");
    };

    const onWheel = (e) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 4) {
        e.preventDefault();
        this.targetOrbitAngle -= e.deltaX * 0.0025;
        window.clearTimeout(this._wheelTimer);
        this._wheelTimer = window.setTimeout(() => {
          const step = (Math.PI * 2) / this.projects.length;
          const snappedSteps = Math.round(-this.targetOrbitAngle / step);
          this.targetOrbitAngle = -snappedSteps * step;
          const count = this.projects.length;
          this.activeIndex = ((snappedSteps % count) + count) % count;
          this.onChangeIndex?.(this.activeIndex);
        }, 140);
      }
    };

    const onPointerUp = (e) => {
      if (!this.drag.active) return;
      this.drag.active = false;
      this.canvas.classList.remove("is-grabbing");
      setCursorState(this.hoveredIndex >= 0 ? "pointer" : "grab");

      const step = (Math.PI * 2) / this.projects.length;
      if (this.drag.distance < 9) {
        const rect = this.canvas.getBoundingClientRect();
        this.pointerNDC.set(
          ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
          -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1,
        );
        const hit = this.pickSlab();
        if (hit >= 0) {
          if (hit === this.activeIndex) {
            this.onOpenProject?.(this.projects[hit].id);
          } else {
            this.setIndex(hit);
          }
        }
      } else {
        // Snap to closest monolith after drag
        const snappedSteps = Math.round(-this.targetOrbitAngle / step);
        this.targetOrbitAngle = -snappedSteps * step;
        const count = this.projects.length;
        this.activeIndex = ((snappedSteps % count) + count) % count;
        this.onChangeIndex?.(this.activeIndex);
      }
    };

    this.canvas.addEventListener("pointerdown", onPointerDown);
    this.canvas.addEventListener("pointerleave", onPointerLeave);
    this.canvas.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    window.addEventListener("resize", () => this.resize());

    this._cleanup = () => {
      observer.disconnect();
      this.canvas.removeEventListener("pointerdown", onPointerDown);
      this.canvas.removeEventListener("pointerleave", onPointerLeave);
      this.canvas.removeEventListener("wheel", onWheel);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }

  pickSlab() {
    if (this.useFallback2D) {
      // Simple front card hit area on 2D fallback
      if (Math.abs(this.pointerNDC.x) < 0.42 && Math.abs(this.pointerNDC.y) < 0.65) {
        return this.activeIndex;
      }
      return -1;
    }
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hits = this.raycaster.intersectObjects(
      this.slabs.map((s) => s.faceMesh),
      false,
    );
    if (!hits.length) return -1;
    return hits[0].object.userData.projectIndex ?? -1;
  }

  resize() {
    const parent = this.canvas.parentElement;
    this.width = parent?.clientWidth || window.innerWidth;
    this.height = parent?.clientHeight || 520;
    this.camera.aspect = this.width / Math.max(1, this.height);
    this.camera.position.z = this.getCameraZ();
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
  }

  renderFallback2D() {
    const ctx = this.ctx2d;
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);

    const step = (Math.PI * 2) / this.projects.length;
    const rx = Math.min(this.width * 0.34, 340);
    const cw = Math.min(this.width * 0.72, 460);
    const ch = cw * 0.66;

    const ordered = this.slabs
      .map((s, i) => {
        const a = i * step + this.orbitAngle;
        return { s, a, z: Math.cos(a) };
      })
      .sort((a, b) => a.z - b.z);

    ordered.forEach(({ s, a, z }) => {
      const scale = 0.56 + ((z + 1) * 0.5) * 0.44;
      const x = this.width * 0.5 + Math.sin(a) * rx;
      const y = this.height * 0.5 - z * 16;
      const dw = cw * scale;
      const dh = ch * scale;
      ctx.save();
      ctx.globalAlpha = clamp(0.22 + ((z + 1) * 0.5) * 0.78, 0.2, 1);
      ctx.drawImage(s.canvas2dTex, x - dw * 0.5, y - dh * 0.5, dw, dh);
      ctx.strokeStyle = s.idx === this.activeIndex ? "#b49cff" : "rgba(180, 156, 255, 0.25)";
      ctx.lineWidth = s.idx === this.activeIndex ? 2 : 1;
      ctx.strokeRect(x - dw * 0.5, y - dh * 0.5, dw, dh);
      ctx.restore();
    });
  }

  animate = () => {
    if (this.disposed) return;
    requestAnimationFrame(this.animate);
    if (document.hidden || !this.inView) return;

    const dt = Math.min(0.05, this.clock.getDelta() || 0.016);
    const elapsed = this.clock.elapsedTime;

    const damp = this.reducedMotion ? 1 : 1 - Math.exp(-8.5 * dt);
    this.orbitAngle += (this.targetOrbitAngle - this.orbitAngle) * damp;

    const count = this.projects.length;
    const step = (Math.PI * 2) / count;
    const radiusX = this.width < 600 ? 4.2 : 5.65;
    const radiusZ = this.width < 600 ? 3.4 : 4.35;

    this.slabs.forEach((s, i) => {
      const a = i * step + this.orbitAngle;
      const x = Math.sin(a) * radiusX;
      const z = Math.cos(a) * radiusZ - 1.2;
      const frontness = clamp((Math.cos(a) + 1) * 0.5, 0, 1);
      const isHovered = this.hoveredIndex === i;
      const isActive = this.activeIndex === i;

      const hoverBoost = isHovered ? 0.28 : 0;
      s.zBoost += (hoverBoost - s.zBoost) * damp;

      const floatY = this.reducedMotion ? 0 : Math.sin(elapsed * 1.1 + i * 1.1) * 0.06;
      s.group.position.set(x, floatY, z + s.zBoost);

      // Magnetic 3D cursor tilt on focused / hovered slab
      const targetTiltY = (isActive || isHovered) && !this.drag.active ? this.pointerNorm.x * 0.14 : -Math.sin(a) * 0.42;
      const targetTiltX = (isActive || isHovered) && !this.drag.active ? -this.pointerNorm.y * 0.1 : 0;
      s.tiltY += (targetTiltY - s.tiltY) * damp;
      s.tiltX += (targetTiltX - s.tiltX) * damp;
      s.group.rotation.set(s.tiltX, s.tiltY, 0);

      const scale = 0.62 + frontness * 0.38 + (isHovered ? 0.03 : 0);
      s.group.scale.setScalar(scale);

      s.faceMat.opacity = 0.28 + Math.pow(frontness, 1.4) * 0.72;
      s.edgesMat.opacity = isActive || isHovered ? 0.92 : 0.14 + frontness * 0.28;
    });

    if (this.dustPoints && !this.reducedMotion) {
      this.dustPoints.rotation.y = elapsed * 0.025;
    }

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
