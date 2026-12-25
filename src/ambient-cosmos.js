// Global independent interactive starfield + micro-grain shimmer across the full page

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export class AmbientCosmos {
  constructor({ canvas, reducedMotion = false }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.reducedMotion = reducedMotion;
    this.disposed = false;

    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.scrollY = window.scrollY || 0;
    this.smoothScrollY = this.scrollY;

    this.pointer = { x: -9999, y: -9999, nx: 0, ny: 0, active: false };
    this.smoothPointer = { x: -9999, y: -9999, nx: 0, ny: 0 };
    this.ripples = [];

    this.buildStars();
    this.resize();
    this.bindEvents();
    this.lastTime = performance.now();
    this.animate();
  }

  buildStars() {
    const count = this.width < 680 ? 190 : 340;
    this.stars = Array.from({ length: count }, (_, i) => {
      const layer = (i % 3) + 1; // 1 = far, 2 = mid, 3 = near
      const isLavender = i % 4 === 0 || i % 7 === 0;
      return {
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        ox: 0,
        oy: 0,
        vx: (Math.random() - 0.5) * (0.04 * layer),
        vy: -0.025 * layer - Math.random() * 0.03,
        size: 0.45 + layer * 0.34 + Math.random() * 0.35,
        depth: layer * 0.35,
        phase: Math.random() * Math.PI * 2,
        twinkleSpeed: 0.65 + Math.random() * 1.4,
        baseAlpha: 0.14 + layer * 0.09 + Math.random() * 0.14,
        lavender: isLavender,
      };
    });
  }

  bindEvents() {
    const onPointerMove = (e) => {
      this.pointer.x = e.clientX;
      this.pointer.y = e.clientY;
      this.pointer.nx = (e.clientX / Math.max(1, this.width)) * 2 - 1;
      this.pointer.ny = (e.clientY / Math.max(1, this.height)) * 2 - 1;
      this.pointer.active = true;
    };

    const onPointerLeave = () => {
      this.pointer.active = false;
      this.pointer.nx = 0;
      this.pointer.ny = 0;
    };

    const onPointerDown = (e) => {
      if (this.reducedMotion) return;
      this.ripples.push({
        x: e.clientX,
        y: e.clientY,
        radius: 6,
        maxRadius: Math.min(260, Math.max(150, this.width * 0.18)),
        alpha: 0.38,
      });
      if (this.ripples.length > 5) this.ripples.shift();
    };

    const onScroll = () => {
      this.scrollY = window.scrollY || 0;
    };

    const onResize = () => {
      const prevW = this.width;
      this.resize();
      if (Math.abs(prevW - this.width) > 160) {
        this.buildStars();
      }
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("mouseleave", onPointerLeave);
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });

    this._cleanup = () => {
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("mouseleave", onPointerLeave);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }

  resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  animate = () => {
    if (this.disposed) return;
    requestAnimationFrame(this.animate);
    if (document.hidden || !this.ctx) return;

    const now = performance.now();
    const dt = Math.min(0.035, (now - this.lastTime) * 0.001 || 0.016);
    this.lastTime = now;
    const elapsed = now * 0.001;

    const damp = this.reducedMotion ? 1 : 1 - Math.exp(-7 * dt);
    this.smoothScrollY += (this.scrollY - this.smoothScrollY) * damp;
    this.smoothPointer.nx += (this.pointer.nx - this.smoothPointer.nx) * damp;
    this.smoothPointer.ny += (this.pointer.ny - this.smoothPointer.ny) * damp;
    if (this.pointer.active) {
      this.smoothPointer.x += (this.pointer.x - this.smoothPointer.x) * (1 - Math.exp(-16 * dt));
      this.smoothPointer.y += (this.pointer.y - this.smoothPointer.y) * (1 - Math.exp(-16 * dt));
    }

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    // Subtle pointer nebula wash
    if (this.pointer.active && !this.reducedMotion) {
      const grad = ctx.createRadialGradient(
        this.smoothPointer.x,
        this.smoothPointer.y,
        0,
        this.smoothPointer.x,
        this.smoothPointer.y,
        240,
      );
      grad.addColorStop(0, "rgba(180, 156, 255, 0.048)");
      grad.addColorStop(0.45, "rgba(122, 90, 248, 0.02)");
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(
        Math.max(0, this.smoothPointer.x - 240),
        Math.max(0, this.smoothPointer.y - 240),
        480,
        480,
      );
    }

    // Update & render expanding interactive click ripples
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.radius += dt * 290;
      rp.alpha *= Math.exp(-3.4 * dt);
      if (rp.alpha < 0.015 || rp.radius > rp.maxRadius) {
        this.ripples.splice(i, 1);
        continue;
      }
      ctx.strokeStyle = `rgba(180, 156, 255, ${rp.alpha.toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Update & render parallax + pointer-reactive stars
    const nearPtrs = [];
    const scrollOffsetFactor = 0.22;

    for (let i = 0; i < this.stars.length; i++) {
      const s = this.stars[i];
      if (!this.reducedMotion) {
        s.x += s.vx * (dt * 60);
        s.y += s.vy * (dt * 60);
        if (s.x < -10) s.x = this.width + 10;
        if (s.x > this.width + 10) s.x = -10;
        if (s.y < -10) s.y = this.height + 10;
        if (s.y > this.height + 10) s.y = -10;
      }

      // Compute wrapped screen coordinates with scroll & depth parallax
      let sx = s.x - this.smoothPointer.nx * 18 * s.depth;
      let sy =
        ((s.y - this.smoothScrollY * scrollOffsetFactor * s.depth) % this.height + this.height) %
        this.height;
      sy -= this.smoothPointer.ny * 14 * s.depth;

      sx = ((sx % this.width) + this.width) % this.width;

      // Local interactive pointer deflection + proximity luminescence
      let proximity = 0;
      if (this.pointer.active && !this.reducedMotion) {
        const dx = sx - this.smoothPointer.x;
        const dy = sy - this.smoothPointer.y;
        const distSq = dx * dx + dy * dy;
        const radius = 155;
        if (distSq < radius * radius) {
          const dist = Math.sqrt(distSq) || 1;
          const force = (1 - dist / radius) * (1 - dist / radius);
          s.ox += ((dx / dist) * force * 24 - s.ox) * (1 - Math.exp(-8 * dt));
          s.oy += ((dy / dist) * force * 24 - s.oy) * (1 - Math.exp(-8 * dt));
          proximity = force;
          if (nearPtrs.length < 18 && force > 0.08) {
            nearPtrs.push({ x: sx + s.ox, y: sy + s.oy, p: force });
          }
        } else {
          s.ox *= Math.exp(-4.5 * dt);
          s.oy *= Math.exp(-4.5 * dt);
        }
      } else {
        s.ox *= Math.exp(-5 * dt);
        s.oy *= Math.exp(-5 * dt);
      }

      // Ripple perturbation boost
      let rippleBoost = 0;
      for (let r = 0; r < this.ripples.length; r++) {
        const rp = this.ripples[r];
        const d = Math.hypot(sx - rp.x, sy - rp.y);
        const delta = Math.abs(d - rp.radius);
        if (delta < 28) {
          rippleBoost = Math.max(rippleBoost, (1 - delta / 28) * rp.alpha * 1.4);
        }
      }

      const px = sx + s.ox;
      const py = sy + s.oy;
      const twinkle = this.reducedMotion ? 1 : 0.72 + 0.28 * Math.sin(elapsed * s.twinkleSpeed + s.phase);
      const alpha = clamp(s.baseAlpha * twinkle + proximity * 0.55 + rippleBoost, 0.05, 0.95);
      const radius = s.size + proximity * 0.9 + rippleBoost * 0.8;

      ctx.fillStyle =
        s.lavender || proximity > 0.25 || rippleBoost > 0.1
          ? `rgba(202, 184, 255, ${alpha.toFixed(3)})`
          : `rgba(246, 244, 251, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px, py, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ultra-delicate constellation filaments between stars right around the pointer
    if (nearPtrs.length >= 2 && !this.reducedMotion) {
      ctx.lineWidth = 0.65;
      for (let i = 0; i < nearPtrs.length; i++) {
        const a = nearPtrs[i];
        const dPtr = Math.hypot(a.x - this.smoothPointer.x, a.y - this.smoothPointer.y);
        if (dPtr < 115) {
          ctx.strokeStyle = `rgba(180, 156, 255, ${(a.p * 0.22).toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(this.smoothPointer.x, this.smoothPointer.y);
          ctx.lineTo(a.x, a.y);
          ctx.stroke();
        }
      }
    }
  };

  destroy() {
    this.disposed = true;
    this._cleanup?.();
  }
}
