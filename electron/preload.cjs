const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  ffmpegPath: () => ipcRenderer.invoke('app:ffmpegPath'),
  openAudio: () => ipcRenderer.invoke('dialog:openAudio'),
  openMedia: () => ipcRenderer.invoke('dialog:openMedia'),
  saveProjectDialog: () => ipcRenderer.invoke('dialog:saveProject'),
  openProjectDialog: () => ipcRenderer.invoke('dialog:openProject'),
  saveVideoDialog: (defaultName) => ipcRenderer.invoke('dialog:saveVideo', defaultName),
  readFile: (filePath) => ipcRenderer.invoke('fs:readFile', filePath),
  writeFile: (filePath, contents) => ipcRenderer.invoke('fs:writeFile', filePath, contents),
  exists: (filePath) => ipcRenderer.invoke('fs:exists', filePath),
  probe: (filePath) => ipcRenderer.invoke('ffmpeg:probe', filePath),
  decodeAudio: (filePath) => ipcRenderer.invoke('ffmpeg:decodeAudio', filePath),
  decodeVisual: (filePath, options) => ipcRenderer.invoke('ffmpeg:decodeVisual', filePath, options),
  startExport: (options) => ipcRenderer.invoke('export:start', options),
  writeFrame: (buffer) => ipcRenderer.invoke('export:writeFrame', buffer),
  finishExport: () => ipcRenderer.invoke('export:finish'),
  cancelExport: () => ipcRenderer.invoke('export:cancel'),
  showItem: (filePath) => ipcRenderer.invoke('shell:showItem', filePath),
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
