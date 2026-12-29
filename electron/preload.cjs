const { contextBridge, ipcRenderer, webUtils } = require('electron');
const { fileURLToPath } = require('url');

contextBridge.exposeInMainWorld('desktop', {
  ffmpegPath: () => ipcRenderer.invoke('app:ffmpegPath'),
  getAppInfo: () => ipcRenderer.invoke('app:getInfo'),
  openExternal: (url) => ipcRenderer.invoke('shell:openExternal', url),
  openAudio: () => ipcRenderer.invoke('dialog:openAudio'),
  openMedia: () => ipcRenderer.invoke('dialog:openMedia'),
  openFont: () => ipcRenderer.invoke('dialog:openFont'),
  openLogo: () => ipcRenderer.invoke('dialog:openLogo'),
  saveProjectDialog: () => ipcRenderer.invoke('dialog:saveProject'),
  openProjectDialog: () => ipcRenderer.invoke('dialog:openProject'),
  saveVideoDialog: (defaultName) => ipcRenderer.invoke('dialog:saveVideo', defaultName),
  readFile: (filePath) => ipcRenderer.invoke('fs:readFile', filePath),
  writeFile: (filePath, contents) => ipcRenderer.invoke('fs:writeFile', filePath, contents),
  writeBinary: (filePath, dataUrl) => ipcRenderer.invoke('fs:writeBinary', filePath, dataUrl),
  writeBuffer: (filePath, buffer) => ipcRenderer.invoke('fs:writeBuffer', filePath, buffer),
  capturePage: () => ipcRenderer.invoke('capture:page'),
  exists: (filePath) => ipcRenderer.invoke('fs:exists', filePath),
  probe: (filePath) => ipcRenderer.invoke('ffmpeg:probe', filePath),
  decodeAudio: (filePath) => ipcRenderer.invoke('ffmpeg:decodeAudio', filePath),
  decodeVisual: (filePath, options) => ipcRenderer.invoke('ffmpeg:decodeVisual', filePath, options),
  startExport: (options) => ipcRenderer.invoke('export:start', options),
  writeFrame: (buffer) => ipcRenderer.invoke('export:writeFrame', buffer),
  finishExport: () => ipcRenderer.invoke('export:finish'),
  cancelExport: () => ipcRenderer.invoke('export:cancel'),
  showItem: (filePath) => ipcRenderer.invoke('shell:showItem', filePath),
  fileUrlToPath: (url) => fileURLToPath(url),
  getPathForFile: (file) => {
    try {
      return webUtils.getPathForFile(file);
    } catch (_) {
      return file && file.path ? file.path : null;
    }
  },
  writeE2EResult: (filePath, payload) => ipcRenderer.invoke('e2e:writeResult', filePath, payload),
  quitApp: () => ipcRenderer.invoke('e2e:quit'),
  platform: process.platform,
});
