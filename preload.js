const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('jm', {
  on: (ch, fn) => {
    if (['snapshot', 'config', 'progress', 'mini', 'dock'].includes(ch)) ipcRenderer.on(ch, (_e, d) => fn(d));
  },
  getConfig: () => ipcRenderer.invoke('config:get'),
  setConfig: (patch) => ipcRenderer.invoke('config:set', patch),
  calibrate: (args) => ipcRenderer.invoke('calibrate', args),
  refresh: () => ipcRenderer.invoke('refresh'),
  win: (act) => ipcRenderer.send('win', act),
});
