const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');
const fs = require('fs');
const { LocalStorage } = require('./src/storage');
const { DEFAULT_PROVIDERS, streamChat, fetchModels } = require('./src/providers');
const { TOOL_DEFINITIONS, AGENT_SYSTEM_INSTRUCTIONS, executeTool } = require('./src/agentTools');

let mainWindow = null;
let storage = null;
const activeStreams = new Map();

const TEXT_EXTENSIONS = new Set([
  '.txt', '.md', '.markdown', '.json', '.csv', '.tsv', '.xml', '.yaml', '.yml',
  '.js', '.jsx', '.ts', '.tsx', '.py', '.java', '.c', '.cpp', '.h', '.cs',
  '.go', '.rs', '.rb', '.php', '.html', '.css', '.scss', '.sql', '.sh', '.ps1',
  '.bat', '.env', '.log', '.ini', '.toml'
]);

const IMAGE_MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif'
};

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1260,
    height: 840,
    minWidth: 920,
    minHeight: 620,
    backgroundColor: '#0d1117',
    title: 'OmniKey AI Studio',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'src', 'renderer', 'index.html'));
}

function sendUpdaterStatus(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('updater:status', payload);
  }
}

function setupAutoUpdater() {
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => {
    sendUpdaterStatus({ status: 'checking' });
  });
  autoUpdater.on('update-available', (info) => {
    sendUpdaterStatus({ status: 'available', version: info.version });
  });
  autoUpdater.on('update-not-available', (info) => {
    sendUpdaterStatus({ status: 'not-available', version: info.version });
  });
  autoUpdater.on('download-progress', (progress) => {
    sendUpdaterStatus({ status: 'progress', percent: Math.round(progress.percent || 0) });
  });
  autoUpdater.on('update-downloaded', (info) => {
    sendUpdaterStatus({ status: 'downloaded', version: info.version });
  });
  autoUpdater.on('error', (err) => {
    sendUpdaterStatus({ status: 'error', message: err?.message || 'Update check failed' });
  });

  if (app.isPackaged) {
    const updaterCfg = storage.load('updater', {});
    if (updaterCfg.feedUrl && updaterCfg.feedUrl.trim()) {
      autoUpdater.setFeedURL({ provider: 'generic', url: updaterCfg.feedUrl.trim() });
    }
    setTimeout(() => {
      autoUpdater.checkForUpdatesAndNotify().catch(() => {});
    }, 3000);
  }
}

app.whenReady().then(() => {
  storage = new LocalStorage(app.getPath('userData'));
  createWindow();
  setupAutoUpdater();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

ipcMain.handle('app:version', () => app.getVersion());

ipcMain.handle('updater:getUrl', () => {
  const cfg = storage.load('updater', {});
  return cfg.feedUrl || '';
});

ipcMain.handle('updater:setUrl', (_event, feedUrl) => {
  const clean = (feedUrl || '').trim();
  storage.save('updater', { feedUrl: clean });
  if (clean && app.isPackaged) {
    autoUpdater.setFeedURL({ provider: 'generic', url: clean });
  }
  return { ok: true };
});

ipcMain.handle('updater:check', async () => {
  if (!app.isPackaged) {
    sendUpdaterStatus({
      status: 'dev',
      message: 'Running in dev mode. Auto-update works in the installed .exe.'
    });
    return { ok: false, devMode: true };
  }
  try {
    const cfg = storage.load('updater', {});
    if (cfg.feedUrl && cfg.feedUrl.trim()) {
      autoUpdater.setFeedURL({ provider: 'generic', url: cfg.feedUrl.trim() });
    }
    await autoUpdater.checkForUpdates();
    return { ok: true };
  } catch (err) {
    sendUpdaterStatus({ status: 'error', message: err.message });
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('updater:install', () => {
  autoUpdater.quitAndInstall();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('storage:load', (_event, name, fallback) => {
  return storage.load(name, fallback);
});

ipcMain.handle('storage:save', (_event, name, data) => {
  return storage.save(name, data);
});

ipcMain.handle('providers:defaults', () => {
  return DEFAULT_PROVIDERS;
});

ipcMain.handle('providers:fetchModels', async (_event, provider) => {
  try {
    const models = await fetchModels(provider);
    return { ok: true, models };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('providers:ping', async (_event, baseUrl) => {
  try {
    const clean = (baseUrl || '').trim().replace(/\/+$/, '');
    if (!clean) return false;
    const res = await fetch(`${clean}/models`, { signal: AbortSignal.timeout(900) });
    return res.ok;
  } catch {
    return false;
  }
});

ipcMain.handle('dialog:openFiles', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile', 'multiSelections'],
    filters: [
      {
        name: 'Images & Documents',
        extensions: [
          'png', 'jpg', 'jpeg', 'webp', 'gif',
          'txt', 'md', 'json', 'csv', 'xml', 'yaml', 'yml',
          'js', 'ts', 'py', 'html', 'css', 'sql', 'log', 'sh', 'ps1'
        ]
      },
      { name: 'All Files', extensions: ['*'] }
    ]
  });

  if (result.canceled) return [];

  const attachments = [];
  for (const filePath of result.filePaths) {
    const ext = path.extname(filePath).toLowerCase();
    const name = path.basename(filePath);
    const stat = fs.statSync(filePath);
    if (stat.size > 15 * 1024 * 1024) {
      attachments.push({ name, error: 'File exceeds 15 MB limit' });
      continue;
    }
    if (IMAGE_MIME[ext]) {
      const base64 = fs.readFileSync(filePath).toString('base64');
      attachments.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        kind: 'image',
        name,
        mimeType: IMAGE_MIME[ext],
        base64,
        size: stat.size
      });
    } else if (TEXT_EXTENSIONS.has(ext) || stat.size < 512 * 1024) {
      const textContent = fs.readFileSync(filePath, 'utf8');
      attachments.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        kind: 'text',
        name,
        textContent: textContent.slice(0, 120000),
        size: stat.size
      });
    } else {
      attachments.push({ name, error: 'Unsupported binary file type' });
    }
  }
  return attachments;
});

ipcMain.handle('agent:executeTool', async (_event, name, args) => {
  return await executeTool(name, args);
});

ipcMain.handle('ai:startStream', async (event, payload) => {
  const { requestId, provider, model, messages, systemPrompt, temperature, maxTokens, agentMode } = payload;
  const controller = new AbortController();
  activeStreams.set(requestId, controller);

  const effectiveSystem = agentMode
    ? `${AGENT_SYSTEM_INSTRUCTIONS}${systemPrompt ? `\n\n${systemPrompt}` : ''}`
    : systemPrompt;

  try {
    await streamChat({
      provider,
      model,
      messages,
      systemPrompt: effectiveSystem,
      temperature,
      maxTokens,
      tools: agentMode ? TOOL_DEFINITIONS : undefined,
      signal: controller.signal,
      onChunk: (chunk) => {
        if (!event.sender.isDestroyed()) {
          event.sender.send('ai:chunk', { requestId, ...chunk });
        }
      }
    });
    if (!event.sender.isDestroyed()) {
      event.sender.send('ai:done', { requestId });
    }
  } catch (err) {
    if (!event.sender.isDestroyed()) {
      const aborted = err.name === 'AbortError' || controller.signal.aborted;
      event.sender.send('ai:error', {
        requestId,
        aborted,
        error: aborted ? 'Generation stopped by user.' : err.message
      });
    }
  } finally {
    activeStreams.delete(requestId);
  }
});

ipcMain.handle('ai:abortStream', (_event, requestId) => {
  const controller = activeStreams.get(requestId);
  if (controller) {
    controller.abort();
    activeStreams.delete(requestId);
    return true;
  }
  return false;
});
