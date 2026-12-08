const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage, shell, screen, nativeTheme } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { Scanner } = require('./src/scanner');
const { claudeProvider, codexProvider, antigravityProvider, resolvePaths } = require('./src/providers');
const { buildSnapshot } = require('./src/aggregate');
const { Config } = require('./src/config');
const { QuotaPoller } = require('./src/quota');

if (process.platform === 'win32') app.setAppUserModelId('JMonitor.Prism');
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

let win, tray, scanner, config, timer, lastSnap, quota;
let mini = false;
const FULL = { width: 1340, height: 920 };
const MINI = { width: 266, height: 252 };

function dataDir() {
  return app.getPath('userData');
}

function makeScanner() {
  const cfg = config.data;
  scanner = new Scanner(
    [claudeProvider(cfg), codexProvider(cfg), antigravityProvider(cfg)],
    path.join(dataDir(), 'scan-cache.json')
  );
}

async function refresh(force) {
  if (!scanner) return;
  const changed = await scanner.scan((p) => send('progress', p));
  if (changed || force || !lastSnap || Date.now() - lastSnap.now > 20000) {
    lastSnap = buildSnapshot(scanner.collect(), config.data, config.data.onlineQuota === false ? {} : quota.data);
    lastSnap.quotaInfo = { claudeStatusline: !!quota.data.claude, errors: quota.errors };
    send('snapshot', lastSnap);
    updateTray();
    if (process.env.JM_MINI && !process.env.JM_SHOT && !refresh.m) { refresh.m = true; setMini(true); }
    // 调试：JM_SHOT=xxx.png 时截图后退出
    if (process.env.JM_SHOT && !refresh.shot) {
      refresh.shot = true;
      setTimeout(async () => {
        if (process.env.JM_MINI) setMini(true);
        if (process.env.JM_JS) await win.webContents.executeJavaScript(process.env.JM_JS);
        await new Promise((r) => setTimeout(r, 1800));
        const img = await win.webContents.capturePage();
        fs.writeFileSync(process.env.JM_SHOT, img.toPNG());
        app.isQuitting = true;
        app.quit();
      }, 2500);
    }
  }
}

function send(ch, data) {
  if (win && !win.isDestroyed()) win.webContents.send(ch, data);
}

function schedule() {
  clearInterval(timer);
  timer = setInterval(() => refresh(false), Math.max(3, config.data.refreshSeconds) * 1000);
}

// 日志目录变动时立即刷新（防抖）
function watchRoots() {
  const p = resolvePaths(config.data);
  const roots = [
    p.claude,
    path.join(p.codex, 'sessions'),
    path.join(p.antigravity, 'antigravity', 'brain'),
    path.join(p.antigravity, 'antigravity-cli', 'brain'),
  ];
  let t;
  for (const r of roots) {
    try {
      fs.watch(fs.realpathSync(r), { recursive: true }, (_e, f) => {
        if (f && !String(f).endsWith('.jsonl')) return;
        clearTimeout(t);
        t = setTimeout(() => refresh(false), 1500);
      });
    } catch (_) {}
  }
}

function appIconPath() {
  return path.join(__dirname, 'renderer', 'icons', 'jmonitor-prism.ico');
}

function windowIcon() {
  const img = nativeImage.createFromPath(path.join(__dirname, 'renderer', 'icons', 'jmonitor-prism.png'));
  return img.isEmpty() ? nativeImage.createFromPath(appIconPath()) : img;
}

function trayIcon() {
  const img = nativeImage.createFromPath(path.join(__dirname, 'renderer', 'icons', 'jmonitor-tray.png'));
  return img.isEmpty() ? windowIcon() : img;
}

function updateTray() {
  if (!tray || !lastSnap) return;
  const P = lastSnap.providers;
  const f = (p) => `${p.name}  5h ${Math.round(p.fiveHour.pct)}% · 周 ${Math.round(p.week.pct)}%`;
  tray.setToolTip(['JMonitor AI 用量', f(P.claude), f(P.codex), f(P.antigravity)].join('\n'));
}

function createWindow() {
  const wa = screen.getPrimaryDisplay().workAreaSize;
  win = new BrowserWindow({
    width: Math.min(FULL.width, wa.width - 40),
    height: +process.env.JM_H || Math.min(FULL.height, wa.height - 40),
    enableLargerThanScreen: !!process.env.JM_H,
    minWidth: 220,
    minHeight: 220,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    show: false,
    title: 'JMonitor',
    icon: windowIcon(),
    alwaysOnTop: !!config.data.alwaysOnTop,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false },
  });
  if (process.platform === 'win32' && win.setAppDetails) {
    const exePath = path.join(__dirname, 'JMonitor.exe');
    win.setAppDetails({
      appId: 'JMonitor.Prism',
      appIconPath: appIconPath(),
      relaunchCommand: fs.existsSync(exePath) ? `"${exePath}"` : undefined,
      relaunchDisplayName: 'JMonitor',
    });
  }
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.once('ready-to-show', () => {
    win.show();
    if (process.env.JM_TOP) win.setAlwaysOnTop(true, 'floating');
  });
  win.webContents.on('did-finish-load', () => {
    send('config', config.data);
    if (lastSnap) send('snapshot', lastSnap);
    refresh(true);
  });
  win.on('close', (e) => {
    if (!app.isQuitting) {
      e.preventDefault();
      win.hide();
    }
  });
  // 迷你模式或置顶开启时，失焦/移动/显示后自动重申最高层级，防止被 Claude 等窗口压住（不抢焦点）
  const keepTop = () => {
    if (!win || win.isDestroyed() || !win.isVisible()) return;
    if (mini || config.data.alwaysOnTop) {
      win.setAlwaysOnTop(true, 'screen-saver', 1);
      if (win.moveTop) win.moveTop();
    }
  };
  win.on('blur', () => setTimeout(keepTop, 60));
  win.on('show', () => setTimeout(keepTop, 60));
  win.on('moved', () => keepTop());
}

function applyTopmost() {
  if (!win || win.isDestroyed()) return;
  const top = mini || !!config.data.alwaysOnTop;
  win.setAlwaysOnTop(top, top ? 'screen-saver' : 'normal', top ? 1 : 0);
  if (top && win.isVisible() && win.moveTop) win.moveTop();
}

function showWindow() {
  if (!win || win.isDestroyed()) return;
  if (win.isMinimized()) win.restore();
  win.show();
  if (win.moveTop) win.moveTop();
  win.setAlwaysOnTop(true, 'screen-saver', 1);
  win.focus();
  if (!mini && !config.data.alwaysOnTop) {
    setTimeout(() => {
      if (win && !win.isDestroyed() && !mini && !config.data.alwaysOnTop) {
        win.setAlwaysOnTop(false);
      }
    }, 150);
  }
}

function createTray() {
  tray = new Tray(trayIcon());
  const menu = () =>
    Menu.buildFromTemplate([
      { label: '显示主窗口', click: () => showWindow() },
      { label: '立即刷新', click: () => refresh(true) },
      {
        label: '窗口置顶',
        type: 'checkbox',
        checked: !!config.data.alwaysOnTop,
        click: (m) => setPin(m.checked),
      },
      { label: '打开配置目录', click: () => shell.openPath(dataDir()) },
      { type: 'separator' },
      { label: '退出', click: () => ((app.isQuitting = true), app.quit()) },
    ]);
  tray.setContextMenu(menu());
  tray.on('click', () => (win.isVisible() && !win.isMinimized() ? win.hide() : showWindow()));
  tray.refreshMenu = () => tray.setContextMenu(menu());
}

function setPin(on) {
  config.update({ alwaysOnTop: !!on });
  applyTopmost();
  send('config', config.data);
  tray.refreshMenu && tray.refreshMenu();
}

function setMini(on) {
  mini = !!on;
  const b = win.getBounds();
  const size = mini ? MINI : FULL;
  win.setMinimumSize(mini ? 220 : 420, 220);
  win.setResizable(!mini);
  const wa = screen.getDisplayMatching(b).workArea;
  const nx = Math.max(wa.x, Math.min(wa.x + wa.width - size.width, b.x + b.width - size.width));
  const ny = Math.max(wa.y, Math.min(wa.y + wa.height - size.height, b.y));
  win.setBounds({ x: nx, y: ny, width: size.width, height: size.height }, false);
  // 必须在 setBounds / setResizable 之后再置顶，否则 Windows 透明无边框窗会丢 WS_EX_TOPMOST
  applyTopmost();
  setTimeout(applyTopmost, 100);
  send('mini', mini);
}

ipcMain.handle('config:get', () => config.data);
ipcMain.handle('config:set', (_e, patch) => {
  const before = JSON.stringify({ p: config.data.paths, h: config.data.historyDays });
  config.update(patch);
  if (JSON.stringify({ p: config.data.paths, h: config.data.historyDays }) !== before) makeScanner();
  schedule();
  quota.stop();
  if (config.data.onlineQuota !== false) quota.start(config.data.quotaSeconds || 60);
  refresh(true);
  return config.data;
});
// 校准：先重扫最新日志，再按官方页面显示的已用百分比反推额度（避免旧快照偏差）
ipcMain.handle('calibrate', async (_e, { provider, window: w, pct }) => {
  if (!pct || pct <= 0) return config.data;
  if (scanner) {
    await scanner.scan();
    lastSnap = buildSnapshot(scanner.collect(), config.data, config.data.onlineQuota === false ? {} : quota.data);
  }
  if (!lastSnap) return config.data;
  const p = lastSnap.providers[provider];
  const used = w === 'fiveHour' ? p.fiveHour.cost : p.week.cost;
  if (!used) return config.data;
  const key = w === 'fiveHour' ? 'fiveHourUSD' : 'weeklyUSD';
  config.update({ limits: { [provider]: { [key]: +(used / (pct / 100)).toFixed(2) } } });
  await refresh(true);
  return config.data;
});
ipcMain.handle('refresh', () => refresh(true));
ipcMain.on('win', (_e, act) => {
  if (act === 'min') win.minimize();
  if (act === 'close') win.hide();
  if (act === 'quit') (app.isQuitting = true), app.quit();
  if (act === 'mini') setMini(!mini);
  if (act === 'pin') setPin(!config.data.alwaysOnTop);
  if (act === 'folder') shell.openPath(dataDir());
});

app.on('second-instance', () => showWindow());
if (gotLock) {
  app.whenReady().then(() => {
    nativeTheme.themeSource = 'dark'; // 深色亚克力磨砂
    config = new Config(path.join(dataDir(), 'config.json'));
    makeScanner();
    createWindow();
    createTray();
    quota = new QuotaPoller(dataDir(), () => refresh(true));
    if (config.data.onlineQuota !== false) quota.start(config.data.quotaSeconds || 60);
    schedule();
    watchRoots();
  });
}
app.on('window-all-closed', (e) => e.preventDefault && e.preventDefault());
