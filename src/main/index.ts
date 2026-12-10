import { app, BrowserWindow, session } from 'electron';
import path from 'node:path';
import { loadCache } from './adapters/summaryCache';
import { registerIpc } from './ipc';
import { ProfileStore } from './profiles/store';

const devUrl = app.isPackaged ? undefined : process.env['ELECTRON_RENDERER_URL'];

/**
 * The app does not use the network: block every request except the app's files and the local dev
 * server.
 */
function lockDownSession(): void {
  const devHost = devUrl ? new URL(devUrl).host : undefined;
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) =>
    callback(false)
  );
  session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
    const url = new URL(details.url);
    const local = ['file:', 'devtools:', 'data:'].includes(url.protocol);
    callback({ cancel: !local && url.host !== devHost });
  });
  if (!devHost) return;
  // Vite needs inline scripts and a websocket in dev
  const csp = `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self' ws://${devHost}; object-src 'none'`;
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({ responseHeaders: { ...details.responseHeaders, 'Content-Security-Policy': [csp] } });
  });
}

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1100,
    height: 720,
    minWidth: 860,
    minHeight: 520,
    title: 'AI Manager',
    // the sidebar runs the full window height, like other macOS apps
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  // only allow reloading this same page (when the language changes)
  win.webContents.on('will-navigate', (event) => {
    if (event.url !== win.webContents.getURL()) event.preventDefault();
  });
  if (devUrl) void win.loadURL(devUrl);
  else void win.loadFile(path.join(__dirname, '../renderer/index.html'));
}

void app.whenReady().then(async () => {
  lockDownSession();
  const profiles = new ProfileStore(
    path.join(app.getPath('userData'), 'profiles.json'),
    app.getPath('home')
  );
  await profiles.load();
  const cacheFile = path.join(app.getPath('userData'), 'summaries.json');
  await loadCache(cacheFile);
  registerIpc(profiles, cacheFile);
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
