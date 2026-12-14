const { contextBridge, ipcRenderer } = require('electron');
const hljs = require('highlight.js');

contextBridge.exposeInMainWorld('api', {
  loadData: (name, fallback) => ipcRenderer.invoke('storage:load', name, fallback),
  saveData: (name, data) => ipcRenderer.invoke('storage:save', name, data),
  getDefaultProviders: () => ipcRenderer.invoke('providers:defaults'),
  fetchModels: (provider) => ipcRenderer.invoke('providers:fetchModels', provider),
  pingProvider: (baseUrl) => ipcRenderer.invoke('providers:ping', baseUrl),
  openFiles: () => ipcRenderer.invoke('dialog:openFiles'),
  executeTool: (name, args) => ipcRenderer.invoke('agent:executeTool', name, args),
  startStream: (payload) => ipcRenderer.invoke('ai:startStream', payload),
  abortStream: (requestId) => ipcRenderer.invoke('ai:abortStream', requestId),
  highlightCode: (code, lang) => {
    try {
      if (lang && hljs.getLanguage(lang)) {
        return hljs.highlight(code, { language: lang }).value;
      }
      return hljs.highlightAuto(code).value;
    } catch {
      return code;
    }
  },
  onStreamChunk: (cb) => {
    const handler = (_event, data) => cb(data);
    ipcRenderer.on('ai:chunk', handler);
    return () => ipcRenderer.removeListener('ai:chunk', handler);
  },
  onStreamDone: (cb) => {
    const handler = (_event, data) => cb(data);
    ipcRenderer.on('ai:done', handler);
    return () => ipcRenderer.removeListener('ai:done', handler);
  },
  onStreamError: (cb) => {
    const handler = (_event, data) => cb(data);
    ipcRenderer.on('ai:error', handler);
    return () => ipcRenderer.removeListener('ai:error', handler);
  },
  getAppVersion: () => ipcRenderer.invoke('app:version'),
  getUpdateUrl: () => ipcRenderer.invoke('updater:getUrl'),
  setUpdateUrl: (url) => ipcRenderer.invoke('updater:setUrl', url),
  checkForUpdates: () => ipcRenderer.invoke('updater:check'),
  installUpdate: () => ipcRenderer.invoke('updater:install'),
  onUpdaterStatus: (cb) => {
    const handler = (_event, data) => cb(data);
    ipcRenderer.on('updater:status', handler);
    return () => ipcRenderer.removeListener('updater:status', handler);
  }
});
