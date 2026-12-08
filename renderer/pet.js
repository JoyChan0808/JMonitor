/* JMonitor · 原画赛璐璐 4 帧高清动态小火焰狮子（眨眼 / 微笑 / 抬爪 / 开心跃起 + 火焰光环与火星） */
(function () {
  const petWrap = document.getElementById('petView');
  const backCv = document.getElementById('petBack');
  const frontCv = document.getElementById('petFront');
  const rig = document.getElementById('lionRig');
  if (!petWrap || !backCv || !frontCv || !rig) return;

  // 预加载全部 4 帧高清赛璐璐透明精灵（切换零闪烁、高分屏锐利不糊）
  rig.innerHTML = [
    ['idle', 'icons/lion-idle.png'],
    ['blink', 'icons/lion-blink.png'],
    ['paw', 'icons/lion-paw.png'],
    ['happy', 'icons/lion-happy.png'],
  ]
    .map(
      ([k, src], i) =>
        `<img class="lion-frame${i === 0 ? ' on' : ''}" data-f="${k}" src="${src}" alt="Fire Leo" draggable="false" />`
    )
    .join('');

  const frames = {};
  for (const el of rig.querySelectorAll('.lion-frame')) {
    frames[el.dataset.f] = el;
  }

  const bctx = backCv.getContext('2d');
  const fctx = frontCv.getContext('2d');
  let raf = null;
  let active = false;
  let runningCount = 0;
  let hovering = false;
  let lastTs = 0;
  let W = 136;
  let H = 142;
  const embers = [];

  // 自然动作状态机（眨眼 / 抬爪 / 开心欢跃）
  let curFrame = 'idle';
  let state = 'idle'; // 'idle' | 'blink' | 'paw' | 'happy'
  let stateEnd = 0;
  let doubleBlink = false;
  let nextBlink = 2.2;
  let nextAction = 4.2;

  function showFrame(name) {
    if (curFrame === name || !frames[name]) return;
    if (frames[curFrame]) frames[curFrame].classList.remove('on');
    frames[name].classList.add('on');
    curFrame = name;
  }

  function spawnEmber(randomY) {
    const side = Math.random() > 0.5 ? 1 : -1;
    const x = W * 0.5 + side * (W * (0.26 + Math.random() * 0.19));
    return {
      x,
      y: randomY ? H * (0.14 + Math.random() * 0.68) : H * (0.66 + Math.random() * 0.14),
      vx: side * (2.5 + Math.random() * 6.5),
      vy: -(15 + Math.random() * 22),
      r: 0.9 + Math.random() * 1.4,
      life: randomY ? Math.random() : 0,
      maxLife: 1.0 + Math.random() * 1.2,
      phase: Math.random() * Math.PI * 2,
      hot: Math.random() > 0.4,
    };
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = petWrap.clientWidth || 136;
    H = petWrap.clientHeight || 142;
    for (const [cv, ctx] of [
      [backCv, bctx],
      [frontCv, fctx],
    ]) {
      cv.width = Math.max(1, Math.floor(W * dpr));
      cv.height = Math.max(1, Math.floor(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    if (!embers.length) {
      for (let i = 0; i < 16; i++) embers.push(spawnEmber(true));
    }
  }

  function drawFireAura(nowSec) {
    bctx.clearRect(0, 0, W, H);
    const cx = W * 0.48;
    const cy = H * 0.80;
    const boost = runningCount > 0 || state === 'happy' ? 1.25 : 1.0;
    const pulse = 0.94 + 0.06 * Math.sin(nowSec * 3.2);
    const rx = W * 0.31 * pulse;
    const ry = H * 0.068 * pulse;

    bctx.save();
    bctx.translate(cx, cy);

    const glow = bctx.createRadialGradient(0, 0, rx * 0.3, 0, 0, rx * 1.18);
    glow.addColorStop(0, 'rgba(255, 168, 64, 0)');
    glow.addColorStop(0.58, `rgba(255, 136, 40, ${(0.24 * boost).toFixed(3)})`);
    glow.addColorStop(0.84, `rgba(255, 82, 20, ${(0.12 * boost).toFixed(3)})`);
    glow.addColorStop(1, 'rgba(255, 60, 10, 0)');
    bctx.fillStyle = glow;
    bctx.beginPath();
    bctx.ellipse(0, 0, rx * 1.18, ry * 1.35, 0, 0, Math.PI * 2);
    bctx.fill();

    const speed = runningCount > 0 ? 2.5 : 1.65;
    for (let k = 0; k < 2; k++) {
      const head = nowSec * speed + k * Math.PI;
      const steps = 16;
      for (let s = 0; s < steps; s++) {
        const frac = s / steps;
        const a = head - (1 - frac) * 1.65;
        const px = Math.cos(a) * rx;
        const py = Math.sin(a) * ry;
        const rad = (0.7 + frac * 1.7) * boost;
        const al = frac * frac * (k === 0 ? 0.85 : 0.65);
        const g = bctx.createRadialGradient(px, py, 0, px, py, rad * 2.0);
        g.addColorStop(0, `rgba(255, 242, 180, ${al.toFixed(3)})`);
        g.addColorStop(0.5, `rgba(255, 128, 36, ${(al * 0.65).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255, 70, 16, 0)');
        bctx.fillStyle = g;
        bctx.beginPath();
        bctx.arc(px, py, rad * 2.0, 0, Math.PI * 2);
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
      e.x += (e.vx + Math.sin(nowSec * 3.6 + e.phase) * 12) * dt;
      const alpha = p < 0.18 ? p / 0.18 : 1 - (p - 0.18) / 0.82;
      const r = e.r * (1 - p * 0.45);
      const g = fctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, r * 2.2);
      if (e.hot) {
        g.addColorStop(0, `rgba(255, 244, 180, ${(alpha * 0.92).toFixed(3)})`);
        g.addColorStop(0.48, `rgba(255, 148, 48, ${(alpha * 0.68).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255, 78, 18, 0)');
      } else {
        g.addColorStop(0, `rgba(255, 200, 96, ${(alpha * 0.85).toFixed(3)})`);
        g.addColorStop(0.5, `rgba(255, 102, 34, ${(alpha * 0.58).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255, 50, 12, 0)');
      }
      fctx.fillStyle = g;
      fctx.beginPath();
      fctx.arc(e.x, e.y, r * 2.2, 0, Math.PI * 2);
      fctx.fill();
    }
  }

  function updateMotion(dt, nowSec) {
    const busy = runningCount > 0;

    // 动作状态机切换：自然眨眼 / 抬爪 / 开心跃起
    if (state !== 'idle' && nowSec >= stateEnd) {
      if (state === 'blink' && doubleBlink) {
        doubleBlink = false;
        state = 'idle';
        showFrame('idle');
        nextBlink = 0.14; // 快速双眨第二下
      } else {
        state = 'idle';
        showFrame('idle');
      }
    }

    if (state === 'idle') {
      nextBlink -= dt;
      nextAction -= dt;
      if (nextBlink <= 0) {
        state = 'blink';
        stateEnd = nowSec + 0.18;
        doubleBlink = Math.random() < 0.28;
        nextBlink = 2.6 + Math.random() * 3.0;
        showFrame('blink');
      } else if (nextAction <= 0) {
        const doHappy = busy ? Math.random() < 0.45 : Math.random() < 0.25;
        state = doHappy ? 'happy' : 'paw';
        stateEnd = nowSec + (doHappy ? 0.65 : 0.85);
        nextAction = busy ? 2.2 + Math.random() * 2.2 : 4.2 + Math.random() * 3.8;
        showFrame(state);
      }
    }

    // 细腻呼吸弹性 + 轻盈跃动（不拉糊清晰赛璐璐线条）
    const breath = Math.sin(nowSec * (busy ? 3.4 : 2.1));
    let sx = 1 + breath * 0.016;
    let sy = 1 - breath * 0.018;
    let ty = -breath * 1.4;
    let rot = Math.sin(nowSec * (busy ? 2.2 : 1.15)) * (busy ? 2.2 : 1.3);

    if (state === 'paw') {
      ty -= 2.2;
      rot -= 1.8;
    } else if (state === 'happy') {
      const bounce = Math.abs(Math.sin(nowSec * 9.5));
      ty -= 4.5 + bounce * 3.5;
      sx = 0.985 + bounce * 0.02;
      sy = 1.02 - bounce * 0.015;
    } else if (state === 'blink') {
      sy *= 0.99;
      ty += 0.6;
    }

    if (!rig.classList.contains('hop')) {
      rig.style.transform = `translateY(${ty.toFixed(2)}px) scale(${sx.toFixed(4)}, ${sy.toFixed(4)}) rotate(${rot.toFixed(2)}deg)`;
    }
  }

  function loop(ts) {
    if (!active) return;
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    const nowSec = ts / 1000;
    drawFireAura(nowSec);
    updateMotion(dt, nowSec);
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

  // 鼠标移上时开心欢跃打招呼
  petWrap.addEventListener('mouseenter', () => {
    hovering = true;
    const nowSec = performance.now() / 1000;
    state = 'happy';
    stateEnd = nowSec + 0.62;
    showFrame('happy');
  });
  petWrap.addEventListener('mouseleave', () => {
    hovering = false;
  });

  // 拖拽 vs 点击区分（移动 < 5px 视为点击 -> 开心一跳弹出迷你窗；>= 5px 自由拖动）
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
      showFrame('happy');
      rig.classList.add('hop');
      setTimeout(() => {
        rig.classList.remove('hop');
        showFrame('idle');
        window.jm && window.jm.win('mini');
      }, 150);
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
