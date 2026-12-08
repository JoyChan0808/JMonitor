/* JMonitor · 火焰小狮子动态桌宠引擎（火焰光环 + 飘升火星 + 呼吸/点击互动 + 自由拖拽） */
(function () {
  const petWrap = document.getElementById('petView');
  const backCv = document.getElementById('petBack');
  const frontCv = document.getElementById('petFront');
  const rig = document.getElementById('lionRig');
  if (!petWrap || !backCv || !frontCv || !rig) return;

  const bctx = backCv.getContext('2d');
  const fctx = frontCv.getContext('2d');
  let raf = null;
  let active = false;
  let runningCount = 0;
  let lastTs = 0;
  let W = 128;
  let H = 132;
  const embers = [];

  function spawnEmber(randomY) {
    // 避开小狮子正脸区域，让火星围绕鬃毛外缘与火焰尾巴自然上升
    const side = Math.random() > 0.5 ? 1 : -1;
    const x = W * 0.5 + side * (W * (0.24 + Math.random() * 0.2));
    return {
      x,
      y: randomY ? H * (0.15 + Math.random() * 0.65) : H * (0.64 + Math.random() * 0.16),
      vx: side * (3 + Math.random() * 8),
      vy: -(16 + Math.random() * 24),
      r: 0.9 + Math.random() * 1.6,
      life: randomY ? Math.random() : 0,
      maxLife: 1.0 + Math.random() * 1.2,
      phase: Math.random() * Math.PI * 2,
      hot: Math.random() > 0.4,
    };
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = petWrap.clientWidth || 128;
    H = petWrap.clientHeight || 132;
    for (const [cv, ctx] of [
      [backCv, bctx],
      [frontCv, fctx],
    ]) {
      cv.width = Math.max(1, Math.floor(W * dpr));
      cv.height = Math.max(1, Math.floor(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    if (!embers.length) {
      for (let i = 0; i < 20; i++) embers.push(spawnEmber(true));
    }
  }

  function drawFireAura(nowSec) {
    bctx.clearRect(0, 0, W, H);
    const cx = W * 0.48;
    const cy = H * 0.81;
    const boost = runningCount > 0 ? 1.25 : 1.0;
    const pulse = 0.92 + 0.08 * Math.sin(nowSec * 3.4);
    const rx = W * 0.34 * pulse;
    const ry = H * 0.085 * pulse;

    bctx.save();
    bctx.translate(cx, cy);

    // 脚底自然接地柔影（贴地立体，无四周脏灰光晕）
    const sh = bctx.createRadialGradient(0, 1, 2, 0, 1, rx * 0.95);
    sh.addColorStop(0, 'rgba(20, 10, 4, 0.36)');
    sh.addColorStop(0.65, 'rgba(20, 10, 4, 0.12)');
    sh.addColorStop(1, 'rgba(20, 10, 4, 0)');
    bctx.fillStyle = sh;
    bctx.beginPath();
    bctx.ellipse(0, 1, rx * 0.95, ry * 0.95, 0, 0, Math.PI * 2);
    bctx.fill();

    // 柔和旋转金橙光环晕（细腻渐隐，无线条生硬感）
    const glow = bctx.createRadialGradient(0, 0, rx * 0.35, 0, 0, rx * 1.22);
    glow.addColorStop(0, 'rgba(255, 165, 60, 0)');
    glow.addColorStop(0.55, `rgba(255, 130, 38, ${(0.24 * boost).toFixed(3)})`);
    glow.addColorStop(0.82, `rgba(255, 86, 22, ${(0.14 * boost).toFixed(3)})`);
    glow.addColorStop(1, 'rgba(255, 60, 10, 0)');
    bctx.fillStyle = glow;
    bctx.beginPath();
    bctx.ellipse(0, 0, rx * 1.22, ry * 1.45, 0, 0, Math.PI * 2);
    bctx.fill();

    // 沿椭圆环绕奔跑的流光火点（收尖渐变尾迹，像真正旋转的火环）
    const speed = runningCount > 0 ? 2.6 : 1.7;
    for (let k = 0; k < 2; k++) {
      const head = nowSec * speed + k * Math.PI;
      const steps = 18;
      for (let s = 0; s < steps; s++) {
        const frac = s / steps; // 0 = 尾端淡，1 = 头部亮
        const a = head - (1 - frac) * 1.75;
        const px = Math.cos(a) * rx;
        const py = Math.sin(a) * ry;
        const rad = (0.8 + frac * 2.1) * boost;
        const al = frac * frac * (k === 0 ? 0.85 : 0.68);
        const g = bctx.createRadialGradient(px, py, 0, px, py, rad * 2.2);
        g.addColorStop(0, `rgba(255, 240, 175, ${al.toFixed(3)})`);
        g.addColorStop(0.5, `rgba(255, 128, 36, ${(al * 0.65).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255, 70, 16, 0)');
        bctx.fillStyle = g;
        bctx.beginPath();
        bctx.arc(px, py, rad * 2.2, 0, Math.PI * 2);
        bctx.fill();
      }
    }

    bctx.restore();
  }

  function drawEmbers(dt, nowSec) {
    fctx.clearRect(0, 0, W, H);
    const speedMul = runningCount > 0 ? 1.35 : 1.0;
    for (let i = 0; i < embers.length; i++) {
      const e = embers[i];
      e.life += dt * speedMul;
      if (e.life >= e.maxLife || e.y < -6) {
        embers[i] = spawnEmber(false);
        continue;
      }
      const p = e.life / e.maxLife;
      e.y += e.vy * dt * speedMul;
      e.x += (e.vx + Math.sin(nowSec * 3.8 + e.phase) * 14) * dt;
      const alpha = p < 0.18 ? p / 0.18 : 1 - (p - 0.18) / 0.82;
      const r = e.r * (1 - p * 0.45);

      const g = fctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, r * 2.4);
      if (e.hot) {
        g.addColorStop(0, `rgba(255, 244, 180, ${(alpha * 0.95).toFixed(3)})`);
        g.addColorStop(0.45, `rgba(255, 148, 48, ${(alpha * 0.72).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255, 78, 18, 0)');
      } else {
        g.addColorStop(0, `rgba(255, 200, 96, ${(alpha * 0.9).toFixed(3)})`);
        g.addColorStop(0.5, `rgba(255, 102, 34, ${(alpha * 0.6).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255, 50, 12, 0)');
      }
      fctx.fillStyle = g;
      fctx.beginPath();
      fctx.arc(e.x, e.y, r * 2.4, 0, Math.PI * 2);
      fctx.fill();
    }
  }

  function loop(ts) {
    if (!active) return;
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    const nowSec = ts / 1000;
    drawFireAura(nowSec);
    drawEmbers(dt, nowSec);
    raf = requestAnimationFrame(loop);
  }

  function setActive(on) {
    active = !!on;
    if (active) {
      resize();
      lastTs = 0;
      if (!raf) raf = requestAnimationFrame(loop);
    } else if (raf) {
      cancelAnimationFrame(raf);
      raf = null;
    }
  }

  // 拖拽 vs 点击区分（移动 < 5px 视为点击 -> 展开迷你窗；>= 5px 视为拖动桌宠）
  let dragging = false;
  let moved = false;
  let startScreenX = 0;
  let startScreenY = 0;
  let lastScreenX = 0;
  let lastScreenY = 0;

  petWrap.addEventListener('mousedown', (e) => {
    if (e.button === 2) {
      window.jm && window.jm.win('pet-menu');
      return;
    }
    if (e.button !== 0) return;
    dragging = true;
    moved = false;
    startScreenX = lastScreenX = e.screenX;
    startScreenY = lastScreenY = e.screenY;
    petWrap.classList.add('grabbing');
  });

  window.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    const dx = e.screenX - lastScreenX;
    const dy = e.screenY - lastScreenY;
    if (!moved && Math.hypot(e.screenX - startScreenX, e.screenY - startScreenY) >= 5) {
      moved = true;
    }
    if (moved && (dx !== 0 || dy !== 0)) {
      lastScreenX = e.screenX;
      lastScreenY = e.screenY;
      window.jm && window.jm.petMove && window.jm.petMove(dx, dy);
    }
  });

  window.addEventListener('mouseup', () => {
    if (!dragging) return;
    dragging = false;
    petWrap.classList.remove('grabbing');
    if (!moved) {
      // 点击小狮子 -> 开心一跳然后展开迷你窗！
      rig.classList.add('hop');
      setTimeout(() => {
        rig.classList.remove('hop');
        window.jm && window.jm.win('mini');
      }, 110);
    }
  });

  petWrap.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    window.jm && window.jm.win('pet-menu');
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && raf) {
      cancelAnimationFrame(raf);
      raf = null;
    } else if (!document.hidden && active && !raf) {
      lastTs = 0;
      raf = requestAnimationFrame(loop);
    }
  });

  window.jmPet = {
    setActive,
    setRunning: (n) => {
      runningCount = n || 0;
      petWrap.classList.toggle('busy', runningCount > 0);
    },
    setSummary: (text) => {
      const b = document.getElementById('petBadge');
      if (b) b.textContent = text;
    },
  };
})();
