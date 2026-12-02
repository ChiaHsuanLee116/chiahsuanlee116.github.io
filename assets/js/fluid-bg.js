(() => {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
  const root = document.documentElement;
  const zh = root.lang === "zh-CN";

  const canvas = document.createElement("canvas");
  canvas.className = "fluid-canvas";
  canvas.setAttribute("aria-hidden", "true");
  document.body.prepend(canvas);
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return;

  // Match streamlines.svg analytical 1440x900 wavy shear + 3 broad Lamb-Oseen vortices
  const FIELD_W = 1440;
  const FIELD_H = 900;
  const THETA = (-8 * Math.PI) / 180;
  const COS_T = Math.cos(THETA);
  const SIN_T = Math.sin(THETA);
  const WX = (2 * Math.PI) / 1550;
  const WY = Math.PI / 1100;
  const VORTICES = [
    { x: 1190, y: 220, g: 3600, rc2: 128 * 128 },
    { x: 210, y: 650, g: -3400, rc2: 135 * 135 },
    { x: 1240, y: 740, g: -2400, rc2: 120 * 120 },
  ];

  let vw = window.innerWidth;
  let vh = window.innerHeight;
  let dpr = 1;
  let mapScale = 1;
  let mapOffX = 0;
  let mapOffY = 0;

  const resize = () => {
    vw = window.innerWidth;
    vh = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(vw * dpr));
    canvas.height = Math.max(1, Math.round(vh * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const covW = vw * 1.12;
    const covH = vh * 1.12;
    mapScale = Math.max(covW / FIELD_W, covH / FIELD_H);
    mapOffX = (vw - FIELD_W * mapScale) * 0.5;
    mapOffY = (vh - FIELD_H * mapScale) * 0.5;
  };
  resize();
  window.addEventListener("resize", resize, { passive: true });

  // Exact velocity (u, v) = (dpsi/dy, -dpsi/dx) in viewport pixels/s
  const velocityAt = (sx, sy) => {
    const fx = (sx - mapOffX) / mapScale;
    const fy = (sy - mapOffY) / mapScale;
    let u = 0.85 * COS_T - 46 * WY * Math.sin(WX * fx + 0.5) * Math.sin(WY * fy);
    let v = 0.85 * SIN_T - 46 * WX * Math.cos(WX * fx + 0.5) * Math.cos(WY * fy);
    for (let i = 0; i < VORTICES.length; i++) {
      const vt = VORTICES[i];
      const dx = fx - vt.x;
      const dy = fy - vt.y;
      const inv = vt.g / (2 * Math.PI * (dx * dx + dy * dy + vt.rc2));
      u += dy * inv;
      v -= dx * inv;
    }
    const mag = Math.hypot(u, v) || 1;
    // Calm, silky speed: ~18..36 px/s
    const speed = 18 + Math.min(18, mag * 6.0);
    return { u: (u / mag) * speed, v: (v / mag) * speed };
  };

  // Translucent floating micro-bubbles
  const BUBBLE_COUNT = 36;
  const TRAIL_LEN = 8;
  const bubbles = [];

  const spawnBubble = (b, randomAge = false) => {
    if (Math.random() < 0.34) {
      const vt = VORTICES[Math.floor(Math.random() * VORTICES.length)];
      const ang = Math.random() * Math.PI * 2;
      const rad = 36 + Math.random() * 195;
      b.x = mapOffX + (vt.x + Math.cos(ang) * rad) * mapScale;
      b.y = mapOffY + (vt.y + Math.sin(ang) * rad) * mapScale;
    } else {
      b.x = Math.random() * vw;
      b.y = Math.random() * vh;
    }
    b.r = 3.2 + Math.random() * 5.0; // 3.2 .. 8.2 px
    b.life = randomAge ? Math.random() * 10.0 : 0;
    b.maxLife = 9.0 + Math.random() * 6.0;
    b.phase = Math.random() * Math.PI * 2;
    b.wobbleFreq = 1.1 + Math.random() * 0.9;
    b.hoverScale = 1;
    b.trail = [{ x: b.x, y: b.y }];
  };

  for (let i = 0; i < BUBBLE_COUNT; i++) {
    const b = {};
    spawnBubble(b, true);
    bubbles.push(b);
  }

  // Pointer & CFD mesh state
  const pointer = {
    x: vw * 0.5,
    y: vh * 0.5,
    tx: vw * 0.5,
    ty: vh * 0.5,
    active: 0,
    inside: false,
    lastSpawn: 0,
  };
  const wake = [];
  const MAX_WAKE = 12;

  // Pop Easter-egg particles & ripple rings
  const bursts = [];
  const droplets = [];
  let popCount = 0;
  let toastTimer = 0;

  const showEasterEggToast = (msg) => {
    const toast = document.querySelector(".copy-toast");
    if (!toast) return;
    clearTimeout(toastTimer);
    toast.textContent = msg;
    toastTimer = setTimeout(() => {
      if (toast.textContent === msg) toast.textContent = "";
    }, 2600);
  };

  const triggerBubblePop = (px, py, radius) => {
    bursts.push({
      x: px,
      y: py,
      r0: Math.max(3, radius),
      rMax: Math.max(12, radius * 2.9),
      age: 0,
      maxAge: 0.42,
    });
    const count = 8 + Math.floor(Math.random() * 5);
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const spd = 28 + Math.random() * 48;
      droplets.push({
        x: px + Math.cos(ang) * radius * 0.6,
        y: py + Math.sin(ang) * radius * 0.6,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 10,
        r: 0.85 + Math.random() * 1.15,
        age: 0,
        maxAge: 0.52 + Math.random() * 0.22,
      });
    }
    popCount += 1;
    showEasterEggToast(
      zh
        ? `已戳破 ${popCount} 个气泡`
        : `Popped ${popCount} ${popCount === 1 ? "bubble" : "bubbles"}`
    );
  };

  const onPointerMove = (e) => {
    if (!finePointer.matches || e.pointerType === "touch") return;
    pointer.tx = e.clientX;
    pointer.ty = e.clientY;
    pointer.inside = true;
    pointer.active = 1;

    const now = performance.now();
    if (now - pointer.lastSpawn > 75 && wake.length < MAX_WAKE) {
      pointer.lastSpawn = now;
      const jit = () => (Math.random() - 0.5) * 24;
      wake.push({
        x: e.clientX + jit(),
        y: e.clientY + jit(),
        age: 0,
        maxAge: 1.15 + Math.random() * 0.45,
        r: 1.6 + Math.random() * 1.2,
      });
    }
  };

  const onPointerDown = (e) => {
    if (reducedMotion.matches || document.hidden) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;
    if (e.target && e.target.closest("a, button, summary, input, select, label, dialog")) return;

    const cx = e.clientX;
    const cy = e.clientY;

    // Check main bubbles first (closest within generous hit radius)
    let hitIdx = -1;
    let bestDist = Infinity;
    for (let i = 0; i < bubbles.length; i++) {
      const b = bubbles[i];
      const d = Math.hypot(cx - b.x, cy - b.y);
      const hitR = Math.max(b.r + 14, 24);
      if (d <= hitR && d < bestDist) {
        bestDist = d;
        hitIdx = i;
      }
    }
    if (hitIdx !== -1) {
      const b = bubbles[hitIdx];
      triggerBubblePop(b.x, b.y, b.r * b.hoverScale);
      spawnBubble(b, false);
      return;
    }

    // Also allow popping cursor wake micro-bubbles
    for (let i = wake.length - 1; i >= 0; i--) {
      const w = wake[i];
      if (Math.hypot(cx - w.x, cy - w.y) <= 22) {
        triggerBubblePop(w.x, w.y, w.r * 1.4);
        wake.splice(i, 1);
        return;
      }
    }
  };

  const clearPointer = () => {
    pointer.inside = false;
  };

  document.addEventListener("pointermove", onPointerMove, { passive: true });
  document.addEventListener("pointerdown", onPointerDown, { passive: true });
  document.documentElement.addEventListener("pointerleave", clearPointer);
  window.addEventListener("blur", clearPointer);

  let rafId = 0;
  let lastTime = 0;

  const marginWeight = (x, y) => {
    const nx = (x / Math.max(1, vw) - 0.5) * 2;
    const ny = (y / Math.max(1, vh) - 0.5) * 2;
    const d = Math.min(1, Math.hypot(nx * 0.9, ny * 0.65));
    return 0.48 + 0.52 * d;
  };

  const spriteCache = {};
  const getBubbleSprite = (isDark, rgbStr) => {
    const key = isDark ? "dark" : "light";
    if (spriteCache[key]) return spriteCache[key];
    const size = 64;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const g = c.getContext("2d");
    const cx = size * 0.5;
    const cy = size * 0.5;
    const r = size * 0.42;

    const grad = g.createRadialGradient(cx - r * 0.32, cy - r * 0.32, r * 0.08, cx, cy, r);
    grad.addColorStop(0, `rgba(255,255,255,${isDark ? 0.34 : 0.48})`);
    grad.addColorStop(0.55, `rgba(${rgbStr},${isDark ? 0.14 : 0.08})`);
    grad.addColorStop(1, `rgba(${rgbStr},${isDark ? 0.34 : 0.24})`);
    g.fillStyle = grad;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fill();

    g.strokeStyle = `rgba(${rgbStr},${isDark ? 0.78 : 0.62})`;
    g.lineWidth = 2.2;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.stroke();

    g.fillStyle = `rgba(255,255,255,${isDark ? 0.78 : 0.92})`;
    g.beginPath();
    g.arc(cx - r * 0.34, cy - r * 0.34, r * 0.21, 0, Math.PI * 2);
    g.fill();

    spriteCache[key] = c;
    return c;
  };

  const drawBubble = (x, y, r, alpha, rgbStr, isDark) => {
    if (alpha <= 0.008 || r <= 0.4) return;
    const sprite = getBubbleSprite(isDark, rgbStr);
    const drawSize = r / 0.42;
    const prevAlpha = ctx.globalAlpha;
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(sprite, x - drawSize * 0.5, y - drawSize * 0.5, drawSize, drawSize);
    ctx.globalAlpha = prevAlpha;
  };

  const drawLocalMesh = (rgbStr, isDark) => {
    if (pointer.active <= 0.02 || !finePointer.matches) return;
    const radius = 122;
    const step = 34;
    const x0 = Math.floor((pointer.x - radius) / step) * step;
    const y0 = Math.floor((pointer.y - radius) / step) * step;
    const cols = Math.ceil((radius * 2) / step) + 1;
    const rows = Math.ceil((radius * 2) / step) + 1;

    const pts = [];
    for (let r = 0; r < rows; r++) {
      const row = [];
      const gy = y0 + r * step;
      for (let c = 0; c < cols; c++) {
        const gx = x0 + c * step;
        const dx = gx - pointer.x;
        const dy = gy - pointer.y;
        const dist = Math.hypot(dx, dy);
        if (dist > radius + step) {
          row.push(null);
          continue;
        }
        const falloff = Math.max(0, 1 - dist / radius);
        const smooth = falloff * falloff * (3 - 2 * falloff);
        const vel = velocityAt(gx, gy);
        const push = dist > 1 ? (6.0 * smooth) / dist : 0;
        row.push({
          x: gx + dx * push + vel.u * 0.14 * smooth,
          y: gy + dy * push + vel.v * 0.14 * smooth,
          w: smooth,
        });
      }
      pts.push(row);
    }

    const baseAlpha = (isDark ? 0.13 : 0.10) * pointer.active;
    ctx.lineWidth = 0.6;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const p = pts[r][c];
        if (!p || p.w <= 0.01) continue;
        if (c + 1 < cols && pts[r][c + 1]) {
          const q = pts[r][c + 1];
          const a = baseAlpha * Math.min(p.w, q.w);
          if (a > 0.004) {
            ctx.strokeStyle = `rgba(${rgbStr},${a.toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.stroke();
          }
        }
        if (r + 1 < rows && pts[r + 1][c]) {
          const q = pts[r + 1][c];
          const a = baseAlpha * Math.min(p.w, q.w);
          if (a > 0.004) {
            ctx.strokeStyle = `rgba(${rgbStr},${a.toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.stroke();
          }
        }
      }
    }
  };

  const frame = (ts) => {
    rafId = 0;
    if (reducedMotion.matches || document.hidden) return;
    const dt = lastTime ? Math.min(0.05, (ts - lastTime) / 1000) : 0.016;
    lastTime = ts;

    pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 14);
    pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 14);
    pointer.active = Math.max(0, pointer.active - dt * (pointer.inside ? 0.85 : 1.6));

    const isDark = root.dataset.theme === "dark";
    const rgbStr = isDark ? "142,197,232" : "27,79,120";
    const bubbleMaxAlpha = isDark ? 0.44 : 0.36;

    ctx.clearRect(0, 0, vw, vh);

    // 1. Local deformed CFD mesh around cursor
    drawLocalMesh(rgbStr, isDark);

    // 2. Advect & render buoyant micro-bubbles along the vortex field
    ctx.lineCap = "round";
    for (let i = 0; i < bubbles.length; i++) {
      const b = bubbles[i];
      b.life += dt;
      if (b.life >= b.maxLife || b.x < -50 || b.x > vw + 50 || b.y < -50 || b.y > vh + 50) {
        spawnBubble(b, false);
        continue;
      }
      // RK2 advection + gentle lateral bubble sway & slight buoyancy rise
      const v1 = velocityAt(b.x, b.y);
      const v2 = velocityAt(b.x + v1.u * dt * 0.5, b.y + v1.v * dt * 0.5);
      const speed = Math.hypot(v2.u, v2.v) || 1;
      const sway = Math.sin(b.life * b.wobbleFreq + b.phase) * 5.5;
      const perpX = -v2.v / speed;
      const perpY = v2.u / speed;

      b.x += (v2.u + perpX * sway) * dt;
      b.y += (v2.v + perpY * sway - 2.8) * dt;
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > TRAIL_LEN) b.trail.shift();

      // Hover feedback when cursor is nearby
      const hovering =
        finePointer.matches && pointer.inside && Math.hypot(pointer.x - b.x, pointer.y - b.y) <= b.r + 16;
      const targetScale = hovering ? 1.18 : 1.0;
      b.hoverScale += (targetScale - b.hoverScale) * Math.min(1, dt * 12);

      const env = Math.sin((b.life / b.maxLife) * Math.PI);
      const alpha = Math.min(0.75, bubbleMaxAlpha * env * marginWeight(b.x, b.y) * (hovering ? 1.35 : 1));
      if (alpha <= 0.01) continue;

      // Subtle continuous wake ribbon behind larger bubbles
      if (b.trail.length >= 2) {
        for (let k = 1; k < b.trail.length; k++) {
          const wa = alpha * (k / b.trail.length) * 0.22;
          ctx.strokeStyle = `rgba(${rgbStr},${wa.toFixed(3)})`;
          ctx.lineWidth = Math.max(0.5, b.r * 0.16 * (k / b.trail.length));
          ctx.beginPath();
          ctx.moveTo(b.trail[k - 1].x, b.trail[k - 1].y);
          ctx.lineTo(b.trail[k].x, b.trail[k].y);
          ctx.stroke();
        }
      }

      const breathe = 1 + 0.05 * Math.sin(b.life * 2.2 + b.phase);
      drawBubble(b.x, b.y, b.r * b.hoverScale * breathe, alpha, rgbStr, isDark);
    }

    // 3. Cursor wake micro-bubbles & faint mesh links
    for (let i = wake.length - 1; i >= 0; i--) {
      const w = wake[i];
      w.age += dt;
      if (w.age >= w.maxAge) {
        wake.splice(i, 1);
        continue;
      }
      const v = velocityAt(w.x, w.y);
      w.x += v.u * dt * 1.15;
      w.y += (v.v - 3.5) * dt * 1.15;
      const fade = 1 - w.age / w.maxAge;
      const wa = (isDark ? 0.42 : 0.34) * fade * fade;

      drawBubble(w.x, w.y, w.r, wa, rgbStr, isDark);

      ctx.lineWidth = 0.55;
      for (let j = 0; j < bubbles.length; j++) {
        const b = bubbles[j];
        const dist = Math.hypot(w.x - b.x, w.y - b.y);
        if (dist < 72) {
          const la = wa * (1 - dist / 72) * 0.35;
          if (la > 0.008) {
            ctx.strokeStyle = `rgba(${rgbStr},${la.toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(w.x, w.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }
    }

    // 4. Popped bubble Easter egg: expanding capillary ring + daughter micro-droplets
    for (let i = bursts.length - 1; i >= 0; i--) {
      const ring = bursts[i];
      ring.age += dt;
      if (ring.age >= ring.maxAge) {
        bursts.splice(i, 1);
        continue;
      }
      const p = ring.age / ring.maxAge;
      const ease = 1 - (1 - p) * (1 - p);
      const rad = ring.r0 + (ring.rMax - ring.r0) * ease;
      const ra = (isDark ? 0.55 : 0.45) * (1 - p);
      ctx.strokeStyle = `rgba(${rgbStr},${ra.toFixed(3)})`;
      ctx.lineWidth = Math.max(0.5, 1.3 * (1 - p));
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, rad, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (let i = droplets.length - 1; i >= 0; i--) {
      const d = droplets[i];
      d.age += dt;
      if (d.age >= d.maxAge) {
        droplets.splice(i, 1);
        continue;
      }
      const v = velocityAt(d.x, d.y);
      d.vx *= Math.pow(0.25, dt);
      d.vy = d.vy * Math.pow(0.25, dt) + 34 * dt; // gentle drag + gravity
      d.x += (d.vx + v.u * 0.45) * dt;
      d.y += (d.vy + v.v * 0.45) * dt;
      const p = d.age / d.maxAge;
      const da = (isDark ? 0.65 : 0.52) * (1 - p * p);
      ctx.fillStyle = `rgba(${rgbStr},${da.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, Math.max(0.4, d.r * (1 - p * 0.45)), 0, Math.PI * 2);
      ctx.fill();
    }

    rafId = requestAnimationFrame(frame);
  };

  const syncPlayback = () => {
    if (reducedMotion.matches || document.hidden) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      ctx.clearRect(0, 0, vw, vh);
      lastTime = 0;
    } else if (!rafId) {
      lastTime = 0;
      rafId = requestAnimationFrame(frame);
    }
  };

  reducedMotion.addEventListener("change", syncPlayback);
  document.addEventListener("visibilitychange", syncPlayback);
  syncPlayback();
})();
