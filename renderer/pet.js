/* JMonitor · 矢量化高清动态小火焰狮子（Live2D 级口/眼/耳/手脚/尾巴/火焰自然动画） */
(function () {
  const petWrap = document.getElementById('petView');
  const backCv = document.getElementById('petBack');
  const frontCv = document.getElementById('petFront');
  const rig = document.getElementById('lionRig');
  if (!petWrap || !backCv || !frontCv || !rig) return;

  // 注入高清矢量可动小狮子（完全参照 ファイア・リオ 配色与比例，任意 DPI 零模糊）
  rig.innerHTML = `
  <svg id="lionSvg" class="lion-svg" viewBox="0 0 240 240" width="240" height="240" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="furBody" x1="35%" y1="10%" x2="70%" y2="95%">
        <stop offset="0%" stop-color="#FFD482"/>
        <stop offset="55%" stop-color="#F2AA4C"/>
        <stop offset="100%" stop-color="#D9822B"/>
      </linearGradient>
      <linearGradient id="furFace" x1="40%" y1="5%" x2="60%" y2="98%">
        <stop offset="0%" stop-color="#FFE09C"/>
        <stop offset="52%" stop-color="#F8BA60"/>
        <stop offset="100%" stop-color="#E5983E"/>
      </linearGradient>
      <linearGradient id="furPaw" x1="30%" y1="0%" x2="70%" y2="100%">
        <stop offset="0%" stop-color="#FFD688"/>
        <stop offset="65%" stop-color="#F0A74A"/>
        <stop offset="100%" stop-color="#D47E28"/>
      </linearGradient>
      <linearGradient id="earIn" x1="50%" y1="0%" x2="50%" y2="100%">
        <stop offset="0%" stop-color="#B8642A"/>
        <stop offset="100%" stop-color="#7B3715"/>
      </linearGradient>
      <linearGradient id="maneOuter" x1="50%" y1="0%" x2="50%" y2="100%">
        <stop offset="0%" stop-color="#FF9426"/>
        <stop offset="48%" stop-color="#E84F18"/>
        <stop offset="100%" stop-color="#B1280B"/>
      </linearGradient>
      <linearGradient id="maneCrest" x1="50%" y1="0%" x2="50%" y2="100%">
        <stop offset="0%" stop-color="#FFF28C"/>
        <stop offset="35%" stop-color="#FF9B24"/>
        <stop offset="82%" stop-color="#EE4E16"/>
        <stop offset="100%" stop-color="#C2300D"/>
      </linearGradient>
      <linearGradient id="tailFlame" x1="50%" y1="0%" x2="50%" y2="100%">
        <stop offset="0%" stop-color="#FFF49A"/>
        <stop offset="38%" stop-color="#FFA226"/>
        <stop offset="78%" stop-color="#EC4B14"/>
        <stop offset="100%" stop-color="#B82A0A"/>
      </linearGradient>
      <linearGradient id="collarGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FF862A"/>
        <stop offset="55%" stop-color="#DF4714"/>
        <stop offset="100%" stop-color="#A6250B"/>
      </linearGradient>
      <linearGradient id="gemGrad" x1="25%" y1="10%" x2="75%" y2="90%">
        <stop offset="0%" stop-color="#FFD0B0"/>
        <stop offset="35%" stop-color="#F53820"/>
        <stop offset="100%" stop-color="#7D0B08"/>
      </linearGradient>
      <linearGradient id="irisGrad" x1="50%" y1="0%" x2="50%" y2="100%">
        <stop offset="0%" stop-color="#2D1006"/>
        <stop offset="48%" stop-color="#6B2B0D"/>
        <stop offset="82%" stop-color="#E58B1E"/>
        <stop offset="100%" stop-color="#FFD95E"/>
      </linearGradient>
      <linearGradient id="mouthIn" x1="50%" y1="0%" x2="50%" y2="100%">
        <stop offset="0%" stop-color="#58161A"/>
        <stop offset="100%" stop-color="#9A262B"/>
      </linearGradient>
    </defs>

    <!-- 1. 火焰尾巴（独立关节，自然摇摆 + 尾焰跳动） -->
    <g id="partTail" transform-origin="156 174">
      <path d="M 152 174 C 176 178, 194 166, 198 142 C 200 132, 196 125, 192 124"
            fill="none" stroke="#3B170A" stroke-width="11" stroke-linecap="round"/>
      <path d="M 152 174 C 176 178, 194 166, 198 142 C 200 132, 196 125, 192 124"
            fill="none" stroke="url(#furBody)" stroke-width="6.4" stroke-linecap="round"/>
      <g id="partTailFlame" transform-origin="194 124">
        <path d="M 192 132
                 C 175 126, 170 108, 181 97
                 C 180 105, 185 107, 187 100
                 C 188 85, 200 76, 212 75
                 C 207 85, 211 91, 217 88
                 C 224 98, 223 116, 212 126
                 C 206 132, 198 134, 192 132 Z"
              fill="url(#tailFlame)" stroke="#3B170A" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M 194 126 C 185 120, 185 106, 196 96 C 200 103, 205 101, 208 94 C 214 104, 212 120, 202 125 Z"
              fill="#FFE46E" opacity="0.82"/>
      </g>
    </g>

    <!-- 2. 后腿（独立轻微屈伸） -->
    <g id="partBody" transform-origin="116 178">
      <!-- 远侧后爪 -->
      <g id="pawBR" transform-origin="148 168">
        <path d="M 136 164 C 136 182, 138 194, 144 198 C 151 201, 160 198, 162 192 C 163 186, 161 174, 158 162 Z"
              fill="url(#furPaw)" stroke="#3B170A" stroke-width="2.7" stroke-linejoin="round"/>
        <path d="M 146 196 L 146 191 M 153 196 L 152 191" stroke="#3B170A" stroke-width="1.8" stroke-linecap="round"/>
      </g>

      <!-- 圆润小身体 + 小屁股 -->
      <path d="M 76 146 C 72 164, 78 184, 102 186 L 138 184 C 156 182, 166 168, 162 150 C 158 134, 142 128, 118 128 C 94 128, 80 134, 76 146 Z"
            fill="url(#furBody)" stroke="#3B170A" stroke-width="2.8" stroke-linejoin="round"/>
      <!-- 浅金色小肚子高光 -->
      <ellipse cx="106" cy="166" rx="20" ry="13" fill="#FFE6A8" opacity="0.55"/>

      <!-- 左侧前爪（可独立抬爪/踩奶） -->
      <g id="pawFL" transform-origin="84 166">
        <path d="M 74 156 C 72 174, 72 190, 76 198 C 82 203, 94 202, 97 195 C 99 188, 97 172, 96 158 Z"
              fill="url(#furPaw)" stroke="#3B170A" stroke-width="2.7" stroke-linejoin="round"/>
        <ellipse cx="85" cy="195" rx="7" ry="4" fill="#FFE6AB" opacity="0.65"/>
        <path d="M 81 200 L 81 194 M 89 200 L 89 194" stroke="#3B170A" stroke-width="1.8" stroke-linecap="round"/>
      </g>

      <!-- 右侧前爪（主前爪，可自然互动抬起） -->
      <g id="pawFR" transform-origin="112 168">
        <path d="M 101 160 C 99 178, 99 195, 104 203 C 110 208, 123 207, 126 199 C 128 192, 126 176, 124 162 Z"
              fill="url(#furPaw)" stroke="#3B170A" stroke-width="2.7" stroke-linejoin="round"/>
        <ellipse cx="113" cy="200" rx="7.5" ry="4.2" fill="#FFE6AB" opacity="0.7"/>
        <path d="M 109 205 L 109 199 M 117 205 L 117 199" stroke="#3B170A" stroke-width="1.8" stroke-linecap="round"/>
      </g>

      <!-- 火焰丝巾领结 + 菱形红宝石（放在颈部前方清晰可见） -->
      <g id="partCollar">
        <path d="M 67 142 C 74 156, 88 164, 104 166 C 122 167, 138 158, 146 144 C 134 148, 120 149, 105 148 C 90 148, 76 145, 67 142 Z"
              fill="url(#collarGrad)" stroke="#3B170A" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M 79 152 L 69 169 L 89 162 Z M 115 157 L 131 170 L 124 151 Z"
              fill="#F15A1C" stroke="#3B170A" stroke-width="2.2" stroke-linejoin="round"/>
        <polygon points="99,147 110,160 99,173 88,160" fill="#FFD166" stroke="#3B170A" stroke-width="2.3" stroke-linejoin="round"/>
        <polygon points="99,151 106,160 99,169 92,160" fill="url(#gemGrad)"/>
        <polygon points="97,154 100,157 97,160 94.5,157" fill="#FFF4E6" opacity="0.92"/>
      </g>
    </g>

    <!-- 3. 头部整体（支持自然点头、歪头、随鼠标微微注视） -->
    <g id="partHead" transform-origin="112 110">
      <!-- 后层尖锐炽热火焰鬃毛（日系动漫火焰毛簇，收尖利落不圆钝） -->
      <g id="partMane" transform-origin="112 96">
        <path d="M 112 14
                 C 120 26, 126 35, 131 44
                 C 141 33, 151 28, 158 29
                 C 156 39, 152 47, 149 53
                 C 162 49, 173 50, 180 56
                 C 174 65, 169 72, 165 76
                 C 178 78, 187 86, 190 96
                 C 181 102, 174 106, 168 108
                 C 178 115, 182 126, 176 138
                 C 167 139, 158 136, 152 133
                 C 155 144, 146 154, 132 153
                 C 124 152, 118 148, 112 145
                 C 103 151, 92 153, 83 147
                 C 70 150, 56 144, 52 132
                 C 40 130, 32 120, 34 109
                 C 41 104, 46 101, 50 99
                 C 37 94, 34 82, 42 71
                 C 48 69, 53 68, 57 68
                 C 48 56, 54 42, 68 38
                 C 72 41, 75 44, 78 46
                 C 82 32, 96 20, 112 14 Z"
              fill="url(#maneOuter)" stroke="#3B170A" stroke-width="2.7" stroke-linejoin="round"/>
        <!-- 头顶三簇炽热金橙火冠（独立摇曳） -->
        <g id="partCrest" transform-origin="112 50">
          <path d="M 112 18 C 102 32, 92 39, 80 46 C 91 45, 98 49, 95 59 C 107 48, 122 44, 138 49 C 132 39, 124 28, 112 18 Z"
                fill="url(#maneCrest)"/>
          <path d="M 112 24 C 106 34, 100 41, 94 46 C 105 43, 116 42, 125 46 C 120 37, 117 31, 112 24 Z"
                fill="#FFF5A6" opacity="0.9"/>
          <!-- 侧面跳动火焰高光簇 -->
          <path d="M 164 60 C 171 62, 176 66, 174 74 C 169 72, 165 70, 161 68 Z" fill="#FFB838" opacity="0.85"/>
          <path d="M 48 80 C 42 84, 41 91, 46 95 C 49 91, 52 87, 54 84 Z" fill="#FF9A28" opacity="0.82"/>
        </g>
      </g>

      <!-- 左耳（独立抖耳关节） -->
      <g id="earL" transform-origin="68 78">
        <path d="M 59 88 C 42 76, 42 48, 62 44 C 76 41, 87 54, 86 70 Z"
              fill="url(#furFace)" stroke="#3B170A" stroke-width="2.7" stroke-linejoin="round"/>
        <path d="M 61 80 C 52 72, 53 56, 65 54 C 73 52, 79 60, 79 70 Z"
              fill="url(#earIn)"/>
      </g>

      <!-- 右耳（独立抖耳关节） -->
      <g id="earR" transform-origin="148 80">
        <path d="M 134 70 C 138 53, 152 44, 166 50 C 181 58, 179 84, 160 93 Z"
              fill="url(#furFace)" stroke="#3B170A" stroke-width="2.7" stroke-linejoin="round"/>
        <path d="M 142 72 C 145 62, 154 57, 162 61 C 170 65, 168 79, 157 84 Z"
              fill="url(#earIn)"/>
      </g>

      <!-- 3/4 饱满萌系小脸蛋（双颊微微鼓起，还原 ファイア・リオ 脸型） -->
      <path d="M 60 98
               C 60 68, 84 56, 111 58
               C 138 60, 158 74, 159 102
               C 160 128, 138 144, 108 144
               C 76 144, 60 126, 60 98 Z"
            fill="url(#furFace)" stroke="#3B170A" stroke-width="2.6" stroke-linejoin="round"/>

      <!-- 额头对称橘棕斑点 -->
      <ellipse cx="90" cy="79" rx="6.2" ry="3.2" transform="rotate(-14 90 79)" fill="#D96B27" opacity="0.88"/>
      <ellipse cx="122" cy="80" rx="6.2" ry="3.2" transform="rotate(14 122 80)" fill="#D96B27" opacity="0.88"/>

      <!-- 两侧可爱腮红 -->
      <ellipse cx="68" cy="119" rx="7.5" ry="4" fill="#F06A42" opacity="0.46"/>
      <ellipse cx="141" cy="122" rx="8.5" ry="4.4" fill="#F06A42" opacity="0.46"/>

      <!-- 4. 左眼（纯日系动漫大眼：无下黑框、厚重上睫毛 + 璀璨琥珀瞳仁） -->
      <g id="eyeL" transform-origin="80 105">
        <g class="eye-open">
          <ellipse cx="80" cy="105" rx="11.2" ry="13.8" fill="#FFFDF8"/>
          <g class="pupil" id="pupilL">
            <ellipse cx="81.5" cy="106" rx="8.4" ry="11.4" fill="url(#irisGrad)"/>
            <ellipse cx="81.5" cy="104" rx="4.4" ry="6.2" fill="#230B04"/>
            <ellipse cx="82" cy="113.5" rx="5.2" ry="2.8" fill="#FFE070" opacity="0.8"/>
            <circle cx="78" cy="99.5" r="3.6" fill="#FFFFFF"/>
            <circle cx="85.5" cy="110.5" r="1.6" fill="#FFFFFF" opacity="0.92"/>
          </g>
          <path d="M 68 100 C 71 89, 87 88, 92 98" fill="none" stroke="#3B170A" stroke-width="3.6" stroke-linecap="round"/>
          <path d="M 73 118 Q 80 120 87 118" fill="none" stroke="#8C4B24" stroke-width="1.3" stroke-linecap="round" opacity="0.55"/>
        </g>
        <path class="eye-closed" d="M 69 107 Q 80 97 91 107" fill="none" stroke="#3B170A" stroke-width="3.4" stroke-linecap="round" opacity="0"/>
      </g>

      <!-- 5. 右眼（纯日系动漫主眼：无眼镜框感、高光晶莹） -->
      <g id="eyeR" transform-origin="124 107">
        <g class="eye-open">
          <ellipse cx="124" cy="107" rx="13.8" ry="15.4" fill="#FFFDF8"/>
          <g class="pupil" id="pupilR">
            <ellipse cx="122.5" cy="108" rx="10.4" ry="12.6" fill="url(#irisGrad)"/>
            <ellipse cx="122.5" cy="106" rx="5.5" ry="7.2" fill="#230B04"/>
            <ellipse cx="122.5" cy="116" rx="6.4" ry="3.2" fill="#FFE070" opacity="0.82"/>
            <circle cx="117.5" cy="100.5" r="4.4" fill="#FFFFFF"/>
            <circle cx="128" cy="112.5" r="1.9" fill="#FFFFFF" opacity="0.92"/>
          </g>
          <path d="M 109 101 C 115 89, 133 89, 139 101" fill="none" stroke="#3B170A" stroke-width="3.8" stroke-linecap="round"/>
          <path d="M 115 122 Q 124 124 133 121" fill="none" stroke="#8C4B24" stroke-width="1.4" stroke-linecap="round" opacity="0.55"/>
        </g>
        <path class="eye-closed" d="M 110 109 Q 124 98 138 109" fill="none" stroke="#3B170A" stroke-width="3.6" stroke-linecap="round" opacity="0"/>
      </g>

      <!-- 6. 鼻子与动态嘴巴（自然呼吸张合 + 微笑 + 开心张嘴笑） -->
      <g id="partMuzzle">
        <!-- 浅色嘴周绒毛 -->
        <ellipse cx="99" cy="126" rx="18" ry="12" fill="#FFECC0" opacity="0.72"/>
        <!-- 小三角鼻 -->
        <path d="M 94 115 Q 99 113 104 115 Q 102 120 99 120 Q 96 120 94 115 Z" fill="#8C3919" stroke="#3B170A" stroke-width="1.6"/>
        <!-- 上唇 w 曲线 -->
        <path d="M 88 122 Q 94 126 99 121 Q 104 126 111 122" fill="none" stroke="#3B170A" stroke-width="2.2" stroke-linecap="round"/>
        <!-- 动态张口（通过 JS 平滑缩放 scaleY 控制口型自然呼吸/说话/大笑） -->
        <g id="partMouth" transform-origin="99 123">
          <path d="M 90 123 C 91 136, 107 136, 109 123 Q 104 125 99 122 Q 94 125 90 123 Z"
                fill="url(#mouthIn)" stroke="#3B170A" stroke-width="2" stroke-linejoin="round"/>
          <!-- 小虎牙 -->
          <polygon points="104,124 107,124 105.5,127.5" fill="#FFFFFF"/>
          <!-- 粉嫩小舌头 -->
          <ellipse cx="99.5" cy="132" rx="6.2" ry="3.8" fill="#FF8787"/>
        </g>
      </g>
    </g>
  </svg>`;

  const bctx = backCv.getContext('2d');
  const fctx = frontCv.getContext('2d');
  const svg = document.getElementById('lionSvg');
  const partHead = document.getElementById('partHead');
  const partBody = document.getElementById('partBody');
  const partTail = document.getElementById('partTail');
  const partTailFlame = document.getElementById('partTailFlame');
  const partCrest = document.getElementById('partCrest');
  const partMouth = document.getElementById('partMouth');
  const earL = document.getElementById('earL');
  const earR = document.getElementById('earR');
  const pawFL = document.getElementById('pawFL');
  const pawFR = document.getElementById('pawFR');
  const pawBR = document.getElementById('pawBR');
  const eyeL = document.getElementById('eyeL');
  const eyeR = document.getElementById('eyeR');
  const pupilL = document.getElementById('pupilL');
  const pupilR = document.getElementById('pupilR');

  let raf = null;
  let active = false;
  let runningCount = 0;
  let hovering = false;
  let lastTs = 0;
  let W = 136;
  let H = 142;
  const embers = [];

  // 独立自然状态机：眨眼 / 抖耳 / 抬爪 / 张嘴 / 眼神跟随
  let nextBlink = 1.8;
  let blinkProg = 0; // >0 表示正在眨眼
  let doubleBlink = false;
  let nextEarTwitch = 2.6;
  let earTwitchSide = 0;
  let earTwitchProg = 0;
  let nextPawStep = 3.2;
  let pawStepProg = 0;
  let pawStepWhich = 0;
  let happyUntil = 0;
  let lookX = 0;
  let lookY = 0;
  let curLookX = 0;
  let curLookY = 0;

  function spawnEmber(randomY) {
    const side = Math.random() > 0.5 ? 1 : -1;
    const x = W * 0.5 + side * (W * (0.26 + Math.random() * 0.18));
    return {
      x,
      y: randomY ? H * (0.14 + Math.random() * 0.66) : H * (0.66 + Math.random() * 0.14),
      vx: side * (2.5 + Math.random() * 7),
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
    const cx = W * 0.47;
    const cy = H * 0.80;
    const boost = runningCount > 0 ? 1.22 : 1.0;
    const pulse = 0.94 + 0.06 * Math.sin(nowSec * 3.2);
    const rx = W * 0.30 * pulse;
    const ry = H * 0.068 * pulse;

    bctx.save();
    bctx.translate(cx, cy);

    // 柔和暖橙火焰环光晕（深浅底都通透干净，不裁切底边）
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

  function setEyes(openScaleY, happy) {
    const showClosed = happy || openScaleY < 0.18;
    for (const eye of [eyeL, eyeR]) {
      const op = eye.querySelector('.eye-open');
      const cl = eye.querySelector('.eye-closed');
      if (showClosed) {
        op.style.opacity = '0';
        cl.style.opacity = '1';
      } else {
        op.style.opacity = '1';
        cl.style.opacity = '0';
        op.style.transformOrigin = eye === eyeL ? '82px 104px' : '122px 106px';
        op.style.transform = `scaleY(${openScaleY.toFixed(3)})`;
      }
    }
  }

  function animateRig(dt, nowSec) {
    const busy = runningCount > 0;
    const isHappy = nowSec < happyUntil;

    // 1) 呼吸与身体微起伏
    const breathFreq = busy ? 3.8 : 2.1;
    const breath = Math.sin(nowSec * breathFreq);
    const bodyScaleX = 1 + breath * 0.022;
    const bodyScaleY = 1 - breath * 0.024;
    const bounceY = busy ? -Math.abs(Math.sin(nowSec * 3.8)) * 5 : -breath * 1.4;
    partBody.style.transform = `translateY(${bounceY.toFixed(2)}px) scale(${bodyScaleX.toFixed(4)}, ${bodyScaleY.toFixed(4)})`;

    // 2) 头部自然轻微点头 + 歪头 + 随鼠标微微偏转
    curLookX += (lookX - curLookX) * Math.min(1, dt * 8);
    curLookY += (lookY - curLookY) * Math.min(1, dt * 8);
    const headTilt = Math.sin(nowSec * (busy ? 2.4 : 1.15)) * (busy ? 4.2 : 2.6) + curLookX * 3.5;
    const headBobY = bounceY - Math.sin(nowSec * breathFreq - 0.5) * 1.6 + curLookY * 1.5;
    partHead.style.transform = `translate(${(curLookX * 2).toFixed(2)}px, ${headBobY.toFixed(2)}px) rotate(${headTilt.toFixed(2)}deg)`;

    // 3) 瞳孔平滑追随光标
    const px = (curLookX * 2.8).toFixed(2);
    const py = (curLookY * 2.2).toFixed(2);
    pupilL.style.transform = `translate(${px}px, ${py}px)`;
    pupilR.style.transform = `translate(${px}px, ${py}px)`;

    // 4) 头顶火焰鬃毛摇曳
    const crestSkew = Math.sin(nowSec * 6.2) * 3.2 + Math.cos(nowSec * 9.5) * 1.4;
    const crestSy = 1 + Math.sin(nowSec * 7.8) * 0.055;
    partCrest.style.transform = `skewX(${crestSkew.toFixed(2)}deg) scaleY(${crestSy.toFixed(3)})`;

    // 5) 尾巴自然摇摆 + 尾焰跳动
    const tailWag = Math.sin(nowSec * (busy || hovering ? 6.4 : 2.9)) * (busy || hovering ? 14 : 8.5);
    partTail.style.transform = `rotate(${tailWag.toFixed(2)}deg)`;
    const tfScale = 1 + Math.sin(nowSec * 8.5) * 0.07;
    const tfRot = Math.cos(nowSec * 6.5) * 5;
    partTailFlame.style.transform = `rotate(${tfRot.toFixed(2)}deg) scale(${tfScale.toFixed(3)})`;

    // 6) 自然眨眼（单眨 + 偶尔萌萌双眨）
    nextBlink -= dt;
    if (nextBlink <= 0 && blinkProg <= 0) {
      blinkProg = 0.001;
      doubleBlink = Math.random() < 0.25;
      nextBlink = 2.6 + Math.random() * 3.2;
    }
    let eyeOpen = 1;
    if (blinkProg > 0) {
      blinkProg += dt / 0.16;
      if (blinkProg >= 1) {
        if (doubleBlink) {
          doubleBlink = false;
          blinkProg = 0.001;
        } else {
          blinkProg = 0;
        }
      } else {
        // 平滑闭合再睁开
        eyeOpen = Math.abs(Math.cos(blinkProg * Math.PI));
      }
    }
    setEyes(eyeOpen, isHappy);

    // 7) 嘴巴自然张合（平时微微呼吸微笑，悬停/忙碌/点击时开心大笑）
    let mouthOpen = 0.58 + Math.sin(nowSec * (busy ? 5.2 : 1.9)) * 0.16;
    if (hovering || isHappy) mouthOpen = 0.92 + Math.sin(nowSec * 8) * 0.1;
    else if (eyeOpen < 0.35) mouthOpen = 0.35; // 眨眼时微微合嘴，表情更灵动
    partMouth.style.transform = `scaleY(${Math.max(0.15, mouthOpen).toFixed(3)})`;

    // 8) 猫科小耳朵随机自然轻抖
    nextEarTwitch -= dt;
    if (nextEarTwitch <= 0 && earTwitchProg <= 0) {
      earTwitchProg = 0.001;
      earTwitchSide = Math.random() > 0.5 ? 1 : -1;
      nextEarTwitch = 2.8 + Math.random() * 4.0;
    }
    let eL = Math.sin(nowSec * 1.4) * 1.8;
    let eR = -Math.sin(nowSec * 1.4) * 1.8;
    if (earTwitchProg > 0) {
      earTwitchProg += dt / 0.28;
      if (earTwitchProg >= 1) earTwitchProg = 0;
      else {
        const tw = Math.sin(earTwitchProg * Math.PI * 2) * 11;
        if (earTwitchSide < 0) eL -= tw;
        else eR += tw;
      }
    }
    earL.style.transform = `rotate(${eL.toFixed(2)}deg)`;
    earR.style.transform = `rotate(${eR.toFixed(2)}deg)`;

    // 9) 前爪自然交替踩奶 / 举爪打招呼 + 后爪轻微随呼吸屈伸
    nextPawStep -= dt;
    if (nextPawStep <= 0 && pawStepProg <= 0) {
      pawStepProg = 0.001;
      pawStepWhich = Math.random() > 0.5 ? 1 : 0;
      nextPawStep = busy || hovering ? 1.4 + Math.random() * 1.4 : 3.4 + Math.random() * 3.2;
    }
    let flRot = 0, flY = 0, frRot = 0, frY = 0;
    if (pawStepProg > 0) {
      pawStepProg += dt / 0.55;
      if (pawStepProg >= 1) pawStepProg = 0;
      else {
        const s = Math.sin(pawStepProg * Math.PI);
        if (pawStepWhich === 0) {
          flY = -s * 8;
          flRot = s * 14;
        } else {
          frY = -s * 9;
          frRot = -s * 14;
        }
      }
    }
    if (isHappy) {
      frY = -10;
      frRot = -18;
    }
    pawFL.style.transform = `translateY(${flY.toFixed(2)}px) rotate(${flRot.toFixed(2)}deg)`;
    pawFR.style.transform = `translateY(${frY.toFixed(2)}px) rotate(${frRot.toFixed(2)}deg)`;
    pawBR.style.transform = `rotate(${(breath * 2.2).toFixed(2)}deg)`;
  }

  function loop(ts) {
    if (!active) return;
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    const nowSec = ts / 1000;
    drawFireAura(nowSec);
    animateRig(dt, nowSec);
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

  // 鼠标移入时眼神看向光标 + 开心反应
  petWrap.addEventListener('mouseenter', () => {
    hovering = true;
    happyUntil = performance.now() / 1000 + 0.35;
  });
  petWrap.addEventListener('mouseleave', () => {
    hovering = false;
    lookX = 0;
    lookY = 0;
  });
  petWrap.addEventListener('mousemove', (e) => {
    if (!active) return;
    const r = petWrap.getBoundingClientRect();
    lookX = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2.2));
    lookY = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.45) * 2.2));
  });

  // 拖拽 vs 点击区分（移动 < 5px 视为点击 -> 开心一跳展开迷你窗；>= 5px 自由拖动）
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
      happyUntil = performance.now() / 1000 + 0.5;
      rig.classList.add('hop');
      setTimeout(() => {
        rig.classList.remove('hop');
        window.jm && window.jm.win('mini');
      }, 130);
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
