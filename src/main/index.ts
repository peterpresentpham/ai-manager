import { app, BrowserWindow, session } from 'electron';
import path from 'node:path';
import { registerIpc } from './ipc';
import { ProfileStore } from './profiles/store';

const devUrl = app.isPackaged ? undefined : process.env['ELECTRON_RENDERER_URL'];

/** App không dùng mạng: chặn mọi request, trừ file của app và máy chủ dev trên máy này. */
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
  // Vite cần script inline và websocket khi dev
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
    // thanh bên chạy hết chiều cao cửa sổ như các app macOS
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event) => event.preventDefault());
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
  registerIpc(profiles);
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
