const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const {
  decodeAudioPcm,
  decodeVisualFrames,
  probeMedia,
  ExportSession,
  resolveFfmpegPath,
} = require('./ffmpeg-service.cjs');

const exportSession = new ExportSession();
let mainWindow = null;

function windowIconPath() {
  const ico = path.join(__dirname, '..', 'assets', 'icon.ico');
  const png = path.join(__dirname, '..', 'assets', 'icon.png');
  return process.platform === 'win32' && fs.existsSync(ico) ? ico : png;
}

function readAppInfo() {
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
  return {
    name: pkg.productName || pkg.name || 'Sonivelo',
    version: pkg.version || '1.1.0',
    author: pkg.author || 'CleitinhoDEV',
    homepage: pkg.homepage || 'https://www.bugzinho.com/',
  };
}

function isSafeExternalUrl(url) {
  try {
    return new URL(String(url || '')).protocol === 'https:';
  } catch (_) {
    return false;
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1500,
    height: 940,
    minWidth: 1180,
    minHeight: 760,
    backgroundColor: '#07060d',
    title: 'Sonivelo',
    icon: windowIconPath(),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false,
    },
  });

  const query = {};
  if (process.argv.includes('--demo')) query.demo = '1';
  if (process.argv.includes('--e2e-export')) query.e2e = '1';
  if (process.argv.includes('--capture')) query.capture = '1';
  if (process.argv.includes('--render-check')) query.renderCheck = '1';
  if (process.argv.includes('--export-samples')) query.exportSamples = '1';
  const outDirArg = process.argv.find((a) => a.startsWith('--out-dir='));
  if (outDirArg) query.outDir = outDirArg.slice('--out-dir='.length);

  mainWindow.loadFile(path.join(__dirname, '..', 'src', 'index.html'), { query });
}

function audioFilters() {
  return [{ name: 'Áudio', extensions: ['mp3', 'wav', 'ogg', 'flac', 'm4a'] }];
}

function mediaFilters() {
  return [{ name: 'Mídia', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'mp4', 'webm', 'mov'] }];
}

ipcMain.handle('app:ffmpegPath', () => resolveFfmpegPath());
ipcMain.handle('app:getInfo', () => readAppInfo());

ipcMain.handle('shell:openExternal', async (_evt, url) => {
  if (!isSafeExternalUrl(url)) {
    throw new Error('Somente links https:// podem ser abertos.');
  }
  await shell.openExternal(url);
  return true;
});

ipcMain.handle('dialog:openAudio', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Abrir áudio',
    properties: ['openFile'],
    filters: audioFilters(),
  });
  return result.canceled ? null : result.filePaths[0];
});

ipcMain.handle('dialog:openMedia', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Abrir mídia',
    properties: ['openFile'],
    filters: mediaFilters(),
  });
  return result.canceled ? null : result.filePaths[0];
});

ipcMain.handle('dialog:openFont', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Carregar fonte',
    properties: ['openFile'],
    filters: [{ name: 'Fontes', extensions: ['ttf', 'otf', 'woff2'] }],
  });
  return result.canceled ? null : result.filePaths[0];
});

ipcMain.handle('dialog:openLogo', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: "Carregar marca d'água",
    properties: ['openFile'],
    filters: [{ name: 'Imagem', extensions: ['png', 'webp'] }],
  });
  return result.canceled ? null : result.filePaths[0];
});

ipcMain.handle('dialog:saveProject', async () => {
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Salvar projeto',
    defaultPath: 'projeto-sonivelo.json',
    filters: [{ name: 'Projeto JSON', extensions: ['json'] }],
  });
  return result.canceled ? null : result.filePath;
});

ipcMain.handle('dialog:openProject', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Abrir projeto',
    properties: ['openFile'],
    filters: [{ name: 'Projeto JSON', extensions: ['json'] }],
  });
  return result.canceled ? null : result.filePaths[0];
});

ipcMain.handle('dialog:saveVideo', async (_evt, defaultName) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Exportar vídeo',
    defaultPath: defaultName || 'visualizador.mp4',
    filters: [{ name: 'Vídeo MP4', extensions: ['mp4'] }],
  });
  return result.canceled ? null : result.filePath;
});

ipcMain.handle('fs:readFile', async (_evt, filePath) => {
  const data = await fs.promises.readFile(filePath);
  return data;
});

ipcMain.handle('fs:writeFile', async (_evt, filePath, contents) => {
  await fs.promises.writeFile(filePath, contents, 'utf8');
  return true;
});

ipcMain.handle('capture:page', async () => {
  if (!mainWindow) return null;
  const image = await mainWindow.webContents.capturePage();
  return image.toPNG();
});

ipcMain.handle('fs:writeBinary', async (_evt, filePath, dataUrl) => {
  const raw = String(dataUrl || '');
  const base64 = raw.includes(',') ? raw.slice(raw.indexOf(',') + 1) : raw;
  await fs.promises.writeFile(filePath, Buffer.from(base64, 'base64'));
  return true;
});

ipcMain.handle('fs:writeBuffer', async (_evt, filePath, buffer) => {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  await fs.promises.writeFile(filePath, Buffer.from(bytes));
  return true;
});

ipcMain.handle('fs:exists', async (_evt, filePath) => fs.existsSync(filePath));

ipcMain.handle('ffmpeg:probe', async (_evt, filePath) => probeMedia(filePath));
ipcMain.handle('ffmpeg:decodeAudio', async (_evt, filePath) => decodeAudioPcm(filePath));
ipcMain.handle('ffmpeg:decodeVisual', async (_evt, filePath, options) => decodeVisualFrames(filePath, options));

ipcMain.handle('export:start', async (_evt, options) => exportSession.start(options));
ipcMain.handle('export:writeFrame', async (_evt, buffer) => {
  await exportSession.writeFrame(buffer);
  return true;
});
ipcMain.handle('export:finish', async () => exportSession.finish());
ipcMain.handle('export:cancel', async () => {
  exportSession.cancel();
  return true;
});

ipcMain.handle('shell:showItem', async (_evt, filePath) => {
  shell.showItemInFolder(filePath);
  return true;
});

ipcMain.handle('e2e:writeResult', async (_evt, filePath, payload) => {
  await fs.promises.writeFile(filePath, JSON.stringify(payload, null, 2), 'utf8');
  return true;
});

ipcMain.handle('e2e:quit', async () => {
  app.quit();
  return true;
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  if (exportSession.child) exportSession.cancel();
});
