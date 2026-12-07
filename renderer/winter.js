/* JMonitor · 冬日飘雪 & 霜晶玻璃纹理引擎（纯 Canvas，零外部依赖） */
(function () {
  /* ---------- 1. 程序化精细凝霜贴图（贴合玻璃边角的细腻冰雾 + 极细晶针） ---------- */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeCornerFrost(corner, seed) {
    const W = 220;
    const H = 140;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    const rand = mulberry32(seed);

    ctx.save();
    if (corner === 'tr') {
      ctx.translate(W, 0);
      ctx.scale(-1, 1);
    } else if (corner === 'bl') {
      ctx.translate(0, H);
      ctx.scale(1, -1);
    } else if (corner === 'br') {
      ctx.translate(W, H);
      ctx.scale(-1, -1);
    }

    // 1) 柔和磨砂冰雾（纯径向衰减，无任何矩形接缝，像玻璃结了薄薄一层霜气）
    const mist1 = ctx.createRadialGradient(4, 4, 1, 14, 12, 108);
    mist1.addColorStop(0, 'rgba(235, 246, 255, 0.25)');
    mist1.addColorStop(0.28, 'rgba(205, 228, 255, 0.11)');
    mist1.addColorStop(0.62, 'rgba(170, 206, 248, 0.03)');
    mist1.addColorStop(1, 'rgba(170, 206, 248, 0)');
    ctx.fillStyle = mist1;
    ctx.fillRect(0, 0, W, H);

    // 2) 极细羽状冰晶短针（收紧长度和透明度，细腻高级，不杂乱）
    function drawCrystal(x, y, angle, len, depth, alpha) {
      if (depth <= 0 || len < 3.5) return;
      const ex = x + Math.cos(angle) * len;
      const ey = y + Math.sin(angle) * len;

      const g = ctx.createLinearGradient(x, y, ex, ey);
      g.addColorStop(0, `rgba(242, 250, 255, ${alpha})`);
      g.addColorStop(0.65, `rgba(210, 232, 255, ${alpha * 0.45})`);
      g.addColorStop(1, 'rgba(190, 222, 255, 0)');

      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(ex, ey);
      ctx.strokeStyle = g;
      ctx.lineWidth = Math.max(0.38, depth * 0.32);
      ctx.lineCap = 'round';
      ctx.stroke();

      const subCount = depth === 3 ? 4 : 2;
      for (let i = 1; i <= subCount; i++) {
        const t = i / (subCount + 0.7) + (rand() - 0.5) * 0.07;
        const bx = x + (ex - x) * t;
        const by = y + (ey - y) * t;
        const spread = 0.42 + rand() * 0.36;
        const side = i % 2 === 0 ? 1 : -1;
        const subLen = len * (0.28 + rand() * 0.2) * (1 - t * 0.5);
        drawCrystal(bx, by, angle + side * spread, subLen, depth - 1, alpha * 0.68);
      }
    }

    // 边角 7 簇紧致细霜晶
    for (let i = 0; i < 7; i++) {
      const a = 0.08 + (i / 6) * 1.38 + (rand() - 0.5) * 0.14;
      const ox = rand() * 8;
      const oy = rand() * 6;
      const len = 26 + rand() * 34;
      drawCrystal(ox, oy, a, len, 3, 0.22 + rand() * 0.14);
    }
    // 顶部边缘极浅微霜
    for (let i = 0; i < 5; i++) {
      const ox = 24 + i * 26 + rand() * 14;
      drawCrystal(ox, 0.5, 0.5 + rand() * 0.85, 10 + rand() * 14, 2, 0.14 + rand() * 0.08);
    }
    // 侧边极浅微霜
    for (let i = 0; i < 4; i++) {
      const oy = 18 + i * 20 + rand() * 10;
      drawCrystal(0.5, oy, 0.15 + rand() * 0.7, 10 + rand() * 13, 2, 0.13 + rand() * 0.08);
    }

    // 3) 细密霜砂微粒（像真实结霜玻璃的结晶颗粒质感）
    for (let i = 0; i < 240; i++) {
      const dist = Math.pow(rand(), 2.15) * 115;
      const ang = rand() * Math.PI * 0.5;
      const px = Math.cos(ang) * dist * 1.3;
      const py = Math.sin(ang) * dist * 0.85;
      if (px > W || py > H) continue;
      const fade = Math.max(0, 1 - dist / 115);
      const r = 0.35 + rand() * 0.85;
      ctx.fillStyle = `rgba(240, 250, 255, ${(fade * (0.14 + rand() * 0.36)).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
    return c.toDataURL('image/png');
  }

  function applyFrostTextures() {
    const root = document.documentElement.style;
    root.setProperty('--frost-tl', `url("${makeCornerFrost('tl', 1019)}")`);
    root.setProperty('--frost-tr', `url("${makeCornerFrost('tr', 2083)}")`);
    root.setProperty('--frost-bl', `url("${makeCornerFrost('bl', 3167)}")`);
    root.setProperty('--frost-br', `url("${makeCornerFrost('br', 4259)}")`);
  }

  /* ---------- 2. 细腻双层景深飘雪引擎（复刻截图清冽星点雪花感） ---------- */
  class SnowEngine {
    constructor(backCanvas, frontCanvas) {
      this.back = backCanvas;
      this.front = frontCanvas;
      this.bctx = backCanvas ? backCanvas.getContext('2d') : null;
      this.fctx = frontCanvas ? frontCanvas.getContext('2d') : null;
      this.backFlakes = [];
      this.frontFlakes = [];
      this.raf = null;
      this.enabled = localStorage.getItem('jm_snow') !== '0';
      this.lastTime = 0;
      this.w = 0;
      this.h = 0;
      this.resize();
      this.syncUI();
      if (this.enabled) this.start();

      window.addEventListener('resize', () => this.resize());
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) this.pauseLoop();
        else if (this.enabled) this.start();
      });
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.w = w;
      this.h = h;
      for (const [cv, ctx] of [
        [this.back, this.bctx],
        [this.front, this.fctx],
      ]) {
        if (!cv || !ctx) continue;
        cv.width = Math.max(1, Math.floor(w * dpr));
        cv.height = Math.max(1, Math.floor(h * dpr));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      const area = w * h;
      const isMini = w < 420;
      const backCount = isMini ? 36 : Math.max(85, Math.min(160, Math.round(area / 7600)));
      const frontCount = isMini ? 8 : Math.max(18, Math.min(30, Math.round(area / 42000)));
      this.backFlakes = this.buildFlakes(backCount, false);
      this.frontFlakes = this.buildFlakes(frontCount, true);
      if (this.enabled) this.renderFrame(0);
    }

    buildFlakes(count, isFront) {
      const arr = [];
      for (let i = 0; i < count; i++) {
        const depth = isFront ? 0.75 + Math.random() * 0.25 : Math.random();
        arr.push({
          x: Math.random() * this.w,
          y: Math.random() * this.h,
          r: isFront ? 0.75 + Math.random() * 0.9 : 0.6 + depth * 1.45,
          vy: isFront ? 22 + Math.random() * 18 : 11 + depth * 28,
          vx: (Math.random() - 0.42) * 9,
          swayAmp: 5 + Math.random() * 12,
          swayFreq: 0.4 + Math.random() * 0.7,
          phase: Math.random() * Math.PI * 2,
          alpha: isFront ? 0.26 + Math.random() * 0.36 : 0.26 + depth * 0.66,
          twinkle: 0.6 + Math.random() * 1.4,
          glow: !isFront && depth > 0.86,
          tint: Math.random() > 0.75 ? [210, 234, 255] : [255, 255, 255],
        });
      }
      return arr;
    }

    drawList(ctx, flakes, dt, nowSec) {
      if (!ctx) return;
      ctx.clearRect(0, 0, this.w, this.h);
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.vy * dt;
        f.x += (f.vx + Math.sin(nowSec * f.swayFreq + f.phase) * f.swayAmp * 0.35) * dt;
        if (f.y > this.h + 8) {
          f.y = -6;
          f.x = Math.random() * this.w;
        }
        if (f.x > this.w + 8) f.x = -6;
        if (f.x < -8) f.x = this.w + 6;

        const pulse = 0.84 + 0.16 * Math.sin(nowSec * f.twinkle + f.phase);
        const a = f.alpha * pulse;
        const [r, g, b] = f.tint;

        if (f.glow) {
          const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 2.1);
          grad.addColorStop(0, `rgba(${r},${g},${b},${a.toFixed(3)})`);
          grad.addColorStop(0.5, `rgba(${r},${g},${b},${(a * 0.4).toFixed(3)})`);
          grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r * 2.1, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(${r},${g},${b},${a.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    renderFrame(dt) {
      const nowSec = performance.now() / 1000;
      this.drawList(this.bctx, this.backFlakes, dt, nowSec);
      this.drawList(this.fctx, this.frontFlakes, dt, nowSec);
    }

    loop = (ts) => {
      if (!this.enabled) return;
      const dt = this.lastTime ? Math.min(0.05, (ts - this.lastTime) / 1000) : 0.016;
      this.lastTime = ts;
      this.renderFrame(dt);
      this.raf = requestAnimationFrame(this.loop);
    };

    start() {
      if (this.raf) return;
      this.lastTime = 0;
      this.raf = requestAnimationFrame(this.loop);
    }

    pauseLoop() {
      if (this.raf) {
        cancelAnimationFrame(this.raf);
        this.raf = null;
      }
    }

    toggle() {
      this.enabled = !this.enabled;
      localStorage.setItem('jm_snow', this.enabled ? '1' : '0');
      this.syncUI();
      if (this.enabled) this.start();
      else this.pauseLoop();
    }

    syncUI() {
      document.body.classList.toggle('no-snow', !this.enabled);
      const btn = document.getElementById('snowToggle');
      if (btn) {
        btn.classList.toggle('off', !this.enabled);
        btn.title = this.enabled ? '隐藏飘雪' : '开启飘雪';
        btn.innerHTML = this.enabled
          ? '<span class="snow-ico">❄</span><span class="snow-label">隐藏飘雪</span><span class="snow-x">×</span>'
          : '<span class="snow-ico">❄</span><span class="snow-label">开启飘雪</span>';
      }
    }
  }

  applyFrostTextures();
  const engine = new SnowEngine(
    document.getElementById('snowBack'),
    document.getElementById('snowFront')
  );
  window.jmWinter = {
    toggleSnow: () => engine.toggle(),
    resize: () => engine.resize(),
  };
})();
